"""
Build public/models/athlete.glb: the rigged, muscular human used by every exercise demonstration.

Everything starts from MakeHuman data that the project released under CC0 1.0 (see
THIRD_PARTY_NOTICES.md): the base mesh, body-shape targets and default rig from its repository, and
the skin, eyebrows and trainers from its system asset pack. Files are downloaded once into
.cache/makehuman and the rest is computed here, so the model is fully reproducible:

  1. morph the base mesh into a lean, muscular young man
  2. reduce the 163-bone rig to the joints the demonstrations need, and merge skin weights
  3. blend a skin tone, fit the trainers and eyebrows, and cut training shorts from the body itself
  4. paint one signed-distance mask per muscle, so the app can light up whatever an exercise trains
  5. write a compact GLB

Run: npm run athlete      (needs Python 3.10+ with numpy and Pillow)
"""

from __future__ import annotations

import io
import json
import struct
import sys
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage, sparse
from scipy.sparse import linalg as splinalg

sys.path.insert(0, str(Path(__file__).parent))
from muscles import paint_muscles  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "makehuman"
OUT = ROOT / "public" / "models" / "athlete.glb"
SOURCE = "https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/"
PACK = "https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip"

MACRO = "targets/macrodetails/"
# target file -> weight. The three face blends average out to a neutral look.
SHAPE = {
    MACRO + "caucasian-male-young.target": 0.34,
    MACRO + "asian-male-young.target": 0.33,
    MACRO + "african-male-young.target": 0.33,
    MACRO + "universal-male-young-maxmuscle-averageweight.target": 1.0,
    MACRO + "universal-male-young-maxmuscle-minweight.target": 0.22,
    MACRO + "proportions/male-young-maxmuscle-averageweight-idealproportions.target": 0.75,
    "targets/torso/torso-vshape-incr.target": 0.45,
    "targets/torso/torso-muscle-pectoral-incr.target": 0.8,
    "targets/torso/torso-muscle-dorsi-incr.target": 0.7,
    "targets/stomach/stomach-tone-incr.target": 0.8,
    "targets/pelvis/pelvis-tone-incr.target": 0.5,
    "targets/buttocks/buttocks-volume-incr.target": 0.15,
    **{
        f"targets/armslegs/{side}-{part}-muscle-incr.target": weight
        for side in "lr"
        for part, weight in {
            "upperarm": 1.15,
            "upperarm-shoulder": 1.0,
            "lowerarm": 1.0,
            "upperleg": 0.8,
            "lowerleg": 0.8,
        }.items()
    },
}

BODY_VERTS = 13380


# ---------------------------------------------------------------------------------------------------
# Loading
# ---------------------------------------------------------------------------------------------------


def fetch(name: str) -> Path:
    """Return the local path of a MakeHuman data file, downloading it the first time."""
    path = CACHE / name
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        print("downloading", name)
        request = urllib.request.Request(SOURCE + name, headers={"User-Agent": "myfit-build"})
        with urllib.request.urlopen(request, timeout=60) as response:
            path.write_bytes(response.read())
    return path


class RemoteFile(io.RawIOBase):
    """A file on a web server, read in pieces, so a few members can be taken from a 280 MB zip."""

    def __init__(self, url: str) -> None:
        self.url, self.at = url, 0
        with self.open({}, "HEAD") as response:
            self.size = int(response.headers["Content-Length"])

    def open(self, headers: dict, method: str = "GET"):
        request = urllib.request.Request(self.url, method=method, headers={"User-Agent": "myfit-build", **headers})
        return urllib.request.urlopen(request, timeout=60)

    def readable(self) -> bool:
        return True

    def seekable(self) -> bool:
        return True

    def tell(self) -> int:
        return self.at

    def seek(self, offset: int, whence: int = 0) -> int:
        self.at = offset + (0, self.at, self.size)[whence]
        return self.at

    def readinto(self, buffer) -> int:
        count = min(len(buffer), self.size - self.at)
        if count <= 0:
            return 0
        with self.open({"Range": f"bytes={self.at}-{self.at + count - 1}"}) as response:
            if response.status != 206:
                raise RuntimeError("the asset server ignored a range request")
            data = response.read()
        buffer[: len(data)] = data
        self.at += len(data)
        return len(data)


_pack: zipfile.ZipFile | None = None


def fetch_pack(name: str) -> Path:
    """Return the local path of a member of the system asset pack, downloading it the first time."""
    global _pack
    path = CACHE / "pack" / name
    if not path.exists():
        _pack = _pack or zipfile.ZipFile(io.BufferedReader(RemoteFile(PACK), 1 << 18))
        print("downloading", name)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(_pack.read(name))
    return path


