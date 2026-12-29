"""Atlanta inventory from the publicly listed cars on CarMax and Carvana.
Run python3 refresh_resellers.py carvana.json. No account or package required.
A Carvana city and distance refer to the verified pickup point, never a car's warehouse.
"""
import os, re, json, sys, math, concurrent.futures, subprocess, pathlib
from collections import Counter
import rz
from search import RAV4_YEARS
MAX_PAGE=12
RAV4_SEARCHES=[f'toyota/rav4/{year}' for year in RAV4_YEARS]
SEARCHES=['lexus','lexus/nx-350','lexus/nx-250','lexus/nx-350h','lexus/rx-350','lexus/rx-350h','lexus/rx-500h','lexus/plug-in-hybrid',*RAV4_SEARCHES,'toyota/rav4/plug-in-hybrid']
CITIES=['chattanooga+tn','macon+ga','columbus+ga','greenville+sc','augusta+ga','athens+ga','kennesaw+ga','birmingham+al','huntsville+al']
GEO={'Atlanta GA':(33.749,-84.388),'Athens GA':(33.9519,-83.3576),'Kennesaw GA':(34.0234,-84.6155),'Norcross GA':(33.9412,-84.2135),'Lithia Springs GA':(33.794,-84.6605),'Buford GA':(34.1207,-84.0044),'Stockbridge GA':(33.5443,-84.2338),'Roswell GA':(34.0232,-84.3616),'Gainesville GA':(34.2979,-83.8241),'Savannah GA':(32.08,-81.09),'Augusta GA':(33.4735,-82.0105),'Greenville SC':(34.8526,-82.3940),'Warner Robins GA':(32.6130,-83.6242),'Macon GA':(32.8407,-83.6324),'Columbus GA':(32.461,-84.988),'Chattanooga TN':(35.0456,-85.3097),'Montgomery AL':(32.3668,-86.3),'Birmingham AL':(33.5186,-86.8104),'Hoover AL':(33.4054,-86.8114),'Huntsville AL':(34.73,-86.586),'Marietta GA':(33.953,-84.549),'Fayetteville GA':(33.4487,-84.4549)}
def eligible(v):
    year,make,m=v.get('year'),v.get('make'),v.get('model','').split(' ')[0]
    correct=(make=='Lexus' and m in ('NX','RX','RZ') and year>=2023) or (make=='Toyota' and m=='RAV4' and year>=2026)
    return correct and re.fullmatch(r'[A-HJ-NPR-Z0-9]{17}',v.get('vin','')) and v.get('mileage') is not None
def base(v):
    model=v['model'].split(' ')[0]
    trim=(v.get('model','')[len(model):]+' '+(v.get('trim') or '')).strip()
    trim=re.sub(r'^(NX|RX|RAV4|RZ) ','',trim)
    trim=re.sub(r'(\d+h\+)(\w)',r'\1 \2',trim)
    return dict(year=v['year'],model=model,trim=trim,vin=v['vin'],stock=str(v['stockNumber']),miles=v['mileage'],condition='Used',interior=v.get('interiorColor'),color=v.get('exteriorColor')or v.get('color'))
def carmax(html,url):
    match=re.search(r'const cars\s*=\s*(\[.*?\]);',html,re.S)
    if not match: raise ValueError('No CarMax results block')
    for v in json.loads(match[1]):
        if not eligible(v) or not v.get('isSaleable') or v.get('isReserved') or v.get('isComingSoon') or not v.get('basePrice'):continue
        city,state=v['storeCity'],v['stateAbbreviation']
        point=GEO.get(city+' '+state)
        if not point:continue
        a,b=map(math.radians,point)
        x,y=math.radians(33.75),math.radians(-84.39)
        if math.acos(math.sin(a)*math.sin(x)+math.cos(a)*math.cos(x)*math.cos(b-y))*3958.8>150:continue
        trim=v.get('trim')or ''
        features=list(dict.fromkeys((v.get('packages') or []) + (v.get('highlightedFeatures') or '').split(',')+(v.get('features')or[])))
        drive={'All Wheel Drive':'AWD','Front Wheel Drive':'FWD','Four Wheel Drive':'4WD'}.get(v.get('driveTrain'),v.get('driveTrain'))
        yield dict(**base(v),price=int(v['basePrice']),seller='CarMax '+v['storeName'],city=city,state=state,lat=point[0],lng=point[1],source='CarMax',url='https://www.carmax.com/car/'+str(v['stockNumber']),drive=drive,features=[s for s in features if s],images=[v['heroImageUrl']] if v.get('heroImageUrl') else [],evidenceURL=url)
