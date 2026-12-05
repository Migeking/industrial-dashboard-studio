"""Scene 31 checks: full-plant 3D wastewater treatment overview (offline simulated data)."""
from playwright.sync_api import expect


def assert_scene_31(page):
    page.locator('#canvas-container[data-scene-ready="ready"]').wait_for(timeout=20000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))

    canvas = page.locator('#canvas-container')
    diag = lambda: page.evaluate('window.getPlant31Diagnostics()')
    d0 = diag()
    assert d0['ready'] is True
    assert d0['unitCount'] >= 15
    assert d0['pipeCount'] == 6
    assert d0['particleCount'] > 30
    assert '污水处理厂' in page.locator('.plant-title').inner_text()
    assert '模拟数据' in page.locator('.quality-chip').inner_text()

    # 1. 视角切换与透视/标注切换
    page.get_by_role('button', name='顶视', exact=True).click()
    expect(canvas).to_have_attribute('data-view', 'top')
    page.get_by_role('button', name='构筑物透视', exact=True).click()
    expect(canvas).to_have_attribute('data-xray', 'on')
    page.get_by_role('button', name='构筑物透视', exact=True).click()
    expect(canvas).to_have_attribute('data-xray', 'off')
    page.get_by_role('button', name='隐藏标注', exact=True).click()
    expect(page.locator('.label-layer')).to_be_hidden()
    page.get_by_role('button', name='显示标注', exact=True).click()
    expect(page.locator('.label-layer')).to_be_visible()
    page.get_by_role('button', name='复位视角', exact=True).click()
    expect(canvas).to_have_attribute('data-view', 'iso')

    # 2. 左侧 1#/2# 关键工况切换 & 右侧进出水对照切换
    page.locator('.series-toggle button', has_text='2#').click()
    expect(page.locator('.series-toggle button.active')).to_have_text('2#')
    page.get_by_role('button', name='进出水对照', exact=True).click()
    expect(page.locator('.wq-table thead')).to_contain_text('进水')
    page.get_by_role('button', name='仅看出水', exact=True).click()

    # 3. 底部 8 工段快捷卡片联动聚焦 & 详情弹窗
    assert page.locator('.dock-card').count() == 8
    page.locator('.dock-card', has_text='1# 生化系列').click()
    expect(page.locator('.inspector-card')).to_be_visible()
    expect(page.locator('.inspector-card h3')).to_contain_text('1# 生化系列')
    page.keyboard.press('Escape')
    expect(page.locator('.inspector-card')).to_have_count(0)

    # 4. 面板收起/展开 & 日夜主题切换
    page.get_by_role('button', name='收起面板', exact=True).click()
    expect(page.locator('.hud-left')).to_have_class('hud-panel hud-left collapsed-left')
    page.get_by_role('button', name='展开面板', exact=True).click()

    page.locator('.icon-btn[title="切换日夜主题"]').click()
    expect(canvas).to_have_attribute('data-theme', 'light')
    page.locator('.icon-btn[title="切换日夜主题"]').click()
    expect(canvas).to_have_attribute('data-theme', 'dark')

    # 5. 工况演练切换（雨季高峰 -> 水质预警 -> 通信离线 -> 稳态运行）
    page.get_by_role('button', name='雨季高峰', exact=True).click()
    expect(canvas).to_have_attribute('data-scenario', 'storm')
    page.get_by_role('button', name='通信离线', exact=True).click()
    expect(canvas).to_have_attribute('data-scenario', 'offline')
    expect(page.locator('.flow-val').first).to_have_text('--')
    page.get_by_role('button', name='稳态运行', exact=True).click()
    expect(canvas).to_have_attribute('data-scenario', 'normal')

    # 6. 全屏沉浸模式与 Esc 退出
    page.get_by_role('button', name='全屏', exact=True).click()
    expect(page.locator('.exit-fs-btn')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('.exit-fs-btn')).to_have_count(0)

    assert not errors, f'Scene 31 page errors: {errors}'
