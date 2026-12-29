const C=require('./core.js');let n=0,f=0;const ok=(c,m)=>{n++;if(!c){f++;console.log('FAIL',m)}};const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
// hand calc: flour 500g of 1000g/12 =6; eggs 3 of 30/18=1.8; milk 200ml of 1l/9.9=1.98
let r={items:[{name:'面粉',used:500,usedUnit:'g',pack:1000,packUnit:'g',packPrice:12},{name:'鸡蛋',used:3,usedUnit:'pc',pack:30,packUnit:'pc',packPrice:18},{name:'牛奶',used:200,usedUnit:'ml',pack:1,packUnit:'l',packPrice:9.9}],pieces:10,packPerPiece:0.5,laborMin:60,hourly:20,lossPct:10,targetMarginPct:50,actualPrice:8};
let c=C.compute(r);
ok(near(c.ingCost,9.78,1e-9),'ingCost '+c.ingCost);
ok(near(c.packaging,5)&&near(c.labor,20),'pack+labor');
ok(near(c.batchCost,(9.78+25)*1.1,1e-9),'batch');
ok(near(c.unitCost,c.batchCost/10),'unit');
ok(near(c.suggested.exact,c.unitCost*2),'margin50 doubles');
ok(c.suggested.toOne>=c.suggested.exact&&c.suggested.toOne-c.suggested.exact<1,'round up 1');
ok(near(c.actualMargin,(8-c.unitCost)/8*100),'actual margin');
ok(c.rows[0].item.name==='面粉','sorted by cost desc');
ok(near(c.rows.reduce((s,x)=>s+x.share,0),100,1e-6),'shares sum 100');
// unit conversion kg/dozen
ok(near(C.ingredientCost({name:'x',used:0.5,usedUnit:'kg',pack:1000,packUnit:'g',packPrice:12}).cost,6),'kg->g');
ok(near(C.ingredientCost({name:'x',used:1,usedUnit:'dozen',pack:30,packUnit:'pc',packPrice:18}).cost,7.2),'dozen');
// errors
ok(!C.ingredientCost({name:'x',used:1,usedUnit:'g',pack:1,packUnit:'l',packPrice:1}).ok,'dim mismatch');
ok(!C.ingredientCost({name:'x',used:1,usedUnit:'g',pack:0,packUnit:'g',packPrice:1}).ok,'zero pack');
let c0=C.compute({items:[],pieces:0});ok(c0.unitCost===0&&c0.batchCost===0,'empty safe');
let cBad=C.compute({items:[{name:'坏行',used:1,usedUnit:'g',pack:1,packUnit:'l',packPrice:1}],pieces:1});ok(cBad.errors.length===1,'error reported');
// sensitivity monotonic
let s=C.sensitivity(4);ok(s.every((x,i)=>i===0||x.price>s[i-1].price)&&near(s[2].price,8),'sensitivity');
// shopping: 3 batches flour need1500g ->2 packs leftover500
let sh=C.shoppingList(r.items,3);ok(sh[0].packs===2&&near(sh[0].leftover,500)&&near(sh[0].buyCost,24),'shopping flour');
ok(sh[1].packs===1,'eggs 9<=30 one pack');
// paste parse
let p=C.parsePaste('面粉 500g 12元/1000g\n鸡蛋 3个 18/30个\n牛奶 200毫升 9.9/1升\n乱写一行');
ok(p.items.length===3&&p.bad.length===1,'paste counts');
ok(near(C.compute({items:p.items,pieces:1}).ingCost,9.78,1e-9),'paste cost matches');
// csv injection guard + report
ok(C.toCSV({items:[{name:'=SUM(A1)',used:1,usedUnit:'g',pack:1,packUnit:'g',packPrice:1}]},C.compute({items:[],pieces:1})).includes("'=SUM"),'csv guard');
ok(C.report('曲奇',r,c).includes('单个成本'),'report');
// fuzz: invariants
let seed=42;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
for(let i=0;i<300;i++){let items=Array.from({length:1+Math.floor(rnd()*8)},(_,k)=>({name:'原料'+k,used:rnd()*1000,usedUnit:'g',pack:100+rnd()*2000,packUnit:'g',packPrice:rnd()*50}));
 let rr={items,pieces:1+Math.floor(rnd()*50),packPerPiece:rnd()*2,laborMin:rnd()*180,hourly:rnd()*40,lossPct:rnd()*30,targetMarginPct:rnd()*80,actualPrice:rnd()*30};
 let cc=C.compute(rr);
 ok(cc.batchCost>=cc.subtotal-1e-9&&cc.unitCost>=0,'fuzz batch>=subtotal');
 ok(cc.suggested.exact>=cc.unitCost-1e-9,'fuzz suggested>=unit');
 if(cc.actual>0)ok(near(cc.batchProfit,cc.actual*cc.pieces-cc.batchCost,1e-6),'fuzz profit identity');
 let sl=C.shoppingList(items,2);ok(sl.every(x=>!x.ok||x.packs*x.buyCost>=0&&x.leftover>=-1e-9),'fuzz shopping leftover');
}
console.log(n+' assertions, '+f+' failed');process.exit(f?1:0);
