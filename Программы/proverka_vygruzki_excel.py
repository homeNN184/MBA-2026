import sys, subprocess, shutil, os
sys.path.insert(0, sys.argv[1])
import calc, openpyxl, xlsx_export
out = sys.argv[2]; os.makedirs(out, exist_ok=True)
s = calc.defaults()
for k, v in (sys.argv[3:] and [a.split('=') for a in sys.argv[3:]]):
    s[k] = type(s[k])(float(v)) if not isinstance(s[k], list) else s[k]
R = calc.compute(s)
xlsx_export.build(s, R, out + '/t.xlsx')
subprocess.run(['soffice', '--headless', '--convert-to', 'xlsx', '--outdir', out + '/re', out + '/t.xlsx'], capture_output=True, timeout=180)
wb = openpyxl.load_workbook(out + '/re/t.xlsx', data_only=True)
keys = ['inn','pilot','inv','rework','t7x','capex','rev','opex','toir','am','rnd','ebitda','base','limit','loss_open','loss_add','loss_use','loss_close','taxable','tax','cf_op','cf']
mx = 0
for sc, sh in [('BASE','Поток Базовый'),('TRL7','Поток И7'),('TRL6','Поток И6'),('TRL5','Поток И5')]:
    rows = R['scn'][sc]['rows']; X = list(wb[sh].iter_rows(min_row=2, max_row=len(rows)+1, values_only=True))
    for k_i, k in enumerate(keys):
        d = [(r['year'], round(r[k],3), round(X[i][2+k_i] or 0,3)) for i, r in enumerate(rows) if abs(r[k]-(X[i][2+k_i] or 0)) > 1e-6]
        if d: print(sc, k, len(d), d[:3])
        mx = max([mx] + [abs(r[k]-(X[i][2+k_i] or 0)) for i, r in enumerate(rows)])
ws = wb['Итоги']
for row in ws.iter_rows(min_row=3, max_row=4, values_only=True): print(row[:6])
print('core npv', [round(R['scn'][x]['ind']['npv'],3) if 'npv' in R['scn'][x]['ind'] else R['scn'][x]['ind'] for x in ('BASE','TRL7','TRL6','TRL5')])
print('max abs diff', mx)
