"""Mod C: Poly Haven CC0 PBR Düğüm Ağı (Diffuse + Roughness + Normal GL)"""
import os
import bpy

def build_pbr_material(name, tex_dir=None, base_color=(0.75, 0.7, 0.62, 1.0), rough=0.7):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Roughness"].default_value = rough

    if tex_dir and os.path.isdir(tex_dir):
        for fname in os.listdir(tex_dir):
            fpath = os.path.join(tex_dir, fname)
            low = fname.lower()
            if "diff" in low or "col" in low:
                tex = nodes.new("ShaderNodeTexImage")
                tex.image = bpy.data.images.load(fpath)
                links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
            elif "rough" in low:
                tex = nodes.new("ShaderNodeTexImage")
                tex.image = bpy.data.images.load(fpath)
                tex.image.colorspace_settings.name = "Non-Color"
                links.new(tex.outputs["Color"], bsdf.inputs["Roughness"])
            elif "nor" in low:
                tex = nodes.new("ShaderNodeTexImage")
                tex.image = bpy.data.images.load(fpath)
                tex.image.colorspace_settings.name = "Non-Color"
                nmap = nodes.new("ShaderNodeNormalMap")
                links.new(tex.outputs["Color"], nmap.inputs["Color"])
                links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat
