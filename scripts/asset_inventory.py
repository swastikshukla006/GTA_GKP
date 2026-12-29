"""Inventory the actual packaged GLBs; never downloads or relabels assets."""
import hashlib, json, struct
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "dist/assets/models"
cc0 = "https://creativecommons.org/publicdomain/zero/1.0/"
indian = "https://github.com/RoadwayVR/IndianAssets/blob/0a2c5422b80fef74b14b939dc66382c091313e7a/README.md"
generic = "https://github.com/RoadwayVR/GenericAssets/blob/5d206658b238109e9e9604d7b200875be6198dcb/README.md"
sources = {}
for name in ("auto","building","bus","sedan"):
    sources[name] = ("RoadwayVR / SUMO2Unity contributors","CC-BY (version unspecified)",indian,"asset")
for name in ("motorbike","van"):
    sources[name] = ("RoadwayVR / SUMO2Unity contributors","CC-BY (version unspecified); repository MIT",generic,"asset")
for name in ("rollershutter_door","street_lamp_01","utility_box_01"):
    sources[name] = ("Poly Haven","CC0-1.0","https://polyhaven.com/a/"+name,"asset")
for name, slug in {"chai":"indian-tea-stall","cart":"indian-street-food-cart","market":"wooden-market-stall","erickshaw":"electric-rickshaw","kirana":"indian-kirana-grocery-shop","manhole":"water-manhole-cover","trashbin":"wheeled-trash-bin"}.items():
    sources["street_"+name] = ("Mint","CC0-1.0","https://mint.gg/free-3d-models/"+slug,"street")
for name, slug in {"pot":"pot_enamel_01","tea_set":"tea_set_01","diya":"brass_diya_lantern"}.items():
    sources["street_"+name] = ("Poly Haven","CC0-1.0","https://polyhaven.com/a/"+slug,"street")
for name in ("barrier","cone"):
    sources["street_"+name] = ("Kenney","CC0-1.0","https://kenney.nl/assets/city-kit-roads","street")
for name in ("cow","dog","pig"):
    sources["street_"+name] = ("Quaternius","CC0-1.0","https://quaternius.com/" if name=="pig" else "https://quaternius.com/packs/ultimateanimatedanimals.html","wildlife")

if (root/"library-models.json").exists():
    for m in json.loads((root/"library-models.json").read_text())["models"]:
        sources[Path(m["file"]).stem]=(m["creator"],m["license"],m["source"],m["category"])
items = []
for path in sorted(root.glob("*.glb")):
    raw = path.read_bytes()
    magic, version, size, jsonlen, kind = struct.unpack_from("<4s4I",raw)
    assert magic==b"glTF" and version==2 and size==len(raw) and kind==0x4e4f534a, path
    model = json.loads(raw[20:20+jsonlen])
    triangles = 0
    for mesh in model.get("meshes", []):
        for prim in mesh["primitives"]:
            assert prim.get("mode",4)==4, path
            idx = prim.get("indices",prim["attributes"]["POSITION"])
            triangles += model["accessors"][idx]["count"]//3
    author, license_, source, category = sources[path.stem]
    items.append(dict(file=path.name, category=category, creator=author, license=license_, source=source,
        licenseUrl=cc0 if license_=="CC0-1.0" else source, bytes=len(raw),
        triangles=triangles, textures=len(model.get("textures",[])), meshCount=len(model.get("meshes",[])),
        sha256=hashlib.sha256(raw).hexdigest()))
assert len(items)==len(sources), "Missing/inventory-untracked models"
manifest = dict(version=1, notes="Counts include every stored mesh/pose, not rendered triangles per frame. Existing license provenance: ../ATTRIBUTION.txt. Original asset source credits retained; user-supplied library provenance in library-models.json. No generated private avatar.", assets=items)
(root/"asset-manifest.json").write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n")
print(f"{len(items)} GLBs, {sum(x['bytes'] for x in items):,} bytes, {sum(x['triangles'] for x in items):,} stored triangles.")
