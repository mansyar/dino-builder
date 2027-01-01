// Dino Builder gameplay: drag parts to the waiting body, hold screws to tighten,
// celebrate, collect the sticker, then unscrew and take it apart again.
import { renderer, scene, storage, task } from "clay";
import { Box3, Color, DoubleSide, Euler, Mesh, MeshBasicMaterial, Object3D, Quaternion, Raycaster, ShaderMaterial, TorusGeometry, Vector2, Vector3 } from "three";
import {
    DINOS,
    DRAG_PARTS,
    DRIVER_REST,
    LIFT_Y,
    LOOSE_LIFT,
    LOOSE_TILT,
    SCREWS,
    TIMING,
    WRENCH_REST,
} from "./config";
import type { DinoDef, DinoId, Mode, PartKey, ScrewKey, ToolKind } from "./config";
import { sfx } from "./audio";
import { confettiBurst, ringPulse, sparkleBurst } from "./effects";
import { pointer } from "./pointer";
import {
    BUILD_CLOSE_POSE,
    BUILD_POSE,
    PICK_POSE,
    camera,
    loadStageAsync,
    setCameraPose,
    upgradeToyMaterials,
} from "./stage";
import { setAudioPaused, startGameAudio, startHabAudio } from "../boot-audio";
import { loadDinoAsync, loadToolsAsync, loadedDino } from "./models";
import { lowTier, qualityTier } from "./perf";
import ghostVert from "./ghost.vert.glsl";
import ghostFrag from "./ghost.frag.glsl";
import { capturePhoto, enterHabitat, exitHabitat, habBrush, habFeed, habThrow, habUpdate } from "../habitat/habitat";
import { petCreature } from "../habitat/creatures";
import { getHabSave } from "../habitat/habSave";
import { buildWorldScenery, isWorldBuilt } from "../habitat/world";
import {
    hideLoading,
    hideRing,
    setAlbum,
    setDinoMarks,
    setDinoName,
    setHabitatReady,
    setLoading,
    setLowTierUi,
    setMode as uiSetMode,
    setPips,
    setRoar,
    setSticker,
    setStickerPop,
    showLoading,
    showRing,
    uiActions,
} from "../ui/ui";


export type PartState = "tray" | "drag" | "return" | "snap" | "placed" | "pop";
export type ScrewState = "blocked" | "loose" | "tight";
type Progress = { built: DinoId[]; stickers: number };

export type DebugPartInfo = { key: PartKey; state: PartState; x: number; y: number; tx: number; ty: number };
export type DebugScrewInfo = { key: ScrewKey; state: ScrewState; p: number; x: number; y: number; reachable: boolean; under: string };
export type DebugSnapshot = { mode: Mode; dino: DinoId; yaw: number; spinning: boolean; parts: DebugPartInfo[]; screws: DebugScrewInfo[] };

class PartRT {
    key: PartKey;
    node: Object3D;
    ghost: Object3D;
    hits: Mesh[] = [];
    homePos = new Vector3();
    homeQuat = new Quaternion();
    slotPos = new Vector3();
    slotQuat = new Quaternion();
    localCenter = new Vector3();
    state: PartState = "tray";
    t = 0;
    dur = 1;
    fromPos = new Vector3();
    fromQuat = new Quaternion();
    snapPos = new Vector3();
    snapQuat = new Quaternion();
    screenX = 0;
    screenY = 0;

    constructor(key: PartKey, node: Object3D, ghost: Object3D) {
        this.key = key;
        this.node = node;
        this.ghost = ghost;
    }
}

class ScrewRT {
    key: ScrewKey;
    part: PartKey | "Body";
    node: Object3D;
    parent: Object3D;
    seatPos = new Vector3();
    seatQuat = new Quaternion();
    axis = new Vector3(0, 1, 0);
    tiltAxis = new Vector3(1, 0, 0);
    halo: Object3D;
    haloInner: Mesh;
    haloOuter: Mesh;
    tool: ToolKind;
    state: ScrewState = "blocked";
    p = 0;
    spin = 0;
    phase = 0;
    headWorld = new Vector3();
    screenX = 0;
    screenY = 0;

    constructor(key: ScrewKey, part: PartKey | "Body", node: Object3D, parent: Object3D, halo: Object3D, haloInner: Mesh, haloOuter: Mesh, phase: number, tool: ToolKind) {
        this.key = key;
        this.part = part;
        this.node = node;
        this.parent = parent;
        this.halo = halo;
        this.haloInner = haloInner;
        this.haloOuter = haloOuter;
        this.phase = phase;
        this.tool = tool;
    }
}

// ---------- module state ----------
const UP = new Vector3(0, 1, 0);

const ghostUniforms = {
    uTime: { value: 0 },
    uHover: { value: 0 },
    uBaseColor: { value: new Color(0x4ea3d4) },
    uRimColor: { value: new Color(0xd8f3ff) },
    uHoverColor: { value: new Color(0x52e08d) },
};
const ghostHoverUniforms = {
    uTime: { value: 0 },
    uHover: { value: 1 },
    uBaseColor: { value: new Color(0x4ea3d4) },
    uRimColor: { value: new Color(0xd8f3ff) },
    uHoverColor: { value: new Color(0x52e08d) },
};
const ghostMat = new ShaderMaterial({
    uniforms: ghostUniforms,
    vertexShader: ghostVert,
    fragmentShader: ghostFrag,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
});
const ghostHoverMat = new ShaderMaterial({
    uniforms: ghostHoverUniforms,
    vertexShader: ghostVert,
    fragmentShader: ghostFrag,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
});

const haloGeo = new TorusGeometry(0.155, 0.022, 12, 42);
const haloOuterGeo = new TorusGeometry(0.185, 0.036, 10, 42);
const haloLooseMat = new MeshBasicMaterial({ color: 0xffd23f });
const haloLooseGlowMat = new MeshBasicMaterial({ color: 0xffe885, transparent: true, opacity: 0.42, depthWrite: false });
const haloUnscrewMat = new MeshBasicMaterial({ color: 0x70d0ff });
const haloUnscrewGlowMat = new MeshBasicMaterial({ color: 0xb0e8ff, transparent: true, opacity: 0.42, depthWrite: false });
const qTorus = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);

/** One assembled dino model on the shelf: its own rig, parts, screws and occluders. */
type DinoRT = {
    def: DinoDef;
    roots: Object3D;
    rig: Object3D;
    parts: PartRT[];
    screws: ScrewRT[];
    occluders: Mesh[];
    owners: Map<Mesh, PartKey | "Body">;
};
const runtimes: (DinoRT | undefined)[] = [];
let active = 0;
let pickPop = 1;
let parts: PartRT[] = [];
let screws: ScrewRT[] = [];

let rig: Object3D = new Object3D();
let driver: Object3D = new Object3D();
let wrench: Object3D = new Object3D();
let mode: Mode = "pick";
let clock = 0;
let idleT = 0;
let celebrateT = 0;
let roarDone = false;
let popDone = false;
let burstA = false;
let burstB = false;
let burstC = false;
let burstD = false;
let awardNextFrame = false;
let reachDirty = true;
let lastHoverGhost: PartRT | undefined = undefined;
let ghostsDirty = true;
let dragged: PartRT | undefined = undefined;
let hoverPart: PartRT | undefined = undefined;
let activeScrew: ScrewRT | undefined = undefined;
let tickTimer = 0;
let progress: Progress = { built: [], stickers: 0 };

// Boot: one runtime is assembled per frame after setup, so a phone's slow script startup stays
// inside Clay's two-second budget. Clicks that arrive before the shelf is ready are replayed at the end.
let bootReady = false;
let pendingPlay = false;
let pendingStep = 0;

const restQuat = new Quaternion();
const wrenchRestQuat = new Quaternion();

// Turntable: the dino spins 180° on the mat when only far-side screws are left.
let yaw = 0;
let spinning = false;
let spinT = 0;
let spinFrom = 0;
let spinTo = 0;
let spinWait = 0;
/** True after a manual turn: the dino waits for the player to act before it turns itself again. */
let manualTurn = false;

