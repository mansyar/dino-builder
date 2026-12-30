// Stegosaurus toy: arched navy body crowned by two alternating rows of chunky leaf-green plates
// with cream inner leaves, small friendly low-slung head with glossy eyes & rosy cheeks, short
// front legs and beefy hind legs with toenails, cream belly plate, and a classic four-spike red
// thagomizer tail. Same rig layout and palette as the other toy dinos.
import { Object3D, Vector2, Vector3 } from "three";
import * as s from "clay/modeling";
import {
    BELLY,
    CREAM,
    CYAN,
    CYAN_DARK,
    CYAN_LIGHT,
    HORN,
    HORN_TIP,
    INK,
    MOUTH,
    NAVY,
    NAVY_DEEP,
    NAVY_TRIM,
    PINK,
    RED,
    RED_DARK,
    ball,
    buildBolt,
    buildDriver,
    buildWrench,
    buildEye,
    buildScrew,
    cheekBlush,
    claw,
    ellipsoid,
    limbCollar,
    openPath,
    paint,
} from "./kit";

// A chunky leaf-shaped dorsal plate (two-tone: green plate + cream inner leaf) standing at
// (x, y, z) with its base sinking into the spine; `tilt` leans the tip forward (+) or back (-).
function leafPlate(name: string, w: number, h: number, x: number, y: number, z: number, tilt: number, mainColor: number = HORN, insetColor: number = CREAM): s.Part {
    const round = Math.min(w * 0.14, h * 0.1);
    const outline = s.poly([
        new Vector2(-w * 0.5, 0),
        new Vector2(-w * 0.5, h * 0.26),
        new Vector2(-w * 0.36, h * 0.68),
        new Vector2(-w * 0.08, h * 0.96),
        new Vector2(w * 0.06, h * 0.98),
        new Vector2(w * 0.36, h * 0.68),
        new Vector2(w * 0.5, h * 0.26),
        new Vector2(w * 0.5, 0),
    ], round);
    const thick = 58;
    const plate = s.extrude(name, outline, thick, { both: true });
    s.at(plate, { rx: 90 });
    s.soften(plate, thick * 0.42, 35);
    paint(plate, mainColor, 0.3);

    // Smaller cream inner leaf poking slightly out of both faces for a crisp two-tone toy look
    const iw = w * 0.46;
    const ih = h * 0.56;
    const inner = s.poly([
        new Vector2(-iw * 0.5, 0),
        new Vector2(-iw * 0.44, ih * 0.44),
        new Vector2(-iw * 0.16, ih * 0.88),
        new Vector2(iw * 0.08, ih * 0.96),
        new Vector2(iw * 0.42, ih * 0.5),
        new Vector2(iw * 0.5, 0),
    ], Math.min(iw * 0.16, ih * 0.12));
    const inset = s.extrude(name + "Inset", inner, thick + 34, { both: true });
    s.at(inset, { rx: 90, z: h * 0.28 });
    s.soften(inset, 16, 35);
    paint(inset, insetColor, 0.26);

    const g = s.group(name, plate, inset);
    s.at(g, { x: x, y: y, z: z, ry: tilt });
    return g;
}

