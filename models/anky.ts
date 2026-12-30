// Ankylosaurus toy: low, wide, tank-like navy body covered in two-tone green/cyan armor bumps
// and chunky shoulder & flank spikes, a friendly armoured head with little brow horns, four
// stubby cyan legs, and a heavy bone-club tail with red-accented knobs. Same rig layout, palette
// and tools (Screwdriver + Wrench) as the other toy dinos.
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

// An armored spike with a dark collar, pointing along +Z then tilted (rx, ry) at (x, y, z).
function armorSpike(name: string, dia: number, len: number, x: number, y: number, z: number, rx: number, ry: number, color: number = HORN_TIP, collarColor: number = HORN): s.Part[] {
    const collar = s.torus(name + "Collar", dia * 0.95, dia * 0.26);
    s.at(collar, { x: x, y: y, z: z, rx: rx, ry: ry });
    const spike = s.cone(name, dia, len, 18);
    s.fillet(spike, dia * 0.1, "top");
    s.at(spike, { x: x, y: y, z: z, rx: rx, ry: ry });
    return [paint(collar, collarColor, 0.32), paint(spike, color, 0.3)];
}

function buildBody(): s.Part {
    // Low, broad dome: deliberately narrower in depth than width so the legs and their bolts
    // stand proud of the belly and stay visible from the front camera.
    const shell = s.loft("Shell", [
        s.station(325, 610, 400, 10, 0, 3.0),
        s.station(400, 800, 444, 0, 0, 3.3),
        s.station(500, 876, 462, -10, 0, 3.45),
        s.station(600, 816, 436, -20, 0, 3.3),
        s.station(680, 620, 360, -26, 0, 2.9),
        s.station(735, 380, 260, -30, 0, 2.6),
    ]);
    paint(shell, NAVY, 0.28);
    const parts: s.Part[] = [shell];

    parts.push(paint(ellipsoid("Belly", 740, 384, 220, new Vector3(-12, 0, 330)), BELLY, 0.34));

    const frontRim = s.at(s.torus("FrontRim", 280, 28), { x: 352, y: 0, z: 656, ry: 78 });
    parts.push(paint(frontRim, NAVY_DEEP, 0.32));
    const backRim = s.at(s.torus("BackRim", 312, 28), { x: -372, y: 0, z: 640, ry: -82 });
    parts.push(paint(backRim, NAVY_DEEP, 0.32));

    // Rows of chunky armor plates: a tall centre ridge flanked by two lower rows of two-tone bumps.
    const rows: number[][] = [
        [200, 0, 706, 112],
        [92, 0, 742, 140],
        [-28, 0, 752, 152],
        [-148, 0, 738, 146],
        [-268, 0, 694, 128],
        [-368, 0, 636, 104],
        [150, -190, 648, 112],
        [20, -200, 684, 132],
        [-110, -198, 686, 130],
        [-240, -186, 648, 116],
        [-348, -160, 588, 98],
        [150, 190, 648, 112],
        [20, 200, 684, 132],
        [-110, 198, 686, 130],
        [-240, 186, 648, 116],
        [-348, 160, 588, 98],
    ];
    for (const p of scutes(rows, HORN, CYAN_DARK)) {
        parts.push(p);
    }

    // Red-tipped little knobs on the largest centre plates for a playful accent
    parts.push(paint(ball("RidgeKnob", 62, new Vector3(-28, 0, 762)), RED, 0.28));
    parts.push(paint(ball("RidgeKnob", 52, new Vector3(-148, 0, 748)), RED, 0.28));
    parts.push(paint(ball("RidgeKnob", 50, new Vector3(92, 0, 752)), RED, 0.28));

    // Chunky shoulder and flank spikes on both sides
    const spikes: number[][] = [
        [255, 330, 520, -62],
        [112, 352, 548, -74],
        [-40, 356, 540, -80],
        [-196, 338, 504, -72],
        [-330, 292, 448, -58],
    ];
    for (const row of spikes) {
        const x = row[0] ?? 0, y = row[1] ?? 0, z = row[2] ?? 0, tilt = row[3] ?? -70;
        for (const side of [-1, 1]) {
            for (const sp of armorSpike("FlankSpike", 92, 150, x, side * y, z, side * tilt, 0, HORN_TIP, HORN)) {
                parts.push(sp);
            }
        }
    }

    // Cream hex bolt on the belly (tightened with the wrench)
    const screw = buildBolt("ScrewBody", CREAM, new Vector3(55, -228, 560), new Vector3(0, -1, 0.12));
    parts.push(screw[0] ?? shell, screw[1] ?? shell);
    return s.group("PartBody", ...parts);
}

