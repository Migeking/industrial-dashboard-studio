import {graphRoutes,portPosition} from './model.mjs';
import {routeGeometryIssues,basinWalls} from './geometry.mjs';
import {projector} from './render.mjs';
export function bodyBounds(o){
  if(o.kind==='blower')return{x0:o.x-46,x1:o.x+45,y0:o.y-32,y1:o.y+32,z0:0,z1:70};
  if(o.kind==='diffuser')return{x0:o.x-55,x1:o.x+55,y0:o.y-34,y1:o.y+34,z0:0,z1:12};
  if(o.kind==='pump')return{x0:o.x-30,x1:o.x+33,y0:o.y-28,y1:o.y+28,z0:0,z1:79};
  if(o.kind==='mixer')return{x0:o.x-52,x1:o.x+36,y0:o.y-34,y1:o.y+34,z0:o.z-34,z1:o.z+34};
  return{x0:o.x-13,x1:o.x+13,y0:o.y-13,y1:o.y+13,z0:158,z1:191};
}
function overlap(a,b){return a.x0<b.x1&&a.x1>b.x0&&a.y0<b.y1&&a.y1>b.y0;}
function segmentBox(a,b,r){
  let lo=0,hi=1;
  for(let i=0;i<3;i++){const min=[r.x0,r.y0,r.z0][i],max=[r.x1,r.y1,r.z1][i],d=b[i]-a[i];
    if(Math.abs(d)<1e-8){if(a[i]<min||a[i]>max)return false;}
    else{const t1=(min-a[i])/d,t2=(max-a[i])/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>hi)return false;}}
  return true;
}
export function processIssues(doc){
  const issues=[...routeGeometryIssues(doc)];
  for(const crossing of issues.filter(i=>i.kind==='overpass')){
    const wall=basinWalls(doc).find(w=>w.id===crossing.ids[1]);if(!wall)continue;
    const corners=[wall.x0,wall.x1].flatMap(x=>[wall.y0,wall.y1].flatMap(y=>[wall.z0,wall.z1].map(z=>[x,y,z])));
    for(const mode of ['plan','depth']){
      const P=projector(doc,mode),hull=convexHull(corners.map(P)),p=P(crossing.point);
      if(pointInPolygon(p,hull))issues.push({kind:'projection-occlusion',severity:'info',view:mode,ids:crossing.ids,message:`${mode==='plan'?'平面':'2.5D'}视图中 ${crossing.ids[0]} 与${wall.title}投影重叠；实体为越墙净空`});
    }
  }
  for(let i=0;i<doc.objects.length;i++)for(let j=i+1;j<doc.objects.length;j++){
    const a=doc.objects[i],b=doc.objects[j];if(a.hostId===b.hostId&&overlap(bodyBounds(a),bodyBounds(b)))issues.push({kind:'equipment',severity:'error',ids:[a.id,b.id],message:`${a.id} 与 ${b.id} 的安装占位重叠`});
  }
  const routes=graphRoutes(doc);
  const bodyHits=new Set();
  for(const route of routes)for(const o of doc.objects){
    const box=bodyBounds(o);
    for(let i=1;i<route.points.length;i++){
      let a=route.points[i-1],b=route.points[i];
      const atSource=i===1&&route.source?.startsWith(o.id+':'),atTarget=i===route.points.length-1&&route.target?.startsWith(o.id+':');
      if(atSource||atTarget){const length=Math.hypot(...a.map((n,k)=>b[k]-n)),cut=Math.min(8,length);if(length){const t=cut/length,p=a.map((n,k)=>n+(b[k]-n)*t);if(atSource)a=p;else b=p;}}
      const key=route.id+'|'+o.id;if(segmentBox(a,b,box)&&!bodyHits.has(key)){bodyHits.add(key);issues.push({kind:'equipment-collision',severity:'error',ids:[route.id,o.id],message:`${route.id} 穿过 ${o.id} 的设备本体`});}
    }
  }
  // A real 3D intersection is a collision unless the routes share that exact connection point.
  for(let i=0;i<routes.length;i++)for(let j=i+1;j<routes.length;j++){
    const a=routes[i],b=routes[j];
    for(let m=1;m<a.points.length;m++)for(let n=1;n<b.points.length;n++){
      const point=axisIntersection(a.points[m-1],a.points[m],b.points[n-1],b.points[n]);if(!point)continue;
      const shared=isRouteJunction(doc,a,point)&&isRouteJunction(doc,b,point);
      if(!shared)issues.push({kind:'pipe-crossing',severity:'error',ids:[a.id,b.id],message:`${a.id} 与 ${b.id} 在同一标高实体交叉`});
    }
  }
  // Surface-only overlaps are informational: a projection crossing is not a physical collision.
  for(const mode of ['plan','depth']){
    const P=projector(doc,mode);
    for(let i=0;i<routes.length;i++)for(let j=i+1;j<routes.length;j++){
      const a=routes[i],b=routes[j];let found=false;
      for(let m=1;m<a.points.length&&!found;m++)for(let n=1;n<b.points.length&&!found;n++){
        const p=P(a.points[m-1]),q=P(a.points[m]),r=P(b.points[n-1]),s=P(b.points[n]);
        const worldPoint=axisIntersection(a.points[m-1],a.points[m],b.points[n-1],b.points[n]);
        if(segmentsCross2d(p,q,r,s)&&!(worldPoint&&isRouteJunction(doc,a,worldPoint)&&isRouteJunction(doc,b,worldPoint))){
          issues.push({kind:'projection-crossing',severity:'info',view:mode,ids:[a.id,b.id],message:`${mode==='plan'?'平面':'2.5D'}投影中 ${a.id} 与 ${b.id} 交叉；请按标高区分，不表示实体连接`});found=true;
        }
      }
    }
  }
  return issues;
}
const samePoint=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-6);
const samePoint2d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6;
function isRouteJunction(doc,route,point){
  if(samePoint(route.points[0],point)||samePoint(route.points.at(-1),point))return true;
  const network=doc.networks.find(n=>n.id===route.id&&n.kind==='manifold');
  return !!network&&network.ports.some(id=>{try{return samePoint(portPosition(doc,id),point);}catch{return false;}});
}
function axisIntersection(a,b,c,d){
  // Model routes are axis-aligned after waypoint expansion; compare the common axis interval.
  const varying=p=>[0,1,2].filter(i=>Math.abs(p[1][i]-p[0][i])>1e-8);
  const av=varying([a,b]),bv=varying([c,d]);
  if(av.length>1||bv.length>1)return null;
  const aa=av[0],bb=bv[0];
  if(aa===undefined&&bb===undefined)return samePoint(a,c)?a:null;
  const point=[];
  for(let k=0;k<3;k++){
    const lo=Math.max(Math.min(a[k],b[k]),Math.min(c[k],d[k])),hi=Math.min(Math.max(a[k],b[k]),Math.max(c[k],d[k]));
    if(lo>hi+1e-8)return null;
    if(Math.abs(a[k]-b[k])<1e-8&&Math.abs(c[k]-d[k])<1e-8){if(Math.abs(a[k]-c[k])>1e-8)return null;point[k]=a[k];}
    else if(Math.abs(a[k]-b[k])<1e-8)point[k]=a[k];
    else if(Math.abs(c[k]-d[k])<1e-8)point[k]=c[k];
    else point[k]=lo;
  }
  return point;
}
function intersection2d(a,b,c,d){
  const den=(a[0]-b[0])*(c[1]-d[1])-(a[1]-b[1])*(c[0]-d[0]);if(Math.abs(den)<1e-8)return null;
  const x=((a[0]*b[1]-a[1]*b[0])*(c[0]-d[0])-(a[0]-b[0])*(c[0]*d[1]-c[1]*d[0]))/den;
  const y=((a[0]*b[1]-a[1]*b[0])*(c[1]-d[1])-(a[1]-b[1])*(c[0]*d[1]-c[1]*d[0]))/den;
  return[x,y];
}
function segmentsCross2d(a,b,c,d){
  const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);
  return x*y<=1e-8&&z*w<=1e-8&&intersection2d(a,b,c,d)!==null;
}
function convexHull(points){
  const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const lower=[];for(const p of sorted){while(lower.length>=2&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p);}
  const upper=[];for(const p of sorted.reverse()){while(upper.length>=2&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p);}
  lower.pop();upper.pop();return lower.concat(upper);
}
function pointInPolygon(point,polygon){
  let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];if((a[1]>point[1])!==(b[1]>point[1])&&point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }return inside;
}
export function screenIssues(labels,segments,bodies=[]){
  const issues=[];
  for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++)if(overlap(labels[i],labels[j]))issues.push({kind:'label',ids:[labels[i].id,labels[j].id],message:`${labels[i].id} 与 ${labels[j].id} 的标注重叠`});
  for(const label of labels)if(segments.some(s=>segmentBox([...s.a,0],[...s.b,0],{...label,z0:-1,z1:1})))issues.push({kind:'label',ids:[label.id],message:`${label.id} 的标注遮挡管线`});
  for(const label of labels)for(const body of bodies)if(overlap(label,body))issues.push({kind:'label',ids:[label.id],message:`${label.id} 的标注遮挡 ${body.id} 设备`});
  return issues;
}
