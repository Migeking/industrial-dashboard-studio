"""Verify the actual preview using isolated demo feedback and the ordinary UI."""
import json
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright


def run_case(page, url, case):
    page.goto(url, wait_until='networkidle')
    expect(page.locator('[data-render-ready="true"]')).to_be_attached()
    address = case['objectId']
    label = page.locator(f'.process-piece .label[data-id="{address}"]')
    observed_label = label.locator('[data-process-state]').text_content()
    label.locator('rect').click()
    panel = page.locator('.process-pump-panel')
    expect(panel).to_be_visible(timeout=4000)
    expect(panel.get_by_role('heading', name=address, exact=True)).to_be_visible()
    state = panel.locator('[data-state]')
    actual = {'state': state.inner_text(), 'label': observed_label}
    expected = case['expected']
    if case.get('action'):
        action = case['action']
        if action in ('fault', 'invalidate', 'restore'):
            exercises = panel.locator('summary')
            if exercises.count():
                exercises.click()
        button = panel.locator(f'[data-demo-action="{action}"]')
        actual['enabled'] = button.count() == 1 and button.is_enabled()
        if actual['enabled'] and expected.get('enabled'):
            button.click()
            expect(state).to_have_text(actual['state'])
            panel.locator('[data-demo-confirm]').click()
            expect(panel.locator('[data-demo-confirm]')).to_have_count(0)
            actual['after'] = state.inner_text()
    return actual


def main():
    url, source, destination = sys.argv[1:4]
    results = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for index, case in enumerate(json.loads(Path(source).read_text(encoding='utf-8'))):
            page = browser.new_page(viewport={'width': 1920, 'height': 1080})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            try:
                actual = run_case(page, f'{url}&case={index}&view=depth', case)
                passed = not errors and all(actual.get(key) == value for key, value in case['expected'].items())
            except Exception as error:
                actual, passed = {'error': str(error)[:800]}, False
            results.append({'name': case['name'], 'objectId': case['objectId'], 'expected': case['expected'],
                            'actual': actual, 'passed': passed, 'pageErrors': errors})
            page.screenshot(path=str(Path(destination).with_name(f'behavior-{index}.png')))
            page.close()
        browser.close()
    Path(destination).write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')


if __name__ == '__main__':
    main()
