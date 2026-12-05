"""Opt-in real OpenCode acceptance; uses configured credentials, never reads keys."""
import json, os, sys, subprocess, time
from pathlib import Path
from urllib.request import Request, urlopen

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'works/process-agent-acceptance';OUT.mkdir(exist_ok=True)
BASE=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8154'
MODEL=os.environ.get('PROCESS_AGENT_MODEL','opencode/gpt-6.1-sol')
if os.environ.get('STUDIO_AGENT_LIVE')!='1':raise SystemExit('Set STUDIO_AGENT_LIVE=1 to run real OpenCode model requests')

def api(route,data=None):
    req=Request(BASE+route,data=None if data is None else json.dumps(data).encode(),headers={'Content-Type':'application/json'})
    with urlopen(req,timeout=15) as r:return json.load(r)
def factory():
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',"import{createProcessProject}from'./packages/runtime/studio/process/project.mjs';process.stdout.write(JSON.stringify(createProcessProject()));"],cwd=ROOT))
def run(name,project,prompt,mode='edit',ids=None):
    job=api('/api/process-agent/start',{'project':project,'prompt':prompt,'model':MODEL,'mode':mode,'allowedIds':ids or []})
    print(name,job['id'],'started',flush=True);last=0
    while job['status']=='running':
        time.sleep(2);job=api('/api/process-agent/status?job='+job['id'])
        for e in job['events'][last:]:print(name,e['name'],e['detail'],flush=True)
        last=len(job['events'])
    (OUT/(name+'.json')).write_text(json.dumps(job,ensure_ascii=False,indent=2),encoding='utf-8')
    assert job['status']=='completed',(job['status'],job['error'])
    assert job['checks']['passed'] and not job['checks']['missingViews']
    assert {'read_project','get_library','render_preview','check_project'}<={e['name'] for e in job['events']}
    return job

baseline=factory()
empty=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import{emptyDocument}from'./packages/runtime/studio/process/model.mjs';process.stdout.write(JSON.stringify(emptyDocument()));"],cwd=ROOT))
blank=json.loads(json.dumps(baseline));blank['process']=empty
first=run('01-text-to-diagram',blank,'从这个空白画布建立双格调节池：A、B 每格各有潜水搅拌机、出水泵、液位计，来水分配到两格，两条提升支路汇入出水总管。使用已提供的同名演示测点，保留独立可编辑对象。检查并展示 2D 和 2.5D。')
assert len(first['project']['process']['objects'])==6
assert not first['checks']['unbound']

manual=json.loads(json.dumps(first['project']))
pump=next(o for o in manual['process']['objects'] if o['id']=='P-101');pump.update(x=390,title='人工已调整的 A 格泵')
manual['process']['view']['depth']['labels']['P-101']=[15,5]
next(c for c in manual['process']['connections'] if c['id']=='lift-a')['vertices']=[[436,350,178]]
second=run('02-add-standby',manual,'在 A 格增加一台备用提升泵 P-103，连接出水汇管，采用池底底座和导轨。不要移动、改名、重绑现有对象，不改变已有手动折点或标注；备用泵暂无新点表，保留待绑定。检查两个视图。')
result=second['project']['process'];assert len(result['objects'])==7
for old in manual['process']['objects']:assert next(o for o in result['objects'] if o['id']==old['id'])==old
for c in manual['process']['connections']:assert next(o for o in result['connections'] if o['id']==c['id'])==c
for view in ['plan','depth']:
    for id,label in manual['process']['view'][view]['labels'].items():assert result['view'][view]['labels'][id]==label
assert next(o for o in result['objects'] if o['id']=='P-103')['bindings']=={}

third=run('03-local-labels',second['project'],'只把 P-101 的 2.5D 标注相对当前位置向右微调 10 个画布单位，2D 标注不动。不要改变任何设备、安装关系、管线、绑定或其他标注。重新渲染并检查两个视图。','labels',['P-101'])
after=third['project']['process'];before=second['project']['process']
for key in before:
    if key!='view':assert after[key]==before[key],key
expected=json.loads(json.dumps(before['view']));expected['depth']['labels']['P-101'][0]+=10
assert after['view']==expected
(OUT/'live-verification.json').write_text(json.dumps({'model':MODEL,'jobs':[first['id'],second['id'],third['id']],'checks':['real OpenCode text to editable dual-cell diagram with explicit demo bindings','manual equipment edits, names, bindings, vertices and labels preserved when adding standby pump','label-only scope preserves every other field; both actual product views rendered and checked']},ensure_ascii=False,indent=2),encoding='utf-8')
print('PASS real OpenCode three-task acceptance',flush=True)
