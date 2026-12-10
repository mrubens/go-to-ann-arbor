# Each house's roof as the USGS 3DEP aerial LiDAR measured it (Washtenaw County 2016, public domain), fitted offline to
# the game's own footprints and written to Web/data/lidar-roofs.bin.gz for houses.js and far-city.js. No points or
# meshes ship: only one 32-bit word per building.
#
# Inputs
#   Web/js/building-geodata.bin.gz  the footprints (NYB1), in REAL_BUILDINGS' order
#   Web/data/roof-shapes.json       OpenStreetMap's tagged roofs, only to score the fits against
#   the point cloud: the Entwine (EPT) copy of USGS_LPC_MI_31Co_Washtenaw_2016_LAS_2019 on the usgs-lidar-public
#   bucket, read node by node over HTTPS and cached, filtered, under <reference>/lidar/ (resumable)
#
# The county's delivery classifies ground (2), noise (7) and leaves everything else unclassified (1): it has no
# buildings class (6). So roof points are the unclassified ones inside the footprint eroded 0.6 m, 2.2 m or more over
# the ground, and single returns only: a pulse that hits a roof comes back once, one through a tree several times. The
# ground under each building is the median of the ground (2) points within 6 m of its footprint's box, in the same
# survey and datum as the roof points.
#
# Output: 'LRF1', uint32 count (= REAL_BUILDINGS.length), then Uint32 per building, 0 = no confident fit, else
#   bits 0-2 shape (1 gabled, 2 hipped, 3 flat, 4 gambrel, 5 half-hipped, 6 skillion), 3-9 ridge direction in the game's
#   (x, z) plane in 1.5 degree steps (0-119), 10-15 pitch tan(theta) in 0.025 steps, 16-23 eave over ground in dm,
#   24-31 rise (peak - eave) in dm. A skillion's pitch takes bits 10-14 (to 0.775), and bit 15 is set when its high
#   side is left of the ridge's direction (cos a, sin a), toward (-sin a, cos a): a ridge angle under 180 can't say it.
#
# Needs numpy, laspy and lazrs (pip install numpy laspy lazrs certifi).
# Run: python -I Assets/Tools/build-lidar-roofs.py <app folder> [<reference folder, default <app>/.lamp/reference>]
#   [--fetch-only] [--threads N]
import gzip, io, json, math, os, struct, sys, time, urllib.request, ssl
from concurrent.futures import ThreadPoolExecutor
import numpy as np

args = [a for a in sys.argv[1:] if not a.startswith('--')]
ROOT = args[0] if args else '.'
REF = args[1] if len(args) > 1 else os.path.join(ROOT, '.lamp/reference')
CACHE = os.path.join(REF, 'lidar')
FETCH_ONLY = '--fetch-only' in sys.argv
THREADS = int(sys.argv[sys.argv.index('--threads') + 1]) if '--threads' in sys.argv else 24

BUCKET = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/USGS_LPC_MI_31Co_Washtenaw_2016_LAS_2019'
LAT0, LON0 = 42.27965, -83.74838
A, E2 = 6378137.0, 6.69437999014e-3
phi = math.radians(LAT0)
KX = math.pi / 180 * A / math.sqrt(1 - E2 * math.sin(phi) ** 2) * math.cos(phi)
KY = math.pi / 180 * A * (1 - E2) / (1 - E2 * math.sin(phi) ** 2) ** 1.5
BX0, BX1, BZ0, BZ1 = -5100, 7300, -5600, 8100  # the box the game's buildings stand in
PAD = 6.0  # metres round each footprint's box kept from the cloud (the ground ring)

try:
    import certifi
    SSL = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    SSL = ssl.create_default_context()


def fetch(url, tries=6):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'lidar-roofs/1.0'})
            return urllib.request.urlopen(req, timeout=120, context=SSL).read()
        except Exception as err:
            if attempt == tries - 1:
                raise
            time.sleep(2 * (attempt + 1))


