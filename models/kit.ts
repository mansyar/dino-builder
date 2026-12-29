// Shared pieces for every dino toy model: palette, the big cross-head screw, the screwdriver,
// and sculpted toy-shape helpers. Imported by models/dino.ts (Triceratops), models/trex.ts and
// models/brachio.ts (Brachiosaurus).
import { Vector2, Vector3 } from "three";
import * as s from "clay/modeling";

// Cohesive premium toy palette (sampled & enriched from the original family).
export const NAVY = 0x2c5d8f;
export const NAVY_DEEP = 0x1f456c;
export const NAVY_TRIM = 0x3b7cb8;
export const BELLY = 0xe9e1b3;
export const BELLY_CREAM = 0xf2ecd0;
export const CYAN = 0x3cb8dc;
export const CYAN_LIGHT = 0x62cbe8;
export const CYAN_DARK = 0x2a8db0;
export const CREAM = 0xede291;
export const CREAM_SLOT = 0x9c8e3d;
export const HORN = 0xd6de7c;
export const HORN_TIP = 0xebefb0;
export const PINK = 0xf46d8f;
export const PINK_SLOT = 0xb53c5d;
export const BLUSH = 0xf78da7;
export const RED = 0xeb524b;
export const RED_DARK = 0xc63a35;
export const MOUTH = 0x692738;
export const TONGUE = 0xf47b8c;
export const INK = 0x17222e;
export const SOCKET = 0x1e3449;
export const TOOTH = 0xfaf7ee;
export const EYE_WHITE = 0xfbfaf5;
export const STEEL = 0xb9c5d1;
export const STEEL_DARK = 0x485664;
export const DRIVER = 0xffc436;
export const DRIVER_RING = 0x2980a6;
export const DRIVER_CAP = 0xea9d16;
export const WRENCH = 0xeb524b;
export const WRENCH_DARK = 0xb9362f;

export function paint(part: s.Part, color: number, roughness: number = 0.28): s.Part {
    s.material(part, "plastic", { color: color, roughness: roughness });
    return part;
}

export function paintMetal(part: s.Part, color: number, roughness: number = 0.28, metallic: number = 0.65): s.Part {
    s.material(part, "metal", { color: color, roughness: roughness, metallic: metallic });
    return part;
}

export function ball(name: string, dia: number, at: Vector3): s.Part {
    const sphere = s.sphere(name, dia);
    s.at(sphere, { x: at.x, y: at.y, z: at.z - dia / 2 });
    return sphere;
}

/** Ellipsoid centered at `at` with full diameters (dx, dy, dz). */
export function ellipsoid(name: string, dx: number, dy: number, dz: number, at: Vector3): s.Part {
    const sph = s.sphere(name, 100);
    s.scaleAxes(sph, new Vector3(dx / 100, dy / 100, dz / 100));
    // s.sphere rests on Z=0; after scaling height to dz, shift down by dz/2 to center at at.z.
    s.at(sph, { x: at.x, y: at.y, z: at.z - dz / 2 });
    return sph;
}

export function openPath(points: Vector3[]): s.Path {
    const made = s.spline(points);
    if (!(made instanceof s.Path)) {
        throw new Error("Expected an open spline");
    }
    return made;
}

