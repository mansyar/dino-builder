// Habitat scenery: procedural lit+shadowed terrain shader, sparkling turquoise water shader,
// sunny morning sky + cascaded sun rig, storybook nature/landmark clones from assets/models/nature.glb,
// fluttering meadow butterflies, swaying underwater kelp, water ripple rings, and GPU ambient particles.
import {
    BackSide,
    BoxGeometry,
    Color,
    DirectionalLight,
    DoubleSide,
    Float32BufferAttribute,
    Font,
    FrontSide,
    Group,
    HemisphereLight,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    Object3D,
    PlaneGeometry,
    RingGeometry,
    ShaderMaterial,
    TextGeometry,
    Texture,
    Vector2,
    Vector3,
} from "three";
import { positionLocal, positionWorld, sin, smoothstep, time, vec3 } from "three/tsl";
import {
    assets,
    ColorSequence,
    NumberRange,
    NumberSequence,
    ParticleEmitter,
    ParticleEmitterShape,
    renderer,
    scene,
    Sky,
    task,
} from "clay";
import {
    BUBBLE_SPOTS,
    BUTTERFLY_SPOTS,
    FOREST_R,
    FOREST_X,
    FOREST_Z,
    LAKE_RX,
    LAKE_RZ,
    LAKE_X,
    LAKE_Z,
    HOME_X,
    HOME_Z,
    PROPS,
    SPAWN_X,
    SPAWN_Z,
    WATER_Y,
    nestSpot,
    WORLD_R,
    colliders,
    groundH,
    waterDepthAt,
} from "./ground";
import { setAudioPaused } from "../boot-audio";
import { loadNatureAsync } from "../game/models";
import { DINOS } from "../game/config";
import type { DinoId } from "../game/config";
import { lowTier, onTierChange, qualityTier } from "../game/perf";
import terrainVert from "./terrain.vert.glsl";
import terrainFrag from "./terrain.frag.glsl";
import waterVert from "./water.vert.glsl";
import waterFrag from "./water.frag.glsl";


export const habRoot = new Group();
habRoot.visible = false;
scene.add(habRoot);

/** Direction toward the sun (normalized): bright warm morning over the valley. */
export const SUN_DIR = new Vector3(-0.42, 0.74, 0.52).normalize();

// ---- sky ---------------------------------------------------------------------------------
export const habSky = new Sky({
    sunPosition: SUN_DIR.clone(),
    turbidity: 2.0,
    rayleigh: 0.95,
    mieCoefficient: 0.0035,
    mieDirectionalG: 0.78,
    cloudCoverage: 0.0,
    cloudDensity: 0.0,
    cloudScale: 0.32,
    cloudElevation: 0.5,
    showSunDisc: true,
});

// ---- lights ------------------------------------------------------------------------------
const hemi = new HemisphereLight(0xc2e2ff, 0x5c8c3e, 0.56);
habRoot.add(hemi);

const startTier = qualityTier();
export const habSun = new DirectionalLight(0xfff1d2, 2.45);
habSun.castShadow = startTier > 0;
habSun.shadow.mapSize.set(startTier >= 2 ? 2048 : 1024, startTier >= 2 ? 2048 : 1024);
habSun.shadow.camera.near = 1;
habSun.shadow.camera.far = 68;
habSun.shadow.bias = -0.0005;
habSun.shadow.normalBias = 0.04;
habSun.shadow.radius = 2.4;
if (startTier > 0) {
    habSun.shadow.cascades = {
        count: startTier >= 2 ? 2 : 1,
        splitMode: "practical",
        practicalLambda: 0.58,
        lightMargin: 12,
        fade: true,
    };
}
habSun.position.copy(SUN_DIR).multiplyScalar(70);
habRoot.add(habSun);
habRoot.add(habSun.target);

// Cool sky rim bounce from the opposite side so shaded tree & dino sides stay colourful.
const bounce = new DirectionalLight(0xaad2ff, 0.24);
bounce.position.set(0.5, 0.38, -0.7).multiplyScalar(40);
bounce.visible = startTier > 0;
habRoot.add(bounce);

// ---- procedural lit + shadow-receiving terrain -------------------------------------------
const terrainUniforms = {
    uTime: { value: 0 },
    uWaterY: { value: WATER_Y },
    uLakeCenter: { value: new Vector2(LAKE_X, LAKE_Z) },
    uLakeRadii: { value: new Vector2(LAKE_RX, LAKE_RZ) },
    uForestCenter: { value: new Vector2(FOREST_X, FOREST_Z) },
    uForestRadius: { value: FOREST_R },
    uSunDir: { value: SUN_DIR.clone() },
};

