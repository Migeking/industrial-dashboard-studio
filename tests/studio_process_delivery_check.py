"""Verify project copying, rebinding, pump feedback and file:// offline delivery."""
import json
from pathlib import Path
import sys
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'works/process-milestone/delivery'
BASE = sys.argv[1]
SOURCE_ID = sys.argv[2] if len(sys.argv) > 2 else ''


def button(page, label):
    return page.get_by_role('button', name=label, exact=True)


def save(page):
    button(page, '保存工程').click()
    expect(page.get_by_role('status')).to_contain_text('已保存')
    project_id = parse_qs(urlsplit(page.url).query)['project'][0]
    return project_id, page.request.get(f'{BASE}/api/draft?project={project_id}').json()


def open_pump(page, address, by_body=False):
    selector = f'.x6-node[data-cell-id="{address}"]' if by_body else f'.process-piece .label[data-id="{address}"] rect'
    page.locator(selector).click()
    panel = page.get_by_role('dialog', name='潜水泵操作面板')
    expect(panel).to_be_visible()
    expect(panel.get_by_role('heading', name=address, exact=True)).to_be_visible()
    return panel


def expect_state(panel, state):
    expect(panel.locator('[data-state]')).to_have_text(state)


def confirm(panel, action):
    button(panel, action).click()
    button(panel, '确认' + action).click()


def exercise_pumps(page, capture=False):
    panel = open_pump(page, 'P-102', by_body=True)
    expect_state(panel, '停止')
    button(panel, '启动').click()
    expect_state(panel, '停止')
    button(panel, '取消预选').click()
    expect_state(panel, '停止')
    confirm(panel, '启动')
    expect_state(panel, '运行')
    confirm(panel, '停止')
    expect_state(panel, '停止')
    confirm(panel, '启动')
    expect_state(panel, '运行')
    panel.get_by_text('工况演练', exact=True).click()
    confirm(panel, '注入故障')
    expect_state(panel, '故障')
    expect(button(panel, '启动')).to_be_disabled()
    if capture:
        page.screenshot(path=str(OUT / 'offline-fault.png'))
    confirm(panel, '故障复位')
    expect_state(panel, '停止')
    panel.get_by_text('工况演练', exact=True).click()
    confirm(panel, '模拟数据失效')
    expect_state(panel, '未知')
    expect(button(panel, '启动')).to_be_disabled()
    if capture:
        page.screenshot(path=str(OUT / 'offline-data-invalid.png'))
    panel.get_by_text('工况演练', exact=True).click()
    confirm(panel, '恢复数据质量')
    expect_state(panel, '停止')
    button(panel, '关闭面板').click()
    expect(panel).to_be_hidden()
    another = open_pump(page, 'P-101')
    expect_state(another, '运行')
    button(another, '关闭面板').click()


