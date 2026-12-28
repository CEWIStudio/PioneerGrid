const fs=require('node:fs')
const bytes=fs.readFileSync(process.argv[2])
const data=JSON.parse(bytes.toString(bytes[1]===254?'utf16le':'utf8').replace(/^\uFEFF/,''))
const all=data.flatMap(c=>c.Classes)
const names=new Map(all.map(x=>[x.ClassName,x.mDisplayName]))
const steps=all.filter(x=>['EST_Milestone','EST_Tutorial'].includes(x.mType))
 .sort((a,b)=>a.mTechTier-b.mTechTier||a.mMenuPriority-b.mMenuPriority)
 .map(x=>({
  id:x.mTechTier+'-'+(+x.mMenuPriority+(x.mType==='EST_Tutorial'?1:0)),
  tier:+x.mTechTier,name:x.mDisplayName,
  costs:[...x.mCost.matchAll(/\.(\w+_C)'",Amount=(\d+)/g)].map(([,item,count])=>({name:names.get(item),count:+count})),
  unlocks:[...new Set(x.mUnlocks.flatMap(u=>[...(u.mRecipes||'').matchAll(/\.(\w+_C)'/g)].map(a=>names.get(a[1]))).filter(Boolean))]
 }))
if(new Set(steps.map(s=>s.id)).size!==steps.length||steps.some(s=>!s.costs.length||s.costs.some(c=>!c.name)))throw Error('Check milestone data')
fs.writeFileSync('src/milestones.json',JSON.stringify(steps,null,2)+'\n')