/** Vertices per terrain/water build slice: phones use smaller slices so no single frame gets heavy. */
function vertSlice(): number {
    return lowTier() ? 256 : 512;
}

async function buildTerrainAsync(): Promise<Mesh> {
    const size = 200;
    const segs = lowTier() ? 64 : 96;
    const row = segs + 1;
    const count = row * row;
    const half = size * 0.5;
    const step = size / segs;

    const vs = vertSlice();
    const positions = new Float32Array(count * 3);
    const normals = new Float32Array(count * 3);
    const heights = new Float32Array(count);

    // Fill height grid in small chunks so Android's interpreter stays well inside the 2s budget.
    for (let i = 0; i < count; i++) {
        const ix = i % row;
        const iz = Math.floor(i / row);
        const x = -half + ix * step;
        const z = -half + iz * step;
        const h = groundH(x, z);
        heights[i] = h;
        positions[i * 3] = x;
        positions[i * 3 + 1] = h;
        positions[i * 3 + 2] = z;
        if (i % vs === vs - 1) {
            await task.wait();
        }
    }

    // Analytic central finite-difference normals directly from heights (10-20x faster than computeVertexNormals).
    const twoStep = step * 2;
    for (let i = 0; i < count; i++) {
        const ix = i % row;
        const iz = Math.floor(i / row);
        const iL = iz * row + (ix > 0 ? ix - 1 : ix);
        const iR = iz * row + (ix < segs ? ix + 1 : ix);
        const iD = (iz > 0 ? iz - 1 : iz) * row + ix;
        const iU = (iz < segs ? iz + 1 : iz) * row + ix;
        const dxScale = ix === 0 || ix === segs ? step : twoStep;
        const dzScale = iz === 0 || iz === segs ? step : twoStep;
        const nx = (heights[iL] ?? 0) - (heights[iR] ?? 0);
        const nz = (heights[iD] ?? 0) - (heights[iU] ?? 0);
        const ny = (dxScale + dzScale) * 0.5;
        const inv = 1 / Math.max(0.0001, Math.sqrt(nx * nx + ny * ny + nz * nz));
        normals[i * 3] = nx * inv;
        normals[i * 3 + 1] = ny * inv;
        normals[i * 3 + 2] = nz * inv;
        if (i % vs === vs - 1) {
            await task.wait();
        }
    }

    const geo = new PlaneGeometry(1, 1, segs, segs);
    geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new Float32BufferAttribute(normals, 3));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const mat = new ShaderMaterial({
        uniforms: terrainUniforms,
        vertexShader: terrainVert,
        fragmentShader: terrainFrag,
        lights: true,
        fog: true,
    });
    const mesh = new Mesh(geo, mat);
    mesh.name = "HabTerrain";
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    return mesh;
}

// ---- water -------------------------------------------------------------------------------
const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: SUN_DIR.clone() },
    uShallow: { value: new Color(0x16a8c8) },
    uDeep: { value: new Color(0x0b5294) },
    uFoam: { value: new Color(0xf4fcff) },
    uSunColor: { value: new Color(0xfff4cc) },
};

let waterMat: ShaderMaterial<typeof waterUniforms> | undefined = undefined;

/** Flips water culling to match camera side (enables backface culling above water). */
export function setWaterUnderwater(under: boolean): void {
    if (waterMat === undefined) {
        return;
    }
    const want = under ? BackSide : FrontSide;
    if (waterMat.side !== want) {
        waterMat.side = want;
    }
}

