"""
Paint one signed-distance mask per muscle onto the rest-pose body.

A mask is positive inside the muscle and negative outside, scaled so that +-1 is SOFT metres from the
edge. Storing distance instead of a plain 0/1 mask lets the app draw a crisp outline even though the
mesh is fairly coarse.

Muscles are outlined in one of two ways:
  * torso: a closed curve in the front or back view, limited to skin that faces that way
  * limbs: a closed curve on the unrolled limb, as (degrees around the bone, fraction along it)

Everything is drawn for the left side and mirrored.
"""

from __future__ import annotations

import numpy as np

SOFT = 0.022  # metres from the outline at which a mask saturates


def smooth_curve(points, steps: int = 8) -> np.ndarray:
    """Closed Catmull-Rom curve through the points."""
    p = np.asarray(points, float)
    prev, nxt, nxt2 = np.roll(p, 1, 0), np.roll(p, -1, 0), np.roll(p, -2, 0)
    t = np.linspace(0, 1, steps, endpoint=False)[:, None, None]
    curve = 0.5 * (
        2 * p + (nxt - prev) * t + (2 * prev - 5 * p + 4 * nxt - nxt2) * t**2 + (3 * p - prev - 3 * nxt + nxt2) * t**3
    )
    return curve.transpose(1, 0, 2).reshape(-1, 2)


def signed_distance(points: np.ndarray, polygon: np.ndarray) -> np.ndarray:
    """Distance to a closed polygon, positive inside."""
    a, b = polygon, np.roll(polygon, -1, 0)
    edge = b - a
    best = np.full(len(points), np.inf)
    inside = np.zeros(len(points), bool)
    for start, e in zip(a, edge):
        w = points - start
        t = np.clip((w @ e) / max(e @ e, 1e-12), 0, 1)
        best = np.minimum(best, ((w - t[:, None] * e) ** 2).sum(1))
        y0, y1 = start[1], start[1] + e[1]
        crosses = (y0 > points[:, 1]) != (y1 > points[:, 1])
        if abs(e[1]) > 1e-12:
            x = start[0] + (points[:, 1] - y0) / e[1] * e[0]
            inside ^= crosses & (points[:, 0] < x)
    distance = np.sqrt(best)
    return np.where(inside, distance, -distance)


class Painter:
    def __init__(self, verts, normals, joints, table, bones):
        self.v, self.n, self.j = verts, normals, joints
        self.x = np.abs(verts[:, 0])
        self.side = np.where(verts[:, 0] >= 0, 1.0, -1.0)
        # Work on a mirrored copy, so every muscle is only described once.
        self.p = np.stack([self.x, verts[:, 1], verts[:, 2]], 1)
        self.q = normals * np.stack([self.side, np.ones_like(self.x), np.ones_like(self.x)], 1)
        self.table, self.bones = table, bones
        self.masks: dict[str, np.ndarray] = {}

    def weight(self, *names: str) -> np.ndarray:
        columns = [self.bones.index(f"{n}.{s}") for n in names for s in "LR"]
        return self.table[:, columns].sum(1)

    def add(self, name: str, distance: np.ndarray) -> None:
        value = np.clip(distance / SOFT, -1, 1)
        self.masks[name] = np.maximum(self.masks.get(name, -np.ones(len(self.v))), value)

    def view(self, name, points, *, back=False, facing=0.12, limit=None) -> None:
        """Outline in the front (or back) view, in metres from the left shoulder joint."""
        origin = self.j["upperarm01.L"][:2]
        polygon = smooth_curve(np.asarray(points, float) + origin)
        distance = signed_distance(self.p[:, :2], polygon)
        turned = -self.q[:, 2] if back else self.q[:, 2]
        distance = np.minimum(distance, (turned - facing) * 0.08)
        if limit is not None:
            distance = np.minimum(distance, limit)
        self.add(name, distance)

    def wrap(self, name, start, end, front, points, *, limit=None) -> None:
        """Outline on the unrolled limb: (degrees around, fraction along). 0 deg faces `front`, + is outward."""
        a, b = self.j[start], self.j[end]
        axis = b - a
        length = np.linalg.norm(axis)
        axis = axis / length
        front = np.asarray(front, float)
        front = front - axis * (front @ axis)
        front /= np.linalg.norm(front)
        outward = np.cross(axis, front)
        if outward[0] < 0:
            outward = -outward
        rel = self.p - a
        along = rel @ axis
        flat = rel - along[:, None] * axis
        radius = np.linalg.norm(flat, axis=1)
        angle = np.degrees(np.arctan2(flat @ outward, flat @ front))
        typical = np.median(radius[(along > 0) & (along < length) & (radius < 0.14)])
        scale = np.radians(1) * typical
        polygon = smooth_curve(np.asarray(points, float) * [scale, length])
        distance = np.full(len(self.v), -1.0)
        for turn in (-360, 0, 360):
            here = np.stack([(angle + turn) * scale, along], 1)
            distance = np.maximum(distance, signed_distance(here, polygon))
        distance = np.where(radius < 0.16, distance, -1.0)
        if limit is not None:
            distance = np.minimum(distance, limit)
        self.add(name, distance)


