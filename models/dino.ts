// Triceratops toy: chunky take-apart family with sculpted belly plate, frill with scalloped horn studs,
// collared brow horns, rosy cheeks, glossy eyes, tapered sturdy legs with toenails, and bold dorsal scutes.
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
    // Richer rounded barrel shell — still narrower front-to-back than wide so leg screws stand proud!
    const shell = s.loft("Shell", [
        s.station(300, 560, 340, 10, 0, 2.7),
        s.station(385, 760, 456, 8, 0, 2.85),
        s.station(525, 864, 514, 0, 0, 3.0),
        s.station(685, 854, 512, -10, 0, 3.0),
        s.station(805, 722, 444, -28, 0, 2.85),
        s.station(878, 520, 326, -46, 0, 2.7),
    ]);
    paint(shell, NAVY, 0.28);
    const parts: s.Part[] = [shell];

    // Warm cream belly plate underneath for charming two-tone toy breakup
    const belly = ellipsoid("Belly", 760, 430, 250, new Vector3(0, 0, 395));
    parts.push(paint(belly, BELLY, 0.34));

    // Subtle molded neck/tail socket rings tucked cleanly into the torso ends
    const frontRim = s.at(s.torus("FrontRim", 315, 28), { x: 355, y: 0, z: 685, ry: 82 });
    parts.push(paint(frontRim, NAVY_DEEP, 0.32));
    const backRim = s.at(s.torus("BackRim", 285, 28), { x: -355, y: 0, z: 625, ry: -82 });
    parts.push(paint(backRim, NAVY_DEEP, 0.32));

    // Layered dorsal scutes along the spine with cyan collar rims
    const backScutes: number[][] = [
        [215, 0, 862, 186],
        [62, 0, 898, 214],
        [-98, 0, 872, 192],
    ];
    for (const b of scutes(backScutes, NAVY_TRIM, CYAN_LIGHT)) {
        parts.push(b);
    }

    // Cream screw on the near side facing camera
    const screw = buildBolt("ScrewBody", CREAM, new Vector3(75, -256, 645), new Vector3(0, -1, 0.12));
    parts.push(screw[0] ?? shell, screw[1] ?? shell);
    return s.group("PartBody", ...parts);
}

