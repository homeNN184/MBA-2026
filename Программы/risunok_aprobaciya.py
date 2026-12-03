"""Рисунок к слайду 9 «Апробация модели на тестовых данных».
Слева ключевые исходные данные (параметры по умолчанию программы от 24.11.2026),
справа результаты в относительных величинах, рассчитанные ядром программы.
Запуск: python3 risunok_aprobaciya.py <папка_программы> <папка_вывода>
"""
import sys, os
sys.path.insert(0, sys.argv[1])
import calc, model_core as M
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

out = sys.argv[2]
plt.rcParams["font.family"] = "DejaVu Sans"
NAVY = "#003366"; TXT = "#1A1A1A"; GRID = "#C9D9EA"   # цвета презентации к защите
COL = {"BASE": "#0079C2", "TRL7": "#C4690E", "TRL6": "#8E44AD", "TRL5": "#1B9E77"}
LBL = {"BASE": "Базовый", "TRL7": "TRL7", "TRL6": "TRL6", "TRL5": "TRL5"}

# ---- расчет
st = calc.defaults(); R = calc.compute(st); p = R["p"]
base = R["base"]; tvb = R["scn"]["BASE"]["sch"]["tv"]
mc = M.monte_carlo(p)
res = {}
for s in M.INTEG:
    sc = R["scn"][s]
    res[s] = dict(cut=(tvb - sc["sch"]["tv"]) / tvb * 100, cov=sc["adv"] / p.b_inn * 100,
                  ratio=sc["ind"]["npv"] / base, loss=mc["scn"][s]["neg"] * 100)
loss_base = mc["scn"]["BASE"]["neg"] * 100

W, H = 13.33, 7.5
fig = plt.figure(figsize=(W, H))
bg = fig.add_axes([0, 0, 1, 1]); bg.set_xlim(0, W); bg.set_ylim(0, H); bg.axis("off")

# ---- левая панель: исходные данные
lx, ly, lw, lh = 0.3, 0.35, 4.35, 6.8
bg.add_patch(FancyBboxPatch((lx, ly), lw, lh, boxstyle="round,pad=0,rounding_size=0.08", fc="#E8F2FA", ec="#0079C2", lw=1.2))
bg.text(lx + lw / 2, ly + lh - 0.38, "Исходные данные (тестовые)", ha="center", va="center",
        fontsize=15, fontweight="bold", color=NAVY)
# OPEX в среднем за год эксплуатации: персонал с начислениями и административными
# расходами, техническое обслуживание, текущий и капитальный ремонт по графику программы
opex_avg = p.opex + p.to + (p.tr * len(p.tr_years) + p.kr * len(p.kr_years)) / p.op_years
rows = [
    ("Бюджет проекта", "%d млн руб." % p.budget),
    ("Доля инновационной части", "%d %%" % round(p.share_inn * 100)),
    ("Ставка дисконтирования", "%d %%" % round(p.rate * 100)),
    ("Срок разработки TRL1→TRL9", "%d года" % p.t_dev),
    ("Срок строительства", "%d лет" % p.t_inv),
    ("Срок эксплуатации", "%d лет" % p.op_years),
    ("Выручка в год", "%d млн руб." % p.revenue),
    ("Налог на прибыль", "%d %%" % round(p.tax * 100)),
    ("OPEX в год", ("%.1f" % opex_avg).replace(".", ",") + " млн руб."),
    ("Вероятность доработки", "%d–%d %%" % (round(min(p.p_ev) * 100), round(max(p.p_ev) * 100))),
]
y = ly + lh - 0.95
for name, val in rows:
    bg.text(lx + 0.22, y, name, ha="left", va="center", fontsize=12, color=TXT)
    bg.text(lx + lw - 0.22, y, val, ha="right", va="center", fontsize=12, color=NAVY, fontweight="bold")
    bg.plot([lx + 0.2, lx + lw - 0.2], [y - 0.29, y - 0.29], color=GRID, lw=0.8)
    y -= 0.585

# ---- правая часть: четыре графика
bg.text(4.95 + (W - 0.3 - 4.95) / 2, 7.05, "Результаты апробации относительно базового сценария",
        ha="center", va="center", fontsize=15, fontweight="bold", color=NAVY)

panels = [
    ("Сокращение срока ввода, %", ["TRL7", "TRL6", "TRL5"], [res[s]["cut"] for s in ("TRL7", "TRL6", "TRL5")], "{:.0f}"),
    ("Покрытие затрат на разработку, %", ["TRL7", "TRL6", "TRL5"], [res[s]["cov"] for s in ("TRL7", "TRL6", "TRL5")], "{:.0f}"),
    ("ЧДД к базовому сценарию, раз", ["BASE", "TRL7", "TRL6", "TRL5"], [1.0] + [res[s]["ratio"] for s in ("TRL7", "TRL6", "TRL5")], "{:.1f}"),
    ("Вероятность убытка, %", ["BASE", "TRL7", "TRL6", "TRL5"], [loss_base] + [res[s]["loss"] for s in ("TRL7", "TRL6", "TRL5")], "{:.0f}"),
]
pos = [(0.405, 0.52), (0.715, 0.52), (0.405, 0.10), (0.715, 0.10)]
for (title, keys, vals, fmt), (px, py) in zip(panels, pos):
    ax = fig.add_axes([px, py, 0.265, 0.33])
    xs = range(len(keys))
    bars = ax.bar(xs, vals, color=[COL[k] for k in keys], width=0.62)
    ax.set_xticks(list(xs)); ax.set_xticklabels([LBL[k] for k in keys], fontsize=11)
    ax.set_title(title, fontsize=12.5, color=NAVY, fontweight="bold", pad=8)
    ax.set_ylim(0, max(vals) * 1.25)
    ax.set_yticks([])
    for sp in ("top", "right", "left"): ax.spines[sp].set_visible(False)
    ax.spines["bottom"].set_color("#7A8794")
    for b, v in zip(bars, vals):
        ax.text(b.get_x() + b.get_width() / 2, v + max(vals) * 0.03, fmt.format(v).replace(".", ","),
                ha="center", va="bottom", fontsize=12.5, fontweight="bold", color=TXT)

bg.text(4.95 + (W - 0.3 - 4.95) / 2, 0.2,
        "Моделирование методом Монте-Карло, 5000 вариантов. Рекомендован вход на уровне TRL6.",
        ha="center", va="center", fontsize=10.5, color="#595959")

os.makedirs(out, exist_ok=True)
for ext in ("png", "svg", "pdf"):
    fig.savefig(os.path.join(out, "Aprobaciya." + ext), dpi=300)
print({s: {k: round(v, 1) for k, v in d.items()} for s, d in res.items()}, round(loss_base, 1))
