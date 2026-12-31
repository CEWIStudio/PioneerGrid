import {byName} from './model.ts'

const session='Dune Desert · Demo'
// Parallel production lines at 100% clock. Counts and operating cycles are
// illustrative; the actual machine power and material flows come from recipes.
const lines:[string,number,number][]=[
 ['Iron Ore',24,0],['Iron Ingot',36,0],['Iron Plate',14,1],['Iron Rod',40,1],
 ['Screw',22,2],['Reinforced Iron Plate',8,2],['Rotor',4,2],['Modular Frame',6,3],
 ['Smart Plating',8,3],['Copper Ore',4,4],['Copper Ingot',8,4],['Wire',16,4],
 ['Cable',8,4],['Coal',12,5],['Steel Ingot',8,5],['Steel Beam',4,5],
 ['Steel Pipe',4,5],['Limestone',3,6],['Concrete',4,6],['Encased Industrial Beam',3,6],
 ['Water',9,7]
]
const setup=lines.map(([name,count,group])=>({r:byName.get(name)!,count,group}))
const stocks=[3320,1250,2240,4160,8820,670,350,186,118,1820,2100,7820,1830,4120,2740,845,1220,2540,1650,265,0]
type Product={name:string,made:number,max:number,used:number,stock:number}
type Machine={name:string,count:number,active:number,paused:number,power:number}
const demoStart=Date.now()
export function demoData(at:number){
 const t=at/1000
 const flows=new Map<string,import('./bottlenecks').Flow>()
 const products=new Map<string,Product>(),types=new Map<string,Machine>()
 let draw=0
 for(const [i,{r,count,group}] of setup.entries()){
  const phase=group*.73
  const pause=count>=20?1:0
  const available=count-pause
  const load=group===7?1:Math.max(.45,Math.min(1,.86+.09*Math.sin(t/53+phase)+.055*Math.cos(t/14+phase)+.07*Math.sin(t/758+phase)-.26*Math.max(0,Math.sin(t/83+phase))**10))
  const active=Math.round(available*load)
  const power=r.mw*active
  draw+=power
  const m=types.get(r.machine)??{name:r.machine,count:0,active:0,paused:0,power:0}
  m.count+=count;m.active+=active;m.paused+=pause;m.power+=power
  types.set(r.machine,m)
  for(const {item,rate} of [...r.outputs,...r.inputs]){
   const p=products.get(item)??{name:item,made:0,max:0,used:0,stock:0}
   const flow=flows.get(item)??{name:item,made:0,used:0,supply:0,demand:0,sources:[],consumers:[]}
   flows.set(item,flow)
   if(rate>0){
    flow.supply!+=available*rate
    flow.made!+=active*rate
    p.max+=count*rate
    p.made+=active*rate
    p.stock=Math.round(stocks[i]*(1+.12*Math.sin(t/310+phase)))
   }else{
    flow.demand!-=available*rate
    flow.used!-=active*rate
    p.used-=rate*active
   }
   products.set(item,p)
  }
 }
 // 24 coal generators in two networks plus one variable geothermal source each.
 const grids=[16,8].map((coal,i)=>{
  const made=coal*75+200+100*Math.sin(t/9+i*1.35)
  const used=draw*(i?.32:.68)+(i?40:95)+25*Math.sin(t/13+i)
  return {id:i+1,made,used,capacity:coal*75+300,peak:i?780:1490,trip:false,battery:i?92:100}
 })
 return {at,session,flows:[...flows.values()],playSeconds:Math.max(0,86*3600+25*60+Math.floor((at-demoStart)/1000)),grids,products:[...products.values()],types:[...types.values()],missing:[],
  generators:26,trains:6,vehicles:9,drones:4,derailed:0,storage:58,coupons:47,
  elevator:[{name:'Modular Engine',total:500,left:146},{name:'Adaptive Control Unit',total:100,left:32},{name:'Versatile Framework',total:2500,left:620}]}
}

export function demoHistory(at:number,minutes:number,metric=''){
 const interval=Math.max(10000,minutes*100)
 const points=[]
 for(let time=at-minutes*60000;time<=at;time+=interval){
  const d=demoData(time)
  if(metric){
   const p=d.products.find(p=>p.name===metric)
   if(p)points.push({time,made:p.made,used:p.used,capacity:p.max})
  }else{
   const [a,b]=d.grids
   points.push({time,made:a.made+b.made,used:a.used+b.used,capacity:a.capacity+b.capacity})
  }
 }
 return {interval,points,sessions:[{session,last:at}],metrics:demoData(at).products.map(p=>p.name).sort()}
}
