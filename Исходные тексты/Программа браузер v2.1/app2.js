/* Автор и разработчик: Postautov_K_V */
/* ================= Версия 2.0. Функции по предложениям по совершенствованию программы ================= */
/* Д1, Д2 реестр исходных данных; Д3, Д4, П1 план и факт, уточнение вероятностей; М1 ставка;
   М6 парные сравнения; П2 чувствительность и пороги; П3 отметка влияния параметров;
   П5 выгрузка в Excel и Word, загрузка из Excel; П6 пакетный расчет; В3 эталонные примеры;
   Вн1 порядок применения; Вн2 раздел для форм планирования; У1 проверенный диапазон. */

/* Дополнительные сведения, которые не участвуют в расчете и сохраняются в наборе данных */
let EXTRA = { reg: {}, versions: [], bayes: { n0: 10, obs: [[0,0],[0,0],[0,0],[0,0],[0,0]] },
              forms: { name: "", trl_now: "", start: "", reserve: "" },
              wacc: { we: "", ke: "", kd: "" }, ahp: null,
              audit: { who: "", date: "", indep: false, items: {} } };
let BATCH = [];
let SENSX = null;          // результаты расширенной чувствительности
const ST_NAMES = { D: "Подтвержден документом", R: "Расчетный прогноз", E: "Экспертная оценка", T: "Тестовое значение" };
const KT_LIST = ["КТ-0", "КТ-1", "КТ-2", "КТ-3", "КТ-4", "КТ-5"];

function loadExtra(o) {
  const x = JSON.parse(JSON.stringify(o));
  if (x.reg && typeof x.reg === "object") EXTRA.reg = x.reg;
  if (Array.isArray(x.versions)) EXTRA.versions = x.versions.filter(v => v && v.inp && typeof v.inp === "object");
  if (x.bayes && Array.isArray(x.bayes.obs) && x.bayes.obs.length === 5) EXTRA.bayes = x.bayes;
  if (x.forms && typeof x.forms === "object") EXTRA.forms = Object.assign(EXTRA.forms, x.forms);
  if (x.wacc && typeof x.wacc === "object") EXTRA.wacc = Object.assign(EXTRA.wacc, x.wacc);
  if (x.ahp && Array.isArray(x.ahp) && x.ahp.length === 6) EXTRA.ahp = x.ahp;
  if (x.audit && typeof x.audit === "object") EXTRA.audit = Object.assign({ who: "", date: "", indep: false, items: {} }, x.audit);
}

/* ---------- расчет набора без интерфейса ---------- */
function evalCand(cand) {
  const p = MODEL.P(cand);
  const R = { p: p, scn: {} };
  SC.forEach(s => {
    const sch = MODEL.schedule(s, p), rows = MODEL.flows(s, p, 0, [], sch);
    R.scn[s] = { sch: sch, rows: rows, ind: MODEL.indicators(rows, p.rate) };
  });
  R.base = R.scn.BASE.ind.npv;
  INTEG.forEach(s => { R.scn[s].adv = R.scn[s].ind.npv - R.base; R.scn[s].out = MODEL.outcomes(s, p, R.scn[s].sch); });
  return R;
}
/* Расчетный показатель сценария: для Базового ЧДД, для сценариев интеграции ожидаемый ЧДД */
const metricOf = (R, s) => s === "BASE" ? R.scn.BASE.ind.npv : R.scn[s].out.E_npv;
const selKey = R => { try { return decision(R).bestKey; } catch (e) { return null; } };
const scnLabel = k => k ? SCL[k] : "допустимого сценария нет";

/* ---------- П3. Влияние параметров на сценарии ---------- */
const ONLY_PICK = ["criterion", "crit_w", "q_evid", "q_load"];
const isMcKey = k => k.startsWith("mc_");
function perturb(f, v) {
  if (f.t === "bool") return !v;
  if (f.t === "sel") return v;
  if (Array.isArray(v)) return v.length ? v.map(x => x === 0 ? (f.p ? 0.01 : 1) : x * 1.1) : [1];
  if (f.t === "int") return v + 1;
  return v === 0 ? (f.p ? 0.01 : 1) : v * 1.1;
}
function influence(cand, R0) {
  const inf = {};
  FIELDS.forEach(([, items]) => items.forEach(f => {
    if (ONLY_PICK.includes(f.k) || isMcKey(f.k)) return;
    const c = Object.assign({}, cand); c[f.k] = perturb(f, cand[f.k]);
    const r = {};
    try {
      const R1 = evalCand(c);
      SC.forEach(s => { const a = metricOf(R0, s), b = metricOf(R1, s); r[s] = !(Math.abs(a - b) <= 1e-9); });
    } catch (e) { SC.forEach(s => r[s] = true); }
    inf[f.k] = r;
  }));
  return inf;
}

/* ---------- У1. Проверенный диапазон ---------- */
/* Проверенный диапазон равен области исходных данных, в которой выполнены проверочные расчеты
   модели: сверка программы с книгой Excel, ставка от 8 до 16 %, отклонение параметров на ±20 %,
   анализ чувствительности программы. Параметры без записи проверенного диапазона не имеют. */
const RANGES = {
  rate: [0.08, 0.16, "ставка от 8 до 16 %"],
  share_inn: [0.10, 0.50, "доля от 10 до 50 %"],
  t_dev: [2, 4, "срок разработки от 2 до 4 лет"],
  t_inv: [4, 6, "срок строительства от 4 до 6 лет"],
  tax: [0.20, 0.30, "ставка налога от 20 до 30 %"],
  pilot_share: [0, 0.40, "от 0 до 40 % инновационной части"],
  loss_limit_end: [2028, 2030, "от 2028 до 2030 года"],
  m2_kd: [1, 1, "проверено только значение 1"], m2_kc: [1, 1, "проверено только значение 1"],
  m2_idle: [0, 0, "проверено только значение 0"], m2_smr: [0, 0, "проверено только значение 0"],
  mc_rho: [0, 0, "проверено только значение 0"], mc_rho_ev: [0, 0, "проверено только значение 0"]
};
function rangeOut(k, st) {
  if (k === "revenue") {
    const r = st.revenue / st.budget;
    return (r < 0.28 - 1e-12 || r > 0.42 + 1e-12) ? "вне проверенного диапазона, отношение выручки к бюджету от 0,28 до 0,42" : "";
  }
  const g = RANGES[k]; if (!g) return "";
  const v = st[k], a = Array.isArray(v) ? v : [v];
  return a.some(x => x < g[0] - 1e-12 || x > g[1] + 1e-12) ? "вне проверенного диапазона, " + g[2] : "";
}
const rangeText = k => k === "revenue" ? "отношение выручки к бюджету от 0,28 до 0,42" : (RANGES[k] ? RANGES[k][2] : "не задан");

function afterCompute(R, cand) {
  R.sel = selKey(R);
  try { R.inf = influence(cand, R); } catch (e) { R.inf = null; }
  markFields();
}
function markFields() {
  FIELDS.forEach(([, items]) => items.forEach(f => {
    const n = document.getElementById("fn_" + f.k); if (!n) return;
    const row = n.parentNode;
    n.innerHTML = ""; row.classList.remove("warn");
    if (!RES) return;
    const w = rangeOut(f.k, STATE);
    if (w) { n.appendChild(el("span", { class: "wr" }, "Внимание, значение " + w + ". ")); row.classList.add("warn"); }
    const sel = RES.sel;
    if (sel && RES.inf && RES.inf[f.k] && !RES.inf[f.k][sel])
      n.appendChild(el("span", { class: "ni" }, "Не влияет на выбранный сценарий «" + SCL[sel] + "»."));
  }));
}

/* ---------- общие элементы ---------- */
function btn(text, fn, cls) { const b = el("button", { class: cls || "sm", type: "button" }, text); b.onclick = fn; return b; }
function inputText(val, onch, attrs) {
  const i = el("input", Object.assign({ type: "text" }, attrs || {})); i.value = val === undefined || val === null ? "" : val;
  i.onchange = () => onch(i.value); return i;
}
const num = s => { const v = parseField(String(s)); return Number.isFinite(v) ? v : null; };
const fmtVal = (k) => { const f = FMAP[k]; if (!f) return String(STATE[k]);
  if (f.t === "bool") return STATE[k] ? "Да" : "Нет";
  if (f.t === "sel") return (f.opts.find(o => o[0] === STATE[k]) || ["", STATE[k]])[1];
  return toShow(f, STATE[k]); };
function setField(k, v) { STATE[k] = v; buildForm(); compute(); }
const ddmmyyyy = d => { const z = n => (n < 10 ? "0" : "") + n; return z(d.getDate()) + "." + z(d.getMonth() + 1) + "." + d.getFullYear(); };

/* ================= Д1, Д2. Реестр исходных данных ================= */
function regRows(editable) {
  const rows = [];
  FIELDS.forEach(([grp, items]) => {
    rows.push([{ html: "<b>" + grp + "</b>" }, "", "", "", "", ""]);
    items.forEach(f => {
      const r = EXTRA.reg[f.k] || {}; const st = r.st || "T";
      let stCell, srcCell;
      if (editable) {
        const s = el("select");
        Object.keys(ST_NAMES).forEach(k => { const o = el("option", { value: k }, ST_NAMES[k]); if (k === st) o.selected = true; s.appendChild(o); });
        s.onchange = () => { EXTRA.reg[f.k] = Object.assign({}, EXTRA.reg[f.k], { st: s.value }); render(); };
        const t = inputText(r.src || "", v => { EXTRA.reg[f.k] = Object.assign({}, EXTRA.reg[f.k], { src: v }); }, { placeholder: "документ-источник" });
        stCell = { node: s }; srcCell = { node: t };
      } else { stCell = ST_NAMES[st]; srcCell = r.src || "—"; }
      let infl = "—";
      if (RES && RES.inf && RES.inf[f.k]) infl = SC.filter(s => RES.inf[f.k][s]).map(s => s === "BASE" ? "Баз." : s).join(", ") || "нет";
      else if (ONLY_PICK.includes(f.k)) infl = "только выбор";
      else if (isMcKey(f.k)) infl = "только имитация";
      const w = rangeOut(f.k, STATE);
      rows.push([f.l, fmtVal(f.k), stCell, srcCell, infl, { html: w ? "<span class='err'>" + w + "</span>" : rangeText(f.k) }]);
    });
  });
  return rows;
}
function nodeTable(head, rows, cls) {
  const t = table(head, rows.map(r => r.map(c => (c && c.node) ? "" : c)), cls);
  const trs = t.querySelectorAll("tbody tr");
  rows.forEach((r, i) => r.forEach((c, j) => { if (c && c.node) { const td = trs[i].children[j]; td.textContent = ""; td.appendChild(c.node); } }));
  return t;
}
function regSummary() {
  const cnt = { D: 0, R: 0, E: 0, T: 0 }; let tot = 0; const exp = [];
  FIELDS.forEach(([, items]) => items.forEach(f => { const st = (EXTRA.reg[f.k] || {}).st || "T"; cnt[st]++; tot++; if (st === "E" || st === "T") exp.push(f.l + " (" + ST_NAMES[st].toLowerCase() + ")"); }));
  return { cnt, tot, exp };
}
function vReg(box) {
  const S = regSummary();
  const w = el("div");
  w.appendChild(el("p", { class: "concl" },
    "Параметров " + S.tot + ". Подтверждено документом " + S.cnt.D + ", расчетный прогноз " + S.cnt.R + ", экспертная оценка " + S.cnt.E
    + ", тестовое значение " + S.cnt.T + ". Доля экспертных и тестовых параметров " + nf((S.cnt.E + S.cnt.T) / S.tot * 100, 0) + " %."));
  w.appendChild(el("p", { class: "note" },
    "Для каждого параметра укажите статус достоверности и документ-источник. Значения по умолчанию являются тестовыми и перед применением на реальном проекте заменяются данными проекта. Графа «Влияет на сценарии» получена пробным изменением параметра на 10 % и показывает сценарии, расчетный показатель которых при этом меняется. Графа «Проверенный диапазон» показывает область, в которой выполнены проверочные расчеты модели."));
  const sc = el("div", { class: "scroll" });
  sc.appendChild(nodeTable(["Параметр", "Значение", "Статус", "Источник", "Влияет на сценарии", "Проверенный диапазон"], regRows(true), "reg"));
  w.appendChild(sc);
  const bar = el("div", { class: "bar" });
  bar.appendChild(btn("Выгрузить реестр в CSV", () => csv(["Параметр", "Значение", "Статус", "Источник", "Влияет на сценарии", "Проверенный диапазон"],
    regRows(false).map(r => r.map(c => c && c.html !== undefined ? c.html.replace(/<[^>]+>/g, "") : c)), "Реестр исходных данных")));
  w.appendChild(bar);
  box.appendChild(card("Реестр исходных данных", w));
}