// Meshes that can hide a screw, and which part each mesh belongs to.
let occluders: Mesh[] = [];
let occluderOwner: Map<Mesh, PartKey | "Body"> = new Map<Mesh, PartKey | "Body">();

// scratch values (never handed out)
const eul = new Euler();
const qTilt = new Quaternion();
const qSpin = new Quaternion();
const qWorld = new Quaternion();
const tmpV = new Vector3();
const tmpV2 = new Vector3();
const tmpC = new Vector3();
const planePt = new Vector3();
const grabOffset = new Vector3();
const scrSlot = new Vector2();
const dbgSlot = new Vector2();
const raycaster = new Raycaster();
const ndc = new Vector2();

function need(parent: Object3D, name: string): Object3D {
    const found = parent.getObjectByName(name);
    if (found === undefined) {
        throw new Error("Missing model node: " + name);
    }
    return found;
}

function partOf(key: PartKey): PartRT {
    for (const p of parts) {
        if (p.key === key) {
            return p;
        }
    }
    throw new Error("Unknown part: " + key);
}

function screwOf(key: ScrewKey): ScrewRT {
    for (const s of screws) {
        if (s.key === key) {
            return s;
        }
    }
    throw new Error("Unknown screw: " + key);
}

function easeOutBack(t: number): number {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const u = t - 1;
    return 1 + c3 * u * u * u + c1 * u * u;
}

function easeOutCubic(t: number): number {
    const u = 1 - t;
    return 1 - u * u * u;
}

function loadProgress(): Progress {
    try {
        const saved = storage.get<Progress>("collection", { built: [], stickers: 0 });
        return { built: saved.built, stickers: saved.stickers };
    } catch (error) {
        console.log(error instanceof Error ? error.message : "Could not read progress");
        return { built: [], stickers: 0 };
    }
}

function saveProgress(): void {
    try {
        storage.set<Progress>("collection", progress);
    } catch (error) {
        console.log(error instanceof Error ? error.message : "Could not save progress");
    }
}

function isBuilt(id: DinoId): boolean {
    for (const b of progress.built) {
        if (b === id) {
            return true;
        }
    }
    return false;
}

function builtFlags(): boolean[] {
    const flags: boolean[] = [];
    for (const d of DINOS) {
        flags.push(isBuilt(d.id));
    }
    return flags;
}

/** Updates the picker sticker, the shelf dots and the badge label for the active dino. */
function refreshSticker(): void {
    const def = DINOS[active];
    const earned = def !== undefined && isBuilt(def.id);
    setSticker(earned, progress.built.length, DINOS.length);
    setDinoMarks(active, builtFlags());
    setHabitatReady(progress.built.length > 0);
    if (mode === "album") {
        refreshAlbum();
    }
}

// ---------- Dino Book (collection page) ----------
let albumIndex = 0;

function refreshAlbum(): void {
    setAlbum({ index: albumIndex, built: builtFlags(), save: getHabSave() });
}

function openAlbum(): void {
    if (!bootReady || (mode !== "pick" && mode !== "built")) {
        return;
    }
    albumIndex = active;
    mode = "album";
    renderer.sceneEnabled = false;
    uiSetMode("album");
    refreshAlbum();
    sfx("click", 0.7, 1.1);
}

function closeAlbum(): void {
    if (mode !== "album") {
        return;
    }
    renderer.sceneEnabled = true;
    enterPick();
    sfx("click", 0.75, 1.3);
}

function flipAlbum(step: number): void {
    if (mode !== "album") {
        return;
    }
    const n = DINOS.length;
    albumIndex = ((albumIndex + step) % n + n) % n;
    refreshAlbum();
    sfx("click", 0.7, 1.25);
}

// ---------- setup ----------
function buildRuntime(def: DinoDef, roots: Object3D): DinoRT {
    const allowShadows = qualityTier() > 0;
    if (!lowTier()) {
        // Clearcoat plastic is the expensive material; phones keep the plain baked plastic.
        upgradeToyMaterials(roots);
    }
    roots.traverse((o: Object3D) => {
        if (o instanceof Mesh) {
            o.castShadow = allowShadows;
            o.receiveShadow = allowShadows;
        }
    });
    const bigRig = need(roots, "DinoRig");
    // Defensive cleanup in case an older dino GLB still contains embedded tool nodes.
    for (const oldName of ["Screwdriver", "Wrench"]) {
        const oldTool = bigRig.getObjectByName(oldName);
        if (oldTool !== undefined) {
            bigRig.remove(oldTool);
            oldTool.destroy();
        }
    }

    const rt: DinoRT = {
        def: def,
        roots: roots,
        rig: bigRig,
        parts: [],
        screws: [],
        occluders: [],
        owners: new Map<Mesh, PartKey | "Body">(),
    };

    for (const key of DRAG_PARTS) {
        const node = need(bigRig, "Part" + key);
        const ghost = node.clone(true);
        ghost.traverse((o: Object3D) => {
            if (o instanceof Mesh) {
                o.material = ghostMat;
                o.castShadow = false;
                o.receiveShadow = false;
            }
        });
        const prt = new PartRT(key, node, ghost);
        prt.slotPos.copy(node.position);
        prt.slotQuat.copy(node.quaternion);
        const h = def.homes[key];
        prt.homePos.set(h.x, h.y, h.z);
        prt.homeQuat.setFromEuler(new Euler(0, h.ry, 0));
        node.traverse((o: Object3D) => {
            if (o instanceof Mesh) {
                prt.hits.push(o);
            }
        });
        ghost.position.copy(prt.slotPos);
        ghost.quaternion.copy(prt.slotQuat);
        ghost.visible = false;
        bigRig.add(ghost);
        ghost.updateMatrixWorld(true);
        const box = new Box3().setFromObject(ghost);
        box.getCenter(tmpC);
        prt.localCenter.copy(tmpC).sub(prt.slotPos);
        rt.parts.push(prt);
    }

    // Everything that is solid on the dino (halos are added afterwards and never occlude).
    for (const prt of rt.parts) {
        for (const m of prt.hits) {
            rt.occluders.push(m);
            rt.owners.set(m, prt.key);
        }
    }
    need(bigRig, "PartBody").traverse((o: Object3D) => {
        if (o instanceof Mesh) {
            rt.occluders.push(o);
            rt.owners.set(o, "Body");
        }
    });

    let phase = 0;
    for (const info of SCREWS) {
        const parentNode = info.part === "Body" ? need(bigRig, "PartBody") : need(bigRig, "Part" + info.part);
        const node = need(parentNode, "Screw" + info.key);
        const halo = new Object3D();
        const haloInner = new Mesh(haloGeo, haloLooseMat);
        const haloOuter = new Mesh(haloOuterGeo, haloLooseGlowMat);
        haloInner.castShadow = false;
        haloInner.receiveShadow = false;
        haloOuter.castShadow = false;
        haloOuter.receiveShadow = false;
        halo.add(haloOuter);
        halo.add(haloInner);
        const s = new ScrewRT(info.key, info.part, node, parentNode, halo, haloInner, haloOuter, phase, info.tool);
        phase += 1.7;
        s.seatPos.copy(node.position);
        s.seatQuat.copy(node.quaternion);
        s.axis.set(0, 1, 0).applyQuaternion(s.seatQuat).normalize();
        s.tiltAxis.set(1, 0, 0).addScaledVector(s.axis, -s.axis.x);
        if (s.tiltAxis.length() < 0.1) {
            s.tiltAxis.set(0, 0, 1).addScaledVector(s.axis, -s.axis.z);
        }
        s.tiltAxis.normalize();
        halo.position.copy(s.seatPos).addScaledVector(s.axis, 0.068);
        halo.quaternion.copy(s.seatQuat).multiply(qTorus);
        halo.visible = false;
        parentNode.add(halo);
        rt.screws.push(s);
    }
    return rt;
}

