from pathlib import Path
import re,glob,math,os,html,sys,json,collections,concurrent.futures,subprocess,datetime,random
from search import get,models
import rz
import vehicle_history
here=Path(__file__).parent
zipcodes,cities=json.loads((here/'centers.json').read_text())
ATLANTA=(33.821995,-84.367447)  # Public Lindbergh Center station
def dist(lat,lng):
 a,b=ATLANTA;r=math.pi/180
 return 7917.6*math.asin(math.sqrt(math.sin(r*(a-lat)/2)**2+math.cos(r*a)*math.cos(r*lat)*math.sin(r*(b-lng)/2)**2))
def locate(a):
 k=str(a.get('zip') or '')[:5]
 c=str(a.get('city') or '').strip().lower()+','+str(a.get('state') or '').strip().lower()
 pos=zipcodes.get(k) or cities.get(c)
 src='ZIP center' if k in zipcodes else 'city center'
 if a.get('lat') and a.get('lng') and (not pos or a.get('pickupOnly') or a.get('exactGeo')):
  pos=[float(a['lat']),float(a['lng'])];src='pickup point' if a.get('pickupOnly') else ('seller' if a.get('exactGeo') else 'city center')
 if not pos: return False
 d=dist(*pos)
 a.update(lat=pos[0],lng=pos[1],distance=round(d,1),geo=src)
 return d<=150
def n(s):
 try:return int(float(s))
 except:return None
def clean(t):
 return ' '.join(html.unescape(re.sub('<[^>]*>',' ',t)).split())
def autocheck(row,section,checked_at):
 # Only accept the provider's own rendered history panel for this vehicle.
 # "No accidents" alone does not cover non-collision damage.
 reports=re.split(r'reported by Experian AutoCheck\b',section,flags=re.I)
 if len(reports)!=2:return
 panel=reports[1].strip()
 report={}
 for key,reg in [
  ('title',r'^Title (.{1,80}?) Accidents\b'),
  ('accidents',r'\bAccidents (No accidents or damage reported|Accidents or damage reported)(?= Owners | Prior use | Recalls |$)'),
  ('recalls',r'\bRecalls (No open recalls reported|Open recalls reported)\b'),
  ('owners',r'\bOwners (.{1,80}?) Prior use'),
  ('priorUse',r'\bPrior use (.{1,80}?) Recalls')]:
  match=re.search(reg,panel,re.I)
  if match:report[key]=match[1]
 if (report.get('title','').casefold()=='clean title' and
     report.get('accidents','').casefold()=='no accidents or damage reported' and
     not vehicle_history.warning(report)):
  report['historyStatus']='clean'
  report['historyEvidence']=dict(vin=row['vin'],provider='AutoCheck',url=row['url'],
                                 checkedAt=checked_at,cleanTitle=True,noAccidents=True,noDamage=True)
 vehicle_history.merge(row,[row,report])
 for key in ('title','accidents','owners','priorUse','recalls'):
  if key in report:row[key]=report[key]

def getrows(allowed=None):
 out={}
 for mod in models:
  for fn in sorted(glob.glob(mod+'-[0-9]*')):
   if allowed is not None and fn not in allowed:continue
   t=Path(fn).read_text(errors='replace')
   for card in t.split('data-vehicle-details="')[1:]:
    try:a=json.loads(html.unescape(card.split('"')[0]))
    except:continue
    card,closed,_=card.partition('</fuse-card>')
    if not a.get('vin') or not a.get('listingId') or (n(a.get('price')) or 0)<10000:continue
    s=a.get('seller') or {};vin=a['vin'];model=a.get('model') or '';rav=model.startswith('RAV4')
    if not s.get('dealerName') or not re.fullmatch('[A-HJ-NPR-Z0-9]{17}',vin):continue
    if not (a.get('make')=='Toyota' if rav else a.get('make')=='Lexus'):continue
    if not re.fullmatch(r'[a-zA-Z0-9-]+',a['listingId']):continue
    trim=(a.get('trim') or '').strip()
    if not rav and not trim.lower().startswith((model.lower(),model[3:].lower())):trim=model[3:]+' '+trim
    imgs=list(dict.fromkeys([html.unescape(z) for z in re.findall(r'src="(https://platform.cstatic-images.com/[^"]+)"',card) if 'placeholder' not in z]))
    if not imgs and a.get('primaryThumbnail'):imgs=[a['primaryThumbnail']]
    x={'vin':vin,'model':'RAV4' if rav else model[:2],'trim':trim,'phev':'plug' in model.lower() or '+' in model,'year':n(a.get('year')),'price':n(a['price']),'msrp':n(a.get('msrp')) or None,'color':(a.get('exteriorColor') or '').title(),'drive':a.get('drivetrain'),'city':s.get('city'),'state':s.get('state'),'zip':s.get('zip'),'seller':s['dealerName'],'condition':'CPO' if a.get('cpoIndicator') else a.get('stockType'),'miles':n(a.get('mileage')),'images':imgs[:7],'url':'https://www.cars.com/vehicledetail/'+a['listingId']+'/','source':'Cars.com'}
    if not x.get('year'):continue
    x['observedAt']=datetime.datetime.fromtimestamp(os.stat(fn).st_mtime,datetime.timezone.utc).isoformat(timespec='seconds')
    if x['model'] not in ['RX','NX','RAV4','RZ'] or not locate(x):continue
    if closed and 'autocheck' in card.lower():
     visible=clean(card.split('>',1)[-1])
     if set(re.findall(r'\bVIN:? ([A-HJ-NPR-Z0-9]{17})\b',visible))=={vin}:
      autocheck(x,visible,x['observedAt'])
    best=x if vin not in out or len(imgs)>len(out[vin]['images']) else out[vin]
    if vin in out:vehicle_history.merge(best,[x,out[vin]])
    out[vin]=best
 return list(out.values())
