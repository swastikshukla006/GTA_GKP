"""Import an Overpass JSON extract (out geom) and optional WGS84-compatible DEM.
Source geometry is retained in a local projected, compressed coordinate system.
"""
import argparse,json,math,pathlib
P=argparse.ArgumentParser()
P.add_argument('osm',help='Overpass JSON from the provided query')
P.add_argument('--dem',help='Optional licensed GeoTIFF elevation raster (requires rasterio)')
P.add_argument('--output',default='dist/geo-data.js')
a=P.parse_args()
lat0,lon0=26.74967778,83.39764167
scale=5;radius=1600
def xy(lat,lon):return [round((lon-lon0)*111320*math.cos(math.radians(lat0))/scale,3),round((lat0-lat)*111320/scale,3)]
roads=[];buildings=[];cover=[]
with open(a.osm,encoding='utf-8') as f:data=json.load(f)
if not isinstance(data.get('elements'),list):raise ValueError('Expected Overpass JSON with elements array')
for e in data['elements']:
    if e.get('type')!='way':continue
    t=e.get('tags',{});g=e.get('geometry',[])
    if not g or len(g)<2:continue
    poly=[xy(p['lat'],p['lon']) for p in g if 'lat' in p and 'lon' in p]
    if len(poly)<2 or not any(math.hypot(*p)<radius+50 for p in poly):continue
    if 'highway' in t and t.get('highway') not in {'construction','proposed','steps','raceway'}:
        major=t['highway'] in {'motorway','trunk','primary','secondary','tertiary'}
        # Keep wider gameplay lanes despite compressed geographic horizontal scale.
        width=9 if major else 4 if t['highway'] in {'residential','unclassified','service'} else 2
        roads.append([str(t.get('name','Mapped '+t['highway']))[:100],width,major,poly]);continue
    if poly[0]!=poly[-1] or len(poly)<4:continue
    poly=poly[:-1]
    if 'building' in t and t['building']!='no':
        try:height=float(t.get('height','').split()[0])
        except (ValueError,IndexError):
            try:height=float(t.get('building:levels',2))*3
            except ValueError:height=6
        buildings.append([max(2,min(80,height)),poly]);continue
    kind=t.get('natural') or t.get('landuse') or t.get('leisure')
    if kind in {'water','wetland','wood','forest','grass','meadow','farmland','park','recreation_ground','scrub'}:cover.append([kind,poly])
if not roads or not buildings:raise ValueError('Extract is missing roads or buildings: use the supplied query and out geom.')
payload={'source':'OpenStreetMap contributors (ODbL)','roads':roads,'buildings':buildings,'landcover':cover}
if a.dem:
    import rasterio
    from rasterio.warp import transform
    # ~100m geographic sampling, 20 world units. Elevations are relative to an actual DEM sample baseline.
    n=161;step=20;start=-1600
    coords=[(lon0+(start+i*step)*scale/(111320*math.cos(math.radians(lat0))),lat0-(start+j*step)*scale/111320) for j in range(n) for i in range(n)]
    with rasterio.open(a.dem) as ds:
        xs,ys=transform('EPSG:4326',ds.crs,*zip(*coords))
        vals=[float(v[0]) for v in ds.sample(zip(xs,ys),masked=True)]
        if not all(math.isfinite(v) and v>-9000 and v!=ds.nodata for v in vals):raise ValueError('DEM does not fully cover radius or has no-data pixels')
    baseline=min(vals)
    payload['dem']={'size':n,'start':start,'step':step,'baselineMeters':baseline,'values':[round((v-baseline)/scale,3) for v in vals]}
pathlib.Path(a.output).write_text('window.GU_GEO='+json.dumps(payload,separators=(',',':'),ensure_ascii=True)+';\n')
print(f'Imported {len(roads)} road ways, {len(buildings)} actual footprints, {len(cover)} land-cover polygons; DEM: {bool(a.dem)}')
