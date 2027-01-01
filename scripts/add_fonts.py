"""Put every font in font-zips/ (zipped or not) into the app."""
import json, pathlib, re, zipfile

out = pathlib.Path('app/src/main/assets/fonts')
out.mkdir(parents=True, exist_ok=True)
exts = ('.ttf', '.otf', '.woff', '.woff2')


def safe(name):
    return re.sub(r'[^\w .()-]', '_', name)


for z in sorted(pathlib.Path('font-zips').glob('*')):
    if z.suffix.lower() in exts:  # a font file uploaded without a zip
        (out / safe(z.name)).write_bytes(z.read_bytes())
        continue
    if z.suffix.lower() != '.zip':
        continue
    with zipfile.ZipFile(z) as archive:
        for path in archive.namelist():
            name = path.rsplit('/', 1)[-1]
            if name.lower().endswith(exts) and not name.startswith('._') and '__MACOSX' not in path:
                (out / safe(name)).write_bytes(archive.read(path))

fonts = sorted(f.name for f in out.iterdir() if f.suffix.lower() in exts)
(out / 'fonts.js').write_text('window.APP_FONTS = ' + json.dumps(fonts) + ';\n', encoding='utf-8')
print(len(fonts), 'fonts added:', fonts)
