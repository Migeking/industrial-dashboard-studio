import {graphRoutes,portPosition} from './model.mjs';
import {basinWalls} from './geometry.mjs';
export const processDrawingColors = {
  pipe: '#305367',
  pipeCore: '#bddbe4',
  air: '#827044',
  airCore: '#e6d9aa',
  leader: '#546974',
};

export const valveSymbols = {
  check: '<path d="M-11-10V10L6 0Z" fill="#fff"/><path d="M6-10V10"/>',
  gate: '<path d="M-11-9L11 9V-9L-11 9Z" fill="#fff"/><path d="M0 0V-14M-6-14H6"/>',
};
export const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function projector(doc,mode){const[ox,oy]=doc.view[mode].origin;return([x,y,z=0])=>mode==='plan'?[ox+x,oy+y]:[ox+x*.94+y*.44,oy-x*.17+y*.64-z*.84];}
export function inverseDelta(mode,dx,dy){if(mode==='plan')return[dx,dy];const det=.94*.64+.44*.17;return[(.64*dx-.44*dy)/det,(.17*dx+.94*dy)/det];}
export function renderScene(doc,mode,selection,showPorts=false,options={}){
  const P=projector(doc,mode),depth=mode==='depth',camera=options.camera||{x:98,y:0,scale:1.15},ls=options.labelScale||1;
  const pt=v=>P(v).map(n=>n.toFixed(2)).join(',');
  const poly=(v,fill,stroke='#686f70',extra='')=>`<polygon points="${v.map(pt).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="1.2" ${extra}/>`;
  const line=(v,color='#638194',w=2,extra='')=>`<polyline points="${v.map(pt).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const text=(x,y,t,size=13,color='#3d6174',extra='')=>`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" ${extra}>${esc(t)}</text>`;
  const atText=(v,t,size=13,color='#3d6174',extra='')=>{const[x,y]=P(v);return text(x,y,t,size,color,extra);};
  const box=(x,y,z,w,l,h,fill='#e1e0db')=>
    (depth?poly([[x+w,y,z],[x+w,y+l,z],[x+w,y+l,z+h],[x+w,y,z+h]],'#a3a6a3')+poly([[x,y+l,z],[x+w,y+l,z],[x+w,y+l,z+h],[x,y+l,z+h]],'#c5c7c3'):'')+
    poly([[x,y,z+h],[x+w,y,z+h],[x+w,y+l,z+h],[x,y+l,z+h]],fill);
  const wall=(id,axis,x,y,z,w,l,h,fill)=>{
    const openings=(doc.basin.openings||[]).filter(o=>o.wall===id&&o.z0<h&&o.z1>0),start=axis==='x'?x:y,length=axis==='x'?w:l;
    if(!openings.length)return `<g data-structure="wall" data-wall="${id}">${box(x,y,z,w,l,h,fill)}</g>`;
    const run=[...new Set([start,start+length,...openings.flatMap(o=>[Math.max(start,o.from),Math.min(start+length,o.to)])])].sort((a,b)=>a-b);
    const heights=[...new Set([0,h,...openings.flatMap(o=>[Math.max(0,o.z0),Math.min(h,o.z1)])])].sort((a,b)=>a-b);let result=`<g data-structure="wall" data-wall="${id}">`;
    for(let i=1;i<run.length;i++)for(let j=1;j<heights.length;j++){
      const along=(run[i-1]+run[i])/2,elevation=(heights[j-1]+heights[j])/2;
      if(openings.some(o=>along>o.from&&along<o.to&&elevation>o.z0&&elevation<o.z1))continue;
      const rx=axis==='x'?run[i-1]:x,ry=axis==='y'?run[i-1]:y;
      result+=box(rx,ry,z+heights[j-1],axis==='x'?run[i]-run[i-1]:w,axis==='y'?run[i]-run[i-1]:l,heights[j]-heights[j-1],fill);
    }
    for(const opening of openings){const a=axis==='x'?[[opening.from,y+(l/2),opening.z0],[opening.to,y+(l/2),opening.z0],[opening.to,y+(l/2),opening.z1],[opening.from,y+(l/2),opening.z1]]:[[x+(w/2),opening.from,opening.z0],[x+(w/2),opening.to,opening.z0],[x+(w/2),opening.to,opening.z1],[x+(w/2),opening.from,opening.z1]];result+=`<g data-opening="${id}:${opening.from}-${opening.to}" aria-label="${id} 合法穿墙口"><title>${id} 预留穿墙口</title>${line([...a,a[0]],'#247da2',2,'stroke-dasharray="4 3"')}</g>`;}
    return result+'</g>';
  };
  // Cylinders are faceted in world coordinates. All faces use the pool projection.
  const cylinder=(axis,c,start,end,r,fill='#557c92')=>{
    const ring=(t)=>Array.from({length:16},(_,i)=>{const a=i*Math.PI/8,u=Math.cos(a)*r,v=Math.sin(a)*r;return axis==='z'?[c[0]+u,c[1]+v,t]:[t,c[1]+u,c[2]+v];});
    const a=ring(start),b=ring(end);let s='';
    const faces=a.map((_,i)=>{const j=(i+1)%16;return{v:[a[i],a[j],b[j],b[i]],shade:i<8?'#7895a5':fill};});
    faces.sort((a,b)=>a.v.reduce((s,p)=>s+p[1],0)-b.v.reduce((s,p)=>s+p[1],0));
    if(depth||axis==='x')for(const f of faces)s+=poly(f.v,f.shade,'#496b80');
    s+=poly(axis==='z'?b:a,axis==='z'?'#d5e2e9':'#a7becb','#496b80');return s;
  };
  const pipe=(points,w=9)=>line(points,processDrawingColors.pipe,w+3)+line(points,processDrawingColors.pipeCore,w);
  const arrow=(a,b,id)=>{const p=P(a),q=P(b),angle=Math.atan2(q[1]-p[1],q[0]-p[0])*180/Math.PI;if(Math.hypot(q[0]-p[0],q[1]-p[1])<1)return'';return`<path data-flow-marker="${esc(id)}" aria-label="${esc(id)} 流向" d="M-8 -5L0 0L-8 5" fill="none" stroke="#315f7a" stroke-width="2.2" transform="translate(${(p[0]+q[0])/2} ${(p[1]+q[1])/2}) rotate(${angle})"/>`;};
  const longestArrow=(points,id)=>{
    const segments=points.slice(1).map((b,i)=>({a:points[i],b,length:Math.hypot(...P(b).map((n,k)=>n-P(points[i])[k]))}));
    const segment=segments.filter(s=>s.length>=22).sort((a,b)=>b.length-a.length)[0];return segment?arrow(segment.a,segment.b,id):'';
  };
  const entity=(id,content)=>`<g class="entity" data-id="${id}" data-drag="${id===doc.basin.id?'basin':'object'}">${content}</g>`;
  let structure=box(-12,-12,-14,1024,424,14,'#e4e4df');
  structure+=wall('rear','x',0,0,0,1000,18,doc.basin.wallHeight,'#f5f4ef')+wall('left','y',0,0,0,18,400,doc.basin.wallHeight,'#edede7')+wall('right','y',982,0,0,18,400,doc.basin.wallHeight,'#edede7');
  for(const c of doc.cells){const[x0,y0,x1,y1]=c.bounds;
    structure+=poly([[x0,y0,0],[x1,y0,0],[x1,y1,0],[x0,y1,0]],'#d4dddc','#8d9a99');
    if(c.level>0){const h=depth?c.level/4.5*125:0;structure+=poly([[x0,y0,h],[x1,y0,h],[x1,y1,h],[x0,y1,h]],'url(#water)','#93afb1','opacity=".82"');
      for(let i=0;i<6;i++)structure+=line([[x0+15,55+i*53,h],[x1-15,55+i*53,h]],'#e5f0f3',.8,'opacity=".3"');}
  }
  for(const divider of basinWalls(doc).filter(item=>item.wall.startsWith('partition'))){
    structure+=wall(divider.wall,'y',divider.x0,divider.y0,0,divider.x1-divider.x0,doc.basin.length,doc.basin.wallHeight,'#f5f4ef');
  }
  if(doc.yard){
    const [x0,y0,x1,y1]=doc.yard.bounds;
    structure+=box(x0,y0,-8,x1-x0,y1-y0,8,'#e0dfd5');
    structure+=atText([x0+14,y1+24,0],doc.yard.title,14);
  }
  // Physical front-wall cut at 24 units. No full-height edge may cross the equipment.
  structure+=`<g data-structure="front-cut" data-cut-height="${doc.basin.frontCutHeight}">`+wall('front','x',0,382,0,1000,18,depth?doc.basin.frontCutHeight:doc.basin.frontCutHeight,'#e3e3dc')+'</g>';
  if(selection===doc.basin.id)structure+=poly([[-8,-8,depth?150:0],[1008,-8,depth?150:0],[1008,408,depth?24:0],[-8,408,depth?24:0]],'none','#247da2','stroke-dasharray="6 5"');
  let geometry=entity(doc.basin.id,structure);
  // Mountings are independent, visible physical paths to wall/floor supports.
  for(const o of doc.objects){
    const{x,y,z}=o;const cell=doc.cells.find(c=>c.id===o.hostId);let s='';
    if(o.kind==='mixer'){
      const left=cell.bounds[0]-18,right=cell.bounds[2]+18;
      s+=`<g data-mount="${o.id}" data-support="two-wall-bridge">`;
      s+=box(left,y+10,150,right-left,22,10,'#e1e1da');
      for(const xx of [left,right-22])s+=box(xx,y+5,150,22,32,4,'#9fb5c1');
      s+=line([[x+24,y+20,8],[x+24,y+20,160]],'#5f7d8f',4)+line([[x+31,y+20,8],[x+31,y+20,160]],'#bdd0db',2);
      s+=box(x+17,y+8,z-13,22,24,26,'#95aebc');
      s+='</g>';
    }else if(o.kind==='pump'){
      s+=`<g data-mount="${o.id}" data-support="floor-and-wall">`+box(x-30,y-28,0,60,56,6,'#b6c9d3');
      // Retained wall pier under the upper guide bracket; adjacent wall is cut away.
      s+=box(x-38,382,0,30,18,150,'#e6e5df');
      s+=box(x-34,y+14,150,24,386-y,9,'#c7cbc8');
      s+=line([[x-26,y+24,6],[x-26,y+24,159]],'#597d92',4)+line([[x-16,y+24,6],[x-16,y+24,159]],'#bdd0db',3);
      s+=box(x-33,y+16,150,24,16,10,'#dce7ed')+'</g>';
    }else if(o.kind==='level'){
      s+=`<g data-mount="${o.id}" data-support="rear-wall-arm">`+box(x-16,0,150,32,18,8,'#a6bdc9');
      s+=box(x-5,5,158,10,10,18,'#91adbe')+box(x-5,5,170,10,y+7,6,'#bacdd7')+'</g>';
    }
    geometry+=s;
  }
  // Every displayed connection is derived from a named graph edge or manifold.
  const routes=graphRoutes(doc);
  geometry+='<g data-network="pipes">';
  for(const r of routes){geometry+=`<g data-route="${esc(r.id)}" data-source="${esc(r.source||'')}" data-target="${esc(r.target||'')}">`+pipe(r.points,r.kind==='manifold'?11:8);
    if(r.kind==='manifold'){
      const network=doc.networks.find(n=>n.id===r.id),ports=network.ports.map(id=>doc.ports.find(p=>p.id===id)),incoming=ports.filter(p=>p.direction==='in'),outgoing=ports.filter(p=>p.direction==='out');
      for(const source of incoming)for(const target of outgoing){const from=portPosition(doc,source.id),to=portPosition(doc,target.id),i=r.points.findIndex(p=>p.every((n,k)=>n===from[k])),j=r.points.findIndex(p=>p.every((n,k)=>n===to[k]));if(i<0||j<0||i===j)continue;const path=r.points.slice(Math.min(i,j),Math.max(i,j)+1);geometry+=longestArrow(i<j?path:path.reverse(),r.id+':'+source.id+'→'+target.id);}
    }else geometry+=longestArrow(r.points,r.id);
    geometry+='</g>';}
  for(const network of doc.networks.filter(n=>n.kind==='manifold'))for(const id of network.ports){const[x,y]=P(portPosition(doc,id));geometry+=`<circle data-junction="${esc(id)}" aria-label="${esc(id)} 匯管接點" cx="${x}" cy="${y}" r="5.5" fill="#fff" stroke="${processDrawingColors.pipe}" stroke-width="2"/>`;}
  // Clear valve symbols: disc/non-return arrow and gate valve plus handwheel, fixed accessories.
  for(const o of doc.objects.filter(o=>o.kind==='pump')){
    const connection=doc.connections.find(c=>c.source===o.id+':out');
    if(!connection||doc.ports.find(p=>p.id===connection.target)?.objectId!=='discharge-header')continue;
    const route=routes.find(r=>r.id===connection.id);
    // Place readable symbols on the nearest straight run with room for both.
    // The projected anchors stay on the pipe, including after manual rerouting.
    const preferredScale=options.valveScale||1;
    const segments=route.points.slice(1).flatMap((b,i)=>{
      const a=route.points[i];
      if(a[0]!==b[0]||a[2]!==b[2])return [];
      const start=P(a),end=P(b),dx=end[0]-start[0],dy=end[1]-start[1];
      return [{end,dx,dy,length:Math.hypot(dx,dy)}];
    }).reverse();
    const segment=segments.find(s=>s.length>=68*preferredScale)||
      segments.reduce((longest,s)=>!longest||s.length>longest.length?s:longest,null);
    if(!segment)continue;
    const {end,dx,dy,length}=segment;
    const scale=Math.min(preferredScale,length/68);
    const angle=Math.atan2(dy,dx)*180/Math.PI;
    for(const [kind,title,distance] of [['check','止回阀',48],['gate','隔离阀',19]]){
      const x=end[0]-dx*distance*scale/length,y=end[1]-dy*distance*scale/length;
      geometry+=`<g data-accessory="${o.id}:${kind}" aria-label="${title}" transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})" fill="none" stroke="${processDrawingColors.pipe}" stroke-width="2.4" stroke-linejoin="round"><title>${o.id} · ${title}</title>${valveSymbols[kind]}</g>`;
    }
  }
  for(const p of ['feed-a','feed-b'].filter(id=>doc.ports.some(port=>port.id===id))){const[x,y]=P(portPosition(doc,p));geometry+=`<circle cx="${x}" cy="${y}" r="4" fill="#dbe7ed" stroke="#466e85"/>`;}
  geometry+='</g>';
  for(const o of [...doc.objects].sort((a,b)=>(a.y*.79-a.x*.37)-(b.y*.79-b.x*.37))){
    const{x,y,z}=o;let s='';
    if(o.kind==='mixer'){
      s+=cylinder('x',[x,y,z],x-25,x+25,16,'#41677f');
      for(const dx of [-14,-4,6,16])s+=line([[x+dx,y-16,z],[x+dx,y-11,z+12]],'#a7becb',1.5);
      s+=line([[x-25,y,z],[x-46,y,z]],'#8ea9b9',5);
      for(let i=0;i<3;i++){const a=i*Math.PI*2/3;const blade=[[x-46,y,z],[x-46,y+Math.cos(a)*34,z+Math.sin(a)*34],[x-46,y+Math.cos(a+.6)*27,z+Math.sin(a+.6)*27],[x-46,y+Math.cos(a+.8)*8,z+Math.sin(a+.8)*8]];s+=poly(blade,'#d3e0e7','#67899e');}
      s+=cylinder('x',[x,y,z],x-49,x-44,6,'#7593a5');
    }else if(o.kind==='pump'){
      s+=cylinder('z',[x,y,z],6,15,25,'#7194a9')+cylinder('z',[x,y,z],15,65,20,'#426c84');
      // This nozzle ends at exactly the same world position as P-nnn:out.
      const outlet=portPosition(doc,o.id+':out');
      s+=box(x+14,y-8,17,18,16,16,'#a4becc')+cylinder('x',[0,y,outlet[2]],x+27,outlet[0],10,'#a4becc');
      s+=line([[x-10,y,65],[x-10,y,78],[x+10,y,78],[x+10,y,65]],'#5b7d91',3);
    }else if(o.kind==='blower'){
      s+=box(x-48,y-33,0,94,66,8,'#b6c9d3');
      s+=box(x-13,y-24,12,49,48,52,'#7293a6');
      s+=cylinder('x',[0,y,39],x-39,x-12,17,'#426c84');
      s+=cylinder('x',[0,y,45],x+36,x+47,9,'#a4becc');
    }else if(o.kind==='diffuser'){
      const color=processDrawingColors.air;
      s+=line([[x-50,y,12],[x+50,y,12]],color,6);
      for(const dx of [-45,-15,15,45])s+=line([[x+dx,y-31,12],[x+dx,y+31,12]],color,5);
      s+=line([[x,y,12],[x,y,20]],color,5);
    }else{
      s+=cylinder('z',[x,y,0],176,195,11,'#6c91a7');
      const h=doc.cells.find(c=>c.id===o.measures).level/4.5*125;
      s+=line([[x,y,176],[x,y,h]],'#4d8ba8',1.5,'stroke-dasharray="5 4"');
      s+=poly([[x-8,y-8,h],[x+8,y-8,h],[x+8,y+8,h],[x-8,y+8,h]],'none','#5b99b5','stroke-dasharray="3 3"');
    }
    const [sx,sy]=P([x,y,o.kind==='pump'?35:z]);
    if(selection===o.id)s+=`<ellipse class="selection-ring" cx="${sx}" cy="${sy}" rx="57" ry="40"/>`;
    s+=`<circle data-nozzle="${o.id}" cx="${P(o.kind==='pump'?portPosition(doc,o.id+':out'):[x,y,z])[0]}" cy="${P(o.kind==='pump'?portPosition(doc,o.id+':out'):[x,y,z])[1]}" r="0"/>`;
    geometry+=entity(o.id,s);
  }
  for(const c of doc.cells){const x=c.bounds[0]+27;geometry+=atText([x,350,depth?5:0],c.title,23,'#334f56','font-weight="600"')+(doc.yard?'':atText([x+70,350,depth?5:0],c.levelQuality==='bad'?'液位未知':'调节 / 均质',12,c.levelQuality==='bad'?'#745021':'#40575c'));}
  const endpointSize=options.endpointSize||16;
  if(doc.ports.some(port=>port.id==='destination')){
  const [outletX,outletY]=P(portPosition(doc,'destination'));
  const outletRoute=routes.find(route=>route.target==='destination');
  const outletBottom=Math.max(outletY,...(outletRoute?.points||[]).map(point=>P(point)[1]));
  const captionY=Math.max(outletY+(depth?55:32),outletBottom+endpointSize+13);
  geometry+=atText([-125,-65,175],'来水',endpointSize,'#334f56','dy="-18"')+
    text(outletX+3*endpointSize,captionY,'出水总管 → 后续处理',endpointSize,'#334f56','data-endpoint-caption="outlet"');
  }
  if(doc.yard)geometry+=atText([150,102,184],'空气总管 → 两曝气区',endpointSize,processDrawingColors.air,'dy="-38"');
  if(depth&&!doc.yard)geometry+=atText([15,415,0],'前壁低位剖切 · 保留导轨固定墙墩',11,'#455a62','dy="22"');
  if(showPorts)for(const p of doc.ports){const[x,y]=P(portPosition(doc,p.id));geometry+=`<g data-port="${esc(p.id)}" pointer-events="none"><circle cx="${x}" cy="${y}" r="5.5" fill="#fff" stroke="#1f719b" stroke-width="2"/>${text(x+8,y-8,p.id,10)}</g>`;}
  let labels='';
  const wrap=t=>{const a=Array.from(t);return[a.slice(0,10).join(''),a.length>10?a.slice(10,19).join('')+(a.length>19?'…':''):''];};
  const homes=doc.yard?{'BL-101':[64,285],'MX-101':[270,895],'LT-101':[930,75],'DF-101':[950,895],'DF-102':[1460,895]}:{'LT-101':[540,70],'LT-102':[1120,70],'MX-101':[140,885],'P-101':[580,885],'MX-102':[1020,885],'P-102':[1460,885]};
  let extra=0;
  for(const o of doc.objects){const p=P([o.x,o.y,o.z]),a=[camera.x+p[0]*camera.scale,camera.y+p[1]*camera.scale],[dx,dy]=doc.view[mode].labels[o.id],home=homes[o.id]||[[20,480],[20,650],[1590,210],[1590,360]][extra++%4],x=home[0]+dx,y=home[1]+dy,level=o.kind==='level',w=Math.max(176,136+14*Array.from(o.displayState||'').length),h=level?86:Array.from(o.title).length>10?77:58;
    const edge=[Math.max(x,Math.min(x+w*ls,a[0])),Math.max(y,Math.min(y+h*ls,a[1]))];
    labels+=`<path class="label-leader" d="M${a.join(',')}L${edge.join(',')}" fill="none" stroke="#8ba3b2" stroke-width="1" pointer-events="none"/>`;
    const color={'运行':'#176447','停止':'#495d69','故障':'#a2302d','未知':'#79521a'}[o.state];
    labels+=`<g class="label" data-id="${o.id}" data-drag="label" transform="translate(${x} ${y}) scale(${ls})"><title>${esc(o.id+' '+o.title)}</title><rect width="${w}" height="${h}" rx="4" fill="#fff" stroke="${selection===o.id?'#075aa9':'#9aaeb7'}" stroke-width="${selection===o.id?2.4:1.2}"/>${text(11,22,o.id,16,'#213644','font-weight="700"')}`;
    if(level){const c=doc.cells.find(c=>c.id===o.measures);labels+=text(11,54,o.quality&&o.quality!=='good'?'—':(o.levelValue??c.level).toFixed(2),28,'#233e4e','font-family="Consolas,monospace"')+text(92,54,'m',15)+text(11,75,o.quality&&o.quality!=='good'?'数据未知':wrap(o.title)[0],14,'#374b55');}
    else{
      if(o.state){
      const icon={'运行':'M-4-5L5 0L-4 5Z','停止':'M-4-4H4V4H-4Z','故障':'M0-5L5 4H-5Z','未知':'M0-5L5 0L0 5L-5 0Z'}[o.state];
      labels+=`<path d="${icon}" fill="${color}" transform="translate(122 17)"/>`+text(132,22,o.displayState||o.state,14,color,'font-weight="600" data-process-state="'+o.state+'"');
      }
      const rows=wrap(o.title);labels+=text(11,47,rows[0],14,'#374b55')+text(11,66,rows[1],14,'#374b55');
    }labels+='</g>';
  }
  return `<defs><pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#d8dedc"/></pattern><linearGradient id="water" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#c5dcd9"/><stop offset="1" stop-color="#a4c0bd"/></linearGradient></defs><rect width="1920" height="1080" fill="#f4f6f5"/><rect width="1920" height="1080" fill="url(#dots)"/><g id="scene-space" transform="translate(${camera.x} ${camera.y}) scale(${camera.scale})"><g id="diagram">${geometry}</g></g><g id="callouts">${labels}</g><g pointer-events="none">${text(70,100,doc.basin.title,29,'#2e4f64','font-weight="600"')}</g>`;
}