/* ================= М1. Ставка дисконтирования ================= */
function outcomeRows(s, p, sch) {
  const out = MODEL.outcomes(s, p, sch);
  const ev = out.events.filter(a => a.aff);
  return out.items.map(it => {
    const extra = [], dd = it.delay;
    ev.forEach((a, i) => { if (it.combo[i]) extra.push([a.t, a.cost]); });
    return { prob: it.prob, rows: MODEL.flows(s, p, dd, extra, sch) };
  });
}
function rootRate(f) {
  const grid = []; for (let r = 0; r <= 1.0001; r += 0.01) grid.push(r);
  for (let i = 1; i < grid.length; i++) {
    let a = grid[i - 1], b = grid[i], fa = f(a), fb = f(b);
    if (fa === 0) return a;
    if (fa * fb < 0) { for (let k = 0; k < 80; k++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) { b = m; } else { a = m; fa = fm; } } return (a + b) / 2; }
  }
  return null;
}
function rateData(R) {
  const p = R.p, rb = R.scn.BASE.rows;
  const res = SC.map(s => {
    const i = R.scn[s].ind;
    const o = { key: s, irr: i.irr, margin: i.irr === null ? null : (i.irr - p.rate) * 100 };
    if (s !== "BASE") {
      const rs = R.scn[s].rows;
      o.adv0 = rootRate(r => MODEL.npv_at(rs, r) - MODEL.npv_at(rb, r));
      const it = outcomeRows(s, p, R.scn[s].sch);
      o.advE = rootRate(r => it.reduce((a, x) => a + x.prob * MODEL.npv_at(x.rows, r), 0) - MODEL.npv_at(rb, r));
      o.irrE = rootRate(r => it.reduce((a, x) => a + x.prob * MODEL.npv_at(x.rows, r), 0));
    }
    return o;
  });
  return res;
}
function rateCard(R, forReport) {
  const D = rateData(R), pc = v => v === null || v === undefined ? "не достигается от 0 до 100 %" : nf(v * 100, 2);
  const w = el("div");
  w.appendChild(table(["Сценарий", "ВНД, %", "Запас по ставке, п.п.", "Ставка нулевого ожидаемого ЧДД, %",
    "Ставка, при которой исчезает преимущество над Базовым, без событий, %", "То же с ожидаемыми потерями, %"],
    D.map(d => [SCL[d.key], pc(d.irr), d.margin === null ? "—" : nf(d.margin, 2), d.key === "BASE" ? pc(d.irr) : pc(d.irrE),
      d.key === "BASE" ? "—" : pc(d.adv0), d.key === "BASE" ? "—" : pc(d.advE)]), "wide"));
  w.appendChild(el("p", { class: "note" },
    "Запас по ставке равен разности внутренней нормы доходности и принятой ставки " + nf(R.p.rate * 100, 1)
    + " %. Ставка исчезновения преимущества равна наименьшему корню разности ЧДД сценария интеграции и Базового сценария в диапазоне от 0 до 100 %. При ставке, близкой к нулю, преимущество определяется только недисконтированными затратами, поскольку срок эксплуатации во всех сценариях одинаков. Если корень не найден, преимущество сохраняется во всем диапазоне ставок от 0 до 100 %."));
  if (!forReport) {
    w.appendChild(el("h4", null, "Расчет ставки по средневзвешенной стоимости капитала"));
    const f = el("div", { class: "frm" });
    const W = EXTRA.wacc;
    const add = (lab, key) => { f.appendChild(el("label", null, lab)); f.appendChild(inputText(W[key], v => { W[key] = v; render(); })); };
    add("Доля собственного капитала, %", "we"); add("Стоимость собственного капитала, %", "ke"); add("Стоимость заемного капитала, %", "kd");
    w.appendChild(f);
    const we = num(W.we), ke = num(W.ke), kd = num(W.kd);
    if (we !== null && ke !== null && kd !== null && we >= 0 && we <= 100) {
      const wacc = we / 100 * ke / 100 + (1 - we / 100) * kd / 100 * (1 - R.p.tax);
      w.appendChild(el("p", { class: "concl" }, "Средневзвешенная стоимость капитала " + nf(wacc * 100, 2)
        + " % годовых при ставке налога на прибыль " + nf(R.p.tax * 100, 0) + " %. Принятая ставка " + nf(R.p.rate * 100, 2) + " %."));
      const b = btn("Принять как ставку дисконтирования", () => setField("rate", +wacc.toFixed(6)));
      w.appendChild(b);
    } else w.appendChild(el("p", { class: "note" }, "Заполните три поля, чтобы получить ставку. Расчет ведется в постоянных ценах, поэтому составляющие задаются в реальном выражении. Источником служит корпоративная норма доходности или финансовая модель проекта."));
  }
  return w;
}
const vSum18 = vSum;
vSum = function (box) { vSum18(box); box.appendChild(card("Обоснование ставки и запас по ставке", rateCard(RES))); };

/* ================= М6. Парные сравнения весов критериев ================= */
const RI6 = 1.24;
function ahpCalc(A) {
  const n = A.length;
  const g = A.map(r => Math.pow(r.reduce((a, x) => a * x, 1), 1 / n));
  const s = g.reduce((a, x) => a + x, 0), w = g.map(x => x / s);
  const Aw = A.map(r => r.reduce((a, x, j) => a + x * w[j], 0));
  const lam = Aw.reduce((a, x, i) => a + x / w[i], 0) / n;
  const ci = (lam - n) / (n - 1);
  return { w, lam, ci, cr: ci / RI6 };
}
function parseSaaty(s) {
  s = String(s).trim().replace(",", ".");
  const m = s.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  const v = m ? (+m[1]) / (+m[2]) : +s;
  return (Number.isFinite(v) && v >= 1 / 9 - 1e-9 && v <= 9 + 1e-9) ? v : null;
}
function ahpCard() {
  if (!EXTRA.ahp) { const w = STATE.crit_w; EXTRA.ahp = w.map(a => w.map(b => b > 0 ? a / b : 1)); }
  const A = EXTRA.ahp, n = 6, names = MODEL.CRIT_NAMES;
  const w = el("div");
  w.appendChild(el("p", { class: "note" },
    "Заполните верхнюю часть матрицы, сравнивая критерий строки с критерием столбца по шкале от 1/9 до 9. Значение 1 означает равную важность, 3 умеренное превосходство, 5 существенное, 7 сильное, 9 абсолютное. Нижняя часть заполняется обратными значениями. Исходная матрица построена по действующим весам и согласована полностью."));
  const t = el("table", { class: "ahp" }); const tr0 = el("tr"); tr0.appendChild(el("th", null, ""));
  names.forEach(nm => tr0.appendChild(el("th", null, nm))); t.appendChild(tr0);
  for (let i = 0; i < n; i++) {
    const tr = el("tr"); tr.appendChild(el("th", null, names[i]));
    for (let j = 0; j < n; j++) {
      const td = el("td", { class: "n" });
      if (j > i) {
        const inp = inputText(+A[i][j].toFixed(3), v => { const x = parseSaaty(v); if (x === null) { inp.style.borderColor = "#B03030"; return; } A[i][j] = x; A[j][i] = 1 / x; render(); });
        td.appendChild(inp);
      } else td.textContent = nf(A[i][j], i === j ? 0 : 3);
      tr.appendChild(td);
    }
    t.appendChild(tr);
  }
  w.appendChild(t);
  const r = ahpCalc(A);
  w.appendChild(table(["Критерий", "Вес по парным сравнениям, %", "Действующий вес, %"], names.map((nm, i) => [nm, nf(r.w[i] * 100, 1), nf(STATE.crit_w[i], 1)])));
  w.appendChild(el("p", { class: r.cr <= 0.1 ? "concl" : "err" },
    "Наибольшее собственное число " + nf(r.lam, 3) + ", индекс согласованности " + nf(r.ci, 3) + ", отношение согласованности " + nf(r.cr, 3)
    + (r.cr <= 0.1 ? ". Суждения согласованы, отношение не превышает 0,10." : ". Отношение превышает 0,10, суждения следует пересмотреть.")));
  const bar = el("div", { class: "bar" });
  bar.appendChild(btn("Применить веса", () => {
    const v = r.w.map(x => Math.round(x * 1000) / 10); const d = Math.round((100 - v.reduce((a, x) => a + x, 0)) * 10) / 10;
    v[v.indexOf(Math.max(...v))] = Math.round((Math.max(...v) + d) * 10) / 10; setField("crit_w", v);
  }));
  bar.appendChild(btn("Построить по действующим весам", () => { EXTRA.ahp = null; render(); }));
  w.appendChild(bar);
  return w;
}
/* Устойчивость выбора к весам: случайные веса равномерно распределены на симплексе */
function weightStability(d) {
  if (!d.opts || d.opts.length < 2) return null;
  const rnd = rngMake(20261206); let same = 0; const N = 2000;
  for (let k = 0; k < N; k++) {
    const e = [0, 0, 0, 0, 0, 0].map(() => -Math.log(1 - rnd.u())), s = e.reduce((a, x) => a + x, 0);
    const opts = MODEL.scoreOptions(d.opts.map(o => Object.assign({}, o)), e.map(x => x / s));
    const best = opts.slice().sort((a, b) => b.total - a.total || a.tv - b.tv)[0];
    if (best.key === d.bestKey) same++;
  }
  return same / N;
}
const vPick18 = vPick;
vPick = function (box) {
  vPick18(box);
  const d = decision(RES);
  if (d.opts) {
    const st = weightStability(d);
    if (st !== null) box.appendChild(card("Устойчивость выбора к весам критериев", el("p", { class: "concl" },
      "При 2000 наборах случайных весов, равномерно распределенных на множестве весов с суммой 100 %, выбранный вариант сохраняется в " + nf(st * 100, 1) + " % наборов.")));
    box.appendChild(card("Веса критериев методом парных сравнений", ahpCard()));
  }
};

