"""Original alpine valley and industrial outpost. Run with Blender in background mode."""
import bpy as b, math, random, os
from mathutils import Vector, noise
r=random.Random(44)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=14
s.cycles.use_denoising=True
s.cycles.max_bounces=2
s.render.resolution_x=2560
s.render.resolution_y=1440
s.render.resolution_percentage=100
s.render.image_settings.file_format='JPEG'
s.render.image_settings.quality=93
s.render.filepath=os.path.abspath('public/valley.jpg')
s.world=b.data.worlds.new('Morning')
s.world.use_nodes=True
w=s.world.node_tree
sky=w.nodes.new('ShaderNodeTexSky')
sky.sky_type='MULTIPLE_SCATTERING'
sky.sun_elevation=.10
sky.sun_rotation=-1.38
sky.sun_size=.075
w.links.new(sky.outputs[0],w.nodes.get('Background').inputs[0])
w.nodes.get('Background').inputs[1].default_value=.31
b.ops.object.camera_add(location=(0,-40,13))
s.camera=b.context.object
s.camera.data.lens=32
s.camera.data.clip_end=500
s.camera.rotation_euler=Vector((0,1,-.075)).to_track_quat('-Z','Y').to_euler()
def mat(c,glow=0,rough=.7):
 m=b.data.materials.new(str(c))
 m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*c,1)
 p.inputs['Roughness'].default_value=rough
 if glow:
  p.inputs['Emission Color'].default_value=(*c,1)
  p.inputs['Emission Strength'].default_value=glow
 if not glow:
  t=m.node_tree
  uv=t.nodes.new('ShaderNodeTexCoord')
  tex=t.nodes.new('ShaderNodeTexNoise')
  tex.inputs['Scale'].default_value=8 if rough<.3 else 2
  tex.inputs['Detail'].default_value=7
  tex.inputs['Roughness'].default_value=.73
  t.links.new(uv.outputs['Object'],tex.inputs['Vector'])
  ramp=t.nodes.new('ShaderNodeValToRGB')
  for el,f in zip(ramp.color_ramp.elements,[.055,1.15]):
   el.position=.3 if f<1 else .72
   el.color=(*[x*f for x in c],1)
  t.links.new(tex.outputs[0],ramp.inputs[0])
  t.links.new(ramp.outputs[0],p.inputs['Base Color'])
  bump=t.nodes.new('ShaderNodeBump')
  bump.inputs['Strength'].default_value=.28
  bump.inputs['Distance'].default_value=.11 if rough>.3 else .018
  t.links.new(tex.outputs[0],bump.inputs['Height'])
  t.links.new(bump.outputs[0],p.inputs['Normal'])
 return m
stone=mat((.09,.135,.17))
grass=mat((.055,.125,.045))
deep=mat((.009,.027,.02))
leaves=mat((.017,.068,.038))
orange=mat((.84,.205,.026))
alloy=mat((.16,.22,.24))
light=mat((1,.36,.065),6)
white=mat((.72,.68,.54))
def solid(x,y,z,dx,dy,dz,m,n=0):
 if n:b.ops.mesh.primitive_cone_add(vertices=40,radius1=dx,radius2=dy,depth=dz,location=(x,y,z))
 else:b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
 o=b.context.object
 if not n:o.scale=(dx,dy,dz)
 o.data.materials.append(m)
 return o
def height(x,y):
 d=abs(x-4-7*math.sin(y*.066))
 ridge=max(0,min(1,(d-3)/17))
 h=noise.fractal(Vector((x*.043,y*.048,7)),1,2,5)
 pad=min(1,max(0,(max(abs(x+10.5)-7.7,abs(y-10)-9))/5))
 return (1-pad)*1.4+pad*(-1.4+ridge*(6+7*h)+max(0,y-54)*(.105+.12*h))
verts=[];faces=[]
N=510
for j in range(505):
 for i in range(N):
  x=(i-N/2)*.39+r.uniform(-.11,.11)
  y=j*.94-32+r.uniform(-.3,.3)
  z=height(x,y)
  k=len(verts)
  verts.append((x,y,z))
  if i and j:faces.extend([(k-N-1,k-N,k),(k-N-1,k,k-1)])
mesh=b.data.meshes.new('Ridges')
mesh.from_pydata(verts,[],faces)
mesh.materials.append(stone)
mesh.materials.append(grass)
for p in mesh.polygons:
 p.use_smooth=True
 p.material_index=int(p.normal.z>.81 and p.center.z<8 and p.center.z>.45)