function buildHead(): s.Part {
    const parts: s.Part[] = [];

    // Sculpted chunky skull silhouette
    const outline = s.poly([
        new Vector2(-70, -72),
        new Vector2(60, -124),
        new Vector2(250, -138),
        new Vector2(394, -106),
        new Vector2(482, -52),
        new Vector2(492, 40),
        new Vector2(422, 92),
        new Vector2(302, 128),
        new Vector2(150, 222),
        new Vector2(18, 240),
        new Vector2(-72, 152),
        new Vector2(-102, 40),
    ], 38);
    const skull = s.extrude("Skull", outline, 304, { both: true });
    s.at(skull, { rx: 90 });
    s.soften(skull, 36, 32);
    paint(skull, NAVY, 0.28);
    parts.push(skull);

    // Cream under-chin jaw accent
    const chin = ellipsoid("Chin", 340, 240, 96, new Vector3(235, 0, -90));
    parts.push(paint(chin, BELLY, 0.34));

    // Sculpted frill fan with raised layered face & scalloped horn rim studs
    const frill = s.cylinder("Frill", 564, 92);
    s.soften(frill, 36, 30);
    s.scaleAxes(frill, new Vector3(1.2, 1.02, 1.0));
    s.at(frill, { z: -46 });
    s.at(frill, { x: -12, y: 0, z: 176, ry: 72 });
    paint(frill, NAVY_TRIM, 0.3);
    parts.push(frill);

    // Decorative cyan inner arch band across the frill face
    const frillInner = s.cylinder("FrillInner", 420, 48);
    s.soften(frillInner, 20, 30);
    s.scaleAxes(frillInner, new Vector3(1.18, 1.0, 1.0));
    s.at(frillInner, { z: -24 });
    s.at(frillInner, { x: 18, y: 0, z: 184, ry: 72 });
    paint(frillInner, CYAN, 0.32);
    parts.push(frillInner);

    // Scalloped crown studs around the frill rim (alternating horn-gold & navy-trim)
    const axisU = new Vector3(Math.cos((72 * Math.PI) / 180), 0, -Math.sin((72 * Math.PI) / 180));
    const axisN = new Vector3(Math.sin((72 * Math.PI) / 180), 0, Math.cos((72 * Math.PI) / 180));
    const center = new Vector3(-12, 0, 176);
    const rimAngles: number[] = [116, 138, 160, 180, 200, 222, 244];
    for (let i = 0; i < rimAngles.length; i++) {
        const deg = rimAngles[i] ?? 180;
        const a = (deg * Math.PI) / 180;
        const p = center.clone()
            .addScaledVector(axisU, 336 * Math.cos(a))
            .addScaledVector(axisN, 14);
        p.y = 286 * Math.sin(a);
        const col = i % 2 === 0 ? HORN : CYAN_LIGHT;
        const sz = i === 3 ? 96 : 82;
        parts.push(paint(ball("Stud", sz, p), col, 0.3));
    }

    // Little decorative painted polka dots on the frill face
    for (const side of [-1, 1]) {
        const dp = center.clone()
            .addScaledVector(axisU, -195)
            .addScaledVector(axisN, 48);
        dp.y = side * 126;
        parts.push(paint(ball("FrillDot", 58, dp), HORN_TIP, 0.32));
    }

    // Green sculpted beak cap on the snout
    const beakOutline = s.poly([
        new Vector2(412, -104),
        new Vector2(502, -88),
        new Vector2(544, -14),
        new Vector2(516, 48),
        new Vector2(472, 50),
        new Vector2(452, -8),
        new Vector2(430, -54),
    ], 22);
    const beak = s.extrude("Beak", beakOutline, 198, { both: true });
    s.at(beak, { rx: 90 });
    s.soften(beak, 20, 32);
    paint(beak, HORN, 0.32);
    parts.push(beak);

    // Cute nostril dimples on snout sides
    for (const side of [-1, 1]) {
        parts.push(paint(ball("Nostril", 32, new Vector3(448, side * 98, 72)), INK, 0.35));
    }

    // Two big sweeping brow horns with molded collar bases
    for (const side of [-1, 1]) {
        const horn = s.wire("Horn", openPath([
            new Vector3(140, side * 102, 202),
            new Vector3(252, side * 120, 322),
            new Vector3(394, side * 142, 442),
            new Vector3(548, side * 160, 550),
        ]), { diameters: [[0, 152], [0.42, 108], [0.78, 62], [1, 16]], tip: "round" });
        paint(horn, HORN, 0.3);
        parts.push(horn);

        // Collar ring hugging the horn root + warm ivory tip cap
        const hCollar = s.at(s.torus("HornCollar", 142, 30), { x: 156, y: side * 106, z: 218, ry: 44 });
        parts.push(paint(hCollar, NAVY_DEEP, 0.32));
        const hTip = s.wire("HornTip", openPath([
            new Vector3(448, side * 149, 480),
            new Vector3(552, side * 161, 553),
        ]), { diameters: [[0, 62], [1, 18]], tip: "round" });
        parts.push(paint(hTip, HORN_TIP, 0.24));
    }

    // Small sculpted nose horn with collar
    const nose = s.wire("NoseHorn", openPath([
        new Vector3(300, 0, 108),
        new Vector3(334, 0, 172),
        new Vector3(384, 0, 256),
    ]), { diameters: [[0, 100], [0.5, 64], [1, 14]], tip: "round" });
    paint(nose, HORN, 0.3);
    parts.push(nose);
    const nCollar = s.at(s.torus("NoseCollar", 92, 24), { x: 306, y: 0, z: 120, ry: 28 });
    parts.push(paint(nCollar, NAVY_DEEP, 0.32));

    // Glossy eyes, soft brows & rosy cheeks
    for (const side of [-1, 1]) {
        for (const e of buildEye(side, new Vector3(244, side * 148, 128), 96, 54)) {
            parts.push(e);
        }
        parts.push(cheekBlush(side, new Vector3(322, 148, 38), 72, 44));
    }

    // Cream head screw (keeps clear of the eye!)
    const screw = buildScrew("ScrewHead", CREAM, new Vector3(72, -152, 50), new Vector3(0, -1, 0.12));
    parts.push(screw[0] ?? skull, screw[1] ?? skull);
    return s.at(s.group("PartHead", ...parts), { x: 430, y: 0, z: 700 });
}

