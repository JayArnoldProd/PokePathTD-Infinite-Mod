// Read only the approved 1.8.2 module, emitting gameplay fields without media or strings for the UI.
import fs from 'node:fs';
const {itemData,removedItemIds,itemCollectionTotal,normalPool,luxuryPool,adminPool}=await import('data:text/javascript;base64,'+fs.readFileSync(0).toString('base64'));
const items=Object.values(itemData).filter(i=>!removedItemIds.has(i.id)).map(i=>
  Object.fromEntries(['id','price','tier','isEquipable','isRetirable','condition','restriction','megaStone','megaPos','amount']
    .filter(k=>i[k]!==undefined).map(k=>[k,i[k]])));
if(items.filter(i=>i.isEquipable).length!==itemCollectionTotal||items.length!==207||new Set(items.map(i=>i.id)).size!==items.length)throw Error('Review item catalog');
fs.writeFileSync(process.argv[2]+'/data/items.js','export const items='+JSON.stringify(items)+';export const shops='+JSON.stringify([normalPool,luxuryPool,adminPool])+';\n');
