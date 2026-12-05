import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { executeProcessCommands, processRevision } from '../../../packages/runtime/studio/process/commands.mjs';
import { processIssues } from '../../../packages/runtime/studio/process/diagnostics.mjs';
import { validateProcessProject } from '../../../packages/runtime/studio/process/project.mjs';
import { validateBehaviorCases, validateDiscussionProposal } from './discussion-contract.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const call=promisify(execFile);
const revision=processRevision;
const conflict=message=>Object.assign(Error(message),{status:409});
const applyCommands=(project,operations)=>executeProcessCommands(project,{baseRevision:revision(project),operations});

export function createProcessDiscussion(dataDir,projects,agent){
  const root=path.join(dataDir,'process-discussions');
  const renders=new Map();
  const queues=new Map();
  const file=id=>path.join(root,id,'session.json');
  function folder(id){
    if(!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)||id==='local')throw Error('请先保存一张独立工程画面');
    return path.join(root,id);
  }
  function exclusive(id,work){
    folder(id);
    const task=(queues.get(id)||Promise.resolve()).then(work);
    const settled=task.catch(()=>{});
    queues.set(id,settled);
    void settled.then(()=>{if(queues.get(id)===settled)queues.delete(id);});
    return task;
  }
  async function read(id){
    folder(id);
    try{return JSON.parse(await fs.readFile(file(id),'utf8'));}
    catch(error){if(error.code==='ENOENT')return null;throw error;}
  }
  async function write(id,session){
    await fs.mkdir(folder(id),{recursive:true});
    const temporary=file(id)+'.tmp';
    await fs.writeFile(temporary,JSON.stringify(session,null,2));
    await fs.rename(temporary,file(id));
  }
  function add(session,role,text,entry={}){
    session.messages.push({id:randomUUID(),at:new Date().toISOString(),role,text,...entry});
  }
  function envelope(session){
    if(!session)return null;
    return {
      id:session.id, status:session.status, messages:session.messages, proposal:session.proposal,
      baseRevision:revision(session.base), draftRevision:revision(session.draft),
      preview:session.preview, applied:session.applied||null, stale:!!session.stale, error:session.error||'',
    };
  }
  async function update(id,session){
    if(!session)return null;
    if(session.status==='discussing'){
      let job;
      try{job=agent.status(session.job);}
      catch{
        session.status='idle';
        session.error='服务已重启，本轮讨论中断，可继续发送消息';
        add(session,'system',session.error);
      }
      if(job?.status==='running')return session;
      if(job){
        session.status='idle';
        if(job.status==='completed'){
          const proposal=validateDiscussionProposal(session.draft,job.proposal);
          const item={...proposal,id:randomUUID(),draftRevision:job.baseRevision,agentJob:job.id};
          if(proposal.operations.length)session.proposal=item;
          add(session,'assistant',proposal.summary,{questions:proposal.questions,proposal:item,tools:job.events});
        }else{
          session.error=job.error||'本轮讨论已取消';
          add(session,'system',session.error,{tools:job.events});
        }
      }
      await write(id,session);
    }
    if(session.status==='rendering'&&!renders.has(id)){
      session.status='idle';
      session.error='服务已重启，本次预演中断，可重新生成';
      add(session,'system',session.error);
      await write(id,session);
    }
    if(!session.applied && session.preview?.passed){
      const project=await projects.read(id,false);
      const stored=project.processDiscussionCommit;
      session.stale=revision(project.draft)!==revision(session.base);
      if(stored?.previewId===session.preview.id && stored.sessionId===session.id){
        session.applied={revision:stored.afterRevision,previewId:stored.previewId};
        await write(id,session);
      }
    }
    if(session.applied&&!session.applied.undone){
      const stored=(await projects.read(id,false)).processDiscussionCommit;
      if(stored?.sessionId===session.id&&stored.undone){
        session.applied.undone=true;
        await write(id,session);
      }
    }
    return session;
  }
  const ready=async id=>update(id,await read(id));
  function editable(session){
    if(!session)throw Error('请先开启对话');
    if(session.applied)throw conflict('此任务已应用，可开启新任务');
    if(session.status!=='idle')throw conflict('当前操作尚未结束');
  }
  function scenarioProject(project,test){
    if(!test.feedback.length)return project;
    const device=project.process.objects.find(object=>object.id===test.objectId);
    return applyCommands(project,test.feedback.map(input=>({
      op:'setDemoPoint',pointId:device.bindings[input.slot],value:input.value,quality:input.quality,
    }))).project;
  }
  async function runPreview(id,session,task,baseUrl){
    const {candidate,cases,proposal,controller}=task;
    const dir=path.join(folder(id),session.id,task.id);
    const query=new URLSearchParams({project:id,ticket:task.id});
    const url=baseUrl+'/process-view?'+query;
    try{
      await fs.mkdir(dir,{recursive:true});
      const options={windowsHide:true,timeout:90000,signal:controller.signal,maxBuffer:1024*1024};
      const python=process.env.PYTHON_BIN||'python';
      const reports={};
      for(const view of ['plan','depth']){
        const output=path.join(dir,view+'.png');
        await call(python,['-X','utf8',path.join(here,'render-preview.py'),url+'&view='+view,output],options);
        reports[view]=JSON.parse(await fs.readFile(output+'.json','utf8'));
      }
      const suite=path.join(dir,'cases.json');
      await fs.writeFile(suite,JSON.stringify(cases));
      const behavior=path.join(dir,'behavior.json');
      if(cases.length)await call(python,['-X','utf8',path.join(here,'check-behavior.py'),url,suite,behavior],options);
      else await fs.writeFile(behavior,'[]');
      const actual=JSON.parse(await fs.readFile(behavior,'utf8'));
      const model=processIssues(candidate.process);
      const passed=!candidate.process.empty&&model.every(issue=>issue.severity==='info')&&
        Object.values(reports).every(report=>!report.problems.length&&!report.pageErrors.length&&!report.labelsOutsideViewport.length)&&
        actual.length===cases.length&&actual.every(result=>result.passed);
      await exclusive(id,async()=>{
        const latest=await read(id);
        if(renders.get(id)!==task||controller.signal.aborted||latest?.id!==session.id)return;
        latest.status='idle';
        latest.draft=candidate;
        latest.cases=cases;
        latest.proposal=null;
        latest.preview={id:task.id,revision:revision(candidate),passed,reports,model,behavior:actual,
          changes:task.changes,commands:task.caseOnly?[]:proposal.operations,
          accumulated:[...(latest.preview?.accumulated||[]),...(task.caseOnly?[]:proposal.operations)]};
        add(latest,'system',passed?'当前草稿的双视图与行为检查通过':'当前草稿需要修正，可继续对话',{previewId:task.id});
        await write(id,latest);
        renders.delete(id);
      });
    }catch(error){
      await exclusive(id,async()=>{
        const latest=await read(id);
        if(renders.get(id)!==task||latest?.id!==session.id)return;
        renders.delete(id);
        latest.status='idle';
        latest.error=controller.signal.aborted?'预演已取消':'预演运行失败：'+String(error.stderr||error.message).slice(-800);
        add(latest,'system',latest.error);
        await write(id,latest);
      });
    }
  }
  async function recheck(id,session,task,baseUrl){
    renders.set(id,task);
    session.status='rendering';
    session.error='';
    try{await write(id,session);}catch(error){renders.delete(id);throw error;}
    void runPreview(id,session,task,baseUrl);
    return envelope(session);
  }
  return {
    status:id=>exclusive(id,async()=>envelope(await ready(id))),
    async preview(id,ticket,test){
      folder(id);
      const task=renders.get(id);
      if(task?.id===ticket){
        if(test===null)return task.candidate;
        if(!/^\d+$/.test(test)||!task.cases[Number(test)])throw Error('验收用例不存在');
        return scenarioProject(task.candidate,task.cases[Number(test)]);
      }
      const session=await read(id);
      if(!session?.preview||session.preview.id!==ticket||test!==null)throw Error('预演不存在或已过期');
      return session.draft;
    },
    async artifact(id,ticket,name){
      folder(id);
      const session=await read(id);
      if(session?.preview?.id!==ticket||!['plan.png','depth.png','behavior.json'].includes(name))throw Error('预演附件不存在');
      return fs.readFile(path.join(folder(id),session.id,ticket,name));
    },
    act(id,action,input,baseUrl){return exclusive(id,async()=>{
      let session=await ready(id);
      if(action==='open'){
        if(session)return envelope(session);
        const {draft}=await projects.read(id,false);
        validateProcessProject(draft);
        session={id:randomUUID(),base:draft,draft,status:'idle',messages:[],proposal:null,preview:null,cases:[]};
        await write(id,session);
        return envelope(session);
      }
      if(!session || input.sessionId!==session.id)throw conflict('对话任务已更换，请重新载入');
      if(action==='cancel'){
        if(session.status==='discussing')await agent.cancel(session.job);
        const task=renders.get(id);
        if(task){
          task.controller.abort();
          renders.delete(id);
          session.status='idle';
          session.error='预演已取消';
          add(session,'system',session.error);
          await write(id,session);
        }
        return envelope(await ready(id));
      }
      if(action==='restart'){
        if(session.status!=='idle')throw conflict('当前操作尚未结束');
        const {draft}=await projects.read(id,false);
        validateProcessProject(draft);
        await fs.writeFile(path.join(folder(id),session.id+'.json'),JSON.stringify(session,null,2));
        session={id:randomUUID(),base:draft,draft,status:'idle',messages:[],proposal:null,preview:null,cases:[]};
        await write(id,session);
        return envelope(session);
      }
      if(action==='undo'){
        if(!session.applied)throw Error('没有已应用的对话修改');
        return projects.edit(id,state=>{
          const commit=state.processDiscussionCommit;
          if(commit?.sessionId!==session.id||commit.undone||revision(state.draft)!==commit.afterRevision)throw conflict('工程已继续修改或已撤销，无法重复撤销此任务');
          state.draft=commit.before;
          // Retain the commit identity for recovery and prevent replay.
          commit.undone=true;
          return {project:state.draft,revision:revision(state.draft)};
        });
      }
      editable(session);
      if(action==='discard-proposal'){
        if(session.proposal?.id!==input.proposalId)throw conflict('方案已变化，请重新载入');
        session.proposal=null;
        add(session,'system','已放弃待确认方案，保留当前草稿');
        await write(id,session);
        return envelope(session);
      }
      if(action==='message'){
        if(typeof input.message!=='string'||!input.message.trim()||input.message.length>4000)throw Error('请输入 1～4000 字的讨论内容');
        if(session.messages.length>=120)throw Error('本任务已达到会话记录上限，请先验收当前草稿');
        const user=input.message.trim();
        add(session,'user',user);
        session.proposal=null;
        session.error='';
        try{
          const context={history:session.messages.slice(-16).map(({role,text,questions,proposal})=>({
            role,text,questions,operations:proposal?.operations,
          })),acceptedCases:session.cases,lastReview:session.preview&&{
            model:session.preview.model,behavior:session.preview.behavior,reports:session.preview.reports,
          }};
          const job=await agent.start({project:session.draft,mode:'discussion',model:input.model,prompt:user,context},baseUrl);
          session.job=job.id;
          session.status='discussing';
        }catch(error){session.error=error.message;add(session,'system',error.message);}
        await write(id,session);
        return envelope(session);
      }
      if(action==='generate'||action==='check'){
        const proposal=session.proposal;
        let candidate=session.draft, changes=[], cases=session.cases;
        if(action==='generate'){
          if(!proposal||!proposal.operations.length||proposal.id!==input.proposalId||revision(session.draft)!==proposal.draftRevision)
            throw conflict('方案已经变化，请确认当前方案');
          ({project:candidate,changes}=applyCommands(session.draft,proposal.operations));
          const touched=new Set(proposal.cases.map(item=>item.objectId));
          const existing=new Set(candidate.process.objects.map(item=>item.id));
          cases=[...cases.filter(item=>!touched.has(item.objectId)&&existing.has(item.objectId)),...proposal.cases];
          validateBehaviorCases(candidate,cases);
          const checked=new Set(cases.map(item=>item.objectId));
          if(proposal.operations.some(op=>op.op==='configureBehavior'&&!checked.has(op.id)))throw Error('配置面板或状态规则时应同时提供行为验收用例');
          add(session,'system','用户确认生成本版方案',{proposalId:proposal.id});
        }else{
          if(!session.preview || input.draftRevision!==revision(session.draft))throw conflict('请先生成当前草稿预演');
          cases=validateBehaviorCases(candidate,input.cases??cases);
          if(!cases.length || session.cases.some(old=>!cases.some(next=>next.objectId===old.objectId)))
            throw Error('复验须覆盖已确认的实例行为');
          changes=session.preview.changes;
        }
        return recheck(id,session,{id:randomUUID(),candidate,changes,cases,proposal,caseOnly:action==='check',
          controller:new AbortController()},baseUrl);
      }
      if(action==='apply'){
        const preview=session.preview;
        if(session.proposal)throw conflict('请先确认或放弃待执行的方案');
        if(!preview?.passed||preview.id!==input.previewId||preview.revision!==revision(session.draft))
          throw conflict('请先通过当前草稿的双视图和行为检查');
        const result=await projects.edit(id,state=>{
          if(revision(state.draft)!==revision(session.base)||JSON.stringify(state.draft)!==JSON.stringify(session.base))throw conflict('工程版本已变化，旧预演不能覆盖，请开启新任务');
          state.processDiscussionCommit={sessionId:session.id,previewId:preview.id,before:state.draft,afterRevision:preview.revision};
          state.draft=session.draft;
          return {project:state.draft,revision:preview.revision};
        });
        session.applied={previewId:preview.id,revision:preview.revision};
        add(session,'system','当前草稿已整批应用');
        await write(id,session);
        return {...result,session:envelope(session)};
      }
      throw Error('未知的对话操作');
    });},
    close(){for(const task of renders.values())task.controller.abort();},
  };
}
