#!/usr/bin/env python3
"""Stamp every local module import with one build id so a deploy is atomic."""
import re, sys, pathlib, datetime
root = pathlib.Path(__file__).parent
stamp = sys.argv[1] if len(sys.argv) > 1 else datetime.datetime.now().strftime('%Y%m%d%H%M')
pat_from = re.compile(r"from '(\.[^']+?\.js)(\?v=[^']*)?'")
pat_dyn  = re.compile(r"import\('(\.[^']+?\.js)(\?v=[^']*)?'\)")
n = 0
for f in list(root.glob('*.html')) + list((root/'js').glob('*.js')):
    s = f.read_text(encoding='utf-8')
    s2 = pat_from.sub(lambda m: f"from '{m.group(1)}?v={stamp}'", s)
    s2 = pat_dyn.sub(lambda m: f"import('{m.group(1)}?v={stamp}')", s2)
    if s2 != s:
        f.write_text(s2, encoding='utf-8'); n += 1
print('stamped', n, 'files with', stamp)
