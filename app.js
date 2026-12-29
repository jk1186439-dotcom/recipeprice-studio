'use strict';const $=id=>document.getElementById(id),C=window.RecipeCore;
const DEMO={name:'黄油曲奇（示例·虚构）',items:[
 {name:'低筋面粉',used:500,usedUnit:'g',pack:1000,packUnit:'g',packPrice:12},
 {name:'黄油',used:250,usedUnit:'g',pack:454,packUnit:'g',packPrice:38},
 {name:'细砂糖',used:150,usedUnit:'g',pack:1000,packUnit:'g',packPrice:9},
 {name:'鸡蛋',used:2,usedUnit:'pc',pack:30,packUnit:'pc',packPrice:18},
 {name:'巧克力豆',used:100,usedUnit:'g',pack:500,packUnit:'g',packPrice:32}],
 pieces:24,packPerPiece:0.6,laborMin:90,hourly:25,lossPct:5,targetMarginPct:55,actualPrice:9.9};
let state=load()||structuredClone(DEMO);
function load(){try{return JSON.parse(localStorage.getItem('recipeprice.current'))}catch(e){return null}}
function persist(){try{localStorage.setItem('recipeprice.current',JSON.stringify(state))}catch(e){}}
function savedAll(){try{return JSON.parse(localStorage.getItem('recipeprice.saved'))||{}}catch(e){return{}}}
const UNITS=[['g','克'],['kg','千克'],['ml','毫升'],['l','升'],['pc','个'],['dozen','打']];
const unitSel=v=>'<select data-f="UNIT">'+UNITS.map(([u,l])=>`<option value="${u}"${u===v?' selected':''}>${l}</option>`).join('')+'</select>';
function renderItems(){
 $('items').innerHTML=state.items.map((it,i)=>`<div class="item" data-i="${i}">
  <input data-f="name" value="${esc(it.name)}" placeholder="原料名" aria-label="原料名">
  <input data-f="used" type="number" min="0" step="any" value="${it.used}" aria-label="用量">${unitSel(it.usedUnit).replace('UNIT','usedUnit')}
  <input data-f="pack" type="number" min="0" step="any" value="${it.pack}" aria-label="包装规格" title="包装规格">${unitSel(it.packUnit).replace('UNIT','packUnit')}
  <span><input data-f="packPrice" type="number" min="0" step="any" value="${it.packPrice}" aria-label="包装价" style="width:5.5em"> 元/包</span>
  <span class="cost" data-cost></span><button class="ghost" data-del aria-label="删除此行">✕</button></div>`).join('')
  +'<p class="muted">每行：原料名 · 本批用量 · 整包规格 · 整包价格。例：面粉用500克，整包1000克卖12元。</p>';
 document.querySelectorAll('#items .item').forEach(row=>{
  row.addEventListener('input',e=>{const f=e.target.dataset.f;if(!f)return;const it=state.items[+row.dataset.i];
   it[f]=f==='name'||f.endsWith('Unit')?e.target.value:Number(e.target.value);update();});
  row.querySelector('[data-del]').onclick=()=>{state.items.splice(+row.dataset.i,1);renderItems();update();};
 });
}
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function syncInputs(){$('recipeName').value=state.name;['pieces','packPerPiece','laborMin','hourly','lossPct','targetMarginPct','actualPrice'].forEach(k=>$(k).value=state[k]);}
function update(){
 persist();const c=C.compute(state);
 document.querySelectorAll('#items .item').forEach(row=>{const it=state.items[+row.dataset.i];const x=C.ingredientCost(it);
  row.querySelector('[data-cost]').textContent=x.ok?C.fmt(x.cost):'⚠';});
 $('errBox').textContent=c.errors.join('\n');
 $('unitCost').textContent=c.pieces?C.fmt(c.unitCost):'—';
 $('suggested').textContent=c.pieces?C.fmt(c.suggested.exact):'—';
 $('suggestedRound').textContent=c.pieces?`取整 ${C.fmt(c.suggested.toOne)} · 心理价 ${C.fmt(c.suggested.toNine)}`:'';
 $('batchProfit').textContent=c.actual>0?C.fmt(c.batchProfit):'—';
 $('marginNote').textContent=c.actual>0?`现售价毛利率 ${c.actualMargin.toFixed(1)}%${c.breakEvenPieces!==null&&c.breakEvenPieces>c.pieces?'，整批卖完也回不了本':''}`:'填现售价看利润';
 $('breakdown').textContent=`本批总成本 ${C.fmt(c.batchCost)} ＝ 原料 ${C.fmt(c.ingCost)}＋包装 ${C.fmt(c.packaging)}＋人工 ${C.fmt(c.labor)}＋损耗 ${C.fmt(c.lossAmount)}`;
 $('bars').innerHTML=c.rows.filter(r=>r.cost>0).map(r=>`<div class="bar"><span>${esc(r.item.name||'未命名')}</span><i style="width:${Math.max(2,r.share)}%"></i><span>${C.fmt(r.cost)} ${r.share.toFixed(0)}%</span></div>`).join('')||'<p class="muted">暂无原料</p>';
 $('sens').innerHTML=C.sensitivity(c.unitCost).map(s=>`<span>毛利${s.margin}% → ${C.fmt(s.price)}</span>`).join('');
 const b=Math.max(1,Number($('batches').value)||1),sh=C.shoppingList(state.items,b);
 $('shop').innerHTML=sh.map(x=>x.ok?`<div><span>${esc(x.name)}：需 ${Math.round(x.need*10)/10}${x.needUnit}</span><span>买 ${x.packs} 包 · ${C.fmt(x.buyCost)} · 余 ${Math.round(x.leftover*10)/10}${x.needUnit}</span></div>`:`<div><span>${esc(x.name)}</span><span>单位不一致，无法生成</span></div>`).join('');
 $('shopTotal').textContent=`共 ${b} 批，采购约 ${C.fmt(sh.reduce((s,x)=>s+(x.buyCost||0),0))}（整包进位）`;
 window._c=c;
}
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2200)}
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function refreshSaved(){const all=savedAll();$('savedSel').innerHTML='<option value="">已存配方…</option>'+Object.keys(all).map(k=>`<option>${esc(k)}</option>`).join('')}
$('addBtn').onclick=()=>{state.items.push({name:'',used:100,usedUnit:'g',pack:1000,packUnit:'g',packPrice:10});renderItems();update();};
$('demoBtn').onclick=()=>{state=structuredClone(DEMO);syncInputs();renderItems();update();toast('已恢复示例');};
$('pasteBtn').onclick=()=>{$('pasteBox').hidden=!$('pasteBox').hidden};
$('pasteGo').onclick=()=>{const p=C.parsePaste($('pasteText').value);
 if(p.items.length){state.items=p.items;renderItems();update();}
 $('pasteMsg').textContent=`导入 ${p.items.length} 行${p.bad.length?'，'+p.bad.length+' 行没看懂：'+p.bad.join('；'):''}`;};
