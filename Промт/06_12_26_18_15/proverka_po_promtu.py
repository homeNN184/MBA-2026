# -*- coding: utf-8 -*-
"""Независимая реализация расчетной модели по тексту промта (раздел 8) и сверка
с контрольными значениями эталона (раздел 10). Код написан заново по спецификации
промта, ядро эталона (model.py, core.js) не импортируется.
Запуск: python3 proverka_po_promtu.py [--mc]
"""
import math, random, sys, itertools, json
from copy import deepcopy

D = dict(B=1000.0, s_inn=0.35, r=0.12, Tdev=3.0, Tinv=5.0,
         wt=[5, 7, 10, 13, 15, 15, 15, 20], wx=[5, 7, 10, 13, 15, 15, 15, 20],
         stg=[3, 8, 9, 8, 42, 12, 15, 3], op=30, load=[0.2, 0.6], rev=350.0,
         staff=11, sal=100.0, markup=0.35, admin=0.10, to=0.0012, tr=0.0025, kr=0.005,
         tr_y=list(range(3, 31, 3)), kr_y=list(range(5, 31, 5)), tau=0.25, am=20,
         lam=0.5, lam_end=2030, y0=2026, pil=0.10, N=40,
         p=[0.09, 0.06, 0.04, 0.03, 0.02], c=[2.0, 5.0, 10.0, 20.0, 30.0], dl=[30, 30, 30, 60, 90],
         phi={"TRL5": 0.40, "TRL6": 0.20, "TRL7": 0.10}, sigma=0.60, pir=0.07, pd=0.40,
         exs=0.05, exd=30.0, mfix=False, store=0.015, remount=0.06, wp=0.25, wc=0.05,
         ev6=None)
SC = ["BASE", "TRL7", "TRL6", "TRL5"]
NEXP = {"BASE": 3, "TRL5": 4, "TRL6": 5, "TRL7": 6}


def yr(t):
    return int(math.ceil(round(t, 9)))


def alloc(a, e, c, N):
    out = [0.0] * N
    if e - a <= 1e-12:
        out[yr(a) - 1] += c
        return out
    for n in range(1, N + 1):
        ov = max(0.0, min(e, n) - max(a, n - 1))
        out[n - 1] += c * ov / (e - a)
    return out


def cal(s, q):
    d = [w / 100 * q["Tdev"] for w in q["wt"]]
    conf = list(itertools.accumulate(d)); start = [0.0] + conf[:-1]
    ds = [w / 100 * q["Tinv"] for w in q["stg"]]
    f = conf[7] if s == "BASE" else conf[int(s[3]) - 2] - ds[0]
    st, en = [], []
    t = f
    for x in ds:
        st.append(t); t += x; en.append(t)
    cs, ss = conf[:], start[:]
    if s != "BASE":
        k = int(s[3])
        if k < 6: ss[4], cs[4] = st[1], en[2]
        if k < 7: ss[5], cs[5] = st[4], en[4]
        ss[6], cs[6] = st[5], en[5]
        ss[7], cs[7] = st[6], en[7]
    return dict(d=d, conf=cs, start=ss, ds=ds, st=st, en=en, f=f, Tv=en[7])


def waiting(s, q, C):
    """Затраты ожидания по годам и разложение (хранение, монтаж, гарантия), окна."""
    N = q["N"]; bi = q["B"] * q["s_inn"]
    w = [0.0] * N; parts = dict(store=0.0, mount=0.0, warr=0.0, idle=0.0, lag=0.0)
    if s == "BASE":
        return w, parts
    a, b = C["conf"][5], C["st"][4]
    if b - a > 1e-9:
        x = q["store"] * bi * (b - a); w = [u + v for u, v in zip(w, alloc(a, b, x, N))]
        w[yr(b) - 1] += q["remount"] * bi
        parts["store"] += x; parts["mount"] += q["remount"] * bi; parts["idle"] = b - a
    for j in range(8):
        lag = (C["conf"][j] - C["start"][j]) - C["d"][j]
        if lag > 1e-9:
            x = q["store"] * bi * lag
            w = [u + v for u, v in zip(w, alloc(C["conf"][j] - lag, C["conf"][j], x, N))]
            parts["store"] += x; parts["lag"] += lag
    w[yr(C["Tv"]) - 1] += q["wp"] * q["wc"] * bi
    parts["warr"] = q["wp"] * q["wc"] * bi
    return w, parts


