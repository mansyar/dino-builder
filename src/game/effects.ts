// Instanced confetti, fluttering ribbons, golden sparkles, and expanding snap/tighten impact rings.
// Uses 4 InstancedMeshes (zero per-particle geometry/material swapping, minimal draw calls) and
// skips update work completely when no particles are live.
import {
    BoxGeometry,
    Color,
    DoubleSide,
    Euler,
    InstancedMesh,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    OctahedronGeometry,
    Quaternion,
    RingGeometry,
    Vector3,
} from "three";
import { scene } from "clay";
import { CONFETTI } from "./config";
import { lowTier } from "./perf";


type Bit = {
    active: boolean;
    kind: number; // 0 = chip, 1 = ribbon, 2 = dot, 3 = spark
    pos: Vector3;
    vel: Vector3;
    rot: Vector3;
    spin: Vector3;
    color: Color;
    life: number;
    maxLife: number;
    gravity: number;
    floor: number;
    drag: number;
    baseScale: number;
};

type PulseRing = {
    mesh: Mesh;
    mat: MeshBasicMaterial;
    life: number;
    maxLife: number;
    maxScale: number;
};

const POOL_SIZE = 140;
const KIND_COUNT = 4;

const chipGeo = new BoxGeometry(0.082, 0.082, 0.014);
const ribbonGeo = new BoxGeometry(0.13, 0.036, 0.012);
const dotGeo = new OctahedronGeometry(0.044, 0);
const sparkGeo = new OctahedronGeometry(0.038, 0);
const pulseGeo = new RingGeometry(0.13, 0.19, 24);

const baseMat = new MeshBasicMaterial({ color: 0xffffff });
const confettiColors: Color[] = CONFETTI.map((c) => new Color(c));
const sparkGold = new Color(0xffe46b);
const sparkWhite = new Color(0xffffff);
const fallbackColor = new Color(0xffffff);

const kindMeshes: InstancedMesh[] = [
    new InstancedMesh(chipGeo, baseMat, POOL_SIZE),
    new InstancedMesh(ribbonGeo, baseMat, POOL_SIZE),
    new InstancedMesh(dotGeo, baseMat, POOL_SIZE),
    new InstancedMesh(sparkGeo, baseMat, POOL_SIZE),
];
for (const im of kindMeshes) {
    im.count = 0;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    scene.add(im);
}

const pool: Bit[] = [];
for (let i = 0; i < POOL_SIZE; i++) {
    pool.push({
        active: false,
        kind: 0,
        pos: new Vector3(),
        vel: new Vector3(),
        rot: new Vector3(),
        spin: new Vector3(),
        color: new Color(0xffffff),
        life: 0,
        maxLife: 1,
        gravity: 7,
        floor: 0.045,
        drag: 1.0,
        baseScale: 1,
    });
}

const rings: PulseRing[] = [];
const RING_POOL = 8;
for (let i = 0; i < RING_POOL; i++) {
    const mat = new MeshBasicMaterial({ color: 0xffd84f, transparent: true, opacity: 0.85, depthWrite: false, side: DoubleSide });
    const mesh = new Mesh(pulseGeo, mat);
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    scene.add(mesh);
    rings.push({ mesh: mesh, mat: mat, life: 0, maxLife: 0.42, maxScale: 2.3 });
}

const tmpMat = new Matrix4();
const tmpQuat = new Quaternion();
const tmpEuler = new Euler();
const tmpScale = new Vector3();

let cursor = 0;
let ringCursor = 0;
let activeBits = 0;
let activeRings = 0;

function scaleCount(count: number): number {
    if (!lowTier()) {
        return count;
    }
    return Math.max(6, Math.round(count * 0.55));
}

function spawnAt(pos: Vector3, rawCount: number, speed: number, up: number, life: number, gravity: number, floor: number, sparkle: boolean, drag: number): void {
    const count = scaleCount(rawCount);
    for (let i = 0; i < count; i++) {
        const bit = pool[cursor % POOL_SIZE];
        cursor++;
        if (bit === undefined) {
            continue;
        }
        if (!bit.active) {
            bit.active = true;
            activeBits++;
        }
        if (sparkle) {
            bit.kind = 3;
            bit.color.copy(i % 3 === 0 ? sparkWhite : sparkGold);
        } else {
            bit.kind = (cursor + i) % 3;
            const c = confettiColors[(cursor + i) % confettiColors.length] ?? fallbackColor;
            bit.color.copy(c);
        }
        const jitter = Math.random() * Math.PI * 2;
        const spread = sparkle ? 0.055 : 0.24;
        bit.pos.set(
            pos.x + Math.cos(jitter) * Math.random() * spread,
            pos.y + (Math.random() - 0.3) * spread,
            pos.z + Math.sin(jitter) * Math.random() * spread,
        );
        const heading = Math.random() * Math.PI * 2;
        const hSpeed = speed * (0.4 + Math.random() * 0.85);
        bit.vel.set(Math.cos(heading) * hSpeed, up * (0.65 + Math.random() * 0.8), Math.sin(heading) * hSpeed * 0.85 + speed * 0.16);
        bit.spin.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
        bit.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        bit.maxLife = life * (0.72 + Math.random() * 0.5);
        bit.life = bit.maxLife;
        bit.gravity = gravity;
        bit.floor = floor;
        bit.drag = drag;
        bit.baseScale = sparkle ? 0.72 + Math.random() * 0.95 : 0.85 + Math.random() * 0.65;
    }
}

