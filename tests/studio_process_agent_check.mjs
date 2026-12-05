// Deterministic job-controller checks. This is not the real-model acceptance.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { spawn } from 'node:child_process';
import { createProcessAgent } from '../apps/scada-designer/process/agent-runtime.mjs';
import { createProcessProject } from '../packages/runtime/studio/process/project.mjs';
import { processRevision } from '../packages/runtime/studio/process/commands.mjs';

const dir=await fs.mkdtemp(path.join(os.tmpdir(),'process-agent-check-'));
let complete,launched;
const controller=createProcessAgent(dir,{launch:()=>{
  const process={stdout:new PassThrough(),stderr:new PassThrough(),exitCode:null};
  launched=true;return{process,completion:new Promise(resolve=>{complete=()=>{process.exitCode=0;resolve({code:0});};})};
}});
const input={project:createProcessProject(),model:'test/fixture',prompt:'仅修改标注',mode:'labels',allowedIds:['P-101']};
const text=result=>JSON.parse(result.content[0].text);
try{
  await assert.rejects(()=>controller.start({...input,model:'invalid'},'http://127.0.0.1:1'),/provider\/model/);
  const starts=await Promise.allSettled([controller.start(input,'http://127.0.0.1:1'),controller.start(input,'http://127.0.0.1:1')]);
  assert.deepEqual(starts.map(r=>r.status),['fulfilled','rejected']);assert.match(starts[1].reason.message,/运行中/);const job=starts[0].value;
  while(!launched)await new Promise(resolve=>setTimeout(resolve,5));
  await assert.rejects(()=>controller.start(input,'http://127.0.0.1:1'),/运行中/);
  let state=text(await controller.tool(job.id,'read_project'));
  assert.deepEqual(state.project,input.project);
  let result=await controller.tool(job.id,'edit_project',{baseRevision:state.revision,operations:[{op:'moveObject',id:'P-101',x:390,y:290}]});assert.equal(result.isError,true);assert.deepEqual(controller.draft(job.id),input.project);
  result=await controller.tool(job.id,'edit_project',{baseRevision:state.revision,operations:[{op:'moveLabel',id:'P-102',view:'depth',x:10,y:0}]});assert.equal(result.isError,true);
  result=await controller.tool(job.id,'edit_project',{baseRevision:'stale',operations:[{op:'moveLabel',id:'P-101',view:'depth',x:10,y:0}]});assert.equal(result.isError,true);
  result=await controller.tool(job.id,'edit_project',{baseRevision:state.revision,operations:[{op:'moveLabel',id:'P-101',view:'depth',x:10,y:0}]});assert.ok(!result.isError);
  const draft=controller.draft(job.id);assert.deepEqual(draft.process.objects,input.project.process.objects);assert.deepEqual(draft.process.view.depth.labels['P-101'],[10,0]);assert.equal(processRevision(input.project),job.baseRevision);
  assert.equal(text(await controller.tool(job.id,'check_project')).passed,false);
  complete();
  while(controller.status(job.id).status==='running')await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal(controller.status(job.id).status,'failed');assert.match(controller.status(job.id).error,/渲染与检查/);
  launched=false;
  const canceled=await controller.start(input,'http://127.0.0.1:1');
  while(!launched)await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal((await controller.cancel(canceled.id)).status,'canceled');
  assert.equal((await controller.tool(canceled.id,'edit_project',{baseRevision:canceled.baseRevision,operations:[{op:'moveLabel',id:'P-101',view:'depth',x:99,y:0}]})).isError,true);
  assert.deepEqual(controller.draft(canceled.id),input.project);complete();
  let owned,descendant;
  const processes=createProcessAgent(dir,{launch:()=>{
    owned=spawn(process.execPath,['-e',"const{spawn}=require('node:child_process');const c=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{windowsHide:true});console.log(c.pid);setInterval(()=>{},1000)"],{windowsHide:true});
    owned.stdout.on('data',chunk=>{const n=Number(chunk.toString().trim());if(n)descendant=n;});
    return{process:owned,completion:new Promise((resolve,reject)=>{owned.once('error',reject);owned.once('close',code=>resolve({code}));})};
  }});
  const active=await processes.start(input,'http://127.0.0.1:1');
  while(!descendant)await new Promise(resolve=>setTimeout(resolve,5));
  process.kill(owned.pid,0);process.kill(descendant,0);
  await processes.cancel(active.id);
  assert.throws(()=>process.kill(owned.pid,0));
  if(process.platform==='win32')assert.throws(()=>process.kill(descendant,0));
  else try{process.kill(descendant,'SIGTERM');}catch{}
  assert.equal(processes.status(active.id).status,'canceled');
  console.log('PASS job controller: scope, stale draft, independent edits, single active job, render/check completion gate, cancellation and late-tool rejection (fixture runtime)');
}finally{await controller.close();assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));await fs.rm(dir,{recursive:true,force:true});}
