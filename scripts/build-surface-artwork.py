"""Package transparent ImageGen unit images and cross-section pipe textures.

Import a reviewed generation manifest with --import-manifest. Omit it to
rebuild the embedded module from the checked-in WebP files and provenance.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageOps


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "packages/components/studio/assets/surfaces"
MODULE = ROOT / "packages/components/studio/surface-artwork.mjs"
PROVENANCE = ASSETS / "provenance.json"


def unit_frame(image, ports):
    # The editor uses a 600×300 artwork viewport and a 600×440 node.
    artwork = ImageOps.contain(image, (1188, 588), Image.Resampling.LANCZOS)
    frame = Image.new("RGBA", (1200, 600))
    left = (frame.width - artwork.width) // 2
    top = (frame.height - artwork.height) // 2
    frame.paste(artwork, (left, top))
    anchors = {
        name: [round((left + x * artwork.width / 100) / 12, 3),
               round((top + y * artwork.height / 100) / 8.8, 3)]
        for name, (x, y) in ports.items()
    }
    return frame, anchors


def pipe_tile(image):
    alpha = image.getchannel("A")
    left, _, right, _ = alpha.point(lambda value: 255 if value > 32 else 0).getbbox()
    width = right - left
    center_left = left + width * 2 // 5
    center_right = left + width * 3 // 5
    center = alpha.crop((center_left, 0, center_right, image.height))
    box = center.point(lambda value: 255 if value > 32 else 0).getbbox()
    tile = image.crop((left + width // 7, box[1], right - width // 7, box[3]))
    return tile.resize((288, 48), Image.Resampling.LANCZOS)


def device_frame(image, geometry):
    width, height = geometry["size"]
    x, y, area_width, area_height = geometry["bounds"]
    frame = Image.new("RGBA", (width * 3, height * 3))
    artwork = ImageOps.contain(image, (area_width * 3, area_height * 3), Image.Resampling.LANCZOS)
    left = x * 3 + (area_width * 3 - artwork.width) // 2
    top = y * 3 + (area_height * 3 - artwork.height) // 2
    frame.paste(artwork, (left, top))

    def anchor(x_percent, y_percent):
        return [round((left + x_percent * artwork.width / 100) / 3, 2),
                round((top + y_percent * artwork.height / 100) / 3, 2)]

    metadata = {"ports": {name: anchor(*point) for name, point in geometry["ports"].items()}}
    if "levelWindow" in geometry:
        wx, wy, ww, wh = geometry["levelWindow"]
        left_edge, top_edge = anchor(wx, wy)
        right_edge, bottom_edge = anchor(wx + ww, wy + wh)
        metadata["levelWindow"] = [left_edge, top_edge, round(right_edge - left_edge, 2), round(bottom_edge - top_edge, 2)]
    return frame, metadata


def import_assets(manifest):
    sources = json.loads(manifest.read_text("utf-8"))
    if len({(item["kind"], item["id"]) for item in sources}) != len(sources):
        raise ValueError("Duplicate generated asset")
    ASSETS.mkdir(parents=True, exist_ok=True)
    records = {item["id"]: item for item in json.loads(PROVENANCE.read_text("utf-8"))["assets"]} if PROVENANCE.exists() else {}
    for item in sources:
        with Image.open(item["source"]) as source:
            image = source.convert("RGBA")
        if image.getchannel("A").histogram()[0] < image.width * image.height * 0.05:
            raise ValueError(f'{item["id"]}: the input must have an actual transparent background')
        record = {key: item[key] for key in ("id", "kind", "prompt")}
        if item["kind"] == "unit":
            image, record["ports"] = unit_frame(image, item["ports"])
        elif item["kind"] == "device":
            image, record["frame"] = device_frame(image, item["geometry"])
        elif item["kind"] == "pipe":
            image = pipe_tile(image)
        else:
            raise ValueError(f'Unknown generated asset kind {item["kind"]}')
        target = ASSETS / f'{item["id"]}.webp'
        image.save(target, "WEBP", quality=89, method=5, exact=True)
        record.update(file=target.name, size=list(image.size),
                      sha256=hashlib.sha256(target.read_bytes()).hexdigest())
        records[item["id"]] = record
    PROVENANCE.write_text(json.dumps({"tool": "built-in image_gen", "assets": list(records.values())},
                                     ensure_ascii=False, indent=2) + "\n", "utf-8")


def build_module():
    units, ports, pipes, devices, frames = {}, {}, {}, {}, {}
    for item in json.loads(PROVENANCE.read_text("utf-8"))["assets"]:
        payload = (ASSETS / item["file"]).read_bytes()
        if hashlib.sha256(payload).hexdigest() != item["sha256"]:
            raise ValueError(f'{item["file"]}: artwork checksum mismatch')
        uri = "data:image/webp;base64," + base64.b64encode(payload).decode("ascii")
        if item["kind"] == "unit":
            units[item["id"]] = uri
            ports[item["id"]] = item["ports"]
        elif item["kind"] == "device":
            devices[item["id"]] = uri
            frames[item["id"]] = item["frame"]
        else:
            pipes[item["id"]] = uri
    exports = {"generatedUnitArtwork": units, "generatedUnitPorts": ports, "generatedPipeArtwork": pipes,
               "generatedDeviceArtwork": devices, "generatedDeviceFrames": frames}
    MODULE.write_text("// Generated by scripts/build-surface-artwork.py for offline delivery.\n" +
                      "".join(f"export const {name} = {json.dumps(data, separators=(',', ':'))};\n"
                              for name, data in exports.items()), "utf-8")
    print(f"Packaged {len(units)} process units, {len(pipes)} pipe materials and {len(devices)} devices")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--import-manifest", type=Path)
    arguments = parser.parse_args()
    if arguments.import_manifest:
        import_assets(arguments.import_manifest)
    build_module()
