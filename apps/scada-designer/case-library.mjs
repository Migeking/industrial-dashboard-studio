import fs from "node:fs/promises";
import path from "node:path";

const categories = {
  "water-treatment": "水处理",
  "process-control": "过程控制",
  "predictive-maintenance": "设备运维",
  "reactor-safety": "安全联锁",
  "building-automation": "楼宇与园区",
  "custom-cso": "定制工艺",
};
const imageExtensions = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg", ".avif"]);
const types = {
  ".js":"text/javascript", ".mjs":"text/javascript", ".html":"text/html", ".css":"text/css",
  ".json":"application/json", ".png":"image/png", ".webp":"image/webp", ".jpg":"image/jpeg",
  ".jpeg":"image/jpeg", ".svg":"image/svg+xml", ".avif":"image/avif",
};
const encodePath = value => value.split("/").map(encodeURIComponent).join("/");
const editableCases = [
  { id:"studio-basin-containers", title:"污水工艺 · 可组态池体", description:"三段生化池、双格调节池、双渠曝气沉砂池。分格、所属设备和仪表分别组态，可作为组合复用。" },
  { id:"studio-27-aeration", number:"27", title:"曝气风机 · 送风与设定", description:"区分离心风机与罗茨曝气风机。组态启停、风量设定、回读、许可和联锁。" },
  { id:"studio-05-return", number:"05", title:"污泥回流泵站 · 设备操作", description:"沿用回流泵站工艺画面，在设备弹窗和常驻面板中复用同一套启停配置。" },
  { id:"studio-25-dewatering", number:"25", title:"污泥浓缩脱水 · 工况与趋势", description:"沿用浓缩脱水工程，集中管理工况、加药演示值和趋势窗口。" },
];
const existsDir = file => fs.readdir(file, { withFileTypes:true }).catch(error => {
  if (error.code === "ENOENT") return [];
  throw error;
});

export async function createCaseLibrary(root) {
  const cases = [];
  const files = new Map();
  const templates = new Map();
  const exampleDir = path.join(root, "apps/scada-designer/examples/cases");
  for (const item of editableCases) {
    templates.set(item.id, path.join(exampleDir, item.id + ".json"));
    const thumbnail = "/case-thumbnails/" + item.id + ".webp";
    files.set(thumbnail, path.join(exampleDir, item.id + ".webp"));
    cases.push({ ...item, editable:true, category:"water-treatment", categoryLabel:"水处理",
      url:"/view?case=" + encodeURIComponent(item.id), thumbnail });
  }
  const screenshots = (await fs.readdir(path.join(root, "docs/screenshots"))).sort();
  for (const [category, categoryLabel] of Object.entries(categories)) {
    for (const file of await existsDir(path.join(root, "scenarios", category))) {
      const match = /^(\d{2})-(.+)\.html$/.exec(file.name);
      if (!file.isFile() || !match) continue;
      const [, number, title] = match;
      const id = category === "custom-cso" ? "cso-" + number : number;
      const scenario = "/scenarios/" + category + "/" + file.name;
      const thumbnail = category === "custom-cso" ? "" :
        screenshots.find(name => name.startsWith(number + "-") &&
          imageExtensions.has(path.extname(name)) && !/studio|showcase/.test(name) &&
          (number !== "22" || name.includes("building-automation")));
      const thumb = thumbnail ? "/docs/screenshots/" + thumbnail : "/case-thumbnails/" + id + ".jpg";
      files.set(scenario, path.join(root, scenario.slice(1)));
      if (thumbnail) files.set(thumb, path.join(root, thumb.slice(1)));
      else files.set(thumb, path.join(root, "apps/scada-designer/project-platform/thumbnails", id + ".jpg"));
      cases.push({ id, number, title, category, categoryLabel, url:encodePath(scenario), thumbnail:encodePath(thumb) });
    }
  }
  cases.sort((a, b) => Number(!!b.editable) - Number(!!a.editable) ||
    (a.editable ? 0 : a.id.localeCompare(b.id, "en")));

  async function asset(url) {
    const pathname = decodeURIComponent(url);
    const extension = path.extname(pathname).toLowerCase();
    let file = files.get(pathname);
    if (!file && types[extension] && extension !== ".html") {
      const prefix = ["/vendor/", "/assets/"].find(candidate => pathname.startsWith(candidate));
      if (prefix) {
        const publicDir = path.join(root, prefix.slice(1));
        const candidate = await fs.realpath(path.join(root, pathname.slice(1))).catch(() => null);
        if (candidate) {
          const relative = path.relative(publicDir, candidate);
          if (relative && !relative.startsWith(".." + path.sep) && relative !== ".." && !path.isAbsolute(relative))
            file = candidate;
        }
      }
      if (pathname === "/packages/runtime/dashboard-runtime.js") file = path.join(root, pathname.slice(1));
    }
    if (!file || !types[extension]) return null;
    try {
      return { data: await fs.readFile(file), type: types[extension] };
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "EISDIR") return null;
      throw error;
    }
  }

  async function caseDocument(id) {
    const file = templates.get(id);
    return file ? JSON.parse(await fs.readFile(file, "utf8")) : null;
  }

  return { cases, asset, caseDocument };
}
