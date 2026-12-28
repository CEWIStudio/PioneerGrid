import {canClock} from './unlocks.ts'
import type {Progress} from './account'
import {amount,calculateChain,link,machine,powerBudget,recipe,watts,type Machine,type Link} from './model.ts'

// A group uses identical clocks. Round up to avoid starving a generator.
export function coalStation(deficit:number,mk=1,purity=1,existing?:Machine[],completed:Progress|number=-1){
 if(!Number.isFinite(deficit)||deficit<=0||![1,2,3].includes(mk)||![.5,1,2].includes(purity))return null
 const coal=machine('Coal',0,0),water=machine('Water',0,172)
 const generator=machine('Coal Generator',358,68)
 Object.assign(coal.data,{mk,purity})
 generator.data.fixed=true
 const load=(item:string)=>Math.abs(recipe(generator).inputs.find(p=>p.item===item)!.rate)
 const coalRate=load('Coal'),waterRate=load('Water')
 const gross=-watts(generator.data)
 function size(n:typeof coal,need:number){
  const capacity=amount({...n.data,count:1,clock:100},recipe(n).outputs[0].rate)
  n.data.count=Math.max(Math.ceil(need/capacity),existing?.find(m=>m.data.recipe===n.data.recipe)?.data.count??1)
  n.data.clock=typeof completed!=='number'&&!canClock(completed)?100:Math.max(1,Math.ceil(need*1000000/(capacity*n.data.count))/10000)
 }
 for(let count=Math.max(existing?.find(n=>n.data.recipe==='Coal Generator')?.data.count??1,Math.ceil(deficit/gross));count<=9999;count++){
  generator.data.count=count
  size(coal,coalRate*count)
  size(water,waterRate*count)
  if(gross*count-watts(coal.data)-watts(water.data)+1e-8<deficit)continue
  const nodes=[coal,water,generator]
  const edges=[link(coal.id,generator.id,'Coal'),link(water.id,generator.id,'Water')]
  const plan=calculateChain(nodes,edges,completed)
  const budget=powerBudget(plan)
  if(plan.gaps.size||budget.balance+1e-7<deficit)continue
  const lines=edges.map(e=>plan.traffic.get(e.id)!)
  return {nodes,edges,coal,water,generator,budget,lines,margin:budget.balance-deficit}
 }
 return null
}
// Compare a separate hypothetical station against the current one. Never mutate the graph.
export function expansionAdvice(nodes:Machine[],edges:Link[],shortfall:number,completed:Progress|number=-1){
 if(shortfall<=1e-6)return null
 const plan=calculateChain(nodes,edges,completed)
 const group=[...plan.machines.values()]
 const miner=group.find(n=>n.data.recipe==='Coal')
 const pump=group.find(n=>n.data.recipe==='Water')
 const gen=group.find(n=>n.data.recipe==='Coal Generator')
 if(!miner||!pump||!gen||nodes.length!==3||edges.length!==2||
    ![miner,pump].every(n=>edges.some(e=>e.source===n.id&&e.target===gen.id)))return null
 const before=powerBudget(plan).balance
 const next=coalStation(Math.max(.0001,before+shortfall),miner.data.mk,miner.data.purity,group,completed)
 if(!next)return null
 const changes=next.nodes.map((n,i)=>{
  const prior=[miner,pump,gen][i].data
  return {name:recipe(n).mineral?'Miner Mk.'+prior.mk:recipe(n).machine,
    added:n.data.count-prior.count,count:n.data.count,clock:n.data.clock,oldClock:prior.clock}
 })
 const gain=next.budget.balance-before
 return {changes,gain,reserve:gain-shortfall,lines:next.lines}
}
