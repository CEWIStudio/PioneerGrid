const label=v=>typeof v==='string'?v.slice(0,140):''
const rows=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[]
export const machineState=m=>m.IsPaused?'Paused':m.IsProducing?'Active':m.IsProducing===false?'Idle':'Unknown status'
export const trippedCircuits=grids=>new Set(rows(grids).filter(g=>g.FuseTriggered&&Number.isFinite(g.CircuitGroupID)).map(g=>g.CircuitGroupID))
export function diagnose(m,mode,tripped=new Set()){
 const power=m.PowerInfo
 const outputs=rows(m.production??m.Production)
 const stopped=m.IsPaused||m.IsProducing===false
 if(m.IsPaused)return ['Paused','']
 if(!stopped)return [m.IsProducing?'Active':'Unknown status','']
 if(power?.CircuitID===-1||power?.CircuitGroupID===-1)return ['Disconnected from power','']
 if(tripped.has(power?.CircuitGroupID))return ['Fuse tripped','#'+power.CircuitGroupID]
 if(power?.HasPower===false)return ['No power','']
 const full=rows(m.OutputInventory).concat(mode==='extractor'?outputs:[]).find(i=>Number.isFinite(i.MaxAmount)&&i.MaxAmount>0&&i.Amount>=i.MaxAmount)
 if(full)return ['Output buffer full',[label(full.Name),full.Amount+'/'+full.MaxAmount].join(' ')]
 const inputs=rows(m.ingredients??m.Ingredients)
 const missing=Array.isArray(m.InputInventory)?inputs.filter(i=>i.Name&&!m.InputInventory.some(s=>s?.Name===i.Name&&s.Amount>0)).map(i=>label(i.Name)):[]
 if(missing.length)return ['Check input',missing.join(', ')]
 if(mode==='factory'&&(m.Recipe===''||m.Recipe==='None'))return ['No recipe selected','']
 return ['Unknown cause',mode==='extractor'?'Check power and output':'Check input, power and output']
}
