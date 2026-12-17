import bpy,math,os
from mathutils import Vector
bpy.ops.object.select_all(action='DESELECT')
parts=[]
for obj in bpy.data.collections['ATLAS   |   character'].all_objects[:]:
 if obj.type not in ('MESH','CURVE','SURFACE','FONT'):continue
 mesh=bpy.data.meshes.new_from_object(obj)
 mesh.transform(obj.matrix_world)
 if not mesh.polygons:continue
 part=bpy.data.objects.new(obj.name+' game',mesh)
 bpy.context.scene.collection.objects.link(part)
 parts.append(part)
 for v in mesh.vertices:
  x,y,z=v.co
  # Lower sleeves from shoulders. Fold upper legs forward and hang shins vertically.
  if abs(x)>.21 and 1.17<z<1.72:
   angle=min(1,max(0,(abs(x)-.21)/.14))*1.15
   a,b=abs(x)-.21,z-1.5
   x=math.copysign(.21+a*math.cos(angle)+b*math.sin(angle),x)
   z=1.5-a*math.sin(angle)+b*math.cos(angle)
  elif z<.94:
   angle=min(1,(.94-z)/.16)*1.47
   a,b=min(.44,.94-z),y
   y=b*math.cos(angle)-a*math.sin(angle)
   z=.94-a*math.cos(angle)-b*math.sin(angle)+min(0,z-.50)
  v.co=Vector((x,y,z-.84))*1.08
for p in parts:p.select_set(True)
bpy.context.view_layer.objects.active=parts[0]
bpy.ops.object.join()
obj=bpy.context.object
obj.name="UnkWorldWyd"
print('bounds',obj.dimensions[:],len(obj.data.polygons))
for m in obj.data.materials:
 if not m or not m.use_nodes:continue
 nodes=m.node_tree.nodes
 bs=next((n for n in nodes if n.type=="BSDF_PRINCIPLED"),None)
 if not bs:continue
 col=bs.inputs['Base Color']
 print(m.name,tuple(round(i,2) for i in col.default_value),[n.image.name for n in nodes if n.type=="TEX_IMAGE" and n.image])
 for n in list(nodes):
  if n.type not in ('BSDF_PRINCIPLED','OUTPUT_MATERIAL','TEX_IMAGE','TEX_COORD','MAPPING','UVMAP'):nodes.remove(n)
 if m.name in ('Portrait','Eyes','Lids','Mouth','Smile','Ear','Blue marble'):
  tex=next(n for n in nodes if n.type=='TEX_IMAGE' and n.image and n.image.name.startswith('Globe' if m.name=='Blue marble' else 'Smiling'))
  m.node_tree.links.new(tex.outputs[0],col)
 out=next(n for n in nodes if n.type=="OUTPUT_MATERIAL")
 m.node_tree.links.new(bs.outputs[0],out.inputs[0])
for im in bpy.data.images:
 if im.size[0]>1024:im.scale(1024,int(1024*im.size[1]/im.size[0]))
bpy.ops.export_scene.gltf(filepath=os.path.abspath("models/unk.glb"),use_selection=True,export_format="GLB",export_yup=True,export_image_format="JPEG",export_jpeg_quality=87)
