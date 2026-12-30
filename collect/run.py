"""Build a public Atlanta marketplace inventory from public listing HTML.

python3 collect/run.py --workdir /tmp/motorlist-public
Retry with the same workdir within six hours to fill gaps. --pack-only reads
only the local public cache and prior data. No login, cookies or API keys.
"""
import argparse
import collections
import datetime as dt
import gzip
import json
import os
import re
import statistics
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse

import autolist
import assemble
import cars
import edmunds
import history
import refresh_resellers as resellers
import rz
import search
import vehicle_history

OUTPUT = Path(__file__).resolve().parents[1] / 'data/atlanta.json.gz'
PUBLIC = 'https://raw.githubusercontent.com/amit-dommeti/motorlist/main/data/atlanta.json.gz'
UTC = dt.timezone.utc
CACHE_HOURS = 6
SOURCES = ('Cars.com', 'Edmunds', 'CarMax', 'Carvana', 'Autotrader')
BAD_IMAGE = re.compile(r'stock[-_ ]?(?:images?|photos?|pictures?)|/stock/|generic|render|placeholder|no[-_]?image|coming[-_]?soon|default|chrome[-_]?data|izmo|evox', re.I)


def stamp(path):
    return dt.datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat(timespec='seconds')


def current(path):
    return path.is_file() and -60 <= time.time() - path.stat().st_mtime < CACHE_HOURS * 3600


def read_public(url, timeout=18):
    # -q disables user curl configuration, including any default credentials.
    result = subprocess.run(['curl', '-q', '--proto', '=https', '--proto-redir', '=https',
        '-fsSL', '--compressed', '--connect-timeout', '18', '--max-time', str(timeout),
        '--max-filesize', '16000000', url], capture_output=True)
    return result.stdout if not result.returncode else b''


def read_previous(args):
    if args.output.exists():
        blob = args.output.read_bytes()
    elif args.pack_only or args.bootstrap:
        return {}
    else:
        blob = read_public(PUBLIC) or read_public(PUBLIC)
        if not blob:
            raise SystemExit('Cannot read previous public snapshot. Supply a local copy, or --bootstrap only on first deployment.')
    previous = json.loads(gzip.decompress(blob))
    if not previous.get('cars') or not previous.get('updated'):
        raise SystemExit('Invalid previous snapshot. Leaving it untouched.')
    return previous


def cars_metadata(html):
    try:
        return json.loads(html.split('id="CarsWeb.SearchController.index">', 1)[1].split('</script>', 1)[0])['srp_results']['metadata']
    except (IndexError, KeyError, TypeError, ValueError):
        return {}


def ed_path(slug):
    return Path('edcache') / (slug.replace('/', '_').replace('?', '_') + '.html')


def parse_store(name, url, html):
    return list((resellers.carvana if name.startswith('van') else resellers.carmax)(html, url))


def cached_public(task):
    """Retain only successful public HTML responses, never error or challenge pages."""
    path, url, check = task
    try:
        if current(path):
            html = path.read_text(errors='replace')
            if check(html):
                return True
        body = read_public(url, 30)
        if not body or not check(body.decode('utf-8','replace')):
            return False
        path.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
            tmp.write(body)
        os.replace(tmp.name, path)
        return True
    except (ValueError, KeyError, TypeError, AttributeError, IndexError):
        return False


def cars_task(model, page):
    def check(html):
        meta = cars_metadata(html)
        return meta.get('page') == page and 'data-vehicle-details="' in html
    return (Path(f'{model}-{page}'), search.page_url(model, page), check)


def ed_task(slug):
    return (ed_path(slug), edmunds.BASE + slug, lambda html: 'itemCondition' in html)


def reseller_task(name, url):
    def check(html):
        parse_store(name, url, html)
        return True
    return (Path('resellers')/(name + '.html'), url, check)


def trader_search():
    models = {'toyota/rav4': search.RAV4_YEARS, 'lexus/nx': (2026,2025,2024,2023), 'lexus/rx': (2026,2025,2024,2023)}
    models.update({'lexus/rz-'+badge: years for badge, years in rz.YEARS.items()})
    for model, years in models.items():
        for year in map(str, years):
            yield (model, year, 0), Path('public-'+model.replace('/','')+year+'-0'), (
                f'https://www.autotrader.com/cars-for-sale/{year}/{model}/atlanta-ga')


