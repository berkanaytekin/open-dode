"""Mod C: Blender Python Sinematik PBR Mimari Kurucu"""
import bpy

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def add_box(name, size, loc, mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    if mat:
        obj.data.materials.append(mat)
    return obj
