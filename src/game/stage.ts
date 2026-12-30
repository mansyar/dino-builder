import {
    ACESFilmicToneMapping,
    Color,
    DirectionalLight,
    Float32BufferAttribute,
    Fog,
    Group,
    HemisphereLight,
    Mesh,
    MeshPhysicalMaterial,
    MeshStandardMaterial,
    Object3D,
    PCFShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    RectAreaLight,
    RepeatWrapping,
    SRGBColorSpace,
    ShaderMaterial,
    Texture,
    Vector3,
} from "three";
import { assets, renderer, scene, Sky, task } from "clay";
import { applyQualityRenderer, lowTier, onTierChange, qualityTier, watchFrameTime } from "./perf";
import sunbeamVert from "./sunbeam.vert.glsl";
import sunbeamFrag from "./sunbeam.frag.glsl";


export type Pose = { px: number; py: number; pz: number; tx: number; ty: number; tz: number };

/** Close hero shot: picker, celebration and the finished dino. */
export const PICK_POSE: Pose = { px: 1.5, py: 2.12, pz: 4.35, tx: 0.0, ty: 0.72, tz: 0.0 };
/** Higher tabletop view that shows the mat, the play area and the parts tray. */
export const BUILD_POSE: Pose = { px: 0, py: 4.45, pz: 5.95, tx: 0, ty: 0.36, tz: 0.42 };
/** Closer view used once every part is seated and only screws are left. */
export const BUILD_CLOSE_POSE: Pose = { px: 0, py: 3.55, pz: 5.2, tx: 0, ty: 0.52, tz: 0.24 };

export const camera = new PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 90);

// Quality profile: phones draw fewer pixels without MSAA, bloom or shadows (see perf.ts).
applyQualityRenderer();
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.88;
renderer.shadowMap.enabled = qualityTier() > 0;
renderer.shadowMap.type = PCFShadowMap;
renderer.bloom.enabled = qualityTier() > 0;
renderer.bloom.threshold = 1.18;
renderer.bloom.strength = 0.18;
renderer.bloom.radius = 0.28;

scene.background = new Color(0xe4f0f5);
scene.fog = new Fog(0xe4f0f5, 19, 44);

// Balanced toy-photography lighting rig: cool sky bounce, warm sunlit key, overhead softbox
// for glossy ABS clearcoat highlights, and cool rear rim for crisp silhouette separation.
const hemi = new HemisphereLight(0xedf5ff, 0xc49f74, 0.56);

const highEnd = qualityTier() >= 2;
const sun = new DirectionalLight(0xffefd0, 1.92);
sun.position.set(-4.2, 8.8, 6.2);
sun.target.position.set(0, 0.45, 0.2);
sun.castShadow = qualityTier() > 0;
sun.shadow.mapSize.set(highEnd ? 2048 : 1024, highEnd ? 2048 : 1024);
sun.shadow.radius = highEnd ? 3.5 : 2;
sun.shadow.camera.left = -6.8;
sun.shadow.camera.right = 6.8;
sun.shadow.camera.top = 6.0;
sun.shadow.camera.bottom = -5.4;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 28;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.024;

// Overhead studio softbox illuminates clearcoat on MeshPhysicalMaterial plastic toys.
// (the softbox is the priciest light, so only the high profile keeps it on.)
const softbox = new RectAreaLight(0xfff7e8, 1.55, 5.2, 2.8);
softbox.position.set(1.2, 4.6, 3.4);
softbox.lookAt(0, 0.5, 0.2);
softbox.visible = highEnd;

// Cool sky rim light carves the dino silhouette cleanly off the playroom wall.
const rim = new DirectionalLight(0xd2ebff, 0.65);
rim.position.set(4.8, 4.4, -3.4);
rim.visible = qualityTier() > 0;

const fill = new DirectionalLight(0xffe9d4, 0.26);
fill.position.set(3.8, 3.2, 6.0);
fill.visible = highEnd;

// Image-based ambient comes from the sky cubemap; phones skip it to keep shaders cheap.
let roomEnv: Sky | undefined = undefined;
if (qualityTier() > 0) {
    roomEnv = new Sky({ sunPosition: new Vector3(-4.2, 8.8, 6.2) });
    scene.environment = roomEnv;
    scene.environmentIntensity = 0.04;
}

function setupColorTex(tex: Texture, repeatX: number = 1, repeatY: number = 1, tile: boolean = false): Texture {
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = lowTier() ? 1 : 8;
    if (tile) {
        tex.wrapS = RepeatWrapping;
        tex.wrapT = RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
    }
    return tex;
}

