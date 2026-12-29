"""Build the in-game Waterloo map from four public OSM XML extracts (ODbL)."""
import xml.etree.ElementTree as ET, sys,math,json,collections
from pathlib import Path
def tags(e):return {a.get('k'):a.get('v') for a in e.findall('tag')}
trees=set()
nodes,ways,pois,signals={},{},{},set()
for f in sys.argv[1:]:
 root=ET.parse(f).getroot()
 for p in root.findall('node'):
  id=int(p.get('id'))
  nodes[id]=[round((float(p.get('lon'))+80.558)*80900,1),round((43.487-float(p.get('lat')))*111100,1)]
  if len(p):
   t=tags(p)
   if t.get("natural")=="tree":trees.add(id)
   if t.get('highway')=='traffic_signals':signals.add(id)
   if 'name' in t:pois[id]=t['name']
 for w in root.findall('way'):
  ways[int(w.get('id'))]=([int(n.get('ref')) for n in w.findall('nd')],tags(w))
roads=collections.defaultdict(list)
at=collections.defaultdict(set)
for k,(ids,t) in ways.items():
 if t.get('highway') in 'primary secondary tertiary residential unclassified living_street'.split() and t.get('name'):
  name=t['name']
  roads[name].append((k,ids,t))
  for id in ids:at[id].add(name)
# Trace simplified centre lines, merging divided carriageways. Directions are
# local arm indices (0 west, 1 north, 2 east, 3 south) in junction order.
junctions=[
 [1758,1661],[1529,2030],[1944,1569],[2129,1473],[2424,1326],[2672,1205],
 [1461,1113],[1646,1021],[1841,928],[2126,786],[2578,564],
 [1768,1249],[1958,1155],[2273,1044],[2639,988],
 [2118,1786],[2278,1659],[941,1364],[979,1437],[1467,2003],
 [1484,286],[1338,2530],[2761,463],[3090,998]]
U,C,K,L,A,P,H,R,S,T,M,B,V='University Ave W','Columbia St W','King St N','Lester St','Albert St','Phillip St','Hazel St','Ring Rd','Seagram Dr','Hickory St W','Westmount Rd N','Hagey Blvd','Weber St N'
edges=[]
def edge(name,a,b,*path):
 points=([junctions[a//10]] if a!=None else [])+list(path)+([junctions[b//10]] if b!=None else [])
 edges.append([name,a,b,points])
def chain(name,*index):
 for a,b in zip(index,index[1:]):edge(name,a*10+2,b*10)
edge(U,None,213,[1287,2670],[1300,2620])
edge(U,211,10,[1378,2428],[1452,2235])
edge(U,12,0,[1565,1933],[1604,1820],[1620,1788],[1644,1750],[1677,1710],[1706,1687])
chain(U,0,2,3,4,5)
edge('University Ave E',52,230)
edge('University Ave E',232,None,[3226,930],[3245,920])
edge(C,None,170,[-10,1833],[552,1553])
chain(C,17,6,7,8,9,10)
edge('Columbia St E',102,220)
edge('Columbia St E',222,None,[2885,402],[3118,287])
edge(P,1,63,[1568,1311])
edge(P,61,200,[1412,1010],[1340,854],[1298,760],[1280,710],[1273,660],[1277,616],[1296,570],[1356,440],[1380,380],[1402,339],[1435,311])
edge(L,73,111)
edge(L,113,21)
edge(L,23,151)
edge(A,None,201,[1350,-10],[1403,160])
edge(A,203,81,[1617,503],[1655,575],[1801,851])
edge(A,83,121,[1860,968])
edge(A,123,31)
edge(A,33,161)
edge(A,163,None,[2334,1726],[2453,1873],[2539,2010],[2659,2186],[2768,2346],[2803,2433])
edge(H,None,91,[1422,190],[1471,165],[1605,90],[1633,107],[1662,137],[1726,211],[1935,463],[2031,618])
edge(H,93,131)
edge(H,133,41)
chain(T,11,12)
edge(T,122,130,[2045,1108],[2188,1067])
edge(T,132,140,[2396,1025])
edge('Hickory St E',142,None,[2739,972])
edge(K,None,101,[2484,-14],[2521,200],[2547,382])
edge(K,103,141)
edge(K,143,51)
edge(K,53,None,[2711,1456],[2744,1675],[2791,1965],[2827,2150],[2882,2423])
edge(S,13,150,[1596,2054],[1707,2099],[1743,2103],[1764,2098],[1780,2089],[1855,1997],[1874,1983])
edge(S,152,160)
edge(R,11,192)
edge('North Campus Rd',173,181)
edge(B,171,None,[814,1090],[666,790],[613,708],[543,620],[425,589],[326,555],[287,512],[263,458])
edge(M,None,210,[0,1840],[103,1916],[226,1985],[310,2003],[498,1986],[589,1979],[655,1991],[697,2011],[753,2056],[825,2142],[927,2260],[1025,2355],[1123,2415],[1253,2495])
edge(M,212,None,[1382,2549],[1415,2567],[1457,2603],[1512,2674])
edge(V,None,221,[2180,38],[2397,213],[2484,206],[2548,197],[2600,205],[2646,259])
edge(V,223,231,[3002,869])
edge(V,233,None,[3154,1100],[3240,1242])
def route(parts):
 path=[]
 for k in parts:
  pts=[nodes[i] for i in ways[abs(k)][0]]
  path+=pts if k>0 else pts[::-1]
 return [p for i,p in enumerate(path) if (not i or math.dist(p,path[i-1])>1) and math.dist(p,junctions[18])>20 and math.dist(p,junctions[19])>17]
edge(R,182,191,*route([41169450,1021015928,182752073,182704479,184788096]))
edge(R,180,193,*route([-1583251889,-467027539,-878420647,-24636861,-1583251888]))
data=collections.defaultdict(list)
for k,(ids,t) in ways.items():
 pts=[nodes[i] for i in ids]
 if len(pts)<2:continue
 hw=t.get('highway','')
 lu=t.get('landuse','')
 le=t.get('leisure','')
 nat=t.get('natural','')
 if t.get('building','no')!='no':kind='roof'
 elif nat=='water' or t.get('water'):kind='lake'
 elif t.get('waterway') in ['river','stream','canal']:kind='creek'
 elif le in ('pitch','track','swimming_pool'):kind='field'
 elif le in ('park','garden','recreation_ground') or lu in ('grass','forest','meadow','recreation_ground','village_green') or nat in ('wood','scrub','grassland','wetland'):kind='park'
 elif t.get('amenity')=='parking':kind='lot'
 elif t.get('amenity') in ('university','college','school'):kind='school'
 elif lu in ('commercial','retail','industrial'):kind='urban'
 elif hw in ('footway','steps','path','cycleway','pedestrian'):kind='path'
 elif hw=='service':kind='drive'
 elif hw and hw in 'primary secondary tertiary residential unclassified living_street primary_link secondary_link tertiary_link'.split():kind='road'
 elif t.get('railway') in ('light_rail','rail'):kind='rail'
 else:continue
 data[kind].append(pts)
data['trees']=[nodes[i] for i in trees]
data['edges']=edges
data['junctions']=junctions
data['attribution']='© OpenStreetMap contributors, ODbL 1.0. Simplified local geometry in metres from 43.487 N, 80.558 W.'
print({k:len(v) for k,v in data.items()})
Path('dist/waterloo.js').write_text('// © OpenStreetMap contributors — https://www.openstreetmap.org/copyright (ODbL 1.0)\nexport default '+json.dumps(data,separators=(',',':'))+'\n')
