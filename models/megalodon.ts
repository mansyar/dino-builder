// Megalodon toy: chunky friendly toy shark from the same family as the dinos.
// Navy torpedo body with cream belly, a big swept-back dorsal fin, dark gill slits, a lighter
// second dorsal fin, a crescent tail fin, cyan pectoral and pelvic fins with pink screws, and a
// big grinning head: rounded snout, cream lower jaw, dark mouth with a pink tongue and two rows
// of interlocking ivory teeth. Same rig layout as every dino: PartBody, PartHead, PartTail,
// PartLegFL/FR (pectoral fins), PartLegBL/BR (pelvic fins), Screw* groups, Screwdriver.
import { Object3D, Vector2, Vector3 } from "three";
import * as s from "clay/modeling";
import {
    BELLY,
    CREAM,
    CYAN,
    CYAN_DARK,
    CYAN_LIGHT,
    HORN_TIP,
    INK,
    MOUTH,
    NAVY,
    NAVY_DEEP,
    NAVY_TRIM,
    PINK,
    TONGUE,
    TOOTH,
    ball,
    buildBolt,
    buildDriver,
    buildWrench,
    buildEye,
    buildScrew,
    cheekBlush,
    ellipsoid,
    limbCollar,
    openPath,
    paint,
} from "./kit";

// One rounded ivory tooth; up = true points upward (lower jaw), false hangs down (upper jaw).
function tooth(name: string, x: number, y: number, z: number, dia: number, len: number, up: boolean, color: number): s.Part {
    const c = s.cone(name, dia, len, 14);
    s.fillet(c, 6, "top");
    s.at(c, { x: x, y: y, z: z, rz: up ? 0 : 180 });
    return paint(c, color, 0.24);
}

function buildBody(): s.Part {
    // Round torpedo fuselage with its thickest point just ahead of the dorsal fin.
    const fus = s.sweep("Fuselage", s.circle(430), openPath([
        new Vector3(330, 0, 500),
        new Vector3(230, 0, 505),
        new Vector3(110, 0, 510),
        new Vector3(-30, 0, 508),
        new Vector3(-170, 0, 500),
        new Vector3(-300, 0, 494),
    ]), { scales: [[0, 0.72], [0.22, 0.94], [0.45, 1.0], [0.68, 0.95], [0.86, 0.86], [1, 0.7]] });
    paint(fus, NAVY, 0.28);
    const parts: s.Part[] = [fus];

    // Warm cream belly wrapping around the underside
    parts.push(paint(ellipsoid("Belly", 760, 430, 210, new Vector3(-40, 0, 360)), BELLY, 0.34));

    // Big iconic swept-back two-tone dorsal fin with rounded edges & lighter inner panel
    const finOutline = s.poly([
        new Vector2(205, 0),
        new Vector2(102, 180),
        new Vector2(-62, 370),
        new Vector2(-92, 260),
        new Vector2(-42, 175),
        new Vector2(-155, 0),
    ], 32);
    const dorsal = s.extrude("DorsalFin", finOutline, 92, { both: true });
    s.at(dorsal, { rx: 90, x: 20, z: 644 });
    s.soften(dorsal, 24, 30);
    parts.push(paint(dorsal, NAVY, 0.28));

    const finInsetOutline = s.poly([
        new Vector2(120, 48),
        new Vector2(54, 175),
        new Vector2(-42, 308),
        new Vector2(-56, 215),
        new Vector2(-80, 52),
    ], 18);
    const dorsalInset = s.extrude("DorsalFinInset", finInsetOutline, 106, { both: true });
    s.at(dorsalInset, { rx: 90, x: 20, z: 644 });
    s.soften(dorsalInset, 16, 30);
    parts.push(paint(dorsalInset, NAVY_TRIM, 0.26));

    // Three dark gill slits on each flank, just ahead of the body screw
    const gills: number[][] = [
        [120, 214],
        [162, 208],
        [204, 205],
    ];
    for (const g of gills) {
        const gx = g[0] ?? 0, gr = g[1] ?? 205;
        for (const side of [-1, 1]) {
            parts.push(paint(ellipsoid("Gill", 22, 34, 146, new Vector3(gx, side * (gr - 14), 506)), NAVY_DEEP, 0.5));
        }
    }

    // Sleek flush screw boss seating the cream body screw cleanly into the torpedo flank
    parts.push(paint(ellipsoid("ScrewBoss", 252, 68, 252, new Vector3(-45, -172, 490)), NAVY_TRIM, 0.34));
    const screw = buildBolt("ScrewBody", CREAM, new Vector3(-45, -208, 490), new Vector3(0, -1, 0.1));
    parts.push(screw[0] ?? fus, screw[1] ?? fus);
    return s.group("PartBody", ...parts);
}

