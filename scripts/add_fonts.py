"""Put every font in font-zips/ (zipped or not) into the app."""
import json, pathlib, re, shutil, zipfile

out = pathlib.Path('app/src/main/assets/fonts')
shutil.rmtree(out, ignore_errors=True)
out.mkdir(parents=True)
rank = {'.woff2': 0, '.ttf': 1, '.otf': 2, '.woff': 3}
WEIGHTS = [('extralight', 200), ('ultralight', 200), ('semibold', 600), ('demibold', 600), ('extrabold', 800),
           ('ultrabold', 800), ('thin', 100), ('light', 300), ('medium', 500), ('bold', 700),
           ('heavy', 800), ('black', 900), ('regular', 400), ('book', 400)]


def parse(name):
    stem = name.rsplit('.', 1)[0]
    family, _, style = stem.partition('-')
    s = re.sub(r'[^a-z]', '', style.lower())
    italic = 'italic' in s or 'oblique' in s
    if 'variable' in s:
        weight = '100 900'
    else:
        weight = next((str(w) for k, w in WEIGHTS if k in s), '400')
    if family.lower() == 'cooperhewitt' and 'heavy' in s:
        weight = '900'
    return family, weight, 'italic' if italic else 'normal'


def sources():
    for z in sorted(pathlib.Path('font-zips').glob('*')):
        if z.suffix.lower() in rank:
            yield z.name, z.read_bytes()
        elif z.suffix.lower() == '.zip':
            with zipfile.ZipFile(z) as a:
                for path in a.namelist():
                    name = path.rsplit('/', 1)[-1]
                    if pathlib.Path(name).suffix.lower() in rank and not name.startswith('._') and '__MACOSX' not in path:
                        yield name, a.read(path)


best = {}
for name, data in sources():
    key = parse(name)
    ext = pathlib.Path(name).suffix.lower()
    if key not in best or rank[ext] < rank[pathlib.Path(best[key][0]).suffix.lower()]:
        best[key] = (re.sub(r'[^\w .()-]', '_', name), data)

static = {f for f, w, _ in best if ' ' not in w}
files = []
for (family, weight, _), (name, data) in sorted(best.items()):
    if ' ' in weight and family in static:
        continue  # static files already cover every variant
    (out / name).write_bytes(data)
    files.append(name)
(out / 'fonts.js').write_text('window.APP_FONTS = ' + json.dumps(files) + ';\n', encoding='utf-8')
print(len(files), 'files,', len({parse(f)[0] for f in files}), 'font families')