def load_obj(path: Path):
    """Vertices, texture coordinates, and faces per group as (vertex ids, uv ids) quads."""
    verts, uvs = [], []
    groups: dict[str, list] = {}
    current = groups.setdefault("default", [])
    for line in path.read_text(encoding="utf-8").splitlines():
        parts = line.split()
        if not parts:
            continue
        if parts[0] == "v":
            verts.append([float(x) for x in parts[1:4]])
        elif parts[0] == "vt":
            uvs.append([float(x) for x in parts[1:3]])
        elif parts[0] == "g":
            current = groups.setdefault(parts[1], [])
        elif parts[0] == "f":
            corners = [[int(i) - 1 for i in p.split("/")[:2]] for p in parts[1:]]
            corners = [c if len(c) == 2 else [c[0], 0] for c in corners]
            current.append(corners if len(corners) == 4 else [*corners, corners[-1]])
    faces = {k: np.array(f) for k, f in groups.items() if f}
    return np.array(verts), np.array(uvs), faces


def apply_shape(verts: np.ndarray) -> np.ndarray:
    out = verts.copy()
    for name, weight in SHAPE.items():
        rows = [
            line.split()
            for line in fetch(name).read_text().splitlines()
            if line and not line.startswith(("#", '"'))
        ]
        index = np.array([int(r[0]) for r in rows])
        delta = np.array([[float(x) for x in r[1:4]] for r in rows])
        out[index] += delta * weight
    return out


# ---------------------------------------------------------------------------------------------------
# Skeleton
# ---------------------------------------------------------------------------------------------------

SPINE = ["root", "spine05", "spine04", "spine03", "spine02", "spine01", "neck01", "neck02", "head"]
ARM = ["clavicle", "shoulder01", "upperarm01", "upperarm02", "lowerarm01", "lowerarm02", "wrist"]
FINGERS = [f"finger{f}-{j}" for f in range(1, 6) for j in range(1, 4)]
LEG = ["upperleg01", "upperleg02", "lowerleg01", "lowerleg02", "foot", "toes"]
KEEP = SPINE + [f"{b}.{s}" for s in "LR" for b in ARM + FINGERS + LEG]


def build_skeleton(verts: np.ndarray):
    """Joint positions, parents and the merged vertex weights for the reduced rig."""
    rig = json.loads(fetch("rigs/default.mhskel").read_text())
    weights = json.loads(fetch("rigs/default_weights.mhw").read_text())["weights"]
    bones = rig["bones"]
    joint = {name: verts[index].mean(axis=0) for name, index in rig["joints"].items()}

    def merged(name: str) -> str:
        """The kept bone that absorbs `name`."""
        if name.startswith("toe"):
            return "toes." + name[-1]
        while name not in KEEP:
            name = bones[name]["parent"]
        return name

    positions, parents = {}, {}
    for name in KEEP:
        side = name[-1]
        if name.startswith("toes."):
            heads = [joint[bones[f"toe{i}-1.{side}"]["head"]] for i in range(1, 6)]
            positions[name], parents[name] = np.mean(heads, axis=0), f"foot.{side}"
            continue
        positions[name] = joint[bones[name]["head"]]
        parent = bones[name]["parent"]
        parents[name] = merged(parent) if parent else None

    # Fingertips and toe tips are leaves; the solver needs them to know which way the last bone points.
    tips = {f"finger{f}-3.{s}": joint[bones[f"finger{f}-3.{s}"]["tail"]] for s in "LR" for f in range(1, 6)}
    tips |= {f"toes.{s}": joint[bones[f"toe1-2.{s}"]["tail"]] for s in "LR"}
    tips["head"] = joint[bones["head"]["tail"]]

    order = {name: i for i, name in enumerate(KEEP)}
    table = np.zeros((len(verts), len(KEEP)))
    for name, rows in weights.items():
        column = order[merged(name)]
        for vertex, weight in rows:
            table[vertex, column] += weight
    return positions, parents, tips, table


def top4(table: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    index = np.argsort(-table, axis=1)[:, :4]
    weight = np.take_along_axis(table, index, axis=1)
    total = weight.sum(axis=1, keepdims=True)
    weight = np.where(total > 0, weight / np.maximum(total, 1e-9), [1, 0, 0, 0])
    quantised = np.floor(weight * 255 + 0.5).astype(int)
    quantised[:, 0] += 255 - quantised.sum(axis=1)
    index = np.where(quantised > 0, index, 0)
    return index.astype(np.uint8), quantised.astype(np.uint8)


# ---------------------------------------------------------------------------------------------------
# Mesh helpers
# ---------------------------------------------------------------------------------------------------


def triangulate(quads: np.ndarray) -> np.ndarray:
    return np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])


