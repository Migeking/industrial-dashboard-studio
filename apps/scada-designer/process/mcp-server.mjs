import readline from 'node:readline';
import { agentTools } from './agent-tools.mjs';

// MCP stdio: stdout is reserved for JSON-RPC messages.
const input = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
async function handle(message) {
  const { id, method, params } = message;
  if (id === undefined) return;
  let result;
  if (method === 'initialize') result = { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'water-process', version: '1.0.0' } };
  else if (method === 'ping') result = {};
  else if (method === 'tools/list') result = { tools: agentTools };
  else if (method === 'tools/call') {
    if (!agentTools.some(tool => tool.name === params?.name)) throw Error('未知工艺工具');
    const response = await fetch(process.env.STUDIO_AGENT_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: process.env.STUDIO_AGENT_JOB, name: params.name, args: params.arguments || {} }), signal: AbortSignal.timeout(90000) });
    const data = await response.json();
    result = response.ok ? data : { isError: true, content: [{ type: 'text', text: data.error || '工具执行失败' }] };
  } else return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } };
  return { jsonrpc: '2.0', id, result };
}
input.on('line', async line => {
  let message;
  try { message = JSON.parse(line); const response = await handle(message); if (response) process.stdout.write(JSON.stringify(response) + '\n'); }
  catch (error) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: message?.id ?? null, error: { code: -32603, message: error.message } }) + '\n'); }
});