def known_flags():
    path = OUTPUT.parent / 'history-flags.json'
    return json.loads(path.read_text()) if path.exists() else {}


def history_targets(listings):
    """Prioritize checking unusually low used asks. This is not a deal rating."""
    groups = collections.defaultdict(list)
    for row in vehicle_history.apply_flags(assemble.assemble([listings]), known_flags()):
        if row['condition'] != 'New' and row.get('miles') is not None and not row.get('risk'):
            groups[tuple(row.get(k) for k in ('year','model','trim','fuel','drive','condition'))].append(row)
    candidates = []
    for group in groups.values():
        for row in group:
            prices = [other['price'] for other in group if other['vin'] != row['vin']
                      and abs(other['miles'] - row['miles']) <= 15000]
            if len(prices) >= 3:
                discount = 1 - row['price'] / statistics.median(prices)
                if discount >= .05:
                    candidates.append((discount, row))
    return [row for _, row in sorted(candidates, key=lambda x: -x[0])]


def download(workers, detail_count):
    with ThreadPoolExecutor(workers) as pool:
        def batch(label, tasks, retry=False):
            tasks = list(tasks)
            missing = [task for task, ok in zip(tasks, pool.map(cached_public, tasks)) if not ok]
            if retry and missing:
                missing = [task for task, ok in zip(missing, pool.map(cached_public, missing)) if not ok]
            print(label, len(tasks)-len(missing), '/', len(tasks), flush=True)
            return {task[0] for task in missing}

        first = [cars_task(m,1) for m in search.models]
        missing = batch('Cars.com searches', first, True)
        pages = []
        for model,(path,_,_) in zip(search.models,first):
            if path in missing:
                continue
            total = int(cars_metadata(path.read_text(errors='replace'))['total_pages'])
            pages.extend(cars_task(model,n) for n in range(2,min(total,60)+1))
        batch('Cars.com additional pages', pages, True)
        ed_sources = dict(edmunds.paths())
        for page in range(1,7):
            if not ed_sources:
                break
            tasks = [ed_task(slug + (f'?pagenumber={page}' if page > 1 else '')) for slug in ed_sources]
            missing = batch('Edmunds page ' + str(page), tasks)
            follow = {}
            for (slug,limit),(path,_,_) in zip(ed_sources.items(), tasks):
                if path in missing or page >= limit:
                    continue
                count = re.search(r'"offerCount":(\d+)', path.read_text(errors='replace'))
                if not count or int(count[1]) > 21 * page:
                    follow[slug] = limit
            ed_sources = follow
        batch('Autotrader', [(path,url,lambda html:'vehicleIdentificationNumber' in html)
                               for _,path,url in trader_search()])
        for prefix, name in [('max','CarMax'),('van','Carvana')]:
            jobs = [reseller_task(key,url) for key,url in resellers.urls() if key.startswith(prefix)]
            batch(name, jobs)
        cv = [r for r in read_marketplace() if r['source']=='Carvana']
        batch('Carvana VIN pages', [(Path('resellers')/('detail-'+r['vin']+'.html'),r['url'],
                 lambda s: 'vehicleDetails' in s or 'Similar Cars | Carvana' in s) for r in cv])
        if detail_count:
            # Hold a few slots per model for equipment, certification and history.
            _, _, listings = cars_pages()
            groups = []
            for model in ['RAV4','RX','NX','RZ']:
                group = [c for c in listings if c['model']==model]
                group.sort(key=lambda c: (not c['phev'], c['price']))
                if group:
                    groups.append(group)
            # Keep at least half of the VIN lookups for existing equipment checks.
            targets = history_targets(listings)[:detail_count // 2]
            seen = {r['vin'] for r in targets}
            targets.extend(g[i] for i in range(detail_count) for g in groups
                           if i < len(g) and g[i]['vin'] not in seen)
            batch('Cars.com VIN pages', [(Path('vin-pages')/r['vin'],r['url'],
                  lambda s,v=r['vin']: v in s and 'basics-entry' in s) for r in targets[:detail_count]])


def read_marketplace():
    # Also accept fresh outputs produced by the standalone public parsers.
    records = {}
    for path, providers in [(Path('carvana.json'), {'CarMax', 'Carvana'}), (Path('autotrader.json'), {'Autotrader'})]:
        if not current(path):
            continue
        try:
            for row in json.loads(path.read_bytes()):
                if row.get('source') in providers:
                    row['observedAt'] = stamp(path)
                    records[row['vin']] = row
        except (ValueError, KeyError, TypeError, AttributeError):
            continue
    for name, url in resellers.urls():
        path = Path('resellers') / (name + '.html')
        if not current(path):
            continue
        try:
            for row in parse_store(name, url, path.read_text(errors='replace')):
                row['observedAt'] = stamp(path)
                records.setdefault(row['vin'], row)
        except (ValueError, KeyError, TypeError, IndexError, AttributeError):
            continue
    for item, path, _ in trader_search():
        if current(path):
            for row in autolist.listings(item, html=path.read_text(errors='replace')):
                row['observedAt'] = stamp(path)
                records.setdefault(row['vin'], row)
    for vin, row in list(records.items()):
        if row['source'] == 'Carvana':
            path = Path('resellers') / ('detail-'+vin+'.html')
            if current(path):
                if not resellers.carvana_detail(row, html=path.read_text(errors='replace')):
                    del records[vin]
                else:
                    row['observedAt'] = stamp(path)
    return list(records.values())


def cars_pages():
    allowed = set()
    missing = []
    for model in search.models:
        page = total = 1
        while page <= total:
            path = Path(f'{model}-{page}')
            text = path.read_text(errors='replace') if current(path) else ''
            meta = cars_metadata(text)
            if meta.get('page') == page and 'data-vehicle-details="' in text:
                if page == 1:
                    total = min(60, int(meta['total_pages']))
                allowed.add(str(path))
            else:
                missing.append(str(path))
            page += 1
    print(f'Cars.com: {len(allowed)} pages. Missing: {missing}', flush=True)
    return allowed, missing, cars.getrows(allowed)


def read_inventory():
    allowed, missing, listings = cars_pages()
    for row in listings:
        for folder in ('details','vin-pages'):
            detail = Path(folder) / row['vin']
            if current(detail):
                cars.enrich(row, offline=True, fp=detail)
                break
    cache = Path('edcache')
    ed_files = {p for p in cache.glob('*.html') if current(p)}
    ed_rows = edmunds.collect(cache, ed_files)
    live = assemble.assemble([read_marketplace(), ed_rows, listings])
    for row in live:
        row.update(checkedAt=row['observedAt'], sourceAgeDays=0, priceStatus='advertised',
                   availability='Check availability', trackerStatus='unconfirmed')
        if row.get('audio') and not row.get('audioEvidence'):
            row['audioEvidence'] = f"{row['source']} listing for this VIN names {row['audio']}."
    missing_queries = {
        'Cars.com': len(missing),
        'Edmunds': sum(ed_path(slug) not in ed_files for slug, _ in edmunds.paths()),
        'Autotrader': sum(not current(path) or 'vehicleIdentificationNumber' not in path.read_text(errors='replace')
                          for _, path, _ in trader_search()),
    }
    for name, prefix in [('CarMax', 'max'), ('Carvana', 'van')]:
        missing_queries[name] = sum(not current(Path('resellers')/(key+'.html'))
                                    for key, _ in resellers.urls() if key.startswith(prefix))
    return live, {'carsPages':len(allowed), 'missingCarsPages':missing, 'edmundsPages':len(ed_files),
                  'uncachedQueries':missing_queries}


def clean_images(rows):
    # Require vendor gallery or VIN-specific URLs. Drop shared placeholders
    # even if the vendor's asset filename doesn't identify them as stock.
    def acceptable(url, vin):
        if not isinstance(url, str) or not url.startswith('https://') or BAD_IMAGE.search(url):
            return False
        host = urlparse(url).hostname or ''
        if host == 'platform.cstatic-images.com':
            return '/in/v2/' in url
        if host.endswith(('.carvana.com', '.carmax.com', '.carvanastatic.com', '.carvana.io')):
            return True
        return vin in url.upper()

    owners = collections.defaultdict(set)
    for row in rows:
        for url in row.get('images', []):
            if acceptable(url, row['vin']):
                owners[url.split('?')[0]].add(row['vin'])
    for row in rows:
        row['images'] = [u for u in row.get('images', []) if acceptable(u, row['vin'])
                         and len(owners[u.split('?')[0]]) == 1][:9]


def package(previous, live, coverage):
    count = collections.Counter(r['source'] for r in live)
    old = previous.get('cars', [])
    before = collections.Counter(r['source'] for r in old)
    if len(live) < max(50, len(old) * .5) or not {'RAV4','NX','RX'}.issubset(r['model'] for r in live):
        raise SystemExit('Coverage too small. Retaining previous snapshot.')
    stamp_now = max(r['observedAt'] for r in live)
    now = history._time(stamp_now)
    if previous and now <= history._time(previous['updated']):
        raise SystemExit('No newer observation. Retaining previous snapshot.')
    partial = {s for s in SOURCES if not count[s] or count[s] < before[s] * .8}
    partial.update(s for s,n in coverage.get('uncachedQueries',{}).items() if n)
    if coverage['missingCarsPages']:
        partial.add('Cars.com')
    vin_set = {r['vin'] for r in live}
    retained = []
    for row in old:
        if row['vin'] in vin_set or row['source'] not in partial:
            continue
        observed = row.get('observedAt') or row.get('checkedAt') or previous['updated']
        if now - history._time(observed) > dt.timedelta(days=3):
            continue
        retained.append(dict(row, observedAt=observed, checkedAt=observed, stale=True,
            availability='Older listing · recheck seller', trackerStatus='unconfirmed'))
    # Do not erase an earlier damage/title warning when the next scan only
    # retrieves price data. Open recall status can change after service.
    prior = {r['vin']: r for r in old}
    for row in live:
        previous_risk = vehicle_history.warning(prior.get(row['vin'], {}))
        if previous_risk and previous_risk != 'Open recall' and not row.get('risk'):
            vehicle_history.flag(row, previous_risk)
    rows = sorted(vehicle_history.apply_flags(live + retained, known_flags()), key=lambda r: r['vin'])
    clean_images(rows)
    fresh = collections.Counter(r['source'] for r in rows if not r.get('stale'))
    coverage.update(fresh=dict(fresh), partial=sorted(partial), carried=len(rows)-sum(fresh.values()))
    result = history.enrich(previous, {'updated':stamp_now, 'cars':rows, 'coverage':coverage})
    for row in rows:
        if (not re.fullmatch('[A-HJ-NPR-Z0-9]{17}', row['vin']) or
            not (14000 <= row['price'] <= 145000 and 0 <= row['distance'] <= 150)
            or row['source'] not in SOURCES or not row['url'].startswith('https://')
            or row['priceHistory'][-1][1:] != [row['price'],row['source']]
            or not row.get('city') or not row.get('state')):
            raise ValueError('Invalid listing ' + row['vin'])
    return result


def publish(data, path):
    blob = gzip.compress(json.dumps(data, ensure_ascii=False, separators=(',',':'), allow_nan=False).encode(), mtime=0)
    if json.loads(gzip.decompress(blob)) != data:
        raise ValueError('Snapshot round-trip verification failed')
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(blob)
    os.chmod(tmp.name, 0o644)
    os.replace(tmp.name, path)
    print(path, len(blob), 'bytes', len(data['cars']), 'VINs', data['coverage'], flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workdir', type=Path)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    parser.add_argument('--pack-only', action='store_true')
    parser.add_argument('--bootstrap', action='store_true')
    parser.add_argument('--details',type=int,default=60,help='Maximum additional Cars.com VIN detail pages')
    parser.add_argument('--workers', type=int, choices=range(1,7), default=4)
    args = parser.parse_args()
    if args.pack_only and not args.workdir:
        parser.error('--pack-only needs a public cache --workdir')
    args.output = args.output.resolve()
    previous = read_previous(args)
    with tempfile.TemporaryDirectory() as scratch:
        work = args.workdir or Path(scratch)
        work.mkdir(parents=True, exist_ok=True)
        original = Path.cwd()
        try:
            os.chdir(work)
            if not args.pack_only:
                download(args.workers, max(0,args.details))
            publish(package(previous, *read_inventory()), args.output)
        finally:
            os.chdir(original)


if __name__ == '__main__':
    main()