/** Projects planar UVs onto a mesh from its local bounds so SVG decals frame cleanly. */
function applyPlanarUV(mesh: Mesh, axis: "xz" | "xy", tileMeters: number = 0): void {
    const geo = mesh.geometry;
    const pos = geo.getAttribute("position");
    if (pos === undefined) {
        return;
    }
    const count = pos.count;
    let minA = 1e9;
    let maxA = -1e9;
    let minB = 1e9;
    let maxB = -1e9;
    for (let i = 0; i < count; i++) {
        const a = pos.getX(i);
        const b = axis === "xz" ? pos.getZ(i) : pos.getY(i);
        if (a < minA) minA = a;
        if (a > maxA) maxA = a;
        if (b < minB) minB = b;
        if (b > maxB) maxB = b;
    }
    const spanA = Math.max(0.0001, maxA - minA);
    const spanB = Math.max(0.0001, maxB - minB);
    const uvs = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
        const a = pos.getX(i);
        const b = axis === "xz" ? pos.getZ(i) : pos.getY(i);
        if (tileMeters > 0) {
            uvs[i * 2] = (a - minA) / tileMeters;
            uvs[i * 2 + 1] = axis === "xz" ? (maxB - b) / tileMeters : (b - minB) / tileMeters;
        } else {
            uvs[i * 2] = (a - minA) / spanA;
            uvs[i * 2 + 1] = axis === "xz" ? (maxB - b) / spanB : (b - minB) / spanB;
        }
    }
    geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
}

/** Upgrades flat baked standard materials on toy meshes to tactile clearcoated ABS plastic. */
export function upgradeToyMaterials(root: Object3D): void {
    const cache = new Map<MeshStandardMaterial, MeshPhysicalMaterial>();
    root.traverse((o: Object3D) => {
        if (!(o instanceof Mesh)) {
            return;
        }
        const m = o.material;
        if (!(m instanceof MeshStandardMaterial) || m instanceof MeshPhysicalMaterial) {
            return;
        }
        // Keep matte sockets, mouth cavity, and metallic driver shaft as crisp standard PBR.
        if (m.metalness > 0.35 || m.roughness >= 0.48) {
            return;
        }
        const existing = cache.get(m);
        if (existing !== undefined) {
            o.material = existing;
            return;
        }
        const isEye = m.roughness <= 0.14;
        const phys = new MeshPhysicalMaterial({
            color: m.color.clone(),
            roughness: isEye ? 0.08 : m.roughness,
            metalness: m.metalness,
            clearcoat: isEye ? 0.92 : 0.46,
            clearcoatRoughness: isEye ? 0.05 : 0.22,
        });
        cache.set(m, phys);
        o.material = phys;
    });
}

let stageLoaded = false;

/**
 * Loads the playroom backdrop and its SVG decals after setup, one request at a time, so a phone
 * never stalls the startup budget decoding everything synchronously.
 */
export async function loadStageAsync(): Promise<void> {
    if (stageLoaded) {
        return;
    }
    // One asset per script slice (task.wait between every load): a phone shares two seconds of script
    // time per frame, and decoding a texture or model can finish in the same slice it was requested.
    const matTex = setupColorTex(await assets.loadTextureAsync("assets/textures/playmat.svg"));
    await task.wait();
    const woodTex = setupColorTex(await assets.loadTextureAsync("assets/textures/wood.svg"), 1, 1, true);
    await task.wait();
    const wallTex = setupColorTex(await assets.loadTextureAsync("assets/textures/wallpaper.svg"), 1, 1, true);
    await task.wait();
    const posterLTex = setupColorTex(await assets.loadTextureAsync("assets/textures/poster.svg"));
    await task.wait();
    const posterRTex = setupColorTex(await assets.loadTextureAsync("assets/textures/poster_rainbow.svg"));
    await task.wait();
    const toolPadTex = setupColorTex(await assets.loadTextureAsync("assets/textures/toolpad.svg"));
    await task.wait();
    const stage = await assets.loadGltfAsync("assets/models/stage.glb");
    await task.wait();

    stage.scene.traverse((o: Object3D) => {
        if (!(o instanceof Mesh)) {
            return;
        }
        o.receiveShadow = true;
        o.castShadow = o.name.startsWith("Block") || o.name.startsWith("Prop");

        const nm = o.name;
        if (nm === "TableTop") {
            applyPlanarUV(o, "xz", 3.6);
            o.material = new MeshStandardMaterial({ map: woodTex, roughness: 0.62, metalness: 0.0 });
        } else if (nm === "MatTop") {
            applyPlanarUV(o, "xz");
            o.material = new MeshStandardMaterial({ map: matTex, roughness: 0.9, metalness: 0.0 });
        } else if (nm === "WallUpper") {
            applyPlanarUV(o, "xy", 2.8);
            o.material = new MeshStandardMaterial({ map: wallTex, roughness: 0.94, metalness: 0.0 });
        } else if (nm === "PosterArtL") {
            applyPlanarUV(o, "xy");
            o.material = new MeshStandardMaterial({ map: posterLTex, roughness: 0.85, metalness: 0.0 });
        } else if (nm === "PosterArtR") {
            applyPlanarUV(o, "xy");
            o.material = new MeshStandardMaterial({ map: posterRTex, roughness: 0.85, metalness: 0.0 });
        } else if (nm === "ToolPad") {
            applyPlanarUV(o, "xz");
            o.material = new MeshStandardMaterial({ map: toolPadTex, roughness: 0.45, metalness: 0.0 });
        }
    });
    playroom.add(stage.scene);
    stageLoaded = true;
}

