"""Calculate allowed client digests from the locally built, trusted distribution files."""
from pathlib import Path
from zipfile import ZipFile
import argparse
import hashlib
import json
import sys

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'windows/mods/lib'))
from league_build import signature


def approved(folder, manager):
    builds = {}
    for mode in ['Vanilla','INFINITE']:
        for device, suffix, base in [('rp','.apk','assets/'),('win','-Windows.zip','resources/app/')]:
            with ZipFile(folder/f'Path-{mode}-1.8.2{suffix}') as package:
                read = lambda name: package.read(base+name)
                names = json.loads(read('rank-list.json'))
                files = [k[len(base):] for k in package.namelist() if k.startswith(base)]
                assert sorted(n for n in files if n.endswith('.js') and n not in ('main.js','preload.js')) == [n for n in names if n.endswith('.js')]
                assert 'index.html' in names and 'stress.js' not in files
                assert ('progression.js' in names) == (mode=='INFINITE')
                assert (mode.lower()+'-'+device+'-182').encode() in read('src/js/game/Init.js')
                builds[f'{mode.lower()}-{device}-182'] = [signature(names,read)]
    if manager:
        names = json.loads((manager/'rank-list.json').read_bytes())
        assert 'vanilla-win-182' in (manager/'src/js/game/Main.js').read_text('utf8')
        builds['vanilla-win-182'].append(signature(names,lambda n:(manager/n).read_bytes()))
    return builds


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--manager',type=Path)
    args=parser.parse_args()
    allow=approved(args.folder,args.manager)
    assert len({b for group in allow.values() for b in group})==sum(map(len,allow.values()))
    args.output.write_text(json.dumps(allow,indent=2)+'\n',encoding='ascii',newline='\n')
    print('Release signatures', {k:len(v) for k,v in allow.items()})
