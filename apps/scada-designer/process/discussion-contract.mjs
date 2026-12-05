import { demoActions, feedbackFields, states } from '../../../packages/runtime/studio/process/behaviors.mjs';
import { executeProcessCommands, processRevision } from '../../../packages/runtime/studio/process/commands.mjs';
import { processTemplates, createProcessDocument, validateDocument } from '../../../packages/runtime/studio/process/model.mjs';

const str={type:'string'};
const num={type:'number'};
const bool={type:'boolean'};
const one=values=>({enum:values});
const list=items=>({type:'array',items});
const record=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const point={...list(num),minItems:3,maxItems:3};
const labels=record(Object.fromEntries(states.map(state=>[state,str])),[]);
const panel=record({openOnClick:bool,fields:list(one(feedbackFields)),actions:list(one(demoActions))});
const definitions={
  initialize:record({template:one(processTemplates),bindExistingDemoPoints:bool}),
  addEquipment:record({id:str,kind:one(['pump','mixer','level','blower','diffuser']),hostId:str,title:str,x:num,y:num,connectToHeader:bool},['id','kind','hostId','x','y']),
  deleteObject:record({id:str}),
  moveObject:record({id:str,x:num,y:num}),
  rehost:record({id:str,hostId:str}),
  rename:record({id:str,title:str}),
  moveLabel:record({id:str,view:one(['plan','depth']),x:num,y:num}),
  connect:record({id:str,source:str,target:str,route:one(['straight','orthogonal','lift','inletDrop','overhead'])}),
  disconnect:record({id:str}),
  setPipeWaypoints:record({id:str,points:{...list(point),maxItems:12}}),
  bindSlot:record({id:str,slot:str,pointId:{type:['string','null']}}),
  configureBehavior:record({id:str,behavior:record({panel,labels},[])}),
};
const operations=Object.fromEntries(Object.entries(definitions).map(([op,shape])=>[op,record({op:one([op]),...shape.properties},['op',...shape.required])]));
const feedback=record({slot:one(feedbackFields),value:bool,quality:one(['good','bad','stale','offline'])});
const expected=record({state:one(states),label:str,enabled:bool,after:one(states)},['state']);
const scenario=record({name:str,objectId:str,feedback:list(feedback),action:one(demoActions),expected},['name','objectId','feedback','expected']);
export const proposalSchema=record({
  summary:str, questions:{...list(str),maxItems:6},
  operations:{...list({oneOf:Object.values(operations)}),maxItems:30},
  cases:{...list(scenario),maxItems:8},
});

function assertShape(value,schema,path){
  const fail=()=>{throw Error(path+' 参数无效');};
  if(schema.oneOf){
    const variant=operations[value?.op];
    if(!Object.hasOwn(operations,value?.op)||!variant)fail();
    assertShape(value,variant,path);
  }else if(schema.enum){
    if(!schema.enum.includes(value))fail();
  }else if(schema.type==='object'){
    if(!value||typeof value!=='object'||Array.isArray(value)||schema.required.some(key=>!Object.hasOwn(value,key))||
        Object.keys(value).some(key=>!Object.hasOwn(schema.properties,key)))fail();
    for(const [key,entry] of Object.entries(value))assertShape(entry,schema.properties[key],path+'.'+key);
  }else if(schema.type==='array'){
    if(!Array.isArray(value)||value.length>(schema.maxItems??30)||value.length<(schema.minItems??0))fail();
    value.forEach((item,index)=>assertShape(item,schema.items,path+'.'+index));
  }else{
    const kind=value===null?'null':typeof value;
    if(![schema.type].flat().includes(kind)||kind==='number'&&!Number.isFinite(value)||kind==='string'&&value.length>2000)fail();
  }
}

export function validateBehaviorCases(project,cases){
  assertShape(cases,proposalSchema.properties.cases,'验收用例');
  for(const item of cases){
    const object=project.process.objects.find(candidate=>candidate.id===item.objectId);
    if(!object||!['blower','pump'].includes(object.kind)||!item.name.trim())throw Error('验收用例须引用一个泵或鼓风机实例');
    if(item.action&&typeof item.expected.enabled!=='boolean')throw Error('动作验收须声明是否允许预选');
    if(item.expected.after&&(!item.action||!item.expected.enabled))throw Error('执行后状态须对应可执行的演示动作');
    if(item.feedback.some(input=>!object.bindings[input.slot]))throw Error(item.objectId+' 的验收用例引用未绑定的反馈槽');
  }
  return cases;
}

export function validateDiscussionProposal(project,proposal){
  assertShape(proposal,proposalSchema,'行为方案');
  if(!proposal.summary.trim())throw Error('行为方案需要摘要');
  if(proposal.questions.length){
    if(proposal.operations.length||proposal.cases.length)throw Error('尚在澄清时不得提交执行方案');
    return proposal;
  }
  const next=proposal.operations.length?executeProcessCommands(project,{
    baseRevision:processRevision(project),operations:proposal.operations,
  }).project:project;
  validateDocument(next.process);
  validateBehaviorCases(next,proposal.cases);
  return proposal;
}

export const discussionLibrary={
  templates:processTemplates.map(id=>{
    const doc=createProcessDocument(id);
    return {id,title:doc.title,hosts:[...doc.cells,...(doc.yard?[doc.yard]:[])].map(({id,title,bounds})=>({id,title,bounds})),
      objects:doc.objects.map(({id,kind,hostId,x,y,slots})=>({id,kind,hostId,x,y,slots})),
      ports:doc.ports,connections:doc.connections};
  }),
  labelOffsets:'moveLabel x/y are offsets; zero keeps the default label position.',
  panelKinds:['pump','blower'],
  behavior:'configureBehavior merges panel/labels sections; panel requires openOnClick, fields and ordered actions. labels maps canonical states to display text, overrides text only. Feedback quality and fault protections always apply.',
  cases:'Read the current bindings. Specify feedback by slot, then expected state and optional label. A panel click is tested in every case. When supplying an action, specify expected.enabled; if true, expected.after can check the confirmed action.',
  example:{summary:'Configure and verify an instance panel',questions:[],operations:[
    {op:'configureBehavior',id:'P-101',behavior:{panel:{openOnClick:true,fields:['run','fault'],actions:['start','stop','reset']},labels:{故障:'提升泵故障'}}},
  ],cases:[{name:'故障不可启动',objectId:'P-101',feedback:[{slot:'run',value:false,quality:'good'},{slot:'fault',value:true,quality:'good'}],action:'start',expected:{state:'故障',label:'提升泵故障',enabled:false}}]},
};

export const discussionSystem=`You discuss changes to ONE existing product canvas. Use only water tools.
Read the project and library first. The project includes the current confirmed draft and recent dialogue. No operation may execute during discussion. Call propose_plan once with a concise Chinese summary, questions, operations and cases. For an unresolved requirement, ask concrete questions with empty operations and cases. For a purely conversational reply use empty arrays. For an actionable plan use actual structured operations whose ids and types match the project. A user confirmation in the application is required to execute them later.
Preserve earlier confirmed changes and everything outside the requested scope. Initialize a template only when the draft model is empty. Templates contain the listed objects, ports and connections. Only bind explicitly listed compatible point identities. No shell, code, scripts, PLC addresses, live writes, invented tool results or publications.
When configuring behavior or rebinding a configured device include browser acceptance cases that check the relevant feedback and allowed or blocked actions. If binding exactly one slot, use only a single bindSlot operation. Cases are isolated, so feedback fixtures in a case do not edit the project. Panel action and state labels are separate. End after calling propose_plan.`;
