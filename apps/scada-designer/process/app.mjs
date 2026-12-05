import{valveSymbols}from'/packages/runtime/studio/process/render.mjs';
import{ProcessStage}from'/packages/components/studio/process-stage.mjs';
import{createProcessProject,validateProcessProject}from'/packages/runtime/studio/process/project.mjs';
import{validateDocument,upgradeDocument,bindingProblems,connectionRoute,graphRoutes,levelSources,processHosts,createProcessDocument}from'/packages/runtime/studio/process/model.mjs';
import{processRevision,executeProcessCommands}from'/packages/runtime/studio/process/commands.mjs';
import{processIssues}from'/packages/runtime/studio/process/diagnostics.mjs';
import{simulatePump}from'/packages/runtime/studio/process/demo.mjs';
import {ProcessPumpPanel} from '/process-pump-panel.mjs';
import {ProcessDiscussionPanel} from '/process-discussion-panel.mjs';
import {panelConfiguration,demoActions,demoActionNames} from '/packages/runtime/studio/process/behaviors.mjs';
const{createApp,ref,computed,onMounted,watch,nextTick}=Vue;
const clone=value=>JSON.parse(JSON.stringify(value));
async function api(path,data){const r=await fetch(path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const v=await r.json();if(!r.ok){const error=Error(v.error||'请求失败');error.status=r.status;throw error;}return v;}
function download(name,value){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function previewDiff(before, after) {
  const messages = [];
  const different = (a,b) => JSON.stringify(a)!==JSON.stringify(b);
  for(const item of before.objects) {
    if(!after.objects.some(object=>object.id===item.id))messages.push('删除 '+item.id);
  }
  for(const item of after.objects) {
    const old=before.objects.find(object=>object.id===item.id);
    if(!old){messages.push('新增 '+item.id+' · '+item.title);continue;}
    if(item.title!==old.title)messages.push(item.id+' 名称改为 '+item.title);
    if(item.x!==old.x||item.y!==old.y||item.hostId!==old.hostId)messages.push(item.id+' 安装位置调整');
    for(const slot of Object.keys(item.slots)){
      if(item.bindings[slot]!==old.bindings[slot])messages.push(item.id+' '+slot+' 绑定：'+(old.bindings[slot]||'待绑定')+' → '+(item.bindings[slot]||'待绑定'));
    }
    for(const view of ['plan','depth']){
      if(different(before.view[view].labels[item.id],after.view[view].labels[item.id]))messages.push(item.id+(view==='plan'?' 2D':' 2.5D')+' 标注调整');
    }
  }
  const oldRoutes=new Map(graphRoutes(before).map(route=>[route.id,route]));
  for(const route of graphRoutes(after)){
    const old=oldRoutes.get(route.id);
    if(!old)messages.push('新增管线 '+route.id);
    else if(different(old,route))messages.push('调整管线 '+route.id);
    oldRoutes.delete(route.id);
  }
  for(const id of oldRoutes.keys())messages.push('删除管线 '+id);
  return messages;
}
createApp({components:{ProcessPumpPanel,ProcessDiscussionPanel},setup(){
  const project=ref(createProcessProject()),projectId=ref(new URLSearchParams(location.search).get('project')||''),view=ref(new URLSearchParams(location.search).get('view')==='plan'?'plan':'depth'),selected=ref('EQ-T01'),selectedConnection=ref(''),viewer=ref(location.pathname==='/process-view'),ports=ref(false),panning=ref(false),busy=ref(false),notice=ref('工艺工程已载入'),dirty=ref(false),undo=ref([]),redo=ref([]),stageHost=ref(),templateInput=ref(),pointDialog=ref(),pointInput=ref(''),newKind=ref('pump'),fromPort=ref(''),toPort=ref('');
  const inspectorTab=ref('properties'),screenProblems=ref([]),renderReady=ref(false),openingWall=ref('partition'),openingFrom=ref(340),openingTo=ref(360),openingZ0=ref(60),openingZ1=ref(100),agentPrompt=ref(''),agentModel=ref(localStorage.getItem('water-process-agent-model')||''),agentMode=ref('edit'),agentJob=ref(null),agentPreview=ref(false),agentStarting=ref(false);
  const pumpId=ref('');
  const query=new URLSearchParams(location.search),jobId=query.get('job'),ticket=query.get('ticket');
  const discussionDraft=ref(null);
  const previewing=computed(()=>agentPreview.value||!!discussionDraft.value);
  const visibleProject=computed(()=>discussionDraft.value||(agentPreview.value?agentJob.value.project:project.value));
  const agentBase=ref(null);
  const agentDiff=computed(()=>agentBase.value&&agentJob.value?.status==='completed'?previewDiff(agentBase.value.process,agentJob.value.project.process):[]);
  let agentTimer;
  let stage;const doc=computed(()=>visibleProject.value.process),object=computed(()=>doc.value.objects.find(o=>o.id===selected.value)),connection=computed(()=>doc.value.connections.find(c=>c.id===selectedConnection.value)),unbound=computed(()=>bindingProblems(doc.value,project.value.mappings)),problems=computed(()=>[...processIssues(doc.value).filter(issue=>!issue.view||issue.view===view.value),...screenProblems.value]);
  const showAdvisories=ref(false);
  const advisories=computed(()=>problems.value.filter(issue=>issue.severity==='info'));
  const blockingProblems=computed(()=>problems.value.filter(issue=>issue.severity!=='info'));
  function draw(){if(stage)stage.setProject(clone(visibleProject.value),view.value,selected.value,ports.value,viewer.value||previewing.value);}
  function showDiscussion(next){
    if(next)agentPreview.value=false;
    discussionDraft.value=next;draw();stage.fit();
  }
  function applyDiscussion(next,action){
    discussionDraft.value=null;agentPreview.value=false;
    if(action==='undo'){
      project.value=next;undo.value=[];redo.value=[];notice.value='已撤销本次对话应用';draw();
    }else replace(next,'对话草稿已整批应用，可撤销');
    dirty.value=false;
  }
  const equipmentNames={pump:'潜水泵',mixer:'搅拌机',level:'液位仪表',blower:'鼓风机',diffuser:'曝气装置'};
  const allowedEquipment=computed(()=>doc.value.empty?[]:createProcessDocument(doc.value.template).objects
    .filter(item=>item.hostId===(object.value?.hostId||doc.value.cells[0]?.id)).map(item=>item.kind));
  const uniqueEquipment=computed(()=>[...new Set(allowedEquipment.value)]);
  const allHosts=computed(()=>processHosts(doc.value));
  const equipmentPanel=computed(()=>panelConfiguration(object.value));
  function editPanel(field,value){
    const panel=equipmentPanel.value||{openOnClick:false,fields:['run','fault'],actions:['start','stop','reset']};
    command({op:'configureBehavior',id:object.value.id,behavior:{panel:{...panel,[field]:value}}});
  }
  function editBehaviorLabel(state,text){
    const labels={...object.value.behavior?.labels};
    if(text.trim())labels[state]=text.trim();else delete labels[state];
    command({op:'configureBehavior',id:object.value.id,behavior:{labels}});
  }
  function select(id){inspectorTab.value='properties';selected.value=id;selectedConnection.value='';draw();}
  function selectCanvasObject(id){
    if(discussionDraft.value)return;
    select(id);
    if(viewer.value&&!jobId&&panelConfiguration(object.value)?.openOnClick)pumpId.value=id;
  }
  function applyDemoFeedback(next){
    replace(next,'演示反馈已更新');
  }
  async function exportOffline(){
    try{
      const response=await fetch('/api/process-export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(project.value)});
      if(!response.ok)throw Error((await response.json()).error||'导出失败');
      const url=URL.createObjectURL(await response.blob()),link=document.createElement('a');
      link.href=url;link.download=project.value.process.title+'-离线演示.html';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      notice.value='离线演示已导出';
    }catch(error){notice.value=error.message;}
  }
  function selectConnection(id){inspectorTab.value='properties';selected.value='';selectedConnection.value=id;draw();}
  function replace(next,text){validateProcessProject(next);undo.value.push(clone(project.value));if(undo.value.length>60)undo.value.shift();redo.value=[];project.value=next;dirty.value=true;notice.value=text||'修改已应用，可撤销';if(!doc.value.objects.some(o=>o.id===selected.value))selected.value=doc.value.basin?.id||'';draw();}
  function command(op){if(previewing.value){notice.value='请返回正式画面后再编辑';return;}if(viewer.value&&op.op!=='setDemoPoint')return;try{const result=executeProcessCommands(clone(project.value),{baseRevision:processRevision(project.value),operations:[op]});replace(result.project,'修改已应用'+(processIssues(result.project.process).some(issue=>issue.severity!=='info')?'；发现安装或管路冲突，请查看提示':''));}catch(e){notice.value=e.message;draw();}}
  function selectIssue(issue){const id=issue.ids?.[0]||issue.id;if(doc.value.connections.some(c=>c.id===id))selectConnection(id);else select(id||doc.value.basin?.id||'');}
  function undoEdit(){if(!undo.value.length)return;redo.value.push(clone(project.value));project.value=undo.value.pop();dirty.value=true;draw();notice.value='已撤销整次修改';}
  function redoEdit(){if(!redo.value.length)return;undo.value.push(clone(project.value));project.value=redo.value.pop();dirty.value=true;draw();notice.value='已重做整次修改';}
  function move(axis,value){const o=object.value;command({op:'moveObject',id:o.id,x:axis==='x'?Number(value):o.x,y:axis==='y'?Number(value):o.y});}
  function freshId(kind){const prefix={pump:'P',mixer:'MX',level:'LT',blower:'BL',diffuser:'DF'}[kind];for(let n=103;n<999;n++){const id=prefix+'-'+n;if(!doc.value.objects.some(o=>o.id===id))return id;}throw Error('对象编号已用尽');}
  function addEquipment(){
    if(doc.value.empty){notice.value='请先载入工艺模板';return;}
    const hostId=object.value?.hostId||doc.value.cells[0]?.id;
    const kind=uniqueEquipment.value.includes(newKind.value)?newKind.value:uniqueEquipment.value[0];
    if(!kind)return;
    const item=createProcessDocument(doc.value.template).objects.find(o=>o.kind===kind&&o.hostId===hostId);
    const id=freshId(kind);
    command({op:'addEquipment',id,kind,title:id+' '+equipmentNames[kind],hostId,x:item.x,y:item.y});
    if(doc.value.objects.some(o=>o.id===id))select(id);
  }
  function copyEquipment(){const o=object.value,id=freshId(o.kind);command({op:'addEquipment',id,kind:o.kind,title:o.title+' 副本',hostId:o.hostId,x:Math.max(allHosts.value.find(c=>c.id===o.hostId).bounds[0]+50,o.x-100),y:o.y});select(id);}
  function connect(){if(!fromPort.value||!toPort.value){notice.value='请选择两个端口';return;}const a=doc.value.ports.find(p=>p.id===fromPort.value),b=doc.value.ports.find(p=>p.id===toPort.value);command({op:'connect',id:'pipe-'+crypto.randomUUID().slice(0,8),source:a.id,target:b.id,route:doc.value.objects.find(o=>o.id===a.objectId)?.kind==='pump'&&b.objectId==='discharge-header'?'lift':'orthogonal'});}
  function addWaypoint(){const c=connection.value,points=clone(c.vertices||[]),route=connectionRoute(doc.value,c);points.push(route[Math.min(2,route.length-1)]);command({op:'setPipeWaypoints',id:c.id,points});}
  function editWaypoint(i,axis,value){const c=connection.value,points=clone(c.vertices);points[i][axis]=Number(value);command({op:'setPipeWaypoints',id:c.id,points});}
  function clearWaypoints(){command({op:'setPipeWaypoints',id:connection.value.id,points:[]});}
  function addBasinOpening(){command({op:'addBasinOpening',opening:{id:'opening-'+crypto.randomUUID().slice(0,8),wall:openingWall.value,from:Number(openingFrom.value),to:Number(openingTo.value),z0:Number(openingZ0.value),z1:Number(openingZ1.value)}});}
  async function save(){busy.value=true;try{validateProcessProject(clone(project.value));if(!projectId.value){const p=await api('/api/projects',{name:project.value.title,doc:project.value});projectId.value=p.id;history.replaceState(null,'','/process-editor?project='+p.id);}else await api('/api/draft?project='+projectId.value,project.value);dirty.value=false;notice.value='工程已保存到本地工作区';}catch(e){notice.value=e.message;}finally{busy.value=false;}}
  function exportTemplate(){const model=clone(doc.value);for(const o of model.objects)o.bindings={};download(doc.value.title+'.process-template.json',{format:'water-process-template',version:1,model});notice.value='模板已导出，现场绑定已清空';}
  async function importTemplate(e){const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>1000000)throw Error('模板文件过大');const value=JSON.parse(await f.text()),model=validateDocument(upgradeDocument(value.model||value));command({op:'loadTemplate',model});notice.value='模板已载入，请重新绑定测点';}catch(error){notice.value=error.message;}}
  function pointText(id){if(!id)return'待绑定';try{const p=JSON.parse(project.value.source.data).points.find(p=>p.id===id);if(!p||p.quality!=='good')return'数据未知';return String(p.value)+(p.unit?' '+p.unit:'');}catch{return'数据未知';}}
  function demoFault(){
    const o=object.value,id=o?.bindings.fault;
    if(!id){notice.value='此设备缺少故障反馈绑定';return;}
    const point=JSON.parse(project.value.source.data).points.find(p=>p.id===id);
    if(!point){notice.value='演示测点不存在';return;}
    if(o.kind==='pump'){
      try{applyDemoFeedback(simulatePump(clone(project.value),o.id,point.value===true?'reset':'fault'));}
      catch(error){notice.value=error.message;}
    }else command({op:'setDemoPoint',pointId:id,value:!point.value,quality:'good'});
  }
  function importPoints(){try{
    const points=JSON.parse(pointInput.value);if(!Array.isArray(points)||!points.length||points.length>200)throw Error('请输入 1～200 个测点');
    const next=clone(project.value),data=JSON.parse(next.source.data),ids=new Set(next.mappings.map(p=>p.id));
    for(const p of points){if(!/^[\w.-]+$/.test(p.id)||ids.has(p.id)||!['boolean','number'].includes(p.kind)||p.kind==='boolean'&&typeof p.value!=='boolean'||p.kind==='number'&&!Number.isFinite(p.value))throw Error('测点身份、类型或演示值无效');ids.add(p.id);data.points.push({...p,quality:p.quality||'good'});next.mappings.push({id:p.id,label:p.label||p.id,kind:p.kind,unit:p.unit||'',path:'value',root:'points',keyField:'id',keyValue:p.id,timePath:'',fallbackTimePath:'',qualityPath:'quality',scale:1,offset:0,precision:p.kind==='number'?2:0});}
    next.source.data=JSON.stringify(data);replace(next,'演示点表已追加');pointDialog.value.close();
  }catch(e){notice.value=e.message;}}
  async function pollAgent(){
    const id=agentJob.value?.id;
    if(!id||agentJob.value.status!=='running')return;
    try{
      const result=await api('/api/process-agent/status?job='+id);
      if(agentJob.value?.id!==id||agentJob.value.status!=='running')return;
      agentJob.value=result;
      if(result.status==='running')agentTimer=setTimeout(pollAgent,1000);
      else notice.value=result.status==='completed'?'Agent 预演已就绪，请查看后应用':result.error||'Agent 任务已取消';
    }catch(e){
      if(agentJob.value?.id!==id||agentJob.value.status!=='running')return;
      if(e.status>=400&&e.status<500){agentJob.value={...agentJob.value,status:'failed',error:e.message};notice.value=e.message;}
      else{notice.value='任务状态连接暂时中断，正在重试；原工程未应用预演';agentTimer=setTimeout(pollAgent,2000);}
    }
  }
  async function startAgent(){
    if(agentStarting.value||agentJob.value?.status==='running')return;
    agentStarting.value=true;agentPreview.value=false;localStorage.setItem('water-process-agent-model',agentModel.value);
    const base=clone(project.value);
    try{agentJob.value=await api('/api/process-agent/start',{project:base,prompt:agentPrompt.value,model:agentModel.value,mode:agentMode.value,allowedIds:agentMode.value==='labels'?(object.value?[object.value.id]:doc.value.objects.map(o=>o.id)):[]});agentBase.value=base;notice.value='OpenCode 正在处理独立草稿，原工程可继续编辑';clearTimeout(agentTimer);agentTimer=setTimeout(pollAgent,500);}catch(e){notice.value=e.message;}finally{agentStarting.value=false;draw();}
  }
  async function cancelAgent(){
    const id=agentJob.value?.id;if(!id)return;
    try{const result=await api('/api/process-agent/cancel',{job:id});if(agentJob.value?.id!==id)return;agentJob.value=result;clearTimeout(agentTimer);agentPreview.value=false;draw();notice.value=result.status==='canceled'?'已取消 Agent，原工程未应用预演':result.status==='completed'?'任务已结束，可查看或丢弃预演':result.error||'任务已结束';}catch(e){if(agentJob.value?.id===id)notice.value=e.message;}
  }
  function previewAgent(){agentPreview.value=!agentPreview.value;draw();stage.fit();}
  function applyAgent(){if(processRevision(project.value)!==agentJob.value.baseRevision){agentPreview.value=false;draw();notice.value='项目已变化，旧预演不能应用，请重新运行 Agent';return;}const next=clone(agentJob.value.project);agentPreview.value=false;replace(next,'Agent 预演已整批应用，可一次撤销');agentJob.value=null;}
  function discardAgent(){agentPreview.value=false;agentJob.value=null;draw();notice.value='预演已丢弃，原工程保持不变';}
  onMounted(async()=>{try{if(ticket){
    const loaded=await api('/api/process-discussion/preview?'+new URLSearchParams({
      project:projectId.value,ticket,...(query.has('case')?{case:query.get('case')}:{}),
    }));
    validateProcessProject(loaded);project.value=loaded;
    }else if(jobId){const loaded=await api('/api/process-agent/draft?job='+jobId);validateProcessProject(loaded);project.value=loaded;}else if(projectId.value){const loaded=await api((viewer.value?'/api/published':'/api/draft')+'?project='+projectId.value);validateProcessProject(loaded);project.value=loaded;}stage=new ProcessStage(stageHost.value,(event,value)=>{if(event==='command')command(value);else if(event==='select')selectCanvasObject(value);else if(event==='issues')screenProblems.value=value;else if(event==='selectConnection'){selectedConnection.value=value;selected.value='';}});draw();stage.fit();await nextTick();requestAnimationFrame(()=>{stage.checkDrawing();renderReady.value=true;});}catch(e){notice.value=e.message;}});
  watch([view,ports,viewer],async()=>{await nextTick();draw();stage?.fit();});
  window.addEventListener('keydown',e=>{
    if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;
    if(e.code==='Space'){e.preventDefault();stage?.pan(true);return;}
    if(e.key==='Escape'&&agentPreview.value){previewAgent();return;}
    if(viewer.value||previewing.value)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redoEdit():undoEdit();}
    else if(e.key==='Delete'&&object.value)command({op:'deleteObject',id:object.value.id});
    else if(object.value&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const [dx,dy]={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],step=e.shiftKey?10:1;command({op:'moveObject',id:object.value.id,x:object.value.x+dx*step,y:object.value.y+dy*step});}
  });
  window.addEventListener('keyup',e=>{if(e.code==='Space')stage?.pan(panning.value);});
  window.addEventListener('blur',()=>stage?.pan(panning.value));
  window.addEventListener('beforeunload',e=>{if(dirty.value){e.preventDefault();e.returnValue='';}});
  return{valveSymbols,ticket,discussionDraft,previewing,showDiscussion,applyDiscussion,allHosts,equipmentPanel,equipmentNames,uniqueEquipment,editPanel,editBehaviorLabel,demoActions,demoActionNames,showAdvisories,advisories,blockingProblems,agentDiff,pumpId,jobId,selectCanvasObject,applyDemoFeedback,exportOffline,inspectorTab,renderReady,openingWall,openingFrom,openingTo,openingZ0,openingZ1,addBasinOpening,agentPrompt,agentModel,agentMode,agentJob,agentPreview,agentStarting,startAgent,cancelAgent,previewAgent,applyAgent,discardAgent,project,projectId,doc,object,connection,view,viewer,selected,ports,panning,busy,notice,dirty,undo,redo,stageHost,templateInput,pointDialog,pointInput,newKind,fromPort,toPort,unbound,problems,levelSources,select,selectIssue,selectConnection,command,undoEdit,redoEdit,move,addEquipment,copyEquipment,connect,addWaypoint,editWaypoint,clearWaypoints,save,exportTemplate,importTemplate,pointText,demoFault,importPoints,get stage(){return stage;},mountNames:{wallBridgeRail:'双池壁支承横梁 / 导轨夹持',floorCouplingRail:'池底底座 / 导轨 / 池壁固定支架',rearWallCantilever:'后池壁悬臂 / 非接触液位测量',yardBase:'池外设备基础',floorGrid:'池底曝气支架'},wallNames:{rear:'后池壁',front:'前池壁',left:'左池壁',right:'右池壁',partition:'隔墙'},slotNames:{run:'运行反馈',fault:'故障反馈',value:'液位'}};
}}).mount('#app');
