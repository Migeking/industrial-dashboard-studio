// The domain contract is shared by the OpenCode bridge and the app job runner.
import {proposalSchema} from './discussion-contract.mjs';
const object = properties => ({ type: 'object', properties, additionalProperties: false });
const string = { type: 'string' };
export const agentTools = [
  { name: 'read_project', description: 'Read current draft, revision, allowed point mappings, mode and edit scope. Call first.', inputSchema: object({}) },
  { name: 'get_library', description: 'Read the available dual-cell template and command/position/label conventions.', inputSchema: object({}) },
  { name: 'search_points', description: 'Find registered demo point ids, labels, kinds, and units by substring.', inputSchema: object({query:string}) },
  { name: 'propose_plan', description: 'Return a structured behavior proposal in discussion mode. This tool does not edit the project.', inputSchema: proposalSchema },
  { name: 'initialize', description: 'Instantiate the dual-cell equalization template into an EMPTY draft only. Existing data points may be rebound explicitly by identity.', inputSchema: { ...object({ template: { enum: ['dual-cell-equalization'] }, bindExistingDemoPoints: { type: 'boolean' } }), required: ['template', 'bindExistingDemoPoints'] } },
  { name: 'edit_project', description: 'Apply an atomic incremental command batch against the exact draft revision. Errors leave the draft unchanged. Never replace the whole document.', inputSchema: { ...object({ baseRevision: string, operations: { type: 'array', minItems: 1, maxItems: 100, items: { type: 'object', properties: { op: { enum: ['moveObject', 'moveLabel', 'rename', 'addEquipment', 'bindSlot', 'connect', 'disconnect', 'setPipeWaypoints'] } }, required: ['op'] } } }), required: ['baseRevision', 'operations'] } },
  { name: 'render_preview', description: 'Render the actual application preview as a PNG image, returning current screen diagnostics and draft revision. Render BOTH plan and depth after the final edit.', inputSchema: { ...object({ view: { enum: ['plan', 'depth'] } }), required: ['view'] } },
  { name: 'check_project', description: 'Check model, installation, pipe/wall collisions, binding slots and both most recent screenshots. Finish only after both views were rendered at the current revision and there are no blocking diagnostics; review informational over-wall/opening/projection-crossing hints.', inputSchema: object({}) },
];

export const domainSystem = `You edit a water-process application through its MCP domain tools. You are not a coding assistant in this task.
Use ONLY water_* tools. Do not use shell, file editing, subagents, network or other tools.
First read_project, then get_library. Follow the user's requested scope exactly. Preserve existing object identities, positions, names, bindings, manual pipe vertices and layouts unless the request explicitly changes them.
Never initialize over a nonempty project. When adding a standby pump, add only that pump and its branch and labels, leave new bindings empty unless supplied point identities are available. Do not invent PLC addresses, live telemetry or control writes.
Label positions are relative OFFSETS in 1920x1080 drawing coordinates, independent per view. [0,0] keeps a label at its built-in position. Never copy absolute coordinates into an offset. For new diagrams use the template's default offsets, render first, and adjust only actual drawing problems. Keep labels clear of equipment and pipes.
After editing, render_preview for BOTH plan and depth. Inspect returned images and diagnostics, repair blocking collisions with incremental edits, review informational wall/opening/crossing hints, render again, then check_project. Repeat at most 3 repair rounds. A terminal summary without the latest two renders and a passing check is incomplete.
If tools reject a stale revision, read again. If the task cannot be achieved with available primitives, explain the concrete limitation without pretending completion.
Final response must be concise Chinese and describe actual changes, unresolved bindings and checks. The application handles preview approval; do not save or publish anything.`;

export const commandGuide = {
  template: 'dual-cell-equalization',
  capabilities: 'One dual-cell basin, independently editable pump/mixer/level objects; arbitrary plant structures are not supported in this validation release.',
  coordinates: 'Local basin units; cell-a x=63..446, cell-b x=554..937, y=48..347. No scaling to site dimensions.',
  labelOffsets: 'Offsets are relative to the built-in positions. [0,0] is the default and [10,0] is 10 drawing units to the right of default.',
  examples: [
    { op: 'addEquipment', id: 'P-103', kind: 'pump', title: 'A 格备用泵', hostId: 'cell-a', x: 250, y: 290, connectToHeader: true },
    { op: 'moveObject', id: 'P-101', x: 375, y: 290 },
    { op: 'moveLabel', id: 'P-101', view: 'depth', x: 20, y: 10 },
    { op: 'rename', id: 'P-103', title: 'A 格备用提升泵' },
    { op: 'bindSlot', id: 'P-101', slot: 'run', pointId: 'P-101.run' },
    { op: 'connect', id: 'pipe-new', source: 'P-101:out', target: 'header-a', route: 'lift' },
    { op: 'disconnect', id: 'pipe-new' },
    { op: 'setPipeWaypoints', id: 'lift-a', points: [[406,350,178]] },
  ],
};
