"""Blender 4.3: blender -b --python scripts/convert_assets.py -- /tmp/gkp-assets dist/assets/models
Source directories must already contain licensed files; this script never downloads content.
"""
import bpy,sys,os,math,json,bmesh
from mathutils import Vector,Matrix
from pathlib import Path
src,out=map(Path,sys.argv[sys.argv.index('--')+1:]);out.mkdir(parents=True,exist_ok=True)
assets={'sedan':('fbx',7000,1024),'auto':('fbx',11000,1024),'bus':('fbx',7000,1024),'van':('fbx',7000,1024),'motorbike':('fbx',7000,1024),'building':('fbx',6500,1024),'utility_box_01':('glb',1500,512),'street_lamp_01':('glb',4500,512),'rollershutter_door':('glb',600,512)}
vehicles={'sedan','auto','bus','van','motorbike'}
for name,(ext,budget,res) in assets.items():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 path=str(src/name/(name+'.'+ext))
 if ext=='fbx':bpy.ops.import_scene.fbx(filepath=path)
 else:bpy.ops.import_scene.gltf(filepath=path)
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 if name=='rollershutter_door':
  for o in obs:
   if 'graffiti' in o.name:bpy.data.objects.remove(o,do_unlink=True)
  obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 # Bake transforms, center on ground, canonical +Z forward in glTF.
 vs=[o.matrix_world@v.co for o in obs for v in o.data.vertices]
 lo=Vector([min(p[i] for p in vs) for i in range(3)]);hi=Vector([max(p[i] for p in vs) for i in range(3)])
 center=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z));rot=Matrix.Rotation(math.pi/2,4,'Z') if name in vehicles else Matrix.Identity(4)
 for o in obs:
  o.data.transform(rot@Matrix.Translation(-center)@o.matrix_world);o.parent=None;o.matrix_world=Matrix.Identity(4)
  o.name=name+'_body'
 # These are largely fused scans. The sedan has 3 independently disconnected wheels.
 # Separate verified wheel islands and leave the small fused fourth wheel untouched.
 if name=='sedan':
  o=obs[0];bm=bmesh.new();bm.from_mesh(o.data);bm.verts.ensure_lookup_table()
  todo=set(bm.verts);parts=[]
  while todo:
   v=todo.pop();part={v};stack=[v]
   while stack:
    for e in stack.pop().link_edges:
     w=e.other_vert(v)
     if w in todo:todo.remove(w);part.add(w);stack.append(w)
   parts.append(part)
  bm.free()
  # Re-evaluate by mesh vertex adjacency, indices are stable.
  adj=[[] for _ in o.data.vertices]
  for e in o.data.edges:
   a,b=e.vertices;adj[a].append(b);adj[b].append(a)
  unseen=set(range(len(adj)));groups=[]
  while unseen:
   v=unseen.pop();g={v};stack=[v]
   while stack:
    for n in adj[stack.pop()]:
     if n in unseen:unseen.remove(n);g.add(n);stack.append(n)
   groups.append(g)
  wheels=[g for g in groups if 200<len(g)<400]
  for k,g in enumerate(wheels):
   copy=o.copy();copy.data=o.data.copy();bpy.context.collection.objects.link(copy)
   mb=bmesh.new();mb.from_mesh(copy.data);mb.verts.ensure_lookup_table();bmesh.ops.delete(mb,geom=[v for v in mb.verts if v.index not in g],context='VERTS');mb.to_mesh(copy.data);mb.free()
   points=[v.co for v in copy.data.vertices];pivot=Vector([(min(p[i] for p in points)+max(p[i] for p in points))/2 for i in range(3)])
   copy.data.transform(Matrix.Translation(-pivot));copy.location=pivot;copy.name='wheel_'+str(k);obs.append(copy)
  mb=bmesh.new();mb.from_mesh(o.data);mb.verts.ensure_lookup_table();remove=set().union(*wheels) if wheels else set();bmesh.ops.delete(mb,geom=[v for v in mb.verts if v.index in remove],context='VERTS');mb.to_mesh(o.data);mb.free()
 for o in obs:
  bpy.context.view_layer.objects.active=o;o.select_set(True)
  n=sum(max(1,len(p.vertices)-2) for p in o.data.polygons)
  cap=budget if not o.name.startswith('wheel_') else 500
  if n>cap:
   m=o.modifiers.new('Geometry budget','DECIMATE');m.ratio=cap/n;bpy.ops.object.modifier_apply(modifier=m.name)
  for p in o.data.polygons:p.use_smooth=True
  o.select_set(False)
 # Preserve actual UV textures; compact diffuse scans JPEG, packed PBR maps PNG.
 if ext=='fbx':
  for mat in bpy.data.materials:
   if not mat.node_tree:continue
   bs=next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
   if bs:
    for link in list(bs.inputs['Normal'].links):mat.node_tree.links.remove(link)
    bs.inputs['Roughness'].default_value=.42 if name in vehicles else .78
    bs.inputs['Metallic'].default_value=.12 if name in vehicles else 0
 for img in list(bpy.data.images):
  if min(img.size)<=0:continue
  if max(img.size)>res:
   f=res/max(img.size);img.scale(max(1,round(img.size[0]*f)),max(1,round(img.size[1]*f)))
  if ext=='fbx':
   # No alpha in these opaque scans; resize and re-encode actual image, not a colour substitute.
   img.file_format='JPEG';img.filepath_raw=str(src/name/'optimized.jpg');img.save();img.pack()
  else:
   img.file_format='PNG';img.filepath_raw=str(src/name/(img.name.replace('/','_')+'.png'));img.save();img.pack()
 bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_image_format='AUTO',export_yup=True,export_apply=True,export_animations=False,export_cameras=False,export_lights=False,export_extras=False)
 print('Optimized',name, (out/(name+'.glb')).stat().st_size)
