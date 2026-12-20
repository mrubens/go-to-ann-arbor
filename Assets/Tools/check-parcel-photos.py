# Checks build-building-looks.py's City Assessor parcel photos (--parcel-photos) on a small made-up town, with no
# network and no keys: photos matched by PIN (any punctuation, an _1 after it), by house number and street, and by a
# --pin-map table (CSV and JSON); Apex floor plan sketches skipped; a parcel's photo given to its main building, never
# its garage or a smaller outbuilding; what --dry-run plans to ask; and --pack's version 2: a parcel photo's answers
# before a street photo's, field by field, and the extra number's fields read back without touching the code's bits.
# Then houses.js reads version 1 and 2 alike (node Assets/Tools/check-house-looks-v2.mjs).
#
# Run: .lamp/reference/venv/bin/python -I Assets/Tools/check-parcel-photos.py
import gzip, json, math, os, shutil, struct, subprocess, sys, tempfile

import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import Polygon

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(os.path.dirname(HERE))
SCRIPT = os.path.join(HERE, 'build-building-looks.py')

# the build's frame (build-annarbor.py)
LAT0, LON0 = 42.27965, -83.74838
A, E2 = 6378137.0, 6.69437999014e-3
phi = math.radians(LAT0)
KX = math.pi / 180 * A / math.sqrt(1 - E2 * math.sin(phi) ** 2) * math.cos(phi)
KY = math.pi / 180 * A * (1 - E2) / (1 - E2 * math.sin(phi) ** 2) ** 1.5
lonlat = lambda x, z: (LON0 + x / KX, LAT0 - z / KY)

fails = []


def check(ok, what):
    print(('  ok   ' if ok else '  FAIL ') + what)
    if not ok:
        fails.append(what)


def rect(x0, z0, x1, z1):
    return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]


def varint(v, out):
    while True:
        b = v & 127
        v >>= 7
        out.append(b | (128 if v else 0))
        if not v:
            return


def write_buildings(path, buildings):
    """Web/js/building-geodata.bin.gz (NYB1): [(height, kind, ring)], rings in metres."""
    meta, xs, zs = bytearray(), bytearray(), bytearray()
    varint(len(buildings), meta)
    x = z = 0
    for h, kind, ring in buildings:
        for v in (h, kind, 1, 1, len(ring)):
            varint(v, meta)
        for px, pz in ring:
            ix, iz = round(px * 2), round(pz * 2)
            for d, out in ((ix - x, xs), (iz - z, zs)):
                varint(d * 2 if d >= 0 else -d * 2 - 1, out)
            x, z = ix, iz
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with gzip.open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'NYB1', len(meta), len(xs)) + bytes(meta) + bytes(xs) + bytes(zs))


def key_of(ring):
    p = Polygon(ring).representative_point()
    return f'{round(p.x, 1):.1f},{round(p.y, 1):.1f}'


def photo(path, seed):
    rng = np.random.default_rng(seed)
    a = np.zeros((300, 400, 3), np.uint8)
    a[:150] = (120, 160, 210)  # sky
    a[150:] = (rng.integers(60, 200), rng.integers(60, 200), rng.integers(60, 200))  # walls
    a = np.clip(a.astype(int) + rng.integers(-20, 20, a.shape), 0, 255).astype(np.uint8)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray(a).save(path)


def sketch(path):
    im = Image.new('RGB', (600, 450), 'white')
    d = ImageDraw.Draw(im)
    d.rectangle((60, 60, 420, 380), outline='black', width=3)
    d.line((240, 60, 240, 380), fill='black', width=2)
    d.rectangle((420, 150, 540, 300), outline='black', width=3)
    d.text((100, 200), '24 x 30  LIVING', fill='black')
    im.save(path)


