import subprocess,urllib.parse,concurrent.futures,os,json,sys,re
import rz
from datetime import date
# Include the upcoming model year as dealers list incoming vehicles.
RAV4_YEARS=range(2026,max(2027,date.today().year+1)+1)
models=['toyota-rav4','toyota-rav4_plug_in_hybrid','lexus-nx_250','lexus-nx_350','lexus-nx_350h','lexus-nx_450h_plus','lexus-rx_350','lexus-rx_350h','lexus-rx_450h_plus','lexus-rx_500h']
models.extend('lexus-rz_'+badge for badge in rz.YEARS)
def get(url,fn):
 if not os.path.exists(fn) or os.stat(fn).st_size<1000:
  subprocess.run(['curl','-sSL','--max-time','30','--retry','1',url,'-o',fn])
 try:return open(fn).read()
 except:return ''
def page_url(model,page):
 year='2026' if 'toyota' in model else '2023' if model.startswith('lexus-rz_') or model in ('lexus-rx_350h','lexus-nx_350h') else '2024'
 return 'https://www.cars.com/shopping/results/?'+urllib.parse.urlencode({'stock_type':'all','makes[]':model.split('-')[0],'models[]':model,'year_min':year,'zip':'30324','maximum_distance':150,'page_size':100,'page':page})
def grab(args):
 model,page=args
 url=page_url(model,page)
 fn=model+'-'+str(page)
 h=get(url,fn)
 try:
  t=json.loads(h.split('id="CarsWeb.SearchController.index">')[1].split('</script>')[0])['srp_results']
  print(fn,len(h),t['search_title'],{k:t['metadata'][k] for k in ['page','total_pages','page_size','total_listings']},len(t['metadata']['listings'] or []),len(t['results']),flush=True)
  return t['metadata']['total_pages']
 except:print(fn,len(h),h[:120],flush=True);return 0
if __name__=='__main__':
 with concurrent.futures.ThreadPoolExecutor(5) as pool:
  r=list(pool.map(grab,[(m,1) for m in models]))
 rest=[(m,j) for m,p in zip(models,r) for j in range(2,min(60,p)+1)]
 with concurrent.futures.ThreadPoolExecutor(4) as pool:list(pool.map(grab,rest))