def paint_muscles(verts, normals, joints, table, bones):
    p = Painter(verts, normals, joints, table, bones)
    arm = (p.weight("upperarm01", "upperarm02", "lowerarm01") - 0.25) * 0.08
    torso = (0.8 - p.weight("upperarm02", "lowerarm01", "lowerarm02", "wrist")) * 0.08
    fore = (p.weight("lowerarm01", "lowerarm02") - 0.3) * 0.08
    leg = (p.weight("upperleg01", "upperleg02", "lowerleg01") - 0.2) * 0.08
    shin = (p.weight("lowerleg01", "lowerleg02") - 0.4) * 0.08

    # --- chest: fan from the breastbone to the armpit ------------------------------------------------
    p.view("chestUpper", [(-0.158, 0.020), (-0.090, 0.030), (-0.030, 0.012), (0.004, -0.022), (-0.020, -0.050), (-0.090, -0.052), (-0.160, -0.045)], limit=torso)
    p.view("chest", [(-0.160, -0.030), (-0.090, -0.036), (-0.020, -0.034), (0.006, -0.040), (0.000, -0.078), (-0.030, -0.118), (-0.085, -0.138), (-0.140, -0.130), (-0.160, -0.105)], limit=torso)

    # --- shoulders ----------------------------------------------------------------------------------
    front = [0, 0, 1]
    p.wrap("deltFront", "upperarm01.L", "lowerarm01.L", front, [(-62, -0.10), (-20, -0.24), (28, -0.22), (34, 0.05), (26, 0.34), (10, 0.44), (-20, 0.26), (-48, 0.08)])
    p.wrap("deltSide", "upperarm01.L", "lowerarm01.L", front, [(30, -0.26), (90, -0.32), (142, -0.24), (132, 0.05), (104, 0.36), (72, 0.50), (40, 0.36), (30, 0.05)])
    p.wrap("deltRear", "upperarm01.L", "lowerarm01.L", front, [(140, -0.24), (178, -0.22), (214, -0.12), (204, 0.10), (170, 0.32), (116, 0.44), (130, 0.10)])

    # --- arms ---------------------------------------------------------------------------------------
    flexor = joints["wrist.L"] - joints["lowerarm01.L"]
    p.wrap("biceps", "upperarm01.L", "lowerarm01.L", flexor, [(-52, 0.38), (-10, 0.22), (32, 0.36), (46, 0.62), (30, 0.88), (0, 1.02), (-34, 0.90), (-56, 0.64)], limit=arm)
    p.wrap("triceps", "upperarm01.L", "lowerarm01.L", flexor, [(76, 0.52), (118, 0.26), (180, 0.16), (246, 0.24), (272, 0.52), (258, 0.80), (206, 0.98), (154, 0.98), (96, 0.80)], limit=arm)
    palm = np.array([-0.55, -0.55, -0.35])
    p.wrap("forearmInner", "lowerarm01.L", "wrist.L", palm, [(-78, 0.10), (-30, -0.04), (40, 0.00), (76, 0.14), (62, 0.48), (36, 0.82), (-28, 0.84), (-62, 0.48)], limit=fore)
    p.wrap("forearmOuter", "lowerarm01.L", "wrist.L", palm, [(104, 0.10), (150, -0.10), (210, -0.08), (256, 0.10), (242, 0.48), (214, 0.84), (150, 0.84), (118, 0.48)], limit=fore)

    # --- back ---------------------------------------------------------------------------------------
    p.view("trapsUpper", [(-0.176, 0.150), (-0.140, 0.120), (-0.080, 0.062), (0.004, 0.040), (-0.030, 0.006), (-0.100, -0.006), (-0.180, -0.020), (-0.190, 0.080)], back=True, facing=-0.55, limit=torso)
    p.view("upperBack", [(-0.182, 0.020), (-0.110, 0.002), (-0.034, -0.004), (-0.036, -0.050), (-0.070, -0.100), (-0.120, -0.150), (-0.182, -0.220)], back=True, facing=0.0, limit=torso)
    p.view("lats", [(0.004, -0.070), (-0.030, -0.066), (-0.078, -0.110), (-0.124, -0.170), (-0.164, -0.250), (-0.160, -0.320), (-0.110, -0.310), (-0.050, -0.230), (-0.012, -0.150)], back=True, facing=-0.45, limit=torso)
    p.view("lowerBack", [(-0.186, -0.220), (-0.150, -0.250), (-0.120, -0.310), (-0.112, -0.380), (-0.130, -0.430), (-0.186, -0.440)], back=True, facing=0.1, limit=torso)

    # --- waist --------------------------------------------------------------------------------------
    p.view("abs", [(-0.182, -0.130), (-0.130, -0.140), (-0.100, -0.170), (-0.098, -0.300), (-0.112, -0.400), (-0.150, -0.470), (-0.182, -0.480)], limit=torso)
    p.view("obliques", [(-0.094, -0.200), (-0.050, -0.200), (-0.030, -0.260), (-0.044, -0.340), (-0.040, -0.400), (-0.080, -0.420), (-0.106, -0.390), (-0.092, -0.300)], facing=-0.25, limit=torso)

    # --- hips and legs --------------------------------------------------------------------------------
    p.view("glutes", [(-0.176, -0.460), (-0.110, -0.420), (-0.040, -0.450), (-0.010, -0.530), (-0.030, -0.600), (-0.090, -0.628), (-0.160, -0.620), (-0.182, -0.560)], back=True, facing=-0.15)
    p.wrap("quads", "upperleg01.L", "lowerleg01.L", front, [(-58, 0.30), (-30, 0.12), (30, 0.06), (72, 0.18), (84, 0.50), (70, 0.80), (36, 0.94), (0, 0.90), (-40, 0.97), (-66, 0.84), (-58, 0.56)], limit=leg)
    p.wrap("hamstrings", "upperleg01.L", "lowerleg01.L", front, [(114, 0.36), (150, 0.26), (200, 0.24), (240, 0.32), (246, 0.62), (232, 0.94), (206, 1.03), (180, 0.90), (152, 1.03), (124, 0.94), (106, 0.62)], limit=leg)
    p.wrap("adductors", "upperleg01.L", "lowerleg01.L", front, [(-70, 0.14), (-100, 0.10), (-116, 0.24), (-110, 0.50), (-88, 0.66), (-72, 0.46)], limit=leg)
    p.wrap("calves", "lowerleg01.L", "foot.L", front, [(96, 0.10), (150, 0.02), (180, 0.08), (210, 0.02), (262, 0.10), (268, 0.34), (240, 0.56), (200, 0.66), (160, 0.62), (116, 0.50), (92, 0.32)], limit=shin)

    names = list(p.masks)
    return np.stack([p.masks[n] for n in names], 1), names
