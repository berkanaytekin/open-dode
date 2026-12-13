"""
Sen Yapardın — Mod B: Blender Cycles Path-Tracing & EXR Lightmap Köprüsü
Kullanım: blender -b -P cartoon/light.py -- scene_handoff.glb scene_handoff.json out_cycles/
"""
import json
import os
import sys
import bpy

def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    glb_path = argv[0] if len(argv) > 0 else "scene_handoff.glb"
    meta_path = argv[1] if len(argv) > 1 else "scene_handoff.json"
    out_dir = argv[2] if len(argv) > 2 else "out_cycles"
    os.makedirs(out_dir, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)

    with open(meta_path, "r", encoding="utf-8") as f:
        meta = json.load(f)

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 1920
    scene.render.fps = 30
    scene.render.image_settings.file_format = "OPEN_EXR"

    cam_data = bpy.data.cameras.new("ShortsCam")
    cam_obj = bpy.data.objects.new("ShortsCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    total_frames = int(meta.get("duration", 9.5) * 30)
    for frame in range(total_frames):
        exr_path = os.path.join(out_dir, f"light_{frame:04d}.exr")
        if os.path.exists(exr_path):
            continue
        scene.frame_set(frame)
        scene.render.filepath = exr_path
        bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    main()