// A chunky molded cross-head screw with beveled flange, recessed dark cross core, collar ring,
// and chamfered dark socket cup. Returns [screwNode, socketNode].
// The screw node sits on the seat with its local +Z along the outward normal (becomes Three.js +Y).
export function buildScrew(name: string, color: number, seat: Vector3, axis: Vector3): s.Part[] {
    const frame = new s.Frame(seat, axis.clone().normalize());
    const slotColor = color === PINK ? PINK_SLOT : CREAM_SLOT;

    // Wide beveled flange washer
    const base = paint(s.cylinder("Base", 218, 24), color, 0.24);
    s.fillet(base, 10, "top");

    // Soft sculpted collar ring
    const collar = paint(s.at(s.torus("Collar", 184, 42), { z: 6 }), color, 0.22);

    // Tall rounded dome head with deep crisp cross slot
    const head = s.at(s.cylinder("Head", 156, 66), { z: 14 });
    s.fillet(head, 16, "top");
    const cutA = s.at(s.box("CutA", 118, 32, 46), { z: 48 });
    const cutB = s.at(s.box("CutB", 32, 118, 46), { z: 48 });
    s.cut(head, cutA, cutB);
    s.shade(head, 40);
    paint(head, color, 0.22);

    // Darker recessed cross inlay sitting at the floor of the cross cut so `+` always pops crisply.
    const crossA = s.at(s.box("SlotA", 108, 24, 10), { z: 44 });
    const crossB = s.at(s.box("SlotB", 24, 108, 10), { z: 44 });
    const crossInlay = paint(s.group("CrossSlot", crossA, crossB), slotColor, 0.55);

    const screw = s.group(name, base, collar, head, crossInlay);
    s.at(screw, { on: frame });

    // Molded dark socket cup framing the screw base
    const socketCup = paint(s.cylinder("Socket" + name.substring(5), 236, 26), SOCKET, 0.58);
    s.fillet(socketCup, 6, "top");
    const socketRim = paint(s.at(s.torus("SocketRim", 232, 22), { z: 12 }), NAVY_DEEP, 0.34);
    const socket = s.group("Socket" + name.substring(5), socketCup, socketRim);
    s.at(socket, { on: frame.offset(-13) });
    return [screw, socket];
}

// A chunky hex-head bolt tightened with the toy wrench: same flange/collar/socket as the cross
// screw, but with a six-sided head and a recessed dark hex inlay. Returns [screwNode, socketNode].
export function buildBolt(name: string, color: number, seat: Vector3, axis: Vector3): s.Part[] {
    const frame = new s.Frame(seat, axis.clone().normalize());
    const slotColor = color === PINK ? PINK_SLOT : CREAM_SLOT;

    const base = paint(s.cylinder("Base", 218, 24), color, 0.24);
    s.fillet(base, 10, "top");
    const collar = paint(s.at(s.torus("Collar", 184, 42), { z: 6 }), color, 0.22);

    const head = s.extrude("Head", s.polygon(6, 196), 62);
    s.at(head, { z: 14 });
    s.fillet(head, 12, "top");
    const pocket = s.at(s.extrude("CutHex", s.polygon(6, 104), 30), { z: 56 });
    s.cut(head, pocket);
    s.shade(head, 40);
    paint(head, color, 0.22);

    // Darker recessed hex inlay at the floor of the pocket so the socket pops crisply.
    const inlay = s.extrude("SlotHex", s.polygon(6, 92), 10);
    s.at(inlay, { z: 46 });
    s.soften(inlay, 3, 40);
    paint(inlay, slotColor, 0.55);

    const screw = s.group(name, base, collar, head, inlay);
    s.at(screw, { on: frame });

    const socketCup = paint(s.cylinder("Socket" + name.substring(5), 236, 26), SOCKET, 0.58);
    s.fillet(socketCup, 6, "top");
    const socketRim = paint(s.at(s.torus("SocketRim", 232, 22), { z: 12 }), NAVY_DEEP, 0.34);
    const socket = s.group("Socket" + name.substring(5), socketCup, socketRim);
    s.at(socket, { on: frame.offset(-13) });
    return [screw, socket];
}