/** Makes the dino at `index` the one on the table and points the module at its parts. */
function applyRuntime(index: number): void {
    for (let i = 0; i < runtimes.length; i++) {
        const r = runtimes[i];
        if (r !== undefined) {
            r.roots.visible = i === index;
        }
    }
    active = index;
    const rt = runtimes[index];
    if (rt === undefined) {
        return;
    }
    rig = rt.rig;
    parts = rt.parts;
    screws = rt.screws;
    occluders = rt.occluders;
    occluderOwner = rt.owners;
    setDinoName(rt.def.name);
}

async function bootRuntimes(): Promise<void> {
    setLowTierUi(lowTier());
    renderer.sceneEnabled = false;
    setAudioPaused(true);
    showLoading("Dino Builder", "Setting up the playroom...", 0.05);
    await task.wait();
    try {
        // Only the playroom and the FIRST dino load here. The other eight dinos load on demand when
        // the child flips to them (see selectDino). Compiling the whole scene up front with
        // renderer.compileAsync (which visits hidden objects too) built shaders for all nine dinos
        // at once and made phones sit on "Getting the playroom ready" for minutes.
        await loadStageAsync();
        const tools = await loadToolsAsync();
        await task.wait();
        const toolsRoot = tools.scene.clone(true);
        const allowShadows = qualityTier() > 0;
        if (!lowTier()) {
            upgradeToyMaterials(toolsRoot);
        }
        driver = need(toolsRoot, "Screwdriver");
        wrench = need(toolsRoot, "Wrench");
        for (const toolNode of [driver, wrench]) {
            toolNode.traverse((o: Object3D) => {
                if (o instanceof Mesh) {
                    o.castShadow = allowShadows;
                }
            });
            toolNode.visible = false;
            // Tools live in world space, so they stay on the pad while the dino turns.
            scene.add(toolNode);
        }
        const first = DINOS[0];
        if (first !== undefined) {
            setLoading("Waking up the dinos... 1 / " + DINOS.length, 0.3);
            await task.wait();
            const model = await loadDinoAsync(first.id);
            await task.wait();
            // The playroom works on a copy, so loaded asset scenes stay pristine for habitat creatures.
            const roots = model.scene.clone(true);
            scene.add(roots);
            roots.visible = false;
            runtimes[0] = buildRuntime(first, roots);
            await task.wait();
            applyRuntime(0);
            progress = loadProgress();
            enterPick();
            setLoading("Getting the playroom ready...", 0.9);
            await task.wait();
        }
    } catch (error) {
        console.log("bootRuntimes error:", error instanceof Error ? error.message : String(error));
    } finally {
        setAudioPaused(false);
        renderer.sceneEnabled = true;
        hideLoading();
    }
    bootReady = true;
    startGameAudio();
    if (pendingStep !== 0) {
        const step = pendingStep;
        pendingStep = 0;
        selectDino(step);
    }
    if (pendingPlay) {
        pendingPlay = false;
        if (mode === "pick") {
            habitatPending = false;
            startBuild();
        }
    }
    if (habitatPending && (mode === "pick" || mode === "built")) {
        startExploreLoading();
    } else {
        warmBuiltModels();
    }
}

function init(): void {
    restQuat
        .setFromAxisAngle(UP, DRIVER_REST.yaw)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2));
    // The wrench lies flat on the pad: ring down, handle along +X before the yaw.
    wrenchRestQuat
        .setFromAxisAngle(UP, WRENCH_REST.yaw)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2));

    bootRuntimes();
}

// ---------- projection helpers ----------
function setRay(x: number, y: number): void {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
}

function rayAtHeight(x: number, y: number, height: number, out: Vector3): boolean {
    setRay(x, y);
    const dir = raycaster.ray.direction;
    if (Math.abs(dir.y) < 0.0001) {
        return false;
    }
    const t = (height - raycaster.ray.origin.y) / dir.y;
    if (t <= 0) {
        return false;
    }
    out.copy(raycaster.ray.origin).addScaledVector(dir, t);
    return true;
}

function projectTo(world: Vector3, out: Vector2): void {
    tmpV.copy(world).project(camera);
    out.set((tmpV.x * 0.5 + 0.5) * window.innerWidth, (-tmpV.y * 0.5 + 0.5) * window.innerHeight);
}

function slotCenterWorld(p: PartRT, out: Vector3): Vector3 {
    out.copy(p.localCenter).applyQuaternion(p.slotQuat).add(p.slotPos);
    return out;
}

function snapRadiusPx(): number {
    return Math.min(window.innerWidth, window.innerHeight) * 0.19;
}

// ---------- mode changes ----------
function resetSpin(): void {
    yaw = 0;
    spinning = false;
    spinT = 0;
    spinFrom = 0;
    spinTo = 0;
    spinWait = 0;
    manualTurn = false;
}

function setHaloTheme(s: ScrewRT, unscrew: boolean): void {
    s.haloInner.material = unscrew ? haloUnscrewMat : haloLooseMat;
    s.haloOuter.material = unscrew ? haloUnscrewGlowMat : haloLooseGlowMat;
}

function setGhostMaterial(ghost: Object3D, hovered: boolean): void {
    const mat = hovered ? ghostHoverMat : ghostMat;
    ghost.traverse((o: Object3D) => {
        if (o instanceof Mesh && o.material !== mat) {
            o.material = mat;
        }
    });
}

function refreshPips(): void {
    const done: boolean[] = [];
    for (const s of screws) {
        done.push(s.state === "tight");
    }
    setPips(done);
}

function parkDriver(visible: boolean): void {
    if (mode === "pick" || mode === "celebrate" || mode === "built") {
        driver.visible = false;
        wrench.visible = false;
        return;
    }
    driver.visible = visible;
    driver.position.set(DRIVER_REST.x, DRIVER_REST.y, DRIVER_REST.z);
    driver.quaternion.copy(restQuat);
    wrench.visible = visible;
    wrench.position.set(WRENCH_REST.x, WRENCH_REST.y, WRENCH_REST.z);
    wrench.quaternion.copy(wrenchRestQuat);
}

function enterPick(): void {
    for (const p of parts) {
        rig.add(p.node);
        p.state = "placed";
        p.t = 0;
        p.node.position.copy(p.slotPos);
        p.node.quaternion.copy(p.slotQuat);
        p.node.scale.set(1, 1, 1);
        p.ghost.visible = false;
        p.ghost.scale.set(1, 1, 1);
    }
    for (const s of screws) {
        s.p = 1;
        s.spin = 0;
        s.state = "tight";
        s.halo.visible = false;
        s.node.position.copy(s.seatPos);
        s.node.quaternion.copy(s.seatQuat);
    }
    rig.position.set(0, 0, 0);
    rig.rotation.set(0, 0, 0);
    resetSpin();
    dragged = undefined;
    hoverPart = undefined;
    activeScrew = undefined;
    mode = "pick";
    hideRing();
    setRoar(false);
    setStickerPop(false);
    refreshSticker();
    uiSetMode("pick");
    setCameraPose(PICK_POSE);
    driver.visible = false;
    wrench.visible = false;
    refreshPips();
    idleT = 0;
    pickPop = 0;
}

function startBuild(): void {
    for (const p of parts) {
        // Tray parts live in world space so they stay put while the dino is turned.
        scene.add(p.node);
        p.state = "tray";
        p.t = 0;
        p.node.position.copy(p.homePos);
        p.node.quaternion.copy(p.homeQuat);
        p.node.scale.set(1, 1, 1);
        p.ghost.visible = true;
        p.ghost.scale.set(1, 1, 1);
    }
    for (const s of screws) {
        s.p = 0;
        s.spin = 0;
        s.state = s.key === "Body" ? "loose" : "blocked";
        s.halo.visible = s.key === "Body";
        setHaloTheme(s, false);
    }
    rig.position.set(0, 0, 0);
    rig.rotation.set(0, 0, 0);
    rig.scale.set(1, 1, 1);
    resetSpin();
    dragged = undefined;
    hoverPart = undefined;
    activeScrew = undefined;
    mode = "build";
    hideRing();
    setRoar(false);
    setStickerPop(false);
    uiSetMode("build");
    setCameraPose(BUILD_POSE);
    parkDriver(true);
    refreshPips();
    reachDirty = true;
    ghostsDirty = true;
    lastHoverGhost = undefined;
    sfx("pop", 0.5, 1.5);
}

