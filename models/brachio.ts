// Brachiosaurus toy: graceful long neck with cream throat stripe, smooth rounded friendly head
// with dome crest & rosy cheeks, sturdy elephant-like tapered legs with toenails, cream belly plate,
// and bold leaf-green collared dorsal plates along the back and tail.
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
    NAVY,
    NAVY_DEEP,
    NAVY_TRIM,
    PINK,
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
    // Narrower front-to-back than it is wide, so the four legs and their screws stand clear of the belly.
    const shell = s.loft("Shell", [
        s.station(330, 520, 356, -20, 0, 2.7),
        s.station(425, 722, 416, -20, 0, 2.85),
        s.station(565, 804, 436, -20, 0, 3.0),
        s.station(705, 744, 426, -10, 0, 2.95),
        s.station(815, 604, 386, 0, 0, 2.8),
        s.station(888, 444, 308, 10, 0, 2.7),
    ]);
    paint(shell, NAVY, 0.28);
    const parts: s.Part[] = [shell];

    // Warm cream belly plate
    parts.push(paint(ellipsoid("Belly", 680, 360, 236, new Vector3(-20, 0, 420)), BELLY, 0.34));

    // Subtle molded neck & tail socket rings tucked cleanly into the torso
    const frontRim = s.at(s.torus("FrontRim", 320, 28), { x: 335, y: 0, z: 695, ry: 72 });
    parts.push(paint(frontRim, NAVY_DEEP, 0.32));
    const backRim = s.at(s.torus("BackRim", 272, 28), { x: -348, y: 0, z: 625, ry: -82 });
    parts.push(paint(backRim, NAVY_DEEP, 0.32));

    // Cute dorsal scutes with leaf-green accents
    for (const b of scutes([[190, 0, 862, 180], [30, 0, 896, 206], [-122, 0, 864, 182]], NAVY_TRIM, CYAN_LIGHT)) {
        parts.push(b);
    }

    const screw = buildBolt("ScrewBody", CREAM, new Vector3(55, -216, 650), new Vector3(0, -1, 0.12));
    parts.push(screw[0] ?? shell, screw[1] ?? shell);
    return s.group("PartBody", ...parts);
}

function buildHead(): s.Part {
    const parts: s.Part[] = [];

    // Long graceful neck sweeping up and directly into the head center
    const neck = s.sweep("Neck", s.circle(344), openPath([
        new Vector3(-120, 0, -50),
        new Vector3(-68, 0, 14),
        new Vector3(4, 0, 118),
        new Vector3(82, 0, 224),
        new Vector3(154, 0, 326),
        new Vector3(224, 0, 412),
    ]), { scales: [[0, 1.06], [0.25, 0.9], [0.5, 0.76], [0.75, 0.65], [1, 0.58]] });
    paint(neck, NAVY, 0.28);
    parts.push(neck);

    // Cream throat/chest stripe sweeping up the front underside of the neck
    const throat = s.sweep("ThroatStripe", s.ellipse(148, 92), openPath([
        new Vector3(-20, 0, -28),
        new Vector3(44, 0, 62),
        new Vector3(114, 0, 160),
        new Vector3(182, 0, 258),
        new Vector3(242, 0, 348),
    ]), { scales: [[0, 1.0], [0.5, 0.8], [1, 0.6]] });
    paint(throat, BELLY, 0.36);
    parts.push(throat);

    // Smooth sculpted sauropod head (no boxy slabs!) seamlessly joined to the neck
    const skull = ellipsoid("Skull", 320, 248, 224, new Vector3(286, 0, 446));
    parts.push(paint(skull, NAVY, 0.28));
    // Friendly rounded snout
    const snout = ellipsoid("Snout", 224, 186, 146, new Vector3(414, 0, 422));
    parts.push(paint(snout, NAVY, 0.28));
    // Cream lower chin/smile base
    const chin = ellipsoid("Chin", 200, 148, 80, new Vector3(392, 0, 376));
    parts.push(paint(chin, BELLY, 0.34));
    // Gentle rounded forehead dome crest (classic Brachiosaurus silhouette!)
    const dome = ellipsoid("ForeheadDome", 174, 156, 148, new Vector3(256, 0, 526));
    parts.push(paint(dome, NAVY_TRIM, 0.28));

    for (const side of [-1, 1]) {
        parts.push(paint(ball("Nostril", 30, new Vector3(486, side * 52, 456)), INK, 0.35));
        for (const e of buildEye(side, new Vector3(308, side * 110, 466), 92, 52)) {
            parts.push(e);
        }
        parts.push(cheekBlush(side, new Vector3(386, 98, 408), 66, 40));
    }

    // Sweet leaf-green head crest studs along the dome & back of neck
    const crestDots: number[][] = [
        [210, 560, 74, 82, -16],
        [152, 492, 64, 72, -28],
        [102, 404, 56, 62, -36],
    ];
    for (const row of crestDots) {
        const x = row[0] ?? 0, z = row[1] ?? 0, dia = row[2] ?? 60, h = row[3] ?? 70, ry = row[4] ?? 0;
        const c = s.cone("Crest", dia, h, 20);
        s.fillet(c, 12, "top");
        paint(c, HORN, 0.3);
        s.at(c, { x: x, y: 0, z: z - h * 0.45, ry: ry });
        parts.push(c);
    }

    // Cream screw on the base of the neck, facing the camera
    const screw = buildScrew("ScrewHead", CREAM, new Vector3(20, -132, 140), new Vector3(0, -1, 0.1));
    parts.push(screw[0] ?? neck, screw[1] ?? neck);
    return s.at(s.group("PartHead", ...parts), { x: 430, y: 0, z: 700 });
}