def enrich(a,offline=False,fp=None):
 fp=fp or 'details/'+a['vin']
 if not offline and a['vin'] in prior:
  old=prior[a['vin']]
  refresh_now=(sum(ord(l) for l in a['vin'])+datetime.date.today().toordinal())%7==0 or old.get('recalls')=='Open recalls reported' or a.get('phev')
  if old.get('features') and '--offline' not in sys.argv:
   for k in ['features','interior','engine','address','stock','transmission','certifier','certification','phone']:
    if old.get(k)!=None and (k not in ('address','phone','stock') or old.get('seller')==a.get('seller')):a[k]=old[k]
   if not refresh_now:return
 if offline and not os.path.exists(fp):return
 if not os.path.exists(fp) and '--offline' in sys.argv:return
 if not os.path.exists(fp) and '--limited' in sys.argv and not a['phev']:return
 t=Path(fp).read_text(errors='replace') if offline else get(a['url'],fp)
 if not t or 'basics-entry' not in t:return
 # Recommended vehicles and tracking payloads may also contain VINs.
 vin_labels=re.findall(r'\bVIN:\s*([A-HJ-NPR-Z0-9]{17})\b',t.split('data-qa="basics-entry"',1)[0])
 if set(vin_labels)!={a['vin']}:return
 for item in re.findall('data-qa="basics-entry">(.*?)</li>',t,re.S):
  v=clean(item)
  for suffix,key in [(' exterior color','color'),(' interior color','interior'),(' transmission','transmission'),(' engine','engine'),(' drivetrain','drive')]:
   if v.endswith(suffix):a[key]=v[:-len(suffix)]
 p=re.search(r'map-marker-outline"></fuse-svg>\s*([^<]{8,140})\s*</a>',t)
 if p:a['address']=clean(p[1]).split(',')[0]
 p=re.search('Stock #: ([^<]+)',t)
 if p:a['stock']=clean(p[1])
 f=[clean(z) for z in re.findall('data-qa="spec-value">(.*?)</li>',t,re.S)]
 notes=clean(t.split('data-linkname="vdp-view-all-notes"')[-1].split('</cars-line-clamp>')[0].split('>',1)[-1]) if 'data-linkname="vdp-view-all-notes"' in t else ''
 if not notes and 'Seller&#39;s notes' in t:notes=clean(t.split('Seller&#39;s notes',1)[1].split('</section>',1)[0])[:3300]
 if re.search(r'\bthis (?:vehicle|car) (?:is being sold with|has|carries) a (?:branded|salvage|rebuilt|buyback|lemon) title\b',notes,re.I):
  vehicle_history.flag(a,'Dealer disclosed title issue')
 if a['model']=='RZ':
  a.update(rz.wheels(notes,a['url']))
  # Do not turn a negated or conditional audio mention into a positive tag.
  if re.search(r'\b(?:no|without|optional)\s+(?:the\s+)?mark\s*levinson\b',notes,re.I):
   notes=re.sub(r'mark\s*levinson','',notes,flags=re.I)
 notes=' '.join(f+[notes])
 for pattern,name in [(r'\bJBL\b','JBL Premium Audio'),('mark levinson','Mark Levinson'),('head[ -]?up display','Head-up display'),('advanced park','Advanced Park'),('panoramic (glass|roof|sun|moon)','Panoramic roof'),('360.degree|panoramic view monitor|surround view|all around view','360° camera'),('weather package','Weather Package'),('driver assist package','Driver Assist Package'),('digital rearview mirror','Digital rearview mirror'),('ventilated front','Ventilated seats')]:
  if re.search(pattern,notes,re.I):f.append(name)
 a['features']=list(dict.fromkeys(f))
 sec=clean(t.split('data-qa="basics-entry"')[-1].split('Seller&#39;s notes')[0])[:5500]
 if 'Certified by a Third-Party' in sec:a['certification']='Third-party'
 elif 'Certified by the manufacturer' in sec:a['certification']='Manufacturer'
 cert=re.search('Vehicle reports Certified (.{1,72}?) Certified by (the manufacturer|a Third-Party)',sec)
 if cert:a['certifier']=cert[1]
 checked_at=datetime.datetime.fromtimestamp(os.stat(fp).st_mtime,datetime.timezone.utc).isoformat(timespec='seconds')
 autocheck(a,sec,checked_at)
prior={}
if __name__=='__main__':
 if Path('previous.json').exists():prior={x['vin']:x for x in json.loads(Path('previous.json').read_text())['cars']}
 os.makedirs('details',exist_ok=True)
 rows=getrows()
 rows.sort(key=lambda a:(not a['phev'],a['distance']))
 print('Listings',len(rows),collections.Counter(a['model'] for a in rows),collections.Counter(a['condition'] for a in rows),flush=True)
 def save():
  Path('cars.tmp').write_text(json.dumps(rows))
  os.replace('cars.tmp','cars.json')
 save()
 with concurrent.futures.ThreadPoolExecutor(5) as pool:
  for i,_ in enumerate(pool.map(enrich,rows)):
   if i%70==0:save()
 save()
