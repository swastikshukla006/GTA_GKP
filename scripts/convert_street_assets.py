"""Offline optimizer for explicitly approved GLBs. Run after acquiring the documented sources.
blender -b --python scripts/convert_street_assets.py -- SOURCE_DIR dist/assets/models
Produces static meshes with baked transforms and bounded PBR textures; animation poses are baked
from the author's original clips (no skeletal runtime required)."""
import bpy,sys,json,math,os
from mathutils import Vector,Matrix
from pathlib import Path
src,out=map(Path,sys.argv[sys.argv.index('--')+1:]);out.mkdir(parents=True,exist_ok=True)
budget={'chai':3800,'cart':3500,'market':3200,'erickshaw':4200,'kirana':3300,'manhole':850,'trashbin':1400,
        'pot':900,'tea_set':1900,'diya':1200,'barrier':600,'cone':400,'pig':1500,'cow':1200,'dog':1200}
stats={}
def world_bounds(obs):
 pts=[o.matrix_world@v.co for o in obs for v in o.data.vertices]
 return Vector([min(p[i] for p in pts) for i in range(3)]),Vector([max(p[i] for p in pts) for i in range(3)])
def clean_mesh(o,cap):
 o.select_set(True);bpy.context.view_layer.objects.active=o
 if not o.data.uv_layers:o.data.uv_layers.new(name='UVMap')
 n=sum(max(1,len(p.vertices)-2) for p in o.data.polygons)
 if n>cap:
  m=o.modifiers.new('Triangle budget','DECIMATE');m.ratio=cap/n;bpy.ops.object.modifier_apply(modifier=m.name)
 o.select_set(False)
def freeze(o,deps,tag):
 ev=o.evaluated_get(deps);me=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=deps);me.transform(o.matrix_world)
 copy=bpy.data.objects.new(tag,me);bpy.context.collection.objects.link(copy)
 return copy
for name,cap in budget.items():
 path=src/(name+'.glb')
 if not path.exists() or path.stat().st_size<32:continue
 try:
  bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(path))
  obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];originals=list(bpy.context.scene.objects)
  if not obs:raise RuntimeError('No mesh')
  if name in ['cow','dog']:
   arm=next(o for o in originals if o.type=='ARMATURE');arm.animation_data_create()
   for track in list(arm.animation_data.nla_tracks):arm.animation_data.nla_tracks.remove(track)
   poses=[]
   for clip,tag,count in [('Walk','walk',4),('Eating','eat',2),('Idle','idle',2)]:
    action=next((a for a in bpy.data.actions if a.name==clip or a.name.startswith(clip+'_AnimalArmature')),None)
    if not action:continue
    arm.animation_data.action=action
    # glTF import in Blender 4.3 may need the action's slot explicitly.
    if getattr(action,'slots',None):arm.animation_data.action_slot=action.slots[0]
    a,b=action.frame_range
    if b<=a:b=a+1
    for k in range(count):
     bpy.context.scene.frame_set(round(a+(b-a)*k/count));bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get()
     poses.extend(freeze(o,deps,'pose_'+tag+str(k)+'_'+str(j)) for j,o in enumerate(obs))
   if not poses:raise RuntimeError('No animation frames baked')
   for o in originals:bpy.data.objects.remove(o,do_unlink=True)
   obs=poses
   # Use the same ground origin across every animation pose to avoid sliding.
   lo,hi=world_bounds([o for o in obs if o.name.startswith('pose_idle0')] or obs)
  else:
   deps=bpy.context.evaluated_depsgraph_get();meshes=[freeze(o,deps,name+'_'+str(j)) for j,o in enumerate(obs)]
   for o in originals:bpy.data.objects.remove(o,do_unlink=True)
   obs=meshes;lo,hi=world_bounds(obs)
  center=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
  # In-game dimensions are specified independently from the asset's delivered bounding-box scale.
  for o in obs:
   o.data.transform(Matrix.Translation(-center));o.matrix_world=Matrix.Identity(4)
   clean_mesh(o,cap if name in ['cow','dog'] else max(120,cap//len(obs)))
  # Keep source base/normal/metallic-roughness textures and downsample to powers of two.
  temp=src/'converted-textures'/name;temp.mkdir(parents=True,exist_ok=True)
  for j,img in enumerate(list(bpy.data.images)):
   if min(img.size)<=0:continue
   res=256
   if max(img.size)>res:
    f=res/max(img.size);dims=[max(2,2**round(math.log2(max(2,k*f)))) for k in img.size];img.scale(*dims)
   elif any(k&(k-1) for k in img.size):img.scale(*[max(2,2**round(math.log2(k))) for k in img.size])
   data=img.colorspace_settings.name in ['Non-Color','Raw']
   img.file_format='PNG' if data or img.channels==4 and 'alpha' in img.name.lower() else 'JPEG'
   img.filepath_raw=str(temp/(str(j)+('.png' if img.file_format=='PNG' else '.jpg')));img.save();img.pack()
  dst=out/('street_'+name+'.glb')
  bpy.ops.export_scene.gltf(filepath=str(dst),export_format='GLB',export_image_format='AUTO',export_yup=True,export_apply=True,export_animations=False,export_cameras=False,export_lights=False,export_extras=False)
  dims=hi-lo;stats[name]={'file':dst.name,'size':[round(dims.x,4),round(dims.z,4),round(dims.y,4)],'triangles':sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in obs),'bytes':dst.stat().st_size,'poses':[o.name for o in obs if o.name.startswith('pose_')]}
  print('STREET_MODEL',name,stats[name],flush=True)
 except Exception as e: print('STREET_FAILED',name,str(e),flush=True)
(out/'street-models.json').write_text(json.dumps(stats,indent=2)+'\n')