function buildHead(): s.Part {
    const parts: s.Part[] = [];

    // Short thick neck
    const neck = s.sweep("Neck", s.circle(330), openPath([
        new Vector3(-150, 0, -60),
        new Vector3(-60, 0, -44),
        new Vector3(40, 0, -26),
        new Vector3(130, 0, -6),
        new Vector3(210, 0, 12),
    ]), { scales: [[0, 1.08], [0.25, 1.0], [0.5, 0.9], [0.75, 0.8], [1, 0.72]] });
    paint(neck, NAVY, 0.28);
    parts.push(neck);

    // Wide, low armoured skull with a blunt beak snout
    parts.push(paint(ellipsoid("Skull", 310, 252, 198, new Vector3(330, 0, 34)), NAVY, 0.28));
    parts.push(paint(ellipsoid("Snout", 208, 196, 136, new Vector3(470, 0, 12)), NAVY, 0.28));
    parts.push(paint(ellipsoid("Chin", 184, 160, 66, new Vector3(458, 0, -30)), BELLY, 0.34));
    parts.push(paint(ellipsoid("Mouth", 152, 150, 24, new Vector3(476, 0, -8)), MOUTH, 0.62));

    // Extra armor plates on the brow
    parts.push(paint(ellipsoid("BrowPlate", 130, 190, 70, new Vector3(300, 0, 132)), HORN, 0.3));
    parts.push(paint(ellipsoid("BrowPlateLow", 90, 130, 54, new Vector3(238, 0, 118)), CYAN, 0.3));

    for (const side of [-1, 1]) {
        parts.push(paint(ball("Nostril", 26, new Vector3(528, side * 46, 44)), INK, 0.35));
        for (const e of buildEye(side, new Vector3(372, side * 112, 72), 82, 46)) {
            parts.push(e);
        }
        parts.push(paint(ellipsoid("Brow", 96, 46, 28, new Vector3(368, side * 102, 104)), NAVY_TRIM, 0.3));
        parts.push(cheekBlush(side, new Vector3(432, 108, 2), 58, 34));
        // Chunky green cheek horn and a small brow horn on each side
        for (const sp of armorSpike("CheekHorn", 84, 140, 318, side * 118, -18, side * 96, 0, HORN_TIP, HORN)) {
            parts.push(sp);
        }
        for (const sp of armorSpike("BrowHorn", 70, 104, 300, side * 96, 150, side * 28, side * -14, RED, RED_DARK)) {
            parts.push(sp);
        }
    }

    // Cream cross screw on the neck (screwdriver)
    const screw = buildScrew("ScrewHead", CREAM, new Vector3(26, -150, -14), new Vector3(0, -1, 0.1));
    parts.push(screw[0] ?? neck, screw[1] ?? neck);
    return s.at(s.group("PartHead", ...parts), { x: 430, y: 0, z: 700 });
}

