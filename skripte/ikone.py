# © 2026 Domen Arnuš. Vse pravice pridržane.
# Iz pisave Tabler izreže samo ikone, ki jih aplikacija uporablja (800 KB -> nekaj KB).
# Zagon po dodani novi ikoni: python skripte/ikone.py   (potrebuje fonttools in brotli)
import pathlib, re, subprocess, sys
K = pathlib.Path(__file__).resolve().parent.parent
P = K / 'node_modules/@tabler/icons-webfont/dist'
koda = '\n'.join(p.read_text(encoding='utf-8') for p in (K / 'src').rglob('*.js*'))
imena = set(re.findall(r'\bti-([a-z0-9-]+)', koda))
for a in re.findall(r'ti-\$\{([^}]*)\}', koda): imena |= set(re.findall(r"'([a-z0-9-]+)'", a))
imena |= {'chevron-' + s for s in ('up', 'down', 'left', 'right')}; imena.discard(''); imena = {i for i in imena if not i.endswith('-')}
kode = dict(re.findall(r'\.ti-([a-z0-9-]+):before\s*\{\s*content:\s*"\\([0-9a-f]+)"', (P / 'tabler-icons.css').read_text(encoding='utf-8')))
manjka = sorted(i for i in imena if i not in kode)
if manjka: print('Ni v zbirki:', ', '.join(manjka))
rabi = {i: kode[i] for i in sorted(imena) if i in kode}
subprocess.run([sys.executable, '-m', 'fontTools.subset', str(P / 'fonts/tabler-icons.woff2'), '--unicodes=' + ','.join(rabi.values()), '--flavor=woff2', f'--output-file={K}/src/ikone/ikone.woff2'], check=True)
css = '/* © 2026 Domen Arnuš. Ikone: Tabler Icons (MIT). Ustvari skripte/ikone.py */\n@font-face{font-family:"tabler-icons";font-display:block;src:url("./ikone.woff2") format("woff2")}\n.ti{font-family:"tabler-icons"!important;speak:none;font-style:normal;font-weight:normal;font-variant:normal;text-transform:none;line-height:1;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}\n'
css += '\n'.join(f'.ti-{i}:before{{content:"\\{k}"}}' for i, k in rabi.items()) + '\n'
(K / 'src/ikone/ikone.css').write_text(css, encoding='utf-8')
print(len(rabi), 'ikon', (K / 'src/ikone/ikone.woff2').stat().st_size, 'B')