/* ================= П2. Расширенная чувствительность и пороги ================= */
const TORN_SKIP = ["first_tax_year", "loss_limit_end", "criterion", "crit_w", "q_evid", "q_load", "w_time", "w_tax", "stage_share", "load", "tr_years", "kr_years"];
function tornado(cand, scn, dev, kind) {
  const R0 = evalCand(cand);
  const val = R => kind === "adv" ? metricOf(R, scn) - R.base : metricOf(R, scn);
  const v0 = val(R0), out = [];
  FIELDS.forEach(([, items]) => items.forEach(f => {
    if (TORN_SKIP.includes(f.k) || isMcKey(f.k) || f.t === "bool" || f.t === "sel") return;
    const x = cand[f.k];
    if (Array.isArray(x) ? x.every(v => v === 0) : x === 0) return;
    const res = [];
    [-dev, dev].forEach(dv => {
      const c = Object.assign({}, cand);
      const sc = v => f.t === "int" ? Math.round(v * (1 + dv)) : v * (1 + dv);
      c[f.k] = Array.isArray(x) ? x.map(sc) : sc(x);
      try { validateInputs(c); res.push(val(evalCand(c))); } catch (e) { res.push(null); }
    });
    out.push({ k: f.k, l: f.l, lo: res[0], hi: res[1], range: Math.abs((res[1] === null ? v0 : res[1]) - (res[0] === null ? v0 : res[0])) });
  }));
  out.sort((a, b) => b.range - a.range);
  return { v0, rows: out };
}
function tornadoChart(T, title) {
  const rows = T.rows.filter(r => r.range > 1e-9).slice(0, 16);
  const W = 720, rh = 22, L = 300, Rr = 20, Tp = 30, H = Tp + rows.length * rh + 30;
  const s = svgBox(W, H);
  s.appendChild(sv("text", { x: 0, y: 16, class: "ct" }, title));
  const vals = rows.flatMap(r => [r.lo, r.hi].filter(v => v !== null)).concat([T.v0]);
  let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
  const x = v => L + (v - lo) / (hi - lo) * (W - L - Rr);
  rows.forEach((r, i) => {
    const y = Tp + i * rh;
    s.appendChild(sv("text", { x: L - 6, y: y + 15, class: "ax", "text-anchor": "end" }, r.l.length > 52 ? r.l.slice(0, 50) + "…" : r.l));
    [[r.lo, "#C4690E"], [r.hi, "#2F6FC0"]].forEach(([v, c]) => {
      if (v === null) return;
      const a = Math.min(x(v), x(T.v0)), b = Math.max(x(v), x(T.v0));
      s.appendChild(sv("rect", { x: a, y: y + 4, width: Math.max(1, b - a), height: rh - 8, fill: c, opacity: 0.85 }));
    });
  });
  s.appendChild(sv("line", { x1: x(T.v0), x2: x(T.v0), y1: Tp - 4, y2: H - 26, class: "zero" }));
  for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; s.appendChild(sv("text", { x: x(v), y: H - 8, class: "ax", "text-anchor": "middle" }, nf(v, 0))); }
  return s;
}
function twoFactor(cand, scn, kind) {
  const rates = [0.08, 0.09, 0.10, 0.11, 0.12, 0.13, 0.14, 0.15, 0.16], revs = [0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3];
  return { rates, revs, cells: rates.map(r => revs.map(m => {
    const p = MODEL.P(Object.assign({}, cand, { rate: r, revenue: cand.revenue * m }));
    const v = MODEL.npv(MODEL.flows(scn, p)), b = MODEL.npv(MODEL.flows("BASE", p));
    return kind === "adv" ? v - b : v;
  })) };
}
const THR_KEYS = ["revenue", "rate", "budget", "share_inn", "t_dev", "t_inv", "salary_k", "tax", "pilot_share", "m2_kd", "m2_kc"];
function thresholds(cand, scn) {
  const R0 = evalCand(cand), sel0 = selKey(R0);
  const ms = []; for (let m = 0.05; m <= 3.0001; m += 0.05) ms.push(+m.toFixed(2));
  const at = (k, m) => { const c = Object.assign({}, cand); const x = cand[k]; c[k] = Array.isArray(x) ? x.map(v => v * m) : x * m; return c; };
  const root = (k, g) => {
    let prev = null, pm = null; let best = null;
    for (const m of ms) {
      let v; try { const c = at(k, m); validateInputs(c); v = g(evalCand(c)); } catch (e) { prev = null; continue; }
      if (prev !== null && prev * v <= 0) {
        let a = pm, b = m, fa = prev;
        for (let i = 0; i < 40; i++) { const mid = (a + b) / 2; let fm; try { fm = g(evalCand(at(k, mid))); } catch (e) { break; } if (fa * fm <= 0) b = mid; else { a = mid; fa = fm; } }
        const r = (a + b) / 2; if (best === null || Math.abs(r - 1) < Math.abs(best - 1)) best = r;
      }
      prev = v; pm = m;
    }
    return best;
  };
  const sw = k => {   // ближайшая смена выбранного сценария
    let best = null, who = null;
    for (const m of ms) {
      if (Math.abs(m - 1) < 1e-9) continue;
      try { const c = at(k, m); validateInputs(c); const s = selKey(evalCand(c));
        if (s !== sel0 && (best === null || Math.abs(m - 1) < Math.abs(best - 1))) { best = m; who = s; } } catch (e) { }
    }
    return best === null ? null : { m: best, who };
  };
  return { sel0, rows: THR_KEYS.map(k => {
    const x = cand[k], base = Array.isArray(x) ? x[0] : x;
    const f = FMAP[k], r4 = v => +(+v).toPrecision(4);
    const show = m => m === null ? "не достигается" : toShow(f, Array.isArray(x) ? x.map(v => r4(v * m)) : r4(x * m));
    const z0 = root(k, R => R.scn.BASE.ind.npv), z1 = root(k, R => metricOf(R, scn)), z2 = root(k, R => metricOf(R, scn) - R.base), s = sw(k);
    return [f.l, toShow(f, x), show(z0), show(z1), show(z2), s ? show(s.m) + " (" + scnLabel(s.who) + ")" : "не меняется от 5 до 300 %"];
  }) };
}
function sensExtra(box) {
  const S = SENSX && SENSX.R === RES ? SENSX : (SENSX = { R: RES, scn: RES.sel || "TRL6", dev: 0.2, kind: "val" });
  const w = el("div");
  const bar = el("div", { class: "bar" });
  const ss = el("select"); SC.forEach(s => { const o = el("option", { value: s }, SCL[s]); if (s === S.scn) o.selected = true; ss.appendChild(o); });
  ss.onchange = () => { S.scn = ss.value; S.T = S.F = S.H = null; render(); };
  const ks = el("select"); [["val", "Расчетный показатель сценария"], ["adv", "Преимущество к Базовому"]].forEach(([v, t]) => { const o = el("option", { value: v }, t); if (v === S.kind) o.selected = true; ks.appendChild(o); });
  ks.onchange = () => { S.kind = ks.value; S.T = S.F = null; render(); };
  const ds = el("select"); [0.1, 0.2, 0.3].forEach(v => { const o = el("option", { value: String(v) }, "±" + v * 100 + " %"); if (v === S.dev) o.selected = true; ds.appendChild(o); });
  ds.onchange = () => { S.dev = +ds.value; S.T = null; render(); };
  bar.appendChild(el("span", null, "Сценарий")); bar.appendChild(ss); bar.appendChild(ks); bar.appendChild(ds);
  bar.appendChild(btn("Построить диаграмму влияния", () => { S.T = tornado(STATE, S.scn, S.dev, S.kind); S.F = twoFactor(STATE, S.scn, S.kind); render(); }, "pri sm"));
  w.appendChild(bar);
  w.appendChild(el("p", { class: "note" }, "Расчетный показатель равен ЧДД для Базового сценария и ожидаемому ЧДД для сценариев интеграции. Каждый параметр отклоняется вниз и вверх при прочих неизменных значениях. Параметры с нулевым значением, доли с суммой 100 %, календарные годы и экспертные оценки выбора не отклоняются. Прочерк означает, что отклоненный набор не проходит проверку исходных данных."));
  if (S.T) {
    w.appendChild(tornadoChart(S.T, ""));
    w.appendChild(legend([{ k: "Отклонение вниз", c: "#C4690E" }, { k: "Отклонение вверх", c: "#2F6FC0" }]));
    w.appendChild(table(["Параметр", "Значение при отклонении вниз, млн руб.", "Значение при отклонении вверх, млн руб.", "Размах, млн руб."],
      S.T.rows.map(r => [r.l, nf(r.lo, 1), nf(r.hi, 1), nf(r.range, 1)]), "wide"));
    w.appendChild(el("p", { class: "note" }, "Значение показателя при исходных данных " + nf(S.T.v0, 1) + " млн руб."));
  }
  box.appendChild(card("Влияние параметров, сценарий «" + SCL[S.scn] + "»", w));
  if (S.F) {
    const F = S.F;
    const w2 = el("div");
    w2.appendChild(table(["Ставка, % \\ выручка, %"].concat(F.revs.map(m => nf(m * 100, 0))),
      F.rates.map((r, i) => [nf(r * 100, 0)].concat(F.cells[i].map(v => ({ html: v < 0 ? "<span class='err'>" + nf(v, 1) + "</span>" : nf(v, 1) }))))));
    w2.appendChild(el("p", { class: "note" }, (S.kind === "adv" ? "Преимущество ЧДД сценария «" + SCL[S.scn] + "» над Базовым" : "ЧДД сценария «" + SCL[S.scn] + "»")
      + " без учета событий доработки, млн руб. Выручка задана в процентах от введенного значения. Отрицательные значения выделены."));
    box.appendChild(card("Двухфакторная таблица по ставке и выручке", w2));
  }
  const w3 = el("div");
  w3.appendChild(el("p", { class: "note" }, "Для каждого параметра найдено значение, при котором обращается в ноль ЧДД Базового сценария, расчетный показатель сценария «" + SCL[S.scn] + "» и его преимущество над Базовым, а также ближайшее значение, при котором правило выбора дает другой сценарий. Поиск ведется от 5 до 300 % введенного значения при прочих неизменных параметрах. Расчет занимает несколько секунд."));
  w3.appendChild(btn("Найти пороговые значения", ev => { ev.target.textContent = "Идет расчет, ожидайте"; ev.target.disabled = true; setTimeout(() => { S.H = thresholds(STATE, S.scn); render(); }, 30); }, "pri sm"));
  if (S.H) w3.appendChild(table(["Параметр", "Введенное значение", "ЧДД Базового = 0", "Показатель сценария = 0", "Преимущество = 0", "Смена выбранного сценария"], S.H.rows, "wide"));
  box.appendChild(card("Пороговые значения параметров", w3));
}
const vSens18 = vSens;
vSens = function (box) { vSens18(box); sensExtra(box); };

