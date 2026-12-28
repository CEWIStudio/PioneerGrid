import * as T from 'three'
import {width,height} from './filmGate'

// Occlusion at the vegetation, the concrete footings and the far bank.
// Mask coordinates are on the sensor, unaffected by water displacement.
function shoreline(){
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 const g=canvas.getContext('2d')!
 g.fillStyle='black';g.fillRect(0,0,width,height)
 g.filter='blur(3px)';g.fillStyle='white'
 const path=new Path2D('M470 681 L525 666 L525 675 L629 675 L631 644 L655 638 L741 623 L762 623 L762 645 L852 643 L854 615 L933 606 L937 602 L1057 597 L1096 602 L1181 609 L1265 624 L1390 635 L1519 652 L1630 669 L1672 711 L1672 784 L1454 731 L1368 765 L1343 794 L1299 786 L1267 815 L1216 831 L1199 791 L1171 810 L1163 842 L1122 815 L1095 853 L1073 877 L1038 870 L1002 882 L975 859 L881 864 L873 825 L809 807 L772 779 L748 781 L719 734 L686 748 L678 701 L626 750 L604 747 L532 710 Z')
 g.fill(path)
 const t=new T.CanvasTexture(canvas)
 t.generateMipmaps=false;t.minFilter=T.LinearFilter
 return t
}

export function river(scene:T.Scene,photo:T.Texture,textures:Set<T.Texture>){
 const mask=shoreline()
 textures.add(mask)
 const uniforms={t:{value:0},shore:{value:mask},radiance:{value:photo}}
 // +Z is downstream. Gravity waves travel on top of the mean current.
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms,
  vertexShader:`
   varying vec3 world;
   uniform float t;
   void main(){
    vec3 p=position;
    vec2 st=p.xz-vec2(-.085,.46)*t;
    p.y+=.009*sin(dot(st,vec2(1.3,6.1))-t*1.6)+.005*sin(dot(st,vec2(-4.4,8.2))-t*2.7)
          +.002*sin(dot(st,vec2(9.,11.))+t*1.5);
    world=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec3 world;
   uniform float t;
   uniform sampler2D shore,radiance;
   float random2(vec2 p){
    vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
    h+=dot(h,h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
   }
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(random2(i),random2(i+vec2(1,0)),f.x),
               mix(random2(i+vec2(0,1)),random2(i+1.),f.x),f.y);
   }
   float heightAt(vec2 p){
    // Slower long ripples carry fine capillary waves downstream.
    vec2 q=vec2(dot(p,vec2(.96,.28)),dot(p,vec2(-.28,.96)));
    return .58*noise(p*vec2(2.1,7.3))+
           .29*noise(q*vec2(5.,16.)+vec2(.22,-.46)*t)+
           .13*noise(p*vec2(11.,36.)-vec2(.17,.95)*t);
   }
   vec2 wake(vec2 center,float radius){
    vec2 d=world.xz-center;
    float downstream=smoothstep(-.2,.92,d.y);
    float phase=d.y*6.8-t*2.85;
    d.x+=.10*sin(phase)*downstream;
    float dist=length(d*vec2(1.,.51));
    float trail=exp(-abs(abs(d.x)-radius-.14*d.y)*4.)*downstream*exp(-abs(d.y)*.48);
    float crest=sin(21.*dist-3.1*t)*exp(-1.35*dist);
    return vec2(crest*d.x,crest*d.y*.6)*.09+trail*.047*vec2(cos(phase),sin(phase));
   }
   void main(){
    vec2 uv=vec2(.5)+vec2(1160./1672.,1160./941.)*world.xy/(-world.z);
    float edge=texture2D(shore,uv).r;
    if(edge<.004)discard;
    vec2 p=world.xz-vec2(-.048,.34)*t;
    p.x+=.11*sin(world.z*1.6-.61*t)+.18*noise(p*.7);
    float h=heightAt(p);
    vec2 gradient=vec2(heightAt(p+vec2(.018,0.)),heightAt(p+vec2(0.,.012)))-h;
    vec2 ripples=wake(vec2(-3.82,-17.1),.68)+wake(vec2(-.44,-20.3),.67)+wake(vec2(3.2,-26.),.48);
    // Analytic slope of the three gravity waves (no triangle seams).
    vec2 st=world.xz-vec2(-.085,.46)*t;
    vec2 slope=.009*vec2(1.3,6.1)*cos(dot(st,vec2(1.3,6.1))-t*1.6)
              +.005*vec2(-4.4,8.2)*cos(dot(st,vec2(-4.4,8.2))-t*2.7)
              +.002*vec2(9.,11.)*cos(dot(st,vec2(9.,11.))+t*1.5);
    slope+=gradient*vec2(.72,.63)+ripples;
    vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
    vec3 V=normalize(-world);
    vec3 R=reflect(-V,n);
    float f=.02+.98*pow(1.-clamp(dot(n,V),0.,1.),5.);
    vec3 bed=textureLod(radiance,uv,2.).rgb;
    vec3 detail=textureLod(radiance,uv,.35).rgb;
    float sky=smoothstep(.02,.23,bed.b);
    // Intersect the reflected view ray with the distant bank, projected
    // through the fixed camera. Only the water contributes dynamic light.
    vec3 hit=world+R*((-31.-world.z)/min(-.01,R.z));
    vec2 bankUV=vec2(.5)+vec2(1160./1672.,1160./941.)*hit.xy/31.;
    vec3 bank=textureLod(radiance,clamp(bankUV,vec2(.01,.38),vec2(.99)),1.9).rgb;
    float fine=noise(p*vec2(13.,47.)+vec2(-.29,.43)*t);
    float facet=R.y+.09*(fine-.5);
    float lamp=0.;
    for(int i=0;i<5;i++){
     float x=i==0?.45:(i==1?.487:(i==2?.553:(i==3?.612:.675)));
     float w=uv.x-x+.066*(R.x+.9*V.x)+.024*(fine-.5);
     lamp+=exp(-abs(w)*128.)*exp(-abs(facet-.238)*21.);
    }
    vec3 base=mix(bed,detail,.37);
    vec3 col=base*(.87+(h-.5)*.51)+vec3(.001,.013,.012)*h;
    col=mix(col,bank,clamp(.24*f,0.,.19));
    col+=vec3(.78,.93,1.)*sky*pow(max(0.,1.-abs(facet-.446)*3.2),16.)*.62;
    col+=vec3(1.,.52,.17)*lamp*1.58;
    col+=vec3(.13,.21,.23)*smoothstep(.77,.96,fine)*smoothstep(.48,.78,h);
    gl_FragColor=vec4(col,edge*.94);
    #include <colorspace_fragment>
   }`
 })
 // The river spans the visible water from the distant bank to the reeds.
 const geo=new T.PlaneGeometry(34,27,210,210)
 geo.rotateX(-Math.PI/2)
 geo.translate(0,-3,-19.5)
 const mesh=new T.Mesh(geo,material)
 scene.add(mesh)
 return (time:number)=>{uniforms.t.value=time}
}
