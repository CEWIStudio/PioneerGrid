const fs=require('fs')
const m=require('../../map-source.json').options
const layers=m.slice(0,2).flatMap((tab,i)=>tab.options.filter(o=>!o.name.includes('Unknown')).map(o=>({
 name:o.name+(i&&o.name!=='Geysers'?' · put':''),icon:o.name,
 points:o.options.filter(l=>l.markers.length).flatMap(l=>l.markers.map(p=>({x:Math.round(p.x),y:Math.round(p.y),z:Math.round(p.z),q:l.layerId.endsWith('Impure')?0:l.layerId.endsWith('Normal')?1:2})))
})))
const other=m[5].options.map(x=>x.options[0])
const world={layers,border:other[1].polygon,roads:Object.values(other[3].markers).map(r=>r.points),spawn:other[0].markers}
console.log(layers.map(l=>[l.name,l.points.length]),world.spawn,JSON.stringify(world).includes('null'))
fs.writeFileSync('src/world.json',JSON.stringify(world))
