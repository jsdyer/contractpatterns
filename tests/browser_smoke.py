from pathlib import Path
import contextlib,http.server,socketserver,threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT/'dist'),**kwargs)
 def log_message(self,*args):pass
with socketserver.TCPServer(('127.0.0.1',0),Handler) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as p:
  import os;browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"));page=browser.new_page(viewport={'width':1280,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  requests=[]
  page.on("request",lambda r: requests.append(r.url.split("?")[0].split("/data/")[-1]) if "/data/" in r.url else None)
  page.goto(f'http://127.0.0.1:{server.server_address[1]}/');page.locator('#rows tr').first.wait_for(timeout=60000)
  assert requests==['overview.json'],requests
  assert page.locator('#rows tr').count()==25
  openingMetrics=page.locator('#metrics').inner_text()
  openingExamples=page.locator('#examples').inner_text()
  openingMonths=page.locator('#monthly button').evaluate_all("els => els.map(e=>e.getAttribute('aria-label'))")
  def view(name):
   page.click(f'#views a[href="#{name}"]')
   assert page.is_visible('#'+name)
   assert page.locator('#views [aria-current="page"]').get_attribute('href')=='#'+name
  assert page.locator('#monthly button').count() in (12,13)
  month=page.locator('#rows .cell-date').first.inner_text()[:7]
  column=page.locator(f'#monthly [data-month="{month}"]')
  column.click()
  page.wait_for_function("document.querySelector('#monthly [aria-pressed=true]') !== null")
  assert requests==['overview.json','current.columns.json.gz'],requests
  assert column.get_attribute('aria-pressed')=='true'
  assert all(d.startswith(month) for d in page.locator('#rows .cell-date').all_text_contents())
  assert int(page.locator('#metrics strong').first.inner_text().replace(',',''))>0
  with page.expect_download() as selection:page.click('#export')
  import csv
  with open(selection.value.path(),encoding='utf-8-sig',newline='') as f:
   exported=list(csv.DictReader(f))
   assert len(exported)==int(page.locator('#metrics strong').first.inner_text().replace(',',''))
   assert all(r['Contract date'].startswith(month) for r in exported)
  page.click('#clear-month')
  assert page.locator('#metrics').inner_text()==openingMetrics
  assert page.locator('#examples').inner_text()==openingExamples
  assert page.locator('#monthly button').evaluate_all("els => els.map(e=>e.getAttribute('aria-label'))")==openingMonths
  page.get_by_role('button',name='Amount (CAD)',exact=True).click()
  assert page.locator('#head [aria-sort="descending"]').count()==1
  page.click('#next')
  assert 'Page 2 ' in page.inner_text('#page')
  page.click('#previous')
  page.click('#reset-search')
  view('analysis')
  if page.is_visible('#analysis button.more'):
   before = page.locator('#analysis summary').count()
   page.click('#analysis button.more')
   assert page.locator('#analysis summary').count()>before
  page.check('#all-windows')
  assert 'ranked by award count' in page.inner_text('#analysis')
  page.uncheck('#all-windows')
  page.locator('#analysis summary').first.click()
  page.locator('#analysis details button').first.click()
  assert page.is_visible('#record-dialog')
  page.keyboard.press('Escape')
  page.locator('#analysis button.rank').first.click()
  assert page.is_visible('#records') and page.input_value('#filter-department')
  assert set(page.locator('#rows .cell-department').all_text_contents())=={page.input_value('#filter-department')}
  page.click('#reset-search')
  view('revisions')
  page.locator("#revision-pick option").first.wait_for(state="attached")
  page.check("#money-only");assert page.locator("#revision-view .paired > div").count()==2
  page.uncheck("#money-only")
  view('contract-path')
  page.locator("#chain-view .filing").first.wait_for();assert page.locator("#chain-view .filing").count()>1
  page.select_option("#chain-sort","multi")
  assert page.locator("#chain-view .filing").count()>=3
  page.select_option("#chain-show","amount")
  assert "only the amendment" in page.locator("#chain-view").inner_text()
  page.select_option("#chain-sort","down")
  page.select_option("#chain-show","delta")
  assert page.locator("#chain-view .decrease").count()>=1
  page.fill("#chain-query","no_match_xyz90884")
  assert "No contracts match" in page.locator("#chain-view").inner_text()
  page.click("#chain-clear")
  page.select_option("#chain-show","total")
  assert page.locator("#chain-view .award-mark").count()>=1
  view('increases')
  page.select_option('#growth','100')
  page.locator('#growth-rows button').first.click()
  assert page.locator('#detail a').first.is_visible()
  page.click('#close-detail')
  page.select_option('#growth','0')
  view('records')
  page.evaluate('scrollTo(0,0)')
  page.set_viewport_size({'width':390,'height':844})
  example=page.locator('.receipt summary')
  assert example.bounding_box()['y'] + example.bounding_box()['height'] < 844
  example.click()
  assert page.locator('.receipt details a').first.is_visible()
  assert page.locator('.receipt details a').first.get_attribute('href').startswith('https://')
  page.locator('.receipt a[href="#query"]').click()
  assert page.locator('#query').evaluate('e => e === document.activeElement')
  page.set_viewport_size({'width':1280,'height':900})
  page.locator('#query').fill('zzzz_no_such_record_5938');assert page.locator('#rows tr').count()==0;assert page.locator('#empty').is_visible()
  shortcuts=page.locator('#examples button')
  assert shortcuts.count()>=2
  for i in range(shortcuts.count()):
   shortcuts.nth(i).click()
   assert page.locator('#rows tr').count()>0
  if '2026-12-03' in page.locator('#scope').inner_text() and 'matched by department' in page.locator('#scope').inner_text():
   page.evaluate("location.hash='q=Adobe'")
   page.wait_for_function("document.getElementById('query').value==='Adobe'")
   assert page.locator('#rows tr').count()==12
   assert 'adobe' in page.locator('.match-note').first.inner_text().lower()
  page.locator('#reset-search').click()
  page.locator('#query').fill('');page.locator('#rows tr button').first.click();assert page.locator('#detail').is_visible()
  page.keyboard.press('Escape')
  assert page.locator('#rows tr button').first.evaluate("el=>el===document.activeElement")
  with page.expect_download() as download:page.locator('#export').click()
  assert download.value.suggested_filename.endswith('.csv')
  # The first capture with bilingual columns must use the corrected index
  # even though the preserved original has its old change count embedded.
  previous = page.locator('#snapshot option',has_text='2026-12-09').first
  if previous.count():
   view('snapshots')
   page.locator('#snapshot').select_option(value=previous.get_attribute('value'))
   page.wait_for_function("document.getElementById('changes').innerText.includes('2026-12-09')",timeout=60000)
   assert '0 added · 0 changed · 1,467 absent' in page.locator('#changes').inner_text()
   assert '63602 changed' not in page.locator('#history').inner_text()
  view('records')
  page.locator('#snapshot').select_option(index=0);page.locator('#rows tr').first.wait_for(timeout=60000)
  assert not page.is_visible('#record-dialog')
  page.locator('body').press('Control+Home');(ROOT/'browser-checks').mkdir(exist_ok=True);page.screenshot(path=str(ROOT/'browser-checks/desktop.png'),full_page=True)
  page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(ROOT/'browser-checks/mobile.png'),full_page=True)
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), page.evaluate("Array.from(document.querySelectorAll('body *')).filter(el=>el.getBoundingClientRect().right>innerWidth+1 && !el.closest('.table-wrap, .heat-scroll, #history')).map(el=>({tag:el.tagName,cls:el.className,width:el.getBoundingClientRect().width,text:el.textContent.slice(0,120)})).slice(0,12)")
  assert requests.count('current.columns.json.gz')==1 and 'current.json' not in requests
  page.click('a[href="./recipients/"]')
  page.locator('#leaders button').first.wait_for(timeout=60000)
  assert 'recipients.columns.json.gz' in requests and 'recipients.json' not in requests
  assert 'CAD' in page.inner_text('#summary')
  page.goto(page.url.split('#')[0]+'#buyer=unknown-department&rank=value')
  page.wait_for_function("document.querySelector('#buyer').value==='unknown-department'")
  assert 'No records' in page.inner_text('#summary')
  assert not page.locator('#next-buyer').is_visible()
  page.click('#reset')
  page.locator('#leaders button').nth(1).click()
  page.locator('#links button').first.click()
  assert 'path=' in page.url
  assert page.locator('#proof a').first.get_attribute('href').startswith('https://search.open.canada.ca/')
  assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
  page.fill('#q','no_match_0282324')
  assert 'No records' in page.inner_text('#summary')
  page.click('#us')
  page.locator('#leaders button').first.wait_for()
  page.fill('#q',page.locator('#leaders strong').first.inner_text())
  page.reload()
  page.locator('#proof a').first.wait_for()
  assert 'USD' in page.inner_text('#summary')
  assert page.locator('#proof a').first.get_attribute('href').startswith('https://www.usaspending.gov/award/')
  assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
  with page.expect_download() as d: page.click('#download')
  assert 'USD' in Path(d.value.path()).read_text()
  page.screenshot(path=str(ROOT/'browser-checks/recipients-mobile.png'))
  page.set_viewport_size({'width':1280,'height':900})
  page.click('#reset')
  page.screenshot(path=str(ROOT/'browser-checks/recipients.png'))
  import json
  compact=json.loads((ROOT/'dist/data/vendor-register.json').read_text())
  # Use a stand-in public register in CI. This keeps the smoke test offline.
  labels=['Northern Example Inc.', 'Southern Example Ltd.']
  row=[compact['end'],0,'Example-ref',100.00,0]
  compact.update(names={name:[row] for name in labels})
  page.route('**/vendor-register.json',lambda r:r.fulfill(json=compact))
  registry=dict(entries=[[100+i,n,1,[],[],[]] for i,n in enumerate(labels)],buckets=1,sourceDate=compact['checked'],institutions=['Example office'],subjects=['Example subject'],**{'from':compact['start'],'to':compact['end']})
  page.route('**/lobbytrail/index.json',lambda r:r.fulfill(json=registry))
  page.route('**/lobbytrail/data/0.json',lambda r:r.fulfill(json={str(100+i):[[compact['end'],i,[0],[0]]] for i in range(2)}))
  page.click('a[href="../lobbying/"]')
  page.locator('#reports article').first.wait_for()
  assert 'Northern Example' in page.inner_text('#heading')
  page.set_viewport_size({'width':390,'height':844})
  page.fill('#find','southern')
  page.wait_for_function("document.getElementById('heading').textContent.includes('Southern')")
  page.locator('#months button').last.click()
  assert 'month=' in page.url
  page.reload()
  page.locator('#reports article').first.wait_for()
  assert 'Southern' in page.inner_text('#heading')
  assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
  page.fill('#find','No match xyz')
  assert not page.is_visible('#results')
  # Landing directly on a search must never use just the visible 25 rows.
  root=f'http://127.0.0.1:{server.server_address[1]}/'
  packet='**/current.columns.json.gz*'
  page.route(packet,lambda route:route.abort())
  page.goto(root+'#q=Adobe')
  page.get_by_role('button',name='Retry').wait_for()
  assert page.input_value('#query')=='Adobe'
  page.unroute(packet)
  page.get_by_role('button',name='Retry').click()
  page.wait_for_function("document.querySelector('#load-state').hidden")
  assert 'Loading' not in page.inner_text('#results')
  page.click('#reset-search')
  assert page.locator('#metrics').inner_text()==openingMetrics
  # If a visitor types while the bundle loads, reuse the transfer and apply
  # only the latest search. A missing record must have an honest empty state.
  waiting=[]
  page.reload()
  page.locator('#rows tr').first.wait_for()
  page.route(packet,lambda route:waiting.append(route))
  with page.expect_request(packet):page.fill('#query','software')
  page.fill('#query','zzz_no_such_record_839245986')
  assert len(waiting)==1
  waiting[0].continue_()
  page.locator('#empty').wait_for()
  assert page.locator('#rows tr').count()==0
  page.unroute(packet)
  # An initial CSV export must include every row even without a prior filter.
  page.reload()
  page.locator('#rows tr').first.wait_for()
  total=int(page.locator('#metrics strong').first.inner_text().replace(',',''))
  with page.expect_download(timeout=60000) as full:page.click('#export')
  with open(full.value.path(),encoding='utf-8-sig',newline='') as f:
   assert sum(1 for row in csv.DictReader(f))==total
  assert not errors,errors
  browser.close()
 server.shutdown()
print('Desktop/mobile flows and CSV passed')
