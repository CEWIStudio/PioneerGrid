"""Blender Cycles industrial impeller, orthographic transparent layer."""
import bpy as b, os, math
from math import sin,cos,pi
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=30
s.render.film_transparent=True
s.render.resolution_x=s.render.resolution_y=480
s.render.resolution_percentage=100
s.render.filepath=os.path.abspath('public/rotor.png')
s.world=b.data.worlds.new('Overcast')
s.world.color=(.28,.32,.38)
def material(base,met):
 m=b.data.materials.new('Tempered metal')
 m.use_nodes=True
 t=m.node_tree
 p=t.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*base,1)
 p.inputs['Metallic'].default_value=met
 p.inputs['Roughness'].default_value=.48
 noise=t.nodes.new('ShaderNodeTexNoise')
 noise.inputs['Scale'].default_value=84
 n=t.nodes.new('ShaderNodeBump')
 n.inputs['Strength'].default_value=.22
 n.inputs['Distance'].default_value=.005
 t.links.new(noise.outputs[0],n.inputs['Height'])
 t.links.new(n.outputs[0],p.inputs['Normal'])
 return m
steel=material((.125,.14,.155),.76)
dark=material((.019,.021,.022),.7)
gold=material((.48,.14,.015),.58)
def finish(m,r):
 o=b.context.object
 o.data.materials.append(m)
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 bevel=o.modifiers.new('Edges','BEVEL');bevel.width=r;bevel.segments=3
 o.modifiers.new('WeightedNormal','WEIGHTED_NORMAL')
def disc(z,r,m,x=0,y=0,v=128):
 b.ops.mesh.primitive_cylinder_add(vertices=v,radius=r,depth=.06,location=(x,y,z))
 finish(m,.012)
disc(-.15,.991,dark)
for z,r,m in [(0,.53,steel),(.05,.46,dark),(.1,.39,steel),(.14,.28,dark),(.16,.244,steel)]:
 disc(z,r,m)
for i in range(18):
 a=i*pi/9
 b.ops.mesh.primitive_cube_add(size=1,location=(.72*cos(a),.72*sin(a),-.02),rotation=(.72,0,a+.28))
 b.context.object.scale=(.5,.165,.04)
 finish(steel,.012)
 if i%2==0:disc(.145,.033,dark,.335*cos(a),.335*sin(a),6)
for i in range(3):
 a=2*pi*i/3
 b.ops.mesh.primitive_cube_add(size=1,location=(.75*cos(a),.75*sin(a),.063),rotation=(0,0,a))
 b.context.object.scale=(.41,.03,.015)
 finish(gold,.004)
b.ops.object.light_add(type='AREA',location=(-2,4,4))
b.context.object.data.energy=310
b.context.object.data.size=4
b.ops.object.camera_add(location=(0,0,5))
s.camera=b.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=2
b.ops.render.render(write_still=True)