function startTakeApart(): void {
    rig.position.set(0, 0, 0);
    rig.rotation.set(0, 0, 0);
    resetSpin();
    for (const p of parts) {
        rig.add(p.node);
        p.state = "placed";
        p.t = 0;
        p.node.position.copy(p.slotPos);
        p.node.quaternion.copy(p.slotQuat);
        p.node.scale.set(1, 1, 1);
        p.ghost.visible = false;
        p.ghost.scale.set(1, 1, 1);
    }
    for (const s of screws) {
        s.p = 1;
        s.spin = 0;
        s.state = "tight";
        s.halo.visible = s.key !== "Body";
        s.node.position.copy(s.seatPos);
        s.node.quaternion.copy(s.seatQuat);
        setHaloTheme(s, true);
    }
    dragged = undefined;
    hoverPart = undefined;
    activeScrew = undefined;
    mode = "takeapart";
    hideRing();
    setRoar(false);
    setStickerPop(false);
    uiSetMode("takeapart");
    // Same close view as the last screws of building, so every leg screw stays visible for a 4-year-old.
    setCameraPose(BUILD_CLOSE_POSE);
    parkDriver(true);
    refreshPips();
    reachDirty = true;
    sfx("pop", 0.5, 1.2);
}

function finishTakeApart(): void {
    for (const s of screws) {
        if (s.key === "Body") {
            continue;
        }
        s.p = 0;
        s.spin = 0;
        s.state = "blocked";
        s.halo.visible = false;
    }
    rig.position.set(0, 0, 0);
    rig.rotation.set(0, 0, 0);
    resetSpin();
    for (const p of parts) {
        p.ghost.visible = true;
    }
    mode = "build";
    hideRing();
    uiSetMode("build");
    parkDriver(true);
    refreshPips();
    sfx("star", 0.45, 0.85);
}

function awardSticker(): void {
    const def = DINOS[active];
    if (def !== undefined && !isBuilt(def.id)) {
        progress.built.push(def.id);
    }
    progress.stickers = progress.built.length;
    saveProgress();
    refreshSticker();
}

function beginCelebrate(): void {
    mode = "celebrate";
    celebrateT = 0;
    roarDone = false;
    popDone = false;
    burstA = false;
    burstB = false;
    burstC = false;
    burstD = false;
    awardNextFrame = false;
    dragged = undefined;
    hoverPart = undefined;
    activeScrew = undefined;
    spinning = false;
    spinWait = 0;
    hideRing();
    for (const p of parts) {
        p.state = "placed";
        p.node.position.copy(p.slotPos);
        p.node.quaternion.copy(p.slotQuat);
        p.node.scale.set(1, 1, 1);
        p.ghost.visible = false;
    }
    for (const s of screws) {
        s.p = 1;
        s.spin = 0;
        s.state = "tight";
        s.halo.visible = false;
        s.node.position.copy(s.seatPos);
        s.node.quaternion.copy(s.seatQuat);
    }
    driver.visible = false;
    wrench.visible = false;
    uiSetMode("celebrate");
    setCameraPose(PICK_POSE);
    sfx("tada", 0.85);
}

function finishCelebrate(): void {
    celebrateT = 0;
    rig.position.set(0, 0, 0);
    rig.rotation.set(0, 0, 0);
    resetSpin();
    for (const p of parts) {
        p.node.position.copy(p.slotPos);
        p.node.quaternion.copy(p.slotQuat);
        p.node.scale.set(1, 1, 1);
    }
    setRoar(false);
    mode = "built";
    uiSetMode("built");
    setStickerPop(true);
    idleT = 0;
}

// ---------- part drag and drop ----------
function pickTrayPart(x: number, y: number): PartRT | undefined {
    setRay(x, y);
    let best: PartRT | undefined = undefined;
    let bestDist = 1e9;
    for (const p of parts) {
        if (p.state !== "tray") {
            continue;
        }
        const hits = raycaster.intersectObjects(p.hits, false);
        const first = hits[0];
        if (first !== undefined && first.distance < bestDist) {
            bestDist = first.distance;
            best = p;
        }
    }
    return best;
}

function beginDrag(p: PartRT): void {
    scene.add(p.node);
    manualTurn = false;
    dragged = p;
    p.state = "drag";
    p.t = 0;
    if (rayAtHeight(pointer.x, pointer.y, LIFT_Y, planePt)) {
        grabOffset.set(planePt.x - (p.node.position.x + p.localCenter.x), 0, planePt.z - (p.node.position.z + p.localCenter.z));
    } else {
        grabOffset.set(0, 0, 0);
    }
    sfx("pop", 0.35, 1.7);
}

function updateDrag(dt: number): void {
    const p = dragged;
    if (p === undefined) {
        return;
    }
    if (rayAtHeight(pointer.x, pointer.y, LIFT_Y, planePt)) {
        const tx = planePt.x - grabOffset.x - p.localCenter.x;
        const tz = planePt.z - grabOffset.z - p.localCenter.z;
        const k = Math.min(1, dt * 22);
        p.node.position.x += (tx - p.node.position.x) * k;
        p.node.position.z += (tz - p.node.position.z) * k;
    }
    p.node.position.y += (LIFT_Y - 0.08 - p.node.position.y) * Math.min(1, dt * 12);
    const cur = DINOS[active];
    const homeYaw = cur !== undefined ? cur.homes[p.key].ry : 0;
    p.node.quaternion.setFromEuler(eul.set(0, homeYaw, Math.sin(clock * 8) * 0.07));

    tmpC.copy(p.localCenter).applyQuaternion(p.node.quaternion).add(p.node.position);
    projectTo(tmpC, scrSlot);
    p.screenX = scrSlot.x;
    p.screenY = scrSlot.y;

    const radius = snapRadiusPx();
    let bestD = radius * radius;
    let best: PartRT | undefined = undefined;
    for (const q of parts) {
        if (q !== p && q.state !== "tray") {
            continue;
        }
        slotCenterWorld(q, tmpC);
        rig.localToWorld(tmpC);
        projectTo(tmpC, scrSlot);
        const dx1 = scrSlot.x - pointer.x;
        const dy1 = scrSlot.y - pointer.y;
        const d1 = dx1 * dx1 + dy1 * dy1;
        const dx2 = scrSlot.x - p.screenX;
        const dy2 = scrSlot.y - p.screenY;
        const d2 = dx2 * dx2 + dy2 * dy2;
        const d = d1 < d2 ? d1 : d2;
        if (d < bestD) {
            bestD = d;
            best = q;
        }
    }
    hoverPart = best;
}

function finishDrag(): void {
    const p = dragged;
    dragged = undefined;
    if (p === undefined) {
        return;
    }
    p.fromPos.copy(p.node.position);
    p.fromQuat.copy(p.node.quaternion);
    p.t = 0;
    if (hoverPart === p) {
        p.state = "snap";
        p.dur = TIMING.snap;
        p.ghost.visible = false;
        ghostsDirty = true;
        // Where the slot is in the world right now (the dino may be facing either way).
        rig.updateMatrixWorld(true);
        p.snapPos.copy(p.slotPos);
        rig.localToWorld(p.snapPos);
        rig.getWorldQuaternion(qWorld);
        p.snapQuat.copy(qWorld).multiply(p.slotQuat);
        sfx("pop", 0.45, 0.8);
    } else {
        p.state = "return";
        p.dur = TIMING.back;
        sfx("pop", 0.25, 1.9);
    }
    hoverPart = undefined;
}

