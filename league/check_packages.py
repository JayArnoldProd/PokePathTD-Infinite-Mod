"""Check matched editions in the four local game archives, without launching them."""
import hashlib
from pathlib import Path
import posixpath
import re
from zipfile import ZipFile

repo = Path(__file__).resolve().parents[1]
folder = repo / 'release_build/live'


def script(source, name):
    """Resolve relative imports at the location of the packaged script."""
    def resolve(match):
        path = posixpath.normpath(posixpath.join('/', posixpath.dirname(name), match[1]))
        return f"from '{path}'"

    return re.sub(r"from '([^']+\.js)'", resolve, source.decode('utf8'))


def check(mode):
    stem = f'Path-{mode}-1.8.2'
    with ZipFile(folder / (stem + '.apk')) as apk, ZipFile(folder / (stem + '-Windows.zip')) as desktop:
        assets = [p[7:] for p in apk.namelist() if p.startswith('assets/')]
        assert len(assets) == len(set(assets))
        assert 'index.html' in assets and 'resources/app/index.html' in desktop.namelist()
        assert not {'stress.js', 'data.json'}.intersection(assets)
        assert ('camp.js' in assets) == ('crowd.js' in assets) == ('progression.js' in assets) == (mode == 'INFINITE')
        for file in ['Records.js', 'League.js', 'Ranked.js']:
            assert apk.read('assets/' + file.lower()) == (repo / 'windows/mods/patches' / file).read_bytes()
        for name in assets:
            if name == 'index.html':
                continue
            a, b = 'assets/' + name, 'resources/app/' + name
            if not name.endswith('.js'):
                assert apk.getinfo(a).CRC == desktop.getinfo(b).CRC, name
                continue
            android = script(apk.read(a), name)
            windows = script(desktop.read(b), name)
            assert 'Pocket.' not in windows, name
            if name.endswith('/Init.js'):
                assert f'{mode.lower()}-rp-182' in android
                android = android.replace('-rp-182', '-win-182')
            elif name == 'camp-ui.js':
                android = android.replace("mountRecords(m,'pocket',camp)", "mountRecords(m,'infinite',camp)")
            elif name.endswith('/MenuScene.js'):
                assert 'Pocket.exportSave(this.code);' in android
                start = windows.index('const blob = new Blob([this.code]')
                end = windows.index('URL.revokeObjectURL(url);', start) + len('URL.revokeObjectURL(url);')
                windows = windows[:start] + 'Pocket.exportSave(this.code);' + windows[end:]
            assert android == windows, name
        print(f'PASS {mode} matches across platforms ({len(assets)-1} common assets)')


if __name__ == '__main__':
    for row in (folder / 'SHA256SUMS.txt').read_text('ascii').splitlines():
        expected, name = row.split('  ', 1)
        assert Path(name).name == name
        with (folder / name).open('rb') as src:
            assert hashlib.file_digest(src, 'sha256').hexdigest() == expected, name
    check('Vanilla')
    check('INFINITE')