# --- the footprints (NYB1, as building-geodata.js reads them) --------------------------------------------------------
def load_buildings():
    data = gzip.open(os.path.join(ROOT, 'Web/js/building-geodata.bin.gz')).read()
    magic, mlen, xlen = struct.unpack_from('<III', data, 0)
    assert magic == 0x3142594e, 'not NYB1'
    xs0, zs0 = 12 + mlen, 12 + mlen + xlen
    cur = {'m': 12, 'x': xs0, 'z': zs0}

    def uint(s):
        v = sh = 0
        while True:
            b = data[cur[s]]; cur[s] += 1
            v |= (b & 127) << sh; sh += 7
            if not b & 128:
                return v

    def delta(s):
        v = uint(s)
        return (v >> 1) ^ -(v & 1)

    out = []
    x = z = 0
    for _ in range(uint('m')):
        height, kind = uint('m'), uint('m')
        polys = []
        for _ in range(uint('m')):
            rings = []
            for _ in range(uint('m')):
                ring = []
                for _ in range(uint('m')):
                    x += delta('x'); z += delta('z')
                    ring.append((x * 0.5, z * 0.5))
                rings.append(np.array(ring))
            polys.append(rings)
        out.append({'height': height, 'kind': kind, 'polys': polys})
    assert cur['m'] == xs0 and cur['x'] == zs0 and cur['z'] == len(data), 'NYB1 streams out of step'
    for b in out:
        pts = np.concatenate([p[0] for p in b['polys']])
        b['min'] = pts.min(0); b['max'] = pts.max(0)
    return out


# --- stage 1: the cloud, filtered to the ground and unclassified points near footprints --------------------------------
def to_game(X, Y):
    lon = np.degrees(X / A)
    lat = np.degrees(2 * np.arctan(np.exp(Y / A)) - math.pi / 2)
    return (lon - LON0) * KX, -(lat - LAT0) * KY


def merc(x, z):
    lon, lat = LON0 + x / KX, LAT0 - z / KY
    return A * math.radians(lon), A * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


MASK_RES = 4.0


def footprint_mask(buildings):
    nx, nz = int((BX1 - BX0) / MASK_RES) + 1, int((BZ1 - BZ0) / MASK_RES) + 1
    mask = np.zeros((nz, nx), bool)
    for b in buildings:
        i0, j0 = ((b['min'] - PAD - (BX0, BZ0)) / MASK_RES).astype(int)
        i1, j1 = ((b['max'] + PAD - (BX0, BZ0)) / MASK_RES).astype(int) + 1
        mask[max(0, j0):max(0, j1 + 1), max(0, i0):max(0, i1 + 1)] = True
    sat = np.zeros((nz + 1, nx + 1), np.int64)
    sat[1:, 1:] = mask.cumsum(0).cumsum(1)
    return mask, sat


