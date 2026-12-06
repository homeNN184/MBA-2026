# -*- coding: utf-8 -*-
"""Исправление рабочей книги модели по предложениям В1 и В2 (версия 2.1).
Запуск: python3 ispravlenie_knigi.py <исходная книга.xlsx> <книга результата.xlsx>
1) docProps/core.xml записывается с объявлением пространств имен (В1);
2) ссылки на несуществующий раздел 3.4.5 на листах «Точки входа» и «Пороги» заменяются (В2);
3) ячейки с формулами защищаются от изменения, ячейки ввода (желтый фон) остаются открытыми (В1), пароль не задается;
4) книга пересчитывается в LibreOffice и сохраняется с вычисленными значениями (В1)."""
import sys, os, zipfile, shutil, subprocess, tempfile
import openpyxl
from openpyxl.styles import Protection

src, dst = sys.argv[1], sys.argv[2]
tmp = tempfile.mkdtemp()
CORE = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" '
        'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" '
        'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
        '<dc:title>Модель интеграции инновационного и инвестиционного проектов</dc:title>'
        '<dc:creator>Postautov_K_V</dc:creator><cp:lastModifiedBy>Postautov_K_V</cp:lastModifiedBy>'
        '<dcterms:created xsi:type="dcterms:W3CDTF">2026-11-22T09:27:46Z</dcterms:created>'
        '<dcterms:modified xsi:type="dcterms:W3CDTF">2026-12-06T08:00:00Z</dcterms:modified></cp:coreProperties>')
step1 = os.path.join(tmp, "step1.xlsx")
with zipfile.ZipFile(src) as zi, zipfile.ZipFile(step1, "w", zipfile.ZIP_DEFLATED) as zo:
    for it in zi.infolist():
        data = zi.read(it.filename)
        if it.filename == "docProps/core.xml":
            data = CORE.encode("utf-8")
        zo.writestr(it, data)

wb = openpyxl.load_workbook(step1)
REF = {"Точки входа": ("(раздел 3.4.5)", "(раздел 3.2.6, приложение 12)"),
       "Пороги": ("(раздел 3.4.5)", "(раздел 3.3, приложение 13)")}
nref = 0
for name, (a, b) in REF.items():
    ws = wb[name]
    for row in ws.iter_rows():
        for c in row:
            if isinstance(c.value, str) and a in c.value:
                c.value = c.value.replace(a, b); nref += 1

def is_yellow(c):
    f = c.fill
    if f is None or f.fill_type != "solid": return False
    rgb = str(f.fgColor.rgb or "")[-6:]
    try: r, g, bl = int(rgb[0:2], 16), int(rgb[2:4], 16), int(rgb[4:6], 16)
    except ValueError: return False
    return r >= 0xF0 and g >= 0xD0 and bl <= 0xD8 and r - bl >= 0x20

nin = nform = 0
for ws in wb.worksheets:
    for row in ws.iter_rows():
        for c in row:
            if is_yellow(c):
                c.protection = Protection(locked=False); nin += 1
            elif isinstance(c.value, str) and c.value.startswith("="):
                nform += 1
    ws.protection.sheet = True
    ws.protection.formatColumns = False
    ws.protection.formatRows = False
step2 = os.path.join(tmp, "step2.xlsx")
wb.save(step2)

out = os.path.join(tmp, "lo")
os.makedirs(out)
subprocess.run(["soffice", "--headless", "--calc", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", out, step2], check=True, capture_output=True)
shutil.copy(os.path.join(out, "step2.xlsx"), dst)
print("ссылок заменено %d, ячеек ввода открыто %d, ячеек с формулами %d" % (nref, nin, nform))
