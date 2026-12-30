// T-Rex toy: rounder sculpted skull with prominent brow ridges, clear eye placement (no screw overlap!),
// darker mouth cavity with tongue & ivory teeth, rosy cheeks, muscular hind legs with 3 claws,
// cute curved tiny arms, cream belly plate, and bold collared dorsal ridges.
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
    TONGUE,
    TOOTH,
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
    slab,
    teethRow,
} from "./kit";

function buildBody(): s.Part {
    // Slimmer front-to-back than it is wide, so legs and tiny arms sit clearly proud of the belly.
    const shell = s.loft("Shell", [
        s.station(330, 500, 412, -10, 0, 2.7),
        s.station(425, 712, 444, 0, 0, 2.85),
        s.station(565, 834, 474, 10, 0, 3.0),
        s.station(715, 796, 464, 20, 0, 3.0),
        s.station(845, 646, 404, 30, 0, 2.85),
        s.station(934, 444, 316, 40, 0, 2.7),
    ]);
    paint(shell, NAVY, 0.28);
    const parts: s.Part[] = [shell];

    // Warm cream chest/belly plate
    const belly = ellipsoid("Belly", 700, 392, 260, new Vector3(45, 0, 430));
    parts.push(paint(belly, BELLY, 0.34));

    // Subtle molded neck & tail socket rings tucked cleanly into the torso
    const frontRim = s.at(s.torus("FrontRim", 318, 28), { x: 355, y: 0, z: 710, ry: 78 });
    parts.push(paint(frontRim, NAVY_DEEP, 0.32));
    const backRim = s.at(s.torus("BackRim", 295, 28), { x: -355, y: 0, z: 625, ry: -82 });
    parts.push(paint(backRim, NAVY_DEEP, 0.32));

    // Dorsal scutes with cyan collars
    for (const b of scutes([[200, 0, 908, 188], [58, 0, 938, 214], [-94, 0, 922, 192]], NAVY_TRIM, CYAN_LIGHT)) {
        parts.push(b);
    }

    const screw = buildBolt("ScrewBody", CREAM, new Vector3(75, -236, 655), new Vector3(0, -1, 0.12));
    parts.push(screw[0] ?? shell, screw[1] ?? shell);
    return s.group("PartBody", ...parts);
}

