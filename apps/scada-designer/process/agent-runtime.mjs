import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateProcessProject } from '../../../packages/runtime/studio/process/project.mjs';
import { initialDocument, bindingProblems } from '../../../packages/runtime/studio/process/model.mjs';
import { processIssues } from '../../../packages/runtime/studio/process/diagnostics.mjs';
import { executeProcessCommands, processRevision } from '../../../packages/runtime/studio/process/commands.mjs';
import { commandGuide, domainSystem } from './agent-tools.mjs';
import { discussionLibrary, discussionSystem, validateDiscussionProposal } from './discussion-contract.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const asText = value => ({ content: [{ type: 'text', text: JSON.stringify(value) }] });
const allowedOps = new Set(commandGuide.examples.map(op => op.op));
const terminal = new Set(['completed', 'failed', 'canceled']);
function runtimeError(value) {
  if (value?.type === 'provider.quota' || value?.status === 402 || /credit insufficient balance|insufficient balance/i.test(value?.message || '')) return '所选 OpenCode 模型通道额度不足，请切换已配置的可用模型';
  return String(value?.message || value?.type || 'OpenCode 模型请求失败').replace(/https?:\/\/\S+/g, '[服务地址]').slice(0, 600);
}

export async function findOpenCode() {
  const candidates = process.env.OPENCODE_BIN ? [process.env.OPENCODE_BIN] : [];
  for (const folder of (process.env.PATH || '').split(path.delimiter)) {
    candidates.push(path.join(folder, process.platform === 'win32' ? 'opencode.exe' : 'opencode'));
    if (process.platform === 'win32') candidates.push(path.join(folder, 'node_modules/@opencode/cli/bin/opencode.exe'));
  }
  for (const candidate of candidates) { try { if ((await fs.stat(candidate)).isFile()) return candidate; } catch {} }
  throw Error('未找到 OpenCode，请安装后重试或设置 OPENCODE_BIN');
}

function child(executable, args, options = {}) {
  const processHandle = spawn(executable, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], ...options });
  const completion = new Promise((resolve, reject) => { processHandle.once('error', reject); processHandle.once('close', (code, signal) => resolve({ code, signal })); });
  // Attach immediately so a spawn error cannot become an unhandled rejection.
  completion.catch(() => {});
  return { process: processHandle, completion };
}
async function kill(handle) {
  if (!handle || handle.exitCode !== null || !handle.pid) return;
  if (process.platform === 'win32') {
    const stop = child('taskkill.exe', ['/PID', String(handle.pid), '/T', '/F']);
    await stop.completion.catch(() => {});
  } else handle.kill('SIGTERM');
}

