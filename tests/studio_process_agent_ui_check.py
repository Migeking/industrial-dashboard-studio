"""UI contract test with fixture job responses, separate from real OpenCode checks."""
from pathlib import Path
import subprocess,os,socket,time,tempfile,json
from urllib.request import urlopen
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'works/process-agent-acceptance';OUT.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
base=f'http://127.0.0.1:{port}'
with tempfile.TemporaryDirectory(prefix='process-agent-ui-') as data:
 server=subprocess.Popen(['node','apps/scada-designer/server.mjs'],cwd=ROOT,env={**os.environ,'STUDIO_PORT':str(port),'STUDIO_DATA_DIR':data},stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
 try:
  for _ in range(100):
   try:urlopen(base+'/api/draft',timeout=1).close();break
   except OSError:time.sleep(.1)
  with sync_playwright() as p:
   browser=p.chromium.launch();page=browser.new_page(viewport={'width':1920,'height':1080});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   fixture={};controls={'hold':False,'failOnce':False};held=[]
   def job_route(route):
    if route.request.url.endswith('/start'):
     source=route.request.post_data_json['project']
     script="import fs from'node:fs';import{processRevision,executeProcessCommands}from'./packages/runtime/studio/process/commands.mjs';const p=JSON.parse(fs.readFileSync(0,'utf8'));const b=processRevision(p);const r=executeProcessCommands(p,{baseRevision:b,operations:[{op:'rename',id:'P-101',title:'预演泵'}]});process.stdout.write(JSON.stringify({baseRevision:b,...r}));"
     result=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],input=json.dumps(source).encode(),cwd=ROOT))
     fixture.clear();fixture.update(id='ui-fixture-'+str(time.monotonic_ns()),status='completed',baseRevision=result['baseRevision'],project=result['project'],changes=result['changes'],summary='模型说明验证。\n'*200,checks={'unbound':[],'passed':True},events=[{'name':'completed','detail':'双视图检查通过'}])
     route.fulfill(json={**fixture,'status':'running','project':None});return
    if route.request.url.endswith('/cancel'):fixture['status']='canceled'
    if '/status?' in route.request.url:
     if controls['failOnce']:controls['failOnce']=False;route.abort('failed');return
     if controls['hold']:held.append(route);return
    route.fulfill(json=fixture)
   page.route('**/api/process-agent/**',job_route)
   page.goto(base+'/process-editor');expect(page.locator('[data-render-ready="true"]')).to_be_attached();expect(page.locator('#diagnostics button.severity-error, #diagnostics button.severity-warning')).to_have_count(0)
   def button(name):return page.get_by_role('button',name=name,exact=True)
   def save():
    button('保存工程').click();expect(page.get_by_role('status')).to_contain_text('已保存');return page.request.get(base+'/api/draft?project='+page.url.split('project=')[1]).json()
   def start(wait=True):
    button('工艺 Agent').click()
    page.get_by_label('OpenCode 模型').fill('fixture/ui');page.get_by_label('Agent 任务描述').fill('修改名称');button('生成预演').click()
    if wait:expect(button('查看预演')).to_be_visible(timeout=10000)
   original=save();start();assert save()==original
   assert page.locator('details.agent-summary').get_attribute('open') is None
   expect(button('查看预演')).to_be_in_viewport();expect(button('应用预演')).to_be_in_viewport();expect(button('丢弃预演')).to_be_in_viewport()
   button('查看预演').click();expect(page.locator('.process-piece .label[data-id="P-101"]')).to_contain_text('预演泵');assert button('保存工程').is_disabled()
   button('丢弃预演').click();assert save()==original
   start();page.locator('[data-select="P-101"]').click();f=page.get_by_label('设备 X',exact=True);f.fill('390');f.press('Tab');manual=save()
   button('工艺 Agent').click();button('应用预演').click();expect(page.get_by_role('status')).to_contain_text('旧预演不能应用');assert save()==manual
   start();button('应用预演').click();applied=save();assert next(o for o in applied['process']['objects'] if o['id']=='P-101')['title']=='预演泵'
   button('撤销').click();assert save()==manual;button('重做').click();assert save()==applied
   button('清空工艺').click();expect(page.locator('.empty-process')).to_be_visible();assert save()['process']['empty'] is True
   button('撤销').click();assert save()==applied
   controls['hold']=True;start(wait=False);expect(button('取消任务')).to_be_visible()
   for _ in range(100):
    if held:break
    page.wait_for_timeout(20)
   assert held,'status request was not captured'
   late={**fixture,'status':'running','project':None}
   button('取消任务').click();expect(page.get_by_role('status')).to_contain_text('已取消 Agent')
   held.pop().fulfill(json=late);controls['hold']=False;page.wait_for_timeout(150)
   expect(button('取消任务')).to_have_count(0);expect(page.get_by_role('status')).to_contain_text('已取消 Agent');assert save()==applied
   controls['failOnce']=True;start();assert controls['failOnce'] is False;assert save()==applied;button('丢弃预演').click()
   assert not errors,errors;page.screenshot(path=str(OUT/'agent-panel-ui.png'))
   (OUT/'ui-verification.json').write_text(json.dumps({'checks':['independent preview and discard preserve base project','stale preview rejected after a manual edit','apply is one undo/redo action','empty canvas is reversible','late running response cannot revive a canceled job','status polling recovers after a transient network failure'],'pageErrors':errors,'runtime':'fixture responses, no model invocation'},ensure_ascii=False,indent=2),encoding='utf-8')
   print('PASS Agent UI: preview isolation, discard, stale rejection, atomic apply/undo, reversible blank, late cancellation response and transient polling recovery');browser.close()
 finally:server.terminate();server.wait(timeout=10)