def check(browser):
    errors = []
    ctx = browser.new_context(viewport={'width': 1920, 'height': 1080}, accept_downloads=True)
    source_page = ctx.new_page()
    source_page.on('pageerror', lambda error: errors.append(str(error)))
    source_page.goto(BASE + '/process-editor' + (f'?project={SOURCE_ID}' if SOURCE_ID else ''))
    expect(source_page.locator('[data-render-ready="true"]')).to_be_attached()
    source_id, source = save(source_page)
    with source_page.expect_download() as pending:
        button(source_page, '导出模板').click()
    template = OUT / '双格调节池.process-template.json'
    pending.value.save_as(template)

    copy_page = ctx.new_page()
    copy_page.on('pageerror', lambda error: errors.append(str(error)))
    copy_page.goto(BASE + '/process-editor')
    expect(copy_page.locator('[data-render-ready="true"]')).to_be_attached()
    copy_page.locator('input[type=file]').set_input_files(str(template))
    copied_id, copied = save(copy_page)
    assert copied_id != source_id
    assert copied['process']['connections'] == source['process']['connections']
    for view in ('plan','depth'):
        assert copied['process']['view'][view] == source['process']['view'][view]
    assert all(not item['bindings'] for item in copied['process']['objects'])
    button(copy_page, '预览工况').click()
    waiting = open_pump(copy_page, 'P-102')
    expect_state(waiting, '未知')
    expect(waiting).to_contain_text('待绑定')
    expect(button(waiting, '启动')).to_be_disabled()
    button(waiting, '关闭面板').click()
    button(copy_page, '返回编辑').click()
    sample_ids = {point['id'] for point in copied['mappings']}
    points = [
        {'id': f"{item['id']}.{slot}", 'kind': kind, 'value': False, 'quality': 'good'}
        for item in copied['process']['objects'] for slot, kind in item['slots'].items()
        if f"{item['id']}.{slot}" not in sample_ids and kind == 'boolean'
    ]
    if points:
        button(copy_page, '演示点表').click()
        copy_page.get_by_label('演示点表 JSON').fill(json.dumps(points))
        button(copy_page, '导入测点').click()
    for item in copied['process']['objects']:
        copy_page.locator(f'[data-select="{item["id"]}"]').click()
        for slot in item['slots']:
            copy_page.get_by_label(slot + ' 绑定测点').select_option(item['id'] + '.' + slot)
    _, rebound = save(copy_page)
    assert all(item['bindings'] == {slot: f"{item['id']}.{slot}" for slot in item['slots']}
               for item in rebound['process']['objects'])
    assert source_page.request.get(f'{BASE}/api/draft?project={source_id}').json() == source

    button(copy_page, '预览工况').click()
    exercise_pumps(copy_page)
    if any(item['id'] == 'P-103' for item in copied['process']['objects']):
        standby = open_pump(copy_page, 'P-103')
        expect_state(standby, '停止')
        confirm(standby, '启动')
        expect_state(standby, '运行')
        confirm(standby, '停止')
        button(standby, '关闭面板').click()
    button(copy_page, '返回编辑').click()
    _, restored = save(copy_page)
    assert restored['process'] == rebound['process']
    copy_page.reload()
    expect(copy_page.locator('[data-render-ready="true"]')).to_be_attached()
    assert save(copy_page)[1] == restored
    assert source_page.request.get(f'{BASE}/api/draft?project={source_id}').json() == source
    with copy_page.expect_download() as pending:
        button(copy_page, '导出离线演示').click()
    artifact = OUT / '双格调节池-离线演示.html'
    pending.value.save_as(artifact)
    ctx.close()

    offline = browser.new_context(offline=True, viewport={'width': 1920, 'height': 1080})
    page = offline.new_page()
    http_requests = []
    page.on('request', lambda request: http_requests.append(request.url) if request.url.startswith(('http:', 'https:')) else None)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(artifact.as_uri())
    expect(page.locator('[data-render-ready="true"]')).to_be_attached()
    for width,height in ((1920,1080),(2560,1440),(1366,768)):
        page.set_viewport_size({'width':width,'height':height})
        for name,view in (('2D 平面','plan'),('2.5D 轴测','depth')):
            button(page, name).click()
            expect(page.locator('.process-piece .label[data-id="P-101"]')).to_be_in_viewport()
            assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
            assert page.locator('[data-flow-marker="outlet"]').count() == 1
            expect(page.locator('[data-accessory="P-102:gate"]')).to_be_visible()
            caption = page.locator('.process-backdrop [data-endpoint-caption="outlet"]').bounding_box()
            line = page.locator('[data-cell-id="route:outlet"] path[stroke="#305367"]').bounding_box()
            assert caption['y'] > line['y'] + line['height'] + 3, (view, width, caption, line)
            assert caption['x'] + caption['width'] < width, (view, width, caption)
            assert page.locator('#diagnostics').count() == 0
            page.screenshot(path=str(OUT / f'offline-{view}-{width}.png'))
    page.set_viewport_size({'width':1920,'height':1080})
    exercise_pumps(page, capture=True)
    page.reload()
    expect(page.locator('[data-render-ready="true"]')).to_be_attached()
    expect_state(open_pump(page, 'P-102'), '停止')
    assert not http_requests, http_requests
    assert not errors, errors
    report = {'sourceProject': source_id, 'copiedProject': copied_id,
              'sameAgentProject': bool(SOURCE_ID), 'httpRequestsOffline': http_requests,
              'pageErrors': errors, 'checks': [
                  '模板完整保留连接和两视图布局，新工程清空原绑定，独立重绑全部槽位',
                  '原工程逐字段保留，副本保存重开一致',
                  '在线和离线分别验证泵面板、预选取消、启停、故障锁存与人工复位、无效反馈及恢复、实例隔离',
                  '断网 file:// 启动，1920/2560/1366 三个视口切换两视图，无 HTTP 请求',
              ]}
    (OUT / 'verification.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            check(browser)
        finally:
            browser.close()
