// Pooled confetti, fluttering ribbons, golden sparkles, and expanding snap/tighten impact rings.
import { BoxGeometry, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry, Vector3 } from "three";
import { scene } from "clay";
import { CONFETTI } from "./config";
import { trace } from "../boot-trace";

trace("mod effects start");

type Bit = {
    mesh: Mesh;
    vel: Vector3;
    spin: Vector3;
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

const chipGeo = new BoxGeometry(0.082, 0.082, 0.014);
const ribbonGeo = new BoxGeometry(0.13, 0.036, 0.012);
const dotGeo = new SphereGeometry(0.044, 8, 6);
const sparkGeo = new SphereGeometry(0.038, 8, 6);
const pulseGeo = new RingGeometry(0.13, 0.19, 32);

const geos: BufferGeometry[] = [chipGeo, ribbonGeo, dotGeo];
const mats: MeshBasicMaterial[] = [];
for (const c of CONFETTI) {
    mats.push(new MeshBasicMaterial({ color: c }));
}
const sparkGoldMat = new MeshBasicMaterial({ color: 0xffe46b });
const sparkWhiteMat = new MeshBasicMaterial({ color: 0xffffff });
const fallbackMat = new MeshBasicMaterial({ color: 0xffffff });

const pool: Bit[] = [];
const POOL_SIZE = 220;

for (let i = 0; i < POOL_SIZE; i++) {
    const mesh = new Mesh(chipGeo, mats[0] ?? fallbackMat);
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    scene.add(mesh);
    pool.push({
        mesh: mesh,
        vel: new Vector3(),
        spin: new Vector3(),
        life: 0,
        maxLife: 1,
        gravity: 7,
        floor: 0.045,
        drag: 1.0,
        baseScale: 1,
    });
}

const rings: PulseRing[] = [];
const RING_POOL = 10;
for (let i = 0; i < RING_POOL; i++) {
    const mat = new MeshBasicMaterial({ color: 0xffd84f, transparent: true, opacity: 0.85, depthWrite: false, side: DoubleSide });
    const mesh = new Mesh(pulseGeo, mat);
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    scene.add(mesh);
    rings.push({ mesh: mesh, mat: mat, life: 0, maxLife: 0.42, maxScale: 2.3 });
}


let cursor = 0;
let ringCursor = 0;

function spawnAt(pos: Vector3, count: number, speed: number, up: number, life: number, gravity: number, floor: number, sparkle: boolean, drag: number): void {
    for (let i = 0; i < count; i++) {
        const bit = pool[cursor % POOL_SIZE];
        cursor++;
        if (bit === undefined) {
            continue;
        }
        if (sparkle) {
            bit.mesh.geometry = sparkGeo;
            bit.mesh.material = (i % 3 === 0) ? sparkWhiteMat : sparkGoldMat;
        } else {
            const g = geos[(cursor + i) % geos.length] ?? chipGeo;
            const m = mats[(cursor + i) % mats.length] ?? fallbackMat;
            bit.mesh.geometry = g;
            bit.mesh.material = m;
        }
        bit.mesh.visible = true;
        const jitter = Math.random() * Math.PI * 2;
        const spread = sparkle ? 0.055 : 0.24;
        bit.mesh.position.set(
            pos.x + Math.cos(jitter) * Math.random() * spread,
            pos.y + (Math.random() - 0.3) * spread,
            pos.z + Math.sin(jitter) * Math.random() * spread,
        );
        const heading = Math.random() * Math.PI * 2;
        const hSpeed = speed * (0.4 + Math.random() * 0.85);
        bit.vel.set(Math.cos(heading) * hSpeed, up * (0.65 + Math.random() * 0.8), Math.sin(heading) * hSpeed * 0.85 + speed * 0.16);
        bit.spin.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
        bit.maxLife = life * (0.72 + Math.random() * 0.5);
        bit.life = bit.maxLife;
        bit.gravity = gravity;
        bit.floor = floor;
        bit.drag = drag;
        bit.baseScale = sparkle ? 0.72 + Math.random() * 0.95 : 0.85 + Math.random() * 0.65;
        bit.mesh.scale.set(bit.baseScale, bit.baseScale, bit.baseScale);
        bit.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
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
    for (const bit of pool) {
        if (bit.life <= 0) {
            continue;
        }
        bit.life -= dt;
        if (bit.life <= 0) {
            bit.mesh.visible = false;
            continue;
        }
        bit.vel.y -= bit.gravity * dt;
        const damp = Math.max(0, 1 - bit.drag * dt);
        bit.vel.x *= damp;
        bit.vel.z *= damp;
        const p = bit.mesh.position;
        p.x += bit.vel.x * dt;
        p.y += bit.vel.y * dt;
        p.z += bit.vel.z * dt;
        if (p.y < bit.floor && bit.vel.y < 0) {
            p.y = bit.floor;
            bit.vel.y = -bit.vel.y * 0.38;
            bit.vel.x *= 0.68;
            bit.vel.z *= 0.68;
            bit.spin.multiplyScalar(0.55);
        }
        const rot = bit.mesh.rotation;
        rot.x += bit.spin.x * dt;
        rot.y += bit.spin.y * dt;
        rot.z += bit.spin.z * dt;
        const fade = bit.life < 0.32 ? Math.max(0.01, bit.life / 0.32) : 1;
        const sc = bit.baseScale * fade;
        bit.mesh.scale.set(sc, sc, sc);
    }

    for (const r of rings) {
        if (r.life <= 0) {
            continue;
        }
        r.life -= dt;
        if (r.life <= 0) {
            r.mesh.visible = false;
            continue;
        }
        const u = 1 - r.life / r.maxLife;
        const ease = 1 - (1 - u) * (1 - u) * (1 - u);
        const sc = 0.45 + (r.maxScale - 0.45) * ease;
        r.mesh.scale.set(sc, sc, sc);
        r.mat.opacity = 0.9 * (1 - u);
    }
}
