// Pterodactyl toy: friendly flying reptile from the same toy family as the dinos.
// Navy body with cream belly and cyan dorsal scutes, big head with a long two-tone beak, glossy
// eyes, rosy cheeks and a swept-back coral-red Pteranodon crest, membrane wings with a lighter
// inner panel, arm spar, thumb claw and pink screws, plus a short pointed tail with a red tip.
// Uses the same rig layout as every dino: PartBody, PartHead, PartTail, PartLegFL/FR/BL/BR
// (LegFL/LegFR are the wings, LegBL/LegBR the little standing legs), Screw* groups, Screwdriver.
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
    scutes,
} from "./kit";

function buildBody(): s.Part {
    // Streamlined upright torso, narrower front-to-back than wide so the wing hubs and their
    // screws stand clearly proud of the sides.
    const shell = s.loft("Shell", [
        s.station(330, 500, 360, 10, 0, 2.7),
        s.station(430, 700, 420, 10, 0, 2.85),
        s.station(560, 780, 440, 0, 0, 3.0),
        s.station(700, 720, 410, -10, 0, 2.95),
        s.station(820, 580, 350, -20, 0, 2.8),
        s.station(910, 430, 290, -30, 0, 2.65),
    ]);
    paint(shell, NAVY, 0.28);
    const parts: s.Part[] = [shell];

    // Warm cream belly plate
    parts.push(paint(ellipsoid("Belly", 640, 360, 230, new Vector3(0, 0, 420)), BELLY, 0.34));

    // Molded neck & tail socket rings tucked into the torso
    const frontRim = s.at(s.torus("FrontRim", 290, 28), { x: 335, y: 0, z: 675, ry: 76 });
    parts.push(paint(frontRim, NAVY_DEEP, 0.32));
    const backRim = s.at(s.torus("BackRim", 300, 28), { x: -360, y: 0, z: 640, ry: -82 });
    parts.push(paint(backRim, NAVY_DEEP, 0.32));

    // Cute dorsal scutes along the spine
    const rows: number[][] = [
        [190, 0, 800, 90],
        [120, 0, 842, 112],
        [20, 0, 868, 128],
        [-90, 0, 858, 122],
        [-190, 0, 820, 100],
    ];
    for (const b of scutes(rows, NAVY_TRIM, CYAN_LIGHT)) {
        parts.push(b);
    }

    // Cream body screw on the belly, facing the camera
    const screw = buildBolt("ScrewBody", CREAM, new Vector3(40, -216, 650), new Vector3(0, -1, 0.12));
    parts.push(screw[0] ?? shell, screw[1] ?? shell);
    return s.group("PartBody", ...parts);
}

function buildHead(): s.Part {
    const parts: s.Part[] = [];

    // Short neck carrying the head forward
    const neck = s.sweep("Neck", s.circle(300), openPath([
        new Vector3(-160, 0, -60),
        new Vector3(-80, 0, -42),
        new Vector3(-10, 0, -24),
        new Vector3(60, 0, -4),
    ]), { scales: [[0, 1.08], [0.4, 0.95], [0.75, 0.86], [1, 0.8]] });
    paint(neck, NAVY, 0.28);
    parts.push(neck);

    // Rounded skull
    parts.push(paint(ellipsoid("Skull", 250, 212, 192, new Vector3(90, 0, 30)), NAVY, 0.28));

    // Long two-tone beak: bulbous green base sweeping to a slim rounded tip
    const beakUpper = s.sweep("BeakUpper", s.circle(176), openPath([
        new Vector3(150, 0, 26),
        new Vector3(300, 0, 14),
        new Vector3(450, 0, -6),
        new Vector3(560, 0, -24),
    ]), { scales: [[0, 1.0], [0.4, 0.8], [0.75, 0.52], [1, 0.16]] });
    paint(beakUpper, HORN, 0.28);
    parts.push(beakUpper);
    const beakLower = s.sweep("BeakLower", s.circle(134), openPath([
        new Vector3(130, 0, -30),
        new Vector3(270, 0, -40),
        new Vector3(400, 0, -47),
        new Vector3(496, 0, -54),
    ]), { scales: [[0, 1.0], [0.45, 0.8], [0.8, 0.5], [1, 0.14]] });
    paint(beakLower, HORN_TIP, 0.3);
    parts.push(beakLower);

    // Iconic swept-back Pteranodon crest with a coral-red finish, lighter top ridge and dark collar
    const crest = s.sweep("Crest", s.circle(196), openPath([
        new Vector3(48, 0, 112),
        new Vector3(-42, 0, 224),
        new Vector3(-165, 0, 326),
        new Vector3(-310, 0, 392),
        new Vector3(-440, 0, 424),
    ]), { scales: [[0, 1.0], [0.3, 0.92], [0.6, 0.72], [0.85, 0.44], [1, 0.1]] });
    paint(crest, RED, 0.28);
    parts.push(crest);
    const crestCollar = s.at(s.torus("CrestCollar", 184, 26), { x: 30, y: 0, z: 132, ry: 48 });
    parts.push(paint(crestCollar, RED_DARK, 0.34));

    for (const side of [-1, 1]) {
        parts.push(paint(ball("Nostril", 22, new Vector3(322, side * 24, 62)), INK, 0.35));
        for (const e of buildEye(side, new Vector3(140, side * 100, 70), 84, 46)) {
            parts.push(e);
        }
        parts.push(paint(ellipsoid("Brow", 98, 46, 30, new Vector3(136, side * 92, 104)), NAVY_TRIM, 0.3));
        parts.push(cheekBlush(side, new Vector3(196, 92, 18), 54, 32));
    }

    // Cream screw on the side of the neck, well clear of the eye
    const screw = buildScrew("ScrewHead", CREAM, new Vector3(-40, -140, 24), new Vector3(0, -1, 0.1));
    parts.push(screw[0] ?? neck, screw[1] ?? neck);
    return s.at(s.group("PartHead", ...parts), { x: 430, y: 0, z: 700 });
}

