# -*- coding: utf-8 -*-
"""Сборка программы версии 2.0 в один файл HTML.
Запуск: python3 build.py [путь результата]. По умолчанию «Модель_программа_v2.0.html» рядом со скриптом."""
import io, os, sys
d = os.path.dirname(os.path.abspath(__file__))
rd = lambda n: io.open(os.path.join(d, n), encoding="utf-8").read()
out = rd("shell_head.html") + rd("core.js") + rd("app.js") + rd("app2.js") + rd("shell_tail.html")
assert "ё" not in out and "Ё" not in out, "в тексте есть буква ё"
dst = sys.argv[1] if len(sys.argv) > 1 else os.path.join(d, "Модель_программа_v2.0.html")
io.open(dst, "w", encoding="utf-8").write(out)
print("готово, %d байт: %s" % (len(out.encode("utf-8")), dst))
