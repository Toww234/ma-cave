import json, math, collections, sys
SRC='/home/claude/gregoiredavid/france-geojson/departements.geojson'
REG={
 'Champagne':['51','10','02'], 'Alsace':['67','68'], 'Bourgogne':['89','21','71'], 'Beaujolais':['69'], 'Jura':['39'],
 'Savoie':['73','74','01'], 'Vallée du Rhône':['26','07','84','42','30'], 'Provence':['13','83','04','06'],
 'Languedoc':['34','11'], 'Roussillon':['66'], 'Sud-Ouest':['24','46','81','82','31','32','40','64','65','47'],
 'Bordeaux':['33'], 'Charentes':['16','17'], 'Loire':['44','49','37','41','18','58','85','79','86','45'], 'Corse':['2A','2B'],
}
dep2reg={d:r for r,ds in REG.items() for d in ds}
d=json.load(open(SRC))
C=math.cos(math.radians(46.5)); W=340
lon0,lon1,lat0,lat1=-5.2,9.6,41.3,51.15
sx=W/((lon1-lon0)*C)
def proj(lon,lat): return ((lon-lon0)*C*sx, (lat1-lat)*sx)
key=lambda p:(round(p[0],5),round(p[1],5))
gedge=collections.Counter(); redge=collections.defaultdict(collections.Counter)
for f in d['features']:
    code=f['properties']['code']; g=f['geometry']
    polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    for poly in polys:
        for ring in poly:
            pts=[key(p) for p in ring]
            for a,b in zip(pts,pts[1:]):
                if a==b: continue
                e=(a,b) if a<b else (b,a)
                gedge[e]+=1
                if code in dep2reg: redge[dep2reg[code]][e]+=1
print('edges',len(gedge),'single',sum(1 for v in gedge.values() if v==1),'double',sum(1 for v in gedge.values() if v==2),'more',sum(1 for v in gedge.values() if v>2),file=sys.stderr)
def chain(edges):
    adj=collections.defaultdict(list)
    for a,b in edges: adj[a].append(b); adj[b].append(a)
    used=set(); rings=[]
    for a,b in edges:
        e=(a,b) if a<b else (b,a)
        if e in used: continue
        used.add(e); ring=[a,b]; cur=b; prev=a
        while True:
            nxt=None
            for n in adj[cur]:
                ee=(cur,n) if cur<n else (n,cur)
                if ee not in used: nxt=n; used.add(ee); break
            if nxt is None: break
            ring.append(nxt); cur=nxt
            if nxt==ring[0]: break
        rings.append(ring)
    return rings
def dp(pts,tol):
    if len(pts)<3: return pts
    a,b=pts[0],pts[-1]
    dx,dy=b[0]-a[0],b[1]-a[1]; L=math.hypot(dx,dy) or 1e-9
    i,md=0,-1
    for k in range(1,len(pts)-1):
        p=pts[k]; dd=abs(dy*p[0]-dx*p[1]+b[0]*a[1]-b[1]*a[0])/L if (dx or dy) else math.hypot(p[0]-a[0],p[1]-a[1])
        if dd>md: i,md=k,dd
    if md>tol: return dp(pts[:i+1],tol)[:-1]+dp(pts[i:],tol)
    return [a,b]
def area(pts): return abs(sum(x1*y2-x2*y1 for (x1,y1),(x2,y2) in zip(pts,pts[1:]+pts[:1])))/2
def topath(rings,tol=0.45,minarea=2.0,closed=True):
    out=[]
    for r in rings:
        P=[proj(*p) for p in r]
        if closed and len(P)>3 and area(P)<minarea: continue
        if closed and P[0]==P[-1]:
            m=len(P)//2; S=dp(P[:m+1],tol)[:-1]+dp(P[m:],tol)
        else: S=dp(P,tol)
        if len(S)<2: continue
        out.append('M'+'L'.join('%.1f %.1f'%p for p in S)+('Z' if closed and r[0]==r[-1] else ''))
    return ''.join(out)
france=topath(chain([e for e,v in gedge.items() if v==1]))
regions={}
fills=collections.defaultdict(list)
for f in d['features']:
    code=f['properties']['code']
    if code not in dep2reg: continue
    g=f['geometry']; polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    for poly in polys: fills[dep2reg[code]].append([key(p) for p in poly[0]])
for r,cnt in redge.items():
    regions[r]={'fill':topath(fills[r],tol=0.5,minarea=3.0),'border':topath(chain([e for e,v in cnt.items() if v==1]),closed=False)}
# centres (moyenne pondérée simple des points du contour) : on les fixe à la main plus bas si besoin
H=(lat1-lat0)*sx
out={'w':W,'h':round(H,1),'france':france,'regions':regions}
json.dump(out,open('/home/claude/mapgen/map.json','w'),ensure_ascii=False)
print('sizes',len(france),sum(len(v['fill'])+len(v['border']) for v in regions.values()),file=sys.stderr)
# centre de chaque région : centroïde pondéré de ses départements
cent=collections.defaultdict(lambda:[0,0,0])
for f in d['features']:
    code=f['properties']['code']
    if code not in dep2reg: continue
    g=f['geometry']; polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    for poly in polys:
        P=[proj(*p) for p in poly[0]]
        A=0;cx=0;cy=0
        for (x1,y1),(x2,y2) in zip(P,P[1:]+P[:1]):
            c=x1*y2-x2*y1; A+=c; cx+=(x1+x2)*c; cy+=(y1+y2)*c
        if abs(A)<1e-9: continue
        A/=2; cx/=(6*A); cy/=(6*A); a=abs(A)
        t=cent[dep2reg[code]]; t[0]+=cx*a; t[1]+=cy*a; t[2]+=a
out['centers']={r:[round(v[0]/v[2],1),round(v[1]/v[2],1)] for r,v in cent.items()}
json.dump(out,open('/home/claude/mapgen/map.json','w'),ensure_ascii=False)
print(out['centers'],file=sys.stderr)