// ---------- parts animation ----------
function land(p: PartRT): void {
    if (p.state === "snap") {
        // The snap animation ran in world space; from now on the part rides on the dino.
        rig.add(p.node);
        p.node.position.copy(p.slotPos);
        p.node.quaternion.copy(p.slotQuat);
        p.node.scale.set(1, 1, 1);
        p.state = "placed";
        sfx("click", 0.9);
        slotCenterWorld(p, tmpC);
        rig.localToWorld(tmpC);
        sparkleBurst(tmpC, 12);
        ringPulse(tmpC, UP, 0x5be398, 3.0);
        const s = screwOf(p.key);
        s.state = "loose";
        s.p = 0;
        s.spin = 0;
        setHaloTheme(s, false);
        s.halo.visible = true;
        reachDirty = true;
        ghostsDirty = true;
        refreshPips();
    } else if (p.state === "return") {
        p.node.position.copy(p.homePos);
        p.node.quaternion.copy(p.homeQuat);
        p.node.scale.set(1, 1, 1);
        p.state = "tray";
        ghostsDirty = true;
        sfx("thud", 0.4, 1.25);
    } else if (p.state === "pop") {
        p.node.position.copy(p.homePos);
        p.node.quaternion.copy(p.homeQuat);
        p.node.scale.set(1, 1, 1);
        p.state = "tray";
        reachDirty = true;
        ghostsDirty = true;
        sfx("thud", 0.45, 1.05);
        if (mode === "takeapart") {
            let allHome = true;
            for (const q of parts) {
                if (q.state !== "tray") {
                    allHome = false;
                }
            }
            if (allHome) {
                finishTakeApart();
            }
        }
    }
}

function updateParts(dt: number): void {
    for (const p of parts) {
        if (p.state !== "return" && p.state !== "snap" && p.state !== "pop") {
            continue;
        }
        p.t += dt / p.dur;
        const e = p.t >= 1 ? 1 : p.t;
        if (p.state === "snap") {
            const f = easeOutBack(e);
            p.node.position.lerpVectors(p.fromPos, p.snapPos, f);
            p.node.quaternion.copy(p.fromQuat).slerp(p.snapQuat, e < 0 ? 0 : e > 1 ? 1 : e);
            const sc = 1 + 0.06 * Math.sin(Math.PI * e);
            p.node.scale.set(sc, sc, sc);
        } else {
            const f = p.state === "pop" ? easeOutCubic(e) : e * e * (3 - 2 * e);
            p.node.position.lerpVectors(p.fromPos, p.homePos, f);
            if (p.state === "pop") {
                p.node.position.y += Math.sin(Math.PI * e) * 0.55;
            }
            p.node.quaternion.copy(p.fromQuat).slerp(p.homeQuat, e < 0 ? 0 : e > 1 ? 1 : e);
        }
        if (p.t >= 1) {
            land(p);
        }
    }
}

// ---------- screw visuals and hold ----------
function updateScrews(): void {
    for (const s of screws) {
        const k = 1 - s.p;
        const tilt = k * (LOOSE_TILT + 0.035 * Math.sin(clock * 5.5 + s.phase));
        const lift = k * LOOSE_LIFT;
        qTilt.setFromAxisAngle(s.tiltAxis, tilt);
        qSpin.setFromAxisAngle(UP, s.spin);
        s.node.quaternion.copy(s.seatQuat).multiply(qTilt).multiply(qSpin);
        s.node.position.copy(s.seatPos).addScaledVector(s.axis, lift);
        if (s.halo.visible) {
            const pulse = 1 + 0.1 * Math.sin(clock * 5.2 + s.phase);
            s.haloInner.scale.set(pulse, pulse, pulse);
            const outerPulse = 1.04 + 0.16 * Math.sin(clock * 5.2 + s.phase - 0.55);
            s.haloOuter.scale.set(outerPulse, outerPulse, outerPulse);
        }
        tmpV.copy(s.node.position).addScaledVector(UP, 0.07);
        s.parent.localToWorld(tmpV);
        s.headWorld.copy(tmpV);
        projectTo(s.headWorld, scrSlot);
        s.screenX = scrSlot.x;
        s.screenY = scrSlot.y;
    }
}

function nearestScrew(x: number, y: number, want: ScrewState, includeBody: boolean): ScrewRT | undefined {
    const maxR = Math.max(56, Math.min(window.innerWidth, window.innerHeight) * 0.09);
    const cands: ScrewRT[] = [];
    for (const s of screws) {
        if (s.state !== want) {
            continue;
        }
        if (!includeBody && s.key === "Body") {
            continue;
        }
        const dx = x - s.screenX;
        const dy = y - s.screenY;
        if (dx * dx + dy * dy <= maxR * maxR) {
            cands.push(s);
        }
    }
    if (cands.length === 0) {
        return undefined;
    }
    cands.sort((a, b) => {
        const da = (x - a.screenX) * (x - a.screenX) + (y - a.screenY) * (y - a.screenY);
        const db = (x - b.screenX) * (x - b.screenX) + (y - b.screenY) * (y - b.screenY);
        return da - db;
    });
    const owner = ownerAt(x, y);
    if (owner === undefined) {
        return undefined;
    }
    for (const s of cands) {
        if (s.part === owner) {
            return s;
        }
    }
    return undefined;
}

function completeTighten(s: ScrewRT): void {
    s.p = 1;
    s.spin = 0;
    s.state = "tight";
    s.halo.visible = false;
    activeScrew = undefined;
    hideRing();
    sfx("clack", 0.95);
    tmpV.copy(s.headWorld);
    sparkleBurst(tmpV, 14);
    s.parent.getWorldQuaternion(qWorld);
    tmpV2.copy(s.axis).applyQuaternion(qWorld).normalize();
    ringPulse(tmpV, tmpV2, 0xffe066, 2.35);
    parkDriver(true);
    reachDirty = true;
    refreshPips();
    checkComplete();
}

function completeLoosen(s: ScrewRT): void {
    s.p = 0;
    s.spin = 0;
    s.state = "blocked";
    s.halo.visible = false;
    activeScrew = undefined;
    hideRing();
    sfx("pop", 0.9);
    parkDriver(true);
    reachDirty = true;
    if (s.part !== "Body") {
        const part = partOf(s.part);
        if (part.state === "placed") {
            part.state = "pop";
            part.t = 0;
            part.dur = TIMING.pop;
            // Move the part to world space, so it flies to its tray spot in front of the camera
            // no matter which way the dino is facing.
            tmpC.copy(part.node.position);
            rig.localToWorld(tmpC);
            part.fromPos.copy(tmpC);
            rig.getWorldQuaternion(qWorld);
            part.fromQuat.copy(part.node.quaternion).premultiply(qWorld);
            scene.add(part.node);
            part.node.position.copy(part.fromPos);
            part.node.quaternion.copy(part.fromQuat);
            part.node.scale.set(1, 1, 1);
            slotCenterWorld(part, tmpV);
            rig.localToWorld(tmpV);
            sparkleBurst(tmpV, 9);
            ringPulse(tmpV, UP, 0x70d0ff, 2.5);
        }
    }
    refreshPips();
}

function updateHold(dt: number, unscrew: boolean): void {
    const s = activeScrew;
    if (s === undefined) {
        return;
    }
    if (pointer.justUp || !pointer.down) {
        activeScrew = undefined;
        hideRing();
        parkDriver(true);
        return;
    }
    const heavy = s.tool === "wrench";
    if (!unscrew) {
        s.p = Math.min(1, s.p + dt / TIMING.holdTighten);
        s.spin += dt * (heavy ? 10 : 14);
        tickTimer -= dt;
        if (tickTimer <= 0) {
            sfx("tick", 0.35 + 0.3 * s.p, (heavy ? 0.62 : 0.85) + 0.45 * s.p);
            tickTimer = heavy ? 0.095 : 0.075;
        }
        if (s.p >= 1) {
            completeTighten(s);
            return;
        }
        showRing(s.screenX, s.screenY, s.p, false);
    } else {
        s.p = Math.max(0, s.p - dt / TIMING.holdLoosen);
        s.spin -= dt * (heavy ? 9 : 12);
        tickTimer -= dt;
        if (tickTimer <= 0) {
            sfx("tick", 0.35 + 0.3 * s.p, (heavy ? 0.52 : 0.72) + 0.35 * s.p);
            tickTimer = heavy ? 0.105 : 0.085;
        }
        if (s.p <= 0) {
            completeLoosen(s);
            return;
        }
        showRing(s.screenX, s.screenY, s.p, true);
    }
}

