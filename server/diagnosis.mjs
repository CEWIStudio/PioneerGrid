const label=v=>typeof v==='string'?v.slice(0,140):''
const rows=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[]
export const machineState=m=>m.IsPaused?'Gepauzeerd':m.IsProducing?'Actief':m.IsProducing===false?'Inactief':'Status onbekend'
export const trippedCircuits=grids=>new Set(rows(grids).filter(g=>g.FuseTriggered&&Number.isFinite(g.CircuitGroupID)).map(g=>g.CircuitGroupID))
export function diagnose(m,mode,tripped=new Set()){
 const power=m.PowerInfo
 const outputs=rows(m.production??m.Production)
 const stopped=m.IsPaused||m.IsProducing===false
 if(m.IsPaused)return ['Gepauzeerd','']
 if(!stopped)return [m.IsProducing?'Actief':'Status onbekend','']
 if(power?.CircuitID===-1||power?.CircuitGroupID===-1)return ['Geen stroomaansluiting','']
 if(tripped.has(power?.CircuitGroupID))return ['Zekering uitgevallen','#'+power.CircuitGroupID]
 if(power?.HasPower===false)return ['Geen stroom','']
 const full=rows(m.OutputInventory).concat(mode==='extractor'?outputs:[]).find(i=>Number.isFinite(i.MaxAmount)&&i.MaxAmount>0&&i.Amount>=i.MaxAmount)
 if(full)return ['Uitvoerbuffer vol',[label(full.Name),full.Amount+'/'+full.MaxAmount].join(' ')]
 const inputs=rows(m.ingredients??m.Ingredients)
 const missing=Array.isArray(m.InputInventory)?inputs.filter(i=>i.Name&&!m.InputInventory.some(s=>s?.Name===i.Name&&s.Amount>0)).map(i=>label(i.Name)):[]
 if(missing.length)return ['Controleer invoer',missing.join(', ')]
 if(mode==='factory'&&(m.Recipe===''||m.Recipe==='None'))return ['Geen recept geselecteerd','']
 return ['Oorzaak onbekend',mode==='extractor'?'Controleer stroom en uitvoer':'Controleer invoer, stroom en uitvoer']
}