['pieces','packPerPiece','laborMin','hourly','lossPct','targetMarginPct','actualPrice'].forEach(k=>$(k).addEventListener('input',e=>{state[k]=Number(e.target.value);update();}));
$('recipeName').addEventListener('input',e=>{state.name=e.target.value;persist()});
$('batches').addEventListener('input',update);
$('saveBtn').onclick=()=>{const all=savedAll();all[state.name||'未命名']=structuredClone(state);localStorage.setItem('recipeprice.saved',JSON.stringify(all));refreshSaved();toast('已保存到本机');};
$('savedSel').onchange=e=>{const all=savedAll();if(all[e.target.value]){state=structuredClone(all[e.target.value]);syncInputs();renderItems();update();}};
$('delBtn').onclick=()=>{const all=savedAll();delete all[state.name];localStorage.setItem('recipeprice.saved',JSON.stringify(all));refreshSaved();toast('已删除该存档');};
$('copyBtn').onclick=async()=>{try{await navigator.clipboard.writeText(C.report(state.name,state,window._c));toast('成本单已复制')}catch(e){toast('复制失败，请用导出')}};
$('csvBtn').onclick=()=>download((state.name||'recipe')+'.csv',C.toCSV(state,window._c),'text/csv');
$('jsonBtn').onclick=()=>download('recipeprice-backup.json',JSON.stringify({current:state,saved:savedAll()},null,2),'application/json');
$('jsonFile').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(d.current){state=d.current;localStorage.setItem('recipeprice.saved',JSON.stringify(d.saved||{}));syncInputs();renderItems();refreshSaved();update();toast('备份已导入')}}catch(err){toast('文件看不懂，未导入')}};
$('printBtn').onclick=()=>window.print();
$('themeBtn').onclick=()=>{const cur=document.documentElement.dataset.theme;const next=cur==='dark'?'light':'dark';document.documentElement.dataset.theme=next;localStorage.setItem('recipeprice.theme',next)};
const th=localStorage.getItem('recipeprice.theme');if(th)document.documentElement.dataset.theme=th;
syncInputs();renderItems();refreshSaved();update();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