def run(s, q, delay=0.0, extra=()):
    N = q["N"]; B = q["B"]; bi = B * q["s_inn"]; bv = B - bi
    C = cal(s, q)
    inn = [0.0] * N; rnd = [0.0] * N; cap = 0.0
    for j in range(8):
        amt = q["wx"][j] / 100 * bi
        inn = [u + v for u, v in zip(inn, alloc(C["start"][j], C["conf"][j], amt, N))]
        if j < NEXP[s]: rnd[yr(C["conf"][j]) - 1] += amt
        else: cap += amt
    pil = [0.0] * N
    if s in ("BASE", "TRL7"):
        pil = alloc(C["start"][4], C["conf"][4], q["pil"] * bi, N)
    inv = alloc(C["f"], C["Tv"], bv, N)
    rw = [0.0] * N
    for t, c in extra: rw[yr(t) - 1] += c
    wt, _ = waiting(s, q, C)
    K = [sum(x) for x in zip(inn, pil, inv, rw, wt)]
    A0 = bv + cap + sum(wt) + sum(rw)
    opex = q["staff"] * q["sal"] * 12 / 1000 * (1 + q["markup"] + q["admin"])
    Tv = C["Tv"] + delay / 365.0; m = math.floor(round(Tv, 9)); ph = round(Tv - m, 9)

    def x(j):
        if j < 1 or j > q["op"]: return (0, 0, 0, 0)
        ld = q["load"][j - 1] if j <= len(q["load"]) else 1.0
        Mj = B * q["to"] + (B * q["tr"] if j in q["tr_y"] else 0) + (B * q["kr"] if j in q["kr_y"] else 0)
        return (q["rev"] * ld, opex, Mj, A0 / q["am"] if j <= q["am"] else 0.0)
    L = 0.0; rows = []
    for n in range(1, N + 1):
        a1, a2 = x(n - m), x(n - m - 1)
        V, Cc, M, A = [(1 - ph) * u + ph * v for u, v in zip(a1, a2)]
        Dn = rnd[n - 1] + pil[n - 1]
        Bn = V - Cc - M - A - Dn
        lam = q["lam"] if q["y0"] + n - 1 <= q["lam_end"] else 1.0
        if Bn < 0: L += -Bn; U = 0.0
        else: U = min(L, lam * Bn); L -= U
        H = q["tau"] * (max(Bn, 0) - U)
        cfo = V - Cc - M - H
        rows.append(dict(n=n, K=K[n - 1], cfo=cfo, cf=cfo - K[n - 1]))
    return rows, C


def ind(rows, r):
    df = lambda n: (1 + r) ** -n
    pvo = sum(x["cfo"] * df(x["n"]) for x in rows); pvk = sum(x["K"] * df(x["n"]) for x in rows)
    npv = pvo - pvk
    f = lambda z: sum(x["cf"] * (1 + z) ** -x["n"] for x in rows)
    lo, hi = -0.5, 2.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if f(lo) * f(mid) <= 0: hi = mid
        else: lo = mid
    def pb(disc):
        c = 0.0; neg = False
        for x in rows:
            v = x["cf"] * (df(x["n"]) if disc else 1)
            prev = c; c += v
            if c < 0: neg = True
            if neg and c >= 0: return x["n"] - 1 + (-prev) / v
    return dict(npv=npv, pi=pvo / pvk, irr=(lo + hi) / 2, pp=pb(False), dpp=pb(True), K=sum(x["K"] for x in rows))


def NPV(s, q, **kw): return ind(run(s, q, **kw)[0], q["r"])["npv"]


def events(s, q, C):
    out = []
    if s == "BASE": return out
    bv = q["B"] * (1 - q["s_inn"])
    for i, k in enumerate(range(5, 10)):
        t = C["conf"][k - 2]
        started = [x < t - 1e-9 for x in C["st"]]
        aff = started[1] if k == 5 else ((C["en"][1] <= t + 1e-9 or started[1]) if k == 6 else any(started[1:]))
        if not aff: continue
        ph = q["phi"][s]
        p = min(1.0, q["p"][i] * (1 if q["mfix"] else ph / q["phi"]["TRL6"]))
        c, d = q["c"][i], q["dl"][i]
        if k == 6 and s == "TRL5":
            ch = ph * q["sigma"]; cp = q["pir"] * bv
            c = (ch * cp + q["exs"] * q["pd"] * cp) * (q["c"][1] / 5.0)
            d = (ch * (C["ds"][1] + C["ds"][2]) * 365 + q["exd"]) * (q["dl"][1] / 30.0)
            if q["ev6"]: p, c, d = q["ev6"]
        out.append(dict(k=k, t=t, p=p, c=c, d=d))
    return out


