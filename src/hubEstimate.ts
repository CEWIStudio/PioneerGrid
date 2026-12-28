export type Product={name:string,stock:number,made:number,used:number}
export type Cost={name:string,total:number|null,left:number|null}
export function estimate(costs:Cost[],products:Product[],missing:string[],items?:Record<string,number>){
 const ratesKnown=!missing.includes('Winning')&&!missing.includes('Productie')
 return costs.map(c=>{
  const matches=products.filter(p=>p.name===c.name)
  const stock=missing.includes('Opslag')?null:matches.reduce((n,p)=>n+p.stock,0)
  const bag=items?(Object.hasOwn(items,c.name)?items[c.name]:0):null
  const rate=ratesKnown?matches.reduce((n,p)=>n+p.made-p.used,0):null
  const gap=c.left===null?null:Math.max(0,c.left-(stock??0)-(bag??0))
  const need=gap===0||stock!==null&&bag!==null?gap:null
  const seconds=need===0?0:need===null||rate===null?null:rate<=0?Infinity:Math.ceil(60*need/rate)
  return {...c,stock,bag,rate,need,seconds}
 })
}
export function duration(seconds:number|null){
 if(seconds===null)return 'Onbekend'
 if(seconds===Infinity)return 'Geen groei'
 if(!seconds)return 'Voldoende'
 if(seconds<60)return seconds+' s'
 const m=Math.ceil(seconds/60)
 return m<60?m+' min':Math.floor(m/60)+' u'+(m%60?' '+m%60+' min':'')
}
