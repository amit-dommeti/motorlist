"""Ingest public, Atlanta-area Edmunds schema.org Vehicle listings. Python 3.9+, curl."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urljoin
import argparse,collections,html,json,os,re,subprocess,sys,tempfile,time
import rz
from search import RAV4_YEARS
BASE='https://www.edmunds.com/'
def paths():
    # Edmunds lists the first model year separately from the later RZ family.
    yield 'used-2023-lexus-rz-450e-atlanta-ga/', 3
    yield 'used-lexus-rz-450e-atlanta-ga/', 3
    yield 'used-lexus-rz-atlanta-ga/', 6
    yield 'new-lexus-rz-for-sale-atlanta-ga/', 6
    for year in rz.YEARS['450e'][1:]:
        yield f'used-{year}-lexus-rz-atlanta-ga/', 3
    for model in ['lexus-rx','lexus-nx','toyota-rav4-plug-in-hybrid','toyota-rav4']:
        yield f'new-{model}-for-sale-atlanta-ga/', 6 if model.startswith('lexus') else 4
        for year in ([2026,2025,2024,2023] if model.startswith('lexus') else RAV4_YEARS):
            yield f'used-{year}-{model}-atlanta-ga/', 2 if year!=2026 else 3
    for model in ['lexus-rx','lexus-nx']:
        yield f'used-{model}-atlanta-ga/', 6
    for city in ['athens-ga','macon-ga','roswell-ga','chattanooga-tn','lawrenceville-ga']:
        yield f'new-lexus-rz-for-sale-{city}/', 2
        yield f'used-lexus-rz-{city}/', 2
        yield f'used-lexus-rz-450e-{city}/', 2
        for model in ['lexus-rx','lexus-nx','toyota-rav4-plug-in-hybrid','toyota-rav4']:
            yield f'new-{model}-for-sale-{city}/', 2
            if city in ['athens-ga','chattanooga-tn','macon-ga']:
                yield f'used-{model}-{city}/', 2
def getpage(path,cache):
    fp=cache/(path.replace('/','_').replace('?','_')+'.html')
    if fp.exists(): return fp.read_text(errors='replace')
    cmd=['curl','--proto','=https','--proto-redir','=https','-fsSL','--compressed','--connect-timeout','8','--max-time','24',BASE+path]
    r=subprocess.run(cmd,capture_output=True)
    if r.returncode or b'itemCondition' not in r.stdout:
        print('No public inventory',path,r.returncode,file=sys.stderr)
        return ''
    fp.write_bytes(r.stdout)
    return r.stdout.decode('utf8','replace')
def fetch(cache,limit=5,extra=True):
    pp=list(paths())
    if not extra: pp=[(path,count) for path,count in pp if 'atlanta-ga/' in path]
    with ThreadPoolExecutor(max_workers=limit) as pool:
        pathsnow=[p for p,c in pp]
        for page in range(1,7):
            if not pathsnow:break
            print('Getting page',page,'for',len(pathsnow),'sources',file=sys.stderr)
            urls=[p+(f'?pagenumber={page}' if page>1 else '') for p in pathsnow]
            pages=pool.map(lambda path:getpage(path,cache),urls)
            nx=[]
            for p,data in zip(pathsnow,pages):
                maxP=dict(pp)[p]
                offers=re.search(r'"offerCount":(\d+)',data)
                if data and page<maxP and (not offers or int(offers[1])>21*page):nx.append(p)
            pathsnow=nx
def plain(s):
    return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',s))).strip()
def get(pattern,s):
    m=re.search(pattern,s,flags=re.I);return m[1].strip() if m else None
def dollars(v):
    if v:return int(float(str(v).replace(',','')))
def features(s):
    checks={
      r"\bJBL\b":"JBL Premium Audio",
      r"mark\s*levinson":"Mark Levinson",
      r"panoramic (?:view|camera|monitor)|360.degree (?:camera|view)":"360° camera",
      r"panoramic (?:glass |moon|sun)|panorama roof":"Panoramic roof",
      r"head[s\- ]*.?up display|\bHUD\b":"Head-up display",
      r"lane.keeping|lane.departure|lane.tracing":"Lane assistance",
      r"blind.spot":"Blind spot monitor",
      r"adaptiv[e]?[ -]cruise|dynamic radar cruise":"Adaptive cruise",
      r"heated (?:and ventilated )?(?:front )?seats?":"Heated seats",
      r"cooled (?:front )?seat|ventilated (?:front )?seat":"Ventilated seats",
      r"back.?up camera|rear.?view camera":"Backup camera",
      r"leather seats":"Leather seats",
      r"power liftgate":"Power liftgate",
      r"carplay":"Apple CarPlay",
      r"android auto":"Android Auto",
      r"moonroof|sunroof":"Moonroof",
      r"advanced park":"Advanced Park",
      r"navigation":"Navigation",
      r"weather package":"Weather Package",
      r"pre.collision|collision warning":"Collision warning",
      r"wireless charging":"Wireless charging"
    }
    return [v for k,v in checks.items() if re.search(k,s,re.I)]
def graph(s):
    for q in re.findall(r'<script[^>]*type="application/ld\+json"[^>]*>(.+?)</script>',s,re.S):
        try:
            obj=json.loads(q)
            if isinstance(obj,dict):yield from obj.get('@graph',[obj])
        except ValueError: continue
def parse(s):
    cards={}
    for c in s.split('class="clickable-card ')[1:]:
        c=c.split('</details>')[0]
        path=get(r'href="(/[^"]+?/vin/[A-Z\d]{17}/[^"]*)"',c)
        if not path:continue
        vin=path.split('/vin/')[1].split('/')[0]
        cards[vin]=(path,plain(c[c.find('>')+1:]))
    nodes=list(graph(s))
    by_id={x['@id']:x for x in nodes if x.get('@id')}
    for x in nodes:
        if x.get('@type')!='Vehicle': continue
        vin=x.get('vehicleIdentificationNumber');y=int(x.get('vehicleModelDate') or 0);model=x.get('model','')
        if not vin or vin not in cards:continue
        # Both inline and linked JSON-LD can use "RZ 450e" or just "RZ".
        if x.get('manufacturer')=='Lexus' and re.match(r'^\d{4} Lexus RZ\b',x.get('name',''),re.I):
            model='RZ'
        if not ((model in ('RX','NX','RZ') and y>=2023 and x['manufacturer']=='Lexus') or (model in ('RAV4','RAV4 Plug-In Hybrid') and y>=2026 and x['manufacturer']=='Toyota')):continue
        path,card=cards[vin]
        trim=x.get('name','').split(model,1)[-1].strip()
        off=x.get('offers') or {}
        if isinstance(off,list):
            off=by_id.get(off[0].get('@id'),off[0])
        seller=off.get('seller') or {}
        seller=by_id.get(seller.get('@id'),seller)
        add=seller.get('address') or {}
        price=dollars(off.get('price'))
        if not price or price<10000 or 'InStock' not in off.get('availability',''): continue
        city=add.get('addressLocality') or get(r'Located in (.+?)\s*,\s*[A-Z]{2}\s*/',card)
        state=add.get('addressRegion') or get(r'Located in .+?\s*,\s*([A-Z]{2})\s*/',card)
        if not state or not city or state not in ('GA','AL','SC','TN','NC'): continue
        if city=='Gainsville':city='Gainesville'
        condition='New' if 'NewCondition' in x.get('itemCondition','') else 'CPO' if 'Certified Pre-Owned: Yes' in card else 'Used'
        drive={'front wheel drive':'FWD','all wheel drive':'AWD','four wheel drive':'4WD'}.get(x.get('driveWheelConfiguration'))
        image=x.get('image') or ''
        phev='Plug-In' in model or '450h+' in trim
        eng=x.get('vehicleEngine') or {}
        fuel='Plug-in hybrid' if phev else 'Hybrid' if 'hybrid' in eng.get('engineType','') or model=='RAV4' else 'Gas'
        date=get(r'Listed since:\s*(\d\d-\d\d-\d{4})',card)
        if date:date=date[6:]+'-'+date[:5]
        if not trim and not eng.get('engineType'):fuel='Unknown'
        if model=='RZ':
            trim=rz.trim_for(y,trim)
            if not trim:continue
            fuel,drive,phev='Electric',rz.DRIVE[trim.split()[0]],False
        if model.startswith('RAV4'):model='RAV4';trim=trim + (' Plug-in Hybrid' if phev else '')
        row=dict(vin=vin,year=y,model=model,trim=trim,condition=condition,price=price,miles=(x.get('mileageFromOdometer') or {}).get('value'),seller=seller.get('name'),city=city,state=state,
           zip=add.get('postalCode'),address=add.get('streetAddress'),phone=seller.get('telephone'),url=urljoin(BASE,html.unescape(path)),source='Edmunds',color=x.get('color'),interior=x.get('vehicleInteriorColor'),
           drive=drive,stock=x.get('sku'),features=features(card),images=[image] if vin in image else [],fuel=fuel,phev=phev,hp=(eng.get('enginePower') or {}).get('value'),
           mpg=(x.get('fuelEfficiency') or {}).get('value'),listed=date,msrp=dollars(get(r'MSRP\s*\$([\d,]+)',card)),fees=get(r'(Inc\. dealer fees|Fees not disclosed|No additional fees)',card))
        if model=='RZ':
            row.update(rz.wheels(x.get('vehicleConfiguration') or '',row['url']))
        yield {k:v for k,v in row.items() if v is not None}
def collect(cache,allowed=None):
    rows={}
    for f in sorted(cache.glob('*.html'),key=lambda p:('atlanta-ga' not in p.name,len(p.name))):
        if allowed is not None and f not in allowed:continue
        try:parsed=list(parse(f.read_text(errors='ignore')))
        except (AttributeError,KeyError,ValueError,TypeError):continue
        for row in parsed:
            row['observedAt']=datetime.fromtimestamp(f.stat().st_mtime,timezone.utc).isoformat(timespec='seconds')
            if row['vin'] not in rows: rows[row['vin']]=row
    places={
        ('AutoNation Toyota Newnan','Newnan','GA'):('2 Herring Rd','30265'),
        ('Cherokee County Toyota','Canton','GA'):('301 Liberty Blvd','30114'),
        ('CarMax Gainesville Georgia','Gainesville','GA'):('2602 Browns Bridge Rd','30504'),
        ('CarMax Warner Robins','Warner Robins','GA'):('551 S Houston Lake Rd','31088'),
        ('CarMax Columbus','Columbus','GA'):('6463 Veterans Parkway','31909'),
        ('CarMax Athens','Bogart','GA'):('4300 Atlanta Hwy','30622')}
    def key(r):return (r.get('seller'),r['city'],r['state'])
    for row in rows.values():
        if row.get('address') and row.get('zip'):places[key(row)]=(row['address'],row['zip'])
    for row in rows.values():
        if key(row) in places and not row.get('zip'):
            row['address'],row['zip']=places[key(row)]
    return list(rows.values())
def detail_one(row,cache,offline):
    if row['state'] not in ('GA','TN','SC','AL') or row['city'] in {'Savannah','Knoxville','Alcoa','Murfreesboro','Augusta','Charlotte'}:return row
    vin=row['vin']
    dest=cache/(vin+'.html')
    if dest.exists():
        raw=dest.read_text(errors='replace')
    elif offline:return row
    else:
        x=subprocess.run(['curl','--proto','=https','--proto-redir','=https','-fsSL','--compressed','--connect-timeout','8','--max-time','20',row['url']],capture_output=True)
        if x.returncode or vin.encode() not in x.stdout:return row
        raw=x.stdout.decode('utf-8','replace');dest.write_text(raw)
    data=plain(re.sub(r'<script.+?</script>|<style.+?</style>',' ',raw,flags=re.S))
    if 'VIN '+vin not in data:return row
    if re.search('vehicle (is no longer available|has been sold)|listing has expired',data,re.I):return None
    detail=get(r'Stock # .+? Features (.+?) All features',data) or ''
    row['features']=sorted(set(features(detail)+row.get('features',[])))
    img=[html.unescape(url) for url in re.findall(r'<img [^>]*?src="(https://(?:media.ed.edmunds-media.com|www.edmunds.com)/[^"]+)"',raw) if vin in url]
    if img:row['images']=list(dict.fromkeys(img))[:5]
    acc=get(r'(\d+) Accidents?',data)
    owner=get(r'(\d+) Owners?',data)
    if acc:row['accidents']=int(acc)
    if owner:row['owners']=int(owner)
    history=get(r'Vehicle History Report by (.*?) Buy AutoCheck',data) or ''
    warnings=[w for w in ['Lemon reported','Frame damage reported','Salvage title','Rebuilt title','Flood damage reported','Branded title','Odometer discrepancy'] if w.lower() in history.lower()]
    if warnings:
        row['title']=' · '.join(warnings)
        row['historyFlags']=warnings
    elif 'Clean Title' in history:row['title']='Clean'
    if history:row['history']=history
    days=get(r'(\d+) Days? on Edmunds',data)
    if days:row['daysOnMarket']=int(days)
    dp=re.search(r'\$([\d,]+) price (drop|increase)',data)
    if dp: row['priceChange']=(-1 if dp[2]=='drop' else 1)*dollars(dp[1])
    price=dollars(get(r'Total Price Does not include taxes, registration or other government fees. \$([\d,]+)',data))
    if price and price>10000:row['price']=price
    if 'not dealer-verified' in data:row['dealerVerified']=False
    return row
def enrich(rows,cache,workers,offline):
    cache.mkdir(parents=True,exist_ok=True)
    with ThreadPoolExecutor(workers) as pool:
        return [r for r in pool.map(lambda row:detail_one(row,cache,offline),rows) if r]

def dump(rows,output):
    print(len(rows),'items',collections.Counter((r['model'],r['condition']) for r in rows),file=sys.stderr)
    print('VIN photos',sum(bool(r['images']) for r in rows),'PHEVs',sum(r['phev'] for r in rows),file=sys.stderr)
    Path(output).write_text(json.dumps(rows,ensure_ascii=False,indent=1))
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path)
    parser.add_argument('--output',default='edmunds.json')
    parser.add_argument('--workers',type=int,default=5)
    parser.add_argument('--offline',action='store_true')
    parser.add_argument('--metro-only',action='store_true')
    parser.add_argument('--details',action='store_true',help='Collect additional photos, equipment and history from individual pages')
    parser.add_argument('--detail-cache',type=Path)
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        cache=args.cache or Path(tmp); cache.mkdir(parents=True,exist_ok=True)
        if not args.offline:fetch(cache,args.workers,not args.metro_only)
        rows=collect(cache)
        if not rows:raise SystemExit('No data fetched, retaining earlier file.')
        if args.details: rows=enrich(rows,args.detail_cache or cache/'details',args.workers,args.offline)
        dump(rows,args.output)
