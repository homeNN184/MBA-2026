const a=require('./'+process.argv[2]), b=require('./'+process.argv[3]);
let mx=0, path='';
function walk(x,y,pth){
  if (typeof x==='number' || typeof y==='number'){ const d=Math.abs(x-y); if(!(d<=mx)){ if(!(x===y)) {mx=Math.max(mx,isNaN(d)?Infinity:d); path=pth;} } return; }
  if (x===null||y===null){ if(x!==y){mx=Infinity;path=pth;} return; }
  if (typeof x==='object') for (const k of new Set([...Object.keys(x),...Object.keys(y)])) walk(x[k],y[k],pth+'.'+k);
}
walk(a,b,'');
console.log('max abs diff', mx, path);
