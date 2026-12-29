import re,json,sys,math,statistics,collections,os,datetime
from cars import locate,dist,cities,here
import rz
from pathlib import Path
TODAY=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
def rows(key):
 path=Path(key+'.json')
 return json.loads(path.read_text()) if path.exists() else []
def truth(a):
 return {k:v for k,v in a.items() if v!=None and v!='' and v!='Unknown' and v!=[] and v!='N/A'}
def dname(s):return ' '.join(re.sub(' +',' ',s.replace('· Atlanta pickup','').replace('Hennessy Lexus of Atlanta','Lexus of Atlanta').replace('Nalley Lexus,','Nalley Lexus').replace('Nalley Lexus Smyrna','Nalley Lexus Galleria').replace('Hennessy Lexus of Gwinnett','Lexus Gwinnett')).strip().split())
def norm(a):
 m=a['model']
 s=a.get('trim','').replace('Plug-In Hybrid','').replace('Plug-in Hybrid','').replace('F-SPORT','F SPORT')
 s=re.sub(r'\b(LEXUS|Toyota|NX|RX|RAV4|AWD|FWD|4WD|Base|Sport Utility 4D|Edition)\b',' ',s,flags=re.I)
 s=' '.join(s.split()).title().replace('H+','h+').replace('H ','h ').replace('Xle','XLE').replace('Xse','XSE').replace('Gr Sport','GR Sport').replace('F Sport','F SPORT').replace('Premium Plus','Premium+')
 s=re.sub(r'(\d)H\b',r'\1h',s)
 if m=='RZ':
  s=rz.trim_for(a['year'],a.get('trim'))
  if not s:return
  fuel='Electric'
  a.update(drive=rz.DRIVE[s.split()[0]],phev=False)
  a.pop('mpg',None)
 elif m=='RAV4':
  plug=r'\b(?:plug[ -]?in(?: hybrid)?|phev|prime)\b'
  fuel='Plug-in hybrid' if a.get('phev') or re.search(plug,str(a.get('trim','')),re.I) else 'Hybrid'
  s=' '.join(re.sub(plug+r'|\bhybrid\b',' ',s,flags=re.I).split())
  s=s.upper() if s.upper() in ('LE','SE','XSE','XLE') else s
  tier=s
 else:
  fuel='Plug-in hybrid' if '450' in s else 'Hybrid' if '350h' in s.lower() or '500h' in s.lower() else 'Gas'
  tier=s
 a.update(trim=s or 'Base',fuel=fuel,seller=dname(a['seller']))
 d=str(a.get('drive','')).lower()
 a['drive']='AWD' if re.search(r'all|awd|4 wheel|4wd',d) or fuel=='Plug-in hybrid' else 'FWD' if re.search('front|fwd',d) else None
 if a.get('address')=='Online Only' or 'carvana' in a['seller'].lower():
  if a.get('origin'):
   ci,st=a['origin'].rsplit(', ',1) if ', ' in a['origin'] else ('','')
   pos=cities.get((ci+','+st).lower())
   if pos and dist(*pos)<=150:
    a.update(city=ci,state=st,lat=pos[0],lng=pos[1],address=None,zip=None,pickupOnly=False,seller='Carvana',transfer=True)
   else:a['pickupOnly']=True
  else:a['pickupOnly']=True
  if a.get('pickupOnly') and not a.get('origin'):return
 if m!='RAV4' and not re.search(r'\d{3}',s):a.update(fuel='Unlisted',trim='Trim unlisted')
 if m=='RZ' and a.get('pickupOnly'):return
 if not locate(a):return
 fs=a.get('features',[])
 seen=set();features=[]
 for f in fs:
  if not isinstance(f,str) or not f or len(f)>115:continue
  # Aggregators often supply the 18-inch EPA rating on a 20-inch RZ.
  if m=='RZ' and re.search(r'\brange\b',f,re.I):continue
  key=re.sub('[^a-z0-9]','',f.lower())
  if key not in seen:features.append(f);seen.add(key)
 a['features']=features
 t=' '.join(features).lower()
 a['audio']='JBL' if m=='RAV4' and 'jbl' in t else 'Mark Levinson' if m!='RAV4' and 'levinson' in t else None
 a['risk']=('Title issue' if re.search('issue reported|salvage|branded|rebuilt|buyback',str(a.get('title','')),re.I) and not 'no issue' in str(a['title']).lower() else 'Accident reported' if a.get('accidentReported') or str(a.get('accidents','')).startswith(('1','2','3','4','5','6','7','8','9','Accident','Damage')) else None)
 if a.get('historyFlags'):a['risk']=' • '.join(a['historyFlags'])
 if a.get('recalls')=='Open recalls reported':a['risk']=' • '.join(filter(None,[a.get('risk'),'Open recall']))
 if a.get('miles') is not None:a['miles']=int(a['miles'])
 a['price']=round(float(a['price']))
 if a['price']<14000 or a['price']>145000:return
 if a.get('engine') and len(a['engine'])>=59:a['engine']=a['engine'].split(' port/')[0].split(' direct ')[0][:60]
 return truth(a)
