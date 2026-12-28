import {byName,transport} from './model'

const scenes=[
 {id:'lagoon',product:'Water',label:'WATERWINNING',lights:[[237,99],[345,509],[645,376],[669,484],[958,475],[157,306]]},
 {id:'miner',product:'Iron Ore',label:'IJZERERTS · NORMALE ZUIVERHEID',lights:[[297,223],[533,435],[243,272]]},
 {id:'smelter',product:'Iron Ingot',label:'IJZER SMELTEN',lights:[[451,452],[696,474]]},
 {id:'oil',product:'Crude Oil',label:'OLIEWINNING · NORMALE ZUIVERHEID',lights:[[137,514],[556,525],[411,306]]}
].map((scene,index)=>{
 const recipe=byName.get(scene.product)!
 const rate=recipe.outputs.find(output=>output.item===scene.product)!.rate
 return {...scene,number:String(index+1).padStart(2,'0'),recipe,rate,unit:transport(scene.product).unit}
})
export type Backdrop=typeof scenes[number]
const key='pioneergrid.lastScene'
let last=''
export function nextScene(record:boolean){
 try{last=localStorage.getItem(key)??last}catch{}
 const scene=scenes[(scenes.findIndex(s=>s.id===last)+1)%scenes.length]!
 if(record){
  last=scene.id
  try{localStorage.setItem(key,last)}catch{}
 }
 return scene
}
