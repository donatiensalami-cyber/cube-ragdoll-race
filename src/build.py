#!/usr/bin/env python3
"""Inline vendor libs + game scripts into dist/cube-ragdoll-race.html (one file to send)."""
import re, pathlib
root = pathlib.Path(__file__).parent
html = (root / 'index.html').read_text()
def inline(m):
    src = m.group(1)
    code = (root / src).read_text().replace('</script', '<\\/script')
    return '<script>/* ' + src + ' */\n' + code + '\n</script>'
out = re.sub(r'<script src="([^"]+)"></script>', inline, html)
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist' / 'cube-ragdoll-race.html').write_text(out)
print('dist/cube-ragdoll-race.html', len(out) // 1024, 'KB')