b.context.collection.objects.link(b.data.objects.new('Valley',mesh))
solid(0,40,-.15,250,260,.3,mat((.015,.14,.18),0,.17))
# Layered haze
fog=solid(0,60,8,240,240,140,mat((0,0,0)))
t=fog.data.materials[0].node_tree
t.nodes.remove(t.nodes.get('Principled BSDF'))
v=t.nodes.new('ShaderNodeVolumeScatter')
v.inputs['Density'].default_value=.009
v.inputs['Anisotropy'].default_value=.56
t.links.new(v.outputs[0],t.nodes.get('Material Output').inputs[1])
# Dense radial branch fans
vs=[];fs=[]
for i in range(17500):
 x=r.uniform(-58,58);y=r.uniform(-30,84);z=height(x,y)
 if z<.5 or z>10 or abs(x)>(y+41)*.62:continue
 if -19<x<-2 and 0<y<20:continue
 a=r.uniform(.48,1.95)
 for layer in range(10):
  f=layer*.105
  k=len(vs)
  vs.append((x,y,z+(f+.28)*a))
  for j in range(24):
   rad=a*(1.12-f)*r.uniform(.12,.29)*(1 if j%2 else .48)
   t=j*math.pi/12+f
   vs.append((x+math.sin(t)*rad,y+math.cos(t)*rad,z+(f+r.uniform(-.095,.055))*a))
   fs.append((k,k+1+(j+1)%24,k+1+j))
mesh=b.data.meshes.new('Grove')
mesh.from_pydata(vs,[],fs)
mesh.materials.append(deep);mesh.materials.append(leaves)
for p in mesh.polygons:p.material_index=(p.index//48)%2
b.context.collection.objects.link(b.data.objects.new('Forest',mesh))
# Platforms and railway
for x in range(-36,38,4):
 solid(x,2,1.8,.44,.55,4,alloy)
 solid(x,2,3.8,4,1.1,.42,deep)
 solid(x,1.45,3.83,4,.07,.07,orange)
 solid(x,1.42,3.9,.26,.08,.08,light)
for x,y in [(-11,6),(-6,8),(-15,12),(-8,17)]:
 solid(x,y,1.9,5,5,4,deep)
 h=r.uniform(2,4.2)
 solid(x,y,4+h/2,4.9,4.9,h,alloy)
 solid(x,y,4+h,5,5,.44,orange)
 for i in range(7):
  solid(x-2+i*.65,y-2.46,3.5+h,.45,.05,.22,light)
 for i in [-2,2]:
  solid(x+i,y-2.51,4+h/2,.25,.25,h,orange)
 if x<-9:
  for i in [-1,1]:
   a=r.uniform(4.5,8)
   solid(x+i,y,4+h+a/2,.81,.45,a,deep,1)
   for j in range(3):solid(x+i,y,4+h+a-j*.65,.51,.51,.26,orange if j!=1 else white,1)
   solid(x+i,y,4+h+a,.47,.47,.08,light,1)
 else:
  solid(x,y,6+h,1.65,1.65,3.6,white,1)
  solid(x,y,7.6+h,1.7,1.7,.45,orange,1)
 for j in range(24):
  solid(x-2.36+j*.205,y-2.49,4+h/2,.045,.095,h-.12,deep)
 for j in range(3):
  solid(x,y-2.61,4+j*.34,5,.11,.08,white)
 for j in range(5):
  solid(x-1.6+j*.76,y-1.65,4.55+h,.5,.5,.7,alloy)
 for j in range(5):
  solid(x+2.55,y-2+j*.4,4+h/2,.125,.125,h+.8,orange if j==2 else white,1)
 for j in range(3):
  solid(x+2.56,y,4+j*.83,.12,5,.11,deep)
for j in range(50):
 x=-20+j*.8
 solid(x,1.49,4.22,.037,.037,.6,deep)
 solid(x,1.49,4.52,.81,.04,.038,alloy)
for x in [-15,-5]:
 for i in range(2):
  solid(x+i*.65,1.5,6.1,.07,.07,4.5,deep)
 solid(x+.32,1.5,8.2,1.5,.1,.09,alloy)
for j in range(55):
 solid(-15+j*.185,1.5,8.27-.65*math.sin(math.pi*j/54),.2,.027,.022,deep)
s.view_settings.exposure=-1.1
s.view_settings.look='AgX - Medium High Contrast'
b.ops.render.render(write_still=True)