function buildTail(): s.Part {
    const parts: s.Part[] = [];
    const tail = s.sweep("Tail", s.circle(330), openPath([
        new Vector3(90, 0, 40),
        new Vector3(-40, 0, 50),
        new Vector3(-180, 0, 32),
        new Vector3(-310, 0, 46),
        new Vector3(-400, 0, 80),
    ]), { scales: [[0, 1.0], [0.3, 0.84], [0.6, 0.66], [0.85, 0.44], [1, 0.12]] });
    paint(tail, NAVY, 0.28);
    parts.push(tail);

    // Cream underside at the tail base
    parts.push(paint(ellipsoid("TailBelly", 310, 176, 104, new Vector3(-130, 0, -8)), BELLY, 0.36));

    // Little dorsal scutes
    const rows: number[][] = [
        [-120, 0, 136, 76],
        [-232, 0, 112, 60],
    ];
    for (const b of scutes(rows, NAVY_TRIM, CYAN_LIGHT)) {
        parts.push(b);
    }

    // Coral-red leaf tip with a dark collar
    const tipCollar = s.at(s.torus("TipCollar", 126, 24), { x: -362, y: 0, z: 62, ry: -74 });
    parts.push(paint(tipCollar, RED_DARK, 0.34));
    parts.push(paint(ellipsoid("TailTip", 130, 80, 168, new Vector3(-414, 0, 92)), RED, 0.28));

    const screw = buildScrew("ScrewTail", CREAM, new Vector3(-115, -132, 22), new Vector3(0, -1, 0.08));
    parts.push(screw[0] ?? tail, screw[1] ?? tail);
    return s.at(s.group("PartTail", ...parts), { x: -430, y: 0, z: 620 });
}

