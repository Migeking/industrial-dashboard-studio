"""Run the project portal, original cases and isolated editor sessions in Chromium."""
import json
import os
import socket
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'works/project-platform-acceptance'


def project_id(page):
    return parse_qs(urlsplit(page.url).query)['project'][0]


def check(page, base):
    page.goto(base)
    expect(page).to_have_url(base + '/projects')
    expect(page.get_by_role('heading', name='项目管理', exact=True)).to_be_visible()
    initial = page.request.get(base + '/api/projects').json()
    cases = initial['cases']
    expected_case_ids = {f'{i:02}' for i in range(1, 31)}
    if (ROOT / 'scenarios/custom-cso/05-cso-ss02-odor-safety-ventilation.html').is_file():
        expected_case_ids.add('cso-05')
    editable_ids = {'studio-05-return', 'studio-25-dewatering', 'studio-27-aeration', 'studio-basin-containers'}
    assert {row['id'] for row in cases if row.get('editable')} == editable_ids
    assert {row['id'] for row in cases if not row.get('editable')} == expected_case_ids
    for row in cases:
        assert page.request.get(base + row['url']).ok, row['id']
        assert page.request.get(base + row['thumbnail']).ok, row['id']

    page.get_by_role('navigation',name='工作台导航').get_by_role('link', name='案例库').click()
    expect(page.locator('.case-card')).to_have_count(len(editable_ids))
    page.get_by_role('button',name='历史展示',exact=True).click()
    expect(page.locator('.case-card')).to_have_count(len(expected_case_ids))
    page.get_by_label('行业',exact=True).select_option('process-control')
    expect(page.locator('.case-card')).to_have_count(2)
    page.get_by_label('搜索',exact=True).fill('连续分离')
    expect(page.locator('.case-card')).to_have_count(1)
    with page.expect_popup() as popup_wait:
        page.get_by_role('link',name='查看原版 ↗').click()
    original = popup_wait.value
    original.wait_for_load_state('load')
    expect(original).to_have_title('连续分离工艺 · 浅色驾驶舱')
    assert original.evaluate("typeof Vue !== 'undefined' && typeof echarts !== 'undefined'")
    original.close()
    page.get_by_role('button',name='新建关联工程').click()
    expect(page.get_by_role('dialog')).to_contain_text('创建一张空白画布')
    page.get_by_label('工程名称').fill('分离工艺验收')
    page.get_by_role('button',name='创建并打开').click()
    expect(page.locator('.studio-header .project-title')).to_have_text('分离工艺验收')
    first = project_id(page)
    page.get_by_label('名称',exact=True).fill('分离工艺 · 已编辑')
    page.get_by_role('link',name='项目管理',exact=True).click()
    # The default Playwright response dismisses the unsaved-change confirmation.
    expect(page.get_by_role('button',name='保存草稿',exact=True)).to_be_visible()
    page.get_by_role('button',name='保存草稿',exact=True).click()
    expect(page.locator('.save-state')).to_have_text('草稿已保存')
    page.get_by_role('button',name='预览发布',exact=True).click()
    page.get_by_role('button',name='发布',exact=True).click()
    expect(page.locator('.status-message')).to_contain_text('已发布')
    doc = page.request.get(base + '/api/published?project=' + first).json()
    assert doc['title'] == '分离工艺 · 已编辑'
    assert page.request.get(base + '/api/published').status == 404

    page.get_by_role('link',name='项目管理',exact=True).click()
    row = page.locator('.project-row').filter(has_text='分离工艺验收')
    expect(row).to_contain_text('已发布')
    expect(row.get_by_role('link',name='查看发布')).to_have_attribute('href','/view?project='+first)
    row.get_by_label('工程操作').click()
    row.get_by_role('button',name='复制草稿').click()
    page.get_by_label('工程名称').fill('另一份草稿')
    page.get_by_role('button',name='创建并打开').click()
    expect(page.locator('.studio-header .project-title')).to_have_text(doc['title'])
    second = project_id(page)
    assert second != first
    assert page.request.get(base + '/api/published?project=' + second).status == 404
    page.get_by_label('名称',exact=True).fill('另一份草稿 · 已编辑')
    page.get_by_role('button',name='保存草稿',exact=True).click()
    expect(page.locator('.save-state')).to_have_text('草稿已保存')
    assert page.request.get(base + '/api/draft?project=' + first).json() == doc
    assert page.request.get(base + '/api/draft?project=' + second).json()['title']=='另一份草稿 · 已编辑'

    page.get_by_role('link',name='项目管理',exact=True).click()
    row = page.locator('.project-row').filter(has_text='另一份草稿')
    row.get_by_label('工程操作').click()
    row.get_by_role('button',name='重命名').click()
    page.get_by_label('工程名称').fill('独立监控工程')
    page.get_by_role('button',name='保存名称').click()
    expect(page.get_by_role('heading',name='独立监控工程')).to_be_visible()
    page.locator('input[type=file]').set_input_files({
        'name':'import.json','mimeType':'application/json',
        'buffer':json.dumps(doc,ensure_ascii=False).encode('utf-8'),
    })
    expect(page.locator('.studio-header .project-title')).to_have_text(doc['title'])
    assert project_id(page) not in [first,second]
    page.get_by_role('link',name='项目管理',exact=True).click()
    page.get_by_role('navigation',name='工作台导航').get_by_role('link',name='案例库').click()
    page.get_by_role('button',name='历史展示',exact=True).click()
    expect(page.locator('.case-card')).to_have_count(len(expected_case_ids))
    page.get_by_label('搜索',exact=True).fill('15')
    page.get_by_role('button',name='查看 2 个关联工程').click()
    expect(page.locator('.project-row')).to_have_count(2)
    expect(page.get_by_role('button',name='清除案例筛选 ×')).to_be_visible()
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')

    original_release = page.request.get(base + '/api/versions?project=' + first).json()['active']
    revised = {**doc, 'title': '分离工艺 · 二版草稿'}
    assert page.request.post(base + '/api/publish?project=' + first, data=revised).ok
    assert page.request.post(base + '/api/rollback?project=' + first, data={'id':original_release}).ok
    page.set_viewport_size({'width':1366,'height':768})
    page.goto(base + '/projects')
    row = page.locator('.project-row').filter(has_text='分离工艺验收')
    row.get_by_label('工程操作').click()
    with page.expect_download() as download:
        row.get_by_role('link', name='下载工程备份', exact=True).click()
    file = OUT / 'project-backup.json'
    download.value.save_as(file)
    archive = json.loads(file.read_text('utf-8'))
    assert archive['projectId'] == first and archive['project']['active'] == original_release
    assert archive['project']['draft'] == revised and len(archive['project']['versions']) == 2
    page.locator('input[type=file]').set_input_files(file)
    expect(page.locator('.studio-header .project-title')).to_have_text(revised['title'])
    restored = project_id(page)
    assert restored not in [first, second]
    assert page.request.get(base + '/api/draft?project=' + restored).json() == revised
    assert page.request.get(base + '/api/published?project=' + restored).json() == doc
    assert page.request.get(base + '/api/published?project=' + first).json() == doc
    records = page.request.get(base + '/api/versions?project=' + restored).json()
    assert records['active'] == original_release
    assert all(v['documentMatches'] and v['manifest']['projectId'] == first for v in records['versions'])
    page.get_by_role('button',name='版本',exact=True).click()
    versions = page.get_by_role('dialog',name='发布版本')
    current = versions.locator('.review-item').filter(has_text=original_release[:8])
    other_id = records['versions'][0]['id']
    other = versions.locator('.review-item').filter(has_text=other_id[:8])
    expect(current).to_contain_text('本地 JSON 样本')
    expect(current.get_by_role('button',name='当前展示',exact=True)).to_be_disabled()
    expect(other.get_by_role('button',name='回退至此版',exact=True)).to_be_enabled()
    versions.get_by_role('button',name='关闭',exact=True).click()
    corrupted = json.loads(file.read_text('utf-8'))
    corrupted['project']['versions'][0]['doc']['title'] = '损坏的版次'
    project_count = len(page.request.get(base + '/api/projects').json()['projects'])
    failure = page.request.post(base + '/api/project-restore', data=corrupted)
    assert not failure.ok and '追溯记录与文档不一致' in failure.json()['error']
    assert len(page.request.get(base + '/api/projects').json()['projects']) == project_count

    page.set_viewport_size({'width': 1366, 'height': 768})
    page.goto(base + '/projects?tab=cases')
    card = page.locator('.case-card').filter(has_text='曝气风机 · 送风与设定')
    card.get_by_role('button', name='从案例新建工程').click()
    expect(page.get_by_role('dialog')).to_contain_text('复制画面、演示测点和面板组态')
    page.get_by_role('button', name='创建并打开').click()
    expect(page.get_by_role('button', name='保存草稿', exact=True)).to_be_visible()
    example = project_id(page)
    expect(page.locator('[data-cell-id="fan"] image')).to_be_visible()
    page.get_by_role('tab', name='图层', exact=False).click()
    page.locator('[data-layer="air-operator"]').click()
    page.get_by_role('tab', name='设备面板', exact=True).click()
    page.get_by_role('button', name='组态目标设备面板', exact=True).click()
    expect(page.locator('.inspector-heading')).to_contain_text('RB-101 罗茨曝气风机')
    expect(page.get_by_role('tab', name='设备面板', exact=True)).to_have_attribute('aria-selected', 'true')
    page.set_viewport_size({'width': 1600, 'height': 1000})
    page.get_by_role('button', name='编辑面板画布', exact=True).click()
    panel = page.get_by_role('dialog', name='面板画布', exact=True)
    reading = panel.locator('[data-panel-row]').filter(has_text='实际送风量')
    bounds = reading.bounding_box()
    x, y = bounds['x'] + 30, bounds['y'] + 20
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 24, y + 4, steps=7)
    page.mouse.up()
    moved_x = int(panel.get_by_label('控件X', exact=True).input_value())
    assert moved_x > 20
    handle = panel.get_by_role('button', name='调整控件尺寸', exact=True).bounding_box()
    x, y = handle['x'] + handle['width'] / 2, handle['y'] + handle['height'] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x - 32, y + 8, steps=7)
    page.mouse.up()
    resized_width = int(panel.get_by_label('控件宽度', exact=True).input_value())
    assert resized_width < 292
    panel.locator('[data-panel-tool="read"]').drag_to(
        panel.locator('.panel-designer-board'), target_position={'x': 65, 'y': 380})
    expect(panel.locator('[data-panel-row]')).to_have_count(10)
    panel.get_by_role('button', name='应用画布布局', exact=True).click()
    row = page.get_by_role('group', name='10. 数据字段', exact=True)
    name = row.get_by_label('控件名称', exact=True)
    name.fill('曝气池溶解氧')
    name.press('Tab')
    row.get_by_label('显示测点', exact=True).select_option('DEMO.AT.DO')
    page.get_by_text('保存为模板', exact=True).click()
    page.get_by_label('模板名称', exact=True).fill('复制模板验收')
    page.get_by_role('button', name='保存面板模板', exact=True).click()
    page.locator('[data-layer="demo-centrifugal"]').click()
    page.get_by_label('项目面板模板', exact=True).select_option(label='复制模板验收')
    page.get_by_role('button', name='套用模板', exact=True).click()
    status = page.get_by_role('group', name='4. 开关量状态', exact=True)
    expect(status.get_by_label('显示测点', exact=True)).to_have_value('')
    status.get_by_label('显示测点', exact=True).select_option('DEMO.M.RUN')
    start = page.get_by_role('group', name='7. 开关量按钮', exact=True)
    expect(start.get_by_label('回读测点', exact=True)).to_have_value('DEMO.M.RUN')
    expect(start.get_by_label('命令编号', exact=True)).to_have_value('')
    with page.expect_response(lambda response: response.request.method == 'POST' and '/api/draft?' in response.url) as saved:
        page.get_by_role('button', name='保存草稿', exact=True).click()
    assert saved.value.ok
    customized = page.request.get(base + '/api/draft?project=' + example).json()
    device = next(node for node in customized['nodes'] if node['id'] == 'fan')
    added = device['panel']['custom']['items'][-1]
    assert (added['label'], device['bindings'][added['slot']]) == ('曝气池溶解氧', 'DEMO.AT.DO'), added
    geometry = device['panel']['custom']['items'][1]['rect']
    assert (geometry['x'], geometry['width']) == (moved_x, resized_width)
    copy = next(node for node in customized['nodes'] if node['id'] == 'demo-centrifugal')
    copy_rows = copy['panel']['custom']['items']
    assert copy_rows[1]['rect'] == geometry
    assert copy['bindings'][copy_rows[3]['slot']] == 'DEMO.M.RUN'
    assert copy_rows[3]['slot'] == copy_rows[6]['slot'] != device['panel']['custom']['items'][6]['slot']
    assert copy_rows[9]['slot'] not in copy['bindings']
    template = next(t for t in customized['panelTemplates'] if t['name'] == '复制模板验收')
    assert all('command' not in row for row in template['custom']['items'])
    case = page.request.get(base + '/api/published?case=studio-27-aeration').json()
    assert len(next(node for node in case['nodes'] if node['id'] == 'fan')['panel']['custom']['items']) == 9
    page.reload()
    page.get_by_role('tab', name='图层', exact=False).click()
    page.locator('[data-layer="demo-centrifugal"]').click()
    page.get_by_role('tab', name='设备面板', exact=True).click()
    expect(page.get_by_label('项目面板模板').locator('option').filter(has_text='复制模板验收')).to_have_count(1)
    expect(page.get_by_role('group', name='4. 开关量状态', exact=True).get_by_label('显示测点')).to_have_value('DEMO.M.RUN')

    page.goto(base + '/projects?tab=cases')
    basins = page.locator('.case-card').filter(has_text='污水工艺 · 可组态池体')
    basins.get_by_role('button', name='从案例新建工程').click()
    page.get_by_role('button', name='创建并打开').click()
    expect(page.locator('[data-cell-id="bio-basin"]')).to_contain_text('好氧区')
    basin_id = project_id(page)
    before = page.request.get(base + '/api/draft?project=' + basin_id).json()
    pool = page.locator('[data-cell-id="bio-basin"] rect').first.bounding_box()
    x, y = pool['x'] + 125, pool['y'] + 22
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 35, y + 8, steps=9)
    page.mouse.up()
    page.get_by_role('tab', name='图层', exact=False).click()
    page.locator('[data-layer="bio-basin"]').click()
    page.get_by_role('tab', name='外观', exact=True).click()
    name = page.get_by_label('第 1 格名称', exact=True)
    name.fill('进水厌氧区')
    name.press('Tab')
    expect(page.locator('[data-cell-id="bio-basin"]')).to_contain_text('进水厌氧区')
    page.locator('.screen-inspector').get_by_role('button', name='MX-01 厌氧搅拌机', exact=True).click()
    owner = page.get_by_label('所属池体', exact=True)
    expect(owner).to_have_value('bio-basin')
    owner.select_option('')
    expect(owner).to_have_value('')
    owner.select_option('bio-basin')
    with page.expect_response(lambda r: r.request.method == 'POST' and '/api/draft?' in r.url) as saved:
        page.get_by_role('button', name='保存草稿', exact=True).click()
    assert saved.value.ok, saved.value.text()
    after = page.request.get(base + '/api/draft?project=' + basin_id).json()
    old_nodes = {n['id']: n for n in before['nodes']}
    new_nodes = {n['id']: n for n in after['nodes']}
    delta = new_nodes['bio-basin']['x'] - old_nodes['bio-basin']['x']
    assert delta > 5
    assert abs(new_nodes['bio-mx-a']['x'] - old_nodes['bio-mx-a']['x'] - delta) < .01
    assert new_nodes['bio-mx-a']['bindings'] == old_nodes['bio-mx-a']['bindings']
    assert new_nodes['bio-basin']['params']['basinSections'][0]['label'] == '进水厌氧区'
    assert len(after['symbols']) == 3


def main():
    OUT.mkdir(exist_ok=True,parents=True)
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    base=f'http://127.0.0.1:{port}'
    with tempfile.TemporaryDirectory() as directory:
        process=subprocess.Popen(['node','apps/scada-designer/server.mjs'],cwd=ROOT,
            env={**os.environ,'STUDIO_PORT':str(port),'STUDIO_DATA_DIR':directory,'STUDIO_ENTRY':'projects'},
            creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
        try:
            for _ in range(100):
                try:
                    urlopen(base+'/api/projects',timeout=1).close()
                    break
                except OSError:
                    time.sleep(.1)
            with sync_playwright() as pw:
                browser=pw.chromium.launch()
                page=browser.new_page(viewport={'width':1366,'height':768})
                errors=[]
                page.on('pageerror',lambda error:errors.append(str(error)))
                try:
                    check(page,base)
                    assert not errors,errors
                except Exception:
                    page.screenshot(path=str(OUT/'failure.png'))
                    raise
                finally:
                    browser.close()
        finally:
            process.terminate()
            process.wait(timeout=15)
    print('PASS: portal, case isolation, backup and restore, mobile layout, faceplate editing and reusable basin groups')


if __name__=='__main__':
    main()