function poseDriverOn(s: ScrewRT): void {
    const useWrench = s.tool === "wrench";
    s.parent.getWorldQuaternion(qWorld);
    // The screwdriver stands on its tip above the screw head; the wrench ring wraps the hex bolt head.
    tmpV.copy(s.node.position).addScaledVector(UP, useWrench ? 0.046 : 0.075);
    s.parent.localToWorld(tmpV);
    tmpV2.copy(UP).applyQuaternion(s.node.quaternion).applyQuaternion(qWorld).normalize();
    const tool = useWrench ? wrench : driver;
    driver.visible = !useWrench;
    wrench.visible = useWrench;
    tool.position.copy(tmpV);
    tool.quaternion.setFromUnitVectors(UP, tmpV2);
    qSpin.setFromAxisAngle(UP, s.spin);
    tool.quaternion.multiply(qSpin);
}

// ---------- occlusion, picking and the turntable ----------
/** Which part's surface is under the pointer (nothing if it points past the dino). */
function ownerAt(x: number, y: number): PartKey | "Body" | undefined {
    setRay(x, y);
    const hits = raycaster.intersectObjects(occluders, false);
    for (const hit of hits) {
        const obj = hit.object;
        if (!(obj instanceof Mesh)) {
            continue;
        }
        const owner = occluderOwner.get(obj);
        if (owner === undefined) {
            continue;
        }
        // Only parts seated on the dino can hide a screw. Parts lying in the tray (or still
        // flying back to it) are in front of the camera but never get in the way.
        if (owner !== "Body" && partOf(owner).state !== "placed") {
            continue;
        }
        return owner;
    }
    return undefined;
}

/** A screw can be worked on only when its own part (not the body, not another part) is under it. */
function screwReachable(s: ScrewRT): boolean {
    return ownerAt(s.screenX, s.screenY) === s.part;
}

/** Starts a 180° turn: automatic when only hidden screws are left, or from the turn button. */
function beginSpin(manual: boolean = false): void {
    spinning = true;
    manualTurn = manual;
    spinT = 0;
    spinFrom = yaw;
    spinTo = yaw + Math.PI;
    spinWait = 0;
    activeScrew = undefined;
    hideRing();
    parkDriver(true);
    sfx("whoosh", 0.9);
}

function updateYaw(dt: number): void {
    if (mode !== "build" && mode !== "takeapart") {
        return;
    }
    if (spinning) {
        spinT += dt / TIMING.spin;
        const e = spinT >= 1 ? 1 : spinT;
        yaw = spinFrom + (spinTo - spinFrom) * (e * e * (3 - 2 * e));
        if (spinT >= 1) {
            // Keep the angle wrapped to [0, 360°) so repeated turns never pile up.
            yaw = spinTo >= Math.PI * 1.999 ? 0 : spinTo;
            spinning = false;
            spinWait = 0;
            reachDirty = true;
            sfx("thud", 0.35, 1.6);
        }
    }
    rig.rotation.set(0, yaw, 0);
    // Keep world matrices in step: drag targets, slot positions and occlusion checks read them
    // later in the same frame.
    rig.updateMatrixWorld(true);
}

let cachedCanReach = true;
let reachTimer = 0;

/** Turns the dino once every screw on the current side is done and some are left on the far side. */
function updateSpinTrigger(dt: number, want: ScrewState, includeBody: boolean, ready: boolean): void {
    if (spinning) {
        return;
    }
    // After a manual turn, wait until the player does something before auto-turning again.
    if (!ready || manualTurn) {
        spinWait = 0;
        return;
    }
    reachTimer -= dt;
    if (reachDirty || reachTimer <= 0) {
        reachDirty = false;
        reachTimer = 0.28;
        let any = false;
        let reachable = false;
        for (const s of screws) {
            if (s.state !== want) {
                continue;
            }
            if (!includeBody && s.key === "Body") {
                continue;
            }
            any = true;
            if (screwReachable(s)) {
                reachable = true;
            }
        }
        cachedCanReach = reachable || !any;
    }
    if (cachedCanReach) {
        spinWait = 0;
        return;
    }
    spinWait += dt;
    if (spinWait >= TIMING.spinDelay) {
        beginSpin();
    }
}

// ---------- per-mode input ----------
function updateGhosts(): void {
    if (!ghostsDirty && hoverPart === lastHoverGhost) {
        return;
    }
    ghostsDirty = false;
    lastHoverGhost = hoverPart;
    for (const p of parts) {
        p.ghost.visible = p.state === "tray" || p.state === "drag" || p.state === "return";
        const isHover = hoverPart === p;
        const sc = isHover ? 1.06 : 1;
        p.ghost.scale.set(sc, sc, sc);
        setGhostMaterial(p.ghost, isHover);
    }
}

function updateBuild(dt: number): void {
    ghostUniforms.uTime.value = clock;
    ghostHoverUniforms.uTime.value = clock;
    let allSeated = true;
    for (const p of parts) {
        if (p.state !== "placed") {
            allSeated = false;
        }
    }
    setCameraPose(allSeated ? BUILD_CLOSE_POSE : BUILD_POSE);
    if (spinning) {
        return;
    }

    if (pointer.justDown && dragged === undefined && activeScrew === undefined) {
        const grabbed = pickTrayPart(pointer.x, pointer.y);
        if (grabbed !== undefined) {
            beginDrag(grabbed);
        } else {
            const s = nearestScrew(pointer.x, pointer.y, "loose", true);
            if (s !== undefined) {
                activeScrew = s;
                manualTurn = false;
                tickTimer = 0;
            }
        }
    }
    if (dragged !== undefined) {
        updateDrag(dt);
        if (pointer.justUp) {
            finishDrag();
        }
    }
    updateGhosts();
    if (activeScrew !== undefined) {
        updateHold(dt, false);
    } else if (dragged === undefined) {
        updateSpinTrigger(dt, "loose", true, allSeated);
    }
}

function updateTakeApart(dt: number): void {
    if (spinning) {
        return;
    }
    if (pointer.justDown && activeScrew === undefined) {
        const s = nearestScrew(pointer.x, pointer.y, "tight", false);
        if (s !== undefined) {
            activeScrew = s;
            manualTurn = false;
            tickTimer = 0;
        }
    }
    if (activeScrew !== undefined) {
        updateHold(dt, true);
    } else {
        let settled = true;
        for (const p of parts) {
            if (p.state === "pop" || p.state === "snap" || p.state === "drag" || p.state === "return") {
                settled = false;
            }
        }
        updateSpinTrigger(dt, "tight", false, settled);
    }
}

function checkComplete(): void {
    if (mode !== "build") {
        return;
    }
    for (const p of parts) {
        if (p.state !== "placed") {
            return;
        }
    }
    for (const s of screws) {
        if (s.state !== "tight") {
            return;
        }
    }
    beginCelebrate();
}

// ---------- celebration and idle life ----------
function posePart(key: PartKey, rx: number, ry: number, rz: number): void {
    partOf(key).node.quaternion.setFromEuler(eul.set(rx, ry, rz));
}

