import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { createProcessAgent } from '../apps/scada-designer/process/agent-runtime.mjs';
import { createProcessDiscussion } from '../apps/scada-designer/process/discussion.mjs';
import { validateDiscussionProposal } from '../apps/scada-designer/process/discussion-contract.mjs';
import { createProcessProject, validateProcessProject } from '../packages/runtime/studio/process/project.mjs';
import { processIssues } from '../packages/runtime/studio/process/diagnostics.mjs';
import { executeProcessCommands, processRevision } from '../packages/runtime/studio/process/commands.mjs';
import { emptyDocument, graphRoutes, validateNetwork } from '../packages/runtime/studio/process/model.mjs';
import { pumpDemoState, simulatePump } from '../packages/runtime/studio/process/demo.mjs';

const submit=(project,operations)=>executeProcessCommands(project,{baseRevision:processRevision(project),operations}).project;
const base=createProcessProject('three-zone-bio');
validateProcessProject(base);
assert.deepEqual(processIssues(base.process).filter(item=>item.severity==='error'),[]);
const blank={...base,process:emptyDocument()};
const initialized=submit(blank,[{op:'initialize',template:'three-zone-bio',bindExistingDemoPoints:true}]);
assert.deepEqual(initialized,base);
const moves=submit(base,[{op:'moveObject',id:'BL-101',x:-235,y:111}]);
const oldRoutes=graphRoutes(base.process);
const newRoutes=graphRoutes(moves.process);
assert.notDeepEqual(newRoutes[0].points[0],oldRoutes[0].points[0]);
assert.deepEqual(newRoutes[1],oldRoutes[1]);
assert.deepEqual(newRoutes[2],oldRoutes[2]);
const invalid=structuredClone(base);
invalid.process.ports.find(port=>port.id==='DF-102:in').medium='wastewater';
assert.throws(()=>validateNetwork(invalid.process),/介质冲突/);
const lower=submit(base,[{op:'setPipeWaypoints',id:'air-branch-b',points:[[328,102,100],[390,102,100]]}]);
assert.ok(processIssues(lower.process).some(issue=>issue.severity==='error'&&issue.ids.includes('partition')));

const behavior={panel:{openOnClick:true,fields:['run','fault'],actions:['start','stop','reset','invalidate','restore']},labels:{故障:'鼓风机故障'}};
const operation={op:'configureBehavior',id:'BL-101',behavior};
const plan={summary:'设置面板',questions:[],operations:[operation],cases:[]};
assert.throws(()=>validateDiscussionProposal(base,{...plan,questions:['需要哪台设备']}),/澄清/);
assert.throws(()=>validateDiscussionProposal(base,{...plan,operations:[{op:'bindSlot',id:'BL-101',slot:'fault',pointId:'未登记'}]}),/类型或单位/);
assert.throws(()=>validateDiscussionProposal(base,{...plan,operations:[{op:'bindSlot',id:'BL-101',slot:'run',pointId:'LT-101.value'}]}),/类型或单位/);
assert.throws(()=>validateDiscussionProposal(base,{...plan,operations:[{op:'configureBehavior',id:'BL-101',behavior:{...behavior,code:'test'}}]}),/参数无效/);
const configured=submit(base,[operation]);
const running=simulatePump(configured,'BL-101','start');
assert.equal(pumpDemoState(running,'BL-101').state,'运行');
const invalidated=simulatePump(running,'BL-101','invalidate');
assert.equal(pumpDemoState(invalidated,'BL-101').state,'未知');
assert.throws(()=>simulatePump(invalidated,'BL-101','start'),/不允许/);
assert.equal(pumpDemoState(simulatePump(invalidated,'BL-101','restore'),'BL-101').state,'停止');
assert.throws(()=>simulatePump(configured,'BL-101','fault'),/不允许/);

const root=await mkdtemp(path.join(os.tmpdir(),'process-discussion-check-'));
let stop;
const agent=createProcessAgent(root,{launch:()=>{
  const process={stdout:new PassThrough(),stderr:new PassThrough(),exitCode:null};
  return {process,completion:new Promise(resolve=>{stop=()=>{process.exitCode=0;resolve({code:0});};})};
}});
try {
  const job=await agent.start({project:base,mode:'discussion',model:'test/session',prompt:'先讨论'},'http://127.0.0.1');
  while(!stop)await new Promise(resolve=>setTimeout(resolve,10));
  assert.ok((await agent.tool(job.id,'edit_project',{operations:[operation]})).isError);
  const query=await agent.tool(job.id,'search_points',{query:'BL-101.fault'});
  assert.equal(JSON.parse(query.content[0].text)[0].id,'BL-101.fault');
  const proposal=await agent.tool(job.id,'propose_plan',plan);
  assert.ok(!proposal.isError,proposal.content[0].text);
  stop();
  while(agent.status(job.id).status==='running')await new Promise(resolve=>setTimeout(resolve,10));
  const result=agent.status(job.id);
  assert.equal(result.status,'completed');
  assert.deepEqual(result.proposal,plan);
  assert.equal(result.project,undefined);
  assert.deepEqual(agent.draft(job.id),base);
  const id='local-discussion-test';
  let fixtureStatus='running';
  const runner={
    start:async()=>({id:'job-test'}),
    status:()=>({status:fixtureStatus,events:[],id:'job-test',baseRevision:processRevision(base),proposal:plan}),
    cancel:async()=>{fixtureStatus='canceled';},
  };
  const projects={read:async()=>({draft:base})};
  const service=createProcessDiscussion(root,projects,runner);
  const opened=await service.act(id,'open',{},'http://127.0.0.1');
  const call=(action,extra={})=>service.act(id,action,{sessionId:opened.id,...extra},'http://127.0.0.1');
  await assert.rejects(()=>call('generate',{proposalId:'unconfirmed'}),{status:409});
  assert.equal((await call('message',{message:'先讨论',model:'test/session'})).status,'discussing');
  assert.equal((await call('cancel')).status,'idle');
  assert.equal((await service.status(id)).preview,null);
  const recovered=createProcessDiscussion(root,projects,runner);
  assert.equal((await recovered.status(id)).messages[0].text,'先讨论');
  assert.equal((await recovered.status(id)).draftRevision,processRevision(base));
  fixtureStatus='completed';
  await call('message',{message:'改面板',model:'test/session'});
  const discussed=await service.status(id);
  assert.ok(discussed.proposal);
  assert.equal(discussed.draftRevision,processRevision(base));
  await assert.rejects(()=>call('generate',{proposalId:'old-proposal'}),{status:409});
  await assert.rejects(()=>call('generate',{proposalId:discussed.proposal.id}),/行为验收用例/);
} finally {
  await agent.close();
  assert.equal(path.dirname(path.resolve(root)),path.resolve(os.tmpdir()));
  await rm(root,{recursive:true,force:true});
}
console.log('PASS three-zone geometry, media validation, demo protections, proposal gates, discussion restore and cancellation');
