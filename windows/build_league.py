"""Create two local portable Windows clients with the exact same simulation as the APKs."""
from pathlib import Path
import argparse
import os
import re
import posixpath
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

def main_file(stock, mode):
    code = (stock/'main.js').read_text('utf8')
    code = code.replace("const { autoUpdater } = require('electron-updater');", "")
    code = code[:code.index("ipcMain.on('check-for-update'")] + code[code.index("ipcMain.handle('toggle-fullscreen'"):]
    code = code.replace("let win;", f"""app.setPath('userData', path.join(app.getPath('appData'), 'path_league_{mode}'));
let win;""")
    code = code.replace("win.loadFile('index.html');", """win.webContents.session.webRequest.onBeforeRequest((details, callback) => {
        const url = new URL(details.url);
        const local = ['file:', 'blob:', 'data:', 'devtools:', 'chrome:'].includes(url.protocol);
        const league = url.origin === 'https://path-td-league.jayarnold.chatgpt.site' && url.pathname === '/api/league';
        callback({cancel:!local && !league});
    });
    win.webContents.on('will-navigate', e => e.preventDefault());
    win.loadFile('index.html');""")
    return code.replace('shell.openExternal(url);','')

def portable(clean, stock, folder, mode):
    tag = f'Path-{mode}-1.8.2'
    target = folder/(tag+'-Windows.zip')
    with ZipFile(folder/(tag+'.apk')) as src, ZipFile(target.with_suffix('.part'),'w',ZIP_DEFLATED,compresslevel=1) as out:
        for file in [*clean.glob('*.dll'), *clean.glob('*.pak'), *clean.glob('*.bin'),
                     *clean.glob('*.dat'), *clean.glob('LICENSE*'), *clean.glob('vk_swiftshader_icd.json'),
                     *clean.glob('locales/*.pak')]:
            out.write(file, file.relative_to(clean).as_posix())
        out.write(next(clean.glob('Pok*TD.exe')),f'Path {mode}.exe')
        root = 'resources/app/'
        for name in ['preload.js','package.json','index.html','src/assets/icon.ico']:
            out.write(stock/name,root+name)
        out.writestr(root+'main.js',main_file(stock,mode))
        for entry in src.namelist():
            if not entry.startswith('assets/') or entry=='assets/index.html':
                continue
            name=entry[7:]
            if '..' in name or name.startswith('/'):
                raise ValueError(name)
            item=src.read(entry)
            if name.endswith('.js'):
                text=item.decode('utf8')
                if name.endswith('/Init.js'):
                    assert '-rp-182' in text
                    text=text.replace('-rp-182','-win-182')
                if name=='camp-ui.js':
                    assert "mountRecords(m,'pocket',camp)" in text
                    text=text.replace("mountRecords(m,'pocket',camp)", "mountRecords(m,'infinite',camp)")
                if name.endswith('/MenuScene.js'):
                    old=(stock/name).read_text('utf8')
                    a=old.index('const blob = new Blob([this.code]')
                    b=old.index('URL.revokeObjectURL(url);',a)+len('URL.revokeObjectURL(url);')
                    assert 'Pocket.exportSave(this.code);' in text
                    text=text.replace('Pocket.exportSave(this.code);',old[a:b])
                # Imported modules are relative to a local file on desktop.
                def relative(match):
                    path=posixpath.relpath(match[1],posixpath.dirname(name) or '.')
                    return "from '"+(path if path.startswith('.') else './'+path)+"'"
                text=re.sub(r"from '/([\w.-]+\.js)'",relative,text)
                item=text.encode('utf8')
            out.writestr(root+name,item,compress_type=ZIP_STORED if name.endswith(('.png','.mp3')) else ZIP_DEFLATED)
    os.replace(target.with_suffix('.part'),target)
    print(target, target.stat().st_size,flush=True)

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('clean',type=Path)
    args.add_argument('stock',type=Path)
    args.add_argument('output',type=Path)
    options=args.parse_args()
    for m in ['Vanilla','INFINITE']:
        portable(options.clean,options.stock,options.output,m)
