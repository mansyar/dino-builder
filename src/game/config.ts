// Shared tuning values for the Dino Builder toy game.

export type PartKey = "Head" | "Tail" | "LegFL" | "LegFR" | "LegBL" | "LegBR";
export type ScrewKey = "Body" | "Head" | "Tail" | "LegFL" | "LegFR" | "LegBL" | "LegBR";
export type Mode = "pick" | "build" | "celebrate" | "built" | "takeapart" | "habitat" | "album";
export type DinoId = "trike" | "trex" | "brachio" | "steg" | "ptero" | "sarc" | "mega" | "anky" | "para";
export type ToolKind = "driver" | "wrench";

export type HomeSpot = { x: number; y: number; z: number; ry: number };
export type ScrewInfo = { key: ScrewKey; part: PartKey | "Body"; cream: boolean; tool: ToolKind };
export type DinoDef = {
    id: DinoId;
    name: string;
    /** Where this dino lives once it is built (shown in the Dino Book). */
    homeName: string;
    /** Resting spots of the six loose parts on the mat, in metres (x, y, z) with a yaw in radians. */
    homes: Record<PartKey, HomeSpot>;
};
// Models (all with the same rig layout: PartBody, PartHead, PartTail, PartLegFL/FR/BL/BR, Screw*, Screwdriver):
//   trike   -> assets/models/dino.glb
//   trex    -> assets/models/trex.glb
//   brachio -> assets/models/brachio.glb
//   steg    -> assets/models/steg.glb
//   ptero   -> assets/models/pterodactyl.glb   (front limbs are big wings, hind limbs little legs)
//   sarc    -> assets/models/sarcosuchus.glb   (four stubby croc legs)
//   mega    -> assets/models/megalodon.glb     (all four limbs are fins)
//   anky    -> assets/models/anky.glb          (armoured ankylosaurus, four stubby 380 mm legs)
//   para    -> assets/models/para.glb          (bipedal Parasaurolophus; front limbs are small legs)

/** The six loose parts the child drags onto the waiting body (any order). */
export const DRAG_PARTS: PartKey[] = ["Head", "Tail", "LegFL", "LegFR", "LegBL", "LegBR"];

/** Resting spots in the parts tray: Head on the left, Tail on the right, four limbs along the front. */
const TRIKE_HOMES: Record<PartKey, HomeSpot> = {
    Head: { x: -2.35, y: 0.135, z: 0.42, ry: -0.5 },
    Tail: { x: 2.45, y: 0.17, z: 0.38, ry: 0.35 },
    LegFL: { x: -1.08, y: 0.42, z: 1.92, ry: 0.28 },
    LegFR: { x: -0.36, y: 0.42, z: 2.08, ry: -0.16 },
    LegBL: { x: 0.36, y: 0.42, z: 2.08, ry: 0.16 },
    LegBR: { x: 1.08, y: 0.42, z: 1.92, ry: -0.28 },
};

// The T-Rex has big hind legs but two tiny arms; the arms rest lower in the tray.
const TREX_HOMES: Record<PartKey, HomeSpot> = {
    Head: { x: -2.35, y: 0.135, z: 0.42, ry: -0.5 },
    Tail: { x: 2.45, y: 0.17, z: 0.38, ry: 0.35 },
    LegFL: { x: -1.08, y: 0.38, z: 1.96, ry: 0.28 },
    LegFR: { x: -0.36, y: 0.38, z: 2.1, ry: -0.16 },
    LegBL: { x: 0.36, y: 0.42, z: 2.08, ry: 0.16 },
    LegBR: { x: 1.08, y: 0.42, z: 1.92, ry: -0.28 },
};

// The Stegosaurus is built with short front legs (origins at 0.388 m), so its front legs rest a
// little lower in the tray; everything else matches the standard tray layout.
const STEG_HOMES: Record<PartKey, HomeSpot> = {
    Head: { x: -2.35, y: 0.135, z: 0.42, ry: -0.5 },
    Tail: { x: 2.45, y: 0.17, z: 0.38, ry: 0.35 },
    LegFL: { x: -1.08, y: 0.388, z: 1.92, ry: 0.28 },
    LegFR: { x: -0.36, y: 0.388, z: 2.08, ry: -0.16 },
    LegBL: { x: 0.36, y: 0.42, z: 2.08, ry: 0.16 },
    LegBR: { x: 1.08, y: 0.42, z: 1.92, ry: -0.28 },
};

// The Pterodactyl has four big wings (its two front limbs are the wing pair, the hind limbs are
// small legs). Wings lie flat on the mat: FL mirrored with ry = PI, FR unrotated (ry = 0) so
// both wing tips sweep toward the front camera and the two wings mirror each other.
const PTERO_HOMES: Record<PartKey, HomeSpot> = {
    Head: { x: -2.35, y: 0.135, z: 0.42, ry: -0.5 },
    Tail: { x: 2.45, y: 0.17, z: 0.38, ry: 0.35 },
    LegFL: { x: -1.08, y: 0.045, z: 1.92, ry: Math.PI },
    LegFR: { x: -0.36, y: 0.045, z: 2.02, ry: 0 },
    LegBL: { x: 0.36, y: 0.42, z: 2.08, ry: 0.16 },
    LegBR: { x: 1.08, y: 0.42, z: 1.92, ry: -0.28 },
};

// The Sarcosuchus stands on four short stubby legs (350 mm), so they rest lower in the tray.
const SARC_HOMES: Record<PartKey, HomeSpot> = {
    Head: { x: -2.35, y: 0.135, z: 0.42, ry: -0.5 },
    Tail: { x: 2.45, y: 0.17, z: 0.38, ry: 0.35 },
    LegFL: { x: -1.08, y: 0.35, z: 1.92, ry: 0.28 },
    LegFR: { x: -0.36, y: 0.35, z: 2.08, ry: -0.16 },
    LegBL: { x: 0.36, y: 0.35, z: 2.08, ry: 0.16 },
    LegBR: { x: 1.08, y: 0.35, z: 1.92, ry: -0.28 },
};

