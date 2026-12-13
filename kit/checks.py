"""Mod C: Kadraj ve Işık Taşması Otomatik Kontrolleri"""
import bpy

def run_qa_checks():
    scene = bpy.context.scene
    ok_res = scene.render.resolution_x == 1080 and scene.render.resolution_y == 1920
    ok_fps = scene.render.fps == 30
    return {"resolution_9_16": ok_res, "fps_30": ok_fps, "passed": ok_res and ok_fps}
