// RecipePrice core — pure logic, no DOM. MIT.
(function (root) {
  'use strict';
  var UNITS = { g:{dim:'mass',to:1,label:'克'}, kg:{dim:'mass',to:1000,label:'千克'}, ml:{dim:'vol',to:1,label:'毫升'}, l:{dim:'vol',to:1000,label:'升'}, pc:{dim:'count',to:1,label:'个'}, dozen:{dim:'count',to:12,label:'打'} };
  function num(v){ var n=Number(v); return isFinite(n)?n:0; }
  function clamp(v,a,b){ return Math.min(b,Math.max(a,v)); }
  // ingredient: {name, used, usedUnit, pack, packUnit, packPrice}
  function ingredientCost(it){
    if(!it) return {ok:false,cost:0,reason:'空行'};
    var u=UNITS[it.usedUnit], p=UNITS[it.packUnit];
    if(!u||!p) return {ok:false,cost:0,reason:'单位未知'};
    if(u.dim!==p.dim) return {ok:false,cost:0,reason:'用量与包装单位不一致（'+u.label+' vs '+p.label+'）'};
    var packBase=num(it.pack)*p.to, usedBase=num(it.used)*u.to;
    if(packBase<=0) return {ok:false,cost:0,reason:'包装规格须大于0'};
    if(usedBase<0||num(it.packPrice)<0) return {ok:false,cost:0,reason:'用量/价格不能为负'};
    return {ok:true,cost:usedBase/packBase*num(it.packPrice),usedBase:usedBase,packBase:packBase,unitPrice:num(it.packPrice)/packBase};
  }
  function roundUpTo(v,step){ if(step<=0) return v; return Math.ceil(v/step-1e-9)*step; }
  // recipe: {items, pieces, packPerPiece, laborMin, hourly, lossPct, targetMarginPct, actualPrice}
  function compute(r){
    r=r||{}; var rows=[], ingCost=0, errors=[];
    (r.items||[]).forEach(function(it,i){ var c=ingredientCost(it); rows.push({item:it,cost:c.cost,ok:c.ok,reason:c.reason||''});
      if(c.ok) ingCost+=c.cost; else if((it.name||'').trim()||num(it.used)>0) errors.push('第'+(i+1)+'行「'+(it.name||'未命名')+'」：'+c.reason); });
    var pieces=Math.max(0,Math.floor(num(r.pieces)));
    var packaging=num(r.packPerPiece)*pieces;
    var labor=num(r.laborMin)/60*num(r.hourly);
    var subtotal=ingCost+packaging+labor;
    var lossPct=clamp(num(r.lossPct),0,90);
    var batchCost=subtotal*(1+lossPct/100);
    var unitCost=pieces>0?batchCost/pieces:0;
    var margin=clamp(num(r.targetMarginPct),0,95);
    var suggestedRaw=margin<100?unitCost/(1-margin/100):0;
    var suggested={exact:suggestedRaw, toHalf:roundUpTo(suggestedRaw,0.5), toOne:roundUpTo(suggestedRaw,1), toNine:roundUpTo(suggestedRaw-0.1,1)-0.1>0?roundUpTo(suggestedRaw-0.1,1)-0.1:0.9};
    var actual=num(r.actualPrice);
    var actualMargin=actual>0?(actual-unitCost)/actual*100:0;
    var profitPerPiece=actual-unitCost;
    var breakEvenPieces=profitPerPiece>0?Math.ceil(batchCost/profitPerPiece):null; // pieces to sell at actual to cover batch (capped meaning if >pieces, batch loses)
    rows.forEach(function(row){ row.share=ingCost>0?row.cost/ingCost*100:0; });
    rows.sort(function(a,b){return b.cost-a.cost;});
    return {rows:rows,errors:errors,ingCost:ingCost,packaging:packaging,labor:labor,subtotal:subtotal,lossAmount:batchCost-subtotal,batchCost:batchCost,pieces:pieces,unitCost:unitCost,suggested:suggested,actual:actual,actualMargin:actualMargin,profitPerPiece:profitPerPiece,batchProfit:actual*pieces-batchCost,breakEvenPieces:breakEvenPieces,margin:margin};
  }
  function sensitivity(unitCost){ return [30,40,50,60,70].map(function(m){ return {margin:m,price:unitCost/(1-m/100)}; }); }
  // scale to N batches: shopping list with whole-pack rounding
  function shoppingList(items,batches){
    batches=Math.max(0,num(batches));
    return (items||[]).filter(function(it){return (it.name||'').trim();}).map(function(it){
      var u=UNITS[it.usedUnit],p=UNITS[it.packUnit];
      if(!u||!p||u.dim!==p.dim) return {name:it.name,ok:false};
      var need=num(it.used)*u.to*batches, packBase=num(it.pack)*p.to;
      var packs=packBase>0?Math.ceil(need/packBase-1e-9):0;
      return {name:it.name,ok:true,need:need,needUnit:u.dim==='mass'?'g':u.dim==='vol'?'ml':'个',packs:packs,buyCost:packs*num(it.packPrice),leftover:packs*packBase-need};
    });
  }
  // paste lines: 名称 用量单位 包装价/包装规格单位   e.g. 面粉 500g 12元/1000g ; 鸡蛋 3个 18/30个 ; 牛奶 200ml 9.9/1000ml
  var UNIT_ALIAS={'克':'g','g':'g','千克':'kg','公斤':'kg','kg':'kg','毫升':'ml','ml':'ml','升':'l','l':'l','L':'l','个':'pc','枚':'pc','打':'dozen'};
  function parsePaste(text){
    var items=[],bad=[];
    String(text||'').split(/\r?\n/).forEach(function(line){
      line=line.trim(); if(!line) return;
      var m=line.match(/^(.+?)[\s,，]+([\d.]+)\s*(克|千克|公斤|毫升|升|个|枚|打|kg|ml|g|l|L)[\s,，]+(?:¥|￥)?([\d.]+)\s*元?\s*\/\s*([\d.]+)\s*(克|千克|公斤|毫升|升|个|枚|打|kg|ml|g|l|L)$/);
      if(!m){ bad.push(line); return; }
      items.push({name:m[1].trim(),used:+m[2],usedUnit:UNIT_ALIAS[m[3]],packPrice:+m[4],pack:+m[5],packUnit:UNIT_ALIAS[m[6]]});
    });
    return {items:items,bad:bad};
  }
  function fmt(v){ return '¥'+(Math.round(num(v)*100)/100).toFixed(2); }
  function toCSV(r,c){
    var lines=['原料,用量,单位,包装规格,包装单位,包装价,本批成本,占比%'];
    (r.items||[]).forEach(function(it){ var x=ingredientCost(it);
      lines.push([it.name,it.used,it.usedUnit,it.pack,it.packUnit,it.packPrice,x.ok?x.cost.toFixed(2):'',x.ok&&c.ingCost>0?(x.cost/c.ingCost*100).toFixed(1):''].map(csvCell).join(',')); });
    lines.push(''); lines.push('成品个数,'+c.pieces); lines.push('本批总成本,'+c.batchCost.toFixed(2)); lines.push('单个成本,'+c.unitCost.toFixed(2)); lines.push('建议售价(目标毛利率'+c.margin+'%),'+c.suggested.exact.toFixed(2));
    return '﻿'+lines.join('\n');
  }
  function csvCell(v){ v=String(v==null?'':v); if(/^[=+\-@]/.test(v)) v="'"+v; return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v; }
  function report(name,r,c){
    var s=['【'+(name||'未命名配方')+'】成本定价单','成品：'+c.pieces+' 个｜本批总成本 '+fmt(c.batchCost)+'｜单个成本 '+fmt(c.unitCost),
      '构成：原料 '+fmt(c.ingCost)+'＋包装 '+fmt(c.packaging)+'＋人工 '+fmt(c.labor)+'＋损耗 '+fmt(c.lossAmount),
      '目标毛利率 '+c.margin+'% → 建议售价 '+fmt(c.suggested.exact)+'（取整 '+fmt(c.suggested.toOne)+'）'];
    if(c.actual>0) s.push('现售价 '+fmt(c.actual)+' → 毛利率 '+c.actualMargin.toFixed(1)+'%，单件利润 '+fmt(c.profitPerPiece)+'，整批利润 '+fmt(c.batchProfit));
    s.push('原料占比前三：'+c.rows.slice(0,3).map(function(x){return (x.item.name||'未命名')+' '+x.share.toFixed(0)+'%';}).join('、'));
    s.push('（本地估算，未含税费/平台费，售价请自行判断）');
    return s.join('\n');
  }
  var api={UNITS:UNITS,ingredientCost:ingredientCost,compute:compute,sensitivity:sensitivity,shoppingList:shoppingList,parsePaste:parsePaste,fmt:fmt,toCSV:toCSV,report:report,roundUpTo:roundUpTo};
  if(typeof module!=='undefined'&&module.exports) module.exports=api; root.RecipeCore=api;
})(typeof window!=='undefined'?window:globalThis);