function buildTail(): s.Part {
    const parts: s.Part[] = [];
    const tail = s.sweep("Tail", s.circle(336), openPath([
        new Vector3(60, 0, 20),
        new Vector3(-150, 0, 26),
        new Vector3(-360, 0, 2),
        new Vector3(-545, 0, 32),
        new Vector3(-675, 0, 120),
    ]), { scales: [[0, 1.0], [0.3, 0.87], [0.6, 0.65], [0.84, 0.42], [1, 0.04]] });
    paint(tail, NAVY, 0.28);
    parts.push(tail);

    // Cream underside belly stripe following the tail base
    const stripe = ellipsoid("TailBelly", 320, 200, 120, new Vector3(-175, 0, -68));
    parts.push(paint(stripe, BELLY, 0.36));

    // Rounded coral-red dorsal fin spikes with dark-red collar rings
    const spikes: number[][] = [
        [-168, 148, 122, 152, -18],
        [-332, 114, 104, 130, -24],
        [-476, 92, 84, 106, -30],
    ];
    for (const row of spikes) {
        const x = row[0] ?? 0, z = row[1] ?? 0, dia = row[2] ?? 100, h = row[3] ?? 120, ry = row[4] ?? 0;
        const collar = s.at(s.torus("SpikeCollar", dia * 0.92, 22), { x: x, y: 0, z: z + 8, ry: ry });
        parts.push(paint(collar, RED_DARK, 0.34));
        const spike = s.cone("Spike", dia, h, 18);
        s.fillet(spike, 10, "top");
        s.at(spike, { x: x, y: 0, z: z, ry: ry });
        paint(spike, RED, 0.28);
        parts.push(spike);
    }

    const screw = buildScrew("ScrewTail", CREAM, new Vector3(-105, -142, 20), new Vector3(0, -1, 0.08));
    parts.push(screw[0] ?? tail, screw[1] ?? tail);
    return s.at(s.group("PartTail", ...parts), { x: -430, y: 0, z: 620 });
}

function buildLeg(name: string, x: number, y: number, z: number): s.Part {
    const outward = y < 0 ? -1 : 1;

    // Tapered organic chunky toy leg instead of a flat rectangular box
    const column = s.loft("Column", [
        s.station(-370, 265, 220, 4, 0, 2.4),
        s.station(-240, 232, 198, 2, 0, 2.4),
        s.station(-90, 262, 220, 0, 0, 2.45),
        s.station(26, 250, 212, 0, 0, 2.3),
    ]);
    paint(column, CYAN, 0.28);

    // Molded knee/ankle cuff accent ring
    const cuff = limbCollar("AnkleCuff", 224, 34, -305, CYAN_LIGHT);
    // Molded upper shoulder/hip cap ring
    const hipRing = limbCollar("HipRing", 242, 32, 6, CYAN_DARK);

    // Rounded sturdy foot with cute cream toe claws
    const foot = s.at(s.box("Foot", 322, 262, 118), { x: 34, z: -420 });
    s.soften(foot, 48, 30);
    paint(foot, CYAN, 0.28);

    // Top socket pad where the pink screw nests
    const pad = s.at(s.cylinder("Pad", 240, 74), { z: 4 });
    s.fillet(pad, 20, "top");
    paint(pad, CYAN_LIGHT, 0.28);

    const parts: s.Part[] = [column, cuff, hipRing, foot, pad];
    for (const ty of [-72, 0, 72]) {
        parts.push(claw("Toe", 60, 88, new Vector3(178, ty, -366), HORN_TIP, -6));
    }

    const screw = (name === "LegBL" || name === "LegBR" ? buildBolt : buildScrew)("Screw" + name, PINK, new Vector3(0, 0, 75), new Vector3(0, outward * 0.26, 0.966));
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
