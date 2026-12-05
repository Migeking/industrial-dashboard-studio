import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sha256 } from "./project-store.mjs";
import { waterArtwork } from "../../packages/components/studio/water-artwork.mjs";
import { generatedUnitArtwork, generatedPipeArtwork, generatedDeviceArtwork } from "../../packages/components/studio/surface-artwork.mjs";
import { screenDepthArtwork } from "../../packages/components/studio/screen-artwork.mjs";
import { orthographicArtwork } from "../../packages/components/studio/orthographic-artwork.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const files = new Map(
  Object.entries({
    "/editor": "studio/index.html",
    "/process-editor": "process/index.html",
    "/process-view": "process/index.html",
    "/process.css": "process/process.css",
    "/process-app.mjs": "process/app.mjs",
    "/process-pump-panel.mjs": "process/pump-panel.mjs",
    "/process-discussion-panel.mjs": "process/discussion-panel.mjs",
    "/packages/components/studio/process-stage.mjs": "../../packages/components/studio/process-stage.mjs",
    "/packages/runtime/studio/process/model.mjs": "../../packages/runtime/studio/process/model.mjs",
    "/packages/runtime/studio/process/templates.mjs": "../../packages/runtime/studio/process/templates.mjs",
    "/packages/runtime/studio/process/behaviors.mjs": "../../packages/runtime/studio/process/behaviors.mjs",
    "/packages/runtime/studio/process/demo.mjs": "../../packages/runtime/studio/process/demo.mjs",
    "/packages/runtime/studio/process/geometry.mjs": "../../packages/runtime/studio/process/geometry.mjs",
    "/packages/runtime/studio/process/render.mjs": "../../packages/runtime/studio/process/render.mjs",
    "/packages/runtime/studio/process/project.mjs": "../../packages/runtime/studio/process/project.mjs",
    "/packages/runtime/studio/process/commands.mjs": "../../packages/runtime/studio/process/commands.mjs",
    "/packages/runtime/studio/process/diagnostics.mjs": "../../packages/runtime/studio/process/diagnostics.mjs",
    "/projects": "project-platform/index.html",
    "/project-platform.css": "project-platform/platform.css",
    "/project-platform.mjs": "project-platform/platform.mjs",
    "/view": "studio/index.html",
    "/studio.css": "studio/studio.css",
    "/app.mjs": "studio/app.mjs",
    "/model.mjs": "studio/model.mjs",
    "/widgets.mjs": "studio/widgets.mjs",
    "/tag-manager.mjs": "studio/tag-manager.mjs",
    "/packages/components/studio/screen-artwork.mjs": "../../packages/components/studio/screen-artwork.mjs",
    "/packages/components/studio/water-equipment.mjs": "../../packages/components/studio/water-equipment.mjs",
    "/packages/components/studio/water-artwork.mjs": "../../packages/components/studio/water-artwork.mjs",
    "/packages/components/studio/orthographic-artwork.mjs": "../../packages/components/studio/orthographic-artwork.mjs",
    "/packages/components/studio/surface-artwork.mjs": "../../packages/components/studio/surface-artwork.mjs",
    "/packages/runtime/studio/screen-pipe-surface.mjs": "../../packages/runtime/studio/screen-pipe-surface.mjs",
    "/packages/runtime/studio/screen-routing.mjs": "../../packages/runtime/studio/screen-routing.mjs",
    "/packages/runtime/studio/equipment-display.mjs": "../../packages/runtime/studio/equipment-display.mjs",
    "/packages/components/studio/screen-symbols.mjs": "../../packages/components/studio/screen-symbols.mjs",
    "/packages/runtime/studio/screen-model.mjs": "../../packages/runtime/studio/screen-model.mjs",
    "/packages/runtime/studio/screen-control-panel.mjs": "../../packages/runtime/studio/screen-control-panel.mjs",
    "/packages/runtime/studio/screen-renderer.mjs": "../../packages/runtime/studio/screen-renderer.mjs",
    "/screen-assistant.mjs": "studio/screen-assistant.mjs",
    "/packages/runtime/studio/screen-commands.mjs": "../../packages/runtime/studio/screen-commands.mjs",
    "/screen-inspector.mjs": "studio/screen-inspector.mjs",
    "/screen-definitions.mjs": "studio/screen-definitions.mjs",
    "/screen-rules.mjs": "studio/screen-rules.mjs",
    "/screen-library.mjs": "studio/screen-library.mjs",
    "/screen-viewport.mjs": "studio/screen-viewport.mjs",
    "/screen-pages.mjs": "studio/screen-pages.mjs",
    "/screen-actions.mjs": "studio/screen-actions.mjs",
    "/screen-panel-designer.mjs": "studio/screen-panel-designer.mjs",
    "/screen-widget-settings.mjs": "studio/screen-widget-settings.mjs",
    "/packages/runtime/studio/screen-trend-panel.mjs": "../../packages/runtime/studio/screen-trend-panel.mjs",
    "/packages/runtime/studio/screen-pages.mjs": "../../packages/runtime/studio/screen-pages.mjs",
    "/packages/runtime/studio/screen-library.mjs": "../../packages/runtime/studio/screen-library.mjs",
    "/packages/runtime/studio/screen-dynamics.mjs": "../../packages/runtime/studio/screen-dynamics.mjs",
    "/packages/runtime/studio/screen-controls.mjs": "../../packages/runtime/studio/screen-controls.mjs",
    "/screen-control-settings.mjs": "studio/screen-control-settings.mjs",
    "/packages/runtime/studio/screen-widgets.mjs": "../../packages/runtime/studio/screen-widgets.mjs",
    "/packages/runtime/studio/screen-themes.mjs": "../../packages/runtime/studio/screen-themes.mjs",
    "/packages/components/studio/native-data.mjs": "../../packages/components/studio/native-data.mjs",
    "/packages/runtime/studio/native-model.mjs": "../../packages/runtime/studio/native-model.mjs",
    "/packages/runtime/studio/equipment-operation.mjs": "../../packages/runtime/studio/equipment-operation.mjs",
    "/packages/runtime/studio/native-renderer.mjs": "../../packages/runtime/studio/native-renderer.mjs",
    "/lib/interact.js": "studio/lib/interact.min.js",
    "/lib/x6.js": "../../vendor/x6.min.js",
    "/lib/vue.js": "../../vendor/vue.global.prod.js",
    "/lib/three.js": "../../vendor/three.min.js",
    "/lib/echarts.js": "../../vendor/echarts.min.js",
    "/lib/campus.js": "../../assets/models/campus30/campus30-scene.js",
  }),
);

