# Stag.blend(Blender 2.79) → public/models/quaternius/stag.glb
# 실행: pip install bpy (5.x) 뒤  python -I stag-convert.py Stag.blend stag.glb
# 2.79 재질은 노드가 없어 glTF로 내보내면 검게 나온다 → 각 재질의 원래 색(diffuse_color)으로 Principled 노드를 다시 만든다.
import bpy, sys
bpy.ops.wm.open_mainfile(filepath=sys.argv[1])
for m in bpy.data.materials:
    c = tuple(m.diffuse_color)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = c
    b.inputs['Roughness'].default_value = 0.9
    nt.links.new(b.outputs[0], out.inputs[0])
bpy.ops.export_scene.gltf(filepath=sys.argv[2], export_format='GLB', export_animations=True, export_animation_mode='ACTIONS')
