"""Render the product view for a domain Agent tool, without touching user tabs."""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

url, output = sys.argv[1:3]
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width':1920,'height':1080})
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='networkidle')
    expect(page.locator('[data-render-ready="true"]')).to_be_attached()
    page.screenshot(path=output)
    problems=page.locator('#diagnostics button.severity-error, #diagnostics button.severity-warning').all_text_contents()
    advisories=page.locator('#diagnostics button.severity-info').all_text_contents()
    tag_sizes=page.locator('.process-piece .label > text:first-of-type').evaluate_all(
        '''elements => elements.map(element => ({
            id: element.closest('.label').dataset.id,
            px: Math.hypot(element.getScreenCTM().c, element.getScreenCTM().d) * Number(element.getAttribute('font-size'))
        }))'''
    )
    problems.extend(f"{tag['id']} 位号缩小到 {tag['px']:.1f} px，请缩短标注偏移并复查"
                    for tag in tag_sizes if tag['px'] < 13.5)
    labels=page.locator('.process-piece .label').evaluate_all('(els)=>els.map(e=>{const b=e.getBoundingClientRect();return {id:e.dataset.id,x:b.x,y:b.y,w:b.width,h:b.height}})')
    canvas=page.locator('.process-stage').bounding_box()
    outside=[b['id'] for b in labels if b['x']<canvas['x']-1 or b['y']<canvas['y']-1 or b['x']+b['w']>canvas['x']+canvas['width']+1 or b['y']+b['h']>canvas['y']+canvas['height']+1]
    report={'problems':problems,'advisories':advisories,'tagSizes':tag_sizes,'pageErrors':errors,'labelsOutsideViewport':outside}
    Path(output+'.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False))
    browser.close()