/* ================= П1, Д3, Д4. План и факт ================= */
function versionResult(R) {
  const d = decision(R);
  return { npv: SC.map(s => R.scn[s].ind.npv), E: SC.map(s => metricOf(R, s)), tv: SC.map(s => R.scn[s].sch.tv),
           sel: d.bestKey, crit: d.criterion };
}
function chain(A, B) {
  const keys = []; FIELDS.forEach(([, items]) => items.forEach(f => keys.push(f.k)));
  Object.keys(DEFAULTS).forEach(k => { if (!keys.includes(k)) keys.push(k); });
  const R0 = evalCand(A), sel = selKey(R0) || "TRL6";
  const meas = R => ({ b: R.scn.BASE.ind.npv, m: metricOf(R, sel), tv: R.scn[sel].sch.tv, s: selKey(R) });
  let cur = Object.assign({}, A), prev = meas(R0); const rows = [];
  keys.forEach(k => {
    if (JSON.stringify(A[k]) === JSON.stringify(B[k])) return;
    cur = Object.assign({}, cur, { [k]: B[k] });
    let m; try { m = meas(evalCand(cur)); } catch (e) { m = null; }
    const f = FMAP[k], show = v => f ? (f.t === "bool" ? (v ? "Да" : "Нет") : f.t === "sel" ? v : toShow(f, v)) : String(v);
    rows.push([f ? f.l : k, show(A[k]), show(B[k]), m ? nf(m.b - prev.b, 2) : "—", m ? nf(m.m - prev.m, 2) : "—", m ? nf(m.tv - prev.tv, 3) : "—", m ? scnLabel(m.s) : "—"]);
    if (m) prev = m;
  });
  const end = meas(evalCand(B)), st = meas(R0);
  rows.push([{ html: "<b>Итого</b>" }, "", "", nf(end.b - st.b, 2), nf(end.m - st.m, 2), nf(end.tv - st.tv, 3), scnLabel(end.s)]);
  return { sel, rows };
}
function pfTable(forReport) {
  const V = EXTRA.versions, first = V.length ? V[0].res.sel : null;
  return table(["№", "Точка", "Дата", "Основание", "ЧДД Базового", "Ожид. ЧДД TRL7", "Ожид. ЧДД TRL6", "Ожид. ЧДД TRL5", "Выбранный сценарий", "Ввод выбранного, лет", "Выбор совпадает с первой версией"],
    V.map((v, i) => { const r = v.res, si = SC.indexOf(r.sel);
      return [String(i + 1), v.kt, v.date || "—", v.basis || "—", nf(r.E[0], 1), nf(r.E[1], 1), nf(r.E[2], 1), nf(r.E[3], 1), scnLabel(r.sel), si >= 0 ? nf(r.tv[si], 2) : "—",
        i === 0 ? "исходная оценка" : (r.sel === first ? "да" : { html: "<b class='n'>нет</b>" })]; }), "wide");
}
function vPF(box) {
  const V = EXTRA.versions;
  const w = el("div");
  w.appendChild(el("p", { class: "note" }, "В каждой контрольной точке сохраните расчет по уточненным исходным данным. Первая версия фиксирует исходную оценку на стадии замысла по прогнозным данным. Апробация модели считается успешной, если выбранный сценарий по фактическим данным совпадает с исходной оценкой. Версии сохраняются в файле набора данных."));
  const f = el("div", { class: "frm" });
  const kt = el("select"); KT_LIST.forEach(k => kt.appendChild(el("option", { value: k }, k)));
  const dt = el("input", { type: "date" }); const bs = el("input", { type: "text", placeholder: "основание изменения исходных данных" });
  f.appendChild(el("label", null, "Контрольная точка")); f.appendChild(kt);
  f.appendChild(el("label", null, "Дата")); f.appendChild(dt);
  f.appendChild(el("label", null, "Основание")); f.appendChild(bs);
  w.appendChild(f);
  w.appendChild(btn("Сохранить текущий расчет как версию", () => {
    if (!RES) return;
    V.push({ kt: kt.value, date: dt.value ? ddmmyyyy(new Date(dt.value)) : "", basis: bs.value, inp: JSON.parse(JSON.stringify(STATE)), res: versionResult(RES) });
    render();
  }, "pri sm"));
  if (V.length) {
    w.appendChild(pfTable());
    const bar = el("div", { class: "bar" });
    const vs = el("select"); V.forEach((v, i) => vs.appendChild(el("option", { value: String(i) }, (i + 1) + ". " + v.kt + " " + (v.date || ""))));
    bar.appendChild(vs);
    bar.appendChild(btn("Загрузить версию в форму", () => { const v = V[+vs.value]; const c = Object.assign({}, DEFAULTS, v.inp); try { validateInputs(c); STATE = c; buildForm(); compute(); } catch (e) { alert("Версия не загружена. " + e.message); } }));
    bar.appendChild(btn("Удалить версию", () => { V.splice(+vs.value, 1); render(); }));
    w.appendChild(bar);
  }
  box.appendChild(card("Версии исходных данных по контрольным точкам", w));

  if (V.length >= 2) {
    const w2 = el("div");
    const bar = el("div", { class: "bar" });
    const a = el("select"), b = el("select");
    V.forEach((v, i) => { a.appendChild(el("option", { value: String(i) }, (i + 1) + ". " + v.kt)); b.appendChild(el("option", { value: String(i) }, (i + 1) + ". " + v.kt)); });
    a.value = String(EXTRA._pa !== undefined ? EXTRA._pa : 0); b.value = String(EXTRA._pb !== undefined ? EXTRA._pb : V.length - 1);
    bar.appendChild(el("span", null, "Версия плана")); bar.appendChild(a); bar.appendChild(el("span", null, "версия факта")); bar.appendChild(b);
    bar.appendChild(btn("Разложить отклонение", () => { EXTRA._pa = +a.value; EXTRA._pb = +b.value; render(); }, "pri sm"));
    w2.appendChild(bar);
    if (EXTRA._pa !== undefined) {
      const A = Object.assign({}, DEFAULTS, V[EXTRA._pa].inp), B = Object.assign({}, DEFAULTS, V[EXTRA._pb].inp);
      const C = chain(A, B);
      w2.appendChild(table(["Параметр", "План", "Факт", "Изменение ЧДД Базового", "Изменение показателя «" + SCL[C.sel] + "»", "Изменение срока ввода, лет", "Выбор после замены"], C.rows, "wide"));
      w2.appendChild(el("p", { class: "note" }, "Отклонение разложено методом цепных подстановок. Параметры плана заменяются фактическими по одному в порядке формы ввода, и изменение показателя после каждой замены относится на этот параметр. Результат разложения зависит от порядка замены. Суммы в млн руб."));
    }
    box.appendChild(card("Разложение отклонения между версиями", w2));
  }

  /* Д4. Байесовское уточнение вероятностей */
  const Bz = EXTRA.bayes, w3 = el("div");
  w3.appendChild(el("p", { class: "note" }, "Экспертная вероятность события принимается средним бета-распределения с весом, равным условному числу наблюдений. По каждому уровню введите число контрольных точек, в которых событие могло наступить, и число наступивших событий. Уточненная вероятность равна отношению суммы априорных и фактических наступлений к сумме априорных и фактических наблюдений. Вес 10 принят как допущение и требует обоснования."));
  const f3 = el("div", { class: "frm" });
  f3.appendChild(el("label", null, "Вес экспертной оценки, наблюдений")); f3.appendChild(inputText(Bz.n0, v => { const x = num(v); if (x !== null && x > 0) Bz.n0 = x; render(); }));
  w3.appendChild(f3);
  const post = [];
  const rows = [5, 6, 7, 8, 9].map((k, i) => {
    const p0 = STATE.p_ev[i], [n, m] = Bz.obs[i], a = p0 * Bz.n0 + m, b = (1 - p0) * Bz.n0 + (n - m);
    const mean = a / (a + b), sd = Math.sqrt(a * b / ((a + b) * (a + b) * (a + b + 1)));
    post.push(mean);
    return ["TRL" + k, nf(p0 * 100, 1), { node: inputText(n, v => { const x = num(v); if (x !== null && x >= 0 && Number.isInteger(x)) { Bz.obs[i][0] = x; Bz.obs[i][1] = Math.min(Bz.obs[i][1], x); } render(); }) },
      { node: inputText(m, v => { const x = num(v); if (x !== null && x >= 0 && Number.isInteger(x) && x <= Bz.obs[i][0]) Bz.obs[i][1] = x; render(); }) },
      nf(mean * 100, 2), nf(sd * 100, 2)];
  });
  w3.appendChild(nodeTable(["Событие", "Экспертная вероятность, %", "Наблюдений", "Наступило", "Уточненная вероятность, %", "Стандартное отклонение, п.п."], rows));
  w3.appendChild(btn("Перенести уточненные вероятности в форму", () => setField("p_ev", post.map(x => +x.toFixed(6))), "pri sm"));
  box.appendChild(card("Уточнение вероятностей событий по фактическим данным", w3));
}