def vertex_normals(verts: np.ndarray, tris: np.ndarray) -> np.ndarray:
    face = np.cross(verts[tris[:, 1]] - verts[tris[:, 0]], verts[tris[:, 2]] - verts[tris[:, 0]])
    out = np.zeros_like(verts)
    for corner in range(3):
        np.add.at(out, tris[:, corner], face)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)


def signed_volume(verts: np.ndarray, quads: np.ndarray) -> float:
    """Positive when a closed surface faces outwards."""
    a, b, c = (verts[triangulate(quads)[:, i]] for i in range(3))
    return float((a * np.cross(b, c)).sum() / 6)


def edges_of(quads: np.ndarray) -> np.ndarray:
    pairs = np.concatenate([quads[:, [0, 1]], quads[:, [1, 2]], quads[:, [2, 3]], quads[:, [3, 0]]])
    return np.unique(np.sort(pairs, axis=1), axis=0)


def neighbour_mean(values: np.ndarray, edges: np.ndarray, count: int) -> np.ndarray:
    total = np.zeros((count, *values.shape[1:]))
    degree = np.zeros(count)
    np.add.at(total, edges[:, 0], values[edges[:, 1]])
    np.add.at(total, edges[:, 1], values[edges[:, 0]])
    np.add.at(degree, edges[:, 0], 1)
    np.add.at(degree, edges[:, 1], 1)
    shape = (-1,) + (1,) * (values.ndim - 1)
    return np.where(degree.reshape(shape) > 0, total / np.maximum(degree, 1).reshape(shape), values)


def compact(quads: np.ndarray, *arrays: np.ndarray):
    """Drop unused vertices; returns re-indexed quads, the arrays cut down to match, and the old ids."""
    used, inverse = np.unique(quads, return_inverse=True)
    return inverse.reshape(quads.shape), [a[used] for a in arrays], used


def cavity(verts: np.ndarray, normals: np.ndarray, edges: np.ndarray) -> np.ndarray:
    """-1 in creases .. +1 on ridges. Shading it into the skin makes muscle separation readable."""
    total = np.zeros(len(verts))
    for radius_steps, gain in ((1, 1.0), (4, 1.0)):
        smooth = verts
        for _ in range(radius_steps):
            smooth = neighbour_mean(smooth, edges, len(verts))
        height = ((verts - smooth) * normals).sum(axis=1)
        total += gain * height / (np.percentile(np.abs(height), 92) + 1e-9)
    total = neighbour_mean(total[:, None], edges, len(verts))[:, 0] * 0.5 + total * 0.5
    return np.clip(total * 0.5, -1, 1)


# ---------------------------------------------------------------------------------------------------
# Clothes
# ---------------------------------------------------------------------------------------------------


def make_shorts(verts, normals, body_quads, table, joints):
    """Training shorts: the body surface around the hips, relaxed so it hangs like cloth."""
    hip_y = joints["upperleg01.L"][1]
    knee_y = joints["lowerleg01.L"][1]
    waist, hem = hip_y + 0.115, hip_y - 0.44 * (hip_y - knee_y)

    centre = verts[body_quads].mean(axis=1)
    arm = table[:, [KEEP.index(f"{b}.{s}") for s in "LR" for b in ARM[2:] + FINGERS]].sum(axis=1)
    is_arm = arm[body_quads].mean(axis=1) > 0.3
    chosen = body_quads[(centre[:, 1] < waist) & (centre[:, 1] > hem) & ~is_arm]

    quads, (v, n, w), used = compact(chosen, verts, normals, table)
    edges = edges_of(quads)
    relaxed = v.copy()
    for _ in range(7):
        relaxed = relaxed * 0.4 + neighbour_mean(relaxed, edges, len(v)) * 0.6
    # Smoothing shrinks the shape; push it back out so it always clears the skin underneath.
    drop = np.clip((hip_y - v[:, 1]) / (hip_y - hem), 0, 1)
    clearance = 0.007 + 0.010 * drop
    inward = ((v - relaxed) * n).sum(axis=1)
    relaxed += n * (np.maximum(inward, 0) + clearance)[:, None]
    # Straighten the waistband and hem, which follow the mesh rows rather than a level line.
    count = np.zeros(len(v))
    pairs = np.sort(np.concatenate([quads[:, [0, 1]], quads[:, [1, 2]], quads[:, [2, 3]], quads[:, [3, 0]]]), axis=1)
    unique, times = np.unique(pairs, axis=0, return_counts=True)
    np.add.at(count, unique[times == 1].ravel(), 1)
    border = count > 0
    upper = border & (v[:, 1] > hip_y)
    lower = border & (v[:, 1] < hip_y - 0.05)
    relaxed[upper, 1] = relaxed[upper, 1].mean()
    relaxed[lower, 1] = relaxed[lower, 1].mean()
    hidden = (centre[:, 1] < waist - 0.03) & (centre[:, 1] > hem + 0.035) & ~is_arm
    return relaxed, quads, w, used, hidden


