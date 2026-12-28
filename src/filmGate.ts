import * as T from 'three'
export const width=1672,height=941,focal=1160
export function atPixel(x:number,y:number,distance:number){
 return new T.Vector3((x-width/2)*distance/focal,(height/2-y)*distance/focal,-distance)
}
