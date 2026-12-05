import{clone,validateDocument,createEquipment,createProcessDocument,portPosition,levelSources,emptyDocument}from'./model.mjs';
export function processRevision(project){let h=2166136261;const s=JSON.stringify(project);for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return`${s.length}:${(h>>>0).toString(16)}`;}
const finite=n=>{if(typeof n!=='number'||!Number.isFinite(n))throw Error('位置须为有限数值');return n;};
export function executeProcessCommands(project,proposal){
  if(proposal?.baseRevision!==processRevision(project))throw Error('项目已变化，请重新预演');
  if(!Array.isArray(proposal.operations)||!proposal.operations.length||proposal.operations.length>100)throw Error('每批需要 1～100 项命令');
  const next=clone(project),changes=[];let doc=next.process;validateDocument(doc);
  const object=(id,allowLocked=false)=>{const o=doc.objects.find(o=>o.id===id);if(!o)throw Error('对象不存在：'+id);if(o.locked&&!allowLocked)throw Error('对象已锁定：'+id);return o;};
  for(const op of proposal.operations){
    let o;
    switch(op.op){
      case'clearModel':if(proposal.operations.length!==1)throw Error('清空工艺须独立成批');next.process=emptyDocument();break;
      case'initialize':{
        if(!doc.empty)throw Error('仅可在空白画面建立工艺模板');
        doc=next.process=createProcessDocument(op.template);
        if(op.bindExistingDemoPoints)for(const item of doc.objects)for(const [slot,kind] of Object.entries(item.slots)){
          const id=item.id+'.'+slot;
          if(next.mappings.some(p=>p.id===id&&p.kind===kind&&(item.kind!=='level'||p.unit==='m')))item.bindings[slot]=id;
        }
        break;
      }
      case'moveObject':o=object(op.id);o.x=finite(op.x);o.y=finite(op.y);break;
      case'moveLabel':object(op.id);if(!['plan','depth'].includes(op.view))throw Error('未知视图');doc.view[op.view].labels[op.id]=[finite(op.x),finite(op.y)];break;
      case'moveContainerView':if(!['plan','depth'].includes(op.view))throw Error('未知视图');doc.view[op.view].origin=[finite(op.x),finite(op.y)];break;
      case'rename':o=object(op.id);o.title=op.title;break;
      case'configureBehavior':{
        o=object(op.id);
        if(op.behavior===null)delete o.behavior;
        else if(op.behavior&&typeof op.behavior==='object'&&!Array.isArray(op.behavior)){
          o.behavior={...o.behavior,...clone(op.behavior)};
        }else throw Error('行为配置无效');
        break;
      }
      case'rehost':{o=object(op.id);const old=doc.cells.find(c=>c.id===o.hostId),cell=doc.cells.find(c=>c.id===op.hostId);if(!old||!cell)throw Error('设备须保持在模板支持的安装区域');if(o.kind==='level'){doc.levelSources=clone(levelSources(doc));if(doc.levelSources[old.id]===o.id)doc.levelSources[old.id]='';}o.x+=cell.bounds[0]-old.bounds[0];o.hostId=cell.id;if(o.kind==='level')o.measures=cell.id;else o.serves=[cell.id];break;}
      case'setLevelSource':if(!doc.cells.some(c=>c.id===op.cellId))throw Error('池格不存在');doc.levelSources=clone(levelSources(doc));doc.levelSources[op.cellId]=op.id||'';break;
      case'addBasinOpening':{if(!doc.basin||!op.opening||doc.basin.openings?.some(opening=>opening.id===op.opening.id))throw Error('池壁开口身份重复或池体不存在');doc.basin.openings||=[];doc.basin.openings.push(clone(op.opening));break;}
      case'deleteBasinOpening':{if(!doc.basin?.openings?.some(opening=>opening.id===op.id))throw Error('池壁开口不存在');doc.basin.openings=doc.basin.openings.filter(opening=>opening.id!==op.id);break;}
      case'setLocked':o=object(op.id,true);if(typeof op.value!=='boolean')throw Error('锁定参数无效');o.locked=op.value;break;
      case'setDemoState':o=object(op.id);if(o.kind==='level')throw Error('液位仪表没有运行状态');o.state=op.value;break;
      case'setDemoLevel':{const c=doc.cells.find(c=>c.id===op.id);if(!c)throw Error('池格不存在');c.level=finite(op.value);break;}
      case'addEquipment':{
        if(doc.objects.some(o=>o.id===op.id))throw Error('设备身份重复');
        o=createEquipment(doc,op);doc.objects.push(o);for(const v of Object.values(doc.view))v.labels[o.id]=[0,0];
        if(o.kind==='pump'){
          doc.ports.push({id:o.id+':suction',objectId:o.id,direction:'in',medium:'wastewater',anchor:{offset:[0,0,2]}},{id:o.id+':out',objectId:o.id,direction:'out',medium:'wastewater',anchor:{offset:[32,0,25]}});
          if(op.connectToHeader!==false){const portId='header-'+o.id;doc.ports.push({id:portId,objectId:'discharge-header',direction:'in',medium:'wastewater',anchor:{follows:o.id,offset:[46,490,90],absoluteY:true}});doc.networks.find(n=>n.id==='discharge-header').ports.push(portId);doc.connections.push({id:'lift-'+o.id,kind:'pipe',source:o.id+':out',target:portId,route:'lift'});}
        }else if(o.kind==='blower'||o.kind==='diffuser'){
          const blower=o.kind==='blower';
          doc.ports.push({id:o.id+(blower?':out':':in'),objectId:o.id,direction:blower?'out':'in',medium:'air',anchor:{offset:blower?[47,0,45]:[0,0,20]}});
        }
        break;
      }
      case'deleteObject':{
        o=object(op.id);const ports=new Set(doc.ports.filter(p=>p.objectId===o.id||p.anchor.follows===o.id).map(p=>p.id));
        doc.levelSources=clone(levelSources(doc));for(const id of Object.keys(doc.levelSources))if(doc.levelSources[id]===o.id)doc.levelSources[id]='';
        doc.objects=doc.objects.filter(n=>n!==o);doc.ports=doc.ports.filter(p=>!ports.has(p.id));doc.connections=doc.connections.filter(c=>!ports.has(c.source)&&!ports.has(c.target));
        for(const n of doc.networks)if(n.ports)n.ports=n.ports.filter(id=>!ports.has(id));for(const v of Object.values(doc.view))delete v.labels[o.id];break;
      }
      case'bindSlot':{
        o=object(op.id);const kind=o.slots[op.slot];if(!kind)throw Error('槽位不存在');
        if(op.pointId===null||op.pointId===''){delete o.bindings[op.slot];break;}
        const p=next.mappings.find(p=>p.id===op.pointId);if(!p||p.kind!==kind||(o.kind==='level'&&p.unit!=='m'))throw Error('测点类型或单位不匹配');o.bindings[op.slot]=p.id;break;
      }
      case'connect':{
        const a=doc.ports.find(p=>p.id===op.source),b=doc.ports.find(p=>p.id===op.target);if(!a||!b)throw Error('端口不存在');
        if(doc.objects.some(o=>(o.id===a.objectId||o.id===b.objectId)&&o.locked))throw Error('连接对象已锁定');
        if(doc.connections.some(c=>c.id===op.id||c.source===a.id&&c.target===b.id))throw Error('连接已经存在');
        doc.connections.push({id:op.id,kind:'pipe',source:a.id,target:b.id,route:op.route||'straight'});break;
      }
      case'disconnect':{const c=doc.connections.find(c=>c.id===op.id);if(!c||c.kind==='containerPassage')throw Error('该连接不能删除');doc.connections=doc.connections.filter(item=>item!==c);break;}
      case'setPipeWaypoints':{const c=doc.connections.find(c=>c.id===op.id);if(!c||c.kind!=='pipe')throw Error('该连接不支持手动折点');c.vertices=clone(op.points);break;}
      case'loadTemplate':{
        if(proposal.operations.length!==1)throw Error('载入模板须独立成批');
        const template=validateDocument(clone(op.model));for(const o of template.objects)o.bindings={};next.process=template;break;
      }
      case'setDemoPoint':{
        if(next.source.kind!=='json'||next.source.demo!==true)throw Error('仅限本地演示数据');const mapping=next.mappings.find(p=>p.id===op.pointId);if(!mapping||mapping.kind==='boolean'&&typeof op.value!=='boolean'||mapping.kind==='number'&&!Number.isFinite(op.value))throw Error('演示值类型无效');
        if(!['good','bad','stale','offline'].includes(op.quality||'good'))throw Error('数据质量无效');
        const data=JSON.parse(next.source.data),point=data.points?.find(p=>p.id===op.pointId);if(!point)throw Error('演示测点不存在');point.value=op.value;point.quality=op.quality||'good';next.source.data=JSON.stringify(data);break;
      }
      default:throw Error('不支持的工艺命令：'+op.op);
    }
    changes.push({op:op.op,id:op.id||op.view||'process',title:o?.title||op.id||'池体'});
    validateDocument(next.process);
  }
  return{project:next,changes};
}