def load_clothes(folder: str, body_dm: np.ndarray, table: np.ndarray):
    """
    Fit a MakeHuman garment to the body. Each of its vertices hangs off three body vertices, plus an
    offset scaled to the size of the body part. Returns positions (m), uvs, faces, weights and the
    body vertices it hides.
    """
    name = folder.split("/")[-1]
    _, uvs, faces = load_obj(fetch_pack(f"{folder}/{name}.obj"))
    scale = np.ones(3)
    anchors, shares, offsets, hidden = [], [], [], []
    section = ""
    for line in fetch_pack(f"{folder}/{name}.mhclo").read_text(encoding="utf-8").splitlines():
        parts = line.split()
        if not parts or parts[0].startswith("#"):
            continue
        if parts[0] in ("x_scale", "y_scale", "z_scale"):
            axis = "xyz".index(parts[0][0])
            a, b = int(parts[1]), int(parts[2])
            scale[axis] = abs(body_dm[a, axis] - body_dm[b, axis]) / float(parts[3])
        elif parts[0] in ("verts", "delete_verts"):
            section = parts[0]
        elif parts[0][0].isalpha():
            continue  # other headers; the vertex list may still follow
        elif section == "verts":
            if len(parts) == 1:
                parts = [parts[0]] * 3 + ["1", "0", "0", "0", "0", "0"]
            anchors.append([int(x) for x in parts[:3]])
            shares.append([float(x) for x in parts[3:6]])
            offsets.append([float(x) for x in parts[6:9]])
        elif section == "delete_verts":
            tokens = iter(parts)
            for token in tokens:
                if token == "-":
                    hidden.extend(range(hidden[-1] + 1, int(next(tokens)) + 1))
                else:
                    hidden.append(int(token))
    index, share = np.array(anchors), np.array(shares)
    fitted = (body_dm[index] * share[:, :, None]).sum(axis=1) + np.array(offsets) * scale
    weights = np.clip((table[index] * share[:, :, None]).sum(axis=1), 0, None)
    return fitted * 0.1, uvs, np.concatenate(list(faces.values())), weights, np.array(hidden, int)


def make_eye(points: np.ndarray, sectors: int = 20):
    """An eyeball with a painted iris, facing forward. Rings double up where the colour changes."""
    centre = (points.min(axis=0) + points.max(axis=0)) / 2
    radius = (points[:, 0].max() - points[:, 0].min()) / 2
    white, iris, rim, pupil = (0.80, 0.77, 0.74), (0.17, 0.085, 0.045), (0.05, 0.028, 0.02), (0.004, 0.004, 0.005)
    rings = [(0, pupil), (9, pupil), (10, iris), (19, iris), (23, rim), (25, white), (40, white), (60, white), (85, white), (115, white)]
    verts, colours = [], []
    for degrees, colour in rings:
        angle = np.radians(degrees)
        for i in range(sectors):
            around = 2 * np.pi * i / sectors
            verts.append(centre + radius * np.array([np.sin(angle) * np.cos(around), np.sin(angle) * np.sin(around), np.cos(angle)]))
            colours.append(colour)
    quads = [
        [r * sectors + i, (r + 1) * sectors + i, (r + 1) * sectors + (i + 1) % sectors, r * sectors + (i + 1) % sectors]
        for r in range(len(rings) - 1)
        for i in range(sectors)
    ]
    return np.array(verts), np.array(quads), np.array(colours)


# ---------------------------------------------------------------------------------------------------
# Textures
# ---------------------------------------------------------------------------------------------------


def webp(image: Image.Image, quality: int) -> bytes:
    out = io.BytesIO()
    image.save(out, "WEBP", quality=quality, method=6)
    return out.getvalue()