function updateCelebrate(dt: number): void {
    celebrateT += dt;
    const t = celebrateT;

    // sound and particle cues
    if (!roarDone && t >= 0.62) {
        roarDone = true;
        sfx("roar", 0.9);
    }
    setRoar(t >= 0.62 && t < 1.85);
    if (!burstA && t >= 0.45) {
        burstA = true;
        tmpV.set(-0.75, 0.95, 0.25);
        confettiBurst(tmpV, 22, 0.95);
    }
    if (!burstB && t >= 1.05) {
        burstB = true;
        tmpV.set(0.2, 1.05, 0.25);
        confettiBurst(tmpV, 22, 1.0);
    }
    if (!burstC && t >= 1.65) {
        burstC = true;
        tmpV.set(0.85, 0.95, 0.3);
        confettiBurst(tmpV, 22, 0.95);
    }
    if (awardNextFrame) {
        awardNextFrame = false;
        awardSticker();
    }
    if (!popDone && t >= 2.3) {
        popDone = true;
        setStickerPop(true);
        sfx("star", 0.9);
        // Defer storage.set + DOM badge refresh by 1 frame so it never collides with confettiBurst(36).
        awardNextFrame = true;
        tmpV.set(0.0, 1.25, 0.15);
        confettiBurst(tmpV, 36, 1.15);
    }
    if (!burstD && t >= 2.42) {
        burstD = true;
        tmpV.set(-0.45, 1.3, 0.2);
        confettiBurst(tmpV, 20, 1.0);
    }

    // motion: crouch, three hops with a roar, then a happy bounce
    const hopStart = 0.45;
    const hopPeriod = 0.6;
    let hop = 0;
    let crouch = 0;
    if (t < hopStart) {
        crouch = Math.sin(Math.PI * (t / hopStart));
    } else if (t < 2.25) {
        const u = (t - hopStart) / hopPeriod;
        hop = Math.pow(Math.abs(Math.sin(Math.PI * u)), 0.85);
    }
    const after = t >= 2.3;
    rig.position.set(0, 0.25 * hop - 0.07 * crouch + (after ? 0.022 * Math.abs(Math.sin((t - 2.3) * 4.2)) : 0), 0);
    rig.rotation.set(0, after ? 0.05 * Math.sin((t - 2.3) * 2.1) : 0, after ? 0.02 * Math.sin((t - 2.3) * 4.2) : 0.04 * Math.sin(t * 7) * hop);

    // Species-appropriate limb celebration: wings flap, shark fins wave, legs tuck on hops!
    const activeRT = runtimes[active];
    const dinoId = activeRT !== undefined ? activeRT.def.id : "trike";
    if (dinoId === "ptero") {
        const flap = 0.14 + Math.sin(t * 13.5) * (after ? 0.22 : 0.48);
        posePart("LegFL", -flap, 0, 0);
        posePart("LegFR", flap, 0, 0);
        posePart("LegBL", 0, 0, -0.38 * hop);
        posePart("LegBR", 0, 0, -0.38 * hop);
    } else if (dinoId === "mega") {
        const fin = Math.sin(t * 10.5) * (after ? 0.16 : 0.34);
        posePart("LegFL", -fin, 0, 0);
        posePart("LegFR", fin, 0, 0);
        posePart("LegBL", -fin * 0.7, 0, 0);
        posePart("LegBR", fin * 0.7, 0, 0);
    } else {
        posePart("LegFL", 0, 0, 0.36 * hop);
        posePart("LegFR", 0, 0, 0.36 * hop);
        posePart("LegBL", 0, 0, -0.36 * hop);
        posePart("LegBR", 0, 0, -0.36 * hop);
    }

    // head: nod while hopping, nose up and shake during the roar, curious tilt later
    let headZ = 0.16 * Math.sin(t * 9) * (1 - (after ? 1 : 0)) + 0.07 * hop;
    let headY = 0.2 * Math.sin(t * 4.6) * (after ? 0.6 : 0.45);
    if (t >= 0.62 && t < 1.8) {
        const u = (t - 0.62) / 1.18;
        const env = u < 0.18 ? u / 0.18 : u > 0.8 ? (1 - u) / 0.2 : 1;
        headZ += 0.42 * env + 0.05 * Math.sin(t * 32) * env;
        headY *= 0.3;
    }
    if (after) {
        headY = 0.26 * Math.sin((t - 2.3) * 2.5);
        headZ = 0.07 * Math.sin(t * 4.4);
    }
    posePart("Head", 0, headY, headZ);

    // tail wags all the way through
    const tailSpeed = after ? 4.2 : 11;
    posePart("Tail", 0, 0.36 * Math.sin(t * tailSpeed), 0.18 * hop + 0.07 * Math.sin(t * 5.5));

    if (t >= 4.7) {
        finishCelebrate();
    }
}

function updateIdle(dt: number): void {
    idleT += dt;
    if (mode === "pick") {
        // Little pop-in whenever a dino is chosen on the shelf.
        pickPop = Math.min(1, pickPop + dt / 0.42);
        const sc = 0.8 + 0.2 * easeOutBack(pickPop);
        rig.scale.set(sc, sc, sc);
    } else if (rig.scale.x !== 1) {
        rig.scale.set(1, 1, 1);
    }
    const t = idleT;
    rig.position.set(0, 0.014 * Math.abs(Math.sin(t * 2.2)), 0);
    rig.rotation.set(0, 0, 0.012 * Math.sin(t * 1.1));
    posePart("Head", 0, 0.2 * Math.sin(t * 0.85), 0.055 * Math.sin(t * 2.2 + 0.6));
    posePart("Tail", 0, 0.32 * Math.sin(t * 2.6), 0.06 * Math.sin(t * 2.2));
    const idleRT = runtimes[active];
    const idleId = idleRT !== undefined ? idleRT.def.id : "trike";
    if (idleId === "ptero") {
        const idleFlap = 0.06 + Math.sin(t * 2.4) * 0.09;
        posePart("LegFL", -idleFlap, 0, 0);
        posePart("LegFR", idleFlap, 0, 0);
        posePart("LegBL", 0, 0, 0);
        posePart("LegBR", 0, 0, 0);
    } else if (idleId === "mega") {
        const idleFin = Math.sin(t * 2.3) * 0.08;
        posePart("LegFL", -idleFin, 0, 0);
        posePart("LegFR", idleFin, 0, 0);
        posePart("LegBL", -idleFin * 0.6, 0, 0);
        posePart("LegBR", idleFin * 0.6, 0, 0);
    } else {
        posePart("LegFL", 0, 0, 0);
        posePart("LegFR", 0, 0, 0);
        posePart("LegBL", 0, 0, 0);
        posePart("LegBR", 0, 0, 0);
    }
}

/** Clears the saved stickers/progress. Used by tests and demos. */
export function resetProgress(): void {
    progress = { built: [], stickers: 0 };
    saveProgress();
    if (!bootReady) {
        refreshSticker();
        return;
    }
    if (mode === "habitat") {
        refreshSticker();
        return;
    }
    if (mode === "pick" || mode === "built" || mode === "album") {
        enterPick();
    } else {
        refreshSticker();
    }
}

/** The ids of every dino the child has already built (saved in "collection"). */
export function builtIds(): DinoId[] {
    return progress.built.slice();
}

/** Test / demo hook: marks dinos as built (as if the child had finished them). */
export function debugSetBuilt(ids: DinoId[]): void {
    const list: DinoId[] = [];
    for (const id of ids) {
        let ok = false;
        for (const d of DINOS) {
            if (d.id === id) {
                ok = true;
            }
        }
        if (ok) {
            list.push(id);
        }
    }
    progress = { built: list, stickers: list.length };
    saveProgress();
    refreshSticker();
    if (!bootReady) {
        return;
    }
    if (mode === "pick" || mode === "built" || mode === "album") {
        if (mode === "album") {
            refreshAlbum();
        } else {
            enterPick();
        }
    }
}

/** Screen positions and states for automated tests and dev checks. */
/** True once the stage and the first dino are ready; the other dinos load when the child flips to them. */
export function debugBootReady(): boolean {
    return bootReady;
}

export function debugState(): DebugSnapshot {
    const ps: DebugPartInfo[] = [];
    for (const p of parts) {
        slotCenterWorld(p, tmpC);
        rig.localToWorld(tmpC);
        projectTo(tmpC, dbgSlot);
        tmpC.copy(p.localCenter);
        p.node.localToWorld(tmpC);
        projectTo(tmpC, scrSlot);
        ps.push({ key: p.key, state: p.state, x: scrSlot.x, y: scrSlot.y, tx: dbgSlot.x, ty: dbgSlot.y });
    }
    const ss: DebugScrewInfo[] = [];
    for (const s of screws) {
        const under: PartKey | "Body" | undefined = ownerAt(s.screenX, s.screenY);
        ss.push({
            key: s.key,
            state: s.state,
            p: s.p,
            x: s.screenX,
            y: s.screenY,
            reachable: under === s.part,
            under: under === undefined ? "none" : under,
        });
    }
    const def = DINOS[active];
    const dino: DinoId = def !== undefined ? def.id : "trike";
    return { mode: mode, dino: dino, yaw: yaw, spinning: spinning, parts: ps, screws: ss };
}

