// Habitat scenery: procedural lit+shadowed terrain shader, sparkling turquoise water shader,
// sunny morning sky + cascaded sun rig, storybook nature/landmark clones from assets/models/nature.glb,
// fluttering meadow butterflies, swaying underwater kelp, water ripple rings, and GPU ambient particles.
import {
    Color,
    DirectionalLight,
    DoubleSide,
    Float32BufferAttribute,
    Group,
    HemisphereLight,
    Mesh,
    MeshBasicMaterial,
    Object3D,
    PlaneGeometry,
    RingGeometry,
    ShaderMaterial,
    Texture,
    Vector2,
    Vector3,
} from "three";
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
    PROPS,
    WATER_Y,
    WORLD_R,
    colliders,
    groundH,
    waterDepthAt,
} from "./ground";
import { loadNatureAsync } from "../game/models";
import { onTierChange, qualityTier } from "../game/perf";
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
const hemi = new HemisphereLight(0xc2e2ff, 0x5c8c3e, 0.52);
habRoot.add(hemi);

const highEnd = qualityTier() >= 2;
export const habSun = new DirectionalLight(0xfff1d2, 2.45);
habSun.castShadow = true;
habSun.shadow.mapSize.set(highEnd ? 2048 : 1024, highEnd ? 2048 : 1024);
habSun.shadow.camera.near = 1;
habSun.shadow.camera.far = 68;
habSun.shadow.bias = -0.0005;
habSun.shadow.normalBias = 0.04;
habSun.shadow.radius = 2.4;
habSun.shadow.cascades = { count: highEnd ? 2 : 1, splitMode: "practical", practicalLambda: 0.58, lightMargin: 12, fade: true };
habSun.position.copy(SUN_DIR).multiplyScalar(70);
habRoot.add(habSun);
habRoot.add(habSun.target);

// Cool sky rim bounce from the opposite side so shaded tree & dino sides stay colourful.
const bounce = new DirectionalLight(0xaad2ff, 0.24);
bounce.position.set(0.5, 0.38, -0.7).multiplyScalar(40);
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

function buildTerrain(): Mesh {
    const size = 200;
    const segs = 128;
    const geo = new PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.getAttribute("position");
    if (pos !== undefined) {
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            pos.setY(i, groundH(x, z));
        }
        pos.needsUpdate = true;
    }
    geo.computeVertexNormals();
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

function buildWater(): Mesh {
    const geo = new PlaneGeometry(180, 180, 96, 96);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, WATER_Y, 0);
    const pos = geo.getAttribute("position");
    const depths = new Float32Array(pos !== undefined ? pos.count : 0);
    if (pos !== undefined) {
        for (let i = 0; i < pos.count; i++) {
            const d = waterDepthAt(pos.getX(i), pos.getZ(i));
            depths[i] = d > 0 ? d : 0;
        }
    }
    geo.setAttribute("aDepth", new Float32BufferAttribute(depths, 1));
    const mat = new ShaderMaterial({
        uniforms: waterUniforms,
        vertexShader: waterVert,
        fragmentShader: waterFrag,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        fog: true,
    });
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

async function buildPropsAsync(protoRoot: Object3D): Promise<void> {
    const protoCache = new Map<string, Object3D>();
    let placed = 0;
    for (const spot of PROPS) {
        let proto = protoCache.get(spot.kind);
        if (proto === undefined) {
            proto = protoRoot.getObjectByName(spot.kind);
            if (proto === undefined) {
                continue;
            }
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
        const casts = kindCastsShadow(spot.kind);
        inst.traverse((o: Object3D) => {
            if (o instanceof Mesh) {
                o.castShadow = casts;
                o.receiveShadow = spot.kind !== "Cloud";
            }
        });
        habRoot.add(inst);
        if (spot.kind === "Cloud") {
            clouds.push({ obj: inst, homeX: spot.x, drift: 0.45 + (clouds.length % 4) * 0.14 });
        } else if (spot.kind === "Seaweed") {
            kelps.push({ obj: inst, baseRy: spot.ry, phase: spot.x * 0.7 + spot.z * 0.5 });
        }
        placed++;
        if (placed % 24 === 0) {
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
            if (i % 4 === 3) {
                await task.wait();
            }
        }
    }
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

/** Enables/disables ambient habitat particle emitters on enter/exit. */
export function setWorldParticles(on: boolean): void {
    pollen.enabled = on;
    if (!on) {
        pollen.clear();
    }
    for (const em of reefBubbles) {
        em.enabled = on;
        if (!on) {
            em.clear();
        }
    }
}

// ---- Pooled expanding water ripple rings -------------------------------------------------
type Ripple = { mesh: Mesh; mat: MeshBasicMaterial; life: number; max: number; maxScale: number };
const RIPPLE_N = 16;
const rippleGeo = new RingGeometry(0.28, 0.36, 28);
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

/** True once the habitat terrain, water and props are all in the scene. */
export function isWorldBuilt(): boolean {
    return worldBuilt;
}

/**
 * Builds the habitat scenery a few pieces per frame, so opening the habitat never blocks a phone frame
 * and the top-level setup stays inside Clay's two-second script budget.
 */
export async function buildWorldScenery(): Promise<void> {
    if (worldBuilt || worldBuilding) {
        return;
    }
    worldBuilding = true;
    await task.wait();
    // Background loads: synchronous assets.* at setup cost phones the whole two-second startup budget.
    const natureModel = await loadNatureAsync();
    const soft = await assets.loadTextureAsync("assets/textures/particle_soft.svg");
    applyParticleTexture(soft);
    await task.wait();
    habRoot.add(buildTerrain());
    await task.wait();
    habRoot.add(buildWater());
    await task.wait();
    await buildPropsAsync(natureModel.scene);
    worldBuilt = true;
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
    pollen.position.set(camX, Math.max(groundH(camX, camZ), WATER_Y) + 3.2, camZ);

    for (const c of clouds) {
        c.obj.position.x += c.drift * dt;
        if (c.obj.position.x > c.homeX + 60) {
            c.obj.position.x = c.homeX - 60;
        }
    }

    for (const k of kelps) {
        k.obj.rotation.set(
            Math.sin(clock * 1.15 + k.phase) * 0.09,
            k.baseRy,
            Math.cos(clock * 0.9 + k.phase * 1.3) * 0.09,
        );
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
    renderer.toneMappingExposure = 0.92;
    renderer.bloom.enabled = tier > 0;
    renderer.bloom.threshold = 1.28;
    renderer.bloom.strength = tier >= 2 ? 0.08 : 0.05;
    renderer.bloom.radius = 0.32;
}
onTierChange(() => {
    if (habRoot.visible) {
        applyHabitatLook();
    }
});
