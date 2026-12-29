"""Generate a curated landmark facade registry from the bundled open footprint data.
Anchors are sourced in city.js. Proximity matches are illustrative, not surveyed building identity.
"""
import gzip,json, pathlib
root=pathlib.Path(__file__).resolve().parents[1]/'dist/assets/world'
# Chosen polygon parts; named footprint is preferred when there is one.
# These are public landmarks only, not access/interior plans.
choices=[
 ('smartmoh','SMART Bazaar Mohaddipur','retail',14,2971,'anchor-proximity'),
 ('station','Gorakhpur Junction','railway',10,6248,'anchor-proximity'),
 ('cantt','Gorakhpur Cantt','railway',16,4565,'anchor-proximity'),
 ('orion','Orion Mall','mall',14,3777,'anchor-proximity'),
 ('citymall','City Mall','mall',9,555,'named-footprint'),
 ('gita','Gita Press','heritage',3,2325,'anchor-proximity'),
 ('gorakhnath','Gorakhnath Mandir','temple',4,2752,'anchor-proximity'),
 ('tara','Taramandal Planetarium','planetarium',11,2825,'anchor-proximity'),
 ('university','DDU Gorakhpur University','campus',9,1086,'anchor-proximity'),
 ('brd','BRD Medical College','hospital',13,2826,'anchor-proximity'),
 ('aiims','AIIMS Gorakhpur','hospital',18,594,'anchor-proximity'),
 ('railmu','Rail Museum','heritage',12,5060,'anchor-proximity'),
 ('busstand','Gorakhpur Bus Station','terminal',9,799,'anchor-proximity'),
]
def key(pts):
 return ','.join(f'{v:.2f}' for v in pts[0])+'|'+str(len(pts))
data=[]
for id,name,style,shard,i,match in choices:
 h,pts,label,_=json.load(gzip.open(root/f'buildings-{shard:02}.json.gz'))[i]
 data.append({'id':id,'name':name,'style':style,'key':key(pts),'match':match})
# Exact named source polygons: every site retains its own geometric outline.
named_styles={
 'Baldev Plaza':'mall','Central Library, DDU':'campus','Mahant Digvijaynath Smriti Bhavan':'heritage',
 'Bhim Temple':'temple','St. Joseph Church':'heritage','Kali Mandir Temple':'temple','Shakti Mandir':'temple',
 'Sant Nirankari Bhavan':'heritage','Hanuman Temple':'temple','Panchmukhi Hanuman Mandir':'temple',
 'GDA Shopping Complex':'mall','Kesar Garden':'heritage','Pragati Lawn':'heritage','The Royal Orchid':'retail',
 'Handi Restaurant':'retail','Jai Sweets':'retail','Mangalam Resort':'heritage',
 'Vishvesariya Hostel':'campus','Tagore Hostel':'campus','Ambedkar Hostel':'campus','Ramanujan Hostel':'campus',
 'Hanuman Mandir':'temple','Diamond Dance Institute':'campus'
}
for shard in sorted(root.glob('buildings-*.json.gz')):
 for h,pts,name,_ in json.load(gzip.open(shard)):
  if name in named_styles:
   data.append({'id':'osm-'+str(len(data)), 'name':name,'style':named_styles.pop(name),'key':key(pts),'match':'named-footprint'})
# Emit separate authored JS: supports offline play without further downloads.
out=root.parents[1]/'landmark-profiles.js'
out.write_text('/* Original architectural interpretations; not surveyed as-built models. */\nwindow.GKPLandmarks = '+json.dumps(data,ensure_ascii=False,indent=2)+';\n')
print('Curated profiles:',len(data))
