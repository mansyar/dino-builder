// Shared toy tools (cordless screwdriver + ratchet wrench) baked once into tools.glb
// instead of duplicated inside every dino model (~76k tris saved across the 9 dinos).
import { Object3D } from "three";
import * as s from "clay/modeling";
import { buildDriver, buildWrench } from "./kit";

export default function bake(): Object3D {
    s.detail(20);
    const driver = buildDriver();
    const wrench = buildWrench();
    return s.group("Tools", driver, wrench).mesh;
}