def stage_fetch(buildings):
    os.makedirs(os.path.join(CACHE, 'nodes'), exist_ok=True)
    ept = json.loads(fetch(BUCKET + '/ept.json'))
    cube = ept['bounds']; W = cube[3] - cube[0]
    mx0, my1 = merc(BX0, BZ0); mx1, my0 = merc(BX1, BZ1)
    mask, sat = footprint_mask(buildings)

    def node_box(key):
        d, x, y, _ = map(int, key.split('-'))
        w = W / 2 ** d
        return cube[0] + x * w, cube[1] + y * w, cube[0] + (x + 1) * w, cube[1] + (y + 1) * w

    def hits(key):
        a, b, c, e = node_box(key)
        if not (a < mx1 and c > mx0 and b < my1 and e > my0):
            return False
        (gx0, gz1), (gx1, gz0) = [tuple(float(v) for v in to_game(np.array(p[0]), np.array(p[1]))) for p in ((a, b), (c, e))]
        i0 = int(np.clip((gx0 - BX0) / MASK_RES, 0, mask.shape[1])); i1 = int(np.clip((gx1 - BX0) / MASK_RES + 1, 0, mask.shape[1]))
        j0 = int(np.clip((gz0 - BZ0) / MASK_RES, 0, mask.shape[0])); j1 = int(np.clip((gz1 - BZ0) / MASK_RES + 1, 0, mask.shape[0]))
        return sat[j1, i1] - sat[j0, i1] - sat[j1, i0] + sat[j0, i0] > 0

    def hierarchy(key):
        path = os.path.join(CACHE, 'hier', key + '.json')
        if not os.path.exists(path):
            os.makedirs(os.path.dirname(path), exist_ok=True)
            body = fetch(f'{BUCKET}/ept-hierarchy/{key}.json')
            open(path + '.part', 'wb').write(body); os.replace(path + '.part', path)
        return json.load(open(path))

    nodes, todo = {}, ['0-0-0-0']
    while todo:
        with ThreadPoolExecutor(THREADS) as ex:
            pages = list(ex.map(hierarchy, todo))
        todo = []
        for page in pages:
            for k, v in page.items():
                if not hits(k):
                    continue
                if v == -1:
                    todo.append(k)
                elif v > 0:
                    nodes[k] = v
    print(f'{len(nodes)} nodes, {sum(nodes.values()) / 1e6:.0f} M points over the footprints', flush=True)

    import laspy
    done = [0, 0]

    def one(key):
        path = os.path.join(CACHE, 'nodes', key + '.npz')
        if os.path.exists(path):
            return
        las = laspy.read(io.BytesIO(fetch(f'{BUCKET}/ept-data/{key}.laz')))
        cls = np.asarray(las.classification)
        keep = (cls == 1) | (cls == 2)
        X, Y, Z = np.asarray(las.x)[keep], np.asarray(las.y)[keep], np.asarray(las.z)[keep]
        rn, nr, cls = np.asarray(las.return_number)[keep], np.asarray(las.number_of_returns)[keep], cls[keep]
        gx, gz = to_game(X, Y)
        i = ((gx - BX0) / MASK_RES).astype(np.int64); j = ((gz - BZ0) / MASK_RES).astype(np.int64)
        ok = (i >= 0) & (j >= 0) & (i < mask.shape[1]) & (j < mask.shape[0])
        ok[ok] = mask[j[ok], i[ok]]
        # flags: bit 0 ground, bit 1 single return, bit 2 last return
        flags = ((cls == 2) | ((nr <= 1) << 1) | ((rn == nr) << 2)).astype(np.uint8)
        np.savez_compressed(path + '.part.npz', x=gx[ok].astype(np.float32), z=gz[ok].astype(np.float32),
                            y=Z[ok].astype(np.float32), f=flags[ok])
        os.replace(path + '.part.npz', path)
        done[0] += 1
        if done[0] % 500 == 0:
            print(f'  {done[0]} nodes read', flush=True)

    keys = sorted(nodes, key=lambda k: -nodes[k])
    with ThreadPoolExecutor(THREADS) as ex:
        for _ in ex.map(one, keys):
            pass
    return keys


def load_cloud(keys):
    xs, zs, ys, fs = [], [], [], []
    for k in keys:
        d = np.load(os.path.join(CACHE, 'nodes', k + '.npz'))
        xs.append(d['x']); zs.append(d['z']); ys.append(d['y']); fs.append(d['f'])
    x, z, y, f = (np.concatenate(a) for a in (xs, zs, ys, fs))
    print(f'{len(x) / 1e6:.1f} M points kept ({(f & 1).sum() / 1e6:.1f} M ground)', flush=True)
    return x, z, y, f


# --- stage 2: the fits ---------------------------------------------------------------------------------------------------
CELL = 8.0


