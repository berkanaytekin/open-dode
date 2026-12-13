"""Mod C: Poly Haven CC0 API Varlık Tedarikçisi (assets_cache/)"""
import json
import os
import urllib.request

API_BASE = "https://api.polyhaven.com"

def fetch_polyhaven_files(asset_id, cache_dir="assets_cache"):
    target_dir = os.path.join(cache_dir, asset_id)
    os.makedirs(target_dir, exist_ok=True)
    req = urllib.request.Request(f"{API_BASE}/files/{asset_id}", headers={"User-Agent": "SenYapardinEngine/3.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return target_dir, data