function buildBody(): s.Part {
    // Narrower front-to-back than wide, so the four legs and their screws stand clear of the belly.
    // Stations lean backward toward the top: the arched back peaks over the hips (-X) and slopes
    // gently down toward the shoulders and short neck (+X).
    const shell = s.loft("Shell", [
        s.station(330, 502, 352, 20, 0, 2.7),
        s.station(425, 732, 418, 10, 0, 2.85),
        s.station(560, 832, 444, -10, 0, 3.0),
        s.station(690, 784, 430, -30, 0, 2.95),
        s.station(790, 652, 396, -40, 0, 2.8),
        s.station(860, 460, 328, -45, 0, 2.7),
    ]);
    paint(shell, NAVY, 0.28);
    const parts: s.Part[] = [shell];

    // Warm cream belly plate
    parts.push(paint(ellipsoid("Belly", 690, 360, 236, new Vector3(-15, 0, 420)), BELLY, 0.34));

    // Molded neck & tail socket rings tucked cleanly into the torso
    const frontRim = s.at(s.torus("FrontRim", 300, 28), { x: 350, y: 0, z: 662, ry: 78 });
    parts.push(paint(frontRim, NAVY_DEEP, 0.32));
    const backRim = s.at(s.torus("BackRim", 306, 28), { x: -362, y: 0, z: 648, ry: -82 });
    parts.push(paint(backRim, NAVY_DEEP, 0.32));

    // Two alternating rows of bold leaf-green dorsal plates with cream inner leaves
    const plates: number[][] = [
        [205, 792, 178, 218, 30, 8],
        [108, 812, 238, 304, -34, 4],
        [-6, 826, 296, 384, 34, 0],
        [-128, 822, 304, 396, -34, -4],
        [-250, 794, 264, 338, 34, -8],
        [-350, 750, 214, 262, -30, -12],
    ];
    for (const row of plates) {
        const x = row[0] ?? 0, z = row[1] ?? 0, w = row[2] ?? 200, h = row[3] ?? 250, yo = row[4] ?? 0, tilt = row[5] ?? 0;
        parts.push(leafPlate("DorsalPlate", w, h, x, yo, z, tilt));
    }

    // Cute round cyan flank studs along each side between the legs
    const studs: number[][] = [
        [70, 206, 650, 76],
        [-50, 212, 664, 86],
        [-170, 204, 640, 78],
        [185, 176, 610, 62],
    ];
    for (const row of studs) {
        const x = row[0] ?? 0, y = row[1] ?? 0, z = row[2] ?? 0, dia = row[3] ?? 70;
        parts.push(paint(s.at(s.torus("StudRim", dia * 0.86, 20), { x: x, y: y, z: z, rx: 90 }), CYAN_DARK, 0.32));
        parts.push(paint(ball("Stud", dia, new Vector3(x, y + (y < 0 ? -26 : 26), z)), CYAN_LIGHT, 0.28));
    }

    // Cream body screw on the belly, facing the camera between the legs
    const screw = buildBolt("ScrewBody", CREAM, new Vector3(75, -212, 650), new Vector3(0, -1, 0.12));
    parts.push(screw[0] ?? shell, screw[1] ?? shell);
    return s.group("PartBody", ...parts);
}

function buildHead(): s.Part {
    const parts: s.Part[] = [];

    // Short, low, friendly neck carrying the small head forward and slightly down
    const neck = s.sweep("Neck", s.circle(320), openPath([
        new Vector3(-150, 0, -70),
        new Vector3(-60, 0, -50),
        new Vector3(40, 0, -35),
        new Vector3(130, 0, -15),
        new Vector3(210, 0, 8),
    ]), { scales: [[0, 1.08], [0.25, 0.98], [0.5, 0.86], [0.75, 0.76], [1, 0.7]] });
    paint(neck, NAVY, 0.28);
    parts.push(neck);

    // Small rounded walnut head: skull, snout, cream chin and a hint of a smile
    parts.push(paint(ellipsoid("Skull", 262, 212, 192, new Vector3(330, 0, 30)), NAVY, 0.28));
    parts.push(paint(ellipsoid("Snout", 202, 170, 136, new Vector3(452, 0, 10)), NAVY, 0.28));
    parts.push(paint(ellipsoid("Chin", 180, 140, 66, new Vector3(438, 0, -32)), BELLY, 0.34));
    parts.push(paint(ellipsoid("Mouth", 150, 132, 22, new Vector3(462, 0, -10)), MOUTH, 0.62));

    for (const side of [-1, 1]) {
        parts.push(paint(ball("Nostril", 26, new Vector3(498, side * 48, 42)), INK, 0.35));
        for (const e of buildEye(side, new Vector3(350, side * 97, 86), 84, 46)) {
            parts.push(e);
        }
        parts.push(paint(ellipsoid("Brow", 100, 46, 28, new Vector3(346, side * 86, 118)), NAVY_TRIM, 0.3));
        parts.push(cheekBlush(side, new Vector3(408, 96, 16), 60, 36));
    }

    // Two little neck plates continuing the dorsal row toward the head
    parts.push(leafPlate("NeckPlate", 122, 165, -128, 0, 82, 6));
    parts.push(leafPlate("NeckPlate", 98, 130, -18, 0, 84, 8));

    // Cream screw on the side of the neck, well clear of the eye
    const screw = buildScrew("ScrewHead", CREAM, new Vector3(30, -138, -14), new Vector3(0, -1, 0.1));
    parts.push(screw[0] ?? neck, screw[1] ?? neck);
    return s.at(s.group("PartHead", ...parts), { x: 430, y: 0, z: 700 });
}

