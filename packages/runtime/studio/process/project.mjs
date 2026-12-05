import{blankScreen}from'../screen-model.mjs';
import{createProcessDocument,validateDocument,bindingProblems}from'./model.mjs';
export {demoProjection} from './demo.mjs';
export function createProcessProject(template){
  const project=blankScreen(),process=createProcessDocument(template),points=[];project.title=process.title+' · 工艺建模';project.process=process;
  for(const o of process.objects)for(const[slot,kind]of Object.entries(o.slots)){
    const id=o.id+'.'+slot,cell=process.cells.find(c=>c.id===o.hostId),value=kind==='number'?cell.level:slot==='run'?o.state==='运行':false;
    o.bindings[slot]=id;points.push({id,label:o.title+' '+({run:'运行',fault:'故障',value:'液位'}[slot]||slot),kind,unit:kind==='number'?'m':'',value,quality:'good'});
  }
  project.source={...project.source,kind:'json',demo:true,data:JSON.stringify({points}),pollMs:1000,maxAgeMs:10000};
  project.mappings=points.map(p=>({id:p.id,label:p.label,kind:p.kind,unit:p.unit,path:'value',root:'points',keyField:'id',keyValue:p.id,timePath:'',fallbackTimePath:'',qualityPath:'quality',scale:1,offset:0,precision:p.kind==='number'?2:0}));
  return project;
}
export function validateProcessProject(project,publishing=false){
  if(project.source?.kind!=='json'||project.source.demo!==true)throw Error('工艺建模首版仅支持明确标注的本地演示源');
  validateDocument(project.process);
  for(const o of project.process.objects)for(const[slot,id]of Object.entries(o.bindings)){const p=project.mappings.find(p=>p.id===id);if(!p||p.kind!==o.slots[slot]||(o.kind==='level'&&p.unit!=='m'))throw Error(o.id+' 的绑定类型或单位无效');}
  const problems=bindingProblems(project.process,project.mappings);if(publishing&&problems.length)throw Error(problems.map(p=>p.message).join('；'));return project;
}