function buildHead(): s.Part {
    const parts: s.Part[] = [];

    // Rounded upper head sweeping forward into the snout
    const upper = s.sweep("HeadUpper", s.circle(432), openPath([
        new Vector3(-130, 0, -212),
        new Vector3(-10, 0, -213),
        new Vector3(110, 0, -220),
        new Vector3(220, 0, -234),
        new Vector3(320, 0, -250),
    ]), { scales: [[0, 1.0], [0.28, 0.97], [0.55, 0.86], [0.8, 0.6], [1, 0.26]] });
    paint(upper, NAVY, 0.28);
    parts.push(upper);

    // Pale lower jaw sticking out under the snout
    parts.push(paint(ellipsoid("Jaw", 360, 300, 140, new Vector3(220, 0, -340)), BELLY, 0.34));

    // Dark open mouth and a pink tongue tucked inside
    parts.push(paint(ellipsoid("Mouth", 300, 252, 90, new Vector3(210, 0, -292)), MOUTH, 0.6));
    parts.push(paint(ellipsoid("Tongue", 200, 130, 44, new Vector3(240, 0, -306)), TONGUE, 0.36));

    // Upper teeth hanging from the snout rim, lower teeth poking up from the jaw
    const upperAngles: number[] = [-70, -42, -14, 14, 42, 70];
    for (const deg of upperAngles) {
        const a = (deg * Math.PI) / 180;
        const tx = 212 + 142 * Math.cos(a);
        const ty = 110 * Math.sin(a);
        parts.push(tooth("ToothUp", tx, ty, -282, 42, 86, false, TOOTH));
    }
    const lowerAngles: number[] = [-56, -28, 0, 28, 56];
    for (const deg of lowerAngles) {
        const a = (deg * Math.PI) / 180;
        const tx = 216 + 118 * Math.cos(a);
        const ty = 92 * Math.sin(a);
        parts.push(tooth("ToothLow", tx, ty, -330, 34, 54, true, TOOTH));
    }

    for (const side of [-1, 1]) {
        // Nostril dots on top of the snout tip
        parts.push(paint(ball("Nostril", 24, new Vector3(300, side * 30, -180)), INK, 0.35));
        // Glossy side eyes with friendly brows and rosy cheeks
        for (const e of buildEye(side, new Vector3(130, side * 152, -124), 86, 48)) {
            parts.push(e);
        }
        parts.push(paint(ellipsoid("Brow", 124, 60, 38, new Vector3(134, side * 138, -86)), NAVY_TRIM, 0.3));
        parts.push(cheekBlush(side, new Vector3(118, 176, -178), 54, 34));
    }

    // Sleek molded boss on the side of the head that seats the cream head screw
    parts.push(paint(ellipsoid("ScrewBoss", 248, 68, 248, new Vector3(-95, -184, -166)), NAVY_TRIM, 0.34));
    const screw = buildScrew("ScrewHead", CREAM, new Vector3(-95, -222, -166), new Vector3(0, -1, 0.1));
    parts.push(screw[0] ?? upper, screw[1] ?? upper);
    return s.at(s.group("PartHead", ...parts), { x: 430, y: 0, z: 700 });
}