export function createProcessAgent(dataDir, options = {}) {
  const jobs = new Map();
  let starting = false;
  const timeoutMs = options.timeoutMs || 10 * 60 * 1000;
  const jobRoot = path.join(dataDir, 'process-agent-jobs');
  const get = id => { const job = jobs.get(id); if (!job) throw Error('Agent 任务不存在或服务已重启'); return job; };
  const event = (job, name, detail = '') => { job.events.push({ at: new Date().toISOString(), name, detail }); if (job.events.length > 120) job.events.shift(); };
  const persist = job => fs.writeFile(path.join(job.dir, 'result.json'), JSON.stringify(publicJob(job), null, 2));
  function publicJob(job) {
    return { id: job.id, status: job.status, baseRevision: job.baseRevision, revision: processRevision(job.draft), mode: job.mode, model: job.model, events: job.events, summary: job.summary || '', error: job.error || '', changes: job.changes,
      checks: job.checked || null, proposal:job.status==='completed'?job.proposal:undefined,
      project: job.status === 'completed' && job.mode!=='discussion' ? job.draft : undefined };
  }
  async function render(job, view) {
    const revision = processRevision(job.draft), output = path.join(job.dir, view + '.png');
    const helper = child(process.env.PYTHON_BIN || 'python', ['-X', 'utf8', path.join(here, 'render-preview.py'), `${job.baseUrl}/process-view?job=${job.id}&view=${view}`, output]);
    job.renderChild = helper.process;
    let error = ''; helper.process.stderr.on('data', chunk => { error = (error + chunk).slice(-1600); });
    const timeout = setTimeout(() => kill(helper.process), 60000);
    try {
      const result = await helper.completion;
      if (job.status !== 'running') throw Error('任务已取消或结束');
      if (result.code !== 0) throw Error('应用渲染失败：' + error.slice(-800));
      if (processRevision(job.draft) !== revision) throw Error('渲染期间草稿已改变，请重新渲染');
      const report = JSON.parse(await fs.readFile(output + '.json', 'utf8'));
      job.renders[view] = { revision, ...report };
      return { content: [{ type: 'text', text: JSON.stringify({ revision, view, ...report }) }, { type: 'image', mimeType: 'image/png', data: (await fs.readFile(output)).toString('base64') }] };
    } finally { clearTimeout(timeout); job.renderChild = null; }
  }
  async function perform(job, name, args) {
    if (job.status !== 'running') throw Error('Agent 任务已结束，不能再修改或调用工具');
    if (++job.calls > 50) throw Error('工具调用次数超过本次任务上限');
    event(job, name, name === 'edit_project' ? `${args.operations?.length || 0} 项增量修改` : args.view || '');
    const revision = processRevision(job.draft);
    if (name === 'read_project') return asText({ revision, mode: job.mode, allowedIds: job.allowedIds, project: job.draft,
      context:job.mode==='discussion'?job.context:undefined });
    if (name === 'get_library') return asText(job.mode==='discussion'?discussionLibrary:commandGuide);
    if (name === 'search_points') {
      const query=String(args.query||'').toLowerCase();
      return asText(job.draft.mappings.filter(p=>(p.id+' '+p.label).toLowerCase().includes(query))
        .slice(0,100).map(({id,label,kind,unit})=>({id,label,kind,unit})));
    }
    if(job.mode==='discussion'){
      if(name!=='propose_plan')throw Error('讨论阶段只允许查询和提出方案');
      if(job.proposal)throw Error('本轮已有方案');
      job.proposal=validateDiscussionProposal(job.draft,args);
      job.status='completed';
      event(job,'completed','讨论方案已记录');
      await persist(job);
      // The structured tool result is the deliverable for a discussion round.
      // Give MCP time to acknowledge it, then release the standalone runner.
      setTimeout(()=>void kill(job.child),1000).unref();
      return asText({revision,operations:job.proposal.operations.length,awaitingConfirmation:true});
    }
    if (name === 'initialize') {
      if (job.mode === 'labels' || !job.draft.process.empty || args.template !== commandGuide.template) throw Error('仅可在空白草稿中建立双格调节池');
      const model = initialDocument();
      for (const o of model.objects) for (const slot of Object.keys(o.slots)) {
        const id = o.id + '.' + slot;
        if (args.bindExistingDemoPoints && job.draft.mappings.some(p => p.id === id && p.kind === o.slots[slot])) o.bindings[slot] = id;
      }
      const next = structuredClone(job.draft); next.process = model; validateProcessProject(next); job.draft = next;
      job.changes.push({ op: 'initialize', id: 'EQ-T01', title: model.title });
    } else if (name === 'edit_project') {
      if (!Array.isArray(args.operations) || !args.operations.length) throw Error('缺少增量命令');
      for (const op of args.operations) {
        if (!allowedOps.has(op.op)) throw Error('此 Agent 不支持命令：' + op.op);
        if (job.mode === 'labels' && (op.op !== 'moveLabel' || !job.allowedIds.includes(op.id))) throw Error('本次只允许调整指定对象的标注');
      }
      const result = executeProcessCommands(job.draft, args); validateProcessProject(result.project);
      job.draft = result.project; job.changes.push(...result.changes);
    } else if (name === 'render_preview') {
      if (!['plan', 'depth'].includes(args.view)) throw Error('视图无效');
      return render(job, args.view);
    } else if (name === 'check_project') {
      validateProcessProject(job.draft);
      const drawing = processIssues(job.draft.process), missingViews = [];
      for (const view of ['plan', 'depth']) {
        const r = job.renders[view];
        if (!r || r.revision !== revision) { missingViews.push(view); continue; }
        drawing.push(...r.problems.map(message => ({ kind: 'screen', view, message })), ...r.pageErrors.map(message => ({ kind: 'script', view, message })), ...r.labelsOutsideViewport.map(id => ({ kind: 'outside', view, id, message: id + ' 标注超出视口' })));
      }
      job.checked = { revision, passed: !job.draft.process.empty && !missingViews.length && !drawing.some(issue => issue.severity !== 'info'), missingViews, drawing, unbound: bindingProblems(job.draft.process, job.draft.mappings) };
      return asText(job.checked);
    } else throw Error('未知工艺工具');
    job.checked = null;
    await fs.writeFile(path.join(job.dir, 'draft.json'), JSON.stringify(job.draft, null, 2));
    return asText({ revision: processRevision(job.draft), changes: job.changes.slice(-20), drawing: processIssues(job.draft.process) });
  }
  async function tool(id, name, args = {}) {
    const job = get(id);
    // Mutation/render/check calls are serialized; preview GETs remain independent.
    const task = job.queue.then(() => perform(job, name, args)); job.queue = task.catch(() => {});
    try { return await task; } catch (error) { event(job, 'tool_error', error.message); return { isError: true, content: [{ type: 'text', text: error.message }] }; }
  }
  async function run(job) {
    let timer;
    try {
      const executable = options.launch ? process.execPath : await findOpenCode();
      if (job.status !== 'running') return;
      const config = { $schema: 'https://opencode.ai/config.json', default_agent: 'water-process', agents: { 'water-process': { mode: 'primary', description: '水处理工艺草稿编辑', system: job.mode==='discussion'?discussionSystem:domainSystem, steps: 24, permissions: [{ action: '*', resource: '*', effect: 'deny' }, { action: 'water_*', resource: '*', effect: 'allow' }] } }, mcp: { servers: { water: { type: 'local', command: [process.execPath, path.join(here, 'mcp-server.mjs')], cwd: job.dir, environment: { STUDIO_AGENT_URL: job.baseUrl + '/api/process-agent/tool', STUDIO_AGENT_JOB: job.id }, codemode: false } } } };
      // Standard OpenCode provider overrides may be scoped to this app's data directory.
      // Keep domain agent/tools owned by the app; retain global credential resolution.
      try { const local = JSON.parse(await fs.readFile(path.join(dataDir, 'opencode.json'), 'utf8')); if (local.providers) config.providers = local.providers; }
      catch (error) { if (error.code !== 'ENOENT') throw Error('应用 OpenCode 模型配置无效：' + error.message); }
      await fs.writeFile(path.join(job.dir, 'opencode.json'), JSON.stringify(config, null, 2));
      if (job.status !== 'running') return;
      const invocation = (options.launch || child)(executable, ['run', '--standalone', '--format', 'json', '--archived', '--agent', 'water-process', '--model', job.model, job.prompt], { cwd: job.dir });
      job.child = invocation.process; let pending = '', stderr = '';
      invocation.process.stdout.on('data', chunk => {
        pending += chunk.toString(); let newline;
        while ((newline = pending.indexOf('\n')) >= 0) {
          const line = pending.slice(0, newline); pending = pending.slice(newline + 1);
          try { const data = JSON.parse(line); if (data.type === 'text' && typeof data.part?.text === 'string') job.summary = (job.summary + data.part.text).slice(-4000); if (data.type === 'error') job.runtimeError = runtimeError(data.error || data); } catch {}
        }
      });
      invocation.process.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-1200); });
      timer = setTimeout(async () => { if (job.status === 'running') { job.status = 'failed'; job.error = 'OpenCode 任务超时，草稿未应用'; await kill(job.child); await kill(job.renderChild); } }, timeoutMs);
      const result = await invocation.completion;
      await job.queue;
      if (terminal.has(job.status)) return;
      if (result.code !== 0 || job.runtimeError) throw Error(job.runtimeError || 'OpenCode 执行失败：' + stderr.slice(-800));
      if(job.mode==='discussion'){
        if(!job.proposal)throw Error('OpenCode 未返回结构化行为方案');
      }else if (!job.changes.length || !job.checked?.passed || job.checked.revision !== processRevision(job.draft)) throw Error('OpenCode 未完成当前草稿的双视图渲染与检查，预演未就绪');
      job.status = 'completed'; event(job, 'completed', job.mode==='discussion'?'讨论方案已记录':`${job.changes.length} 项修改，双视图检查通过`);
    } catch (error) { if (job.status !== 'canceled') { job.status = 'failed'; job.error = error.message; event(job, 'failed', error.message); } }
    finally { clearTimeout(timer); job.child = null; await persist(job).catch(() => {}); }
  }
  return {
    async start(input, baseUrl) {
      if (starting || [...jobs.values()].some(job => job.status === 'running')) throw Error('已有工艺 Agent 任务运行中，请完成或取消后再试');
      starting = true;
      try {
        validateProcessProject(input.project);
        if (typeof input.prompt !== 'string' || !input.prompt.trim() || input.prompt.length > 8000) throw Error('请输入 1～8000 字的任务描述');
        if (!/^[\w.-]+\/[\w./:#-]+$/.test(input.model || '')) throw Error('请选择 OpenCode provider/model');
        const mode = input.mode === 'discussion' ? 'discussion' : input.mode === 'labels' ? 'labels' : 'edit';
        const allowedIds = mode === 'labels' ? input.allowedIds : [];
        if (mode === 'labels' && (!Array.isArray(allowedIds) || !allowedIds.length || allowedIds.some(id => !input.project.process.objects.some(o => o.id === id)))) throw Error('局部整理需要指定已有对象');
        const id = randomUUID(), dir = path.join(jobRoot, id);
        await fs.mkdir(dir, { recursive: true });
        const job = {
          id, dir, baseUrl, model: input.model, prompt: input.prompt, mode, allowedIds,
          context:mode==='discussion'?input.context:undefined,
          baseRevision: processRevision(input.project), draft: structuredClone(input.project),
          status: 'running', events: [], changes: [], renders: {}, calls: 0,
          queue: Promise.resolve(), summary: '',
        };
        await fs.writeFile(path.join(dir, 'base.json'), JSON.stringify(input.project, null, 2));
        jobs.set(id, job);
        event(job, 'started', 'OpenCode 正在处理工艺草稿');
        void run(job);
        return publicJob(job);
      } finally { starting = false; }
    },
    status: id => publicJob(get(id)),
    draft: id => structuredClone(get(id).draft),
    tool,
    async cancel(id) { const job = get(id); if (!terminal.has(job.status)) { job.status = 'canceled'; event(job, 'canceled', '用户已取消，原工程保持不变'); await kill(job.child); await kill(job.renderChild); await persist(job); } return publicJob(job); },
    async close() { await Promise.all([...jobs.values()].filter(j => j.status === 'running').map(j => this.cancel(j.id))); },
  };
}
