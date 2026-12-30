// Lazy model loading shared by the playroom and the habitat.
// Synchronous assets.gltf(path) calls are decoded before setup runs; ten baked GLBs (~50 MB cooked)
// took longer than Clay's two-second startup budget on phones, so every model is requested through
// assets.loadGltfAsync one at a time after setup instead. The loaded scenes stay pristine prototypes:
// the playroom and the habitat creatures both clone them.
import { assets } from "clay";
import type { GLTF } from "clay";
import type { DinoId } from "./config";

const DINO_FILE: Record<DinoId, string> = {
    trike: "dino",
    trex: "trex",
    brachio: "brachio",
    steg: "steg",
    ptero: "pterodactyl",
    sarc: "sarcosuchus",
    mega: "megalodon",
    anky: "anky",
    para: "para",
};

const dinoModels: Record<DinoId, GLTF | undefined> = {
    trike: undefined,
    trex: undefined,
    brachio: undefined,
    steg: undefined,
    ptero: undefined,
    sarc: undefined,
    mega: undefined,
    anky: undefined,
    para: undefined,
};

/** The dino model if it has finished loading; undefined while it is still on its way. */
export function loadedDino(id: DinoId): GLTF | undefined {
    return dinoModels[id];
}

/** Loads a dino model in the background (cached, safe to await more than once). */
export async function loadDinoAsync(id: DinoId): Promise<GLTF> {
    const have = dinoModels[id];
    if (have !== undefined) {
        return have;
    }
    const model = await assets.loadGltfAsync("assets/models/" + DINO_FILE[id] + ".glb");
    dinoModels[id] = model;
    return model;
}

let natureModel: GLTF | undefined = undefined;

/** The habitat prop kit (trees, rocks, props, pickups) once it has finished loading. */
export function loadedNature(): GLTF | undefined {
    return natureModel;
}

/** Loads the habitat prop kit in the background (cached). */
export async function loadNatureAsync(): Promise<GLTF> {
    if (natureModel !== undefined) {
        return natureModel;
    }
    const model = await assets.loadGltfAsync("assets/models/nature.glb");
    natureModel = model;
    return model;
}

let toolsModel: GLTF | undefined = undefined;

/** Loads the shared toy tools (screwdriver + wrench) in the background (cached). */
export async function loadToolsAsync(): Promise<GLTF> {
    if (toolsModel !== undefined) {
        return toolsModel;
    }
    const model = await assets.loadGltfAsync("assets/models/tools.glb");
    toolsModel = model;
    return model;
}
