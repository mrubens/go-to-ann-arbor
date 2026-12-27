r"""Measure roof heights in the game’s copy of the public USGS 3DEP survey.

Run build-lidar-roofs.py --fetch-only once to populate the local cache.
The coordinates are game metres, east and south from the city origin.
Example (Tappan/Hill, heights relative to the ground at the front):

python -I Assets/Tools/study-campus-roofs.py 860 710 925 835 \
    --grade 857 738 864 752 --sample 874 717 896 729 \
    --sample 873 738 897 792 --sample 906 737 920 770 \
    --sample 873 797 898 814 --sample 903 791 911 825 \
    --sample 866 820 900 829

Only NumPy is needed. No network requests or changes to game data.
"""
import argparse
from pathlib import Path

import numpy as np


def read_survey(cache, area):
    """Read only single returns and ground points in the study window."""
    west, north, east, south = area
    data = []
    for node in sorted(cache.glob('*.npz')):
        with np.load(node) as p:
            x = p['x']
            ok = (x >= west) & (x < east)
            if not ok.any():
                continue
            z = p['z']
            ok &= (z >= north) & (z < south)
            if not ok.any():
                continue
            # See stage_fetch in build-lidar-roofs.py. This delivery
            # labels the ground, but leaves roof returns unclassified.
            f = p['f']
            ok &= (f & 3) != 0
            data.append((x[ok], z[ok], p['y'][ok], f[ok]))
    if not data:
        raise SystemExit(f'No returns for {area} in {cache}. Check bounds and LiDAR cache.')
    return [np.concatenate(arrays) for arrays in zip(*data)]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    default = Path(__file__).resolve().parents[2] / '.lamp/reference/lidar/nodes'
    parser.add_argument('--cache', type=Path, default=default, help='filtered USGS .npz directory')
    box = ('WEST', 'NORTH', 'EAST', 'SOUTH')
    parser.add_argument('bounds', type=int, nargs=4, metavar='BOUND', help='west north east south')
    parser.add_argument('--grade', type=float, nargs=4, metavar=box, help='choose a patch of ground for the datum')
    parser.add_argument('--sample', type=float, nargs=4, action='append', default=[], metavar=box,
                        help='summarize a roof patch, repeat for separate wings')
    parser.add_argument('--step', type=int, default=5, help='grid size in metres')
    args = parser.parse_args()
    boxes = [args.bounds, args.grade or args.bounds, *args.sample]
    if args.step <= 0 or any(e <= w or s <= n for w, n, e, s in boxes):
        parser.error('All boxes must run NW to SE and the grid spacing must be positive.')
    w, n, e, s = zip(*boxes)
    x, z, y, flags = read_survey(args.cache, (min(w), min(n), max(e), max(s)))

    def inside(left, top, right, bottom):
        return (x >= left) & (z >= top) & (x < right) & (z < bottom)

    ground = y[inside(*boxes[1]) & (flags & 1 != 0)]
    if not len(ground):
        parser.error('No ground returns. Set --grade to a nearby sidewalk or plaza.')
    if np.ptp(np.percentile(ground, [10, 90])) > 1:
        print('Warning: reference ground varies by more than a metre. Try a smaller --grade patch.')
    zero = np.median(ground)
    y -= zero
    roof = ((flags & 3) == 2) & (y >= 2.2)
    print(f'Ground {zero:.2f} m ({len(ground)} returns). Check for trees, mechanicals and later construction.')
    for a in args.sample:
        values = y[inside(*a) & roof]
        if len(values):
            lo, mid, hi = np.percentile(values, (10, 50, 90))
            print(f'{a}: median {mid:.1f} m, p10–p90 {lo:.1f}–{hi:.1f} m, n={len(values)}')
        else:
            print(f'{a}: no roof data')

    west, north, east, south = args.bounds
    step = args.step
    xs = range(west, east, step)
    print('Median height in metres. Each label marks the NW corner of a cell.')
    print('   z/x ' + ''.join(f'{a:5d}' for a in xs))
    for b in range(north, south, step):
        row = []
        for a in xs:
            cell = y[inside(a, b, min(east, a+step), min(south, b+step)) & roof]
            row.append(f'{np.median(cell):5.0f}' if len(cell) >= 3 else '    .')
        print(f'{b:6d} ' + ''.join(row))


if __name__ == '__main__':
    main()
