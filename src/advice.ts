import {estimate,type Product} from './hubEstimate.ts'
import type {Bag,HubStep} from './HubMilestones.vue'
import {byName} from './model.ts'

export const extras=[
 ['assistant','Pioneer Assistant',6],['next','Volgende milestone',6],
 ['forecast','Voorraadprognose',4],['reserve','Energiereserve',4],['diagnose','Productieproblemen',4],
 ['efficiency','Fabrieksefficiëntie',4],['logistics','Logistiek',4],['team','Multiplayer',4],
 ['growth','Groei',4],['resources','Grondstoffenadvies',4],['warnings','Waarschuwingen',4]
] as const
export type Extra=typeof extras[number][0]
export type Issue={type:string,reason:string,detail:string,count:number}
export function pool(bags?:Bag[]|null){
 const inventory=new Map<string,number>()
 for(const b of bags??[])for(const [k,n] of Object.entries(b.items))inventory.set(k,(inventory.get(k)??0)+n)
 return bags?Object.fromEntries(inventory):undefined
}
export function rank(steps:HubStep[],bags:Bag[]|null|undefined,products:Product[],missing:string[]){
 const team=pool(bags)
 return steps.filter(s=>!s.locked&&!s.done&&s.costs.length).map(step=>{
  const rows=estimate(step.costs,products,missing,team)
  const seconds=Math.max(...rows.map(r=>r.seconds??Infinity))
  const gap=rows.reduce((n,r)=>n+(r.need??Infinity),0)
  return {step,rows,seconds,gap}
 }).sort((a,b)=>a.seconds-b.seconds||a.gap-b.gap||a.step.tier-b.step.tier)
}
// Use the standard single-output recipe. Subtract intermediate stock once across all branches.
export function rawNeeds(rows:{name:string,need:number|null}[],products:Product[],bags:Bag[]){
 const stock=new Map<string,number>()
 for(const p of products)stock.set(p.name,(stock.get(p.name)??0)+p.stock)
 for(const b of bags)for(const [k,n] of Object.entries(b.items))stock.set(k,(stock.get(k)??0)+n)
 const result=new Map<string,number>()
 for(const r of rows)stock.delete(r.name)
 function add(name:string,n:number,path:string[]){
  if(!n)return
  const used=Math.min(n,stock.get(name)??0)
  stock.set(name,(stock.get(name)??0)-used)
  n-=used
  if(n<=0)return
  const recipe=byName.get(name==='Screws'?'Screw':name)
  if(!recipe||recipe.alt||recipe.outputs.length!==1||!recipe.inputs.length||path.includes(name)||path.length>10){
   result.set(name,(result.get(name)??0)+n)
   return
  }
  for(const input of recipe.inputs)add(input.item,-n*input.rate/recipe.outputs[0].rate,[...path,name])
 }
 for(const r of rows)add(r.name,r.need??0,[])
 return [...result].map(([name,n])=>({name,n:Math.ceil(n-1e-8)}))
}
export type Snapshot={at:number,session:string,products:Product[]}
export function forecast(first:Snapshot,last:Snapshot){
 const minutes=(last.at-first.at)/60000
 if(minutes<.49||last.session!==first.session)return []
 const before=new Map(first.products.map(p=>[p.name,p.stock]))
 return last.products.filter(p=>p.stock>0).map(p=>{
  const delta=(p.stock-(before.get(p.name)??0))/minutes
  return {...p,delta,empty:delta<0?p.stock/-delta:Infinity}
 }).sort((a,b)=>a.empty-b.empty||b.delta-a.delta)
}
export function margin(g:{capacity:number,peak:number,used:number,trip:boolean}){
 return g.capacity-Math.max(g.peak,g.used)
}