// Toy ratchet wrench: chunky forged-steel ring jaw (its axis along model +Z, so it sits around a
// bolt head and spins around the bolt), a red handle reaching out sideways along +X with teal grip
// bands and a rounded cap. Pivot is the ring centre; the handle lies in the XY plane (Three.js X/Y).
export function buildWrench(): s.Part {
    // Steel ring jaw around the bolt head (spans z -40..+40, centred on the pivot).
    const jaw = paintMetal(s.at(s.torus("Jaw", 276, 80), { z: -40 }), STEEL, 0.3, 0.72);
    // Inner darker ratchet lip for depth
    const lip = paintMetal(s.at(s.torus("JawLip", 212, 30), { z: -15 }), STEEL_DARK, 0.36, 0.5);

    // Soft molded neck joining jaw and handle
    const neck = paint(s.at(s.box("Neck", 96, 84, 60), { x: 150, z: -30 }), WRENCH_DARK, 0.36);
    s.soften(neck, 24, 30);

    // Ergonomic red handle
    const handle = paint(s.at(s.box("Handle", 300, 104, 68), { x: 330, z: -34 }), WRENCH, 0.32);
    s.soften(handle, 34, 30);

    // Two soft teal rubber grip bands wrapping the handle
    const bandA = paint(s.at(s.torus("GripA", 116, 28), { x: 262, ry: 90 }), DRIVER_RING, 0.58);
    const bandB = paint(s.at(s.torus("GripB", 116, 28), { x: 338, ry: 90 }), DRIVER_RING, 0.58);

    // Rounded darker end cap
    const cap = paint(s.at(s.dome("EndCap", 100, 44), { x: 472, ry: 90 }), WRENCH_DARK, 0.3);

    return s.group("Wrench", jaw, lip, neck, handle, bandA, bandB, cap);
}

// Toy cordless screwdriver: chunky molded ergonomic handle, ribbed teal grips, steel chuck & shaft,
// chamfered Phillips tip. Pivot is at the tip; driver extends along +Z (Three.js +Y).
export function buildDriver(): s.Part {
    const tip = s.cone("Tip", 22, 68, 48);
    paintMetal(tip, STEEL_DARK, 0.32, 0.55);

    const shaft = s.at(s.cylinder("Shaft", 44, 226), { z: 60 });
    paintMetal(shaft, STEEL, 0.22, 0.72);

    // Chunky metallic chuck + teal collar ring
    const chuck = s.at(s.cylinder("Chuck", 84, 46), { z: 274 });
    s.chamfer(chuck, 8, "top");
    paintMetal(chuck, STEEL_DARK, 0.34, 0.5);
    const chuckCollar = s.at(s.cylinder("ChuckCollar", 104, 28), { z: 298 });
    s.fillet(chuckCollar, 8, "top");
    paint(chuckCollar, DRIVER_RING, 0.42);

    // Sculpted ergonomic yellow handle with soft taper
    const handle = s.loft("Handle", [
        s.station(316, 134, 134, 0, 0, 2.0),
        s.station(368, 166, 166, 0, 0, 2.0),
        s.station(456, 174, 174, 0, 0, 2.0),
        s.station(556, 166, 166, 0, 0, 2.0),
        s.station(616, 138, 138, 0, 0, 2.0),
    ]);
    paint(handle, DRIVER, 0.32);

    // Soft teal rubber grip bands
    const ringLow = paint(s.at(s.torus("RingLow", 162, 26), { z: 382 }), DRIVER_RING, 0.58);
    const ringMid = paint(s.at(s.torus("RingMid", 170, 26), { z: 458 }), DRIVER_RING, 0.58);
    const ringHigh = paint(s.at(s.torus("RingHigh", 164, 26), { z: 534 }), DRIVER_RING, 0.58);

    // Rounded end cap
    const cap = paint(s.at(s.dome("EndCap", 136, 48), { z: 612 }), DRIVER_CAP, 0.3);
    // Tiny top button dot
    const capBtn = paint(s.at(s.cylinder("CapBtn", 54, 16), { z: 646 }), DRIVER_RING, 0.38);
    s.fillet(capBtn, 6, "top");

    return s.group("Screwdriver", tip, shaft, chuck, chuckCollar, handle, ringLow, ringMid, ringHigh, cap, capBtn);
}

// A big rounded plastic box sitting with its bottom at zBase.
export function slab(name: string, w: number, d: number, h: number, round: number, at: Vector3, color: number, roughness: number = 0.28): s.Part {
    const part = s.box(name, w, d, h);
    s.soften(part, round, 30);
    s.at(part, { x: at.x, y: at.y, z: at.z });
    return paint(part, color, roughness);
}

