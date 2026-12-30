// Parasaurolophus toy: friendly bipedal hadrosaur with a long swept-back coral-red crest,
// duck-bill snout, slim navy body with a row of low green ridge bumps, cream belly, strong cyan
// hind legs, smaller cyan front legs, a long balancing tail and the classic four-screw grin of
// the other toys. Rig: front limbs = small legs (LegFL/LegFR), hind limbs = big legs (LegBL/LegBR).
import { Object3D, Vector3 } from "three";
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
    buildEye,
    buildScrew,
    buildWrench,
    cheekBlush,
    claw,
    ellipsoid,
    limbCollar,
    openPath,
    paint,
    scutes,
} from "./kit";

function buildBody(): s.Part {
    // Slim, upright-leaning torso; narrower in depth than wide so legs and bolts stay visible.
    const shell = s.loft("Shell", [
        s.station(328, 500, 372, 14, 0, 2.8),
        s.station(420, 700, 420, 8, 0, 3.0),
        s.station(550, 800, 440, 0, 0, 3.1),
        s.station(680, 760, 418, -18, 0, 3.0),
        s.station(790, 620, 372, -38, 0, 2.85),
        s.station(862, 450, 300, -48, 0, 2.7),
    ]);
    paint(shell, NAVY, 0.28);
    const parts: s.Part[] = [shell];

    parts.push(paint(ellipsoid("Belly", 720, 360, 226, new Vector3(-6, 0, 400)), BELLY, 0.34));

    const frontRim = s.at(s.torus("FrontRim", 290, 28), { x: 352, y: 0, z: 662, ry: 78 });
    parts.push(paint(frontRim, NAVY_DEEP, 0.32));
    const backRim = s.at(s.torus("BackRim", 312, 28), { x: -366, y: 0, z: 642, ry: -82 });
    parts.push(paint(backRim, NAVY_DEEP, 0.32));

    // Low rounded green ridge bumps marching down the spine
    const ridge: number[][] = [
        [210, 0, 722, 78],
        [86, 0, 760, 96],
        [-44, 0, 770, 102],
        [-172, 0, 752, 96],
        [-290, 0, 708, 84],
    ];
    for (const p of scutes(ridge, HORN, CYAN_DARK)) {
        parts.push(p);
    }

    // Cute cyan flank studs between the legs
    const studs: number[][] = [
        [120, 204, 610, 74],
        [0, 212, 640, 84],
        [-130, 204, 616, 76],
    ];
    for (const row of studs) {
        const x = row[0] ?? 0, y = row[1] ?? 0, z = row[2] ?? 0, dia = row[3] ?? 70;
        for (const side of [-1, 1]) {
            parts.push(paint(s.at(s.torus("StudRim", dia * 0.86, 20), { x: x, y: side * y, z: z, rx: 90 }), CYAN_DARK, 0.32));
            parts.push(paint(ball("Stud", dia, new Vector3(x, side * (y + 24), z)), CYAN_LIGHT, 0.28));
        }
    }

    // Cream hex bolt on the belly (tightened with the wrench)
    const screw = buildBolt("ScrewBody", CREAM, new Vector3(55, -220, 650), new Vector3(0, -1, 0.12));
    parts.push(screw[0] ?? shell, screw[1] ?? shell);
    return s.group("PartBody", ...parts);
}

