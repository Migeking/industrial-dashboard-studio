import { BIO_TEMPLATE, biologicalDocument } from './templates.mjs';
import { validateBehavior } from './behaviors.mjs';

export const storageKey='water-process-model-v1';
export const clone=value=>structuredClone(value);
const port=(id,objectId,direction,anchor)=>({id,objectId,direction,medium:'wastewater',anchor});
export const initialDocument=()=>({
  format:'water-process-model',version:1,title:'双格调节池',mode:'demo',
  unit:{id:'EQ-01',kind:'processUnit',title:'调节与提升'},
  basin:{id:'EQ-T01',kind:'basin',title:'双格调节池',ownerId:'EQ-01',width:1000,length:400,wallHeight:150,frontCutHeight:24,openings:[]},
  cells:[
    {id:'cell-a',kind:'cell',title:'A 格',ownerId:'EQ-T01',hostId:'EQ-T01',bounds:[18,18,491,382],level:2.64},
    {id:'cell-b',kind:'cell',title:'B 格',ownerId:'EQ-T01',hostId:'EQ-T01',bounds:[509,18,982,382],level:3.15}
  ],
  levelSources:{'cell-a':'LT-101','cell-b':'LT-102'},
  objects:[
    {id:'MX-101',kind:'mixer',title:'A 格潜水搅拌机',ownerId:'EQ-01',hostId:'cell-a',serves:['cell-a'],x:185,y:170,z:58,state:'运行',mount:'wallBridgeRail',slots:{run:'boolean',fault:'boolean'},bindings:{}},
    {id:'P-101',kind:'pump',title:'A 格出水泵',ownerId:'EQ-01',hostId:'cell-a',serves:['cell-a'],x:360,y:290,z:0,state:'运行',mount:'floorCouplingRail',slots:{run:'boolean',fault:'boolean'},bindings:{}},
    {id:'LT-101',kind:'level',title:'A 格液位',ownerId:'EQ-01',hostId:'cell-a',measures:'cell-a',x:95,y:55,z:176,mount:'rearWallCantilever',slots:{value:'number'},bindings:{}},
    {id:'MX-102',kind:'mixer',title:'B 格潜水搅拌机',ownerId:'EQ-01',hostId:'cell-b',serves:['cell-b'],x:675,y:170,z:58,state:'停止',mount:'wallBridgeRail',slots:{run:'boolean',fault:'boolean'},bindings:{}},
    {id:'P-102',kind:'pump',title:'B 格出水泵',ownerId:'EQ-01',hostId:'cell-b',serves:['cell-b'],x:850,y:290,z:0,state:'停止',mount:'floorCouplingRail',slots:{run:'boolean',fault:'boolean'},bindings:{}},
    {id:'LT-102',kind:'level',title:'B 格液位',ownerId:'EQ-01',hostId:'cell-b',measures:'cell-b',x:585,y:55,z:176,mount:'rearWallCantilever',slots:{value:'number'},bindings:{}}
  ],
  networks:[
    {id:'feed-boundary',kind:'boundary',title:'来水'},
    {id:'feed-header',kind:'manifold',title:'进水分配管',ports:['feed-in','feed-a','feed-b']},
    {id:'discharge-header',kind:'manifold',title:'出水汇管',ports:['header-a','header-b','header-out']},
    {id:'next-process',kind:'boundary',title:'后续处理'}
  ],
  ports:[
    port('source','feed-boundary','out',{position:[-120,-65,175]}),
    port('feed-in','feed-header','in',{position:[-65,-65,175]}),
    port('feed-a','feed-header','out',{position:[130,-65,175]}),
    port('feed-b','feed-header','out',{position:[620,-65,175]}),
    port('in-a','EQ-T01','in',{position:[130,0,175]}),
    port('in-b','EQ-T01','in',{position:[620,0,175]}),
    port('cell-a:feed','cell-a','in',{position:[130,65,112]}),
    port('cell-b:feed','cell-b','in',{position:[620,65,112]}),
    ...['P-101','P-102'].flatMap(id=>[
      port(id+':suction',id,'in',{offset:[0,0,2]}),
      port(id+':out',id,'out',{offset:[32,0,25]})
    ]),
    port('header-a','discharge-header','in',{follows:'P-101',offset:[46,490,90],absoluteY:true}),
    port('header-b','discharge-header','in',{follows:'P-102',offset:[46,490,90],absoluteY:true}),
    port('header-out','discharge-header','out',{position:[1040,490,90]}),
    port('destination','next-process','in',{position:[1110,490,90]})
  ],
  interfaces:[{external:'in-a',internal:'cell-a:feed'},{external:'in-b',internal:'cell-b:feed'}],
  connections:[
    {id:'source-feed',kind:'pipe',source:'source',target:'feed-in',route:'straight'},
    {id:'feed-a',kind:'pipe',source:'feed-a',target:'in-a',route:'straight'},
    {id:'feed-b',kind:'pipe',source:'feed-b',target:'in-b',route:'straight'},
    {id:'pass-a',kind:'containerPassage',source:'in-a',target:'cell-a:feed',route:'inletDrop'},
    {id:'pass-b',kind:'containerPassage',source:'in-b',target:'cell-b:feed',route:'inletDrop'},
    {id:'lift-a',kind:'pipe',source:'P-101:out',target:'header-a',route:'lift'},
    {id:'lift-b',kind:'pipe',source:'P-102:out',target:'header-b',route:'lift'},
    {id:'outlet',kind:'pipe',source:'header-out',target:'destination',route:'straight'}
  ],
  view:{
    plan:{origin:[245,300],labels:{'MX-101':[0,0],'P-101':[0,0],'LT-101':[0,0],'MX-102':[0,0],'P-102':[0,0],'LT-102':[0,0]}},
    depth:{origin:[190,425],labels:{'MX-101':[0,0],'P-101':[0,0],'LT-101':[0,0],'MX-102':[0,0],'P-102':[0,0],'LT-102':[0,0]}}
  }
});
export const processTemplates = ['dual-cell-equalization', BIO_TEMPLATE];
export function createProcessDocument(template='dual-cell-equalization'){
  if(!processTemplates.includes(template))throw Error('未知工艺模板');
  const base=initialDocument();
  return template===BIO_TEMPLATE?biologicalDocument(base):base;
}
export const processHosts=doc=>doc.yard?[...doc.cells,doc.yard]:doc.cells;
export function portPosition(doc,id){
  const p=doc.ports.find(p=>p.id===id);if(!p)throw Error('端口不存在：'+id);
  const a=p.anchor;if(a.position)return [...a.position];
  const o=doc.objects.find(o=>o.id===(a.follows||p.objectId));if(!o)throw Error('端口宿主不存在：'+id);
  return a.absoluteY?[o.x+a.offset[0],a.offset[1],a.offset[2]]:[o.x+a.offset[0],o.y+a.offset[1],o.z+a.offset[2]];
}
export function connectionRoute(doc,c){
  const a=portPosition(doc,c.source),b=portPosition(doc,c.target);
  if(c.vertices!==undefined){
    if(!Array.isArray(c.vertices)||c.vertices.length>12||c.vertices.some(p=>!Array.isArray(p)||p.length!==3||p.some(n=>!Number.isFinite(n))))throw Error('管线折点无效');
    if(c.vertices.length){
      const result=[a];for(const point of [...c.vertices,b]){let prev=result.at(-1);for(let axis=0;axis<3;axis++)if(prev[axis]!==point[axis]){prev=[...prev];prev[axis]=point[axis];result.push(prev);}}return result;
    }
  }
  if(c.route==='straight')return [a,b];
  if(c.route==='orthogonal')return[a,[b[0],a[1],a[2]],[b[0],b[1],a[2]],b];
  if(c.route==='inletDrop')return [a,[a[0],b[1],a[2]],b];
  if(c.route==='overhead')return [a,[a[0],a[1],b[2]],[a[0],b[1],b[2]],b];
  if(c.route==='lift')return [a,[a[0]+14,a[1],a[2]],[a[0]+14,a[1],178],[a[0]+14,435,178],[a[0]+14,435,b[2]],b];
  throw Error('未知路径规则');
}
export function graphRoutes(doc){
  const media=new Map(doc.ports.map(port=>[port.id,port.medium]));
  return [...doc.connections.map(c=>({...c,medium:media.get(c.source),points:connectionRoute(doc,c)})),...doc.networks.filter(n=>n.kind==='manifold').map(n=>({id:n.id,kind:'manifold',medium:media.get(n.ports[0]),points:n.ports.map(id=>portPosition(doc,id)).sort((a,b)=>a[0]-b[0])}))];
}
export function validateNetwork(doc){
  const ids=[doc.unit.id,doc.basin.id,...doc.cells.map(c=>c.id),...doc.objects.map(o=>o.id),...doc.networks.map(n=>n.id)];
  if(new Set(ids).size!==ids.length)throw Error('对象身份重复');
  const ports=new Map(doc.ports.map(p=>[p.id,p]));if(ports.size!==doc.ports.length)throw Error('端口身份重复');
  for(const p of doc.ports){if(!ids.includes(p.objectId))throw Error('端口宿主缺失：'+p.id);if(!['in','out','both'].includes(p.direction)||!['wastewater','air'].includes(p.medium))throw Error('端口类型无效');if(portPosition(doc,p.id).some(n=>!Number.isFinite(n)))throw Error('端口位置无效');}
  for(const n of doc.networks.filter(n=>n.kind==='manifold')){
    const medium=ports.get(n.ports[0])?.medium;
    for(const id of n.ports)if(ports.get(id)?.objectId!==n.id||ports.get(id)?.medium!==medium)throw Error('汇管接口归属或介质不一致');
  }
  if(new Set(doc.connections.map(c=>c.id)).size!==doc.connections.length)throw Error('连接身份重复');
  for(const c of doc.connections){
    const a=ports.get(c.source),b=ports.get(c.target);if(!a||!b)throw Error('连接引用缺失：'+c.id);
    if(c.kind==='containerPassage'){
      if(!doc.interfaces.some(i=>i.external===a.id&&i.internal===b.id)||a.objectId!==doc.basin.id||!doc.cells.some(cell=>cell.id===b.objectId))throw Error('池体内外接口映射无效');
    }else{
      if(a.direction==='in'||b.direction==='out')throw Error('连接方向冲突：'+c.id);
      if(doc.interfaces.some(i=>i.internal===b.id))throw Error('请通过池体外部接口接管');
      if(doc.connections.some(other=>other!==c&&other.kind!=='containerPassage'&&(other.source===a.id||other.target===b.id)))throw Error('端口已连接，请使用独立汇管分支');
    }
    if(a.medium!==b.medium)throw Error('连接介质冲突');connectionRoute(doc,c);
  }
  for(const i of doc.interfaces)if(!doc.connections.some(c=>c.kind==='containerPassage'&&c.source===i.external&&c.target===i.internal))throw Error('内外接口未贯通');
  return true;
}
export function upgradeDocument(value){
  if(value?.format==='equalization-visual-prototype'&&value.version===3){const doc=clone(value);doc.format='water-process-model';doc.version=1;return doc;}
  if(value?.format!=='equalization-visual-prototype'||![1,2].includes(value.version))return value;
  const doc=initialDocument();
  for(const o of doc.objects){const old=value.objects?.find(n=>n.id===o.id);if(old)for(const k of ['title','x','y','state'])if(old[k]!==undefined)o[k]=old[k];}
  for(const c of doc.cells){const old=value.cells?.find(n=>n.id===c.id);if(old)c.level=old.level;}
  const legacy={plan:{'MX-101':[-80,75],'P-101':[-170,94],'LT-101':[-25,-195],'MX-102':[-80,75],'P-102':[-170,94],'LT-102':[-25,-195]},depth:{'MX-101':[-95,276],'P-101':[-95,218],'LT-101':[117,-254],'MX-102':[-95,359],'P-102':[-95,302],'LT-102':[-5,-170]}};
  for(const mode of ['plan','depth'])if(value.view?.[mode]){doc.view[mode].origin=clone(value.view[mode].origin);for(const o of doc.objects){const p=value.view[mode].labels?.[o.id];if(p)doc.view[mode].labels[o.id]=p.map((n,i)=>n-legacy[mode][o.id][i]);}}
  return doc;
}
export function emptyDocument(){const d=initialDocument();d.empty=true;d.title='空白工艺';d.unit=null;d.basin=null;for(const key of ['cells','objects','networks','ports','connections','interfaces'])d[key]=[];d.levelSources={};for(const v of Object.values(d.view))v.labels={};return d;}
export function validateDocument(doc){
  if(doc?.format!=='water-process-model'||doc.version!==1||doc.mode!=='demo')throw Error('工艺模型格式无效');
  if(doc.empty===true){if(JSON.stringify(doc)!==JSON.stringify(emptyDocument()))throw Error('空白工艺结构无效');return doc;}
  validateNetwork(doc);const base=createProcessDocument(doc.template);
  if(JSON.stringify(doc.yard)!==JSON.stringify(base.yard))throw Error('池外安装区结构无效');
  for(const key of ['unit','basin','cells']){
    const a=clone(doc[key]),b=clone(base[key]);if(key==='cells')for(const c of [...a,...b])delete c.level;if(key==='basin'){delete a.openings;delete b.openings;}
    if(JSON.stringify(a)!==JSON.stringify(b))throw Error('此模板的池体和分区结构无效');
  }
  const openings=doc.basin.openings||[];if(!Array.isArray(openings)||openings.length>24||new Set(openings.map(o=>o.id)).size!==openings.length||openings.some(o=>{const horizontal=['rear','front'].includes(o.wall),span=horizontal?doc.basin.width:doc.basin.length,height=o.wall==='front'?doc.basin.frontCutHeight:doc.basin.wallHeight;return!/^opening-[A-Za-z0-9-]{1,32}$/.test(o.id)||!['rear','front','left','right','partition'].includes(o.wall)||![o.from,o.to,o.z0,o.z1].every(Number.isFinite)||o.from<0||o.from>=o.to||o.to>span||o.z0<0||o.z0>=o.z1||o.z1>height;}))throw Error('池壁预留开口无效');
  if(!Array.isArray(doc.objects)||doc.objects.length>40||new Set(doc.objects.map(o=>o.id)).size!==doc.objects.length||doc.ports.length>200||doc.connections.length>200)throw Error('对象数量或身份无效');
  for(const o of doc.objects){
    const ref=base.objects.find(n=>n.kind===o.kind&&n.hostId===o.hostId);if(!ref)throw Error('设备类型或宿主不支持');
    if(!/^[A-Za-z][A-Za-z0-9-]{1,39}$/.test(o.id)||o.ownerId!==doc.unit.id||typeof o.bindings!=='object'||!o.bindings||Array.isArray(o.bindings)||o.locked!==undefined&&typeof o.locked!=='boolean')throw Error('设备身份或绑定无效');
    const a=clone(o),b=clone(ref);for(const k of ['id','title','x','y','state','bindings','locked','behavior']){delete a[k];delete b[k];}
    if(JSON.stringify(a)!==JSON.stringify(b))throw Error('对象接口或安装类型已改变');
    if(Object.entries(o.bindings).some(([key,id])=>!Object.hasOwn(o.slots,key)||typeof id!=='string'))throw Error('对象绑定槽位无效');
    if(typeof o.title!=='string'||!o.title.trim()||o.title.length>48)throw Error('名称须为 1～48 字');
    validateBehavior(o);
    const [x0,y0,x1,y1]=processHosts(doc).find(c=>c.id===o.hostId).bounds;
    if(!Number.isFinite(o.x)||!Number.isFinite(o.y)||o.x<x0+45||o.x>x1-45||o.y<y0+30||o.y>y1-35)throw Error('设备须留在所属池格安装区域内');
    if(o.slots.run&&!['运行','停止','故障','未知'].includes(o.state))throw Error('无效演示状态');
  }
  for(const c of doc.cells)if(!Number.isFinite(c.level)||c.level<0||c.level>4.5)throw Error('演示液位须为 0～4.5 m');
  if(doc.levelSources!==undefined)for(const[id,source]of Object.entries(doc.levelSources))if(!doc.cells.some(c=>c.id===id)||source!==''&&!doc.objects.some(o=>o.id===source&&o.kind==='level'&&o.measures===id))throw Error('池格主液位仪表关联无效');
  for(const mode of ['plan','depth']){
    const v=doc.view?.[mode];if(!Array.isArray(v?.origin)||v.origin.length!==2||v.origin.some(n=>!Number.isFinite(n)||Math.abs(n)>2000))throw Error('视图原点无效');
    for(const o of doc.objects)if(!Array.isArray(v.labels?.[o.id])||v.labels[o.id].length!==2||v.labels[o.id].some(n=>!Number.isFinite(n)||Math.abs(n)>1500))throw Error('标注位置无效');
  }
  return doc;
}
export function levelSources(doc){return doc.levelSources||Object.fromEntries(doc.cells.map(c=>[c.id,doc.objects.find(o=>o.id===(c.id==='cell-a'?'LT-101':'LT-102')&&o.measures===c.id)?.id||'']));}

export function createEquipment(doc,{id,kind,title,hostId,x,y}){
  const reference=createProcessDocument(doc.template).objects.find(o=>o.kind===kind&&o.hostId===hostId);if(!reference)throw Error('不支持该设备或池格');
  const o={...clone(reference),id,title:title||id,x,y,bindings:{}};
  if(o.slots.run)o.state='未知';
  return o;
}
export function bindingProblems(doc,mappings=[]){
  const result=[];for(const o of doc.objects)for(const[slot,kind]of Object.entries(o.slots)){
    const id=o.bindings[slot],point=mappings.find(p=>p.id===id);
    if(!id)result.push({id:o.id,slot,message:`${o.id} · ${slot} 待绑定`});
    else if(!point||point.kind!==kind||(o.kind==='level'&&point.unit!=='m'))result.push({id:o.id,slot,message:`${o.id} · ${slot} 测点类型或单位不匹配`});
  }return result;
}
