import json, math, sys
src = sys.argv[1]; out = sys.argv[2]
d = json.load(open(src))
codes = {'New South Wales':'NSW','Victoria':'VIC','Queensland':'QLD','Western Australia':'WA','South Australia':'SA','Tasmania':'TAS','Australian Capital Territory':'ACT','Northern Territory':'NT','Jervis Bay Territory':'NSW'}
LON0, LAT0, LAT_REF = 112.5, -9.5, math.radians(-27)
K = 1000/ (42*math.cos(LAT_REF))
def proj(lon, lat):
    return ((lon-LON0)*math.cos(LAT_REF)*K, (LAT0-lat)*K)
def perp(p, a, b):
    (x,y),(x1,y1),(x2,y2) = p,a,b
    dx,dy = x2-x1, y2-y1
    if dx==0 and dy==0: return math.hypot(x-x1,y-y1)
    return abs(dy*x-dx*y+x2*y1-y2*x1)/math.hypot(dx,dy)
def dp(pts, eps):
    if len(pts)<3: return pts
    dmax, idx = 0, 0
    for i in range(1,len(pts)-1):
        dd = perp(pts[i], pts[0], pts[-1])
        if dd>dmax: dmax, idx = dd, i
    if dmax>eps:
        return dp(pts[:idx+1],eps)[:-1]+dp(pts[idx:],eps)
    return [pts[0],pts[-1]]
def area(pts):
    return abs(sum(pts[i][0]*pts[i-1][1]-pts[i-1][0]*pts[i][1] for i in range(len(pts))))/2
res = {}
for f in d['features']:
    if f['properties'].get('adm0_a3')!='AUS': continue
    code = codes.get(f['properties']['name'])
    if not code: continue
    g = f['geometry']
    polys = g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    parts = res.setdefault(code, [])
    for poly in polys:
        ring = [proj(*c) for c in poly[0]]
        if area(ring) < (60 if code not in ('ACT',) else 0): continue
        s = dp(ring, 1.1)
        if len(s) < 4: continue
        parts.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x,y in s) + 'Z')
lab = {}
allpts=[]
for code, parts in res.items():
    pass
js = 'export const AUS_PATHS = ' + json.dumps({k:' '.join(v) for k,v in res.items()}, separators=(',',':')) + ';\n'
js += '// Source: Natural Earth 1:50m admin-1 states/provinces (public domain), simplified (Douglas-Peucker) and projected (equirectangular, standard parallel 27S).\n'
open(out,'w').write(js)
print({k:len(v) for k,v in res.items()}, len(js))