function buildHead(): s.Part {
    const parts: s.Part[] = [];

    // Graceful rising neck
    const neck = s.sweep("Neck", s.circle(316), openPath([
        new Vector3(-150, 0, -56),
        new Vector3(-64, 0, -24),
        new Vector3(30, 0, 14),
        new Vector3(124, 0, 48),
        new Vector3(210, 0, 64),
    ]), { scales: [[0, 1.06], [0.25, 0.96], [0.5, 0.84], [0.75, 0.76], [1, 0.7]] });
    paint(neck, NAVY, 0.28);
    parts.push(neck);

    // Rounded head with the signature duck bill
    parts.push(paint(ellipsoid("Skull", 268, 204, 196, new Vector3(330, 0, 84)), NAVY, 0.28));
    parts.push(paint(ellipsoid("Snout", 226, 180, 118, new Vector3(462, 0, 56)), NAVY, 0.28));
    parts.push(paint(ellipsoid("Bill", 150, 188, 62, new Vector3(556, 0, 30)), HORN, 0.3));
    parts.push(paint(ellipsoid("Chin", 170, 150, 58, new Vector3(470, 0, 2)), BELLY, 0.34));
    parts.push(paint(ellipsoid("Mouth", 160, 140, 22, new Vector3(486, 0, 22)), MOUTH, 0.62));

    // Long swept-back coral crest: a tapering tube rising from the forehead and curling backward
    const crest = s.sweep("Crest", s.circle(124), openPath([
        new Vector3(330, 0, 152),
        new Vector3(266, 0, 250),
        new Vector3(150, 0, 330),
        new Vector3(0, 0, 362),
        new Vector3(-150, 0, 342),
        new Vector3(-226, 0, 288),
    ]), { scales: [[0, 1.12], [0.3, 1.0], [0.6, 0.84], [0.85, 0.62], [1, 0.36]] });
    paint(crest, RED, 0.28);
    parts.push(crest);
    // Darker collar ring where the crest leaves the forehead
    const crestRing = s.at(s.torus("CrestCollar", 142, 34), { x: 318, y: 0, z: 162, rx: -42 });
    parts.push(paint(crestRing, RED_DARK, 0.32));
    // Soft cream inner stripe along the top of the crest
    const crestStripe = s.sweep("CrestStripe", s.circle(66), openPath([
        new Vector3(268, 0, 300),
        new Vector3(156, 0, 384),
        new Vector3(4, 0, 416),
        new Vector3(-140, 0, 392),
    ]), { scales: [[0, 1.0], [0.5, 0.86], [1, 0.5]] });
    parts.push(paint(crestStripe, HORN_TIP, 0.3));

    for (const side of [-1, 1]) {
        parts.push(paint(ball("Nostril", 26, new Vector3(516, side * 46, 66)), INK, 0.35));
        for (const e of buildEye(side, new Vector3(350, side * 96, 118), 84, 46)) {
            parts.push(e);
        }
        parts.push(paint(ellipsoid("Brow", 98, 46, 28, new Vector3(346, side * 86, 150)), NAVY_TRIM, 0.3));
        parts.push(cheekBlush(side, new Vector3(416, 94, 46), 58, 34));
    }

    // Cream cross screw on the low neck, well clear of the eye
    const screw = buildScrew("ScrewHead", CREAM, new Vector3(26, -144, -22), new Vector3(0, -1, 0.1));
    parts.push(screw[0] ?? neck, screw[1] ?? neck);
    return s.at(s.group("PartHead", ...parts), { x: 430, y: 0, z: 700 });
}

function buildTail(): s.Part {
    const parts: s.Part[] = [];
    const tail = s.sweep("Tail", s.circle(330), openPath([
        new Vector3(80, 0, 34),
        new Vector3(-160, 0, 44),
        new Vector3(-400, 0, 24),
        new Vector3(-620, 0, -6),
        new Vector3(-810, 0, -18),
        new Vector3(-930, 0, 8),
    ]), { scales: [[0, 1.0], [0.25, 0.84], [0.5, 0.66], [0.72, 0.46], [0.88, 0.3], [1, 0.08]] });
    paint(tail, NAVY, 0.28);
    parts.push(tail);

    parts.push(paint(ellipsoid("TailBelly", 330, 188, 104, new Vector3(-180, 0, -34)), BELLY, 0.36));

    // Small ridge bumps fading down the tail
    const bumps: number[][] = [
        [-96, 0, 170, 82],
        [-214, 0, 146, 74],
        [-326, 0, 116, 64],
        [-430, 0, 84, 52],
    ];
    for (const p of scutes(bumps, HORN, CYAN_DARK)) {
        parts.push(p);
    }

    // Green-tipped tail end
    parts.push(paint(ellipsoid("TailTip", 140, 100, 104, new Vector3(-922, 0, 8)), HORN, 0.3));

    const screw = buildScrew("ScrewTail", CREAM, new Vector3(-115, -138, 25), new Vector3(0, -1, 0.08));
    parts.push(screw[0] ?? tail, screw[1] ?? tail);
    return s.at(s.group("PartTail", ...parts), { x: -430, y: 0, z: 620 });
}

