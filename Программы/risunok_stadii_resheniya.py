"""Рисунок к слайду 10 «Стадии принятия решения об интеграции» (перерисовка рисунка 25 работы).
Запуск: python3 risunok_stadii_resheniya.py <папка_вывода>
Выход: Stadii_resheniya.png (300 dpi), Stadii_resheniya.svg, Stadii_resheniya.pdf
"""
import sys, os, textwrap
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

out = sys.argv[1]
plt.rcParams["font.family"] = "DejaVu Sans"

NAVY = "#0B2F5B"; BLUE = "#D6E4F5"; GREEN = "#DFF1EA"; WHITE = "#FFFFFF"; EDGE = "#2E5C8A"; TXT = "#1A1A1A"

stages = ["1. Замысел проекта", "2. Начало разработки оборудования", "3. Предынвестиционная\nстадия",
          "4. Проектирование и строительство", "5. Ввод объекта и оценка результата"]
rows = [
    ("Документы", BLUE, [
        "Комплексная целевая программа",
        "Заявка на НИОКР, техническое задание, программа внедрения",
        "Программа предынвестиционных исследований, предпроектная документация",
        "Инвестиционная программа, решения в контрольных точках КТ-1\u00a0–\u00a0КТ-5",
        "Акты ввода в эксплуатацию, отчет о внедрении"]),
    ("Данные\nдля расчета", GREEN, [
        "Данные проектов-аналогов, экспертные оценки сроков и стоимости",
        "Требования технического задания, уточненные оценки",
        "Результаты испытаний на уровне TRL4, итоги предынвестиционных исследований",
        "Протоколы испытаний в контрольных точках",
        "Фактические сроки и затраты"]),
    ("Расчет\nпо модели", BLUE, [
        "Расчет по прогнозным данным",
        "Расчет не выполняется",
        "Расчет по уточненным данным и выбор сценария",
        "Пересчет в каждой контрольной точке",
        "Сравнение расчета с фактом"]),
    ("Решение", WHITE, [
        "Предварительное решение об интеграции",
        "Разработка оборудования для конкретного объекта (КТ-0)",
        "Решение об интеграции и выбор уровня входа",
        "Решение о переходе к следующей стадии строительства",
        "Исходные данные для следующих проектов"]),
]

W, H = 13.33, 7.5
fig = plt.figure(figsize=(W, H))
ax = fig.add_axes([0, 0, 1, 1]); ax.set_xlim(0, W); ax.set_ylim(0, H); ax.axis("off")

x0, colw, gap = 1.75, 2.18, 0.08
rowh, rgap = 1.05, 0.14
ytop = H - 0.35

def box(x, y, w, h, fc, text, color=TXT, bold=False, size=10, wrap=23):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.06",
                                fc=fc, ec=EDGE if fc != NAVY else NAVY, lw=1.0))
    t = text if "\n" in text else "\n".join(textwrap.wrap(text, wrap, break_long_words=False))
    ax.text(x + w / 2, y + h / 2, t, ha="center", va="center", fontsize=size, color=color,
            fontweight="bold" if bold else "normal", linespacing=1.15)

def label(y, h, text):
    ax.text(x0 - 0.15, y + h / 2, text, ha="right", va="center", fontsize=11.5, fontweight="bold", color=NAVY)

# стадии
y = ytop - 0.8
label(y, 0.8, "Стадия")
for i, s in enumerate(stages):
    box(x0 + i * (colw + gap), y, colw, 0.8, NAVY, s, color=WHITE, bold=True, size=10.5, wrap=20)
y -= rgap
for name, fc, cells in rows:
    y -= rowh
    label(y, rowh, name)
    for i, c in enumerate(cells):
        box(x0 + i * (colw + gap), y, colw, rowh, fc, c)
    y -= rgap

# шкала TRL
ya = y - 0.55
xa0, xa1 = x0, x0 + 5 * colw + 4 * gap
ax.plot([xa0 - 0.05, xa1], [ya, ya], color=NAVY, lw=1.6, zorder=1)
ax.plot([xa1], [ya], ">", color=NAVY, ms=8)
ax.text(x0 - 0.15, ya, "TRL", ha="right", va="center", fontsize=11.5, fontweight="bold", color=NAVY)
cx = [x0 + i * (colw + gap) + colw / 2 for i in range(5)]
ticks = [(xa0 + 0.05, "TRL1"), (x0 + 2 * (colw + gap) - gap / 2, "TRL4"), (cx[2] + 0.35, "TRL5–TRL7"),
         (cx[3], "TRL8"), (cx[4], "TRL9")]
for x, t in ticks:
    ax.plot([x], [ya], "D", color=NAVY, ms=6)
    ax.text(x, ya - 0.22, t, ha="center", va="top", fontsize=10.5, color=TXT)
for x, t, ha, dx in [(ticks[1][0], "начало предынвестиционной\nстадии (TRL4)", "right", -0.08),
             (ticks[2][0], "точка входа в проектирование\n(TRL5–TRL7)", "left", 0.08)]:
    ax.annotate("", xy=(x, ya + 0.08), xytext=(x, ya + 0.5),
                arrowprops=dict(arrowstyle="-|>", color="#C0392B", lw=1.6))
    ax.text(x + dx, ya + 0.33, t, ha=ha, va="center", fontsize=10, color="#C0392B")

os.makedirs(out, exist_ok=True)
for ext in ("png", "svg", "pdf"):
    fig.savefig(os.path.join(out, "Stadii_resheniya." + ext), dpi=300)
print("ok")