// The Megalodon's head and tail are tall finned pieces, so their tray spots sit higher so the
// lower fin lobes rest on the mat; its pectoral (front) and pelvic (back) fins lie flat like the
// Pterodactyl wings (FL/BL mirrored with ry = PI, FR/BR unrotated with ry = 0).
const MEGA_HOMES: Record<PartKey, HomeSpot> = {
    Head: { x: -2.35, y: 0.42, z: 0.42, ry: -0.5 },
    Tail: { x: 2.45, y: 0.44, z: 0.38, ry: 0.35 },
    LegFL: { x: -1.08, y: 0.04, z: 1.92, ry: Math.PI },
    LegFR: { x: -0.36, y: 0.04, z: 2.02, ry: 0 },
    LegBL: { x: 0.42, y: 0.04, z: 2.0, ry: Math.PI },
    LegBR: { x: 1.14, y: 0.04, z: 1.88, ry: 0 },
};

// The Ankylosaurus stands on four stubby 380 mm legs, so they rest lower in the tray.
const ANKY_HOMES: Record<PartKey, HomeSpot> = {
    Head: { x: -2.35, y: 0.135, z: 0.42, ry: -0.5 },
    Tail: { x: 2.45, y: 0.17, z: 0.38, ry: 0.35 },
    LegFL: { x: -1.08, y: 0.38, z: 1.92, ry: 0.28 },
    LegFR: { x: -0.36, y: 0.38, z: 2.08, ry: -0.16 },
    LegBL: { x: 0.36, y: 0.38, z: 2.08, ry: 0.16 },
    LegBR: { x: 1.08, y: 0.38, z: 1.92, ry: -0.28 },
};

// The Parasaurolophus has smaller front legs (380 mm) and big hind legs (420 mm).
const PARA_HOMES: Record<PartKey, HomeSpot> = {
    Head: { x: -2.35, y: 0.135, z: 0.42, ry: -0.5 },
    Tail: { x: 2.45, y: 0.17, z: 0.38, ry: 0.35 },
    LegFL: { x: -1.08, y: 0.38, z: 1.96, ry: 0.28 },
    LegFR: { x: -0.36, y: 0.38, z: 2.1, ry: -0.16 },
    LegBL: { x: 0.36, y: 0.42, z: 2.08, ry: 0.16 },
    LegBR: { x: 1.08, y: 0.42, z: 1.92, ry: -0.28 },
};

/** The dino shelf, in the order the arrows step through it. */
export const DINOS: DinoDef[] = [
    { id: "trike", name: "Triceratops", homeName: "Sunny Meadow", homes: TRIKE_HOMES },
    { id: "trex", name: "T-Rex", homeName: "Forest Glade", homes: TREX_HOMES },
    { id: "brachio", name: "Brachiosaurus", homeName: "West Shore", homes: TRIKE_HOMES },
    { id: "steg", name: "Stegosaurus", homeName: "Meadow Edge", homes: STEG_HOMES },
    { id: "ptero", name: "Pterodactyl", homeName: "Open Sky", homes: PTERO_HOMES },
    { id: "sarc", name: "Sarcosuchus", homeName: "Lake Shore", homes: SARC_HOMES },
    { id: "mega", name: "Megalodon", homeName: "Deep Lake", homes: MEGA_HOMES },
    { id: "anky", name: "Ankylosaurus", homeName: "Green Hills", homes: ANKY_HOMES },
    { id: "para", name: "Parasaurolophus", homeName: "Tall Grass Meadow", homes: PARA_HOMES },
];

/** Order of the seven big fasteners; the cream ones hold head, body and tail.
 *  Cross-head screws use the screwdriver; hex bolts (Body + hind legs) use the wrench. */
export const SCREWS: ScrewInfo[] = [
    { key: "Body", part: "Body", cream: true, tool: "wrench" },
    { key: "Head", part: "Head", cream: true, tool: "driver" },
    { key: "Tail", part: "Tail", cream: true, tool: "driver" },
    { key: "LegFL", part: "LegFL", cream: false, tool: "driver" },
    { key: "LegFR", part: "LegFR", cream: false, tool: "driver" },
    { key: "LegBL", part: "LegBL", cream: false, tool: "wrench" },
    { key: "LegBR", part: "LegBR", cream: false, tool: "wrench" },
];

export const TIMING = {
    holdTighten: 1.1,
    holdLoosen: 0.95,
    snap: 0.3,
    back: 0.32,
    pop: 0.62,
    /** Seconds the dino takes to turn 180° when the other side has screws left. */
    spin: 1.05,
    /** Short pause before the automatic turn, so the last sparkle can finish. */
    spinDelay: 0.55,
};

/** Where the screwdriver rests on its little pad, bottom right of the mat. */
export const DRIVER_REST = { x: 2.09, y: 0.105, z: 2.0, yaw: -0.36 };
/** Where the wrench rests on the same pad, beside the screwdriver. */
export const WRENCH_REST = { x: 1.70, y: 0.105, z: 2.12, yaw: 0.24 };

export const LOOSE_LIFT = 0.06;
export const LOOSE_TILT = 0.24;
export const LIFT_Y = 1.08;

export const CONFETTI: number[] = [0xf2708f, 0xffc23a, 0x41b6d9, 0x8ed88c, 0xe9534b, 0xb388ff, 0xffffff];
