import{renderScene,projector,inverseDelta,processDrawingColors}from'../../runtime/studio/process/render.mjs';
import{graphRoutes,portPosition,initialDocument}from'../../runtime/studio/process/model.mjs';
import{demoProjection}from'../../runtime/studio/process/demo.mjs';
import{screenIssues}from'../../runtime/studio/process/diagnostics.mjs';

const NS='http://www.w3.org/2000/svg';
const portMarkup=[
  {tagName:'circle',selector:'hit'},
  {tagName:'circle',selector:'symbol'},
];

function portItem(port,x,y,show,available){
  return {
    id:port.id,group:'process',args:{x,y},
    attrs:{
      hit:{class:'process-port-hit',magnet:show&&available,display:show&&available?'':'none',fill:'transparent',cursor:'crosshair',title:port.id},
      symbol:{class:`process-port-symbol ${available?'is-free':'is-occupied'}`,display:show?'':'none',pointerEvents:'none','vector-effect':'non-scaling-stroke'},
    },
  };
}

export class ProcessStage{
  constructor(host,onEvent){
    this.host=host;this.emit=onEvent;this.applying=false;this.mode='depth';this.camera={x:98,y:0,scale:1.15};this.cameras={};
    host.innerHTML='<div class="process-backdrop"></div><div class="process-x6"></div>';
    this.background=host.firstElementChild;
    const{Graph,Shape}=window.X6;
    Shape.HTML.register({shape:'water-process-piece',width:100,height:100,effect:[],html:cell=>{
      const d=cell.getData(),el=document.createElement('div');el.className='process-piece';el.innerHTML=d.svg||'';return el;
    }});
    this.graph=new Graph({container:host.lastElementChild,width:host.clientWidth,height:host.clientHeight,background:{color:'transparent'},grid:false,
      panning:{enabled:true,eventTypes:['middleMouseDown']},mousewheel:{enabled:true,modifiers:['ctrl','meta'],minScale:.2,maxScale:4},
      interacting:({cell})=>({nodeMovable:!this.readOnly&&!cell.getData()?.locked&&['object','label','basin'].includes(cell.getData()?.kind),edgeMovable:false,vertexMovable:false}),
      connecting:{allowBlank:false,allowLoop:false,allowNode:false,allowEdge:false,snap:false,connectionPoint:'anchor',router:'normal',connector:'normal',
        validateMagnet:({magnet})=>!this.readOnly&&this.showPorts&&this.project.process.ports.some(port=>port.id===magnet.closest('[port]')?.getAttribute('port')&&port.direction!=='in'),
        validateConnection:({sourcePort,targetPort})=>{const a=this.project.process.ports.find(p=>p.id===sourcePort),b=this.project.process.ports.find(p=>p.id===targetPort);return!!a&&!!b&&this.freePorts.has(a.id)&&this.freePorts.has(b.id)&&a.direction!=='in'&&b.direction!=='out'&&a.medium===b.medium;},
        createEdge:()=>this.graph.createEdge({attrs:{line:{stroke:processDrawingColors.pipe,strokeWidth:7,targetMarker:null}}})}
    });
    this.graph.on('node:click',({node})=>{const d=node.getData();if(d?.objectId)this.emit('select',d.objectId);});
    this.graph.on('edge:click',({edge})=>{if(edge.getData()?.connectionId)this.emit('selectConnection',edge.getData().connectionId);});
    this.graph.on('node:moved',({node})=>{
      if(this.applying)return;const d=node.getData(),p=node.position(),dx=p.x-d.x,dy=p.y-d.y;
      if(d.kind==='label'){const prev=this.project.process.view[this.mode].labels[d.objectId];this.emit('command',{op:'moveLabel',id:d.objectId,view:this.mode,x:prev[0]+dx,y:prev[1]+dy});}
      else if(d.kind==='object'){const o=this.project.process.objects.find(o=>o.id===d.objectId),delta=inverseDelta(this.mode,dx/this.camera.scale,dy/this.camera.scale);this.emit('command',{op:'moveObject',id:o.id,x:Math.round(o.x+delta[0]),y:Math.round(o.y+delta[1])});}
      else if(d.kind==='basin'){const prev=this.project.process.view[this.mode].origin;this.emit('command',{op:'moveContainerView',view:this.mode,x:prev[0]+dx/this.camera.scale,y:prev[1]+dy/this.camera.scale});}
    });
    this.graph.on('node:change:position',({node})=>this.previewMove(node));
    this.graph.on('edge:connected',({edge,isNew})=>{if(this.applying||!isNew)return;const source=edge.getSourcePortId(),target=edge.getTargetPortId(),a=this.project.process.ports.find(p=>p.id===source),b=this.project.process.ports.find(p=>p.id===target),pump=this.project.process.objects.find(o=>o.id===a?.objectId)?.kind==='pump';this.emit('command',{op:'connect',id:'pipe-'+crypto.randomUUID().slice(0,8),source,target,route:pump&&b?.objectId==='discharge-header'?'lift':'orthogonal'});});
    this.graph.on('scale',()=>this.transformBackdrop());this.graph.on('translate',()=>this.transformBackdrop());
    this.graph.on('render:done',()=>this.checkDrawing());
    this.resize=new ResizeObserver(()=>{this.graph.resize(host.clientWidth,host.clientHeight);if(this.project)this.setProject(this.project,this.mode,this.selected,this.showPorts,this.readOnly);this.fit();});this.resize.observe(host);
  }
  transformBackdrop(){
    const m=this.graph.matrix();
    this.background.style.transform=`matrix(${m.a},${m.b},${m.c},${m.d},${m.e},${m.f})`;
    const scale=Math.abs(m.a)||1;
    this.host.style.setProperty('--port-hit-radius',`${12/scale}px`);
    this.host.style.setProperty('--port-symbol-radius',`${6/scale}px`);
    this.host.style.setProperty('--port-reference-radius',`${4/scale}px`);
  }
  backdrop(doc,selected=''){
    const svg=document.createElementNS(NS,'svg');svg.innerHTML=renderScene(doc,this.mode,selected,false,this.renderOptions);
    svg.querySelectorAll('.entity[data-drag="object"],#callouts,[data-route],[data-port],[data-accessory],[data-junction],[data-flow-marker]').forEach(el=>el.remove());svg.setAttribute('width','1920');svg.setAttribute('height','1080');svg.style.cssText='width:1920px;height:1080px;display:block';this.background.replaceChildren(svg);
  }
  previewMove(node){
    if(this.applying||this.readOnly||!this.project)return;const d=node.getData();if(!['object','basin'].includes(d?.kind))return;
    const p=node.position(),dx=p.x-d.x,dy=p.y-d.y,candidate=structuredClone(this.project),doc=candidate.process;
    if(d.kind==='object'){const o=doc.objects.find(o=>o.id===d.objectId),v=inverseDelta(this.mode,dx/this.camera.scale,dy/this.camera.scale);o.x+=v[0];o.y+=v[1];}
    else{doc.view[this.mode].origin[0]+=dx/this.camera.scale;doc.view[this.mode].origin[1]+=dy/this.camera.scale;}
    this.backdrop(demoProjection(candidate),d.objectId);
    const P=projector(doc,this.mode),point=v=>{const p=P(v);return{x:this.camera.x+p[0]*this.camera.scale,y:this.camera.y+p[1]*this.camera.scale};};
    this.applying=true;
    if(d.kind==='basin')for(const other of this.graph.getNodes()){const data=other.getData();if(['object','decoration'].includes(data?.kind))other.position(data.x+dx,data.y+dy);}
    else{const old=this.project.process.objects.find(o=>o.id===d.objectId),moved=doc.objects.find(o=>o.id===d.objectId),a=P([0,0,0]),b=P([moved.x-old.x,0,0]);for(const other of this.graph.getNodes()){const data=other.getData();if(data?.kind==='decoration'&&data.objectId===d.objectId)other.position(data.x+(b[0]-a[0])*this.camera.scale,data.y+(b[1]-a[1])*this.camera.scale);}}
    for(const port of doc.ports){const owner=this.graph.getCellById(port.objectId);if(!owner||owner.isEdge())continue;const q=point(portPosition(doc,port.id)),pos=owner.position();owner.portProp(port.id,'args',{x:q.x-pos.x,y:q.y-pos.y});}
    for(const r of graphRoutes(doc)){const edge=this.graph.getCellById('route:'+r.id),points=r.points.map(point);if(!edge||!points.length)continue;edge.setVertices(points.slice(1,-1));if(!r.source){edge.setSource(points[0]);edge.setTarget(points.at(-1));}}
    this.applying=false;
  }
  checkDrawing(){
    if(!this.project||!this.projectPoint)return;
    const labels=[...this.host.querySelectorAll('.process-piece .label')].map(el=>{const b=el.getBoundingClientRect();return{id:el.dataset.id,x0:b.left,x1:b.right,y0:b.top,y1:b.bottom};});
    const svg=this.host.querySelector('.x6-graph-svg'),m=this.graph.matrix(),origin=svg?.getBoundingClientRect();if(!origin)return;
    const screen=p=>({x:p.x*m.a+m.e+origin.left,y:p.y*m.d+m.f+origin.top});
    const segments=[];for(const r of graphRoutes(this.project.process)){const points=r.points.map(p=>screen(this.projectPoint(p)));for(let i=1;i<points.length;i++)segments.push({a:[points[i-1].x,points[i-1].y],b:[points[i].x,points[i].y]});}
    const bodies=[...this.host.querySelectorAll('.process-piece .entity[data-drag="object"]')].map(el=>{const b=el.getBoundingClientRect();return{id:el.dataset.id,x0:b.left,x1:b.right,y0:b.top,y1:b.bottom};});
    const issues=screenIssues(labels,segments,bodies);this.emit('issues',issues);
  }
  piece(el,transform=''){
    const b=el.getBBox(),m=el.getCTM(),corners=[[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m));
    const x=Math.min(...corners.map(p=>p.x))-3,y=Math.min(...corners.map(p=>p.y))-3,w=Math.max(...corners.map(p=>p.x))-x+3,h=Math.max(...corners.map(p=>p.y))-y+3;
    return{x,y,w:Math.max(8,w),h:Math.max(8,h),svg:`<svg xmlns="${NS}" width="100%" height="100%" viewBox="${x} ${y} ${w} ${h}" style="overflow:visible;font-family:Microsoft YaHei,sans-serif"><g ${transform?`transform="${transform}"`:''}>${el.outerHTML}</g></svg>`};
  }
  setProject(project,mode='depth',selected='',showPorts=false,readOnly=false){
    if(readOnly)selected='';
    this.host.classList.toggle('read-only',readOnly);
    this.host.classList.toggle('ports-visible',showPorts);
    this.project=project;this.mode=mode;this.selected=selected;this.readOnly=readOnly;this.showPorts=showPorts;this.applying=true;
    if(project.process.empty){this.graph.clearCells();this.background.innerHTML='<div class="empty-process">空白工艺<small>载入模板，或让 Agent 根据描述建立双格调节池。</small></div>';this.projectPoint=null;this.applying=false;this.transformBackdrop();this.emit('issues',[]);return;}
    const doc=demoProjection(project),probe=document.createElementNS(NS,'svg');probe.setAttribute('width','1920');probe.setAttribute('height','1080');probe.style.cssText='position:fixed;left:-10000px;top:0;width:1920px;height:1080px;visibility:hidden';document.body.append(probe);
    const cameraKey=doc.basin.id+':'+mode;
    if(!this.cameras[cameraKey]){this.camera={x:98,y:0,scale:1.15};const reference=structuredClone(doc);reference.view[mode].origin=initialDocument().view[mode].origin;probe.innerHTML=renderScene(reference,mode,'',false,{camera:this.camera,labelScale:1});const b=probe.querySelector('#diagram').getBBox();this.camera.scale=Math.min(1760/b.width,630/b.height);this.camera.x=960-(b.x+b.width/2)*this.camera.scale;this.camera.y=550-(b.y+b.height/2)*this.camera.scale;this.cameras[cameraKey]={...this.camera};}else this.camera={...this.cameras[cameraKey]};
    const pixel=Math.max(.25,Math.min(this.host.clientWidth/1920,this.host.clientHeight/1080));
    const labelScale=Math.max(1,14/(16*pixel));
    const geometryScale=pixel*this.camera.scale;
    this.renderOptions={camera:this.camera,labelScale,valveScale:Math.max(1,18/(20*geometryScale)),endpointSize:Math.max(16,11/geometryScale)};
    probe.innerHTML=renderScene(doc,mode,selected,false,this.renderOptions);
    const P=projector(doc,mode),projectPoint=p=>{const q=P(p);return{x:this.camera.x+q[0]*this.camera.scale,y:this.camera.y+q[1]*this.camera.scale};};
    this.projectPoint=projectPoint;
    const pieces=[];
    for(const el of probe.querySelectorAll('.entity[data-drag="object"],.label')){
      const id=el.dataset.id,kind=el.classList.contains('label')?'label':'object',o=doc.objects.find(o=>o.id===id),shape=this.piece(el,kind==='object'?`translate(${this.camera.x} ${this.camera.y}) scale(${this.camera.scale})`:'');
      pieces.push({id:kind==='label'?'label:'+id:id,...shape,kind,objectId:id,locked:!!o.locked});el.remove();
    }
    for(const el of probe.querySelectorAll('[data-accessory],[data-junction],[data-flow-marker]')){
      const key=el.dataset.accessory||(el.dataset.junction?el.dataset.junction+':junction':el.dataset.flowMarker),objectId=key.split(':')[0];
      pieces.push({id:'decoration:'+key,...this.piece(el,`translate(${this.camera.x} ${this.camera.y}) scale(${this.camera.scale})`),kind:'decoration',objectId,locked:true});el.remove();
    }
    const basin=probe.querySelector('.entity[data-drag="basin"]'),bb=this.piece(basin,`translate(${this.camera.x} ${this.camera.y}) scale(${this.camera.scale})`);
    pieces.push({id:doc.basin.id,...bb,svg:'',kind:'basin',objectId:doc.basin.id,locked:false});
    // Static construction and mounts form the backdrop; equipment/labels are native X6 HTML nodes.
    probe.querySelector('#callouts')?.remove();probe.querySelectorAll('.label-leader,[data-route],[data-port]').forEach(el=>el.remove());
    const bg=probe.cloneNode(true);bg.removeAttribute('style');bg.style.cssText='width:1920px;height:1080px;display:block';this.background.replaceChildren(bg);
    const occupied=new Set(doc.connections.filter(c=>c.kind!=='containerPassage').flatMap(c=>[c.source,c.target]));
    const internal=new Set(doc.interfaces.map(i=>i.internal));
    const locked=new Set(doc.objects.filter(o=>o.locked).map(o=>o.id));
    this.freePorts=new Set(doc.ports.filter(p=>!occupied.has(p.id)&&!internal.has(p.id)&&!locked.has(p.objectId)).map(p=>p.id));
    const makePort=(port,x,y)=>portItem(port,x,y,showPorts,!readOnly&&this.freePorts.has(port.id));
    const portGroups={process:{position:{name:'absolute'},markup:portMarkup}};
    const nodes=[];
    for(const piece of pieces){
      const ports=doc.ports.filter(p=>p.objectId===piece.id).map(p=>{const q=projectPoint(portPosition(doc,p.id));return makePort(p,q.x-piece.x,q.y-piece.y);});
      const zIndex=showPorts&&ports.length?30:piece.kind==='label'?20:piece.kind==='basin'?0:piece.kind==='decoration'?10:8;
      nodes.push({id:piece.id,shape:'water-process-piece',x:piece.x,y:piece.y,width:piece.w,height:piece.h,zIndex,data:{...piece,svg:piece.svg},ports:{groups:portGroups,items:ports}});
    }
    for(const n of doc.networks){const ports=doc.ports.filter(p=>p.objectId===n.id),points=ports.map(p=>projectPoint(portPosition(doc,p.id)));if(!points.length)continue;const x=Math.min(...points.map(p=>p.x))-8,y=Math.min(...points.map(p=>p.y))-8;
      nodes.push({id:n.id,shape:'rect',x,y,width:Math.max(16,Math.max(...points.map(p=>p.x))-x+8),height:Math.max(16,Math.max(...points.map(p=>p.y))-y+8),zIndex:showPorts?30:1,attrs:{body:{fill:'transparent',stroke:'none',pointerEvents:'none'}},data:{kind:'network',locked:true},ports:{groups:portGroups,items:ports.map((p,i)=>makePort(p,points[i].x-x,points[i].y-y))}});
    }
    // Cell inlet endpoints are explicit graph nodes with their own interfaces.
    for(const c of doc.cells){const ports=doc.ports.filter(p=>p.objectId===c.id);if(!ports.length)continue;const q=projectPoint(portPosition(doc,ports[0].id));
      nodes.push({id:c.id,shape:'rect',x:q.x-4,y:q.y-4,width:8,height:8,zIndex:showPorts?30:1,attrs:{body:{fill:'transparent',stroke:'none'}},data:{kind:'cell',locked:true},ports:{groups:portGroups,items:ports.map(p=>makePort(p,4,4))}});
    }
    const edges=graphRoutes(doc).map(r=>{
      const air=r.medium==='air',points=r.points.map(projectPoint),source=doc.ports.find(p=>p.id===r.source),target=doc.ports.find(p=>p.id===r.target);if(!points.length)return null;
      return{id:'route:'+r.id,shape:'edge',source:source?{cell:source.objectId,port:source.id}:points[0],target:target?{cell:target.objectId,port:target.id}:points.at(-1),vertices:points.slice(1,-1),connector:'normal',zIndex:4,data:{connectionId:r.kind==='manifold'?null:r.id},markup:[{tagName:'path',selector:'wrap',attrs:{fill:'none',cursor:'pointer',stroke:'transparent','stroke-width':14,'vector-effect':'non-scaling-stroke'}},{tagName:'path',selector:'line'},{tagName:'path',selector:'shine'}],attrs:{wrap:{connection:true},line:{connection:true,fill:'none',stroke:air?processDrawingColors.air:processDrawingColors.pipe,strokeWidth:r.kind==='manifold'?11:9,sourceMarker:null,targetMarker:null,strokeLinecap:'round',strokeLinejoin:'round'},shine:{connection:true,fill:'none',stroke:air?processDrawingColors.airCore:processDrawingColors.pipeCore,strokeWidth:r.kind==='manifold'?5:3,pointerEvents:'none',strokeLinecap:'round',strokeLinejoin:'round'}}};
    }).filter(Boolean);
    for(const o of doc.objects)edges.push({id:'leader:'+o.id,shape:'edge',source:{cell:o.id},target:{cell:'label:'+o.id},zIndex:2,attrs:{line:{stroke:processDrawingColors.leader,strokeWidth:1.2,'vector-effect':'non-scaling-stroke',sourceMarker:null,targetMarker:null}},data:{kind:'leader'}});
    this.graph.fromJSON({nodes,edges});probe.remove();this.applying=false;this.transformBackdrop();
  }
  fit(){if(!this.graph)return;const b=this.graph.getAllCellsBBox(),x=Math.min(0,b?.x-16||0),y=Math.min(0,b?.y-16||0),w=Math.max(1920,b?b.x+b.width+16:1920)-x,h=Math.max(1080,b?b.y+b.height+16:1080)-y,s=Math.min(this.host.clientWidth/w,this.host.clientHeight/h);this.graph.scale(s,s);this.graph.translate((this.host.clientWidth-w*s)/2-x*s,(this.host.clientHeight-h*s)/2-y*s);this.transformBackdrop();this.checkDrawing();}
  zoom(factor){this.graph.zoom(factor,{absolute:false,center:{x:this.host.clientWidth/2,y:this.host.clientHeight/2}});}
  focus(id){const node=this.graph.getCellById(id);if(node){this.graph.scale(1.4,1.4);this.graph.centerCell(node);}}
  pan(enabled){this.graph.options.panning.eventTypes=enabled?['leftMouseDown','middleMouseDown']:['middleMouseDown'];this.graph.enablePanning();this.host.classList.toggle('pan-ready',enabled);}
  dispose(){this.resize.disconnect();this.graph.dispose();}
}
