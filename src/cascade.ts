import * as T from 'three'
import {atPixel} from './filmGate'

// Narrow curtains of different widths leave the ledge side by side.
// The vertical position follows gravity, so a uniform time coordinate on
// each strip stretches the water naturally as it accelerates.
export function cascade(scene:T.Scene){
 const clock={value:0}
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{clock},
  vertexShader:`
   varying vec2 flow;
   uniform float clock;
   void main(){
    flow=uv;
    vec3 p=position;
    p.x+=.018*uv.y*sin(uv.y*13.-clock*4.+position.x*3.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec2 flow;
   uniform float clock;
   float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
   }
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   void main(){
    float u=flow.x,v=flow.y;
    float phase=v-clock*.78;
    float drift=.12*noise(vec2(u*3.,phase*5.));
    float spray=noise(vec2(9.*u,phase*18.));
    float stream=noise(vec2((u+drift)*4.,phase*3.));
    float edge=smoothstep(.0,.28,min(u,1.-u));
    float alpha=edge*smoothstep(.0,.07,v)*(1.-smoothstep(.68,1.,v));
    vec3 c=mix(vec3(.18,.33,.51),vec3(.93,.99,1.),stream*.7+spray*.3);
    gl_FragColor=vec4(c,alpha*(.2+.49*stream));
    #include <colorspace_fragment>
   }`
 })
 for(const [x,w,y,drop,velocity] of [[1002,4,338,75,.39],[1009,8,337,89,.54],[1016,10,336,94,.46],[1023,6,335,84,.58],[1030,6,334,78,.4]]){
  const g=new T.PlaneGeometry(1,1,6,44)
  const pos=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<pos.count;i++){
   const u=uv.getX(i)-.5,t=uv.getY(i)
   const p=atPixel(x+u*w*(1+.62*t*t)-3*t*t,y+drop*(.095*t+.905*t*t),56)
   pos.setXYZ(i,p.x,p.y,p.z+t*velocity)
  }
  scene.add(new T.Mesh(g,material))
 }
 const mist=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{clock},
  vertexShader:`
   uniform float clock;
   attribute float seed;
   varying float opacity;
   varying vec2 st;
   void main(){
    float t=fract(seed+clock*.215);
    vec3 p=position;
    p.x+=(.55*sin(seed*324.)-.38)*t;
    p.y+=t*(.33+.63*fract(seed*37.));
    p.xy+=(uv-.5)*vec2(1.6,.94)*(.48+t);
    st=uv*2.-1.;
    opacity=.066*sin(3.14159*t);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying float opacity;
   varying vec2 st;
   void main(){
    gl_FragColor=vec4(.64,.79,.96,opacity*(1.-smoothstep(.0,1.,dot(st,st))));
    #include <colorspace_fragment>
   }`
 })
 const geometry=new T.InstancedBufferGeometry()
 const quad=new T.PlaneGeometry()
 geometry.setIndex(quad.index)
 geometry.setAttribute('position',quad.getAttribute('position'))
 geometry.setAttribute('uv',quad.getAttribute('uv'))
 geometry.instanceCount=26
 geometry.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:26},(_,i)=>i/26),1))
 const cloud=new T.Mesh(geometry,mist)
 cloud.position.copy(atPixel(1014,425,54))
 scene.add(cloud)
 return (time:number)=>{clock.value=time}
}
