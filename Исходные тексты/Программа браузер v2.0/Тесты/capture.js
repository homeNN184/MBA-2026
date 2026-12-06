// Снимок результатов ядра для регрессионной сверки. Запуск: node capture.js <core.js> <out.json>
global.checkCalendar = () => {};
const M = require(require('path').resolve(process.argv[2]));
const sets = [{}, {share_inn:0.15}, {share_inn:0.5}, {rate:0.10}, {t_dev:2}, {t_dev:4}, {t_inv:4}, {t_inv:6},
  {loss_limit_end:2028}, {criterion:"crit"}, {mfix:true}, {revenue:280}, {pilot_share:0.3}];
const out = [];
for (const ov of sets) {
  const p = M.P(ov);
  const o = {ov, scn:{}};
  for (const s of M.SCENARIOS) {
    const sch = M.schedule(s,p), rows = M.flows(s,p);
    o.scn[s] = {tv:sch.tv, ind:M.indicators(rows,p.rate), rows:rows.map(r=>[r.capex,r.rev,r.tax,r.cf,r.pv,r.am,r.rnd])};
    if (s!=="BASE"){ const oc=M.outcomes(s,p); o.scn[s].E=oc.E_npv; o.scn[s].items=oc.items.map(i=>i.npv);
      o.scn[s].worst=M.worstNpv(s,p,sch,1); o.scn[s].m=M.criticalM(s,p,o.scn.BASE.ind.npv,sch); }
  }
  out.push(o);
}
const p0 = M.P({});
const mc = M.monteCarlo(p0, 1000, 20261107);
const thr = M.thr56(p0);
require('fs').writeFileSync(process.argv[3], JSON.stringify({out, mc:{scn:mc.scn,d56:mc.d56,best_int:mc.best_int}, thr}));
console.log(["BASE","TRL7","TRL6","TRL5"].map(s=>out[0].scn[s].ind.npv.toFixed(3)).join(" / "));
