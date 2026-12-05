"""Validate persisted real-job evidence without making another model request."""
import copy,json,sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'works/process-agent-acceptance'

def verify(first,second,third):
    for job in [first,second,third]:
        assert job['status']=='completed'
        assert job['checks']['passed'] and not job['checks']['missingViews']
        assert job['checks']['revision']==job['revision']
        names={event['name'] for event in job['events']}
        assert {'read_project','get_library','render_preview','check_project'}<=names
    model=first['project']['process']
    assert {o['id'] for o in model['objects']}=={'MX-101','P-101','LT-101','MX-102','P-102','LT-102'}
    for cell in ['cell-a','cell-b']:
        assert sorted(o['kind'] for o in model['objects'] if o['hostId']==cell)==['level','mixer','pump']
    for o in model['objects']:
        assert o['bindings']=={slot:o['id']+'.'+slot for slot in o['slots']}
    assert not first['checks']['unbound']
    assert {c['id'] for c in model['connections']}=={'source-feed','feed-a','feed-b','pass-a','pass-b','lift-a','lift-b','outlet'}
    manual=copy.deepcopy(first['project'])
    next(o for o in manual['process']['objects'] if o['id']=='P-101').update(x=390,title='人工已调整的 A 格泵')
    manual['process']['view']['depth']['labels']['P-101']=[15,5]
    next(c for c in manual['process']['connections'] if c['id']=='lift-a')['vertices']=[[436,350,178]]
    result=second['project']['process']
    assert len(result['objects'])==7
    for old in manual['process']['objects']:assert next(o for o in result['objects'] if o['id']==old['id'])==old
    for old in manual['process']['connections']:assert next(c for c in result['connections'] if c['id']==old['id'])==old
    for old in manual['process']['ports']:assert next(p for p in result['ports'] if p['id']==old['id'])==old
    for view in ['plan','depth']:
        for id,label in manual['process']['view'][view]['labels'].items():assert result['view'][view]['labels'][id]==label
    extra=next(o for o in result['objects'] if o['id']=='P-103')
    assert extra['kind']=='pump' and extra['hostId']=='cell-a' and extra['bindings']=={}
    assert any(c['source']=='P-103:out' and next(p for p in result['ports'] if p['id']==c['target'])['objectId']=='discharge-header' for c in result['connections'])
    after=third['project']['process']
    for key in result:
        if key!='view':assert after[key]==result[key],key
    expected=copy.deepcopy(result['view']);expected['depth']['labels']['P-101'][0]+=10
    assert after['view']==expected
    return {'jobs':[j['id'] for j in [first,second,third]],'checks':['specified six objects, installation hosts, exact demo bindings and eight design connections','new standby pump connected; all old object/port/connection/label edits preserved','only the specified view label changed; current two-view check passed for every real job']}

if __name__=='__main__':
    jobs=[json.loads((OUT/(name+'.json')).read_text(encoding='utf-8')) for name in ['01-text-to-diagram','02-add-standby','03-local-labels']]
    report=verify(*jobs)
    # Inspect the actual current-version screenshots and their diagnostic sidecars.
    for job in jobs:
        folder=OUT/'data/process-agent-jobs'/job['id']
        for view in ['plan','depth']:
            image=folder/(view+'.png');assert image.read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
            diagnostics=json.loads(Path(str(image)+'.json').read_text(encoding='utf-8'))
            assert all(not diagnostics[k] for k in ['problems','pageErrors','labelsOutsideViewport'])
    (OUT/'completion-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print('PASS real-job completion audit: full sample structure, original edits, standby pipe, restricted label diff and current screenshot artifacts')
