"""Mod C: Blender Cycles 9:16 Dikey (1080x1920, 30 fps) Render Çıktıcısı"""
import os
import bpy

def render_cycles_animation(out_dir="out_pbr", frames=300, samples=128):
    os.makedirs(out_dir, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 1920
    scene.render.fps = 30
    scene.frame_start = 1
    scene.frame_end = frames
    scene.render.filepath = os.path.join(out_dir, "frame_")
    bpy.ops.render.render(animation=True)
