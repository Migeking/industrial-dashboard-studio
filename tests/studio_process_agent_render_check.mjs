// Actual product rendering and controller gate; model execution is a fixture.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { createProcessAgent } from '../apps/scada-designer/process/agent-runtime.mjs';
import { createProcessProject } from '../packages/runtime/studio/process/project.mjs';
import { emptyDocument } from '../packages/runtime/studio/process/model.mjs';

const target=process.argv[2]||'http://127.0.0.1:8154';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'process-agent-render-'));
const out=path.resolve('works/process-agent-acceptance');await fs.mkdir(out,{recursive:true});
let finish,launched;
const controller=createProcessAgent(dir,{launch:()=>{
  const process={stdout:new PassThrough(),stderr:new PassThrough(),exitCode:null};launched=true;
  return{process,completion:new Promise(resolve=>{finish=()=>{process.exitCode=0;resolve({code:0});};})};
}});
const proxy=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/process-agent/draft'){
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify(controller.draft(url.searchParams.get('job'))));return;
    }
    const response=await fetch(target+req.url);res.writeHead(response.status,{'Content-Type':response.headers.get('content-type')||'application/octet-stream'});res.end(Buffer.from(await response.arrayBuffer()));
  }catch(e){res.writeHead(500);res.end(JSON.stringify({error:e.message}));}
});
await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+proxy.address().port;
const text=result=>{assert.ok(!result.isError,result.content?.[0]?.text);return JSON.parse(result.content[0].text);};
try{
  const project=createProcessProject();project.process=emptyDocument();
  const job=await controller.start({project,model:'fixture/render',prompt:'建立工艺'},base);
  while(!launched)await new Promise(resolve=>setTimeout(resolve,5));
  text(await controller.tool(job.id,'initialize',{template:'dual-cell-equalization',bindExistingDemoPoints:true}));
  let revision=text(await controller.tool(job.id,'read_project')).revision;
  text(await controller.tool(job.id,'edit_project',{baseRevision:revision,operations:[{op:'moveObject',id:'P-101',x:390,y:290},{op:'addEquipment',id:'P-103',kind:'pump',title:'A 格备用提升泵',hostId:'cell-a',x:250,y:290}]}));
  for(const view of ['plan','depth']){
    const rendered=await controller.tool(job.id,'render_preview',{view});const report=text(rendered);
    assert.deepEqual(report.problems,[],JSON.stringify(report));assert.deepEqual(report.pageErrors,[]);assert.deepEqual(report.labelsOutsideViewport,[]);
    assert.equal(rendered.content[1].type,'image');assert.ok(rendered.content[1].data.length>10000);
    await fs.copyFile(path.join(dir,'process-agent-jobs',job.id,view+'.png'),path.join(out,'tool-'+view+'.png'));
  }
  assert.equal(text(await controller.tool(job.id,'check_project')).passed,true);
  revision=text(await controller.tool(job.id,'read_project')).revision;
  text(await controller.tool(job.id,'edit_project',{baseRevision:revision,operations:[{op:'moveLabel',id:'P-101',view:'depth',x:10,y:0}]}));
  const stale=text(await controller.tool(job.id,'check_project'));assert.equal(stale.passed,false);assert.deepEqual(stale.missingViews,['plan','depth']);
  for(const view of ['plan','depth'])text(await controller.tool(job.id,'render_preview',{view}));
  assert.equal(text(await controller.tool(job.id,'check_project')).passed,true);finish();
  while(controller.status(job.id).status==='running')await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal(controller.status(job.id).status,'completed');assert.equal(controller.status(job.id).project.process.objects.length,7);
  await fs.writeFile(path.join(out,'render-verification.json'),JSON.stringify({checks:['actual product screenshots returned by MCP render tool for both views','standby pump installation and labels have no default conflicts','any edit invalidates both previous renders','only current passing renders/check make preview ready'],model:'fixture execution, not real-model acceptance'},null,2));
  console.log('PASS actual render tool: both PNGs, geometry/screen diagnostics, render revision invalidation and ready gate (fixture model execution)');
}finally{
  await controller.close();await new Promise(resolve=>proxy.close(resolve));
  assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));await fs.rm(dir,{recursive:true,force:true});
}