function buildTail(): s.Part {
    const parts: s.Part[] = [];
    const tail = s.sweep("Tail", s.circle(330), openPath([
        new Vector3(80, 0, 40),
        new Vector3(-160, 0, 60),
        new Vector3(-400, 0, 15),
        new Vector3(-620, 0, -25),
        new Vector3(-810, 0, 30),
        new Vector3(-930, 0, 120),
    ]), { scales: [[0, 1.0], [0.25, 0.84], [0.5, 0.66], [0.72, 0.46], [0.88, 0.30], [1, 0.08]] });
    paint(tail, NAVY, 0.28);
    parts.push(tail);

    // Cream underside stripe along the tail base
    parts.push(paint(ellipsoid("TailBelly", 340, 190, 108, new Vector3(-190, 0, -38)), BELLY, 0.36));

    // Smaller plates running down the tail, alternating sides
    const plates: number[][] = [
        [-200, 150, 172, 206, 30, -4],
        [-368, 92, 140, 166, -28, -8],
        [-528, 44, 114, 132, 28, -10],
        [-678, 2, 88, 102, -26, -12],
    ];
    for (const row of plates) {
        const x = row[0] ?? 0, z = row[1] ?? 0, w = row[2] ?? 140, h = row[3] ?? 160, yo = row[4] ?? 0, tilt = row[5] ?? 0;
        parts.push(leafPlate("TailPlate", w, h, x, yo, z, tilt));
    }

    // Classic four-spike thagomizer: two pairs of coral-red spikes with collared bases
    const spikes: number[][] = [
        [-886, -36, 68, 50, -44],
        [-886, 36, 68, -50, -44],
        [-752, -48, 48, 64, 34],
        [-752, 48, 48, -64, 34],
    ];
    for (const row of spikes) {
        const x = row[0] ?? 0, y = row[1] ?? 0, z = row[2] ?? 0, rx = row[3] ?? 0, ry = row[4] ?? 0;
        const collar = s.torus("SpikeCollar", 104, 26);
        s.at(collar, { x: x, y: y, z: z, rx: rx, ry: ry });
        parts.push(paint(collar, RED_DARK, 0.34));
        const spike = s.cone("Spike", 108, 265, 20);
        s.fillet(spike, 12, "top");
        s.at(spike, { x: x, y: y, z: z, rx: rx, ry: ry });
        parts.push(paint(spike, RED, 0.28));
    }

    // Rounded red tail tip cap
    parts.push(paint(ellipsoid("TailTip", 150, 110, 112, new Vector3(-922, 0, 118)), RED, 0.28));

    const screw = buildScrew("ScrewTail", CREAM, new Vector3(-115, -138, 25), new Vector3(0, -1, 0.08));
    parts.push(screw[0] ?? tail, screw[1] ?? tail);
    return s.at(s.group("PartTail", ...parts), { x: -430, y: 0, z: 620 });
}