/* ================= Вн2. Раздел для форм планирования ================= */
const KT_DEC = {
  BASE: ["Начало разработки", "Подтверждение уровня на опытной инфраструктуре", "Подтверждение уровня на опытной инфраструктуре", "Подтверждение уровня на опытной инфраструктуре", "Подтверждение уровня на опытной инфраструктуре", "Подтверждение TRL9 на опытной инфраструктуре, начало строительства"],
  TRL7: ["Начало разработки", "Контроль хода разработки", "Контроль хода разработки", "Начало проектной документации", "Допуск к работам под нагрузкой", "Приемка и ввод в эксплуатацию"],
  TRL6: ["Начало разработки", "Контроль хода разработки", "Начало проектной документации", "Допуск к пусконаладочным работам", "Допуск к работам под нагрузкой", "Приемка и ввод в эксплуатацию"],
  TRL5: ["Начало разработки", "Начало проектной документации", "Начало поставки", "Допуск к пусконаладочным работам", "Допуск к работам под нагрузкой", "Приемка и ввод в эксплуатацию"]
};
const ENTRY_LVL = { BASE: 9, TRL7: 7, TRL6: 6, TRL5: 5 };
function formsData(R) {
  const F = EXTRA.forms, d = decision(R), k = d.bestKey || "BASE", sch = R.scn[k].sch;
  const start = F.start ? new Date(F.start) : new Date(R.p.first_tax_year, 0, 1);
  const at = t => ddmmyyyy(new Date(start.getTime() + t * 365.25 * 86400000));
  const place = lv => (k === "BASE" || lv <= ENTRY_LVL[k]) ? "опытная инфраструктура или разработчик" : "объект строительства";
  const kt = KT_LIST.map((n, i) => { const t = i === 0 ? 0 : sch.conf[i + 2]; const lv = i === 0 ? "—" : "TRL" + (i + 4);
    return [n, lv, nf(t, 2), at(t), i === 0 ? "—" : place(i + 4), KT_DEC[k][i]]; });
  const o = k === "BASE" ? null : R.scn[k].out;
  const main = [
    ["Наименование инновационного решения", F.name || "не заполнено"],
    ["Достигнутый уровень готовности на дату расчета", F.trl_now ? "TRL" + F.trl_now : "не заполнено"],
    ["Требуемый уровень готовности на входе в инвестиционный проект", "TRL" + ENTRY_LVL[k] + (k === "BASE" ? " (вход после завершения разработки)" : "")],
    ["Выбранная точка входа", scnLabel(d.bestKey)],
    ["Критерий выбора", d.criterion],
    ["Начало проектной документации", at(sch.st[1]) + " (" + nf(sch.st[1], 2) + " года от начала разработки)"],
    ["Ввод объекта в эксплуатацию", at(sch.tv) + " (" + nf(sch.tv, 2) + " года)"],
    ["ЧДД Базового сценария, млн руб.", nf(R.base, 1)],
    ["Ожидаемый ЧДД выбранного сценария, млн руб.", nf(metricOf(R, k), 1)],
    ["Преимущество над Базовым с учетом ожидаемых потерь, млн руб.", o ? nf(o.E_npv - R.base, 1) : "—"],
    ["Ожидаемые потери от доработок, млн руб.", o ? nf(o.E_loss, 2) : "—"],
    ["Резервное решение", F.reserve || "не заполнено"]];
  return { main, kt };
}
function formsTables(R) {
  const D = formsData(R), w = el("div");
  w.appendChild(table(["Сведение", "Значение"], D.main, "wide"));
  w.appendChild(el("h4", null, "Контрольные точки интеграции"));
  w.appendChild(table(["Точка", "Подтверждаемый уровень", "Срок, лет от начала", "Плановая дата", "Место подтверждения", "Решение"], D.kt, "wide"));
  return w;
}
function vForms(box) {
  const F = EXTRA.forms, w = el("div");
  w.appendChild(el("p", { class: "note" }, "Раздел дополняет формы комплексной целевой программы, обоснования инвестиций и программы внедрения инновационной продукции сведениями об уровне готовности технологии и контрольных точках совмещения. Заполните сведения, которые не следуют из расчета. Даты рассчитываются от даты начала разработки по календарному плану выбранного сценария."));
  const f = el("div", { class: "frm" });
  f.appendChild(el("label", null, "Наименование инновационного решения")); f.appendChild(inputText(F.name, v => { F.name = v; render(); }));
  f.appendChild(el("label", null, "Достигнутый уровень готовности"));
  const s = el("select"); ["", 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(x => { const o = el("option", { value: String(x) }, x ? "TRL" + x : "не задан"); if (String(x) === String(F.trl_now)) o.selected = true; s.appendChild(o); });
  s.onchange = () => { F.trl_now = s.value; render(); }; f.appendChild(s);
  f.appendChild(el("label", null, "Дата начала разработки"));
  const d = el("input", { type: "date" }); d.value = F.start || (RES.p.first_tax_year + "-01-01"); d.onchange = () => { F.start = d.value; render(); }; f.appendChild(d);
  f.appendChild(el("label", null, "Резервное решение")); f.appendChild(inputText(F.reserve, v => { F.reserve = v; render(); }));
  w.appendChild(f);
  box.appendChild(card("Сведения для раздела", w));
  const t = formsTables(RES);
  const bar = el("div", { class: "bar" });
  bar.appendChild(btn("Выгрузить раздел в CSV", () => { const D = formsData(RES); csv(["Сведение", "Значение"], D.main.concat([["", ""], ["Точка", "Плановая дата"]]).concat(D.kt.map(r => [r[0] + " " + r[1] + " " + r[5], r[3]])), "Раздел для форм планирования"); }));
  t.appendChild(bar);
  box.appendChild(card("Раздел «Инновационное решение и контрольные точки интеграции»", t));
}

/* ================= П6. Пакетный расчет ================= */
function batchRow(name, o) {
  try {
    const c = Object.assign({}, DEFAULTS); Object.keys(DEFAULTS).forEach(k => { if (Object.hasOwn(o, k)) c[k] = o[k]; });
    validateInputs(c); const R = evalCand(c), d = decision(R);
    return [name, nf(R.base, 1), nf(metricOf(R, "TRL7"), 1), nf(metricOf(R, "TRL6"), 1), nf(metricOf(R, "TRL5"), 1), d.criterion, d.result, d.bestKey ? nf(R.scn[d.bestKey].sch.tv, 2) : "—"];
  } catch (e) { return [name, { html: "<span class='err'>" + e.message + "</span>" }, "", "", "", "", "", ""]; }
}
function vBatch(box) {
  const w = el("div");
  w.appendChild(el("p", { class: "note" }, "Пакетный расчет выполняет расчет нескольких наборов исходных данных, например вариантов разных проектов или участков одного проекта, и сводит результаты в одну таблицу. Выберите один или несколько файлов наборов в формате JSON, сохраненных программой."));
  const fi = el("input", { type: "file", accept: ".json", multiple: "multiple", style: "display:none" });
  fi.onchange = () => {
    const files = [...fi.files]; let left = files.length;
    files.forEach(fl => { const rd = new FileReader(); rd.onload = () => { let o; try { o = JSON.parse(rd.result); } catch (e) { o = {}; } BATCH.push(batchRow(fl.name, o)); if (--left === 0) render(); }; rd.readAsText(fl); });
    fi.value = "";
  };
  const bar = el("div", { class: "bar" });
  bar.appendChild(btn("Добавить файлы наборов", () => fi.click(), "pri sm"));
  bar.appendChild(btn("Добавить текущий набор", () => { BATCH.push(batchRow("Текущий набор", STATE)); render(); }));
  bar.appendChild(btn("Добавить версии плана и факта", () => { EXTRA.versions.forEach((v, i) => BATCH.push(batchRow("Версия " + (i + 1) + ", " + v.kt, v.inp))); render(); }));
  bar.appendChild(btn("Очистить", () => { BATCH = []; render(); }));
  w.appendChild(bar); w.appendChild(fi);
  const head = ["Набор", "ЧДД Базового", "Ожид. ЧДД TRL7", "Ожид. ЧДД TRL6", "Ожид. ЧДД TRL5", "Критерий", "Выбранный сценарий", "Ввод, лет"];
  if (BATCH.length) {
    w.appendChild(table(head, BATCH, "wide"));
    w.appendChild(btn("Выгрузить сводку в CSV", () => csv(head, BATCH, "Пакетный расчет")));
  }
  box.appendChild(card("Пакетный расчет", w));
}

/* ================= В3. Эталонные примеры ================= */
const ETALON = [
  ["Тестовый набор, ставка 12 %", {}, [93.2967, 168.4716, 234.1820, 248.8168]],
  ["Тестовый набор, ставка 8 %", { rate: 0.08 }, [674.2059, 780.8049, 861.1644, 891.3852]],
  ["Тестовый набор, ставка 14 %, отрицательный ЧДД Базового", { rate: 0.14 }, [-53.3368, 7.4025, 66.3009, 74.0392]],
  ["Тестовый набор, ставка 16 %", { rate: 0.16 }, [-148.6858, -100.5726, -47.7821, -46.0486]]
];
function chkExtra(box) {
  const rows = []; let bad = 0;
  const mark = c => { if (!c) bad++; return c ? { html: "<b class='y'>выполнено</b>" } : { html: "<b class='n'>нарушено</b>" }; };
  ETALON.forEach(([name, ov, ref]) => {
    const p = MODEL.P(Object.assign({}, DEFAULTS, ov)), v = SC.map(s => MODEL.npv(MODEL.flows(s, p)));
    rows.push([name, ref.map(x => nf(x, 1)).join(" / "), v.map(x => nf(x, 1)).join(" / "), mark(v.every((x, i) => Math.abs(x - ref[i]) < 5e-4))]);
  });
  { const p = MODEL.P(DEFAULTS), e = INTEG.map(s => MODEL.outcomes(s, p).E_npv), ref = [167.7145, 232.1495, 239.8890];
    rows.push(["Ожидаемый ЧДД TRL7 / TRL6 / TRL5 на тестовом наборе", ref.map(x => nf(x, 1)).join(" / "), e.map(x => nf(x, 1)).join(" / "), mark(e.every((x, i) => Math.abs(x - ref[i]) < 5e-4))]); }
  { const p = MODEL.P(Object.assign({}, DEFAULTS, { p_ev: [0, 0, 0, 0, 0], mfix: true }));
    const ok = INTEG.every(s => { const o = MODEL.outcomes(s, p); return Math.abs(o.E_npv - o.npv0) < 1e-9; });
    rows.push(["При нулевых вероятностях событий ожидаемый ЧДД равен ЧДД без событий", "равенство", ok ? "равенство" : "расхождение", mark(ok)]); }
  { const p0 = MODEL.P(DEFAULTS), p1 = MODEL.P(Object.assign({}, DEFAULTS, { m2_kd: [1.2, 1.2, 1.2] }));
    const d = SC.map(s => MODEL.schedule(s, p1).tv - MODEL.schedule(s, p0).tv);
    const ok = Math.abs(d[0]) < 1e-12 && d.slice(1).every(x => Math.abs(x - 0.17) < 1e-9);
    rows.push(["Удлинение ПД и РД в 1,2 раза сдвигает ввод сценариев интеграции на 0,17 года и не меняет Базовый", "0 / 0,17 / 0,17 / 0,17", d.map(x => nf(x, 2)).join(" / "), mark(ok)]); }
  { const p = MODEL.P(Object.assign({}, DEFAULTS, { m2_kc: [1.5, 1.5, 1.5], m2_idle: [0.01, 0.01, 0.01], m2_smr: [0.02, 0.02, 0.02] }));
    const ref = 0.5 * 0.07 * 650 + 0.03 * 650, v = INTEG.map(s => MODEL.flows(s, p).reduce((a, r) => a + r.m2x, 0));
    rows.push(["Затраты совмещения при удорожании ПИР 1,5, простое 1 % и надбавке 2 %, млн руб.", nf(ref, 2), v.map(x => nf(x, 2)).join(" / "), mark(v.every(x => Math.abs(x - ref) < 1e-9))]); }
  { const M = MODEL.monteCarlo(MODEL.P(DEFAULTS), 1000, 20261107), ref = [13.416748, 80.957729, 141.177862, 150.613065];
    const v = SC.map(s => M.scn[s].p50);
    rows.push(["Имитация, 1000 прогонов, начальное значение 20261107, медиана ЧДД", ref.map(x => nf(x, 1)).join(" / "), v.map(x => nf(x, 1)).join(" / "), mark(v.every((x, i) => Math.abs(x - ref[i]) < 1e-5))]); }
  const R = RES; const revs = SC.map(s => R.scn[s].rows.reduce((a, r) => a + r.rev, 0));
  const eq = revs.every(x => Math.abs(x - revs[0]) < 1e-6);
  rows.push(["Текущие данные. Сценарии сравниваются при равной длительности эксплуатации (равная сумма выручки)", nf(revs[0], 1), revs.map(x => nf(x, 1)).join(" / "),
    (!eq && R.p.resid) ? "различается, учтено остаточной стоимостью" : mark(eq)]);
  const w = el("div");
  w.appendChild(el("p", { class: bad ? "err" : "concl" }, bad ? "Число расхождений с эталоном " + bad + "." : "Все эталонные примеры воспроизведены."));
  w.appendChild(table(["Пример", "Эталон", "Получено", "Результат"], rows, "wide"));
  w.appendChild(el("p", { class: "note" }, "Эталонные значения получены расчетным ядром версии 1.8 и совпадают с книгой Excel и таблицами работы. Примеры считаются по тестовому набору независимо от введенных данных, кроме последней строки. Суммы в млн руб."));
  box.appendChild(card("Эталонные примеры", w));
  box.appendChild(card("Лист независимой проверки", auditCard(false)));
}

/* ================= В5. Лист независимой проверки ================= */
const AUDIT_ITEMS = [
  ["tax", "Налоговый блок (ставка налога, признание расходов на НИОКР, амортизация, перенос убытка)"],
  ["capex", "Распределение капитальных затрат по годам в соответствии с календарным планом"],
  ["oper", "Выручка и эксплуатационные затраты соответствуют финансовой модели проекта"],
  ["rate", "Ставка дисконтирования соответствует корпоративной норме или стоимости капитала"],
  ["ind", "Определение показателей эффективности ЧДД, ИД, ВНД и сроков окупаемости"],
  ["chk", "Условия и тождества вкладки «Проверка расчета» выполнены"]
];
const AUDIT_ST = { "": "не проверено", ok: "подтверждено", rem: "есть замечание" };
function auditState() {
  const A = EXTRA.audit, st = AUDIT_ITEMS.map(([k]) => (A.items[k] || {}).st || "");
  const done = A.indep && A.who && st.every(x => x === "ok");
  return { A, st, done, rem: st.filter(x => x === "rem").length, open: st.filter(x => x === "").length };
}
function auditCard(forReport) {
  const S = auditState(), A = S.A, w = el("div");
  w.appendChild(el("p", { class: "note" }, "До применения на реальном проекте расчет проверяет специалист финансовой службы, не участвовавший в разработке модели. Проверка охватывает налоговый блок, распределение затрат по годам и определение показателей эффективности. Результат проверки сохраняется в файле набора данных и включается в отчет."));
  if (!forReport) {
    const f = el("div", { class: "frm" });
    f.appendChild(el("label", null, "Проверяющий, должность")); f.appendChild(inputText(A.who, v => { A.who = v; render(); }));
    f.appendChild(el("label", null, "Дата проверки"));
    const d = el("input", { type: "date" }); d.value = A.date || ""; d.onchange = () => { A.date = d.value; render(); }; f.appendChild(d);
    f.appendChild(el("label", null, "Проверяющий не участвовал в разработке модели"));
    const cb = el("input", { type: "checkbox" }); cb.checked = !!A.indep; cb.style.width = "auto"; cb.onchange = () => { A.indep = cb.checked; render(); }; f.appendChild(cb);
    w.appendChild(f);
  } else {
    w.appendChild(table(["Сведение", "Значение"], [["Проверяющий", A.who || "не указан"], ["Дата проверки", A.date ? ddmmyyyy(new Date(A.date)) : "не указана"],
      ["Независимость от разработки модели", A.indep ? "подтверждена" : "не подтверждена"]]));
  }
  const rows = AUDIT_ITEMS.map(([k, name], i) => {
    const it = A.items[k] = A.items[k] || { st: "", note: "" };
    if (forReport) return [name, AUDIT_ST[it.st || ""], it.note || "—"];
    const s = el("select"); Object.keys(AUDIT_ST).forEach(v => { const o = el("option", { value: v }, AUDIT_ST[v]); if (v === (it.st || "")) o.selected = true; s.appendChild(o); });
    s.onchange = () => { it.st = s.value; render(); };
    return [name, { node: s }, { node: inputText(it.note, v => { it.note = v; }, { placeholder: "замечание или основание" }) }];
  });
  w.appendChild(nodeTable(["Объект проверки", "Результат", "Замечание"], rows, "aud"));
  w.appendChild(el("p", { class: S.done ? "concl" : "err" }, S.done
    ? "Все объекты проверки подтверждены независимым специалистом, расчет допускается к применению на данных проекта."
    : "Проверка не завершена. Не проверено объектов " + S.open + ", замечаний " + S.rem + (A.indep && A.who ? "." : ", сведения о независимом проверяющем не заполнены.")));
  return w;
}

/* ================= Вн1, У2. Порядок применения ================= */
const HELP = [
  ["Назначение и область применения", [
    "Программа предназначена для выбора точки входа инновационного оборудования в инвестиционный проект, в котором разработка оборудования совмещается с проектированием и строительством объекта. Программа сравнивает последовательную организацию работ с тремя вариантами совмещения, при которых проектирование начинается после подтверждения седьмого, шестого или пятого уровня готовности технологии.",
    "Программа является универсальным инструментом и не привязана к конкретному объекту. Состав исходных данных и их источники определяет пользователь по документам своего проекта."]],
  ["Роли участников", [
    "Функциональный заказчик ведет расчет, хранит версии исходных данных и представляет результат на совещании в контрольной точке. Разработчик оборудования передает план разработки, протоколы испытаний и сведения о достигнутом уровне готовности. Проектная организация оценивает влияние результатов испытаний на выпущенную документацию и сроки строительной части. Финансовая служба подтверждает ставку дисконтирования, выручку и эксплуатационные затраты, а ее специалист, не участвовавший в разработке модели, выполняет независимую проверку расчета и заполняет лист проверки на вкладке «Проверка расчета». Пилотный проект для апробации модели выбирает функциональный заказчик."]],
  ["Исходные данные к контрольным точкам", [
    "На стадии замысла расчет выполняется по прогнозным данным и сохраняется на вкладке «План и факт» как версия КТ-0. Бюджет и его деление на инновационную и инвестиционную части берутся из обоснования инвестиций и сводного сметного расчета, сроки и доли стадий строительства из календарного плана, длительности переходов между уровнями готовности из плана разработки, выручка и эксплуатационные затраты из финансовой модели проекта.",
    "В контрольных точках КТ-1 … КТ-5 исходные данные уточняются по протоколам испытаний и фактическому ходу работ, расчет повторяется и сохраняется новой версией. Для каждого параметра на вкладке «Реестр данных» указываются статус достоверности и документ-источник."]],
  ["Порядок расчета", [
    "Введите исходные данные и нажмите кнопку «Рассчитать». Проверьте предупреждения о выходе параметров за проверенный диапазон и отметки параметров, которые не влияют на выбранный сценарий. Затем последовательно просмотрите вкладки выбора сценария, календарного плана, показателей эффективности, доработки, чувствительности, имитационного моделирования и проверки расчета.",
    "Влияние совмещения на строительную часть задается коэффициентами удлинения проектной и рабочей документации, удорожания проектных работ, затратами простоя подрядчика и надбавкой к строительно-монтажным работам. Значения задаются экспертно с участием проектной организации и проверяются на вкладке «Чувствительность»."]],
  ["Толкование результатов и выбор критерия", [
    "Сценарий допускается к выбору при положительном ожидаемом ЧДД и положительном запасе к Базовому сценарию во всех сочетаниях доработок. Критерий наибольшего ожидаемого ЧДД отвечает ориентации на доход. Критерий наибольшего запаса в стресс-сценарии применяется, когда для проекта важнее ограничить потери в наихудшем исходе. Шестикритериальная оценка применяется, когда решение учитывает доказательность уровня готовности и ресурсную нагрузку, а веса критериев обосновываются методом парных сравнений.",
    "Вывод о выборе точки входа считается устойчивым, если выбранный сценарий сохраняется в анализе чувствительности, на пороговых значениях параметров и в большинстве прогонов имитационного моделирования. Вывод об эффективности проекта в целом зависит от обоснования ставки дисконтирования и выручки."]],
  ["Оформление результата", [
    "Результат расчета оформляется в протоколе контрольной точки. К протоколу прилагаются отчет программы в формате PDF или Word, файл набора данных, раздел для форм планирования с вкладки «Формы планирования» и лист независимой проверки."]],
  ["Учебный пример", [
    "Нажмите кнопку «По умолчанию». Программа рассчитает тестовый набор и выберет сценарий по действующему критерию. ЧДД Базового сценария и сценариев входа на TRL7, TRL6 и TRL5 составит 93,3, 168,5, 234,2 и 248,8 млн руб. Сохраните расчет как версию КТ-0, затем увеличьте срок строительства до 5,5 года, выполните расчет и сохраните версию КТ-2. На вкладке «План и факт» разложите отклонение между версиями. На вкладке «Отчет» сформируйте отчет и выгрузите его в Word."]],
  ["Хранение данных", [
    "Программа работает локально в браузере и не передает данные во внешние ресурсы. Файлы наборов данных реального проекта хранятся в корпоративной среде с ограниченным доступом. В имена файлов, наименование решения и поле основания не включаются сведения, составляющие коммерческую тайну."]],
  ["Ограничения модели", [
    "Расчет ведется в постоянных ценах без налога на добавленную стоимость, оборотного капитала и условий финансирования. Рассматривается одно инновационное решение с дискретным выбором точки входа. События доработки считаются независимыми, их связь проверяется в имитационном моделировании. Доказательность и ресурсная нагрузка оцениваются экспертными баллами от 1 до 5. Значения по умолчанию являются тестовыми и характеризуют свойства модели, а не проекта."]]
];
function vHelp(box) {
  const w = el("div", { class: "help" });
  HELP.forEach(([h, ps]) => { w.appendChild(el("h3", null, h)); ps.forEach(t => w.appendChild(el("p", null, t))); });
  box.appendChild(card("Порядок применения программы", w));
}

/* ================= отчет: дополнительные разделы ================= */
function reportExtra(box, sec, opts) {
  if (sec("reg", "Реестр исходных данных")) {
    const S = regSummary();
    box.appendChild(el("p", { class: "concl" }, "Подтверждено документом " + S.cnt.D + ", расчетный прогноз " + S.cnt.R + ", экспертная оценка " + S.cnt.E + ", тестовое значение " + S.cnt.T + " из " + S.tot + " параметров."));
    box.appendChild(table(["Параметр", "Значение", "Статус", "Источник", "Влияет на сценарии", "Проверенный диапазон"], regRows(false)));
  }
  if (sec("rate", "Обоснование ставки и запас по ставке")) box.appendChild(rateCard(RES, true));
  if (sec("pf", "План и факт по контрольным точкам")) {
    if (EXTRA.versions.length) box.appendChild(pfTable(true));
    else box.appendChild(el("p", { class: "note" }, "Версии исходных данных не сохранялись."));
  }
  if (sec("forms", "Раздел для форм планирования")) box.appendChild(formsTables(RES));
  if (sec("audit", "Лист независимой проверки")) box.appendChild(auditCard(true));
}

/* ================= П5. Выгрузка в Excel и Word ================= */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  files.forEach(([name, text]) => {
    const nb = enc.encode(name), db = enc.encode(text), crc = crc32(db);
    const hdr = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(db.length), u32(db.length), u16(nb.length), u16(0));
    parts.push(new Uint8Array(hdr), nb, db);
    cen.push([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(db.length), u32(db.length), u16(nb.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off)), nb);
    off += hdr.length + nb.length + db.length;
  });
  let cs = 0; const cparts = [];
  for (let i = 0; i < cen.length; i += 2) { const h = new Uint8Array(cen[i]); cparts.push(h, cen[i + 1]); cs += h.length + cen[i + 1].length; }
  const end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cs), u32(off), u16(0)));
  return new Blob(parts.concat(cparts, [end]));
}
const xe = s => String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = c => c === null || c === undefined ? "" : (c.html !== undefined ? c.html.replace(/<[^>]+>/g, "") : (c.node ? "" : c));
function coreXml(title) {
  const t = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
    + '<dc:title>' + xe(title) + '</dc:title><dc:creator>Postautov_K_V</dc:creator><cp:lastModifiedBy>Postautov_K_V</cp:lastModifiedBy>'
    + '<dcterms:created xsi:type="dcterms:W3CDTF">' + t + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + t + '</dcterms:modified></cp:coreProperties>';
}
function colName(i) { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
/* sheets: [{name, rows: [[ячейка]]}], ячейка — число, строка или {b:строка} для заголовка */
function xlsxBlob(sheets) {
  const ws = sheets.map(sh => {
    const rows = sh.rows.map((r, i) => '<row r="' + (i + 1) + '">' + r.map((c, j) => {
      const ref = colName(j) + (i + 1);
      if (typeof c === "number" && Number.isFinite(c)) return '<c r="' + ref + '"><v>' + c + '</v></c>';
      const b = c && c.b !== undefined, t = b ? c.b : plain(c);
      if (t === "") return "";
      return '<c r="' + ref + '" t="inlineStr"' + (b ? ' s="1"' : '') + '><is><t xml:space="preserve">' + xe(t) + '</t></is></c>';
    }).join("") + '</row>').join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="48" customWidth="1"/><col min="2" max="30" width="16" customWidth="1"/></cols><sheetData>' + rows + '</sheetData></worksheet>';
  });
  const files = [
    ["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
      + ws.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("") + '</Types>'],
    ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'],
    ["docProps/core.xml", coreXml("Расчет модели интеграции")],
    ["xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
      + sheets.map((s, i) => '<sheet name="' + xe(s.name.replace(/[\[\]:*?\/\\]/g, " ").slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join("") + '</sheets></workbook>'],
    ["xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join("")
      + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ["xl/styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']
  ].concat(ws.map((x, i) => ["xl/worksheets/sheet" + (i + 1) + ".xml", x]));
  return zipStore(files);
}
function dlBlob(name, blob) {
  const a = document.createElement("a"), url = URL.createObjectURL(blob); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const H = a => a.map(x => ({ b: x }));
function exportSheets() {
  const R = RES, d = decision(R), sheets = [];
  const r6 = v => v === null || v === undefined || !Number.isFinite(v) ? "" : Math.round(v * 1e6) / 1e6;
  sheets.push({ name: "Итоги", rows: [[{ b: "Расчет модели интеграции, версия " + MODEL.CORE_VERSION }], ["Критерий выбора", d.criterion], ["Результат выбора", d.result], [],
    H(["Сценарий", "ЧДД, млн руб.", "Ожидаемый ЧДД, млн руб.", "ИД", "ВНД", "Срок окупаемости, лет", "Дисконтированный срок, лет", "Срок ввода, лет", "Преимущество, млн руб."])]
    .concat(SC.map(s => { const i = R.scn[s].ind; return [SCL[s], r6(i.npv), r6(metricOf(R, s)), r6(i.pi), r6(i.irr), r6(i.pp), r6(i.dpp), r6(R.scn[s].sch.tv), s === "BASE" ? "" : r6(R.scn[s].adv)]; })) });
  const inp = [H(["Ключ", "Параметр", "Значение", "Статус", "Источник"])];
  Object.keys(DEFAULTS).forEach(k => { const f = FMAP[k], v = STATE[k], r = EXTRA.reg[k] || {};
    inp.push([k, f ? f.l : k, Array.isArray(v) ? v.join("; ") : (typeof v === "number" ? v : String(v)), f ? ST_NAMES[r.st || "T"] : "", r.src || ""]); });
  sheets.push({ name: "Входные данные", rows: inp });
  SC.forEach(s => sheets.push({ name: "Потоки " + s, rows: [H(["Год", "Инновационная часть", "Опытная инфраструктура", "Инвестиционная часть", "Доработки", "Затраты ожидания", "Совмещение, строительная часть", "Капитальные затраты", "Выручка", "Операционные расходы", "Обслуживание и ремонт", "Амортизация", "Признание НИОКР", "EBITDA", "Налоговая база", "Налог", "Остаточная стоимость", "Поток", "Коэффициент дисконтирования", "Дисконтированный поток", "Накопленный дисконтированный"])]
    .concat(R.scn[s].rows.map(r => [r.year, r6(r.inn), r6(r.pilot), r6(r.inv), r6(r.rework), r6(r.t7x), r6(r.m2x), r6(r.capex), r6(r.rev), r6(r.opex), r6(r.toir), r6(r.am), r6(r.rnd), r6(r.ebitda), r6(r.base), r6(r.tax), r6(r.resid), r6(r.cf), r6(r.df), r6(r.pv), r6(r.cumd)])) }));
  const cal = [H(["Сценарий", "Этап", "Начало, лет", "Окончание, лет", "Длительность, лет"])];
  SC.forEach(s => { const sch = R.scn[s].sch;
    MODEL.TRL_NAMES.forEach((n, j) => cal.push([SCL[s], n, r6(sch.trl_start[j]), r6(sch.conf[j]), r6(sch.d_trl[j])]));
    MODEL.STAGE_NAMES.forEach((n, j) => cal.push([SCL[s], n, r6(sch.st[j]), r6(sch.en[j]), r6(sch.d_st[j])])); });
  sheets.push({ name: "Календарный план", rows: cal });
  sheets.push({ name: "Чувствительность", rows: [H(["Ставка"].concat(SC.map(s => SCL[s])))].concat(R.rates.map(r => [r.rate].concat(SC.map(s => r6(r[s])))))
    .concat([[], H(["Доля инновационной части"].concat(SC.map(s => SCL[s])))]).concat(R.shares.map(r => [r.share].concat(SC.map(s => r6(r[s]))))) });
  const D = formsData(R);
  sheets.push({ name: "Формы планирования", rows: [H(["Сведение", "Значение"])].concat(D.main).concat([[], H(["Точка", "Подтверждаемый уровень", "Срок, лет", "Плановая дата", "Место подтверждения", "Решение"])]).concat(D.kt) });
  if (EXTRA.versions.length) sheets.push({ name: "План и факт", rows: [H(["№", "Точка", "Дата", "Основание", "ЧДД Базового", "Ожид. ЧДД TRL7", "Ожид. ЧДД TRL6", "Ожид. ЧДД TRL5", "Выбранный сценарий"])]
    .concat(EXTRA.versions.map((v, i) => [i + 1, v.kt, v.date, v.basis].concat(v.res.E.map(r6)).concat([scnLabel(v.res.sel)]))) });
  { const A = EXTRA.audit;
    sheets.push({ name: "Независимая проверка", rows: [H(["Сведение", "Значение"]), ["Проверяющий", A.who || ""], ["Дата проверки", A.date ? ddmmyyyy(new Date(A.date)) : ""],
      ["Независимость от разработки модели", A.indep ? "подтверждена" : "не подтверждена"], [], H(["Объект проверки", "Результат", "Замечание"])]
      .concat(AUDIT_ITEMS.map(([k, n]) => { const it = A.items[k] || {}; return [n, AUDIT_ST[it.st || ""], it.note || ""]; })) }); }
  return sheets;
}
function exportXlsx() { if (!RES && !compute()) return; dlBlob("Расчет модели интеграции.xlsx", xlsxBlob(exportSheets())); }

/* Word: заголовки, абзацы и таблицы */
function docxBlob(blocks) {
  const run = (t, b) => '<w:r>' + (b ? '<w:rPr><w:b/></w:rPr>' : '') + '<w:t xml:space="preserve">' + xe(t) + '</w:t></w:r>';
  const para = (t, st) => '<w:p>' + (st ? '<w:pPr><w:pStyle w:val="' + st + '"/></w:pPr>' : '') + run(t) + '</w:p>';
  const tbl = (head, rows) => '<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'
    + ["top", "left", "bottom", "right", "insideH", "insideV"].map(x => '<w:' + x + ' w:val="single" w:sz="4" w:space="0" w:color="808080"/>').join("") + '</w:tblBorders></w:tblPr>'
    + [head].concat(rows).map((r, i) => '<w:tr>' + r.map(c => '<w:tc><w:p><w:pPr><w:spacing w:after="0"/></w:pPr>' + run(plain(c), i === 0) + '</w:p></w:tc>').join("") + '</w:tr>').join("") + '</w:tbl><w:p/>';
  const body = blocks.map(b => b.t === "h1" ? para(b.x, "Heading1") : b.t === "h2" ? para(b.x, "Heading2") : b.t === "tbl" ? tbl(b.head, b.rows) : para(b.x)).join("");
  const doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body
    + '<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>';
  const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="22"/><w:lang w:val="ru-RU"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120"/></w:pPr></w:pPrDefault></w:docDefaults>'
    + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>'
    + '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>'
    + '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style>'
    + '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:rPr><w:sz w:val="20"/></w:rPr></w:style></w:styles>';
  return zipStore([
    ["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'],
    ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'],
    ["word/_rels/document.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ["word/document.xml", doc], ["word/styles.xml", styles], ["docProps/core.xml", coreXml("Отчет по расчету модели интеграции")]]);
}
function docBlocks() {
  const R = RES, p = R.p, d = decision(R), B = [];
  B.push({ t: "h1", x: "Отчет по расчету модели интеграции" });
  B.push({ t: "p", x: "Программа версии " + MODEL.CORE_VERSION + ". Дата формирования " + ddmmyyyy(new Date()) + ". Суммы в млн руб. в постоянных ценах, время в годах от начала разработки." });
  B.push({ t: "h2", x: "1. Результат выбора" });
  B.push({ t: "p", x: "Критерий выбора — " + d.criterion.toLowerCase() + ". Результат выбора — " + d.result + "." });
  B.push({ t: "tbl", head: ["Вариант", "Ввод, лет", "Ожидаемый ЧДД", "Стресс-ЧДД", "Запас к базе", "Допуск"], rows: d.rows.map(r => [SCL[r.key], nf(R.scn[r.key].sch.tv, 2), nf(r.expected, 2), nf(r.stress, 2), nf(r.reserve, 2), r.reason]) });
  B.push({ t: "h2", x: "2. Показатели эффективности" });
  B.push({ t: "tbl", head: ["Сценарий", "ЧДД", "ИД", "ВНД, %", "Срок окупаемости, лет", "Дисконтированный срок, лет", "Срок ввода, лет"],
    rows: SC.map(s => { const i = R.scn[s].ind; return [SCL[s], nf(i.npv, 1), nf(i.pi, 3), nf(i.irr === null ? null : i.irr * 100, 2), nf(i.pp, 2), nf(i.dpp, 2), nf(R.scn[s].sch.tv, 2)]; }) });
  B.push({ t: "h2", x: "3. Обоснование ставки и запас по ставке" });
  const RD = rateData(R), pc = v => v === null || v === undefined ? "не достигается" : nf(v * 100, 2);
  B.push({ t: "tbl", head: ["Сценарий", "ВНД, %", "Запас по ставке, п.п.", "Ставка исчезновения преимущества без событий, %", "То же с ожидаемыми потерями, %"],
    rows: RD.map(x => [SCL[x.key], pc(x.irr), x.margin === null ? "—" : nf(x.margin, 2), x.key === "BASE" ? "—" : pc(x.adv0), x.key === "BASE" ? "—" : pc(x.advE)]) });
  B.push({ t: "h2", x: "4. События доработки" });
  B.push({ t: "tbl", head: ["Сценарий", "ЧДД без событий", "Ожидаемый ЧДД", "Ожидаемая потеря", "Наихудший ЧДД"],
    rows: INTEG.map(s => { const o = R.scn[s].out; return [SCL[s], nf(o.npv0, 1), nf(o.E_npv, 1), nf(o.E_loss, 2), nf(Math.min(...o.items.map(i => i.npv)), 1)]; }) });
  B.push({ t: "h2", x: "5. Исходные данные и реестр" });
  const S = regSummary();
  B.push({ t: "p", x: "Подтверждено документом " + S.cnt.D + ", расчетный прогноз " + S.cnt.R + ", экспертная оценка " + S.cnt.E + ", тестовое значение " + S.cnt.T + " из " + S.tot + " параметров." });
  B.push({ t: "tbl", head: ["Параметр", "Значение", "Статус", "Источник", "Влияет на сценарии", "Проверенный диапазон"], rows: regRows(false).filter(r => r[1] !== "") });
  B.push({ t: "h2", x: "6. Раздел для форм планирования" });
  const D = formsData(R);
  B.push({ t: "tbl", head: ["Сведение", "Значение"], rows: D.main });
  B.push({ t: "tbl", head: ["Точка", "Подтверждаемый уровень", "Срок, лет", "Плановая дата", "Место подтверждения", "Решение"], rows: D.kt });
  if (EXTRA.versions.length) {
    B.push({ t: "h2", x: "7. План и факт по контрольным точкам" });
    B.push({ t: "tbl", head: ["№", "Точка", "Дата", "Основание", "ЧДД Базового", "TRL7", "TRL6", "TRL5", "Выбранный сценарий"],
      rows: EXTRA.versions.map((v, i) => [String(i + 1), v.kt, v.date || "—", v.basis || "—"].concat(v.res.E.map(x => nf(x, 1))).concat([scnLabel(v.res.sel)])) });
  }
  if (MCR) {
    B.push({ t: "h2", x: (EXTRA.versions.length ? "8" : "7") + ". Имитационное моделирование" });
    B.push({ t: "p", x: "Выполнено " + MCR.N + " прогонов, начальное значение генератора " + MCR.seed + "." });
    B.push({ t: "tbl", head: ["Сценарий", "P10", "Медиана", "P90", "Отрицательный ЧДД, %", "Сценарий лучший, %"],
      rows: SC.map(s => { const m = MCR.scn[s]; return [SCL[s], nf(m.p10, 1), nf(m.p50, 1), nf(m.p90, 1), nf(m.neg * 100, 1), nf(m.best * 100, 1)]; }) });
  }
  { const S = auditState(), A = S.A;
    B.push({ t: "h2", x: "Лист независимой проверки" });
    B.push({ t: "p", x: "Проверяющий " + (A.who || "не указан") + ", дата " + (A.date ? ddmmyyyy(new Date(A.date)) : "не указана") + ", независимость от разработки модели " + (A.indep ? "подтверждена" : "не подтверждена") + "." });
    B.push({ t: "tbl", head: ["Объект проверки", "Результат", "Замечание"], rows: AUDIT_ITEMS.map(([k, n]) => { const it = A.items[k] || {}; return [n, AUDIT_ST[it.st || ""], it.note || "—"]; }) });
    B.push({ t: "p", x: S.done ? "Расчет допускается к применению на данных проекта." : "Проверка не завершена." }); }
  B.push({ t: "p", x: "Графики выводятся в отчете на вкладке «Отчет», который сохраняется в PDF средствами печати браузера. Отчет сформирован программой модели. Автор и разработчик Postautov_K_V." });
  return B;
}
function exportDocx() { if (!RES && !compute()) return; dlBlob("Отчет по расчету модели интеграции.docx", docxBlob(docBlocks())); }

/* ---------- П5. Загрузка входных данных из книги Excel ---------- */
async function unzipXlsx(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
  let e = u8.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error("Файл не является книгой Excel");
  const n = v.getUint16(e + 10, true); let o = v.getUint32(e + 16, true); const files = {};
  for (let i = 0; i < n; i++) {
    const meth = v.getUint16(o + 10, true), csz = v.getUint32(o + 20, true), nl = v.getUint16(o + 28, true), xl = v.getUint16(o + 30, true), cl = v.getUint16(o + 32, true), lo = v.getUint32(o + 42, true);
    const name = dec.decode(u8.subarray(o + 46, o + 46 + nl));
    files[name] = { meth, csz, lo };
    o += 46 + nl + xl + cl;
  }
  const read = async name => {
    const f = files[name]; if (!f) return null;
    const start = f.lo + 30 + v.getUint16(f.lo + 26, true) + v.getUint16(f.lo + 28, true), data = u8.subarray(start, start + f.csz);
    if (f.meth === 0) return dec.decode(data);
    if (typeof DecompressionStream === "undefined") throw Error("Браузер не поддерживает распаковку книги");
    const ds = new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")));
    return await ds.text();
  };
  return read;
}
const XNAMES = { B_total: "budget", s_INN: "share_inn", r_disc: "rate", T_dev: "t_dev", T_inv: "t_inv", Op_N: "op_years", Rev_full: "revenue",
  Staff: "staff", Salary: "salary_k", Markup: "markup", Admin: "admin", To_rate: "to_rate", Tr_rate: "tr_rate", Kr_rate: "kr_rate", Tax_rate: "tax",
  Amort_N: "amort_years", Loss_lim: "loss_limit", Loss_lim_end: "loss_limit_end", Year_1: "first_tax_year", Pilot_share: "pilot_share", Days: "days",
  Sigma_m: "sigma", PIR_share: "pir_share", PD_part: "pd_part", Exp_share: "exp_share", Exp_days: "exp_days",
  T7_store: "t7_store", T7_remount: "t7_remount", T7_warr_p: "t7_warr_p", T7_warr_cost: "t7_warr_cost" };
async function importXlsx(file) {
  const read = await unzipXlsx(await file.arrayBuffer());
  const P_ = s => new DOMParser().parseFromString(s, "application/xml");
  const wb = P_(await read("xl/workbook.xml")), rels = P_(await read("xl/_rels/workbook.xml.rels"));
  const sst = await read("xl/sharedStrings.xml"), SS = sst ? [...P_(sst).getElementsByTagName("si")].map(si => si.textContent) : [];
  const sheets = [...wb.getElementsByTagName("sheet")];
  const sh = sheets.find(s => s.getAttribute("name") === "Входы") || sheets.find(s => s.getAttribute("name") === "Входные данные");
  if (!sh) throw Error("В книге нет листа «Входы» или «Входные данные»");
  const rid = sh.getAttribute("r:id") || sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
  const rel = [...rels.getElementsByTagName("Relationship")].find(r => r.getAttribute("Id") === rid);
  let tgt = rel.getAttribute("Target").replace(/^\/?xl\//, ""); if (tgt.startsWith("/")) tgt = tgt.slice(1);
  const x = P_(await read("xl/" + tgt));
  const grid = {};
  [...x.getElementsByTagName("c")].forEach(c => {
    const ref = c.getAttribute("r"), t = c.getAttribute("t"), vv = c.getElementsByTagName("v")[0];
    let val = null;
    if (t === "inlineStr") val = c.textContent; else if (t === "s" && vv) val = SS[+vv.textContent]; else if (t === "str" && vv) val = vv.textContent; else if (vv) val = +vv.textContent;
    const m = ref.match(/^([A-Z]+)(\d+)$/); (grid[+m[2]] = grid[+m[2]] || {})[m[1]] = val;
  });
  const c = Object.assign({}, STATE), got = [];
  const rows = Object.keys(grid).map(Number).sort((a, b) => a - b);
  if (rows.some(r => grid[r].A === "Ключ")) {        // книга, выгруженная программой
    rows.forEach(r => { const k = grid[r].A, v = grid[r].C; if (!Object.hasOwn(DEFAULTS, k) || v === null || v === undefined) return;
      const o = DEFAULTS[k];
      if (Array.isArray(o)) c[k] = String(v).trim() === "" ? [] : String(v).split(";").map(s => +s.trim().replace(",", "."));
      else if (typeof o === "boolean") c[k] = String(v) === "true";
      else if (typeof o === "number") c[k] = +v; else if (o === null) c[k] = (v === "null" || v === "") ? null : +v; else c[k] = String(v);
      got.push(k); });
  } else {                                            // рабочая книга модели, лист «Входы»
    rows.forEach(r => { const nm = grid[r].E, v = grid[r].B; if (typeof v !== "number") return;
      if (XNAMES[nm]) { c[XNAMES[nm]] = v; got.push(XNAMES[nm]); }
      if (nm === "Phi5" || nm === "Phi6" || nm === "Phi7") { c.phi_s = c.phi_s.slice(); c.phi_s[{ Phi5: 0, Phi6: 1, Phi7: 2 }[nm]] = v; got.push(nm); }
      if (nm === "Load_1" || nm === "Load_2") { c.load = c.load.slice(); c.load[nm === "Load_1" ? 0 : 1] = v; got.push(nm); } });
    const byA = lab => rows.find(r => grid[r].A === lab);
    const wt = [], wx = []; MODEL.TRL_NAMES.forEach(n => { const r = byA(n); if (r) { wt.push(grid[r].B); wx.push(grid[r].C); } });
    if (wt.length === 8 && wt.every(Number.isFinite)) { c.w_time = wt; c.w_tax = wx; got.push("w_time", "w_tax"); }
    const ss = []; MODEL.STAGE_NAMES.forEach(n => { const r = byA(n); if (r) ss.push(grid[r].B); });
    if (ss.length === 8 && ss.every(Number.isFinite)) { c.stage_share = ss; got.push("stage_share"); }
    const pe = [], ce = [], de = []; ["TRL5", "TRL6", "TRL7", "TRL8", "TRL9"].forEach(n => { const r = byA(n); if (r) { pe.push(grid[r].B / 100); ce.push(grid[r].C); de.push(grid[r].D); } });
    if (pe.length === 5 && pe.concat(ce, de).every(Number.isFinite)) { c.p_ev = pe; c.ev_cost = ce; c.ev_delay_d = de; got.push("p_ev", "ev_cost", "ev_delay_d"); }
  }
  if (!got.length) throw Error("Параметры модели на листе не распознаны");
  validateInputs(c);
  STATE = c; buildForm(); compute();
  return got.length;
}

function initExtraButtons() {
  document.getElementById("xlsxout").onclick = exportXlsx;
  document.getElementById("docxout").onclick = exportDocx;
  document.getElementById("xlsxin").onclick = () => document.getElementById("xfile").click();
  document.getElementById("xfile").onchange = async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    const m = document.getElementById("msg");
    try { const n = await importXlsx(f); m.textContent = "Из книги Excel загружено значений " + n + ", расчет выполнен"; m.className = "ok"; }
    catch (x) { m.textContent = "Книга не загружена. " + x.message; m.className = "err"; }
  };
}
if (typeof module !== "undefined") module.exports = { crc32, zipStore, ahpCalc, parseSaaty };
