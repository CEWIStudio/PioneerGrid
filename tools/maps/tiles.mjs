export const layers = [
  {name:'realisticLayer',min:2,max:7,size:512},
  {name:'gameLayer',min:3,max:6,size:256}
]

export function* tiles({name,min,max}){
  for(let z=min;z<=max;z++){
    const n=name==='realisticLayer'?2**z:5*2**(z-3)
    const pad=name==='realisticLayer'?Math.floor(n/8):0
    for(let x=pad;x<n-pad;x++)for(let y=pad;y<n-pad;y++){
      yield name+'/'+z+'/'+x+'/'+y+(z===7?'.avif':'.webp')
    }
  }
}
