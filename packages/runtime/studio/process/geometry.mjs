import { graphRoutes } from './model.mjs';

const PIPE_RADIUS = 4;

export function basinWalls(doc) {
  if (!doc.basin) return [];
  const b = doc.basin;
  return [
    { id: 'rear-wall', title: '后池壁', wall: 'rear', x0: 0, x1: b.width, y0: 0, y1: 18, z0: 0, z1: b.wallHeight, axis: 'x', crossAxis: 'y' },
    { id: 'front-wall', title: '前池壁', wall: 'front', x0: 0, x1: b.width, y0: 382, y1: 400, z0: 0, z1: b.frontCutHeight, axis: 'x', crossAxis: 'y' },
    { id: 'left-wall', title: '左池壁', wall: 'left', x0: 0, x1: 18, y0: 0, y1: b.length, z0: 0, z1: b.wallHeight, axis: 'y', crossAxis: 'x' },
    { id: 'right-wall', title: '右池壁', wall: 'right', x0: 982, x1: 1000, y0: 0, y1: b.length, z0: 0, z1: b.wallHeight, axis: 'y', crossAxis: 'x' },
    ...doc.cells.slice(1).map((cell,index)=>({
      id:index?'partition-'+(index+1):'partition',title:doc.cells.length===2?'中间隔墙':'隔墙 '+(index+1),
      wall:index?'partition-'+(index+1):'partition',x0:doc.cells[index].bounds[2],x1:cell.bounds[0],
      y0:0,y1:b.length,z0:0,z1:b.wallHeight,axis:'y',crossAxis:'x',
    })),
  ];
}

export function installationSolids(doc) {
  const solids = [];
  for (const o of doc.objects || []) {
    const { x, y, z } = o;
    if (o.kind === 'pump') {
      solids.push({ id: `${o.id}:base`, title: `${o.id} 池底底座`, x0: x - 30, x1: x + 30, y0: y - 28, y1: y + 28, z0: 0, z1: 6 });
      for (const [name, rx] of [['导轨 1', x - 26], ['导轨 2', x - 16]]) solids.push({ id: `${o.id}:${name}`, title: `${o.id} ${name}`, x0: rx - 2, x1: rx + 2, y0: y + 21, y1: y + 27, z0: 6, z1: 159 });
      solids.push({ id: `${o.id}:pier`, title: `${o.id} 池壁固定墩`, x0: x - 38, x1: x - 8, y0: 382, y1: 400, z0: 0, z1: 150 });
      solids.push({ id: `${o.id}:support`, title: `${o.id} 池壁固定支架`, x0: x - 34, x1: x - 10, y0: y + 14, y1: 400, z0: 150, z1: 159 });
    } else if (o.kind === 'mixer') {
      const cell = doc.cells.find(c => c.id === o.hostId);
      if (!cell) continue;
      solids.push({ id: `${o.id}:rail`, title: `${o.id} 双池壁支承横梁`, x0: cell.bounds[0] - 18, x1: cell.bounds[2] + 18, y0: y + 10, y1: y + 32, z0: 150, z1: 160 });
      solids.push({ id: `${o.id}:guide`, title: `${o.id} 导轨`, x0: x + 22, x1: x + 33, y0: y + 18, y1: y + 22, z0: 8, z1: 160 });
      solids.push({ id: `${o.id}:gearbox`, title: `${o.id} 减速机座`, x0: x + 17, x1: x + 39, y0: y + 8, y1: y + 32, z0: z - 13, z1: z + 13 });
    } else if (o.kind === 'level') {
      solids.push({ id: `${o.id}:arm`, title: `${o.id} 后池壁悬臂`, x0: x - 16, x1: x + 16, y0: 0, y1: 18, z0: 150, z1: 158 });
    }
  }
  return solids;
}

