"""Mod C: Stilize 3B Karakter Yerleştirici"""
import bpy

def place_character(name, loc=(0, 0, 0), height=1.72):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.22, depth=height * 0.6, location=(loc[0], loc[1] + height * 0.3, loc[2]))
    body = bpy.context.active_object
    body.name = f"{name}_Body"
    return body