function buildTail(): s.Part {
    const parts: s.Part[] = [];
    const tail = s.sweep("Tail", s.circle(330), openPath([
        new Vector3(80, 0, 34),
        new Vector3(-140, 0, 48),
        new Vector3(-340, 0, 30),
        new Vector3(-520, 0, 14),
        new Vector3(-640, 0, 34),
    ]), { scales: [[0, 1.0], [0.25, 0.88], [0.5, 0.72], [0.75, 0.56], [1, 0.44]] });
    paint(tail, NAVY, 0.28);
    parts.push(tail);

    parts.push(paint(ellipsoid("TailBelly", 320, 190, 100, new Vector3(-160, 0, -30)), BELLY, 0.36));

    // Low armor bumps along the top of the tail
    const bumps: number[][] = [
        [-70, 0, 158, 92],
        [-190, 0, 142, 86],
        [-310, 0, 118, 78],
        [-420, 0, 102, 70],
    ];
    for (const p of scutes(bumps, HORN, CYAN_DARK)) {
        parts.push(p);
    }

    // Heavy bone club at the tail end: big navy ball studded with green knobs and red-tipped spikes
    parts.push(paint(ball("Club", 370, new Vector3(-760, 0, 46)), NAVY, 0.28));
    parts.push(paint(s.at(s.torus("ClubBand", 356, 44), { x: -760, y: 0, z: 46, ry: 90 }), CYAN_DARK, 0.34));
    const clubKnobs: number[][] = [
        [-760, 0, 226, 112],
        [-690, 0, 190, 82],
        [-830, 0, 190, 82],
        [-760, -152, 150, 86],
        [-760, 152, 150, 86],
        [-690, -130, 150, 74],
        [-690, 130, 150, 74],
        [-830, -130, 150, 74],
        [-830, 130, 150, 74],
    ];
    for (const p of scutes(clubKnobs, HORN_TIP, CYAN_DARK)) {
        parts.push(p);
    }
    const clubSpikes: number[][] = [
        [-760, 0, 230, 0, 20],
        [-760, -180, 46, -84, 0],
        [-760, 180, 46, 84, 0],
        [-900, 0, 46, 0, -84],
    ];
    for (const row of clubSpikes) {
        const x = row[0] ?? 0, y = row[1] ?? 0, z = row[2] ?? 0, rx = row[3] ?? 0, ry = row[4] ?? 0;
        for (const sp of armorSpike("ClubSpike", 96, 150, x, y, z, rx, ry, RED, RED_DARK)) {
            parts.push(sp);
        }
    }

    // Cream cross screw on the side of the tail
    const screw = buildScrew("ScrewTail", CREAM, new Vector3(-115, -150, 25), new Vector3(0, -1, 0.08));
    parts.push(screw[0] ?? tail, screw[1] ?? tail);
    return s.at(s.group("PartTail", ...parts), { x: -430, y: 0, z: 620 });
}

// Stubby, sturdy leg: origin at z = 380, foot at z = 0. Hind legs carry hex bolts, front cross screws.
function buildLeg(name: string, x: number, y: number, z: number): s.Part {
    const outward = y < 0 ? -1 : 1;
    const back = name === "LegBL" || name === "LegBR";
    const column = s.loft("Column", [
        s.station(-336, 322, 276, 4, 0, 2.4),
        s.station(-196, 290, 248, 0, 0, 2.4),
        s.station(-70, 310, 262, 0, 0, 2.45),
        s.station(28, 292, 244, 0, 0, 2.35),
    ]);
    paint(column, CYAN, 0.28);

    const cuff = limbCollar("AnkleCuff", 300, 34, -280, CYAN_LIGHT);
    const hipRing = limbCollar("HipRing", 306, 32, 4, CYAN_DARK);

    const foot = s.at(s.box("Foot", 372, 304, 124), { x: 26, z: -380 });
    s.soften(foot, 50, 30);
    paint(foot, CYAN, 0.28);

    const pad = s.at(s.cylinder("Pad", 280, 72), { z: 4 });
    s.fillet(pad, 18, "top");
    paint(pad, CYAN_LIGHT, 0.28);

    const parts: s.Part[] = [column, cuff, hipRing, foot, pad];
    for (const ty of [-92, 0, 92]) {
        parts.push(claw("Toe", 64, 100, new Vector3(196, ty, -330), HORN_TIP, -6));
    }
    // Armored bands around the ankle for a tanky ankylosaur look
    const guard = s.at(s.torus("LegGuard", 330, 44), { z: -230 });
    parts.push(paint(guard, HORN, 0.3));
    // Screws sit on the upper outer flank of each leg, tilted outward so the shell and flank spikes never cover them.
    const screw = (back ? buildBolt : buildScrew)("Screw" + name, PINK, new Vector3(0, outward * 72, 58), new Vector3(0, outward * 0.82, 0.572));
    parts.push(screw[0] ?? column, screw[1] ?? column);
    return s.at(s.group("Part" + name, ...parts), { x: x, y: y, z: z });
}

export default function bake(): Object3D {
    // 20 radial segments: about half the triangles of 32 with almost no visible difference on the toy shapes (phones benefit most).
    s.detail(20);
    const body = buildBody();
    const head = buildHead();
    const tail = buildTail();
    // Spread the legs outboard of the shell rim so the leg-top screws stay visible from the build camera at any yaw.
    const legFL = buildLeg("LegFL", 240, -352, 380);
    const legFR = buildLeg("LegFR", 240, 352, 380);
    const legBL = buildLeg("LegBL", -230, -352, 380);
    const legBR = buildLeg("LegBR", -230, 352, 380);
    const driver = buildDriver();
    const wrench = buildWrench();
    const rig = s.group("DinoRig", body, head, tail, legFL, legFR, legBL, legBR, driver, wrench);
    return rig.mesh;
}