function buildTail(): s.Part {
    const parts: s.Part[] = [];
    const tail = s.sweep("Tail", s.circle(324), openPath([
        new Vector3(70, 0, 40),
        new Vector3(-160, 0, 50),
        new Vector3(-400, 0, 12),
        new Vector3(-625, 0, 32),
        new Vector3(-808, 0, 108),
        new Vector3(-912, 0, 166),
    ]), { scales: [[0, 1.0], [0.25, 0.86], [0.5, 0.68], [0.7, 0.5], [0.88, 0.28], [1, 0.04]] });
    paint(tail, NAVY, 0.28);
    parts.push(tail);

    // Cream underside stripe along the tail base
    parts.push(paint(ellipsoid("TailBelly", 340, 196, 114, new Vector3(-185, 0, -50)), BELLY, 0.36));

    // Rounded leaf-green dorsal plates with collar rings along the tail
    const plates: number[][] = [
        [-180, 160, 142, 132, -20],
        [-362, 104, 118, 112, -26],
        [-534, 76, 94, 90, -32],
        [-696, 76, 72, 72, -38],
    ];
    for (const row of plates) {
        const x = row[0] ?? 0, z = row[1] ?? 0, dia = row[2] ?? 100, h = row[3] ?? 100, ry = row[4] ?? 0;
        const collar = s.at(s.torus("PlateCollar", dia * 0.9, 20), { x: x, y: 0, z: z + 8, ry: ry });
        parts.push(paint(collar, CYAN_DARK, 0.32));
        const plate = s.cone("Plate", dia, h, 18);
        s.fillet(plate, 12, "top");
        s.at(plate, { x: x, y: 0, z: z, ry: ry });
        paint(plate, HORN, 0.3);
        parts.push(plate);
    }

    const screw = buildScrew("ScrewTail", CREAM, new Vector3(-115, -138, 25), new Vector3(0, -1, 0.08));
    parts.push(screw[0] ?? tail, screw[1] ?? tail);
    return s.at(s.group("PartTail", ...parts), { x: -430, y: 0, z: 620 });
}

// Sturdy rounded elephant-like pillar leg with ankle cuff, hip socket collar & three cute toenails.
function buildLeg(name: string, x: number, y: number, z: number): s.Part {
    const outward = y < 0 ? -1 : 1;
    const column = s.loft("Column", [
        s.station(-370, 294, 248, 4, 0, 2.35),
        s.station(-220, 260, 224, 0, 0, 2.35),
        s.station(-80, 286, 242, 0, 0, 2.4),
        s.station(28, 268, 228, 0, 0, 2.3),
    ]);
    paint(column, CYAN, 0.28);

    const cuff = limbCollar("AnkleCuff", 252, 34, -304, CYAN_LIGHT);
    const hipRing = limbCollar("HipRing", 260, 32, 4, CYAN_DARK);

    const foot = s.at(s.box("Foot", 368, 294, 132), { x: 26, z: -420 });
    s.soften(foot, 54, 30);
    paint(foot, CYAN, 0.28);

    const pad = s.at(s.cylinder("Pad", 268, 74), { z: 4 });
    s.fillet(pad, 20, "top");
    paint(pad, CYAN_LIGHT, 0.28);

    const parts: s.Part[] = [column, cuff, hipRing, foot, pad];
    for (const ty of [-86, 0, 86]) {
        parts.push(claw("Toe", 64, 98, new Vector3(186, ty, -360), HORN_TIP, -6));
    }
    const screw = (name === "LegBL" || name === "LegBR" ? buildBolt : buildScrew)("Screw" + name, PINK, new Vector3(0, 0, 70), new Vector3(0, outward * 0.26, 0.966));
    parts.push(screw[0] ?? column, screw[1] ?? column);
    return s.at(s.group("Part" + name, ...parts), { x: x, y: y, z: z });
}

export default function bake(): Object3D {
    // 20 radial segments: about half the triangles of 32 with almost no visible difference on the toy shapes (phones benefit most).
    s.detail(20);
    const body = buildBody();
    const head = buildHead();
    const tail = buildTail();
    const legFL = buildLeg("LegFL", 235, -285, 420);
    const legFR = buildLeg("LegFR", 235, 285, 420);
    const legBL = buildLeg("LegBL", -225, -285, 420);
    const legBR = buildLeg("LegBR", -225, 285, 420);
    const driver = buildDriver();
    const wrench = buildWrench();
    const rig = s.group("DinoRig", body, head, tail, legFL, legFR, legBL, legBR, driver, wrench);
    return rig.mesh;
}