def run(root, cache, *extra):
    env = {k: v for k, v in os.environ.items() if k not in ('TYPESAFE_API_KEY', 'MAPILLARY_TOKEN')}
    r = subprocess.run([sys.executable, '-I', SCRIPT, root, '--cache', cache, '--keys', os.path.join(cache, 'no-keys'),
                        *extra], capture_output=True, text=True, env=env)
    if r.returncode:
        print(r.stdout[-3000:], r.stderr[-3000:])
    return r


tmp = tempfile.mkdtemp(prefix='parcel-photos-')
try:
    root, cache = os.path.join(tmp, 'app'), os.path.join(tmp, 'cache')
    os.makedirs(os.path.join(root, 'Web/data'))
    os.makedirs(os.path.join(cache, 'parcels'))
    os.makedirs(os.path.join(cache, 'looks'))
    json.dump([], open(os.path.join(root, 'Web/data/roof-shapes.json'), 'w'))
    json.dump({'landuse': []}, open(os.path.join(root, 'Web/data/districts.json'), 'w'))
    json.dump({'elements': []}, open(os.path.join(cache, 'osm.json'), 'w'))

    # the town: 918 Hutchins with its house, a carriage house and a garage; 920 Hutchins; 100 N and 100 S Main; and a
    # parcel only a --pin-map names
    house, carriage, garage = rect(5, 5, 17, 15), rect(25, 5, 34, 13), rect(25, 25, 31, 31)
    b920, main_n, main_s, mapped = rect(55, 5, 65, 15), rect(105, 5, 115, 15), rect(105, 55, 115, 65), rect(155, 5, 165, 15)
    write_buildings(os.path.join(root, 'Web/js/building-geodata.bin.gz'), [
        (8, 1, garage), (5, 1, carriage), (8, 1, house), (7, 1, b920), (7, 1, main_n), (7, 1, main_s), (7, 1, mapped)])
    parcels = [
        ('09-09-32-209-018', 918, '', 'HUTCHINS AVE', rect(0, 0, 40, 40), 1915, '2 STORY, C-BC'),
        ('09-09-32-209-019', 920, '', 'HUTCHINS AVE', rect(50, 0, 90, 40), 1920, '1 1/2 ST'),
        ('09-09-29-100-001', 100, 'N', 'MAIN ST', rect(100, 0, 140, 40), 1900, '2 STORY'),
        ('09-09-29-100-002', 100, 'S', 'MAIN ST', rect(100, 50, 140, 90), 1900, '2 STORY'),
        ('09-09-32-209-020', 5, '', 'ELSEWHERE DR', rect(150, 0, 190, 40), 1950, 'RANCH'),
    ]
    json.dump({'type': 'FeatureCollection', 'features': [{
        'type': 'Feature', 'geometry': {'type': 'Polygon', 'coordinates': [[lonlat(x, z) for x, z in ring + ring[:1]]]},
        'properties': {'PIN': pin, 'PRPANUMB': num, 'PRPADIR': d, 'PRPASTRT': st, 'yearbuilt': yb, 'resStyle': style,
                       'LANDUSE': 'Single Family', 'HDC': ''}}
        for pin, num, d, st, ring, yb, style in parcels]}, open(os.path.join(cache, 'parcels/aa_parcels.geojson'), 'w'))
    K = {n: key_of(r) for n, r in (('house', house), ('carriage', carriage), ('garage', garage), ('920', b920),
                                    ('n', main_n), ('s', main_s), ('mapped', mapped))}

    photos = os.path.join(tmp, 'parcel-photos')
    for i, name in enumerate(['09-09-32-209-018.jpg', 'more/090932209018_1.jpg', '918-hutchins.jpg', '920_hutchins_ave.jpg',
                              '100-main.jpg', '100-n-main-st.jpg', 'IMG_0042.jpg', 'IMG_0043.JPEG', 'nobody.jpg']):
        photo(os.path.join(photos, name), i)
    sketch(os.path.join(photos, 'IMG_9001.png'))  # (found by its look)
    photo(os.path.join(photos, '09-09-32-209-018_sketch.jpg'), 99)  # (by its name)
    open(os.path.join(tmp, 'pins.csv'), 'w').write('Photo,PIN\nIMG_0042.jpg,09-09-32-209-020\n')
    json.dump({'IMG_0043.JPEG': '090932209019'}, open(os.path.join(tmp, 'pins.json'), 'w'))

    # answers already there: 918 has a street photo only, 920 a parcel photo with every question, 100 N one from
    # before the newer questions
    def entry(key, *tries):
        return json.dumps({'key': key, 'kind': 'house', 'area': 'x', 'tries': list(tries)}) + '\n'

    ch = lambda c, p=0.9: {'type': 'choice', 'choice': c, 'confidence': p}
    nl = lambda v: {'type': 'noul', 'noul': v}
    street = {'image': '1', 'answers': {'visible': nl(0.9), 'material': ch('brick'), 'color': ch('red'), 'porch': nl(0.1),
                                        'roof': ch('gabled')}}
    answers = os.path.join(cache, 'looks/answers.jsonl')
    open(answers, 'w').write(
        entry(K['house'], street)
        + entry(K['920'], {'source': 'assessor', 'image': '920_hutchins_ave.jpg', 'answers': {
            'visible': nl(0.9), 'material': ch('stucco'), 'trim_color': ch('white')}})
        + entry(K['n'], {'source': 'assessor', 'image': '100-n-main-st.jpg', 'answers': {
            'visible': nl(0.9), 'material': ch('stucco')}}))

    print('matching, sketches and the plan (--dry-run, no keys):')
    rep = os.path.join(tmp, 'report.json')
    r = run(root, cache, '--parcel-photos', photos, '--pin-map', os.path.join(tmp, 'pins.csv'), '--dry-run',
            '--classify', '--pack', '--report', rep)
    check(r.returncode == 0, 'runs without MAPILLARY_TOKEN or TYPESAFE_API_KEY')
    got = json.load(open(rep))['parcel_photos']
    by = {m['key']: m for m in got['buildings_matched']}
    check(got['photos'] == 11, f"finds all 11 photos, upper case and in folders ({got['photos']})")
    check(sorted(got['sketch_files']) == ['09-09-32-209-018_sketch.jpg', 'IMG_9001.png'],
          f"skips the sketches by name and by look, keeps the photos ({got['sketch_files']})")
    check(by.get(K['house'], {}).get('photos') == ['09-09-32-209-018.jpg', '918-hutchins.jpg', 'more/090932209018_1.jpg'],
          f"09-09-32-209-018.jpg, 090932209018_1.jpg and 918-hutchins.jpg are all 918 Hutchins's ({by.get(K['house'])})")
    check(K['garage'] not in by and K['carriage'] not in by, "918 Hutchins's photos go to its house, not its garage or carriage house")
    check(by.get(K['920'], {}).get('photos') == ['920_hutchins_ave.jpg'], '920_hutchins_ave.jpg matches 920 HUTCHINS AVE')
    check(by.get(K['n'], {}).get('photos') == ['100-n-main-st.jpg'], '100-n-main-st.jpg matches 100 N MAIN ST')
    check(got['ambiguous_files'] == ['100-main.jpg'], f"100-main.jpg is ambiguous, N or S ({got['ambiguous_files']})")
    check(by.get(K['mapped'], {}).get('how') == ['pin-map'], 'the CSV --pin-map finds IMG_0042.jpg its parcel')
    check(sorted(got['unmatched_files']) == ['IMG_0043.JPEG', 'nobody.jpg'], f"leaves the rest unmatched ({got['unmatched_files']})")
    check(by.get(K['house'], {}).get('address') == '918 HUTCHINS AVE' and by[K['house']]['pin'] == '09-09-32-209-018',
          'reports address and PIN')
    check(by[K['house']]['plan'] == 'ask', 'a house with only a street photo is asked about')
    check(by[K['920']]['plan'].startswith('skip'), 'a house its parcel photo already answered is skipped')
    check(by[K['n']]['plan'] == 'ask', 'a house answered before the newer questions is asked again')
    check(open(answers).read().count('\n') == 3 and not os.path.exists(os.path.join(root, 'Web/data/building-looks.json')),
          '--dry-run writes nothing')
    r = run(root, cache, '--parcel-photos', photos, '--pin-map', os.path.join(tmp, 'pins.json'), '--dry-run',
            '--force-assessor', '--report', rep)
    got = json.load(open(rep))['parcel_photos']
    by = {m['key']: m for m in got['buildings_matched']}
    check(by.get(K['920'], {}).get('photos') == ['920_hutchins_ave.jpg', 'IMG_0043.JPEG'],
          'the JSON --pin-map adds IMG_0043.JPEG to 920 Hutchins')
    check(by[K['920']]['plan'] == 'ask', '--force-assessor asks again')

    print('packing (version 2):')
    full = {'visible': nl(0.9), 'material': ch('clapboard'), 'color': ch('white'), 'roof': ch('cant_tell'),
            'porch': nl(0.9), 'shutters': nl(0.1), 'dormers': nl(0.9), 'trim_color': ch('gray'),
            'accent_color': ch('maroon'), 'roof_color': ch('black'), 'porch_style': ch('full'),
            'dormer_style': ch('shed'), 'chimney': ch('exterior'), 'front_gable': nl(0.9),
            'secondary_material': ch('brick')}
    plain = {k: v for k, v in full.items() if k in ('visible', 'material', 'color', 'roof', 'porch', 'shutters', 'dormers')}
    open(answers, 'w').write(
        # 918: a street photo, then its parcel photo (which can't tell its roof)
        entry(K['house'], street, {'source': 'assessor', 'image': 'a.jpg', 'answers': full})
        # 920: a street photo, then a parcel photo that doesn't show it
        + entry(K['920'], {'image': '2', 'answers': {'visible': nl(0.8), 'material': ch('stucco'), 'color': ch('cream')}},
                {'source': 'assessor', 'image': 'b.jpg', 'answers': {'visible': nl(0.2)}})
        # 100 N and 100 S: the same answers, only 100 N's with the newer questions
        + entry(K['n'], {'source': 'assessor', 'image': 'c.jpg', 'answers': full})
        + entry(K['s'], {'source': 'assessor', 'image': 'd.jpg', 'answers': plain}))
    out = os.path.join(tmp, 'looks.json')
    r = run(root, cache, '--parcel-photos', photos, '--pack', '--out', out)
    check(r.returncode == 0, '--parcel-photos --pack runs without keys')
    d = json.load(open(out))
    check(d['v'] == 2 and len(d['houses']) % 4 == 0, 'version 2, four numbers a house')
    H = {f"{d['houses'][i]:.1f},{d['houses'][i + 1]:.1f}": (d['houses'][i + 2], d['houses'][i + 3])
         for i in range(0, len(d['houses']), 4)}
    code, extra = H[K['house']]
    check(code & 7 == 1 and code >> 3 & 63 == 1, 'the parcel photo wins: white clapboard (SIDING[0]), not red brick')
    check(code >> 15 & 7 == 1, 'where it said cant_tell (the roof), the street photo\'s gabled roof')
    check(code >> 9 & 3 == 2 and code >> 11 & 3 == 1 and code >> 13 & 3 == 2, 'porch, no shutters, dormers')
    check(code >> 18 & 7 == 3 and code >> 21 & 127 == (1915 - 1800) // 2, "the assessor's two storeys and 1915")
    fields = {'trim': extra & 15, 'accent': extra >> 4 & 15, 'shingles': extra >> 8 & 7, 'porch_style': extra >> 11 & 3,
              'dormer_style': extra >> 13 & 3, 'chimney': extra >> 15 & 3, 'front_gable': extra >> 17 & 3}
    want = {'trim': 8, 'accent': 8, 'shingles': 6, 'porch_style': 2, 'dormer_style': 2, 'chimney': 3, 'front_gable': 2}
    check(fields == want, f'every extra field reads back at its largest ({fields})')
    check(extra >> 19 == 0, 'nothing past bit 18 of the extra')
    c920, e920 = H[K['920']]
    check(c920 & 7 == 4 and e920 == 0, "920: a parcel photo that doesn't show it leaves the street photo's stucco")
    cn, en = H[K['n']]
    cs, es = H[K['s']]
    check(cn == cs and en and not es, "the newer questions change only the extra, never the code's bits 0-27")
    check(H[K['mapped']][1] == 0 and H[K['mapped']][0] >> 21, 'a house with only the assessor keeps its year, extra 0')

    # Partial-visibility assessor photo (e.g., street tree in yard, visible=0.19) with split-vote material/color:
    # should pack confident fields & nearby-shade color clusters while still rejecting cant_tell / uniform spreads.
    tree_blocked = {
        'visible': nl(0.19),
        'material': {'type': 'choice', 'choice': 'brick', 'confidence': 0.44,
                     'probabilities': {'brick': 0.53, 'clapboard': 0.46, 'cant_tell': 0.0}},
        'color': {'type': 'choice', 'choice': 'red', 'confidence': 0.35,
                  'probabilities': {'red': 0.38, 'brown': 0.22, 'light_brown': 0.09, 'dark_red': 0.08, 'cant_tell': 0.01}},
        'trim_color': {'type': 'choice', 'choice': 'white', 'confidence': 0.21,
                       'probabilities': {'white': 0.30, 'cream': 0.22, 'gray': 0.21, 'tan': 0.15, 'dark_green': 0.12, 'cant_tell': 0.0}},
        'accent_color': {'type': 'choice', 'choice': 'cant_tell', 'confidence': 0.78,
                         'probabilities': {'red': 0.02, 'cant_tell': 0.80}},
        'roof_color': {'type': 'choice', 'choice': 'light_gray', 'confidence': 0.72,
                       'probabilities': {'light_gray': 0.76, 'charcoal': 0.12, 'brown': 0.10, 'cant_tell': 0.0}},
        'chimney': ch('exterior', 0.67),
        'porch': nl(0.15), 'shutters': nl(0.08), 'dormers': nl(0.16), 'roof': ch('gabled', 0.54)
    }
    uniform_color = {'type': 'choice', 'choice': 'red', 'confidence': 0.2,
                     'probabilities': {'red': 0.25, 'navy': 0.25, 'yellow': 0.25, 'white': 0.25, 'cant_tell': 0.0}}
    open(answers, 'w').write(
        entry(K['house'], {'source': 'assessor', 'image': 'tree.jpg', 'answers': tree_blocked})
        + entry(K['920'], {'source': 'assessor', 'image': 'confuse.jpg', 'answers': {
            'visible': nl(0.8), 'material': ch('clapboard', 0.9), 'color': uniform_color}}))
    r = run(root, cache, '--parcel-photos', photos, '--pack', '--out', out)
    check(r.returncode == 0, 'packs tree-partially-blocked assessor photo and split-vote colors')
    d = json.load(open(out))
    H = {f"{d['houses'][i]:.1f},{d['houses'][i + 1]:.1f}": (d['houses'][i + 2], d['houses'][i + 3])
         for i in range(0, len(d['houses']), 4)}
    c_tb, e_tb = H[K['house']]
    check(c_tb & 7 == 2 and (c_tb >> 3 & 63) > 0, 'tree-blocked assessor photo packs mixed brick + warm red-brown cluster color')
    check((e_tb & 15) == 1 and (e_tb >> 4 & 15) == 0 and (e_tb >> 8 & 7) == 3 and (e_tb >> 15 & 3) == 3,
          'tree-blocked assessor photo packs white trim, skips cant_tell door, keeps light_gray roof and exterior chimney')
    c_unif, _ = H[K['920']]
    check((c_unif & 7) == 1 and (c_unif >> 3 & 63) == 0, 'uniform unrelated color split is still rejected')

    print('asking (--classify, with Jev answered here: nothing leaves this computer):')
    open(answers, 'w').write('')
    fake = os.path.join(tmp, 'fake_jev.py')
    open(fake, 'w').write('''
import io, json, runpy, sys, urllib.request
asked = []
def urlopen(req, timeout=None):
    assert req.full_url == 'https://api.typesafe.ai/v1/systemone', req.full_url
    body = json.loads(req.data)
    asked.append(body)
    assert body['state']['about'].startswith('An assessor front-elevation photo')
    qs = body['questions']
    # the first photo of 918 Hutchins doesn't show it; every other does
    vis = 0.2 if len(asked) == 1 and qs.get('trim_color') else 0.9
    ans = {q: ({'type': 'noul', 'noul': vis if q == 'visible' else 0.9} if v['type'] == 'noul' else
               {'type': 'choice', 'choice': [c for c in v['criteria'] if c != 'cant_tell'][-1], 'confidence': 0.8})
           for q, v in qs.items()}
    class R(io.BytesIO):
        def __enter__(self): return self
        def __exit__(self, *a): pass
    return R(json.dumps({'model': 'jev-test', 'answers': ans, 'usage': {'input_tokens': 1000}}).encode())
urllib.request.urlopen = urlopen
sys.argv = sys.argv[1:]
try:
    runpy.run_path(sys.argv[0], run_name='__main__')
finally:
    print('JEV ASKED', len(asked), json.dumps(sorted(asked[0]['questions'])) if asked else '')
''')
    env = {**{k: v for k, v in os.environ.items() if k != 'MAPILLARY_TOKEN'}, 'TYPESAFE_API_KEY': 'test-not-a-key'}
    r = subprocess.run([sys.executable, '-I', fake, SCRIPT, root, '--cache', cache, '--keys', os.path.join(cache, 'no'),
                        '--parcel-photos', photos, '--classify', '--pack', '--out', out, '--workers', '1'],
                       capture_output=True, text=True, env=env)
    if r.returncode:
        print(r.stdout[-3000:], r.stderr[-3000:])
    check(r.returncode == 0, '--classify runs with only TYPESAFE_API_KEY')
    lines = [json.loads(l) for l in open(answers) if l.strip()]
    e918 = next((e for e in lines if e['key'] == K['house']), None)
    check(e918 and [t['image'] for t in e918['tries']] == ['09-09-32-209-018.jpg', '918-hutchins.jpg']
          and all(t['source'] == 'assessor' for t in e918['tries']),
          'tries the next photo when the first does not show the house, each kept as an assessor try')
    check(e918 and set(e918['tries'][0]['answers']) == {'visible'} and 'trim_color' in e918['tries'][1]['answers'],
          'keeps only visibility for the photo that missed, every answer for the one that showed it')
    check('JEV ASKED 4' in r.stdout and 'secondary_material' in r.stdout and 'chimney' in r.stdout,
          f"asks once a photo (918 twice, 920 and 100 N once), the new questions with the old ({r.stdout.strip().splitlines()[-1][:120]})")
    check('918 HUTCHINS AVE (09-09-32-209-018)' in r.stdout and 'trim gray' in r.stdout and 'tokens' in r.stdout,
          'prints each house: address, PIN, what was seen, tokens')
    d = json.load(open(out))
    H = {f"{d['houses'][i]:.1f},{d['houses'][i + 1]:.1f}": d['houses'][i + 3] for i in range(0, len(d['houses']), 4)}
    check(H.get(K['house'], 0) & 15 == 8, "packs the house's new answers")
finally:
    shutil.rmtree(tmp, ignore_errors=True)

print('houses.js, versions 1 and 2:')
r = subprocess.run(['node', os.path.join(HERE, 'check-house-looks-v2.mjs')], capture_output=True, text=True, cwd=APP)
check(r.returncode == 0, (r.stdout.strip() or r.stderr.strip()[-600:]))
if fails:
    raise SystemExit(f'{len(fails)} failed')
print('parcel photos checked')
