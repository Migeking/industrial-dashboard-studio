"""Run the three milestone tasks through the product UI with a configured OpenCode model."""
import copy
import json
import os
from pathlib import Path
import sys
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'works/process-milestone/live'
BASE = sys.argv[1]
MODEL = os.environ['PROCESS_AGENT_MODEL']
CONTINUE_PROJECT = sys.argv[2] if len(sys.argv) > 2 else ''


def object_by_id(model, address):
    return next(item for item in model['objects'] if item['id'] == address)


def connection(model, address):
    return next(item for item in model['connections'] if item['id'] == address)


def waypoint(page, route, coordinates):
    routes = page.get_by_text('管路列表', exact=True)
    if routes.locator('..').get_attribute('open') is None:
        routes.click()
    page.locator(f'[data-connection="{route}"]').click()
    for index, point in enumerate(coordinates, 1):
        page.get_by_role('button', name='添加折点', exact=True).click()
        for axis, value in zip(('X', 'Y', '标高'), point):
            field = page.get_by_label(f'折点 {index} {axis}', exact=True)
            field.fill(str(value))
            field.press('Tab')


def drag(page, selector, dx, dy):
    box = page.locator(selector).bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + dx, y + dy, steps=12)
    page.mouse.up()


def run(page):
    def button(name):
        return page.get_by_role('button', name=name, exact=True)

    def save():
        button('保存工程').click()
        expect(page.get_by_role('status').first).to_contain_text('已保存')
        project_id = parse_qs(urlsplit(page.url).query)['project'][0]
        return page.request.get(f'{BASE}/api/draft?project={project_id}').json()

    def task(name, prompt, base, verify):
        button('工艺 Agent').click()
        page.get_by_label('OpenCode 模型').fill(MODEL)
        page.get_by_label('Agent 任务描述').fill(prompt)
        with page.expect_response('**/api/process-agent/start') as started:
            button('生成预演').click()
        initial = started.value.json()
        assert started.value.ok, initial
        task_id = initial['id']
        print(name, task_id, 'started', flush=True)
        log = page.locator('.agent-progress')
        status_url = f'{BASE}/api/process-agent/status?job={task_id}'
        last = 0
        for _ in range(320):
            result = page.request.get(status_url, timeout=15000).json()
            for event in result['events'][last:]:
                print(name, event['name'], event['detail'], flush=True)
            last = len(result['events'])
            if result['status'] != 'running':
                break
            page.wait_for_timeout(2000)
        (OUT / f'{name}.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
        assert result['status'] == 'completed', (result['error'], result.get('checks'))
        expect(log).to_contain_text('双视图检查通过')
        assert result['checks']['passed'] and result['checks']['revision'] == result['revision']
        assert {'read_project', 'get_library', 'render_preview', 'check_project'} <= {e['name'] for e in result['events']}
        candidate = result['project']
        verify(base, candidate, result)
        assert save() == base
        button('查看预演').click()
        expect(button('保存工程')).to_be_disabled()
        button('应用预演').click()
        assert save() == candidate
        button('撤销').click()
        assert save() == base
        button('重做').click()
        assert save() == candidate
        return task_id, candidate

    page.goto(BASE + '/process-editor' + (f'?project={CONTINUE_PROJECT}' if CONTINUE_PROJECT else ''))
    expect(page.locator('[data-render-ready="true"]')).to_be_attached()
    if CONTINUE_PROJECT:
        result = json.loads((OUT / '01-text-to-diagram.json').read_text(encoding='utf-8'))
        assert result['status'] == 'completed' and result['checks']['revision'] == result['revision']
        first_id, first = result['id'], result['project']
        verify_sample(None, first, result)
        current = save()
        moved = object_by_id(current['process'], 'P-101')
        expected = copy.deepcopy(first)
        object_by_id(expected['process'], 'P-101').update(x=moved['x'], y=moved['y'])
        assert current == expected, 'This checkpoint must contain only the saved native drag after generation'
    else:
        button('清空工艺').click()
        blank = save()
        first_id, first = task(
            '01-text-to-diagram',
            '从空白建立双格调节池。A、B 每格潜水搅拌机、出水泵、液位计各一台。来水分配到两格，'
            '两条出水支路汇入总管，绑定现有同名演示测点。建立可独立编辑的正式模型。'
            '先用样板默认布局和标注偏移 [0,0] 渲染，只有出现阻塞诊断时才局部修正。',
            blank, verify_sample,
        )
        drag(page, '.x6-node[data-cell-id="P-101"]', 21, -4)
        moved = object_by_id(save()['process'], 'P-101')
    assert (moved['x'], moved['y']) != (360, 290)
    button('对象属性').click()
    manual_point = [moved['x'] + 46, 350, 178]
    drag(page, '.process-piece .label[data-id="P-101"] rect', 16, 4)
    waypoint(page, 'lift-a', [manual_point])
    manual = save()
    assert object_by_id(manual['process'], 'P-101') == moved
    assert manual['process']['view']['depth']['labels']['P-101'] != first['process']['view']['depth']['labels']['P-101']
    assert connection(manual['process'], 'lift-a')['vertices'] == [manual_point]
    second_id, second = task(
        '02-add-standby',
        '在 A 格增加备用提升泵 P-103，安装在 x=250、y=290，接入出水汇管。保留现有设备、安装、点绑定、'
        '管线折点和标注。新泵暂无点表，保留待绑定。渲染并检查两个视图。',
        manual, verify_standby,
    )
    # Start with a concrete collision in the discharge area, created by a manual label drag.
    drag(page, '.process-piece .label[data-id="P-102"] rect', -555, 0)
    expect(page.locator('#diagnostics')).to_contain_text('标注重叠')
    seed = save()
    (OUT / '03-before.json').write_text(json.dumps(seed, ensure_ascii=False, indent=2), encoding='utf-8')
    page.screenshot(path=str(OUT / '03-before-depth.png'))
    third_id, final = task(
        '03-local-discharge',
        '只整理出水总管附近。先渲染并查看 2.5D 图和诊断，发现 P-102 标注遮挡后把它移回该泵下方的'
        '默认标注位（仅该标注的 depth 偏移改为 0,0）。另调整出水总管末端 outlet 一小段，'
        '在池体坐标依次经过 [1060,490,90] 和 [1060,510,90]；保持原有两个端口和流向。'
        '保留所有设备、其他标注、2D 标注、绑定和其他管线，不允许移动来水区或池格。'
        '修正后重新渲染两个视图并检查。',
        seed, verify_discharge,
    )
    page.reload()
    expect(page.locator('[data-render-ready="true"]')).to_be_attached()
    assert save() == final
    project_id = parse_qs(urlsplit(page.url).query)['project'][0]
    evidence = {'model': MODEL, 'project': project_id, 'jobs': [first_id, second_id, third_id],
                'nativePumpDrag': {'objectId': 'P-101', 'before': [360,290], 'after': [moved['x'],moved['y']]}}
    (OUT / 'verification.json').write_text(json.dumps(evidence, indent=2), encoding='utf-8')
    print('PASS real OpenCode, application preview, save, undo and redo for all three tasks', flush=True)


def verify_sample(base, candidate, result):
    model = candidate['process']
    assert {item['id'] for item in model['objects']} == {'MX-101', 'LT-101', 'P-101', 'MX-102', 'LT-102', 'P-102'}
    for cell in ['cell-a', 'cell-b']:
        assert sorted(o['kind'] for o in model['objects'] if o['hostId'] == cell) == ['level', 'mixer', 'pump']
    assert {c['id'] for c in model['connections']} == {'source-feed', 'feed-a', 'feed-b', 'pass-a', 'pass-b', 'lift-a', 'lift-b', 'outlet'}
    assert all(o['bindings'] == {slot: f"{o['id']}.{slot}" for slot in o['slots']} for o in model['objects'])
    assert not result['checks']['unbound']


def verify_standby(base, candidate, result):
    before, after = base['process'], candidate['process']
    for key in ('objects', 'ports', 'connections'):
        for original in before[key]:
            assert next(x for x in after[key] if x['id'] == original['id']) == original
    for view in ('plan', 'depth'):
        for key, label in before['view'][view]['labels'].items():
            assert after['view'][view]['labels'][key] == label
    pump = object_by_id(after, 'P-103')
    assert (pump['kind'], pump['hostId'], pump['bindings']) == ('pump', 'cell-a', {})
    assert len(after['objects']) == 7 and len(after['connections']) == 9
    assert any(c['source'] == 'P-103:out' and next(p for p in after['ports'] if p['id'] == c['target'])['objectId'] == 'discharge-header' for c in after['connections'])
    assert all(base[key] == candidate[key] for key in base if key != 'process')


def verify_discharge(base, candidate, result):
    expected = copy.deepcopy(base)
    expected['process']['view']['depth']['labels']['P-102'] = [0, 0]
    connection(expected['process'], 'outlet')['vertices'] = [[1060, 490, 90], [1060, 510, 90]]
    assert candidate == expected
    events = result['events']
    assert next(i for i,e in enumerate(events) if e['name'] == 'render_preview' and e['detail'] == 'depth') < next(i for i,e in enumerate(events) if e['name'] == 'edit_project')


if __name__ == '__main__':
    if os.environ.get('STUDIO_AGENT_LIVE') != '1':
        raise SystemExit('Set STUDIO_AGENT_LIVE=1 before invoking real model requests')
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={'width': 1920, 'height': 1080})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        try:
            run(page)
            assert not errors, errors
        except Exception:
            page.screenshot(path=str(OUT / 'failure.png'))
            raise
        finally:
            browser.close()
