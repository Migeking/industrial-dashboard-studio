import { screenDefaultWaterTransparency } from "../../components/studio/screen-symbols.mjs";

const decodedPipeSurfaces = new Map();

export function decodePipeSurface(url) {
  if (!decodedPipeSurfaces.has(url)) {
    const image = new Image();
    image.src = url;
    decodedPipeSurfaces.set(url, image.decode().then(() => {
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      return ctx.getImageData(0, 0, canvas.width, canvas.height);
    }));
  }
  return decodedPipeSurfaces.get(url);
}

export function paintPipeSurface(path, texture, style, color) {
  const width = Number(style.width);
  if (!Number.isFinite(width) || width < 1 || width > 30) return null;
  const radius = width / 2;
  const length = path.getTotalLength();
  if (!length) return null;
  const bounds = path.getBBox();
  const x = Math.max(-16, Math.floor(bounds.x - radius - 1));
  const y = Math.max(-16, Math.floor(bounds.y - radius - 1));
  const right = Math.min(1936, Math.ceil(bounds.x + bounds.width + radius + 1));
  const bottom = Math.min(1096, Math.ceil(bounds.y + bounds.height + radius + 1));
  if (right <= x || bottom <= y) return null;

  const canvas = document.createElement("canvas");
  canvas.width = right - x;
  canvas.height = bottom - y;
  const ctx = canvas.getContext("2d");
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  const nearest = new Float32Array(canvas.width * canvas.height).fill(Infinity);
  const material = style.appearance;
  const clear = material === "clearWater";
  const waterOpacity = 1 - (style.waterTransparency ?? screenDefaultWaterTransparency) / 100;
  const tint = material === "coatedSteel" ? 0.76 : clear ? 0.24 : 0.12;
  const rgb = [1, 3, 5].map(i => Number.parseInt(color.slice(i, i + 2), 16));
  const dash = Math.max(7, width * 1.8);
  const period = dash + Math.max(6, width * 0.9);
  const first = path.getPointAtLength(0);
  const last = path.getPointAtLength(length);
  const direction = last.x < first.x || (last.x === first.x && last.y < first.y) ? -1 : 1;

  // Each pixel samples the closest section of the X6 route. Across the route
  // it reads the cylinder profile, and along the route it mirrors the tile.
  const count = Math.min(4096, Math.ceil(length / 3));
  let start = first;
  for (let segment = 1; segment <= count; segment++) {
    const distance = (segment - 1) * length / count;
    const end = path.getPointAtLength(segment * length / count);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const span = Math.hypot(dx, dy);
    if (!span) continue;
    const minX = Math.max(x, Math.floor(Math.min(start.x, end.x) - radius - 1));
    const maxX = Math.min(right, Math.ceil(Math.max(start.x, end.x) + radius + 1));
    const minY = Math.max(y, Math.floor(Math.min(start.y, end.y) - radius - 1));
    const maxY = Math.min(bottom, Math.ceil(Math.max(start.y, end.y) + radius + 1));
    for (let py = minY; py < maxY; py++) {
      for (let px = minX; px < maxX; px++) {
        const ox = px + 0.5 - start.x;
        const oy = py + 0.5 - start.y;
        const along = (ox * dx + oy * dy) / span;
        const projected = Math.max(0, Math.min(span, along));
        const lateral = (oy * dx - ox * dy) / span * direction;
        const squared = lateral ** 2 + (along - projected) ** 2;
        const index = (py - y) * canvas.width + px - x;
        if (squared >= nearest[index] || squared >= (radius + 0.5) ** 2) continue;
        nearest[index] = squared;
        const track = distance + projected / span * (length / count);
        const offset = index * 4;
        if (style.pattern === "dashed" && (track % period > dash || (segment === 1 && along < 0) || (segment === count && along > span))) {
          pixels.data[offset + 3] = 0;
          continue;
        }
        const cross = Math.max(-1, Math.min(1, lateral / radius));
        const row = Math.round((cross + 1) / 2 * (texture.height - 1));
        const repeat = Math.floor(track * texture.height / width) % (texture.width * 2);
        const column = Math.min(repeat, 2 * texture.width - 1 - repeat);
        const source = (row * texture.width + column) * 4;
        const light = (texture.data[source] * 0.21 + texture.data[source + 1] * 0.72 + texture.data[source + 2] * 0.07) / 132;
        for (let channel = 0; channel < 3; channel++) {
          pixels.data[offset + channel] = texture.data[source + channel] * (1 - tint) + Math.min(255, rgb[channel] * light) * tint;
        }
        const glass = Math.max(0, Math.min(1, (Math.abs(cross) - 0.62) / 0.38));
        const opacity = clear ? waterOpacity * (1 - glass) + 0.86 * glass : 1;
        pixels.data[offset + 3] = texture.data[source + 3] * opacity * Math.min(1, radius + 0.5 - Math.sqrt(squared));
      }
    }
    start = end;
  }
  ctx.putImageData(pixels, 0, 0);
  return { x, y, width: canvas.width, height: canvas.height, "xlink:href": canvas.toDataURL(), visibility: "visible" };
}