function buildHead(): s.Part {
    const parts: s.Part[] = [];

    // Rounder, chunkier T-Rex skull with fuller snout & cheek
    const outline = s.poly([
        new Vector2(-84, -88),
        new Vector2(36, -148),
        new Vector2(246, -140),
        new Vector2(424, -104),
        new Vector2(518, -36),
        new Vector2(526, 68),
        new Vector2(458, 162),
        new Vector2(304, 212),
        new Vector2(144, 246),
        new Vector2(-24, 254),
        new Vector2(-106, 152),
        new Vector2(-116, 20),
    ], 42);
    const skull = s.extrude("Skull", outline, 308, { both: true });
    s.at(skull, { rx: 90 });
    s.soften(skull, 40, 30);
    paint(skull, NAVY, 0.28);
    parts.push(skull);

    // Darker recessed mouth cavity for crisp tooth & tongue contrast
    const mouthCavity = ellipsoid("MouthCavity", 340, 206, 72, new Vector3(282, 0, -124));
    parts.push(paint(mouthCavity, MOUTH, 0.65));

    // Upper teeth hanging down cleanly along both sides of the cheerful grin
    for (const ty of [-94, 94]) {
        for (const t of teethRow("ToothUp", [188, 266, 344, 422], -132, ty, 52, 84, false, TOOTH)) {
            parts.push(t);
        }
    }

    // Plump rosy-red tongue curled in the mouth
    const tongue = ellipsoid("Tongue", 226, 140, 52, new Vector3(270, 0, -154));
    parts.push(paint(tongue, TONGUE, 0.34));

    // Sculpted lower jaw tucked smoothly into the cheeks, with ivory lower teeth + cream underside
    const jawOutline = s.poly([
        new Vector2(20, -138),
        new Vector2(430, -108),
        new Vector2(474, -184),
        new Vector2(382, -250),
        new Vector2(150, -264),
        new Vector2(-36, -196),
    ], 34);
    const jaw = s.extrude("Jaw", jawOutline, 246, { both: true });
    s.at(jaw, { rx: 90 });
    s.soften(jaw, 32, 32);
    paint(jaw, NAVY_TRIM, 0.3);
    const jawBits: s.Part[] = [jaw];
    jawBits.push(paint(ellipsoid("JawBelly", 332, 184, 68, new Vector3(236, 0, -230)), BELLY, 0.36));
    for (const ty of [-74, 74]) {
        for (const t of teethRow("ToothLow", [254, 334, 404], -164, ty, 46, 68, true, TOOTH)) {
            jawBits.push(t);
        }
    }
    parts.push(s.at(s.group("Jaw", ...jawBits), { ry: 8 }));

    // Rounded cheek muscles blending the jaw hinge cleanly into the skull
    for (const side of [-1, 1]) {
        parts.push(paint(ellipsoid("CheekJoint", 170, 86, 150, new Vector3(44, side * 120, -102)), NAVY, 0.28));
    }

    // Sculpted nose ridge + cute nostrils
    for (const side of [-1, 1]) {
        parts.push(paint(ball("NostrilBump", 58, new Vector3(468, side * 74, 128)), NAVY_TRIM, 0.3));
        parts.push(paint(ball("NostrilHole", 26, new Vector3(490, side * 80, 126)), INK, 0.4));
    }

    // Expressive eyes moved forward/up so the head screw & yellow halo never cover them!
    for (const side of [-1, 1]) {
        for (const e of buildEye(side, new Vector3(244, side * 144, 162), 92, 52)) {
            parts.push(e);
        }
        // Sculpted sporty brow ridge arched cleanly above the eye
        parts.push(slab("Brow", 156, 62, 42, 20, new Vector3(238, side * 124, 198), NAVY_TRIM, 0.3));
        // Rosy cheek blush
        parts.push(cheekBlush(side, new Vector3(336, 146, 56), 72, 42));
    }

    // Cute horn-green head crest spikes with dark-navy base collars
    const crestA = s.cone("Crest", 88, 126, 26);
    s.fillet(crestA, 12, "top");
    paint(crestA, HORN, 0.3);
    s.at(crestA, { x: -4, y: 0, z: 226, ry: -14 });
    parts.push(crestA);
    const crestB = s.cone("Crest", 68, 98, 24);
    s.fillet(crestB, 10, "top");
    paint(crestB, HORN_TIP, 0.3);
    s.at(crestB, { x: -72, y: 0, z: 204, ry: -28 });
    parts.push(crestB);

    // Cream head screw positioned behind the cheek so it sits cleanly apart from the eye
    const screw = buildScrew("ScrewHead", CREAM, new Vector3(58, -154, 42), new Vector3(0, -1, 0.12));
    parts.push(screw[0] ?? skull, screw[1] ?? skull);
    return s.at(s.group("PartHead", ...parts), { x: 430, y: 0, z: 700 });
}

function buildTail(): s.Part {
    const parts: s.Part[] = [];
    const tail = s.sweep("Tail", s.circle(366), openPath([
        new Vector3(80, 0, 40),
        new Vector3(-140, 0, 56),
        new Vector3(-360, 0, 30),
        new Vector3(-565, 0, 76),
        new Vector3(-715, 0, 200),
    ]), { scales: [[0, 1.0], [0.3, 0.9], [0.6, 0.68], [0.84, 0.42], [1, 0.04]] });
    paint(tail, NAVY, 0.28);
    parts.push(tail);

    // Cream underside stripe
    parts.push(paint(ellipsoid("TailBelly", 340, 210, 126, new Vector3(-175, 0, -52)), BELLY, 0.36));

    // Rounded coral-red fin spikes with collar rings
    const spikes: number[][] = [
        [-170, 180, 152, 152, -18],
        [-342, 132, 124, 128, -24],
        [-505, 100, 98, 100, -30],
    ];
    for (const row of spikes) {
        const x = row[0] ?? 0, z = row[1] ?? 0, dia = row[2] ?? 100, h = row[3] ?? 120, ry = row[4] ?? 0;
        const collar = s.at(s.torus("SpikeCollar", dia * 0.9, 24), { x: x, y: 0, z: z + 10, ry: ry });
        parts.push(paint(collar, RED_DARK, 0.34));
        const spike = s.cone("Spike", dia, h, 18);
        s.fillet(spike, 12, "top");
        s.at(spike, { x: x, y: 0, z: z, ry: ry });
        paint(spike, RED, 0.28);
        parts.push(spike);
    }

    const screw = buildScrew("ScrewTail", CREAM, new Vector3(-110, -150, 35), new Vector3(0, -1, 0.08));
    parts.push(screw[0] ?? tail, screw[1] ?? tail);
    return s.at(s.group("PartTail", ...parts), { x: -430, y: 0, z: 620 });
}