// Subtle animated warm window sunbeam drifting softly across the playroom wall
const sunbeamUniforms = { uTime: { value: 0 } };
const sunPatch = new Mesh(
    new PlaneGeometry(16, 8.5),
    new ShaderMaterial({
        uniforms: sunbeamUniforms,
        vertexShader: sunbeamVert,
        fragmentShader: sunbeamFrag,
        transparent: true,
        depthWrite: false,
    }),
);
sunPatch.position.set(-1.2, 2.7, -4.16);
sunPatch.name = "SunPatch";
// The soft window-light overlay is a full-surface shader: phones skip it.
sunPatch.visible = !lowTier();

// Everything belonging to the playroom lives in one group so the habitat can hide it in a blink.
const playroom = new Group();
playroom.name = "Playroom";
playroom.add(hemi);
playroom.add(sun);
playroom.add(sun.target);
playroom.add(softbox);
playroom.add(rim);
playroom.add(fill);
playroom.add(sunPatch);
scene.add(playroom);

let playroomActive = true;

/** Shows / hides the playroom and pauses its camera animation while the habitat is open. */
export function setPlayroomVisible(on: boolean): void {
    playroom.visible = on;
    playroomActive = on;
    if (on) {
        snapNext = true;
        renderer.camera = camera;
    }
}

export function isPlayroomVisible(): boolean {
    return playroomActive;
}

scene.add(camera);
renderer.camera = camera;

const cur: Pose = { px: PICK_POSE.px, py: PICK_POSE.py, pz: PICK_POSE.pz, tx: PICK_POSE.tx, ty: PICK_POSE.ty, tz: PICK_POSE.tz };
const goal: Pose = { px: PICK_POSE.px, py: PICK_POSE.py, pz: PICK_POSE.pz, tx: PICK_POSE.tx, ty: PICK_POSE.ty, tz: PICK_POSE.tz };
let snapNext = true;
const look = new Vector3();

export function setCameraPose(pose: Pose, snap: boolean = false): void {
    goal.px = pose.px;
    goal.py = pose.py;
    goal.pz = pose.pz;
    goal.tx = pose.tx;
    goal.ty = pose.ty;
    goal.tz = pose.tz;
    if (snap) {
        snapNext = true;
    }
}

/** Re-applies the playroom renderer look after the quality tier changes. */
function applyStageQuality(): void {
    const tier = qualityTier();
    const high = tier >= 2;
    renderer.shadowMap.enabled = tier > 0;
    sun.castShadow = tier > 0;
    softbox.visible = high;
    rim.visible = tier > 0;
    fill.visible = high;
    sunPatch.visible = tier > 0;
    if (tier === 0) {
        scene.environment = null;
    } else if (roomEnv !== undefined) {
        scene.environment = roomEnv;
    }
    if (!playroomActive) {
        return;
    }
    renderer.bloom.enabled = tier > 0;
    renderer.bloom.threshold = 1.18;
    renderer.bloom.strength = high ? 0.18 : 0.1;
    renderer.bloom.radius = 0.28;
}
onTierChange(applyStageQuality);

export function update(dt: number): void {
    watchFrameTime();
    if (!playroomActive) {
        return;
    }
    sunbeamUniforms.uTime.value += dt;
    if (snapNext) {
        cur.px = goal.px;
        cur.py = goal.py;
        cur.pz = goal.pz;
        cur.tx = goal.tx;
        cur.ty = goal.ty;
        cur.tz = goal.tz;
        snapNext = false;
    } else {
        const k = 1 - Math.exp(-dt * 4.2);
        cur.px += (goal.px - cur.px) * k;
        cur.py += (goal.py - cur.py) * k;
        cur.pz += (goal.pz - cur.pz) * k;
        cur.tx += (goal.tx - cur.tx) * k;
        cur.ty += (goal.ty - cur.ty) * k;
        cur.tz += (goal.tz - cur.tz) * k;
    }
    camera.position.set(cur.px, cur.py, cur.pz);
    look.set(cur.tx, cur.ty, cur.tz);
    camera.lookAt(look);
    camera.updateMatrixWorld(true);
}