def outcomes(s, q, only=None):
    C = cal(s, q); ev = events(s, q, C)
    if only is not None: ev = [e for e in ev if e["k"] in only]
    res = []
    for combo in itertools.product([0, 1], repeat=len(ev)):
        pr = 1.0; ex = []; dd = 0.0; cc = 0.0
        for e, x in zip(ev, combo):
            pr *= e["p"] if x else 1 - e["p"]
            if x: ex.append((e["t"], e["c"])); dd += e["d"]; cc += e["c"]
        res.append(dict(combo=tuple(e["k"] for e, x in zip(ev, combo) if x), p=pr, c=cc, d=dd, npv=NPV(s, q, delay=dd, extra=ex)))
    E = sum(r["p"] * r["npv"] for r in res)
    return dict(ev=ev, res=res, E=E, n0=NPV(s, q), worst=min(r["npv"] for r in res))


def bis(f, a, b, it=100):
    fa = f(a)
    for _ in range(it):
        m = (a + b) / 2; fm = f(m)
        if fa * fm <= 0: b = m
        else: a, fa = m, fm
    return (a + b) / 2


# ---------------- сверка ----------------
REF = json.load(open(sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].endswith(".json") else "kontrol_etalon.json", encoding="utf-8"))
q0 = deepcopy(D); out = []; bad = 0


def chk(name, got, ref, tol):
    global bad
    ok = abs(got - ref) <= tol
    bad += (not ok)
    out.append((name, round(got, 4), ref, "OK" if ok else "РАСХОЖДЕНИЕ"))


base = {s: ind(run(s, q0)[0], 0.12) for s in SC}
MSTAR = {}
C = {s: cal(s, q0) for s in SC}
for s in SC:
    r = REF["t19"][s]
    chk(f"ЧДД {s}", base[s]["npv"], r[0], 0.05); chk(f"PI {s}", base[s]["pi"], r[1], 0.0005)
    chk(f"PP {s}", base[s]["pp"], r[2], 0.005); chk(f"DPP {s}", base[s]["dpp"], r[3], 0.005)
    chk(f"IRR {s}", base[s]["irr"] * 100, r[4], 0.005); chk(f"K {s}", base[s]["K"], r[5], 0.5)
    chk(f"Ввод {s}", C[s]["Tv"], r[6], 0.005)
    chk(f"Начало ПД {s}", C[s]["st"][1], REF["t17"][s][0], 0.005)
    chk(f"TRL7 {s}", C[s]["conf"][5], REF["t17"][s][2], 0.005)
for s in ["TRL7", "TRL6", "TRL5"]:
    _, pt = waiting(s, q0, C[s])
    tot = pt["store"] + pt["mount"] + pt["warr"]
    chk(f"Ожидание всего {s}", tot, REF["t16"][s], 0.005)
    o = outcomes(s, q0)
    chk(f"Ожидаемый ЧДД {s}", o["E"], REF["E"][s], 0.05)
    qc = deepcopy(q0); qc["mfix"] = True; qc["p"] = [q0["p"][0], 1, 1, 1, 1]
    oc = outcomes(s, qc)
    chk(f"Остаток конс. {s}", oc["worst"] - base["BASE"]["npv"], REF["cons"][s], 0.05)
    # критический множитель
    def wr(mm, s=s):
        qq = deepcopy(q0); qq["c"] = [x * mm for x in q0["c"]]; qq["dl"] = [x * mm for x in q0["dl"]]
        return outcomes(s, qq)["worst"] - base["BASE"]["npv"]
    MSTAR[s] = bis(wr, 1.0, 400.0, 60)
    chk(f"m* {s}", MSTAR[s], REF["m"][s], 0.005)
    chk(f"Цена ускорения {s}", (base[s]["npv"] - base["BASE"]["npv"]) / (8.0 - C[s]["Tv"]), REF["price"][s], 0.05)
e6 = [e for e in events("TRL5", q0, C["TRL5"]) if e["k"] == 6][0]
chk("Событие TRL6 затраты", e6["c"], 11.83, 0.005); chk("Событие TRL6 задержка", e6["d"], 104.46, 0.01)
for rr, row in REF["t21"].items():
    q = deepcopy(q0); q["r"] = int(rr) / 100
    for s, v in zip(SC, row): chk(f"Ставка {rr} % {s}", NPV(s, q), v, 0.05)
for sh, row in REF["t22"].items():
    q = deepcopy(q0); q["s_inn"] = int(sh) / 100
    for s, v in zip(SC, row): chk(f"Доля {sh} % {s}", NPV(s, q), v, 0.05)
