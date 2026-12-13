"""Mod C: Gökyüzü HDRI ve Doğal Ortam Kurucu"""
import os
import bpy

def setup_hdri(exr_path=None, strength=1.0):
    world = bpy.data.worlds.new("SenYapardinWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    bg = nodes.get("Background")
    bg.inputs["Strength"].default_value = strength
    if exr_path and os.path.isfile(exr_path):
        env = nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(exr_path)
        links.new(env.outputs["Color"], bg.inputs["Color"])
