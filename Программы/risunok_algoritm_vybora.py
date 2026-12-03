"""Схема к слайду 8 «Алгоритм выбора сценария», векторная перерисовка Slayd8_algoritm_vybora.png
(каталог 03_12_26_17_40) с тем же содержанием.
Запуск: python3 risunok_algoritm_vybora.py <папка_вывода>
Выход: Slayd8_algoritm_vybora.svg, .png (300 dpi), .pdf
"""
import sys, os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

out = sys.argv[1]
plt.rcParams["font.family"] = "DejaVu Sans"
plt.rcParams["svg.fonttype"] = "none"   # текст в SVG остается редактируемым

BLUE = "#0077C0"; GREEN = "#1B9E77"; ORANGE = "#C4690F"; PURPLE = "#8E44AD"; NAVY = "#0B3363"; GREY = "#3D4B5C"
WP, HP = 2047, 865
fig = plt.figure(figsize=(16, 16 * HP / WP))
ax = fig.add_axes([0, 0, 1, 1]); ax.set_xlim(0, WP); ax.set_ylim(HP, 0); ax.axis("off")

def box(x, y, w, h, fc, ec, lw=2.5, r=12):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=%d" % r, fc=fc, ec=ec, lw=lw))

PT = 2047 / (16 * 72)                                         # единиц оси на один пункт

def txt(x, y, s, color, size, bold=False):
    # каждая строка выводится отдельно с одинаковым шагом, блок строк центрируется по (x, y)
    lines = s.split("\n"); dy = size * 1.3 * PT
    for k, line in enumerate(lines):
        ax.text(x, y + (k - (len(lines) - 1) / 2) * dy, line, ha="center", va="center_baseline",
                fontsize=size, color=color, fontweight="bold" if bold else "normal")

def arrow(x0, y0, x1, y1, c):
    ax.annotate("", xy=(x1, y1), xytext=(x0, y0), arrowprops=dict(arrowstyle="-|>", color=c, lw=2.6, mutation_scale=18))

# блок сценариев
box(22, 90, 230, 228, "white", NAVY, lw=2.8)
txt(137, 118, "Сценарии", NAVY, 13, True)
txt(137, 170, "Базовый", GREEN, 11, True)
for i, s in enumerate(("Интеграция TRL7", "Интеграция TRL6", "Интеграция TRL5")):
    txt(137, 210 + 40 * i, s, PURPLE, 11, True)

steps = [("Сценарный расчет\nдисконтированных\nпотоков", "Сколько дает\nкаждый\nсценарий?", BLUE),
         ("Анализ\nчувствительности", "При каких\nусловиях\nвывод верен?", GREEN),
         ("Вероятностный\nрасчет затрат\nна доработки", "Каковы потери\nпри доработках?", ORANGE),
         ("Моделирование\nметодом\nМонте-Карло", "Как часто\nпреимущество\nсохраняется?", PURPLE),
         ("Многокритериальная\nоценка", "Какой сценарий\nлучше по всем\nкритериям?", NAVY)]
x0, step, bw = 312, 290, 232
arrow(258, 206, 304, 206, NAVY)
for i, (head, q, c) in enumerate(steps):
    x = x0 + i * step; cx = x + bw / 2
    txt(cx, 58, str(i + 1), c, 15, True)
    box(x, 88, bw, 232, c, c)
    txt(cx, 204, head, "white", 10.3, True)
    arrow(cx, 322, cx, 362, c)
    box(x, 366, bw, 154, "white", c)
    txt(cx, 443, q, c if c != NAVY else NAVY, 12)
    arrow(cx, 522, cx, 580, c)
    if i < 4:
        arrow(x + bw + 4, 206, x + step - 6, 206, c)

# правило выбора
box(312, 586, 1392, 230, "white", GREY, lw=2.6)
txt(1008, 614, "Правило выбора сценария", NAVY, 13, True)
for i, (s, c) in enumerate((("Наибольший\nожидаемый ЧДД", BLUE),
                            ("Наибольший остаток\nпреимущества\nв наихудшем исходе", ORANGE),
                            ("Наибольшая\nинтегральная оценка", GREEN))):
    x = 340 + i * 454
    box(x, 652, 430, 146, c, c)
    txt(x + 215, 725, s, "white", 11.5, True)
arrow(1708, 700, 1748, 700, GREY)
box(1754, 586, 232, 230, PURPLE, PURPLE)
txt(1870, 700, "Выбор\nсценария", "white", 15, True)

os.makedirs(out, exist_ok=True)
for ext in ("svg", "png", "pdf"):
    fig.savefig(os.path.join(out, "Slayd8_algoritm_vybora." + ext), dpi=300)
print("ok")