// ---------- main update ----------
export function update(dt: number): void {
    updateGame(dt);
}
function updateGame(dt: number): void {
    if (!bootReady || habitatLoading) {
        return;
    }
    if (mode === "album") {
        return;
    }
    if (mode === "habitat") {
        habUpdate(dt);
        return;
    }
    clock += dt;
    if (mode === "build" || mode === "takeapart") {
        updateYaw(dt);
        updateParts(dt);
        updateScrews();
    }
    if (mode === "build") {
        updateBuild(dt);
    } else if (mode === "takeapart") {
        updateTakeApart(dt);
    } else if (mode === "celebrate") {
        updateCelebrate(dt);
    } else {
        updateIdle(dt);
    }
    if (activeScrew !== undefined) {
        poseDriverOn(activeScrew);
    }
}

uiActions.play = () => {
    if (mode !== "pick") {
        return;
    }
    if (!bootReady) {
        pendingPlay = true;
        return;
    }
    habitatPending = false;
    startBuild();
};
uiActions.home = () => {
    if (mode === "build" || mode === "takeapart") {
        enterPick();
    }
};
uiActions.apart = () => {
    if (mode === "built") {
        startTakeApart();
    }
};
uiActions.done = () => {
    if (mode === "built") {
        enterPick();
    }
};
/** Flips to the next / previous dino on the shelf (picker only). A dino not built yet loads on demand. */
let selectTarget = -1;
let selectBusy = false;

function switchTo(index: number, sound: boolean): void {
    if (runtimes[index] === undefined) {
        return;
    }
    applyRuntime(index);
    if (sound) {
        sfx("click", 0.75, 1.3);
    }
    enterPick();
}

async function selectWorker(): Promise<void> {
    if (selectBusy) {
        return;
    }
    selectBusy = true;
    try {
        while (selectTarget >= 0) {
            const target = selectTarget;
            if (mode !== "pick") {
                selectTarget = -1;
                break;
            }
            if (runtimes[target] === undefined) {
                const def = DINOS[target];
                if (def === undefined) {
                    selectTarget = -1;
                    break;
                }
                await task.wait();
                const model = await loadDinoAsync(def.id);
                await task.wait();
                if (runtimes[target] === undefined) {
                    const roots = model.scene.clone(true);
                    scene.add(roots);
                    roots.visible = false;
                    runtimes[target] = buildRuntime(def, roots);
                }
                await task.wait();
            }
            if (selectTarget === target) {
                selectTarget = -1;
                if (mode === "pick" && bootReady && target !== active) {
                    switchTo(target, false);
                }
            }
        }
    } catch (error) {
        console.log("selectDino error:", error instanceof Error ? error.message : String(error));
        selectTarget = -1;
    }
    selectBusy = false;
}

function selectDino(step: number): void {
    if (mode !== "pick") {
        return;
    }
    if (!bootReady) {
        pendingStep += step;
        return;
    }
    const n = DINOS.length;
    const base = selectTarget >= 0 ? selectTarget : active;
    const next = ((base + step) % n + n) % n;
    if (next === active && selectTarget < 0) {
        return;
    }
    if (runtimes[next] !== undefined) {
        selectTarget = -1;
        if (next !== active) {
            switchTo(next, true);
        }
        return;
    }
    selectTarget = next;
    sfx("click", 0.75, 1.3);
    selectWorker();
}
uiActions.prev = () => selectDino(-1);
uiActions.next = () => selectDino(1);
let habitatPending = false;
let habitatLoading = false;

/** Loads the models of dinos built in earlier sessions in the background, so Explore opens quickly. */
async function warmBuiltModels(): Promise<void> {
    for (const id of progress.built) {
        if (loadedDino(id) !== undefined) {
            continue;
        }
        await task.wait();
        try {
            await loadDinoAsync(id);
        } catch (error) {
            console.log("warm model error:", error instanceof Error ? error.message : String(error));
        }
        await task.wait();
    }
}

/** True while a dino the child has built still needs its model loaded before it can live in the valley. */
function hasMissingBuiltModel(): boolean {
    for (const id of builtIds()) {
        if (loadedDino(id) === undefined) {
            return true;
        }
    }
    return false;
}

function openHabitat(): void {
    if (hasMissingBuiltModel()) {
        // A dino built in an earlier session was never opened on the shelf: load its model behind
        // the short loading card first so its creature can appear in the valley.
        startExploreLoading();
        return;
    }
    if (enterHabitat(builtIds())) {
        mode = "habitat";
        uiSetMode("habitat");
        sfx("whoosh", 0.55, 1.15);
    }
}

async function startExploreLoading(): Promise<void> {
    if (habitatLoading) {
        return;
    }
    habitatLoading = true;
    habitatPending = false;
    renderer.sceneEnabled = false;
    setAudioPaused(true);
    showLoading("Dino Valley!", "Loading forest & lake...", 0.05);
    await task.wait();
    try {
        if (!isWorldBuilt()) {
            await buildWorldScenery((label: string, p: number) => {
                setLoading(label, 0.06 + p * 0.78);
            });
        } else {
            setLoading("Waking up your dinos...", 0.86);
            await task.wait();
        }
        if (mode !== "pick" && mode !== "built") {
            return;
        }
        // Creatures reuse the same dino models. A dino built in an earlier session may not have been
        // opened on the shelf yet, so make sure every built dino's model is loaded before we walk in.
        setLoading("Waking up your dinos...", 0.86);
        const built = builtIds();
        for (const id of built) {
            if (loadedDino(id) !== undefined) {
                continue;
            }
            let friend = "your friend";
            for (const def of DINOS) {
                if (def.id === id) {
                    friend = def.name;
                }
            }
            setLoading("Waking up " + friend + "...", 0.86);
            await task.wait();
            await loadDinoAsync(id);
            await task.wait();
        }
        if (!enterHabitat(built)) {
            return;
        }
        // No renderer.compileAsync here either: shaders now compile lazily as the world first draws,
        // which keeps the loading screen short and never stalls on a phone's shader compiler.
        mode = "habitat";
        uiSetMode("habitat");
        sfx("whoosh", 0.55, 1.15);
    } catch (error) {
        console.log(error instanceof Error ? error.message : "Could not open habitat");
        exitHabitat();
        applyRuntime(active);
        enterPick();
    } finally {
        setAudioPaused(false);
        habitatLoading = false;
        renderer.sceneEnabled = true;
        hideLoading();
    }
    startHabAudio(builtIds());
}

uiActions.habitat = () => {
    if (mode !== "pick" && mode !== "built") {
        return;
    }
    if (!bootReady) {
        if (!habitatPending) {
            habitatPending = true;
            sfx("click", 0.75, 1.2);
        }
        return;
    }
    if (!isWorldBuilt() || hasMissingBuiltModel()) {
        sfx("click", 0.75, 1.2);
        startExploreLoading();
        return;
    }
    openHabitat();
};
uiActions.habHome = () => {
    if (mode !== "habitat") {
        return;
    }
    exitHabitat();
    applyRuntime(active);
    enterPick();
    sfx("click", 0.7, 1.0);
};
uiActions.pet = () => {
    if (mode !== "habitat") {
        return;
    }
    petCreature();
};
uiActions.brush = () => {
    if (mode !== "habitat") {
        return;
    }
    habBrush();
};
uiActions.photo = () => {
    if (mode !== "habitat") {
        return;
    }
    capturePhoto();
};
uiActions.throwBall = () => {
    if (mode !== "habitat") {
        return;
    }
    habThrow();
};
uiActions.feedDino = () => {
    if (mode !== "habitat") {
        return;
    }
    habFeed();
};
uiActions.album = () => openAlbum();
uiActions.albumClose = () => closeAlbum();
uiActions.albumPrev = () => flipAlbum(-1);
uiActions.albumNext = () => flipAlbum(1);
uiActions.turn = () => {
    if (mode !== "build" && mode !== "takeapart") {
        return;
    }
    if (spinning || activeScrew !== undefined || dragged !== undefined) {
        return;
    }
    beginSpin(true);
};

init();
