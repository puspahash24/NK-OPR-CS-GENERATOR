"""Assemble index.html (one self-contained, offline file) from the sources in this folder.
Run from the repository root:  python3 src/build.py"""
import re, os
here = os.path.dirname(os.path.abspath(__file__))
rd = lambda f: open(os.path.join(here, f), encoding='utf-8').read()
ui = rd('ui.html')
libs = ''
for f in ['xlsx.core.min.js', 'jszip.min.js', 'core.js', 'check.js', 'patch.js', 'evalbook.js']:
    libs += '<script>\n' + rd(f).replace('</script', '<\\/script') + '\n</script>\n'
esc = lambda t: re.sub(r'</script', '<%%/script', t, flags=re.I)
dash = ('<script type="text/plain" id="dashCss">' + rd('dash_css.txt') + '</script>\n'
        + '<template id="dashBody">' + rd('dash_body.html') + '</template>\n'
        + '<script type="text/plain" id="dashH2C">' + esc(rd('dash_h2c.js')) + '</script>\n'
        + '<script type="text/plain" id="dashApp">' + esc(rd('dash_app.js')) + '</script>\n')
out = ui.replace('<!--LIBS-->', libs).replace('<!--DASH-->', dash)
open(os.path.join(here, '..', 'index.html'), 'w', encoding='utf-8').write(out)
print('index.html written,', len(out) // 1024, 'KB')
