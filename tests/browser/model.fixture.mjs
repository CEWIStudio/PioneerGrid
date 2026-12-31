export function testModel(){
 const json=JSON.stringify({asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],buffers:[{byteLength:36}],bufferViews:[{buffer:0,byteLength:36}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[-2,0,0],max:[2,4,0]}]})
 const chunk=Buffer.from(json.padEnd(Math.ceil(json.length/4)*4))
 const words=values=>Buffer.from(new Uint32Array(values).buffer)
 return Buffer.concat([words([0x46546c67,2,64+chunk.length,chunk.length,0x4e4f534a]),chunk,words([36,0x004e4942]),Buffer.from(new Float32Array([-2,0,0,2,0,0,0,4,0]).buffer)])
}