def carvana(html,url):
    # Public server-rendered search result JSON, including pickup eligibility.
    plain=html.replace('\\"','"').replace('\\\\','\\')
    marker='"vehicles":[{"stockNumber":'
    if marker not in plain:raise ValueError('No Carvana search page inventory')
    results=json.JSONDecoder().raw_decode(plain[plain.index(marker)+11:])[0]
    info=json.JSONDecoder().raw_decode(plain.split('"userDeliveryInfo":',1)[1])[0]
    pickup=info.get('pickupAddress')or{}
    if not info.get('isPickupAllowed')or info.get('city')!='Atlanta'or pickup.get('zip5')!='30363' or pickup.get('line1')!='166 16th Street NW':raise ValueError('Atlanta pickup location not confirmed')
    for v in results:
        if not eligible(v) or v.get('vehiclePurchaseType')!='Purchasable' or v.get('isPurchasePending') or v.get('vehicleLockType') or not v.get('price',{}).get('total'):continue
        if (v.get('earliestLocalLocation')or{}).get('locationId')!=136:continue
        images=[v[k]for k in ['standardizedHero','entireDashImageUrl','passengerSeatImageUrl','infotainmentImageUrl','steeringImageUrl','backSeatImageUrl','trunkImageUrl'] if v.get(k)and v[k].startswith('https://')]
        tags=[item.get('tagName')for item in v.get('vehicleTags',[])if item.get('tagName')and item.get('tagCategoryId')!=1]
        yield dict(**base(v),price=int(v['price']['total']),seller='Carvana · Atlanta pickup',city='Atlanta',state='GA',lat=33.7899,lng=-84.3923,pickupOnly=True,shipping=v.get('transportCost'),address='166 16th Street NW, Atlanta, GA 30363',url='https://www.carvana.com/vehicle/'+str(v['vehicleId']),source='Carvana',features=tags,images=images,evidenceURL=url)
def urls():
    for badge in rz.YEARS:
        yield 'max-lexus-rz-'+badge,'https://www.carmax.com/cars/lexus/rz-'+badge+'?location=atlanta+ga'
    yield 'van-lexus-rz','https://www.carvana.com/cars/lexus-rz-in-atlanta-ga'
    yield 'max-atlanta','https://www.carmax.com/cars/lexus?location=atlanta+ga'
    for c in SEARCHES[1:]: yield 'max-'+c.replace('/','-'),'https://www.carmax.com/cars/'+c+'?location=atlanta+ga'
    for city in CITIES:
        for c in ['lexus',*RAV4_SEARCHES]:yield 'max-'+city+'-'+c.replace('/','-'),'https://www.carmax.com/cars/'+c+'?location='+city
    for tag,slug,count in [('nx','lexus-nx',10),('rx','lexus-rx',13),('toyota-rav4','toyota-rav4',MAX_PAGE),('lexus-rx-hybrid-in-atlanta-ga','lexus-rx-hybrid',1)]:
        for page in range(1,count+1):yield ('van-toyota-rav4-in-atlanta-ga' if tag=='toyota-rav4' and page==1 else 'van-'+tag+('-'+str(page)if count>1 else '')),'https://www.carvana.com/cars/'+slug+'-in-atlanta-ga'+('?page='+str(page)if page>1 else '')
