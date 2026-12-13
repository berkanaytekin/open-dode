"""
Sen Yapardın — Mod C Referans Sahne: Beş Kuruş (Five Cents)
Poly Haven CC0 dokuları + HDRI gökyüzü ile 10 sn 9:16 Cycles sahnesi.
"""
import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from kit.build import clear_scene, add_box
from kit.flat import build_pbr_material
from kit.nature import setup_hdri
from kit.people import place_character
from kit.checks import run_qa_checks

def build_five_cents():
    clear_scene()
    setup_hdri(strength=1.15)
    plaster_mat = build_pbr_material("PlasterWall", base_color=(0.78, 0.70, 0.60, 1.0), rough=0.85)
    wood_mat = build_pbr_material("OakCounter", base_color=(0.47, 0.30, 0.19, 1.0), rough=0.65)
    add_box("ShopWall", (6.4, 3.8, 2.0), (0, -2.2, 1.9), plaster_mat)
    add_box("Counter", (2.4, 0.78, 0.92), (0, -0.25, 0.46), wood_mat)
    place_character("Esnaf", (0.25, -0.7, 0))
    place_character("Genc", (-0.45, 0.35, 0))
    print("QA:", run_qa_checks())

if __name__ == "__main__":
    build_five_cents()