// One big membrane wing. The node origin is the round shoulder hub; the wing sweeps out along
// the limb's outward side (-Y for LegFL on the camera side, +Y for LegFR on the far side) and
// back toward the tail. The hub carries the pink screw on top.
function buildWing(name: string, x: number, y: number, z: number): s.Part {
    const o = y < 0 ? -1 : 1;

    // Chunky molded outer membrane (cyan) sweeping OUTWARD (+y * o, aligned with WingArm!)
    // Inner trailing edge curves cleanly ahead of the hind leg so the wing never clips it.
    const outline = s.poly([
        new Vector2(104, -15 * o),
        new Vector2(126, 95 * o),
        new Vector2(102, 275 * o),
        new Vector2(26, 480 * o),
        new Vector2(-108, 690 * o),
        new Vector2(-248, 560 * o),
        new Vector2(-295, 365 * o),
        new Vector2(-238, 195 * o),
        new Vector2(-140, 75 * o),
        new Vector2(-65, -10 * o),
    ], 36);
    const membrane = s.extrude("Membrane", outline, 96, { both: true });
    s.soften(membrane, 28, 30);
    s.at(membrane, { z: 8 });
    paint(membrane, CYAN, 0.28);

    // Lighter inner panel poking proudly out of both faces for a chunky two-tone plastic wing
    const innerOutline = s.poly([
        new Vector2(50, 58 * o),
        new Vector2(40, 245 * o),
        new Vector2(-18, 430 * o),
        new Vector2(-96, 580 * o),
        new Vector2(-194, 470 * o),
        new Vector2(-224, 305 * o),
        new Vector2(-162, 160 * o),
        new Vector2(-64, 52 * o),
    ], 24);
    const inner = s.extrude("MembraneInset", innerOutline, 114, { both: true });
    s.soften(inner, 22, 30);
    s.at(inner, { z: 8 });
    paint(inner, CYAN_LIGHT, 0.26);

    // Chunky rounded navy-trim arm spar running along the leading edge
    const arm = s.sweep("WingArm", s.circle(146), openPath([
        new Vector3(44, 0, 52),
        new Vector3(94, o * 125, 58),
        new Vector3(82, o * 300, 60),
        new Vector3(4, o * 490, 54),
        new Vector3(-106, o * 672, 42),
    ]), { scales: [[0, 1.0], [0.3, 0.86], [0.6, 0.66], [0.85, 0.42], [1, 0.2]] });
    paint(arm, NAVY_TRIM, 0.28);

    // Two sculpted wing finger ribs fanning back from the wrist for tactile toy depth
    const ribA = s.sweep("WingRibA", s.circle(76), openPath([
        new Vector3(82, o * 270, 56),
        new Vector3(-84, o * 365, 48),
        new Vector3(-254, o * 365, 36),
    ]), { scales: [[0, 0.92], [0.5, 0.74], [1, 0.26]] });
    paint(ribA, NAVY_TRIM, 0.3);

    const ribB = s.sweep("WingRibB", s.circle(68), openPath([
        new Vector3(82, o * 270, 54),
        new Vector3(-85, o * 235, 46),
        new Vector3(-218, o * 210, 34),
    ]), { scales: [[0, 0.88], [0.5, 0.7], [1, 0.24]] });
    paint(ribB, NAVY_TRIM, 0.3);

    // Little ivory thumb claw on the wrist
    const thumb = claw("ThumbClaw", 58, 102, new Vector3(78, o * 220, 68), HORN_TIP, -18 * o);

    // Round shoulder hub with a light rim collar and the big pink screw sitting proudly on top
    const hub = ellipsoid("Hub", 252, 252, 134, new Vector3(0, 0, 18));
    paint(hub, CYAN_DARK, 0.3);
    const hubRim = limbCollar("HubRim", 242, 28, 66, CYAN_LIGHT);
    const screw = buildScrew("Screw" + name, PINK, new Vector3(0, 0, 82), new Vector3(0, o * 0.26, 0.966));
    const body = s.group("Part" + name, membrane, inner, arm, ribA, ribB, thumb, hub, hubRim, screw[0] ?? hub, screw[1] ?? hub);
    return s.at(body, { x: x, y: y, z: z });
}

// Slim little standing leg (length 420, foot at z = 0 when the node sits at z = 420).
function buildHindLeg(name: string, x: number, y: number, z: number): s.Part {
    const o = y < 0 ? -1 : 1;
    const column = s.loft("Column", [
        s.station(-376, 270, 224, 4, 0, 2.35),
        s.station(-225, 242, 204, 0, 0, 2.35),
        s.station(-80, 262, 220, 0, 0, 2.4),
        s.station(28, 246, 206, 0, 0, 2.3),
    ]);
    paint(column, CYAN, 0.28);

    const cuff = limbCollar("AnkleCuff", 252, 30, -310, CYAN_LIGHT);
    const hipRing = limbCollar("HipRing", 258, 28, 4, CYAN_DARK);

    const foot = s.at(s.box("Foot", 340, 262, 120), { x: 26, z: -420 });
    s.soften(foot, 46, 30);
    paint(foot, CYAN, 0.28);

    const pad = s.at(s.cylinder("Pad", 240, 70), { z: 4 });
    s.fillet(pad, 18, "top");
    paint(pad, CYAN_LIGHT, 0.28);

    const parts: s.Part[] = [column, cuff, hipRing, foot, pad];
    for (const ty of [-78, 0, 78]) {
        parts.push(claw("Toe", 58, 90, new Vector3(176, ty, -356), HORN_TIP, -6));
    }
    const screw = buildBolt("Screw" + name, PINK, new Vector3(0, 0, 70), new Vector3(0, o * 0.26, 0.966));
    parts.push(screw[0] ?? column, screw[1] ?? column);
    return s.at(s.group("Part" + name, ...parts), { x: x, y: y, z: z });
}

export default function bake(): Object3D {
    // 20 radial segments: about half the triangles of 32 with almost no visible difference on the toy shapes (phones benefit most).
    s.detail(20);
    const body = buildBody();
    const head = buildHead();
    const tail = buildTail();
    const wingL = buildWing("LegFL", 235, -315, 440);
    const wingR = buildWing("LegFR", 235, 315, 440);
    const legBL = buildHindLeg("LegBL", -225, -290, 420);
    const legBR = buildHindLeg("LegBR", -225, 290, 420);
    const driver = buildDriver();
    const wrench = buildWrench();
    const rig = s.group("DinoRig", body, head, tail, wingL, wingR, legBL, legBR, driver, wrench);
    return rig.mesh;
}