// Smaller front leg with a handy little hand: origin at z = 380, foot at z = 0.
function buildFrontLeg(name: string, x: number, y: number, z: number): s.Part {
    const outward = y < 0 ? -1 : 1;
    const column = s.loft("Column", [
        s.station(-336, 238, 204, 6, 0, 2.35),
        s.station(-200, 210, 186, 0, 0, 2.35),
        s.station(-70, 230, 198, 0, 0, 2.4),
        s.station(28, 218, 190, 0, 0, 2.3),
    ]);
    paint(column, CYAN, 0.28);

    const cuff = limbCollar("AnkleCuff", 224, 30, -284, CYAN_LIGHT);
    const hipRing = limbCollar("HipRing", 232, 30, 4, CYAN_DARK);

    const foot = s.at(s.box("Foot", 300, 244, 108), { x: 30, z: -380 });
    s.soften(foot, 44, 30);
    paint(foot, CYAN, 0.28);

    const pad = s.at(s.cylinder("Pad", 228, 66), { z: 4 });
    s.fillet(pad, 17, "top");
    paint(pad, CYAN_LIGHT, 0.28);

    const parts: s.Part[] = [column, cuff, hipRing, foot, pad];
    for (const ty of [-72, 0, 72]) {
        parts.push(claw("Toe", 58, 90, new Vector3(168, ty, -330), HORN_TIP, -6));
    }
    const screw = buildScrew("Screw" + name, PINK, new Vector3(0, 0, 70), new Vector3(0, outward * 0.26, 0.966));
    parts.push(screw[0] ?? column, screw[1] ?? column);
    return s.at(s.group("Part" + name, ...parts), { x: x, y: y, z: z });
}

// Big strong hind leg: origin at z = 420, foot at z = 0. Carries a pink hex bolt for the wrench.
function buildHindLeg(name: string, x: number, y: number, z: number): s.Part {
    const outward = y < 0 ? -1 : 1;
    const column = s.loft("Column", [
        s.station(-376, 316, 260, 4, 0, 2.35),
        s.station(-225, 274, 236, 0, 0, 2.35),
        s.station(-80, 300, 252, 0, 0, 2.4),
        s.station(28, 280, 234, 0, 0, 2.3),
    ]);
    paint(column, CYAN, 0.28);

    const cuff = limbCollar("AnkleCuff", 292, 34, -312, CYAN_LIGHT);
    const hipRing = limbCollar("HipRing", 298, 32, 4, CYAN_DARK);

    const foot = s.at(s.box("Foot", 396, 312, 132), { x: 28, z: -420 });
    s.soften(foot, 54, 30);
    paint(foot, CYAN, 0.28);

    const pad = s.at(s.cylinder("Pad", 296, 74), { z: 4 });
    s.fillet(pad, 20, "top");
    paint(pad, CYAN_LIGHT, 0.28);

    const parts: s.Part[] = [column, cuff, hipRing, foot, pad];
    for (const ty of [-94, 0, 94]) {
        parts.push(claw("Toe", 68, 104, new Vector3(208, ty, -366), HORN_TIP, -6));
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
    const legFL = buildFrontLeg("LegFL", 235, -285, 380);
    const legFR = buildFrontLeg("LegFR", 235, 285, 380);
    const legBL = buildHindLeg("LegBL", -225, -285, 420);
    const legBR = buildHindLeg("LegBR", -225, 285, 420);
    const driver = buildDriver();
    const wrench = buildWrench();
    const rig = s.group("DinoRig", body, head, tail, legFL, legFR, legBL, legBR, driver, wrench);
    return rig.mesh;
}