// Slimmer, shorter front leg: origin sits at the top of the leg (z = 388 when placed), foot at z=0.
function buildFrontLeg(name: string, x: number, y: number, z: number): s.Part {
    const outward = y < 0 ? -1 : 1;
    const column = s.loft("Column", [
        s.station(-344, 248, 212, 4, 0, 2.35),
        s.station(-205, 220, 194, 0, 0, 2.35),
        s.station(-75, 244, 212, 0, 0, 2.4),
        s.station(28, 226, 198, 0, 0, 2.3),
    ]);
    paint(column, CYAN, 0.28);

    const cuff = limbCollar("AnkleCuff", 232, 32, -286, CYAN_LIGHT);
    const hipRing = limbCollar("HipRing", 240, 30, 4, CYAN_DARK);

    const foot = s.at(s.box("Foot", 340, 268, 118), { x: 24, z: -388 });
    s.soften(foot, 48, 30);
    paint(foot, CYAN, 0.28);

    const pad = s.at(s.cylinder("Pad", 246, 68), { z: 4 });
    s.fillet(pad, 18, "top");
    paint(pad, CYAN_LIGHT, 0.28);

    const parts: s.Part[] = [column, cuff, hipRing, foot, pad];
    for (const ty of [-78, 0, 78]) {
        parts.push(claw("Toe", 60, 92, new Vector3(174, ty, -334), HORN_TIP, -6));
    }
    const screw = buildScrew("Screw" + name, PINK, new Vector3(0, 0, 70), new Vector3(0, outward * 0.26, 0.966));
    parts.push(screw[0] ?? column, screw[1] ?? column);
    return s.at(s.group("Part" + name, ...parts), { x: x, y: y, z: z });
}

// Sturdy, slightly wider hind leg: origin at z = 420, foot at z = 0.
function buildHindLeg(name: string, x: number, y: number, z: number): s.Part {
    const outward = y < 0 ? -1 : 1;
    const column = s.loft("Column", [
        s.station(-376, 316, 258, 4, 0, 2.35),
        s.station(-225, 276, 234, 0, 0, 2.35),
        s.station(-80, 300, 250, 0, 0, 2.4),
        s.station(28, 280, 232, 0, 0, 2.3),
    ]);
    paint(column, CYAN, 0.28);

    const cuff = limbCollar("AnkleCuff", 290, 34, -310, CYAN_LIGHT);
    const hipRing = limbCollar("HipRing", 296, 32, 4, CYAN_DARK);

    const foot = s.at(s.box("Foot", 392, 308, 130), { x: 28, z: -420 });
    s.soften(foot, 54, 30);
    paint(foot, CYAN, 0.28);

    const pad = s.at(s.cylinder("Pad", 294, 74), { z: 4 });
    s.fillet(pad, 20, "top");
    paint(pad, CYAN_LIGHT, 0.28);

    const parts: s.Part[] = [column, cuff, hipRing, foot, pad];
    for (const ty of [-92, 0, 92]) {
        parts.push(claw("Toe", 66, 102, new Vector3(204, ty, -364), HORN_TIP, -6));
    }
    const screw = buildBolt("Screw" + name, PINK, new Vector3(0, 0, 70), new Vector3(0, outward * 0.26, 0.966));
    parts.push(screw[0] ?? column, screw[1] ?? column);
    return s.at(s.group("Part" + name, ...parts), { x: x, y: y, z: z });
}

export default function bake(): Object3D {
    // 20 radial segments: about half the triangles of 32 with almost no visible difference on the toy shapes (phones benefit most).
    s.detail(20);
    const body = buildBody();
    const head = buildHead();
    const tail = buildTail();
    const legFL = buildFrontLeg("LegFL", 235, -285, 388);
    const legFR = buildFrontLeg("LegFR", 235, 285, 388);
    const legBL = buildHindLeg("LegBL", -225, -285, 420);
    const legBR = buildHindLeg("LegBR", -225, 285, 420);
    const driver = buildDriver();
    const wrench = buildWrench();
    const rig = s.group("DinoRig", body, head, tail, legFL, legFR, legBL, legBR, driver, wrench);
    return rig.mesh;
}
