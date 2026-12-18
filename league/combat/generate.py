"""Generate the combat-only runtime from two trusted 1.8.2 packages. No media or saves."""
from pathlib import Path
import json,re,shutil,zipfile,subprocess
base=Path(__file__).resolve().parent
repo=base.parents[1]
work=repo/'context/forecast_182/referee'
site=repo/'context/online-boards-182'
def generate(mode):
    dest=work/(mode+'-engine')
    dest.mkdir(exist_ok=True,parents=True)
    def write(name,body):
        f=dest/name
        f.parent.mkdir(parents=True,exist_ok=True)
        f.write_text(body,'utf8',newline='\n')
    with zipfile.ZipFile(repo/f'release_build/ranked/Path-{mode}-1.8.2.apk') as z:
        def src(name):
            return z.read('assets/src/js/game/'+name+'.js').decode('utf8').replace('\r\n','\n')
        for name in ['Game','controller/ItemController','core/Area','component/Tower','component/Pokemon','component/Projectile','component/Enemy','component/PlacementTile','component/Piece','data/fossilData','data/routeData','data/enemyData','data/waveData','data/pokemonData','data/projectileData']:
            s=re.sub(r"import \{vault\} from .*?;", "const vault={getItem:()=>'{\\\"config\\\":{\\\"audio\\\":{}}}'};",src(name))
            if name=='Game':
                # Keep the original enemy, projectile, aura, targeting and spawn update order.
                start=s.index('this.syncDoubleTeamClones();',s.index('animate(time)'))
                stop=s.index('this.main.area.placementTiles.forEach',start) if mode=='Vanilla' else s.index('// ── FIN SUBSTEPS',start)
                tick=s[start:stop].rstrip()
                tick=tick[:tick.rindex('}')]
                methods=s[s.index('moveUnitToTile(newTile, mute = false) {'):s.index('drawWindCurrents(time) {')]
                distance=s[s.index('isEnemyInRange(tower, enemy) {'):s.index('setEvents() {')]
                s=s[:s.index('constructor(main)')] + methods+distance + '\nstep(stepDelta){const step=0, isLastStep=false,safeDelta=stepDelta,snowCloakEnemies=this.main.area.enemies.filter(e=>e.hp>0&&!e.invulnerable&&e.passive?.id===\'snowCloak\');'+tick+'\nthis.main.area.updateLinkBeams(stepDelta);\n}}\n'
            if name=='core/Area':
                s=s[:s.index('\n\tendWave() {')] + '\n' + s[s.index('\n\tswitchAutoWave() {'):]
            s=s.replace("from '/crowd.js'","from '../crowd.js'" if '/' in name else "from './crowd.js'")
            s=s.replace("from '/progression.js'","from '../progression.js'")
            s=re.sub(r"import .+? from '\.\./(?:\.\./)?(?:file|utils)/[^']+';?",'',s)
            # Keep only gameplay metadata. Sprite paths are not needed for collision geometry.
            s=re.sub(r"""(['"])\./src/assets/[^'"\n]*\1""","''",s)
            s=re.sub(r"""(?m)^\s*(?:name|color|projectileSound):\s*(?:\[.*?\]|'[^']*'),?[ \t]*$""",'',s)
            s=re.sub(r'\bMath\.random\(\)','drawRandom()',s)
            s=s.replace('crypto.randomUUID()', 'uid()').replace('Date.now()', 'clockMs()').replace('performance.now()', 'clockMs()')
            # No browser dependencies are evaluated outside the sandbox adapters.
            path='../' if '/' in name else './'
            s="import {Path2D,Sprite,Element,Image,document,window,playSound,playMusic,text,saveData,drawRandom,uid,clockMs,setTimeout,clearTimeout,setInterval,clearInterval,requestAnimationFrame} from '"+path+"host.js';\n"+s
            write(name+'.js',s)
        for name in ['abilityData','passiveData','songData']:
            entries=dict(re.findall(r"(?m)^\t(\w+): \{\s*id:\s*'(\w+)'",src('data/'+name)))
            write('data/'+name+'.js','export const '+name+'=new Proxy({},{get:(_,id)=>({id:('+json.dumps(entries)+')[id]||id})});')
        subprocess.run(['node',str(base/'pack_items.mjs'),str(dest)],input=src('data/itemData').encode('utf-8'),check=True)
        subprocess.run(['node',str(base/'pack_rewards.mjs'),str(dest)],input=json.dumps([z.read('assets/src/js/file/redeemProtocol.js').decode('utf8'),src('scenes/DexScene')]).encode(),check=True)
        if mode=='INFINITE':
            for f in ['crowd.js','progression.js']:
                write(f,z.read('assets/'+f).decode().replace('Math.random()', 'drawRandom()'))
    for f in ['host.js','simulation.js','collection.js']:
        write(f,(base/f).read_text('utf8'))
    write('package.json','{"type":"module"}')
    subprocess.run(['node',str(base/'pack_waves.mjs'),str(dest)],check=True)
    out=work/(mode+'.mjs')
    subprocess.run(['node',str(base/'bundle.cjs'),str(site),str(dest),str(out)],check=True)
    print(mode,out.stat().st_size)
if __name__=='__main__':
    for mode in ['Vanilla','INFINITE']:generate(mode)