// A smooth rounded claw/toenail pointing along +X, base centre at `at`.
export function claw(name: string, dia: number, len: number, at: Vector3, color: number, upTilt: number = 0): s.Part {
    const c = s.cone(name, dia, len, 20);
    s.fillet(c, 7, "top");
    s.at(c, { x: at.x, y: at.y, z: at.z, rz: -90, ry: upTilt });
    return paint(c, color, 0.34);
}

// A ridge of rounded scutes (bumps) with two-tone collar bases along the spine.
export function scutes(rows: number[][], topColor: number = NAVY_TRIM, baseColor: number = CYAN): s.Part[] {
    const out: s.Part[] = [];
    for (const row of rows) {
        const x = row[0] ?? 0, y = row[1] ?? 0, z = row[2] ?? 0, dia = row[3] ?? 160;
        const rim = s.at(s.torus("ScuteRim", dia * 0.88, Math.max(22, dia * 0.16)), { x: x, y: y, z: z - dia * 0.72 });
        out.push(paint(rim, baseColor, 0.3));
        out.push(paint(ball("Scute", dia, new Vector3(x, y, z)), topColor, 0.28));
    }
    return out;
}

/** Glossy expressive toy eye: eyelid rim, bright white eyeball, dark pupil, and double catchlight. */
export function buildEye(side: number, pos: Vector3, eyeDia: number = 92, pupilDia: number = 52): s.Part[] {
    const out: s.Part[] = [];
    // Soft outer eye-socket rim in deeper navy
    const rim = ellipsoid("EyeRim", eyeDia * 1.18, eyeDia * 0.42, eyeDia * 1.18, new Vector3(pos.x, pos.y - side * 8, pos.z));
    out.push(paint(rim, NAVY_DEEP, 0.34));
    // Glossy eyeball
    out.push(paint(ball("Eye", eyeDia, new Vector3(pos.x, pos.y, pos.z + eyeDia * 0.04)), EYE_WHITE, 0.08));
    // Big cute pupil looking slightly forward
    const px = pos.x + eyeDia * 0.13;
    const py = pos.y + side * eyeDia * 0.25;
    out.push(paint(ball("Pupil", pupilDia, new Vector3(px, py, pos.z)), INK, 0.06));
    // Primary large catchlight + tiny secondary sparkle
    const gx = px + pupilDia * 0.2;
    const gy = py + side * pupilDia * 0.35;
    out.push(paint(ball("GlintBig", pupilDia * 0.38, new Vector3(gx, gy, pos.z + pupilDia * 0.28)), 0xffffff, 0.05));
    out.push(paint(ball("GlintSmall", pupilDia * 0.2, new Vector3(px - pupilDia * 0.24, gy, pos.z - pupilDia * 0.16)), 0xffffff, 0.05));
    return out;
}

/** Cute soft pink cheek blush oval sitting on the side of the face. */
export function cheekBlush(side: number, pos: Vector3, len: number = 70, height: number = 44): s.Part {
    return paint(ellipsoid("Blush", len, 22, height, new Vector3(pos.x, side * pos.y, pos.z)), BLUSH, 0.38);
}

/** Rounded shoulder/hip socket collar ring where a limb meets the torso. */
export function limbCollar(name: string, dia: number, thickness: number, z: number, color: number = CYAN_DARK): s.Part {
    const ring = s.at(s.torus(name, dia, thickness), { z: z });
    return paint(ring, color, 0.32);
}

// A row of rounded chunky ivory teeth along X on both jaws: cones pointing up (up = true) or down.
export function teethRow(name: string, xs: number[], z: number, y: number, dia: number, len: number, up: boolean, color: number): s.Part[] {
    const out: s.Part[] = [];
    for (const x of xs) {
        const cone = s.cone(name, dia, len, 14);
        s.fillet(cone, 5, "top");
        s.at(cone, { x: x, y: y, z: z, rz: up ? 0 : 180 });
        out.push(paint(cone, color, 0.22));
    }
    return out;
}

// Unused re-export guard: keeps Vector2 referenced for models that build polygons via the kit.
export type Point2 = Vector2;