def assemble(batches):
 grouped=collections.defaultdict(list)
 for batch in batches:
  for a in batch:
   if not a.get('price') or not a.get('seller') or not a.get('url','').startswith('https://'):continue
   if a.get('condition') not in ['CPO','Used','New'] or not re.fullmatch('[A-HJ-NPR-Z0-9]{17}',a.get('vin','')):continue
   if not isinstance(a.get('year'),int) or a['model'] not in ('RX','NX','RAV4','RZ') or (a['model']=='RAV4' and a['year']<2026) or a['year']<2023:continue
   if a['model']=='RZ' and (rz.VIN_YEAR.get(a['year'])!=a['vin'][9] or not rz.trim_for(a['year'], a.get('trim'))):continue
   grouped[a['vin']].append(truth(a))
 inventory=[]
 for vin,items in grouped.items():
  # Prefer the RZ's individual vehicle page over aggregator search snippets.
  if items[0]['model']=='RZ':
   items.sort(key=lambda d:not (d['source']=='Cars.com' and d.get('features')))
  # Do not apply another seller's fees, mileage or certification to this price.
  items=[d for d in items if dname(d['seller']).casefold()==dname(items[0]['seller']).casefold()]
  a={}
  for candidate in reversed(items):a.update(candidate)
  a['features']=[f for d in items for f in d.get('features',[])]
  if a['model']=='RZ':
   audio_source=rz.audio_source(items)
   if audio_source:a['audioEvidence']=f'{audio_source} listing for this VIN names Mark Levinson.'
   if len({d['wheelSize'] for d in items if d.get('wheelSize')})>1:
    for key in ('wheelSize','wheelSource','wheelEvidence'):a.pop(key,None)
  a['links']=list({d['url']:dict(label=d['source'],url=d['url'],price=d['price']) for d in reversed(items)}.values())[::-1]
  imgs=[s for d in items for s in d.get('images',[]) if isinstance(s,str) and s.startswith('https://')]
  a['images']=list(dict.fromkeys(sorted(imgs,key=lambda u:('stock_photo' in u.lower(), 'cstatic-images' not in u and 'pictures.dealer' not in u))))[:9]
  if any(i.get('phev') for i in items):a['phev']=True
  if 'Carvana' in a['seller'] and not any(i['source']=='Carvana' for i in items):continue

  try:x=norm(a)
  except (ValueError,KeyError,TypeError,AttributeError):continue
  if x and x['model']=='RZ' and not x.get('audioEvidence'):x.pop('audio',None)
  # 2023 includes the original electric RZ alongside the watched hybrids.
  if x and (x['year'] >= 2024 or x['model']=='RZ' or re.search(r'\b350h\b',x['trim'],re.I)):
   inventory.append(x)
 return inventory

def main():
 inventory=assemble(rows(src) for src in ['ravdirect','rx','nx','carvana','vindow','edmunds','cars','autotrader'])
 print('unique',len(inventory),collections.Counter(a['model'] for a in inventory),collections.Counter(a['source'] for a in inventory),collections.Counter(a.get('audio') for a in inventory),collections.Counter(a.get('risk') for a in inventory))
 print('photos',sum(bool(a.get('images')) for a in inventory),'dealers',len(set(a['seller'] for a in inventory)),'PHEV',sum(a['fuel']=='Plug-in hybrid' for a in inventory))
 Path(sys.argv[1] if len(sys.argv)>1 else 'out.json').write_text(json.dumps({'updated':TODAY,'cars':inventory},ensure_ascii=False,separators=(',',':')))
if __name__=='__main__':main()