async function buildWaterAsync(): Promise<Mesh> {
    // Scoped tightly to the lake bowl (+margin) instead of a huge 180x180 world plane.
    const width = LAKE_RX * 2 + 18;
    const height = LAKE_RZ * 2 + 18;
    const segs = lowTier() ? 36 : 48;
    const row = segs + 1;
    const count = row * row;
    const halfW = width * 0.5;
    const halfH = height * 0.5;
    const stepX = width / segs;
    const stepZ = height / segs;

    const vs = vertSlice();
    const positions = new Float32Array(count * 3);
    const depths = new Float32Array(count);

    for (let i = 0; i < count; i++) {
        const ix = i % row;
        const iz = Math.floor(i / row);
        const x = LAKE_X - halfW + ix * stepX;
        const z = LAKE_Z - halfH + iz * stepZ;
        positions[i * 3] = x;
        positions[i * 3 + 1] = WATER_Y;
        positions[i * 3 + 2] = z;
        const d = waterDepthAt(x, z);
        depths[i] = d > 0 ? d : 0;
        if (i % vs === vs - 1) {
            await task.wait();
        }
    }

    const geo = new PlaneGeometry(1, 1, segs, segs);
    geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geo.setAttribute("aDepth", new Float32BufferAttribute(depths, 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const mat = new ShaderMaterial({
        uniforms: waterUniforms,
        vertexShader: waterVert,
        fragmentShader: waterFrag,
        transparent: true,
        depthWrite: false,
        side: FrontSide,
        fog: true,
    });
    waterMat = mat;
    const mesh = new Mesh(geo, mat);
    mesh.name = "HabWater";
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
}

// ---- props, swaying kelp & fluttering butterflies ----------------------------------------
type Cloud = { obj: Object3D; homeX: number; drift: number };
type Kelp = { obj: Object3D; baseRy: number; phase: number };
type Butterfly = {
    root: Object3D;
    wingL: Object3D | undefined;
    wingR: Object3D | undefined;
    cx: number;
    cz: number;
    r: number;
    phase: number;
    speed: number;
    flap: number;
};

const clouds: Cloud[] = [];
const kelps: Kelp[] = [];
const butterflies: Butterfly[] = [];

function kindCastsShadow(kind: string): boolean {
    return (
        kind.startsWith("Tree")
        || kind.startsWith("Bush")
        || kind.startsWith("Rock")
        || kind === "Log"
        || kind === "Reed"
        || kind === "Mushroom"
        || kind === "Dock"
        || kind === "StoneArch"
        || kind === "Signpost"
    );
}

type ProgressFn = (label: string, progress: number) => void;

const cloudMatMain = new MeshBasicMaterial({ color: 0xffffff });
const cloudMatShade = new MeshBasicMaterial({ color: 0xe6f2fa });

// ---- living foliage: GPU wind sway (TSL position node) + sunlight glowing through leaves ------
// Each foliage part gets its own material clone (instances of a prototype still share it, so batching
// is kept) with a `translucency` glow and, for most parts, a small TSL position sway that is
// phase-shifted by world position so neighbouring trees move independently.
type FoliageSpec = { amp: number; tip: number; glow: number; speed: number };

const FOLIAGE: Record<string, FoliageSpec> = {
    // tree canopies, pine tiers and bushes: the whole clump rocks gently (tip 0 = rigid sway)
    DeepA: { amp: 0.03, tip: 0, glow: 0.32, speed: 1.0 },
    MidCenter: { amp: 0.042, tip: 0, glow: 0.3, speed: 1.1 },
    TopA: { amp: 0.058, tip: 0, glow: 0.4, speed: 1.25 },
    CanA: { amp: 0.05, tip: 0, glow: 0.4, speed: 1.2 },
    SunA: { amp: 0.065, tip: 0, glow: 0.45, speed: 1.4 },
    DeepA_1: { amp: 0.03, tip: 0, glow: 0.34, speed: 1.0 },
    MidA: { amp: 0.05, tip: 0, glow: 0.36, speed: 1.15 },
    TopA_1: { amp: 0.065, tip: 0, glow: 0.42, speed: 1.3 },
    Tier1: { amp: 0.018, tip: 0, glow: 0.3, speed: 0.9 },
    Tier2: { amp: 0.034, tip: 0, glow: 0.3, speed: 1.05 },
    Tier4: { amp: 0.05, tip: 0, glow: 0.34, speed: 1.2 },
    PuffA: { amp: 0.012, tip: 0, glow: 0.32, speed: 1.3 },
    PuffC: { amp: 0.014, tip: 0, glow: 0.3, speed: 1.2 },
    PuffSun: { amp: 0.018, tip: 0, glow: 0.36, speed: 1.45 },
    PuffA_1: { amp: 0.012, tip: 0, glow: 0.32, speed: 1.25 },
    PuffC_1: { amp: 0.014, tip: 0, glow: 0.3, speed: 1.2 },
    PuffSun_1: { amp: 0.018, tip: 0, glow: 0.36, speed: 1.4 },
    // grass blades, fern fronds, reeds and kelp: the root stays planted and the tip bends (tip = metres)
    Frond0: { amp: 0.04, tip: 0.32, glow: 0.42, speed: 1.5 },
    Frond1: { amp: 0.048, tip: 0.32, glow: 0.46, speed: 1.6 },
    Blade0: { amp: 0.05, tip: 0.45, glow: 0.4, speed: 1.9 },
    Blade1: { amp: 0.06, tip: 0.45, glow: 0.44, speed: 2.05 },
    Stalk0: { amp: 0.03, tip: 0.6, glow: 0.3, speed: 1.4 },
    Stalk1: { amp: 0.035, tip: 0.6, glow: 0.3, speed: 1.5 },
    Kelp0: { amp: 0.13, tip: 1.5, glow: 0.35, speed: 0.9 },
    Kelp1: { amp: 0.11, tip: 1.3, glow: 0.35, speed: 1.0 },
    // floating lily pads (glow only) and flower petals (tiny flutter)
    Pad: { amp: 0, tip: 0, glow: 0.42, speed: 1.0 },
    Pad2: { amp: 0, tip: 0, glow: 0.46, speed: 1.0 },
    P0_0: { amp: 0.008, tip: 0, glow: 0.42, speed: 2.1 },
    P0_1: { amp: 0.008, tip: 0, glow: 0.42, speed: 2.1 },
    P0_0_1: { amp: 0.008, tip: 0, glow: 0.42, speed: 2.2 },
    P0_1_1: { amp: 0.008, tip: 0, glow: 0.42, speed: 2.2 },
    P0_0_2: { amp: 0.008, tip: 0, glow: 0.42, speed: 2.3 },
    P0_1_2: { amp: 0.008, tip: 0, glow: 0.42, speed: 2.3 },
    // moss on the stone arch
    ArchMossTop: { amp: 0.016, tip: 0, glow: 0.35, speed: 1.2 },
};

let foliageSeed = 0;

function prepareFoliage(proto: Object3D): void {
    // Phones keep the plain baked materials: no node-material wind expressions, no translucency and
    // no per-part material clones. Only the desktop tiers get the living foliage shading.
    if (lowTier()) {
        return;
    }
    proto.traverse((o: Object3D) => {
        if (!(o instanceof Mesh)) {
            return;
        }
        const spec = FOLIAGE[o.name];
        if (spec === undefined) {
            return;
        }
        const base = o.material;
        if (!(base instanceof MeshStandardMaterial)) {
            return;
        }
        const mat = base.clone();
        mat.translucency = spec.glow;
        foliageSeed += 1;
        // Constant phase per part kind so neighbouring trees do not sway in lockstep.
        const phase = (foliageSeed * 1.618) % 6.283;
        if (spec.amp > 0) {
            const t = time.mul(spec.speed);
            const along = positionWorld.x.mul(0.21).add(positionWorld.z.mul(0.16)).add(phase);
            // A slow 0..1 gust changes how strongly each wave pushes.
            const gust = sin(time.mul(0.37).add(phase)).mul(0.22).add(0.78);
            const bendX = sin(t.add(along)).mul(spec.amp).mul(gust);
            const bendZ = sin(t.mul(0.83).add(along.mul(1.31)).add(1.7)).mul(spec.amp * 0.38);
            if (spec.tip > 0) {
                // Root stays planted, the tip bends the most (smoothstep from the part origin to tip metres).
                const tip = smoothstep(0.0, spec.tip, positionLocal.y);
                mat.positionNode = positionLocal.add(vec3(bendX.mul(tip), 0, bendZ.mul(tip)));
            } else {
                mat.positionNode = positionLocal.add(vec3(bendX, 0, bendZ));
            }
        }
        o.material = mat;
    });
}

async function buildPropsAsync(protoRoot: Object3D, onProgress?: ProgressFn): Promise<void> {
    const protoCache = new Map<string, Object3D>();
    const total = PROPS.length;
    const allowShadows = qualityTier() > 0;
    let placed = 0;
    for (const spot of PROPS) {
        let proto = protoCache.get(spot.kind);
        if (proto === undefined) {
            proto = protoRoot.getObjectByName(spot.kind);
            if (proto === undefined) {
                placed++;
                continue;
            }
            prepareFoliage(proto);
            protoCache.set(spot.kind, proto);
        }
        const inst = proto.clone(true);
        const gy = spot.y === spot.y ? spot.y : groundH(spot.x, spot.z);
        inst.position.set(spot.x, gy - 0.03, spot.z);
        inst.rotation.set(0, spot.ry, 0);
        inst.scale.set(spot.s, spot.s, spot.s);
        if (spot.kind === "Log") {
            inst.position.y = gy + 0.01 * spot.s;
        } else if (spot.kind === "Dock") {
            inst.position.y = gy;
        }
        const casts = allowShadows && kindCastsShadow(spot.kind);
        let cloudSub = 0;
        inst.traverse((o: Object3D) => {
            if (o instanceof Mesh) {
                o.castShadow = casts;
                o.receiveShadow = allowShadows && spot.kind !== "Cloud";
                if (spot.kind === "Cloud") {
                    o.material = cloudSub === 0 ? cloudMatMain : cloudMatShade;
                    cloudSub++;
                }
            }
        });
        habRoot.add(inst);
        if (spot.kind === "Cloud") {
            clouds.push({ obj: inst, homeX: spot.x, drift: 0.45 + (clouds.length % 4) * 0.14 });
        } else if (spot.kind === "Seaweed") {
            kelps.push({ obj: inst, baseRy: spot.ry, phase: spot.x * 0.7 + spot.z * 0.5 });
        }
        placed++;
        // Phones clone fewer props per frame so each loading slice stays light for the interpreter.
        const propBatch = lowTier() ? 3 : 8;
        if (placed % propBatch === 0) {
            if (onProgress !== undefined) {
                onProgress("Planting trees & flowers...", 0.34 + 0.56 * (placed / Math.max(1, total)));
            }
            await task.wait();
        }
    }

    // Fluttering colorful butterflies around the meadow flower clusters
    const bProto = protoRoot.getObjectByName("Butterfly");
    if (bProto !== undefined) {
        for (let i = 0; i < BUTTERFLY_SPOTS.length; i++) {
            const sp = BUTTERFLY_SPOTS[i];
            if (sp === undefined) continue;
            const inst = bProto.clone(true);
            inst.scale.set(0.75, 0.75, 0.75);
            habRoot.add(inst);
            butterflies.push({
                root: inst,
                wingL: inst.getObjectByName("WingL"),
                wingR: inst.getObjectByName("WingR"),
                cx: sp.x,
                cz: sp.z,
                r: sp.r,
                phase: i * 1.13,
                speed: 0.65 + (i % 4) * 0.16,
                flap: 11.5 + (i % 3) * 1.8,
            });
            const bfBatch = lowTier() ? 1 : 3;
            if (i % bfBatch === bfBatch - 1) {
                await task.wait();
            }
        }
    }
}

// ---- 3D wooden welcome sign ("DINO PARK") built with Clay 0.6 TextGeometry + Fredoka font ----------
function buildParkSign(font: Font, title: string, boardColor: number = 0x2f6aa3): Group {
    const g = new Group();
    g.name = "ParkSign";
    const shadow = qualityTier() > 0;
    const wood = new MeshStandardMaterial({ color: 0x9a653c, roughness: 0.82 });
    const woodDark = new MeshStandardMaterial({ color: 0x7a4b2a, roughness: 0.85 });
    const boardMat = new MeshStandardMaterial({ color: boardColor, roughness: 0.55 });
    const faceMat = new MeshStandardMaterial({ color: 0xfbe9ad, roughness: 0.38 });
    const sideMat = new MeshStandardMaterial({ color: 0xe0a23c, roughness: 0.5 });
    for (const side of [-1, 1]) {
        const post = new Mesh(new BoxGeometry(0.12, 2.0, 0.12), wood);
        post.position.set(side * 0.96, 1.0, -0.05);
        post.castShadow = shadow;
        post.receiveShadow = shadow;
        g.add(post);
        const cap = new Mesh(new BoxGeometry(0.18, 0.07, 0.18), woodDark);
        cap.position.set(side * 0.96, 2.03, -0.05);
        cap.castShadow = shadow;
        g.add(cap);
    }
    const board = new Mesh(new BoxGeometry(2.56, 0.78, 0.09), boardMat);
    board.position.set(0, 1.46, 0);
    board.castShadow = shadow;
    board.receiveShadow = shadow;
    g.add(board);
    // thin cream trim above and below the lettering
    for (const dy of [-0.34, 0.34]) {
        const trim = new Mesh(new BoxGeometry(2.2, 0.035, 0.02), faceMat);
        trim.position.set(0, 1.46 + dy, 0.052);
        g.add(trim);
    }
    const geo = new TextGeometry(title, {
        font,
        size: 0.4,
        depth: 0.05,
        curveSegments: 5,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.008,
        bevelSegments: 2,
    });
    geo.center();
    const text = new Mesh(geo, [faceMat, sideMat]);
    text.position.set(0, 1.47, 0.07);
    g.add(text);
    return g;
}

// ---- Dino Home meadow: one nest per built dino (cushion tinted like the species) + snack bowl --------
const NEST_COLOR: Record<DinoId, number> = {
    trike: 0x3cb8dc,
    trex: 0xeb524b,
    brachio: 0x62cbe8,
    steg: 0x9fd15a,
    ptero: 0xffd645,
    sarc: 0x2a8db0,
    mega: 0x3b7cb8,
    anky: 0xf5973d,
    para: 0xf46d8f,
};
const homeRoot = new Group();
homeRoot.name = "DinoHome";
habRoot.add(homeRoot);
let homeNests: Group | undefined = undefined;
const nestIds: DinoId[] = [];
let homeDecorBuilt = false;
let natureProtoRoot: Object3D | undefined = undefined;

/** Updates the nest ring for the dinos built so far (called each time the valley opens). */
export function updateDinoHomeNests(built: readonly DinoId[]): void {
    // The nine nests (one per species, each with its own tinted cushion material) are created once;
    // later visits only toggle visibility so entering / leaving never creates or frees GPU resources.
    if (homeNests === undefined) {
        const protoRoot = natureProtoRoot;
        if (protoRoot === undefined) {
            return;
        }
        const nestProto = protoRoot.getObjectByName("Nest");
        if (nestProto === undefined) {
            return;
        }
        const allowShadows = qualityTier() > 0;
        const grp = new Group();
        grp.name = "HomeNests";
        for (let i = 0; i < DINOS.length; i++) {
            const def = DINOS[i];
            if (def === undefined) {
                continue;
            }
            const spot = nestSpot(i);
            const nest = nestProto.clone(true);
            nest.position.set(spot.x, groundH(spot.x, spot.z) - 0.02, spot.z);
            nest.rotation.set(0, spot.ry, 0);
            nest.scale.set(0.92, 0.92, 0.92);
            const tint = NEST_COLOR[def.id];
            nest.traverse((o: Object3D) => {
                if (o instanceof Mesh) {
                    o.castShadow = allowShadows;
                    o.receiveShadow = allowShadows;
                    if (o.name === "NestCushion") {
                        const m = o.material;
                        if (m instanceof MeshStandardMaterial) {
                            const c = m.clone();
                            c.color.set(tint);
                            o.material = c;
                        }
                    }
                }
            });
            grp.add(nest);
            nestIds.push(def.id);
        }
        homeRoot.add(grp);
        homeNests = grp;
    }
    const g = homeNests;
    for (let i = 0; i < nestIds.length; i++) {
        const nest = g.children[i];
        if (nest === undefined) {
            continue;
        }
        let has = false;
        for (const id of built) {
            if (id === nestIds[i]) {
                has = true;
                break;
            }
        }
        nest.visible = has;
    }
}

/** Debug/tests: how many Dino Home nests are currently shown (one per built dino). */
export function homeNestCount(): number {
    const g = homeNests;
    if (g === undefined) {
        return 0;
    }
    let n = 0;
    for (const c of g.children) {
        if (c !== undefined && c.visible) {
            n += 1;
        }
    }
    return n;
}

// ---- GPU ambient particles (sunlit meadow pollen + underwater reef bubbles) --------------
const pollen = new ParticleEmitter();
pollen.shape = ParticleEmitterShape.Box;
pollen.scale.set(34, 6, 34);
pollen.position.set(4, 4.5, 4);
pollen.rate = 18;
pollen.lifetime = new NumberRange(4.0, 7.0);
pollen.speed = new NumberRange(0.15, 0.45);
pollen.size = new NumberSequence(0.06, 0.12);
pollen.transparency = new NumberSequence(0.55, 1.0);
pollen.color = new ColorSequence(new Color(1.0, 0.97, 0.78), new Color(1.0, 1.0, 0.92));
pollen.lightEmission = 0.65;
pollen.acceleration = new Vector3(0.06, 0.04, -0.04);
pollen.enabled = false;
habRoot.add(pollen);

const reefBubbles: ParticleEmitter[] = [];
for (let i = 0; i < BUBBLE_SPOTS.length; i++) {
    const sp = BUBBLE_SPOTS[i];
    if (sp === undefined) continue;
    const em = new ParticleEmitter();
    em.shape = ParticleEmitterShape.Sphere;
    em.scale.set(0.6, 0.3, 0.6);
    em.position.set(sp.x, sp.y, sp.z);
    em.rate = 5;
    em.lifetime = new NumberRange(1.8, 3.2);
    em.speed = new NumberRange(0.45, 0.85);
    em.size = new NumberSequence(0.08, 0.16);
    em.transparency = new NumberSequence(0.35, 0.92);
    em.color = new ColorSequence(new Color(0.75, 0.96, 1.0), new Color(1.0, 1.0, 1.0));
    em.lightEmission = 0.45;
    em.acceleration = new Vector3(0, 0.35, 0);
    em.enabled = false;
    habRoot.add(em);
    reefBubbles.push(em);
}

function applyParticleTexture(tex: Texture): void {
    pollen.texture = tex;
    for (const em of reefBubbles) {
        em.texture = tex;
    }
}

/** Enables/disables ambient habitat particle emitters on enter/exit (skipped on Tier 0). */
export function setWorldParticles(on: boolean): void {
    const active = on && qualityTier() > 0;
    pollen.enabled = active;
    if (!active) {
        pollen.clear();
    }
    for (const em of reefBubbles) {
        em.enabled = active;
        if (!active) {
            em.clear();
        }
    }
}

// ---- Pooled expanding water ripple rings -------------------------------------------------
type Ripple = { mesh: Mesh; mat: MeshBasicMaterial; life: number; max: number; maxScale: number };
const RIPPLE_N = 12;
const rippleGeo = new RingGeometry(0.28, 0.36, 20);
rippleGeo.rotateX(-Math.PI / 2);
const ripples: Ripple[] = [];
let rippleCursor = 0;

for (let i = 0; i < RIPPLE_N; i++) {
    const mat = new MeshBasicMaterial({
        color: 0xe6fbff,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        side: DoubleSide,
    });
    const m = new Mesh(rippleGeo, mat);
    m.visible = false;
    m.renderOrder = 3;
    habRoot.add(m);
    ripples.push({ mesh: m, mat: mat, life: 0, max: 1.1, maxScale: 3.0 });
}

export function spawnRipple(x: number, z: number, maxScale: number = 2.8): void {
    const r = ripples[rippleCursor % RIPPLE_N];
    rippleCursor++;
    if (r === undefined) return;
    r.mesh.visible = true;
    r.mesh.position.set(x, WATER_Y + 0.03, z);
    r.mesh.scale.set(0.45, 1, 0.45);
    r.maxScale = maxScale;
    r.max = 1.15;
    r.life = r.max;
    r.mat.opacity = 0.62;
}


let worldBuilt = false;
let worldBuilding = false;
let terrainAdded = false;
let waterAdded = false;

/** True once the habitat terrain, water and props are all in the scene. */
export function isWorldBuilt(): boolean {
    return worldBuilt;
}

/** True while habitat scenery is actively being constructed across frames. */
export function isWorldBuilding(): boolean {
    return worldBuilding;
}

/**
 * Builds the habitat scenery a few pieces per frame, strictly paused from audio synthesis, so
 * opening the habitat stays well inside Clay's two-second script budget on phones.
 */
export async function buildWorldScenery(onProgress?: ProgressFn): Promise<void> {
    if (worldBuilt || worldBuilding) {
        return;
    }
    worldBuilding = true;
    setAudioPaused(true);
    try {
        await task.wait();
        if (onProgress !== undefined) onProgress("Loading forest & lake...", 0.08);
        const natureModel = await loadNatureAsync();
        natureProtoRoot = natureModel.scene;
        await task.wait();
        const soft = await assets.loadTextureAsync("assets/textures/particle_soft.svg");
        applyParticleTexture(soft);
        await task.wait();

        if (!terrainAdded) {
            if (onProgress !== undefined) onProgress("Shaping the hills...", 0.18);
            habRoot.add(await buildTerrainAsync());
            terrainAdded = true;
            await task.wait();
        }
        if (!waterAdded) {
            if (onProgress !== undefined) onProgress("Filling the lake...", 0.28);
            habRoot.add(await buildWaterAsync());
            waterAdded = true;
            await task.wait();
        }
        await buildPropsAsync(natureModel.scene, onProgress);
        await task.wait();
        // Carved wooden welcome board beside the path (3D text with the rounded Fredoka font).
        // Desktop tiers only: phones skip the font parse and 3D text generation in the loading slice.
        if (!lowTier()) {
            const sign = buildParkSign(new Font("assets/fonts/Fredoka.ttf", { wght: 700 }), "DINO PARK");
            const signX = 2.75;
            const signZ = 13.1;
            sign.position.set(signX, groundH(signX, signZ) - 0.02, signZ);
            sign.rotation.y = Math.atan2(SPAWN_X - signX, SPAWN_Z - signZ);
            habRoot.add(sign);
            await task.wait();
        }
        // Dino Home meadow: snack bowl in the middle; desktop tiers also get a carved DINO HOME board.
        if (!homeDecorBuilt) {
            const bowlProto = natureModel.scene.getObjectByName("SnackBowl");
            if (bowlProto !== undefined) {
                const allow = qualityTier() > 0;
                const bowl = bowlProto.clone(true);
                bowl.position.set(HOME_X, groundH(HOME_X, HOME_Z) - 0.02, HOME_Z);
                bowl.scale.set(1.05, 1.05, 1.05);
                bowl.traverse((o: Object3D) => {
                    if (o instanceof Mesh) {
                        o.castShadow = allow;
                        o.receiveShadow = allow;
                    }
                });
                homeRoot.add(bowl);
            }
            if (!lowTier()) {
                const homeSign = buildParkSign(new Font("assets/fonts/Fredoka.ttf", { wght: 700 }), "DINO HOME", 0x2f8f7a);
                const hx = HOME_X - 3.2;
                const hz = HOME_Z + 2.4;
                homeSign.position.set(hx, groundH(hx, hz) - 0.02, hz);
                homeSign.rotation.y = Math.atan2(SPAWN_X - hx, SPAWN_Z - hz);
                homeRoot.add(homeSign);
                await task.wait();
            }
            homeDecorBuilt = true;
        }
        if (onProgress !== undefined) onProgress("Waking up Dino Valley...", 0.94);
        worldBuilt = true;
    } finally {
        worldBuilding = false;
        setAudioPaused(false);
    }
}

// ---- queries for the player & creatures --------------------------------------------------
export type Point2 = { x: number; z: number };

/** Pushes a circle at (x, z) out of tree trunks, rocks and logs. Also keeps it inside the valley. */
export function resolveCollisions(x: number, z: number, radius: number): Point2 {
    let px = x;
    let pz = z;
    for (const c of colliders) {
        const dx = px - c.x;
        const dz = pz - c.z;
        const min = c.r + radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min) {
            const d = Math.sqrt(d2);
            if (d < 0.0001) {
                px += min;
            } else {
                const k = min / d;
                px = c.x + dx * k;
                pz = c.z + dz * k;
            }
        }
    }
    const r = Math.sqrt(px * px + pz * pz);
    const maxR = WORLD_R - 9;
    if (r > maxR) {
        const k = maxR / r;
        px *= k;
        pz *= k;
    }
    return { x: px, z: pz };
}

// ---- per-frame scenery update ------------------------------------------------------------
let clock = 0;

export function updateWorld(dt: number, camX: number, camZ: number): void {
    if (!worldBuilt) {
        return;
    }
    clock += dt;
    terrainUniforms.uTime.value = clock;
    waterUniforms.uTime.value = clock;

    // Keep sunlit meadow pollen centred softly around the exploring player
    if (pollen.enabled) {
        pollen.position.set(camX, Math.max(groundH(camX, camZ), WATER_Y) + 3.2, camZ);
    }

    for (const c of clouds) {
        c.obj.position.x += c.drift * dt;
        if (c.obj.position.x > c.homeX + 60) {
            c.obj.position.x = c.homeX - 60;
        }
    }

    // Only animate kelp when near the lake.
    const ldx = camX - LAKE_X;
    const ldz = camZ - LAKE_Z;
    if (ldx * ldx + ldz * ldz < 36 * 36) {
        for (const k of kelps) {
            k.obj.rotation.set(
                Math.sin(clock * 1.15 + k.phase) * 0.09,
                k.baseRy,
                Math.cos(clock * 0.9 + k.phase * 1.3) * 0.09,
            );
        }
    }

    for (const b of butterflies) {
        const t = clock * b.speed + b.phase;
        const x = b.cx + Math.cos(t) * b.r + Math.sin(t * 2.1) * 0.45;
        const z = b.cz + Math.sin(t * 0.9) * b.r * 0.85;
        const y = groundH(x, z) + 0.85 + Math.sin(t * 2.6 + b.phase) * 0.38;
        const vx = -Math.sin(t) * b.r + Math.cos(t * 2.1) * 0.95;
        const vz = Math.cos(t * 0.9) * b.r * 0.76;
        b.root.position.set(x, y, z);
        b.root.rotation.set(0, Math.atan2(-vz, vx), Math.sin(t * 2.6) * 0.14);
        const flapA = 0.25 + Math.sin(clock * b.flap + b.phase) * 0.68;
        if (b.wingL !== undefined) b.wingL.rotation.x = flapA;
        if (b.wingR !== undefined) b.wingR.rotation.x = -flapA;
    }

    for (const r of ripples) {
        if (r.life <= 0) continue;
        r.life -= dt;
        if (r.life <= 0) {
            r.mesh.visible = false;
            continue;
        }
        const u = 1 - r.life / r.max;
        const sc = 0.45 + (r.maxScale - 0.45) * (1 - (1 - u) * (1 - u));
        r.mesh.scale.set(sc, 1, sc);
        r.mat.opacity = 0.58 * (1 - u);
    }
}

/** Applies the crisp, sunny outdoor look (called on habitat enter; playroom values are restored on exit). */
export function applyHabitatLook(): void {
    const tier = qualityTier();
    habSun.castShadow = tier > 0;
    bounce.visible = tier > 0;
    hemi.intensity = tier === 0 ? 0.92 : 0.56;
    hemi.groundColor.set(tier === 0 ? 0xb4cfa8 : 0x5c8c3e);
    if (tier === 0) {
        habSun.shadow.cascades = undefined;
    }
    renderer.toneMappingExposure = 0.92;
    renderer.bloom.enabled = tier > 0;
    renderer.bloom.threshold = 1.28;
    renderer.bloom.strength = tier >= 2 ? 0.08 : 0.05;
    renderer.bloom.radius = 0.32;
    if (habRoot.visible) {
        setWorldParticles(true);
    }
}
onTierChange(() => {
    if (habRoot.visible) {
        applyHabitatLook();
    }
});