export async function deploymentDigest() {
  const dependencies = [...new Set([
    ...[...files.values()].filter(file => !file.startsWith("project-platform/")),
    "server.mjs", "deployment.mjs", "project-store.mjs", "protocol.mjs", "bridge.py", "bridge-requirements.txt",
    "case-library.mjs", "model-assistant.mjs", "model-schema.mjs",
    "process/agent-runtime.mjs", "process/agent-tools.mjs", "process/mcp-server.mjs", "process/render-preview.py", "process/requirements.txt",
    "process/discussion.mjs", "process/discussion-contract.mjs", "process/check-behavior.py",
    "process/offline.html", "process/offline.mjs", "process/offline-export.mjs",
  ])].sort();
  const checksums = await Promise.all(dependencies.map(async file => {
    // The runtime files are text. Git archives use LF even from a CRLF checkout.
    const source = await fs.readFile(path.resolve(here, file), "utf8");
    return [file, sha256(source.replace(/\r\n/g, "\n"))];
  }));
  return sha256(JSON.stringify(checksums));
}

export async function publicationManifest(projectId, doc) {
  const pages = [doc, ...(doc.pages || [])];
  const assets = new Map();
  for (const node of pages.flatMap(page => page.nodes || [])) {
    const symbol = node.symbol || node.type;
    const appearance = node.params?.appearance;
    const image = appearance === "picture" || symbol === "image"
      ? node.image
      : appearance === "orthographic" ? orthographicArtwork[symbol]
      : (appearance === "rendered" ? generatedUnitArtwork[symbol] : null) ||
        waterArtwork[symbol] || (appearance === "depth" ? generatedDeviceArtwork[symbol] || screenDepthArtwork[symbol] : null);
    if (typeof image !== "string" || !image) continue;
    const asset = { symbol, version: node.equipmentVersion ?? null, sha256: sha256(image) };
    assets.set(JSON.stringify(asset), asset);
  }
  for (const { style } of pages.flatMap(page => page.pipes || [])) {
    const material = style.appearance;
    if (!Object.hasOwn(generatedPipeArtwork, material)) continue;
    const asset = { material, sha256: sha256(generatedPipeArtwork[material]) };
    assets.set(JSON.stringify(asset), asset);
  }
  return {
    format: 1,
    projectId,
    pages: pages.length,
    points: doc.mappings.length,
    sourceKind: doc.source.kind,
    documentSha256: sha256(JSON.stringify(doc)),
    mappingsSha256: sha256(JSON.stringify(doc.mappings)),
    deploymentSha256: await deploymentDigest(),
    assets: [...assets.values()],
  };
}