def fetch(pair):
    key,url=pair
    try:
        if os.environ.get('RESELLER_CACHE'):
            path=pathlib.Path(os.environ['RESELLER_CACHE'])/(key+'.html')
            if not path.is_file():return []
            h=path.read_text()
        else:
            h=subprocess.check_output(['curl','--fail','--silent','--show-error','--compressed','--location','--max-time','30',url],text=True)
        return list((carvana if key.startswith('van')else carmax)(h,url))
    except Exception as e:
        print(f'{url} unavailable: {str(e)[:160]}',file=sys.stderr)
        return []
def carvana_detail(record,html=None):
    """Verify availability, installed options and source city on the exact linked vehicle."""
    try:
        if html is not None:
            h=html
        elif os.environ.get('RESELLER_CACHE'):
            h=(pathlib.Path(os.environ['RESELLER_CACHE'])/('detail-'+record['stock']+'.html')).read_text()
        else:
            h=subprocess.check_output(['curl','--fail','--silent','--show-error','--compressed','--location','--max-time','22',record['url']],text=True)
        if 'Similar Cars | Carvana' in h or 'no longer available' in h.lower()[:500]:return None
        data=h.replace('\\"','"').replace('\\\\','\\')
        obj=json.JSONDecoder().raw_decode(data.split('"vehicleDetails":',1)[1])[0]
        if obj.get('vin')!=record['vin'] or obj.get('saleStatus')!='Available' or not obj.get('isSearchable') or obj.get('purchaseType')!='Purchasable':return None
        loc=obj.get('location') or {}
        if loc.get('isOrigin') and loc.get('stateAbbreviation') and loc.get('city'):
            record['origin']=f"{loc['city']}, {loc['stateAbbreviation']}"
        if obj.get('price'):record['price']=obj['price']
        record['drive']=obj.get('drivetrainDescription')
        record['accidentReported']=obj.get('isAutocheckReportAccidentVehicle')
        extras=[]
        if record['accidentReported']: extras.append('Accident reported by AutoCheck')
        for field in ('installedPackages','installedOptions'):
            for opt in obj.get(field)or[]:
                name=opt.get('name')or''
                if name and not re.search(r'key gloves|delivery|fuel|sticker|transit|placeholder|vehicle prep|port photo|emission|document|photo service',name,re.I):extras.append(name)
        for cat in obj.get('cvnaCategories') or []:
            for opt in cat.get('cvnaFeatures')or[]:
                name=opt.get('name')or''
                if re.search(r'camera|lane|roof|blind.?spot|cross traffic|heated|ventilated|head.up|parking|cruise|apple|android|navigation|memory|collision|sound system|power liftgate|emergency brak|wireless charg|leather|driver assist|levinson|jbl',name,re.I):
                    extras.append(name)
        record['features']=list(dict.fromkeys(extras))
    except Exception as error:
        print('Carvana details not available for',record['stock'],str(error)[:65],file=sys.stderr)
    return record

def fetch_resellers():
    with concurrent.futures.ThreadPoolExecutor(5)as pool:
        cars={}
        for block in pool.map(fetch,urls()):
            for car in block:
                cars.setdefault(car['vin'],car)
        originals=[c for c in cars.values() if c['source']=='Carvana']
        confirmed=list(pool.map(carvana_detail,originals))
    return [c for c in cars.values() if c['source']=='CarMax']+[c for c in confirmed if c]
if __name__=='__main__':
    cars=fetch_resellers()
    print(Counter((c['source'],c['model'])for c in cars),file=sys.stderr)
    if not cars:sys.exit('No inventory returned, preserving previous file')
    if len(sys.argv)>1:
        dest=pathlib.Path(sys.argv[1])
        tmp=dest.with_suffix('.json.tmp')
        tmp.write_text(json.dumps(cars,ensure_ascii=False,indent=1))
        tmp.replace(dest)
    else: print(json.dumps(cars))
