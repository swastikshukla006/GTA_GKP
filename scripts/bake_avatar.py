import bpy, math, struct, os, sys
from mathutils import Vector
root=os.path.abspath(sys.argv[sys.argv.index('--')+1])
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=os.path.join(root,'dist/assets/private_character.glb'))
obj=next(o for o in bpy.context.scene.objects if o.type=='MESH')
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
print('OBJECT',obj.name,'ARM',arm.name, 'ACTIONS',[(a.name,a.frame_range[:]) for a in bpy.data.actions])
bpy.context.view_layer.objects.active=obj
bpy.ops.object.select_all(action='DESELECT');obj.select_set(True)
mod=obj.modifiers.new('Game LOD','DECIMATE');mod.ratio=0.052
while obj.modifiers.find(mod.name)>0: bpy.ops.object.modifier_move_up(modifier=mod.name)
bpy.ops.object.modifier_apply(modifier=mod.name)
# Preserve skin and sample original clips into a compact quantized position animation.
arm.animation_data_create()
for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
clips=[]
for name,count in [('Idle',6),('Walk',10),('Run',8),('Jump',8)]:
    a=next((a for a in bpy.data.actions if name.lower() in a.name.lower()),None)
    if not a: continue
    arm.animation_data.action=a
    start,end=a.frame_range
    clips.append((name,a,count,start,end))
frames=[]
def srgb(q): return int(max(0,min(255,255*(12.92*q if q<=.0031308 else 1.055*q**(1/2.4)-.055))))
colors=[]
triangles=[]
for name,a,count,start,end in clips:
    arm.animation_data.action=a
    for i in range(count):
        bpy.context.scene.frame_set(round(start+(end-start)*i/count))
        bpy.context.view_layer.update()
        ev=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()); m=ev.to_mesh()
        m.calc_loop_triangles()
        if not triangles:
            triangles=[tuple(t.vertices) for t in m.loop_triangles]
            colors=[tuple(srgb(v) for v in (m.materials[t.material_index].diffuse_color[:3] if m.materials[t.material_index] else (.5,.5,.5))) for t in m.loop_triangles]
        world=[ev.matrix_world@v.co for v in m.vertices]
        # Blender Z-up, GLTF Y-up and original +Z forward.
        xyz=[(v.x,v.z,-v.y) for v in world]
        frames.append(xyz)
        ev.to_mesh_clear()
miny=min(p[1] for p in frames[0])
n=len(frames[0]); assert max(max(t) for t in triangles)<65536
print('VERTICES',n,'TRIS',len(triangles),'BOUNDS',[(min(p[j] for p in frames[0]),max(p[j] for p in frames[0])) for j in range(3)])
with open(os.path.join(root,'dist/assets/avatar.anim'),'wb') as f:
    f.write(struct.pack('<4sIII',b'GKA1',n,len(triangles),len(frames)))
    for t,c in zip(triangles,colors):f.write(struct.pack('<HHHBBB',*t,*c))
    for frame in frames:
        for x,y,z in frame:f.write(struct.pack('<hhh',round(x*10000),round((y-miny)*10000),round(z*10000)))
