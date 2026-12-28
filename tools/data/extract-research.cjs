// Run with the installed CommunityResources/Docs/en-US.json.
const fs=require('node:fs')
const bytes=fs.readFileSync(process.argv[2])
const all=JSON.parse(bytes.toString(bytes[1]===254?'utf16le':'utf8').replace(/^\uFEFF/,'')).flatMap(c=>c.Classes)
const names=new Map(all.map(x=>[x.ClassName,x.mDisplayName]))
const game=require('../../src/game.json')
const steps=require('../../src/milestones.json')
const hub={},alternates={},research=[]
const norm=s=>s.replace(/^Alternate: /,'').toLowerCase().replace(/s$/,'')
const groups={AlienOrganisms:'Alien Organisms',AlienTech:'Alien Technology',PowerSlugs:'Power Slugs',XMas:'FICSMAS'}
for(const x of all.filter(x=>x.mType)){
 const id=x.ClassName,name=x.mDisplayName
 if(['EST_Milestone','EST_Tutorial'].includes(x.mType)){
  const step=steps.find(s=>s.name===name)
  if(!step)throw Error(name)
  hub[id]=step.id
 }
 if(name.startsWith('Alternate: ')){
  const r=game.Recipes.find(r=>r.Alternate&&norm(r.Name)===norm(name))
  if(r)alternates[id]=r.Name
 }
 if(!name||name.startsWith('Discontinued'))continue
 const branch=x.FullName.match(/Research\/(\w+)_RS\//)?.[1]
 const event=/event|xmas|ficsmas|christmas/i.test(x.FullName)
 if(x.mType!=='EST_MAM'&&!event)continue
 const group=event?'FICSMAS':groups[branch]||branch
 if(!group)throw Error(id)
 const costs=[...x.mCost.matchAll(/\.([\w-]+_C)'",Amount=(\d+)/g)].map(([,item,count])=>({name:names.get(item)||item,count:+count}))
 const unlocks=[...new Set(x.mUnlocks.flatMap(u=>[...(u.mRecipes||'').matchAll(/\.([\w-]+_C)'/g)].map(a=>names.get(a[1]))).filter(n=>n&&n!=='N/A').map(n=>n.replace(/^Alternate: /,'')))]
 research.push({id,group,name,costs,unlocks})
}
research.sort((a,b)=>a.group.localeCompare(b.group)||a.id.localeCompare(b.id,'en',{numeric:true}))
fs.writeFileSync('src/research.json',JSON.stringify({hub,alternates,research},null,1)+'\n')
