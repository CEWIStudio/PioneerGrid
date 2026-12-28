import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// Linear HDR until the final pass. Use the same scene depth for contact shadows
// and edge-aware grading, without a second normal/depth render of the pumps.
export function optics(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
 const buffer=new T.WebGLRenderTarget(1,1,{
  type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,samples:4,depthTexture:new T.DepthTexture(1,1)
 })
 const pass=new T.ShaderMaterial({
  uniforms:{image:{value:buffer.texture},depth:{value:buffer.depthTexture},
   pixel:{value:new T.Vector2()},near:{value:camera.near},far:{value:camera.far}},
  vertexShader:`
   varying vec2 tex;
   void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,
  fragmentShader:`
   uniform sampler2D image,depth;
   uniform float near,far;
   uniform vec2 pixel;
   varying vec2 tex;
   float z(vec2 p){return near*far/(far-texture2D(depth,p).x*(far-near));}
   void main(){
    vec3 rgb=texture2D(image,tex).rgb;
    float d=z(tex),ao=0.;
    vec2 dir=vec2(.73,.68);
    vec3 glow=vec3(0.);
    for(int i=1;i<=16;i++){
     dir=mat2(-.737,.675,-.675,-.737)*dir;
     vec2 offset=dir*pixel*float(i)*clamp(23./d,.6,2.);
     float a=d-z(tex+offset);
     float b=d-z(tex-offset);
     float range=float(i)*.07;
     ao+=smoothstep(.012,.08,a)*smoothstep(.015,.085,a+b)*(1.-smoothstep(range,range*3.,a));
     vec3 light=textureLod(image,tex+offset*.65,2.4).rgb;
     glow+=clamp(light-vec3(1.35),0.,4.);
    }
    rgb*=1.-min(.54,ao*.055);
    rgb+=glow*.019;
    rgb*=1.08-.48*dot(tex-.5,tex-.5);
    gl_FragColor=vec4(rgb,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }
  `
 })
 const quad=new FullScreenQuad(pass)
 return {
  resize(w:number,h:number){
   buffer.setSize(w,h)
   pass.uniforms.pixel.value.set(1/w,1/h)
  },
  render(scene:T.Scene){
   renderer.setRenderTarget(buffer)
   renderer.render(scene,camera)
   renderer.setRenderTarget(null)
   quad.render(renderer)
  },
  dispose(){pass.dispose();quad.dispose();buffer.dispose()}
 }
}
