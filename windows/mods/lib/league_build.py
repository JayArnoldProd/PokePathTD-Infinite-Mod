"""Insert the protected profile into clean game storage calls at package time."""
import hashlib
import json
import posixpath
import re


def protect(path, source):
    if not path.endswith('.js'):
        return source
    needs = False
    if path == 'src/js/bootstrap.js':
        marker = "document.addEventListener('DOMContentLoaded', () => {"
        if source.count(marker) != 1:
            raise ValueError('Unexpected game bootstrap')
        source = source.replace(marker, marker.replace('() =>', 'async () =>') + '\n      await vault.boot();')
        needs = True
    if path.endswith('/MenuScene.js'):
        marker = 'this.newData = decode(this.codeInput.value.value)'
        reset = r'localStorage\.clear\(\);\s*window\.location\.reload\(\);'
        if source.count(marker) != 1 or not re.search(reset, source):
            raise ValueError('Unexpected import or profile reset')
        source = source.replace(marker, """if (vault.active) {
                    this.importMessage.textContent = 'Ranked profiles cannot import saves. Switch to local play.';
                    return;
                }
                """ + marker)
        source = re.sub(reset, 'vault.reset();', source)
        needs = True
    if 'localStorage.' in source:
        source, count = re.subn(r'(?:window\.)?localStorage\.(getItem|setItem)\(', r'vault.\1(', source)
        needs = needs or count > 0
    if needs:
        module = posixpath.relpath('ranked.js', posixpath.dirname(path) or '.')
        if not module.startswith('.'):
            module = './' + module
        source = "import {vault} from '" + module + "';\n" + source
    return source


def scripts(names):
    return sorted(n for n in names if n == 'index.html' or n.endswith('.js'))


def manifest(names):
    return json.dumps(scripts(names), separators=(',', ':'))


def signature(names, read):
    lines = [n + ':' + hashlib.sha256(read(n)).hexdigest() for n in scripts(names)]
    return hashlib.sha256('\n'.join(lines).encode('utf8')).hexdigest()


def install_classic(root, patches):
    # The legacy launcher puts the two UI modules next to Main.js.
    paths = list((root / 'src/js').rglob('*.js'))
    for path in paths:
        name = path.relative_to(root).as_posix()
        text = path.read_text('utf8')
        if name == 'src/js/game/League.js':
            updated = text.replace("from './ranked.js'", "from '../../../ranked.js'")
        elif name == 'src/js/game/Records.js':
            continue
        else:
            updated = protect(name, text)
        if updated != text:
            path.write_bytes(updated.encode('utf8'))
    (root / 'ranked.js').write_bytes((patches / 'Ranked.js').read_bytes())
    names = ['index.html','ranked.js'] + [p.relative_to(root).as_posix() for p in paths]
    (root / 'rank-list.json').write_text(manifest(names), encoding='utf8')
