"""Exercise two single-canvas conversations with a real configured OpenCode model."""
import copy
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'works/process-dialogue-review/evidence'
BASE = sys.argv[1]
MODEL = os.environ['PROCESS_AGENT_MODEL']
ORIGINAL = ROOT / 'works/process-milestone/live/03-local-discharge.json'


def jsonfile(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')


def request(route, payload=None, query=None, status=200, binary=False):
    url = BASE + route + ('?' + urlencode(query) if query else '')
    req = Request(url, data=None if payload is None else json.dumps(payload).encode(), headers={'Content-Type':'application/json'})
    try:
        with urlopen(req, timeout=30) as response:
            result, code = response.read(), response.status
    except HTTPError as error:
        result, code = error.read(), error.code
    assert code == status, (route, code, result[:1200])
    return result if binary else json.loads(result)


def fixtures():
    script = """import {createProcessProject} from './packages/runtime/studio/process/project.mjs';
      import {emptyDocument} from './packages/runtime/studio/process/model.mjs';
      const p=createProcessProject('three-zone-bio');p.process=emptyDocument();console.log(JSON.stringify(p));"""
    blank = json.loads(subprocess.check_output(['node','--input-type=module','-e',script], cwd=ROOT))
    dual = json.loads(ORIGINAL.read_text(encoding='utf-8'))['project']
    rows = json.loads(dual['source']['data'])
    target = next(point for point in rows['points'] if point['id']=='P-101.fault')
    rows['points'].append({**target,'id':'P-101.fault.review','label':'P-101 评审故障反馈','value':False})
    mapping = next(point for point in dual['mappings'] if point['id']=='P-101.fault')
    dual['mappings'].append({**mapping,'id':'P-101.fault.review','keyValue':'P-101.fault.review','label':'P-101 评审故障反馈'})
    dual['source']['data'] = json.dumps(rows, ensure_ascii=False)
    return blank, dual


class Task:
    def __init__(self, name, project):
        self.label, self.base = name, project
        self.folder = OUT / name
        self.folder.mkdir(parents=True, exist_ok=True)
        self.project = request('/api/projects',{'name':'对话验收 · '+name,'doc':project},status=201)['id']
        self.session = self.api('open',{})
        jsonfile(self.folder/'project-before.json',project)
        print(name,self.project,self.session['id'],flush=True)
        self.preview = None

    @classmethod
    def resume(cls,name,project):
        task=cls.__new__(cls)
        task.label=name
        task.folder=OUT/name
        task.project=project
        task.base=json.loads((task.folder/'project-before.json').read_text(encoding='utf-8'))
        task.session=task.api('status')
        task.preview=task.api('preview',ticket=task.session['preview']['id'])
        return task

    def api(self, action, payload=None, **kwargs):
        return request('/api/process-discussion/'+action,payload,{'project':self.project,**kwargs})

    def action(self, name, **payload):
        return self.api(name,{'sessionId':self.session['id'],**payload})

    def stored(self):
        return request('/api/draft',query={'project':self.project})

    def wait(self, kind):
        deadline=time.monotonic()+650
        while self.session['status']==kind and time.monotonic()<deadline:
            time.sleep(1.5)
            self.session=self.api('status')
        assert self.session['status']=='idle', self.session['status']
        return self.session

    def discuss(self, turn, prompt, expected_ops):
        last=self.session['draftRevision']
        self.session=self.action('message',message=prompt,model=MODEL)
        self.wait('discussing')
        jsonfile(self.folder/f'{turn}-discussion.json',self.session)
        assert not self.session['error'], self.session['error']
        assert self.session['draftRevision']==last and self.stored()==self.base
        result=self.session['messages'][-1]
        assert result['role']=='assistant', result
        ops=result['proposal']['operations']
        assert [op['op'] for op in ops]==expected_ops, result
        assert 'propose_plan' in {event['name'] for event in result['tools']}
        print(self.label,turn,'proposal',[op['op'] for op in ops],flush=True)
        return result

    def generate(self, turn):
        proposal=self.api('status')['proposal']
        self.session=self.action('generate',proposalId=proposal['id'])
        self.wait('rendering')
        return self.capture(turn)

    def capture(self,turn,require_pass=True):
        jsonfile(self.folder/f'{turn}-preview.json',self.session)
        candidate=self.session['preview']
        assert not self.session['error'] and candidate and (candidate['passed'] or not require_pass), (self.session['error'],candidate)
        assert self.stored()==self.base
        args={'project':self.project,'ticket':candidate['id']}
        self.preview=self.api('preview',ticket=candidate['id'])
        for name in ('plan.png','depth.png','behavior.json'):
            (self.folder/f'{turn}-{name}').write_bytes(request('/api/process-discussion/artifact',query={**args,'name':name},binary=True))
        jsonfile(self.folder/f'{turn}-candidate.json',self.preview)
        print(self.label,turn,'preview',candidate['revision'],'cases',len(candidate['behavior']),flush=True)
        return self.preview

    def apply(self):
        older = self.session['preview']['id']
        unrelated = {**self.base,'title':self.base['title']+' · 新版本'}
        request('/api/draft',unrelated,{'project':self.project})
        rejected = request('/api/process-discussion/apply',{'sessionId':self.session['id'],'previewId':older},
                           {'project':self.project},status=409)
        assert '工程版本已变化' in rejected['error'] and self.stored()==unrelated
        request('/api/draft',self.base,{'project':self.project})
        result=self.action('apply',previewId=self.session['preview']['id'])
        self.session=result['session']
        assert result['project']==self.preview==self.stored()
        jsonfile(self.folder/'project-applied.json',result['project'])
        jsonfile(self.folder/'session.json',self.session)
        return result['project']

    def offline(self, project):
        file=self.folder/'离线演示.html'
        file.write_bytes(request('/api/process-export',project,binary=True))
        return file


def get_object(project,id):
    return next(item for item in project['process']['objects'] if item['id']==id)


def get_connection(project,id):
    return next(item for item in project['process']['connections'] if item['id']==id)


def bio_case(blank):
    task=Task('三分区生化池',blank)
    task.discuss('01','先只确认范围，暂不提出命令。我计划做一个三分区池，但还没告诉你哪几区曝气。请问一个澄清问题，operations 和 cases 为空。',[])
    assert task.session['messages'][-1]['questions'] and task.session['proposal'] is None
    task.discuss('02','混合区只混合，两个曝气区接空气总管。先只提出一个 initialize 命令，用 three-zone-bio 模板，bindExistingDemoPoints 为 true。暂不改位置、面板或折点。', ['initialize'])
    first=task.generate('02')
    assert set(c['id'] for c in first['process']['connections'])=={'air-supply','air-branch-b','air-branch-c'}
    task.discuss('03','现在只做三项操作，按此顺序：把 BL-101 移到 x=-232,y=110；修改 air-branch-c 的 points 为 [[820,174,184],[850,174,184],[850,237,184],[820,237,184]]；为 BL-101 配置点击打开实例面板，显示 run、fault，支持 start、stop、reset，故障文字为“鼓风机故障”。保持另一支路和绑定。用两个浏览器用例，正常停止时允许确认启动并变为运行，故障时禁止启动并显示该故障文字。', ['moveObject','setPipeWaypoints','configureBehavior'])
    last=task.generate('03')
    assert get_object(last,'BL-101')['x']==-232
    assert get_connection(last,'air-branch-b')==get_connection(first,'air-branch-b')
    assert get_object(last,'BL-101')['bindings']==get_object(first,'BL-101')['bindings']=={'run':'BL-101.run','fault':'BL-101.fault'}
    assert len(task.session['preview']['behavior'])>=2
    result=task.apply()
    return task,task.offline(result)


def dual_case(base):
    task=Task('双格调节池副本',base)
    task.discuss('01','只为 P-101 增加行为配置：点击打开该实例面板，显示 run、fault，仅提供 start、stop、reset；故障文字“提升泵故障”。其他设备、绑定、折点和标注保留。只提供一个验收用例：反馈有效且故障为 true 时显示该故障文字，start 禁止。只输出一个 configureBehavior 命令。', ['configureBehavior'])
    first=task.generate('01')
    return rebind_dual(task,first)


def rebind_dual(task,first):
    task.discuss('02','沿用刚才预演，只把 P-101 的 fault 槽换绑为已登记的 P-101.fault.review。只输出一个 bindSlot 命令。纠正旧用例：泵已运行时禁止重复启动。只保留这两个用例：一是故障质量 good、故障值 true，显示提升泵故障且禁止启动；二是故障质量 bad，面板状态未知且禁止启动。', ['bindSlot'])
    candidate=task.generate('02')
    expected=copy.deepcopy(first)
    get_object(expected,'P-101')['bindings']['fault']='P-101.fault.review'
    assert candidate==expected
    assert any(item['actual'].get('state')=='未知' for item in task.session['preview']['behavior'])
    result=task.apply()
    path=task.offline(result)
    assert task.action('undo')['project']==task.base==task.stored()
    return task,path


def offline_browser(task,path,address,state):
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch()
        page=browser.new_context(offline=True,viewport={'width':1920,'height':1080}).new_page()
        http=[]
        page.on('request',lambda req:http.append(req.url) if req.url.startswith(('http:','https:')) else None)
        page.goto(path.as_uri())
        expect(page.locator('[data-render-ready="true"]')).to_be_attached()
        page.locator(f'.process-piece .label[data-id="{address}"] rect').click()
        panel=page.locator('.process-pump-panel')
        expect(panel.get_by_role('heading',name=address,exact=True)).to_be_visible()
        expect(panel.locator('[data-state]')).to_have_text(state)
        page.screenshot(path=str(task.folder/'离线实例面板.png'))
        assert not http,http
        browser.close()


def recovered_ui(task):
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch()
        page=browser.new_page(viewport={'width':1920,'height':1080})
        page.goto(f'{BASE}/process-editor?project={task.project}')
        expect(page.locator('[data-render-ready="true"]')).to_be_attached()
        page.get_by_role('button',name='生成式对话',exact=True).click()
        expect(page.locator('.discussion-messages li[data-role="assistant"]')).to_have_count(3)
        expect(page.get_by_role('region',name='当前草稿验证')).to_contain_text('检查通过')
        page.screenshot(path=str(task.folder/'对话恢复.png'))
        browser.close()


def digest():
    paths=[ROOT/'apps/scada-designer/server.mjs',ROOT/'apps/scada-designer/deployment.mjs',ROOT/'packages/components/studio/process-stage.mjs']
    for folder in [ROOT/'apps/scada-designer/process',ROOT/'packages/runtime/studio/process']:
        paths.extend(path for path in folder.iterdir() if path.is_file() and path.suffix in ('.mjs','.css','.html','.py'))
    return {str(path.relative_to(ROOT)):hashlib.sha256(path.read_bytes()).hexdigest() for path in sorted(paths)}


if __name__=='__main__':
    assert os.environ.get('STUDIO_AGENT_LIVE')=='1','opt in to real model use'
    before=digest()
    jsonfile(OUT/'source-fingerprint-before.json',before)
    baseline=ORIGINAL.read_bytes()
    if len(sys.argv)==4:
        bio=Task.resume('三分区生化池',sys.argv[2])
        other=Task.resume('双格调节池副本',sys.argv[3])
        first_started=min(datetime.fromisoformat(entry['at'].replace('Z','+00:00')).timestamp()
                          for entry in bio.session['messages'])
        assert all((ROOT/path).stat().st_mtime<=first_started for path in before)
        failures=[item for item in other.session['preview']['behavior'] if not item['passed']]
        assert failures and all(case['expected']['state']=='运行' and case['expected']['enabled']
                                and case['actual']['enabled'] is False for case in failures)
        rejected=request('/api/process-discussion/apply',{'sessionId':other.session['id'],'previewId':other.session['preview']['id']},
                         {'project':other.project},status=409)
        assert '当前草稿' in rejected['error']
        first=other.capture('01',require_pass=False)
        bio_html=bio.folder/'离线演示.html'
        other,dual_html=rebind_dual(other,first)
    else:
        blank,dual=fixtures()
        bio,bio_html=bio_case(blank)
        other,dual_html=dual_case(dual)
    recovered_ui(bio)
    offline_browser(bio,bio_html,'BL-101','停止')
    offline_browser(other,dual_html,'P-101','运行')
    assert before==digest() and baseline==ORIGINAL.read_bytes()
    jsonfile(OUT/'verification.json',{'provider':MODEL,'projects':[bio.project,other.project],
        'conversations':[bio.session['id'],other.session['id']],'sourceFilesUnchanged':before})
    print('PASS two real multi-turn single-canvas tasks, offline interactions and immutable source',flush=True)