for pm, row in REF["t23"].items():
    q = deepcopy(q0); q["pil"] = float(pm) / 350.0
    for s, v in zip(SC, row): chk(f"Опытная инфр. {pm} {s}", NPV(s, q), v, 0.05)
for key, row in REF["t24"].items():
    kc, dy = map(float, key.split("_"))
    q = deepcopy(q0); bi = 350.0 * kc; q["B"] = bi + 650.0; q["s_inn"] = bi / q["B"]; q["Tdev"] = 3.0 + dy; q["pil"] = 35.0 / bi
    for s, v in zip(SC, row): chk(f"Стресс {key} {s}", NPV(s, q), v, 0.05)
# порог безразличия (17)
o5 = outcomes("TRL5", q0); o6 = outcomes("TRL6", q0); o5s = outcomes("TRL5", q0, only=(7, 8, 9))
X = (o5["n0"] - o6["n0"]) + (o6["n0"] - o6["E"]) - (o5s["n0"] - o5s["E"])
L6 = o5["n0"] - NPV("TRL5", q0, delay=e6["d"], extra=[(e6["t"], e6["c"])])
chk("Порог X", X, 12.3, 0.05); chk("p6*L6", e6["p"] * L6, 4.6, 0.05)
# интегральная оценка
W = [0.30, 0.15, 0.15, 0.15, 0.10, 0.15]; QE = [3, 5, 4, 3]; QL = [5, 2, 3, 3]
npvs = [base[s]["npv"] for s in SC]; tvs = [C[s]["Tv"] for s in SC]
wor = [0.0] + [outcomes(s, q0)["worst"] - base["BASE"]["npv"] for s in SC[1:]]
ms = [None] + [MSTAR[s] for s in SC[1:]]; ms[0] = max(ms[1:])
nz = lambda v, a, inv=False: (1 - (v - min(a)) / (max(a) - min(a)) if inv else (v - min(a)) / (max(a) - min(a))) * 100
sc = [[nz(npvs[i], npvs), nz(tvs[i], tvs, True), nz(wor[i], wor), (QE[i] - 1) / 4 * 100, (QL[i] - 1) / 4 * 100, nz(ms[i], ms)] for i in range(4)]
tot = lambda w: [sum(a * b for a, b in zip(x, w)) for x in sc]
for s, v, r in zip(SC, tot(W), REF["S"]): chk(f"Оценка S {s}", v, r, 0.01)
g = random.Random(20261107); wins = [0] * 4
for _ in range(10000):
    x = [g.expovariate(1) for _ in range(6)]; sm = sum(x); t = tot([v / sm for v in x]); wins[t.index(max(t))] += 1
chk("Доля побед TRL6 при случайных весах, %", wins[2] / 100, 91.6, 0.05)

if "--mc" in sys.argv:
    g = random.Random(20261107); res = {s: [] for s in SC}
    for _ in range(5000):
        ln = lambda sg: math.exp(g.gauss(-sg * sg / 2, sg))
        td, ti, pe, ce = ln(0.15), ln(0.15), ln(0.5), ln(0.4)
        rate = g.uniform(0.10, 0.16); rv = max(0.3, g.gauss(1, 0.15)); u = [g.random() for _ in range(5)]
        q = deepcopy(q0); q.update(Tdev=3.0 * td, Tinv=5.0 * ti, r=rate, rev=350.0 * rv)
        for s in SC:
            Cs = cal(s, q); dd = 0.0; ex = []
            for e in events(s, q, Cs):
                if u[e["k"] - 5] < min(1.0, e["p"] * pe): dd += e["d"] * ce; ex.append((e["t"], e["c"] * ce))
            res[s].append(NPV(s, q, delay=dd, extra=ex))
    qn = lambda a, x: sorted(a)[int(x * (len(a) - 1))]
    best = [0] * 4
    for i in range(5000):
        v = [res[s][i] for s in SC]; best[v.index(max(v))] += 1
    for i, s in enumerate(SC):
        r = REF["t25"][s]
        chk(f"МК P10 {s}", qn(res[s], .1), r[0], 0.05); chk(f"МК P50 {s}", qn(res[s], .5), r[1], 0.05)
        chk(f"МК P90 {s}", qn(res[s], .9), r[2], 0.05)
        chk(f"МК P(ЧДД<0) {s}, %", sum(v < 0 for v in res[s]) / 50, r[3], 0.05)
        chk(f"МК P(лучший) {s}, %", best[i] / 50, r[4], 0.05)

w = max(len(x[0]) for x in out)
for x in out: print(f"{x[0]:<{w}}  {x[1]:>10}  {x[2]:>10}  {x[3]}")
print(f"\nПроверок: {len(out)}, расхождений: {bad}")