function buildTail(): s.Part {
    const parts: s.Part[] = [];
    const stalk = s.sweep("TailStalk", s.circle(430), openPath([
        new Vector3(130, 0, -120),
        new Vector3(20, 0, -122),
        new Vector3(-120, 0, -118),
        new Vector3(-240, 0, -112),
        new Vector3(-340, 0, -108),
    ]), { scales: [[0, 0.5], [0.28, 0.76], [0.6, 0.62], [0.85, 0.44], [1, 0.3]] });
    paint(stalk, NAVY, 0.28);
    parts.push(stalk);

    // Cream underside streak along the tail base
    parts.push(paint(ellipsoid("TailBelly", 380, 250, 120, new Vector3(-100, 0, -205)), BELLY, 0.36));

    // Crescent tail fin (two-tone navy with lighter inner lobes)
    const finOutline = s.poly([
        new Vector2(-190, 60),
        new Vector2(-330, 260),
        new Vector2(-560, 500),
        new Vector2(-520, 300),
        new Vector2(-470, 100),
        new Vector2(-460, -20),
        new Vector2(-520, -160),
        new Vector2(-560, -320),
        new Vector2(-400, -190),
        new Vector2(-280, -90),
        new Vector2(-170, -70),
    ], 34);
    const fin = s.extrude("TailFin", finOutline, 88, { both: true });
    s.at(fin, { rx: 90 });
    s.soften(fin, 26, 30);
    paint(fin, NAVY, 0.28);

    const upperInsetOutline = s.poly([
        new Vector2(-350, 170),
        new Vector2(-520, 430),
        new Vector2(-455, 140),
        new Vector2(-425, 20),
        new Vector2(-360, 60),
    ], 20);
    const upperInset = s.extrude("TailFinUpper", upperInsetOutline, 104, { both: true });
    s.at(upperInset, { rx: 90 });
    s.soften(upperInset, 16, 30);
    paint(upperInset, NAVY_TRIM, 0.26);

    const lowerInsetOutline = s.poly([
        new Vector2(-350, -140),
        new Vector2(-450, -120),
        new Vector2(-520, -270),
        new Vector2(-420, -180),
        new Vector2(-330, -110),
    ], 20);
    const lowerInset = s.extrude("TailFinLower", lowerInsetOutline, 104, { both: true });
    s.at(lowerInset, { rx: 90 });
    s.soften(lowerInset, 16, 30);
    paint(lowerInset, NAVY_TRIM, 0.26);

    const finGroup = s.group("TailFinGroup", fin, upperInset, lowerInset);
    s.at(finGroup, { z: -108 });
    parts.push(finGroup);

    // Little second dorsal fin on the tail stalk
    const fin2Outline = s.poly([
        new Vector2(10, 0),
        new Vector2(-60, 0),
        new Vector2(-78, 108),
        new Vector2(-28, 0),
    ], 18);
    const fin2 = s.extrude("SecondDorsal", fin2Outline, 72, { both: true });
    s.at(fin2, { rx: 90, x: -160, z: -4 });
    s.soften(fin2, 18, 30);
    parts.push(paint(fin2, NAVY_TRIM, 0.28));

    // Sleek boss on the tail flank that seats the cream tail screw
    parts.push(paint(ellipsoid("ScrewBoss", 238, 64, 238, new Vector3(-115, -118, -119)), NAVY_TRIM, 0.34));
    const screw = buildScrew("ScrewTail", CREAM, new Vector3(-115, -151, -119), new Vector3(0, -1, 0.08));
    parts.push(screw[0] ?? stalk, screw[1] ?? stalk);
    return s.at(s.group("PartTail", ...parts), { x: -430, y: 0, z: 620 });
}