// Muscular sculpted hind leg with ankle cuff, wide clawed foot & hip socket collar.
function buildHindLeg(name: string, x: number, y: number, z: number): s.Part {
    const outward = y < 0 ? -1 : 1;
    const thigh = s.loft("Thigh", [
        s.station(-360, 270, 224, 6, 0, 2.3),
        s.station(-210, 260, 218, -10, 0, 2.35),
        s.station(-60, 318, 242, -12, 0, 2.4),
        s.station(28, 266, 222, 0, 0, 2.25),
    ]);
    paint(thigh, CYAN, 0.28);

    const cuff = limbCollar("AnkleCuff", 224, 34, -300, CYAN_LIGHT);
    const hipRing = limbCollar("HipRing", 254, 32, 4, CYAN_DARK);

    const foot = slab("Foot", 408, 276, 128, 52, new Vector3(36, 0, -420), CYAN, 0.28);
    const pad = s.at(s.cylinder("Pad", 252, 74), { z: 4 });
    s.fillet(pad, 20, "top");
    paint(pad, CYAN_LIGHT, 0.28);

    const parts: s.Part[] = [thigh, cuff, hipRing, foot, pad];
    for (const ty of [-86, 0, 86]) {
        parts.push(claw("Toe", 66, 114, new Vector3(200, ty, -352), HORN_TIP, -5));
    }
    const screw = buildBolt("Screw" + name, PINK, new Vector3(0, 0, 70), new Vector3(0, outward * 0.26, 0.966));
    parts.push(screw[0] ?? thigh, screw[1] ?? thigh);
    return s.at(s.group("Part" + name, ...parts), { x: x, y: y, z: z });
}

// Cute chunky rounded two-clawed arm with shoulder collar.
function buildArm(name: string, x: number, y: number, z: number): s.Part {
    const outward = y < 0 ? -1 : 1;
    const upper = s.loft("Arm", [
        s.station(-220, 148, 138, 12, 0, 2.2),
        s.station(-100, 152, 144, 0, 0, 2.25),
        s.station(26, 178, 158, 0, 0, 2.2),
    ]);
    paint(upper, CYAN, 0.28);
    const shoulder = limbCollar("Shoulder", 174, 28, 6, CYAN_DARK);
    const wrist = limbCollar("Wrist", 142, 24, -206, CYAN_LIGHT);
    const hand = slab("Hand", 192, 166, 98, 42, new Vector3(26, 0, -284), CYAN, 0.28);
    const pad = s.at(s.cylinder("Pad", 168, 56), { z: 16 });
    s.fillet(pad, 16, "top");
    paint(pad, CYAN_LIGHT, 0.28);

    const parts: s.Part[] = [upper, shoulder, wrist, hand, pad];
    for (const cy of [-46, 46]) {
        const c = s.cone("Claw", 48, 86, 18);
        s.fillet(c, 7, "top");
        paint(c, HORN_TIP, 0.3);
        s.at(c, { x: 82, y: cy, z: -294, rz: 180 });
        parts.push(c);
    }
    const screw = buildScrew("Screw" + name, PINK, new Vector3(0, 0, 70), new Vector3(0, outward * 0.26, 0.966));
    parts.push(screw[0] ?? upper, screw[1] ?? upper);
    return s.at(s.group("Part" + name, ...parts), { x: x, y: y, z: z });
}

export default function bake(): Object3D {
    // 20 radial segments: about half the triangles of 32 with almost no visible difference on the toy shapes (phones benefit most).
    s.detail(20);
    const body = buildBody();
    const head = buildHead();
    const tail = buildTail();
    const legFL = buildArm("LegFL", 235, -285, 420);
    const legFR = buildArm("LegFR", 235, 285, 420);
    const legBL = buildHindLeg("LegBL", -225, -285, 420);
    const legBR = buildHindLeg("LegBR", -225, 285, 420);
    const driver = buildDriver();
    const wrench = buildWrench();
    const rig = s.group("DinoRig", body, head, tail, legFL, legFR, legBL, legBR, driver, wrench);
    return rig.mesh;
}