class Grid:
    def __init__(self, x, z, y, f):
        ci = np.floor((x - BX0) / CELL).astype(np.int64); cj = np.floor((z - BZ0) / CELL).astype(np.int64)
        self.nx = int((BX1 - BX0) / CELL) + 2
        key = cj * self.nx + ci
        order = np.argsort(key, kind='stable')
        self.key = key[order]
        self.x, self.z, self.y, self.f = x[order], z[order], y[order], f[order]

    def box(self, x0, z0, x1, z1):
        i0, i1 = int((x0 - BX0) // CELL), int((x1 - BX0) // CELL)
        sl = []
        for j in range(int((z0 - BZ0) // CELL), int((z1 - BZ0) // CELL) + 1):
            a = np.searchsorted(self.key, j * self.nx + i0); b = np.searchsorted(self.key, j * self.nx + i1, 'right')
            if b > a:
                sl.append(np.arange(a, b))
        if not sl:
            return np.zeros(0, np.int64)
        idx = np.concatenate(sl)
        m = (self.x[idx] >= x0) & (self.x[idx] <= x1) & (self.z[idx] >= z0) & (self.z[idx] <= z1)
        return idx[m]


def inside(ring, px, pz):
    # even-odd test of many points against one ring
    res = np.zeros(len(px), bool)
    n = len(ring)
    for k in range(n):
        ax, az = ring[k]; bx, bz = ring[(k + 1) % n]
        c = (az > pz) != (bz > pz)
        with np.errstate(divide='ignore', invalid='ignore'):
            xi = ax + (pz - az) * (bx - ax) / (bz - az)
        res ^= c & (px < xi)
    return res


def edge_dist(ring, px, pz):
    d = np.full(len(px), np.inf)
    n = len(ring)
    for k in range(n):
        ax, az = ring[k]; bx, bz = ring[(k + 1) % n]
        ex, ez = bx - ax, bz - az
        L2 = ex * ex + ez * ez or 1e-9
        t = np.clip(((px - ax) * ex + (pz - az) * ez) / L2, 0, 1)
        d = np.minimum(d, np.hypot(px - ax - t * ex, pz - az - t * ez))
    return d


def in_footprint(b, px, pz):
    m = np.zeros(len(px), bool)
    for rings in b['polys']:
        p = inside(rings[0], px, pz)
        for h in rings[1:]:
            p &= ~inside(h, px, pz)
        m |= p
    return m


def footprint_edge(b, px, pz):
    d = np.full(len(px), np.inf)
    for rings in b['polys']:
        for r in rings:
            d = np.minimum(d, edge_dist(r, px, pz))
    return d


MAX_SLOPE = math.tan(math.radians(65))
THRESH = 0.18


def plane_fit(P):
    # least squares h = a x + b z + c
    M = np.c_[P[:, 0], P[:, 1], np.ones(len(P))]
    sol, *_ = np.linalg.lstsq(M, P[:, 2], rcond=None)
    return sol


def ransac_planes(P, rng, max_planes=4, iters=220):
    left = np.arange(len(P))
    planes = []
    for _ in range(max_planes):
        if len(left) < max(12, 0.06 * len(P)):
            break
        Q = P[left]
        best, best_n = None, 0
        for _ in range(iters):
            s = Q[rng.choice(len(Q), 3, replace=False)]
            M = np.c_[s[:, 0], s[:, 1], np.ones(3)]
            if abs(np.linalg.det(M)) < 1e-3:
                continue
            sol = np.linalg.solve(M, s[:, 2])
            if math.hypot(sol[0], sol[1]) > MAX_SLOPE:
                continue
            n = (np.abs(Q[:, 0] * sol[0] + Q[:, 1] * sol[1] + sol[2] - Q[:, 2]) < THRESH).sum()
            if n > best_n:
                best, best_n = sol, n
        if best is None or best_n < max(10, 0.06 * len(P)):
            break
        inl = np.abs(Q[:, 0] * best[0] + Q[:, 1] * best[1] + best[2] - Q[:, 2]) < THRESH
        sol = plane_fit(Q[inl])  # refine, then take its inliers again
        inl = np.abs(Q[:, 0] * sol[0] + Q[:, 1] * sol[1] + sol[2] - Q[:, 2]) < THRESH
        if inl.sum() < best_n * 0.8:
            sol = best; inl = np.abs(Q[:, 0] * sol[0] + Q[:, 1] * sol[1] + sol[2] - Q[:, 2]) < THRESH
        planes.append({'a': sol[0], 'b': sol[1], 'c': sol[2], 'idx': left[inl]})
        left = left[~inl]
    for p in planes:
        p['slope'] = math.hypot(p['a'], p['b'])
        # the downhill direction in (x, z): -gradient
        p['dir'] = (-p['a'] / p['slope'], -p['b'] / p['slope']) if p['slope'] > 1e-6 else (0.0, 0.0)
        p['share'] = len(p['idx']) / len(P)
    return planes


def classify(P, planes, cover=1.0, fp=None):
    # returns (shape, ridge (dx, dz) unit or None, pitch, explained index set) or None
    if not planes:
        return None
    n = len(P)
    p0 = planes[0]
    if p0['slope'] < 0.12 and p0['share'] >= 0.7:
        r = P[p0['idx'], 2] - (P[p0['idx'], 0] * p0['a'] + P[p0['idx'], 1] * p0['b'] + p0['c'])
        if math.sqrt((r ** 2).mean()) < 0.25:
            return 3, None, 0.0, [p0]
    sloped = [p for p in planes if p['slope'] >= 0.12]
    if p0['slope'] >= 0.12 and p0['share'] >= 0.7:
        # (one slope seen over a roof half seen is as likely a gable's near side)
        if cover < 0.65:
            return None
        # and its points span the footprint across the slope: one side of a gable spans half of it
        if fp is not None:
            d = p0['dir']
            ft = fp[:, 0] * d[0] + fp[:, 1] * d[1]
            pt = P[p0['idx'], 0] * d[0] + P[p0['idx'], 1] * d[1]
            if np.percentile(pt, 98) - np.percentile(pt, 2) < 0.75 * (ft.max() - ft.min() - 1.2):
                return None
        d = p0['dir']
        return 6, (-d[1], d[0]), p0['slope'], [p0]
    # the two largest opposing sloped planes
    best = None
    for i in range(len(sloped)):
        for j in range(i + 1, len(sloped)):
            a, b = sloped[i], sloped[j]
            dot = a['dir'][0] * b['dir'][0] + a['dir'][1] * b['dir'][1]
            if dot < -0.85:
                s = a['share'] + b['share']
                if not best or s > best[0]:
                    best = (s, a, b)
    if not best:
        return None
    _, a, b = best
    # the ridge across their mean downhill direction
    dx, dz = a['dir'][0] - b['dir'][0], a['dir'][1] - b['dir'][1]
    L = math.hypot(dx, dz); dx, dz = dx / L, dz / L
    ridge = (-dz, dx)
    pitch = float(np.median([a['slope'], b['slope']]))
    rest = [p for p in planes if p is not a and p is not b]
    # gambrel: a second opposing pair along the same axis, one pair steep (lower), the other shallow (upper)
    pair2 = None
    for i in range(len(rest)):
        for j in range(i + 1, len(rest)):
            c, d = rest[i], rest[j]
            if c['slope'] < 0.12 or d['slope'] < 0.12:
                continue
            if c['dir'][0] * d['dir'][0] + c['dir'][1] * d['dir'][1] < -0.85 \
                    and abs(c['dir'][0] * dx + c['dir'][1] * dz) > 0.9:
                pair2 = (c, d)
    if pair2:
        c, d = pair2
        lo, hi = sorted([(a['slope'] + b['slope']) / 2, (c['slope'] + d['slope']) / 2])
        # the steep pair lies outside (lower), the shallow pair within (higher): on both sides
        steep, shallow = ((a, b), (c, d)) if (a['slope'] + b['slope']) > (c['slope'] + d['slope']) else ((c, d), (a, b))
        hs = np.mean([P[p['idx'], 2].mean() for p in steep]); hh = np.mean([P[p['idx'], 2].mean() for p in shallow])
        if hi > lo * 1.6 and hi > 0.7 and lo < 0.7 and hh > hs + 0.5 and min(s['share'] for s in steep + shallow) > 0.06:
            return 4, ridge, float(np.median([a['slope'], b['slope'], c['slope'], d['slope']])), [a, b, c, d]
    # hipped: 1-2 end planes at right angles to the main pair, each at least 8% of the points
    ends = [p for p in rest if p['slope'] >= 0.12 and p['share'] >= 0.08
            and abs(p['dir'][0] * dx + p['dir'][1] * dz) < 0.35]
    # A hip end stands alone at an end of the main pair's ridge, sloping down away from it and up to the ridge: a
    # cross gable's or a wing's planes come in a facing pair, or slope back toward the middle, or stop below it
    rx, rz = ridge
    along = lambda p: P[p['idx'], 0] * rx + P[p['idx'], 1] * rz
    main_t = np.concatenate([along(a), along(b)])
    t_lo, t_hi = np.percentile(main_t, 2), np.percentile(main_t, 98)
    mid, half_len = (t_lo + t_hi) / 2, max(0.5, (t_hi - t_lo) / 2)
    peak_main = max(np.percentile(P[a['idx'], 2], 98), np.percentile(P[b['idx'], 2], 98))
    hips = []
    for e in ends:
        te, se = float(np.median(along(e))) - mid, e['dir'][0] * rx + e['dir'][1] * rz
        if te * se <= 0 or abs(te) < 0.35 * half_len:
            continue
        if np.percentile(P[e['idx'], 2], 98) < peak_main - 0.6:
            continue
        if any(o is not e and o['slope'] >= 0.12 and o['dir'][0] * e['dir'][0] + o['dir'][1] * e['dir'][1] < -0.85
               and abs(float(np.median(along(o))) - mid - te) < 2.5 for o in planes):
            continue
        hips.append(e)
    if len(hips) == 2 and (float(np.median(along(hips[0]))) - mid) * (float(np.median(along(hips[1]))) - mid) > 0:
        hips = hips[:1]
    if hips:
        # (a short hip at the top of a gable end, over a 'jerkinhead', is a half-hip: its plane stays high)
        eave_main = min(P[a['idx'], 2].min(), P[b['idx'], 2].min())
        top = P[:, 2].max()
        half = all(P[e['idx'], 2].min() > eave_main + 0.45 * (top - eave_main) for e in hips)
        return (5 if half else 2), ridge, pitch, [a, b] + hips
    return 1, ridge, pitch, [a, b]


def fit(b, grid, rng):
    x0, z0 = b['min'] - PAD; x1, z1 = b['max'] + PAD
    idx = grid.box(x0, z0, x1, z1)
    if len(idx) == 0:
        return 0, 'sparse'
    px, pz, py, pf = grid.x[idx], grid.z[idx], grid.y[idx], grid.f[idx]
    ground = (pf & 1) == 1
    inside_fp = in_footprint(b, px, pz)
    gsel = ground & ~inside_fp
    if gsel.sum() < 6:
        return 0, 'ground'
    g0 = float(np.median(py[gsel]))
    roof = ~ground & inside_fp & ((pf & 2) == 2)
    roof &= py - g0 >= 2.2
    dist = footprint_edge(b, px, pz)
    roof &= dist >= 0.6
    r = np.nonzero(roof)[0]
    if len(r) < 25:
        return 0, 'sparse'
    # coverage: the share of the eroded footprint's 1 m cells that hold a point
    cand = inside_fp & (dist >= 0.6)
    cells = lambda m: len(set(zip(np.floor(px[m]).astype(int), np.floor(pz[m]).astype(int))))
    area_cells = max(1, footprint_area_cells(b))
    cover = cells(roof) / area_cells
    if cover < 0.4:
        return 0, 'sparse'
    # trees: share of all non-ground returns over the footprint that came back several times
    multi = inside_fp & ~ground & ((pf & 2) == 0) & (py - g0 >= 2.2)
    if multi.sum() > 0.35 * (multi.sum() + len(r)):
        return 0, 'trees'
    cx, cz = float(px[r].mean()), float(pz[r].mean())
    P = np.c_[px[r] - cx, pz[r] - cz, py[r] - g0].astype(np.float64)
    planes = ransac_planes(P, rng)
    fp = np.concatenate([rings[0] for rings in b['polys']]) - (cx, cz)
    res = classify(P, planes, cover, fp)
    if not res:
        return 0, 'model'
    shape, ridge, pitch, used = res
    expl = np.concatenate([p['idx'] for p in used])
    explained = len(np.unique(expl)) / len(P)
    resid = np.concatenate([np.abs(P[p['idx'], 0] * p['a'] + P[p['idx'], 1] * p['b'] + p['c'] - P[p['idx'], 2]) for p in used])
    if explained < 0.65 or np.median(resid) >= 0.22:
        return 0, 'model'
    rmse = float(np.sqrt((resid ** 2).mean()))
    # heights: the eave from the points along the walls, the peak from the top
    edge = dist[r]
    near = edge <= np.percentile(edge, 25)
    eave = float(np.percentile(P[near, 2], 17.5)) if shape != 3 else float(np.median(P[:, 2]))
    peak = float(np.percentile(P[:, 2], 98))
    rise = max(0.0, peak - eave) if shape != 3 else 0.0
    ang = 0
    if ridge:
        ang = math.degrees(math.atan2(ridge[1], ridge[0])) % 180
    steps = min(63, int(round(pitch / 0.025)))
    if shape == 6:
        # a skillion: pitch in 5 bits, bit 15 set when its uphill side is left of the ridge, (-sin, cos)
        a = math.radians(round(ang / 1.5) * 1.5)
        dx, dz = used[0]['dir']
        steps = min(31, steps) | ((-dx * -math.sin(a) + -dz * math.cos(a)) > 0) << 5
    word = (shape & 7) | (int(round(ang / 1.5)) % 120) << 3 | steps << 10 \
        | min(255, max(1, int(round(eave * 10)))) << 16 | min(255, int(round(rise * 10))) << 24
    return word, ('fit', shape, rmse)


def footprint_area_cells(b):
    # 1 m cells of the eroded footprint
    xs = np.arange(math.floor(b['min'][0]), math.ceil(b['max'][0])) + 0.5
    zs = np.arange(math.floor(b['min'][1]), math.ceil(b['max'][1])) + 0.5
    gx, gz = np.meshgrid(xs, zs)
    gx, gz = gx.ravel(), gz.ravel()
    m = in_footprint(b, gx, gz)
    m[m] = footprint_edge(b, gx[m], gz[m]) >= 0.6
    return int(m.sum())


def ring_contains(b, x, z):
    return bool(in_footprint(b, np.array([x]), np.array([z]))[0])


GRID = BUILDINGS = None


def fit_range(rows):
    out = []
    for i in rows:
        b = BUILDINGS[i]
        rng = np.random.default_rng(1000 + i)  # (the same fit each run, whatever the order)
        if not (b['max'][0] > BX0 and b['min'][0] < BX1 and b['max'][1] > BZ0 and b['min'][1] < BZ1):
            out.append((i, 0, 'outside'))
            continue
        w, info = fit(b, GRID, rng)
        out.append((i, w, info))
    return out


def main():
    buildings = load_buildings()
    print(len(buildings), 'buildings', flush=True)
    keys = stage_fetch(buildings)
    if FETCH_ONLY:
        return
    global GRID, BUILDINGS
    GRID, BUILDINGS = Grid(*load_cloud(keys)), buildings
    words = np.zeros(len(buildings), np.uint32)
    why, rmses, n_shape = {}, [], {}
    t = time.time()
    import multiprocessing as mp
    chunks = [range(i, min(i + 250, len(buildings))) for i in range(0, len(buildings), 250)]
    with mp.get_context('fork').Pool(os.cpu_count()) as pool:
        for n, part in enumerate(pool.imap_unordered(fit_range, chunks)):
            for i, w, info in part:
                words[i] = w
                if w:
                    n_shape[info[1]] = n_shape.get(info[1], 0) + 1
                    rmses.append(info[2])
                else:
                    why[info] = why.get(info, 0) + 1
            if n % 20 == 0:
                print(f'  {(n + 1) * 250} / {len(buildings)}  {time.time() - t:.0f} s', flush=True)

    names = {1: 'gabled', 2: 'hipped', 3: 'flat', 4: 'gambrel', 5: 'half-hipped', 6: 'skillion'}
    total = len(buildings); fitted = int((words > 0).sum())
    print(f'\n{fitted} of {total} fitted ({100 * fitted / total:.1f}%), uncertain {total - fitted}: '
          + ', '.join(f'{k} {v}' for k, v in sorted(why.items(), key=lambda kv: -kv[1])))
    for s in sorted(n_shape):
        print(f'  {names[s]:12s} {n_shape[s]:6d}  {100 * n_shape[s] / total:5.1f}%')
    print(f'median plane RMSE {np.median(rmses):.3f} m')

    # against OpenStreetMap's tagged roofs
    tags = json.load(open(os.path.join(ROOT, 'Web/data/roof-shapes.json')))
    cellmap = {}
    for i, b in enumerate(buildings):
        for cx in range(int(b['min'][0] // 20), int(b['max'][0] // 20) + 1):
            for cz in range(int(b['min'][1] // 20), int(b['max'][1] // 20) + 1):
                cellmap.setdefault((cx, cz), []).append(i)
    conf = {}
    hits = agree = 0
    for k in range(0, len(tags) - 2, 3):
        x, z, s = tags[k], tags[k + 1], tags[k + 2]
        for i in cellmap.get((int(x // 20), int(z // 20)), []):
            if ring_contains(buildings[i], x, z):
                w = int(words[i])
                if w:
                    got = w & 7
                    hits += 1
                    # (hipped and pyramidal are one tag; half-hipped reads as gabled or hipped by mappers)
                    ok = got == s or (s == 5 and got in (1, 2)) or (got == 5 and s in (1, 2))
                    agree += ok
                    conf[(s, got)] = conf.get((s, got), 0) + 1
                break
    print(f'OSM tagged roofs: {len(tags) // 3}, with a fit {hits}, agreeing {agree} ({100 * agree / max(1, hits):.1f}%)')
    for s in sorted({k[0] for k in conf}):
        row = ', '.join(f'{names[g]} {conf[(s, g)]}' for g in sorted(names) if (s, g) in conf)
        print(f'  tagged {names[s]:12s} -> {row}')

    out = os.path.join(ROOT, 'Web/data/lidar-roofs.bin.gz')
    body = b'LRF1' + struct.pack('<I', total) + words.astype('<u4').tobytes()
    with gzip.open(out, 'wb', 9) as f:
        f.write(body)
    print('wrote', out, os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()