/** Short golden burst from a place (a tightened screw, a snapped part). */
export function sparkleBurst(pos: Vector3, count: number): void {
    spawnAt(pos, count, 1.65, 1.85, 0.65, 3.6, -3, true, 2.1);
}

/** Soft expanding ring pop for tactile snap / screw-tightened feedback. */
export function ringPulse(pos: Vector3, normal: Vector3, color: number = 0xffe066, maxScale: number = 2.4): void {
    const r = rings[ringCursor % RING_POOL];
    ringCursor++;
    if (r === undefined) {
        return;
    }
    if (r.life <= 0) {
        activeRings++;
    }
    r.mat.color.set(color);
    r.mat.opacity = 0.9;
    r.maxScale = maxScale;
    r.maxLife = 0.44;
    r.life = r.maxLife;
    r.mesh.position.copy(pos);
    r.mesh.lookAt(pos.x + normal.x, pos.y + normal.y, pos.z + normal.z);
    r.mesh.scale.set(0.45, 0.45, 0.45);
    r.mesh.visible = true;
}

/** Party popper of mixed paper confetti chips, fluttering ribbons & round dots. */
export function confettiBurst(pos: Vector3, count: number, power: number = 1): void {
    spawnAt(pos, count, 2.9 * power, 4.1 * power, 2.6, 6.8, 0.05, false, 1.15);
}

export function update(dt: number): void {
    if (activeBits > 0) {
        const counts = [0, 0, 0, 0];
        for (const bit of pool) {
            if (!bit.active) {
                continue;
            }
            bit.life -= dt;
            if (bit.life <= 0) {
                bit.active = false;
                bit.life = 0;
                activeBits--;
                continue;
            }
            bit.vel.y -= bit.gravity * dt;
            const damp = Math.max(0, 1 - bit.drag * dt);
            bit.vel.x *= damp;
            bit.vel.z *= damp;
            bit.pos.x += bit.vel.x * dt;
            bit.pos.y += bit.vel.y * dt;
            bit.pos.z += bit.vel.z * dt;
            if (bit.pos.y < bit.floor && bit.vel.y < 0) {
                bit.pos.y = bit.floor;
                bit.vel.y = -bit.vel.y * 0.38;
                bit.vel.x *= 0.68;
                bit.vel.z *= 0.68;
                bit.spin.multiplyScalar(0.55);
            }
            bit.rot.x += bit.spin.x * dt;
            bit.rot.y += bit.spin.y * dt;
            bit.rot.z += bit.spin.z * dt;
            const fade = bit.life < 0.32 ? Math.max(0.01, bit.life / 0.32) : 1;
            const sc = bit.baseScale * fade;
            tmpEuler.set(bit.rot.x, bit.rot.y, bit.rot.z);
            tmpQuat.setFromEuler(tmpEuler);
            tmpScale.set(sc, sc, sc);
            tmpMat.compose(bit.pos, tmpQuat, tmpScale);

            const k = bit.kind;
            const im = kindMeshes[k];
            const idx = counts[k] ?? 0;
            if (im !== undefined && idx < POOL_SIZE) {
                im.setMatrixAt(idx, tmpMat);
                im.setColorAt(idx, bit.color);
                counts[k] = idx + 1;
            }
        }
        for (let k = 0; k < KIND_COUNT; k++) {
            const im = kindMeshes[k];
            if (im === undefined) {
                continue;
            }
            im.count = counts[k] ?? 0;
        }
    }

    if (activeRings > 0) {
        for (const r of rings) {
            if (r.life <= 0) {
                continue;
            }
            r.life -= dt;
            if (r.life <= 0) {
                r.life = 0;
                r.mesh.visible = false;
                activeRings--;
                continue;
            }
            const u = 1 - r.life / r.maxLife;
            const ease = 1 - (1 - u) * (1 - u) * (1 - u);
            const sc = 0.45 + (r.maxScale - 0.45) * ease;
            r.mesh.scale.set(sc, sc, sc);
            r.mat.opacity = 0.9 * (1 - u);
        }
    }
}