def skin_texture(pieces: np.ndarray, size: int = 1536) -> Image.Image:
    """
    Blend a light and a dark skin into a warm brown, keeping the dark skin's cropped hair. `pieces`
    are the texture polygons in use; their colours are spread outwards so no background shows
    through where two pieces meet.
    """

    def load(name: str) -> np.ndarray:
        return np.asarray(Image.open(fetch_pack(name)).convert("RGB"), np.float32) / 255

    light = load("skins/young_asian_male/young_lightskinned_male_diffuse3.png")
    dark = load("skins/young_african_male/young_darkskinned_male_diffuse.png")
    luma = dark @ np.array([0.3, 0.59, 0.11], np.float32)
    rows, columns = np.mgrid[0 : luma.shape[0], 0 : luma.shape[1]] / luma.shape[0]
    head = (columns > 0.63) & (rows > 0.17) & (rows < 0.86)
    hair = np.clip((0.27 - luma) / 0.09, 0, 1) * head
    share = (0.47 + 0.53 * hair)[:, :, None]
    blend = (light * (1 - share) + dark * share) * (1 - 0.45 * hair[:, :, None])
    texture = np.asarray(Image.fromarray((np.clip(blend, 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS))
    used = Image.new("1", (size, size))
    draw = ImageDraw.Draw(used)
    for polygon in pieces:
        draw.polygon([(u * size, (1 - v) * size) for u, v in polygon], fill=1)
    inside = ndimage.binary_erosion(np.asarray(used), iterations=4)
    nearest = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    return Image.fromarray(texture[nearest[0], nearest[1]])


def level_seams(texture: Image.Image, uv: np.ndarray, ids: np.ndarray, quads: np.ndarray) -> np.ndarray:
    """
    Colour gain per vertex that hides the seams of the skin texture. Where one point of the body
    uses two places in the texture, the gains cancel the difference; everywhere else they change as
    gently as possible. Solved in log space, as least squares over the mesh.
    """
    soft = np.asarray(texture.filter(ImageFilter.GaussianBlur(5)), np.float32) / 255
    linear = np.log(np.clip(soft, 0.02, 1) ** 2.2)
    size = soft.shape[0] - 1
    seen = linear[np.clip(np.round((1 - uv[:, 1]) * size), 0, size).astype(int), np.clip(np.round(uv[:, 0] * size), 0, size).astype(int)]

    edges = np.unique(np.sort(np.concatenate([quads[:, [i, (i + 1) % 4]] for i in range(4)]), axis=1), axis=0)
    order = np.argsort(ids, kind="stable")
    same = ids[order[1:]] == ids[order[:-1]]
    twins = np.stack([order[1:][same], order[:-1][same]], axis=1)
    count = len(ids)

    def difference(pairs: np.ndarray, weight: float) -> sparse.csr_matrix:
        rows = np.repeat(np.arange(len(pairs)), 2)
        return sparse.csr_matrix((np.tile([weight, -weight], len(pairs)), (rows, pairs.reshape(-1))), shape=(len(pairs), count))

    system = sparse.vstack([difference(edges, 1.0), difference(twins, 12.0), sparse.identity(count) * 0.03]).tocsr()
    wanted = np.zeros((system.shape[0], 3))
    wanted[len(edges) : len(edges) + len(twins)] = 12.0 * (seen[twins[:, 1]] - seen[twins[:, 0]])
    normal = (system.T @ system).tocsc()
    gain = splinalg.splu(normal).solve(np.asarray(system.T @ wanted))
    print(f"  seams    {len(twins)} pairs, mean step {np.abs(seen[twins[:, 1]] - seen[twins[:, 0]]).mean():.3f} -> {np.abs((seen + gain)[twins[:, 1]] - (seen + gain)[twins[:, 0]]).mean():.3f}")
    return gain


def shoe_texture(size: int = 512) -> bytes:
    """The trainers' texture with its brand marks painted over by the fabric next to them."""
    image = Image.open(fetch_pack("clothes/shoes06/shoes06_diffuse.png")).convert("RGBA")
    base = Image.new("RGBA", image.size, "#1c2c4c")
    base.alpha_composite(image)
    base = base.convert("RGB")
    # (left, top, width, height) of the mark, and how far away to copy clean fabric from
    for (x, y, w, h), (dx, dy) in (((470, 808, 68, 42), (2, 44)), ((472, 392, 108, 60), (0, -62))):
        patch = base.crop((x + dx, y + dy, x + dx + w, y + dy + h))
        mask = Image.new("L", (w, h), 0)
        mask.paste(255, (6, 6, w - 6, h - 6))
        base.paste(patch, (x, y), mask.filter(ImageFilter.GaussianBlur(3)))
    badge = (508, 86, 542, 120)
    base.paste(base.crop(badge).filter(ImageFilter.GaussianBlur(9)), badge)
    return webp(base.resize((size, size), Image.LANCZOS), 78)


def brow_texture() -> bytes:
    return webp(Image.open(fetch_pack("eyebrows/eyebrow001/eyebrow001.png")).convert("RGBA").resize((256, 256), Image.LANCZOS), 80)


# ---------------------------------------------------------------------------------------------------
# GLB
# ---------------------------------------------------------------------------------------------------


class Glb:
    """Just enough of glTF 2.0 for one skinned model."""

    COMPONENT = {np.dtype(np.float32): 5126, np.dtype(np.uint16): 5123, np.dtype(np.uint8): 5121, np.dtype(np.int8): 5120, np.dtype(np.int16): 5122}

    def __init__(self) -> None:
        self.blob = bytearray()
        self.doc: dict = {
            "asset": {
                "version": "2.0",
                "generator": "MYFIT scripts/build-athlete.py",
                "copyright": "CC0 1.0. Derived from MakeHuman CC0 assets.",
            },
            "scene": 0,
            "scenes": [{"nodes": []}],
            "nodes": [],
            "meshes": [],
            "skins": [],
            "materials": [],
            "accessors": [],
            "bufferViews": [],
            "images": [],
            "textures": [],
            "samplers": [{"magFilter": 9729, "minFilter": 9987}],
            "extensionsUsed": ["KHR_mesh_quantization", "EXT_texture_webp"],
            "extensionsRequired": ["KHR_mesh_quantization", "EXT_texture_webp"],
        }

    def texture(self, data: bytes) -> int:
        while len(self.blob) % 4:
            self.blob.append(0)
        self.doc["bufferViews"].append({"buffer": 0, "byteOffset": len(self.blob), "byteLength": len(data)})
        self.blob += data
        self.doc["images"].append({"bufferView": len(self.doc["bufferViews"]) - 1, "mimeType": "image/webp"})
        self.doc["textures"].append({"sampler": 0, "extensions": {"EXT_texture_webp": {"source": len(self.doc["images"]) - 1}}})
        return len(self.doc["textures"]) - 1

    def accessor(self, data: np.ndarray, *, normalized=False, target: int | None = 34962, bounds=False) -> int:
        data = np.ascontiguousarray(data)
        width = 1 if data.ndim == 1 else data.shape[1]
        kind = {1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4", 16: "MAT4"}[width]
        stride = data.itemsize * width
        raw = data
        view: dict = {"buffer": 0}
        if target == 34962 and stride % 4:
            pad = 4 - stride % 4
            rows = data.view(np.uint8).reshape(len(data), stride)
            raw = np.concatenate([rows, np.zeros((len(data), pad), np.uint8)], axis=1)
            view["byteStride"] = stride + pad
        while len(self.blob) % 4:
            self.blob.append(0)
        view |= {"byteOffset": len(self.blob), "byteLength": raw.nbytes}
        if target:
            view["target"] = target
        self.blob += raw.tobytes()
        self.doc["bufferViews"].append(view)
        entry: dict = {
            "bufferView": len(self.doc["bufferViews"]) - 1,
            "componentType": self.COMPONENT[data.dtype],
            "count": len(data),
            "type": kind,
        }
        if normalized:
            entry["normalized"] = True
        if bounds:
            entry["min"] = [float(x) for x in np.atleast_1d(data.min(axis=0))]
            entry["max"] = [float(x) for x in np.atleast_1d(data.max(axis=0))]
        self.doc["accessors"].append(entry)
        return len(self.doc["accessors"]) - 1

    def save(self, path: Path) -> None:
        while len(self.blob) % 4:
            self.blob.append(0)
        self.doc["buffers"] = [{"byteLength": len(self.blob)}]
        text = json.dumps(self.doc, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path, "wb") as file:
            file.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(text) + 8 + len(self.blob)))
            file.write(struct.pack("<II", len(text), 0x4E4F534A) + text)
            file.write(struct.pack("<II", len(self.blob), 0x004E4942) + self.blob)


def add_mesh(glb: Glb, name: str, verts, tris, table, extra=None, *, uv=None, texture: bytes | None = None, smooth=None) -> None:
    """`smooth` groups vertices that were only split for their texture, so no seam shows in the light."""
    if smooth is None:
        normals = vertex_normals(verts, tris)
    else:
        merged = np.zeros((smooth.max() + 1, 3))
        merged[smooth] = verts
        normals = vertex_normals(merged, smooth[tris])[smooth]
    joints, weights = top4(table)
    attributes = {
        "POSITION": glb.accessor(verts.astype(np.float32), bounds=True),
        "NORMAL": glb.accessor(np.round(normals * 127).astype(np.int8), normalized=True),
        "JOINTS_0": glb.accessor(joints),
        "WEIGHTS_0": glb.accessor(weights, normalized=True),
    }
    material: dict = {"name": name}
    if uv is not None:
        flipped = np.stack([uv[:, 0], 1 - uv[:, 1]], axis=1)
        attributes["TEXCOORD_0"] = glb.accessor(np.round(np.clip(flipped, 0, 1) * 65535).astype(np.uint16), normalized=True)
    if texture is not None:
        material["pbrMetallicRoughness"] = {"baseColorTexture": {"index": glb.texture(texture)}, "metallicFactor": 0}
    for key, data in (extra or {}).items():
        attributes[key] = glb.accessor(data, normalized=data.dtype != np.float32)
    glb.doc["materials"].append(material)
    glb.doc["meshes"].append(
        {
            "name": name,
            "primitives": [
                {
                    "attributes": attributes,
                    "indices": glb.accessor(tris.astype(np.uint16).ravel(), target=34963),
                    "material": len(glb.doc["materials"]) - 1,
                }
            ],
        }
    )
    glb.doc["nodes"].append({"name": name, "mesh": len(glb.doc["meshes"]) - 1, "skin": 0})
    glb.doc["scenes"][0]["nodes"].append(len(glb.doc["nodes"]) - 1)
    print(f"  {name:8} {len(verts):6} vertices {len(tris):6} triangles")


def textured(faces: np.ndarray):
    """Split vertices along texture seams. Returns quads, and the vertex and uv id of each new vertex."""
    pairs, inverse = np.unique(faces.reshape(-1, 2), axis=0, return_inverse=True)
    return inverse.reshape(-1, 4), pairs[:, 0], pairs[:, 1]


def add_skeleton(glb: Glb, positions, parents, tips) -> None:
    ids = {}
    for name in KEEP:
        parent = parents[name]
        offset = positions[name] - (positions[parent] if parent else 0)
        node: dict = {"name": name, "translation": [round(float(x), 6) for x in offset]}
        if name in tips:
            node["extras"] = {"tip": [round(float(x), 6) for x in tips[name] - positions[name]]}
        glb.doc["nodes"].append(node)
        ids[name] = len(glb.doc["nodes"]) - 1
    for name in KEEP:
        if parents[name]:
            glb.doc["nodes"][ids[parents[name]]].setdefault("children", []).append(ids[name])
    glb.doc["scenes"][0]["nodes"].append(ids["root"])
    inverse = np.tile(np.eye(4, dtype=np.float32), (len(KEEP), 1, 1))
    for i, name in enumerate(KEEP):
        inverse[i, 3, :3] = -positions[name]  # column-major: translation sits in the last row here
    glb.doc["skins"].append(
        {
            "joints": [ids[name] for name in KEEP],
            "skeleton": ids["root"],
            "inverseBindMatrices": glb.accessor(inverse.reshape(-1, 16), target=None),
        }
    )


# ---------------------------------------------------------------------------------------------------


def measure(verts, normals, joints, tips, table) -> None:
    """Print the proportions the demonstrations are written against."""
    def gap(a, b):
        return np.linalg.norm(joints[a] - joints[b])

    for name in ["root", "spine05", "spine01", "neck01", "head", "clavicle.L", "upperarm01.L", "lowerarm01.L", "wrist.L", "upperleg01.L", "lowerleg01.L", "foot.L", "toes.L"]:
        print(f"  {name:14}", joints[name].round(3))
    print("  upper arm", gap("upperarm01.L", "lowerarm01.L").round(3), "forearm", gap("lowerarm01.L", "wrist.L").round(3))
    print("  thigh", gap("upperleg01.L", "lowerleg01.L").round(3), "shin", gap("lowerleg01.L", "foot.L").round(3))
    trunk = table[:, [KEEP.index(n) for n in SPINE[:6]]].sum(axis=1) > 0.6
    for label, y in [("glutes", joints["upperleg01.L"][1] - 0.02), ("waist", joints["spine04"][1]), ("shoulder blades", joints["upperarm01.L"][1] - 0.08), ("shoulders", joints["upperarm01.L"][1])]:
        band = np.abs(verts[:, 1] - y) < 0.02
        core = band & (np.abs(verts[:, 0]) < 0.16) if label != "waist" else band & trunk
        print(f"  {label:16} y={y:.3f} back z={verts[core, 2].min():.3f} front z={verts[core, 2].max():.3f} half width={np.abs(verts[band & trunk, 0]).max() if (band & trunk).any() else 0:.3f}")
    head = table[:, KEEP.index("head")] > 0.8
    print("  head back z", verts[head, 2].min().round(3), "top", verts[head, 1].max().round(3))


def main() -> None:
    base, uvs, groups = load_obj(fetch("3dobjs/base.obj"))
    shaped = apply_shape(base)  # decimetres
    verts = shaped * 0.1
    floor = verts[:BODY_VERTS, 1].min()
    centre = (verts[:BODY_VERTS, 0].min() + verts[:BODY_VERTS, 0].max()) / 2
    shift = np.array([-centre, -floor, 0])
    verts = verts + shift
    print(f"height {verts[:BODY_VERTS, 1].max():.3f} m")

    positions, parents, tips, table = build_skeleton(verts)
    body = groups["body"]
    quads = body[:, :, 0]
    tris = triangulate(quads)
    normals = vertex_normals(verts, tris)
    crease = cavity(verts[:BODY_VERTS], normals[:BODY_VERTS], edges_of(quads))
    masks, names = paint_muscles(verts[:BODY_VERTS], normals[:BODY_VERTS], positions, table[:BODY_VERTS], KEEP)

    glb = Glb()
    add_skeleton(glb, positions, parents, tips)

    def mask_attributes(ids: np.ndarray, hide: tuple[str, ...] = ()) -> dict[str, np.ndarray]:
        """Muscle masks travel as groups of four signed bytes: _M0, _M1, ..."""
        packed = np.round(np.clip(masks[ids], -1, 1) * 127).astype(np.int8)
        packed[:, [names.index(name) for name in hide]] = -127
        pad = -packed.shape[1] % 4
        packed = np.concatenate([packed, np.full((len(ids), pad), -127, np.int8)], axis=1)
        return {f"_M{i}": packed[:, i * 4 : i * 4 + 4] for i in range(packed.shape[1] // 4)}

    shorts_v, shorts_q, shorts_w, shorts_ids, under_shorts = make_shorts(verts, normals, quads, table, positions)
    shoes_v, shoes_uv, shoes_f, shoes_w, under_shoes = load_clothes("clothes/shoes06", shaped, table)
    shoes_v = shoes_v + shift

    covered = np.isin(quads, under_shoes).all(axis=1) | under_shorts
    skin_q, ids, uv_ids = textured(body[~covered])
    skin = skin_texture(uvs[body[:, :, 1]])
    # Cavity shading and the seam correction (log2 of the gain) share one vertex attribute.
    gain = level_seams(skin, uvs[uv_ids], ids, skin_q) / np.log(2)
    shade = np.round(np.clip(np.concatenate([crease[ids][:, None], gain], axis=1), -1, 1) * 127).astype(np.int8)
    add_mesh(glb, "skin", verts[ids], triangulate(skin_q), table[ids], {"_CAVITY": shade, **mask_attributes(ids)}, uv=uvs[uv_ids], texture=webp(skin, 74), smooth=ids)

    # A stripe down each side seam, stored as distance from its edge like the muscles.
    n = vertex_normals(shorts_v, triangulate(shorts_q))
    seam = np.where(n[:, 0] * np.sign(shorts_v[:, 0]) > 0.35, 0.013 - np.abs(shorts_v[:, 2] - 0.012), -1)
    stripe = np.round(np.clip(seam / 0.022, -1, 1) * 127).astype(np.int8)[:, None]
    add_mesh(glb, "shorts", shorts_v, triangulate(shorts_q), shorts_w, {"_STRIPE": stripe, **mask_attributes(shorts_ids, hide=("abs", "obliques", "lowerBack"))})

    q, ids, uv_ids = textured(shoes_f)
    add_mesh(glb, "shoes", shoes_v[ids], triangulate(q), shoes_w[ids], uv=shoes_uv[uv_ids], texture=shoe_texture(), smooth=ids)
    print(f"  soles are {-shoes_v[:, 1].min():.4f} m thick")

    brow_v, brow_uv, brow_f, brow_w, _ = load_clothes("eyebrows/eyebrow001", shaped, table)
    q, ids, uv_ids = textured(brow_f)
    add_mesh(glb, "brows", (brow_v + shift)[ids], triangulate(q), brow_w[ids], uv=brow_uv[uv_ids], texture=brow_texture(), smooth=ids)

    eyes = [make_eye(verts[np.unique(groups[f"helper-{s}-eye"][:, :, 0])]) for s in "lr"]
    eye_v = np.concatenate([e[0] for e in eyes])
    eye_q = np.concatenate([eyes[0][1], eyes[1][1] + len(eyes[0][0])])
    eye_w = np.zeros((len(eye_v), len(KEEP)))
    eye_w[:, KEEP.index("head")] = 1
    colour = np.round(np.concatenate([e[2] for e in eyes]) * 255).astype(np.uint8)
    add_mesh(glb, "eyes", eye_v, triangulate(eye_q), eye_w, {"COLOR_0": colour})

    if "--measure" in sys.argv:
        measure(verts[:BODY_VERTS], normals[:BODY_VERTS], positions, tips, table[:BODY_VERTS])

    glb.doc["meshes"][0]["extras"] = {"muscles": names}
    glb.save(OUT)
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB), {len(KEEP)} joints, {len(names)} muscles")


if __name__ == "__main__":
    main()
