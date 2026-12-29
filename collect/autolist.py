import re,json,sys,os,concurrent.futures
from search import get,RAV4_YEARS
from cars import locate
def listings(item,html=None):
 m,y,page=item
 url='https://www.autotrader.com/cars-for-sale/'+y+'/'+m+'/atlanta-ga'
 t=html if html is not None else get(url,'public-'+m.replace('/','')+y+'-'+str(page));results=[]
 for script in re.findall(r'<script[^>]+type="application/ld\+json"[^>]*>(.*?)</script>',t,re.S):
  try:s=json.loads(script)
  except:continue
  vals=[s] if 'vehicleIdentificationNumber' in s else s.get('about',{}).get('offers',{}).get('itemOffered',[]) if isinstance(s.get('about'),dict) else []
  for w in vals:
   try:
    v=w['vehicleIdentificationNumber'];offer=w['offers'];a=offer['seller'];ad=a['address'];name=w['name'];year=w['vehicleModelDate']
    if not offer['availability'].endswith('InStock'):continue
    model='RAV4' if 'RAV4' in name.upper() else 'NX' if ' NX' in name else 'RX' if ' RX' in name else 'RZ' if 'Lexus RZ' in name else ''
    if not model or not v or not int(year)==int(y):continue
    price=int(float(offer['price']));mi=w.get('mileageFromOdometer',{}).get('value')
    trim=name.split(model,1)[-1].strip();f=trim.split(' w/ ')
    obj=dict(vin=v,model=model,year=int(y),trim=f[0],condition='CPO' if 'Certified' in name else 'New' if 'New' in name else 'Used',stock=str(w['sku']),price=price,miles=int(str(mi).replace(',','')) if mi else None,city=ad['addressLocality'],state=ad['addressRegion'],zip=ad['postalCode'],address=ad.get('streetAddress','').title(),phone=a.get('telephone'),seller=a['name'],source='Autotrader',url=offer['url'],features=f[1:],images=[w['image']] if w.get('image') else [],color=w.get('color'),interior=w.get('vehicleInteriorColor'),drive=w.get('driveWheelConfiguration'),fuel=w.get('fuelType'),transmission=w.get('vehicleTransmission'),phev='plug' in str(w.get('fuelType')).lower() or 'plug' in name.lower())
    if locate(obj):results.append(obj)
   except Exception:continue
 return results
if __name__=='__main__':
 work=[('toyota/rav4',str(y),0) for y in RAV4_YEARS]
 with concurrent.futures.ThreadPoolExecutor(4) as pool:r={x['vin']:x for batch in pool.map(listings,work) for x in batch}
 print('Autotrader',len(r))
 json.dump(list(r.values()),open('autotrader.json','w'))