// One swept-back fin (pectoral or pelvic) that extends out along the limb's outward side.
function buildFin(name: string, x: number, y: number, z: number, big: boolean): s.Part {
    const o = y < 0 ? -1 : 1;
    let outline: s.Part;
    let inner: s.Part;
    let hubDia = 184;
    let hubDz = 102;
    if (big) {
        const outer = s.poly([
            new Vector2(120, 15 * o),
            new Vector2(150, 90 * o),
            new Vector2(125, 205 * o),
            new Vector2(40, 350 * o),
            new Vector2(-70, 450 * o),
            new Vector2(-180, 330 * o),
            new Vector2(-250, 160 * o),
            new Vector2(-235, 40 * o),
            new Vector2(-120, 10 * o),
            new Vector2(30, 8 * o),
        ], 40);
        outline = s.extrude("Fin", outer, 68, { both: true });
        s.soften(outline, 22, 30);
        paint(outline, CYAN, 0.3);

        const innerPts = s.poly([
            new Vector2(70, 90 * o),
            new Vector2(95, 180 * o),
            new Vector2(30, 300 * o),
            new Vector2(-55, 380 * o),
            new Vector2(-140, 290 * o),
            new Vector2(-185, 150 * o),
            new Vector2(-165, 60 * o),
            new Vector2(-60, 45 * o),
            new Vector2(20, 50 * o),
        ], 24);
        inner = s.extrude("FinInset", innerPts, 84, { both: true });
        s.soften(inner, 16, 30);
        paint(inner, CYAN_LIGHT, 0.28);
    } else {
        const outer = s.poly([
            new Vector2(70, 10 * o),
            new Vector2(85, 60 * o),
            new Vector2(65, 130 * o),
            new Vector2(15, 215 * o),
            new Vector2(-40, 285 * o),
            new Vector2(-105, 215 * o),
            new Vector2(-145, 110 * o),
            new Vector2(-140, 30 * o),
            new Vector2(-70, 6 * o),
            new Vector2(10, 4 * o),
        ], 30);
        outline = s.extrude("Fin", outer, 58, { both: true });
        s.soften(outline, 18, 30);
        paint(outline, CYAN, 0.3);

        const innerPts = s.poly([
            new Vector2(40, 55 * o),
            new Vector2(50, 115 * o),
            new Vector2(5, 190 * o),
            new Vector2(-45, 235 * o),
            new Vector2(-90, 170 * o),
            new Vector2(-110, 95 * o),
            new Vector2(-105, 40 * o),
            new Vector2(-50, 25 * o),
            new Vector2(5, 30 * o),
        ], 20);
        inner = s.extrude("FinInset", innerPts, 72, { both: true });
        s.soften(inner, 14, 30);
        paint(inner, CYAN_LIGHT, 0.28);
    }

    // Round fin hub with a light rim collar and the big pink screw on top
    const hub = ellipsoid("Hub", hubDia, hubDia, hubDz, new Vector3(0, 0, hubDz * 0.18));
    paint(hub, CYAN_DARK, 0.3);
    const hubRim = limbCollar("HubRim", hubDia * 0.96, 26, 58, CYAN_LIGHT);
    const screw = (name === "LegBL" || name === "LegBR" ? buildBolt : buildScrew)("Screw" + name, PINK, new Vector3(0, 0, 70), new Vector3(0, o * 0.26, 0.966));
    const group = s.group("Part" + name, outline, inner, hub, hubRim, screw[0] ?? hub, screw[1] ?? hub);
    return s.at(group, { x: x, y: y, z: z });
}

export default function bake(): Object3D {
    // 20 radial segments: about half the triangles of 32 with almost no visible difference on the toy shapes (phones benefit most).
    s.detail(20);
    const body = buildBody();
    const head = buildHead();
    const tail = buildTail();
    const finFL = buildFin("LegFL", 235, -280, 440, true);
    const finFR = buildFin("LegFR", 235, 280, 440, true);
    const finBL = buildFin("LegBL", -225, -235, 450, false);
    const finBR = buildFin("LegBR", -225, 235, 450, false);
    const driver = buildDriver();
    const wrench = buildWrench();
    const rig = s.group("DinoRig", body, head, tail, finFL, finFR, finBL, finBR, driver, wrench);
    return rig.mesh;
}
