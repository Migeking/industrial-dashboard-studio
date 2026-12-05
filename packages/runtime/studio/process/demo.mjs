import { clone, levelSources } from './model.mjs';
import { panelConfiguration } from './behaviors.mjs';

function demoRows(project) {
  try {
    const points = JSON.parse(project.source.data).points;
    return Array.isArray(points) ? points : [];
  } catch {
    return [];
  }
}

const goodSignal = point => point?.quality === 'good' && typeof point.value === 'boolean';
const signalText = point => !point ? '待绑定' : !goodSignal(point) ? '未知' : point.value ? '有效' : '无效';
function equipmentState(run, fault) {
  if (goodSignal(fault) && fault.value) return '故障';
  if (!goodSignal(run) || !goodSignal(fault)) return '未知';
  return run.value ? '运行' : '停止';
}

export function demoProjection(project) {
  const doc = clone(project.process);
  const rows = new Map(demoRows(project).map(point => [point.id, point]));
  for (const object of doc.objects) {
    if (object.kind === 'level') {
      const point = rows.get(object.bindings.value);
      const valid = point?.quality === 'good' && Number.isFinite(point.value) && point.value >= 0 && point.value <= 4.5;
      object.quality = valid ? 'good' : 'bad';
      object.levelValue = valid ? point.value : 0;
    } else if (object.slots.run) {
      object.state = equipmentState(rows.get(object.bindings.run), rows.get(object.bindings.fault));
      object.displayState = object.behavior?.labels?.[object.state] || object.state;
    }
  }
  const sources = levelSources(doc);
  for (const cell of doc.cells) {
    const source = doc.objects.find(object => object.id === sources[cell.id]);
    cell.level = source?.quality === 'good' ? source.levelValue : 0;
    cell.levelQuality = source?.quality === 'good' ? 'good' : 'bad';
  }
  return doc;
}

export function pumpDemoState(project, id) {
  const pump = project.process.objects.find(object => object.id === id);
  const panel = panelConfiguration(pump);
  if (!panel?.openOnClick) return null;
  const rows = demoRows(project);
  const run = rows.find(point => point.id === pump.bindings.run);
  const fault = rows.find(point => point.id === pump.bindings.fault);
  const state = equipmentState(run, fault);
  const problems = [];
  if (project.source.demo !== true || project.source.kind !== 'json') problems.push('仅支持本地演示数据');
  if (!run || !fault || run.kind !== 'boolean' || fault.kind !== 'boolean') problems.push('须绑定运行和故障演示测点');
  else if (run.id === fault.id || project.process.objects.some(object =>
    object.id !== id && Object.values(object.bindings).some(point => point === run.id || point === fault.id)
  )) problems.push('测点被共用，须为本泵绑定独立演示测点');
  const actions = problems.length ? [] : [
    ...(state === '停止' ? ['start'] : []),
    ...(state === '运行' ? ['stop'] : []),
    ...(state === '故障' && goodSignal(run) && goodSignal(fault) ? ['reset'] : []),
    ...(goodSignal(run) && goodSignal(fault) && state !== '故障' ? ['fault'] : []),
    goodSignal(run) && goodSignal(fault) ? 'invalidate' : 'restore',
  ];
  return { pump, state, run: signalText(run), fault: signalText(fault), problems, fields:panel.fields,
    actions:actions.filter(action=>panel.actions.includes(action)), configuredActions:panel.actions };
}

export function simulatePump(project, id, action) {
  const status = pumpDemoState(project, id);
  if (!status?.actions.includes(action)) throw Error('当前反馈或绑定状态不允许此演示操作');
  const next = clone(project);
  const data = JSON.parse(next.source.data);
  const run = data.points.find(point => point.id === status.pump.bindings.run);
  const fault = data.points.find(point => point.id === status.pump.bindings.fault);
  switch (action) {
    case 'start': run.value = true; break;
    case 'stop': run.value = false; break;
    case 'fault': run.value = false; fault.value = true; break;
    case 'reset': run.value = false; fault.value = false; break;
    case 'invalidate': run.value = false; run.quality = fault.quality = 'bad'; break;
    case 'restore': run.value = false; run.quality = fault.quality = 'good'; break;
  }
  next.source.data = JSON.stringify(data);
  return next;
}
