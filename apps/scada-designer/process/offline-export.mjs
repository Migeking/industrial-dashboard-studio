import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { files } from '../deployment.mjs';
import { validateProcessProject } from '../../../packages/runtime/studio/process/project.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const entry = '/process-offline.mjs';
const aliases = route => 'process-offline' + route;
const safeScript = value => value.replace(/<\/script/gi, '<\\/script');
const scriptJSON = value => JSON.stringify(value).replace(/</g, '\\u003c');
const asset = route => fs.readFile(path.resolve(here, '..', files.get(route)), 'utf8');

export async function exportProcessDemo(project) {
  validateProcessProject(project);
  if (project.process.empty) throw Error('请先建立工艺图');
  const [html, css, vue, x6] = await Promise.all([
    fs.readFile(path.join(here, 'offline.html'), 'utf8'),
    asset('/process.css'), asset('/lib/vue.js'), asset('/lib/x6.js'),
  ]);
  const imports = {};
  async function embed(route) {
    const name = aliases(route);
    if (Object.hasOwn(imports, name)) return;
    imports[name] = '';
    const file = route === entry ? path.join(here, 'offline.mjs') : files.get(route);
    if (!file) throw Error('离线工艺资源未登记：' + route);
    const source = await fs.readFile(path.resolve(here, '..', file), 'utf8');
    const dependencies = new Set();
    const bundled = source.replace(/(\bfrom\s*)(['"])([./][^'"]+\.mjs)\2/g, (_, prefix, quote, specifier) => {
      const dependency = path.posix.resolve(path.posix.dirname(route), specifier);
      dependencies.add(dependency);
      return prefix + quote + aliases(dependency) + quote;
    });
    imports[name] = 'data:text/javascript;base64,' + Buffer.from(bundled).toString('base64');
    for (const dependency of dependencies) await embed(dependency);
  }
  await embed(entry);
  const snapshot = {title: project.title, process: project.process, source: {
    kind: 'json', demo: true, data: project.source.data,
  }};
  const runtime = [
    `<script type="application/json" id="process-snapshot">${scriptJSON(snapshot)}</script>`,
    `<script>${safeScript(vue)}</script>`, `<script>${safeScript(x6)}</script>`,
    `<script type="importmap">${scriptJSON({imports})}</script>`,
    `<script type="module">import "${aliases(entry)}";</script>`,
  ].join('\n');
  return html.replace('<!-- PROCESS_STYLE -->', () => `<style>${css}</style>`)
    .replace('<!-- PROCESS_RUNTIME -->', () => runtime);
}
