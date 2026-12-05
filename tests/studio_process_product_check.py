from pathlib import Path
import subprocess,os,socket,time,tempfile,json
from urllib.request import urlopen
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'works/process-geometry-acceptance';OUT.mkdir(exist_ok=True)
checks=[]
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
base=f'http://127.0.0.1:{port}'
with tempfile.TemporaryDirectory(prefix='water-process-') as data:
 server=subprocess.Popen(['node','apps/scada-designer/server.mjs'],cwd=ROOT,env={**os.environ,'STUDIO_PORT':str(port),'STUDIO_DATA_DIR':data},stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
 try:
  for _ in range(100):
   try:urlopen(base+'/api/draft',timeout=1).close();break
   except OSError:time.sleep(.1)
  with sync_playwright() as p:
   browser=p.chromium.launch();page=browser.new_page(viewport={'width':1920,'height':1080},accept_downloads=True)
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    page.goto(base+'/process-editor');expect(page.locator('.x6-node[data-cell-id="P-101"]')).to_be_visible()
    def button(name):return page.get_by_role('button',name=name,exact=True)
    def select(id):page.locator('[data-select="'+id+'"]').click()
    def select_connection(id):
     summary=page.get_by_text('管路列表',exact=True)
     if summary.locator('..').get_attribute('open') is None:summary.click()
     page.locator('[data-connection="'+id+'"]').click()
    def save():
     button('保存工程').click();expect(page.get_by_role('status')).to_contain_text('已保存')
     id=page.url.split('project=')[1];return page.request.get(base+'/api/draft?project='+id).json()
    def field(label,value):
     f=page.get_by_label(label,exact=True);f.fill(str(value));f.press('Tab')
    def drag(selector,dx,dy):
     b=page.locator(selector).bounding_box();x,y=b['x']+b['width']/2,b['y']+b['height']/2
     page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=12);page.mouse.up()
    original=save();id=page.url.split('project=')[1]
    assert len(original['process']['objects'])==6 and len(original['mappings'])==10
    expect(page.locator('#diagnostics')).to_contain_text('lift-a 越过前池壁')
    assert page.locator('#diagnostics .severity-error').count()==0
    for name,mode in [('initial-plan','2D 平面'),('initial-depth','2.5D 轴测')]:
     button(mode).click();button('适应画面').click();expect(page.locator('#diagnostics')).to_contain_text('越过前池壁');assert page.locator('#diagnostics .severity-error').count()==0;page.screenshot(path=str(OUT/(name+'.png')))
    page.get_by_text('池壁预留开口 · 模型单位',exact=True).click();page.get_by_label('开口墙体',exact=True).select_option('partition')
    for label,value in [('开口起点',340),('开口终点',360),('开口底标高',60),('开口顶标高',100)]:field(label,value)
    button('登记预留开口').click();opened=save();assert opened['process']['basin']['openings'][0]['wall']=='partition';assert page.locator('.process-backdrop [data-opening="partition:340-360"]').count()==1
    page.screenshot(path=str(OUT/'opening-depth.png'));button('2D 平面').click();button('适应画面').click();page.screenshot(path=str(OUT/'opening-plan.png'));button('2.5D 轴测').click();button('适应画面').click()
    button('删除开口').click();assert save()['process']['basin']['openings']==[]
    checks.append('pool property panel records and deletes an explicit opening; both views render the wall cut and restore the original wall')
    select('P-101');bindings=original['process']['objects'][1]['bindings']
    page.locator('.process-stage').focus();page.keyboard.press('ArrowRight');assert save()['process']['objects'][1]['x']==361
    button('撤销').click();assert save()==original
    button('放大画布').click();button('聚焦选中').click();button('适应画面').click();assert save()==original
    button('平移').click();canvas=page.locator('.process-stage').bounding_box();page.mouse.move(canvas['x']+10,canvas['y']+10);page.mouse.down();page.mouse.move(canvas['x']+45,canvas['y']+30,steps=10);page.mouse.up();button('平移').click();assert save()==original
    button('适应画面').click();checks.append('keyboard movement is undoable; zoom/focus/fit/pan preserve project content')
    field('设备 X',390);moved=save();assert next(o for o in moved['process']['objects'] if o['id']=='P-101')['x']==390
    assert next(o for o in moved['process']['objects'] if o['id']=='P-101')['bindings']==bindings
    button('撤销').click();assert save()==original
    drag('.x6-node[data-cell-id="P-101"]',18,-6);moved=save();assert moved['process']['objects'][1]['x']!=360
    button('撤销').click();assert save()==original
    checks.append('native X6 drag and property movement preserve identities, bindings and undo')
    drag('.x6-node[data-cell-id="label:P-101"]',20,12);labelled=save();assert labelled['process']['objects']==original['process']['objects'];assert labelled['process']['view']['depth']['labels']['P-101']!=[0,0]
    button('撤销').click();assert save()==original
    page.get_by_label('锁定安装位置与标注',exact=True).check();locked=save();drag('.x6-node[data-cell-id="P-101"]',22,8);assert save()==locked
    page.get_by_label('锁定安装位置与标注',exact=True).uncheck();button('复制设备').click()
    expect(page.locator('[data-select="P-103"]')).to_be_visible();copied=save();o=next(o for o in copied['process']['objects'] if o['id']=='P-103');assert o['bindings']=={}
    checks.append('independent label nodes, model locking and copied equipment with fresh binding slots')
    button('演示点表').click();page.get_by_label('演示点表 JSON').fill(json.dumps([{'id':'P103.run','kind':'boolean','value':False},{'id':'P103.fault','kind':'boolean','value':False}],ensure_ascii=False));button('导入测点').click()
    page.get_by_label('run 绑定测点').select_option('P103.run');page.get_by_label('fault 绑定测点').select_option('P103.fault');rebound=save()
    assert next(o for o in rebound['process']['objects'] if o['id']=='P-103')['bindings']=={'run':'P103.run','fault':'P103.fault'}
    page.get_by_label('安装池格',exact=True).select_option('cell-b');rehosted=save();assert next(o for o in rehosted['process']['objects'] if o['id']=='P-103')['hostId']=='cell-b'
    button('预览工况').click();button('演练故障 / 恢复').click();faulted=save();rows=json.loads(faulted['source']['data'])['points'];assert next(p for p in rows if p['id']=='P103.fault')['value'] is True;assert next(p for p in rows if p['id']=='P-101.fault')['value'] is False
    button('返回编辑').click();button('删除设备').click();deleted=save();assert not any(o['id']=='P-103' for o in deleted['process']['objects']);assert not any(p['anchor'].get('follows')=='P-103' for p in deleted['process']['ports'])
    checks.append('demo point import, rebinding, explicit rehosting, isolated demo feedback and dependency cleanup')
    select_connection('lift-a');button('添加折点').click();field('折点 1 Y',350);routed=save();vertices=next(c for c in routed['process']['connections'] if c['id']=='lift-a')['vertices']
    select('P-101');field('设备 X',345);assert next(c for c in save()['process']['connections'] if c['id']=='lift-a')['vertices']==vertices
    select_connection('lift-a');field('折点 1 标高',10);expect(page.locator('#diagnostics')).to_contain_text('与前池壁实体碰撞')
    field('折点 1 标高',178);expect(page.locator('#diagnostics .severity-error')).to_have_count(0)
    button('清空折点').click();assert next(c for c in save()['process']['connections'] if c['id']=='lift-a')['vertices']==[]
    select_connection('lift-a');button('删除连接').click();disconnected=save();assert not any(c['id']=='lift-a' for c in disconnected['process']['connections'])
    assert page.locator('[data-accessory="P-101:gate"]').count()==0
    page.set_viewport_size({'width':1366,'height':768})
    for mode in ['2D 平面','2.5D 轴测']:
     button(mode).click();button('适应画面').click()
     page.get_by_label('端口 / 连管').check()
     start=page.locator('[port="P-101:out"] .process-port-hit')
     end=page.locator('[port="header-a"] .process-port-hit')
     a,b=start.bounding_box(),end.bounding_box()
     for box in [a,b]:assert 23.8<=box['width']<=24.2,box
     # Both pointer positions miss the 12 px visible dot, but must hit the 24 px target.
     page.mouse.move(a['x']+a['width']/2+9,a['y']+a['height']/2);page.mouse.down()
     page.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2+9,steps=20);page.mouse.up()
     expect(page.get_by_role('status')).to_contain_text('修改已应用')
     connected=save();assert any(c['source']=='P-101:out' and c['target']=='header-a' and c['route']=='lift' for c in connected['process']['connections'])
     expect(page.locator('[data-accessory="P-101:gate"]')).to_be_visible()
     expect(page.locator('[port="P-101:out"] .process-port-hit')).to_be_hidden()
     page.get_by_label('端口 / 连管').uncheck()
     if mode=='2D 平面':button('撤销').click();assert save()==disconnected
    checks.append('manual waypoints survive movement; lowering a route through the front wall raises a collision and restoring clearance removes it; 1366 px 2D/depth off-center drags reconnect the exact outlet and header within 24 CSS px targets')
    with page.expect_download() as pending:button('导出模板').click()
    template=Path(pending.value.path());model=json.loads(template.read_text(encoding='utf-8'))['model'];assert all(not o['bindings'] for o in model['objects'])
    page.locator('input[type=file]').set_input_files(str(template));loaded=save();assert all(not o['bindings'] for o in loaded['process']['objects'])
    page.reload();expect(page.locator('.x6-node[data-cell-id="P-101"]')).to_be_visible();assert save()==loaded
    checks.append('binding-free template export/import and server save/reload through the existing project store')
    for mode in ['2D 平面','2.5D 轴测']:
     button(mode).click()
     for w,h in [(1920,1080),(1366,768),(2560,1440)]:
      page.set_viewport_size({'width':w,'height':h});button('适应画面').click();expect(page.locator('.x6-node[data-cell-id="P-101"]')).to_be_visible();page.screenshot(path=str(OUT/f'{"plan" if mode.startswith("2D") else "depth"}-{w}.png'))
    assert not errors,errors
    checks.append('both projections render as editable X6 cells at 1920, 1366 and 2560 landscape with no script errors')
    (OUT/'verification.json').write_text(json.dumps({'checks':checks,'errors':errors},ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(checks,ensure_ascii=False,indent=2));browser.close()
   except Exception:
    page.screenshot(path=str(OUT/'failure.png'));print('URL:',page.url);print('BODY:',page.locator('html > body').inner_text(timeout=1000)[:1200]);print('page errors:',errors);raise
 finally:
  server.terminate();server.wait(timeout=10)