function intervalAgainstBox(a, b, box) {
  let lo = 0, hi = 1;
  for (const [axis, minKey, maxKey] of [['x', 'x0', 'x1'], ['y', 'y0', 'y1'], ['z', 'z0', 'z1']]) {
    const delta = b[axis] - a[axis], min = box[minKey], max = box[maxKey];
    if (Math.abs(delta) < 1e-9) {
      if (a[axis] < min || a[axis] > max) return null;
    } else {
      const t0 = (min - a[axis]) / delta, t1 = (max - a[axis]) / delta;
      lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
      if (lo > hi) return null;
    }
  }
  return [lo, hi];
}

function inOpening(doc, wall, minAlong, maxAlong, minZ, maxZ) {
  return (doc.basin.openings || []).some(opening => opening.wall === wall.wall &&
    minAlong >= opening.from + PIPE_RADIUS && maxAlong <= opening.to - PIPE_RADIUS &&
    minZ >= opening.z0 + PIPE_RADIUS && maxZ <= Math.min(opening.z1, wall.z1) - PIPE_RADIUS);
}

export function routeGeometryIssues(doc) {
  if (doc.empty) return [];
  const issues = [], reported = new Set();
  const report = issue => { const key=[issue.kind,...issue.ids].join('|');if(reported.has(key))return;reported.add(key);issues.push(issue); };
  const walls = basinWalls(doc);
  const supports = installationSolids(doc);
  for (const route of graphRoutes(doc)) {
    for (let i = 1; i < route.points.length; i++) {
      const a = Object.fromEntries(['x', 'y', 'z'].map((axis, n) => [axis, route.points[i - 1][n]]));
      const b = Object.fromEntries(['x', 'y', 'z'].map((axis, n) => [axis, route.points[i][n]]));
      for (const wall of walls) {
        const axis = wall.crossAxis, start = a[axis], end = b[axis];
        const low = wall[axis+'0'], high = wall[axis+'1'];
        const spansWall = Math.min(start,end) <= low && Math.max(start,end) >= high;
        const footprint = {
          x0:wall.x0-PIPE_RADIUS,x1:wall.x1+PIPE_RADIUS,
          y0:wall.y0-PIPE_RADIUS,y1:wall.y1+PIPE_RADIUS,z0:-Infinity,z1:Infinity,
        };
        const interval = intervalAgainstBox(a,b,footprint);
        if (!interval) continue;
        const [enter, leave] = interval;
        const at = (key,t) => a[key] + (b[key] - a[key]) * t;
        const along = [at(wall.axis,enter),at(wall.axis,leave)];
        const z = [at('z',enter),at('z',leave)], minZ = Math.min(...z), maxZ = Math.max(...z);
        if (inOpening(doc, wall, Math.min(...along), Math.max(...along), minZ, maxZ)) {
          if (spansWall) report({ kind: 'legal-opening', severity: 'info', ids: [route.id, wall.id], message: `${route.id} 通过${wall.title}预留穿墙口` });
        } else if (minZ > wall.z1 + PIPE_RADIUS) {
          if (!spansWall) continue;
          const clearance = Math.floor(minZ - wall.z1 - PIPE_RADIUS);
          const center = (enter + leave) / 2;
          report({ kind: 'overpass', severity: 'info', ids: [route.id, wall.id], point: ['x','y','z'].map(key => at(key,center)), message: `${route.id} 越过${wall.title}，净空约 ${clearance} 模型单位` });
        } else if (maxZ >= wall.z0 - PIPE_RADIUS) {
          report({ kind: 'wall-collision', severity: 'error', ids: [route.id, wall.id], message: `${route.id} 与${wall.title}实体碰撞；改走预留开口或抬高越墙` });
        }
      }
      for (const solid of supports) {
        const hit = intervalAgainstBox(a, b, solid);
        if (hit && hit[1] - hit[0] > 1e-6) report({ kind: 'support-collision', severity: 'error', ids: [route.id, solid.id], message: `${route.id} 与${solid.title}实体碰撞` });
      }
    }
  }
  return issues;
}
