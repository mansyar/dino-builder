// Persistent habitat + collection data: discovered dinos, pet friends, photos and dives.
// Stored under the "habitat" key; older saves that only contain `found` load cleanly.
import { storage } from "clay";
import { DINOS } from "../game/config";
import type { DinoId } from "../game/config";

export type PhotoEntry = { dino: DinoId; place: string };
/** Care points per dino: 0..MAX_FRIEND_POINTS hearts (pet, feed, fetch and brush each add one). */
export type Friends = Record<DinoId, number>;
export const MAX_FRIEND_POINTS = 3;
export type HabSave = {
    found: DinoId[];
    pets: DinoId[];
    photos: PhotoEntry[];
    dived: boolean;
    stars: number[];
    snacks: number;
    fetch: number;
    friends: Friends;
};

function emptyFriends(): Friends {
    return { trike: 0, trex: 0, brachio: 0, steg: 0, ptero: 0, sarc: 0, mega: 0, anky: 0, para: 0 };
}

function copyFriends(src: Friends): Friends {
    return {
        trike: src.trike,
        trex: src.trex,
        brachio: src.brachio,
        steg: src.steg,
        ptero: src.ptero,
        sarc: src.sarc,
        mega: src.mega,
        anky: src.anky,
        para: src.para,
    };
}

const SAVE_KEY = "habitat";
const MAX_PHOTOS = 48;

function isValidId(id: string): boolean {
    for (const d of DINOS) {
        if (d.id === id) {
            return true;
        }
    }
    return false;
}

function hasId(list: DinoId[], id: DinoId): boolean {
    for (const x of list) {
        if (x === id) {
            return true;
        }
    }
    return false;
}

function emptySave(): HabSave {
    return { found: [], pets: [], photos: [], dived: false, stars: [], snacks: 0, fetch: 0, friends: emptyFriends() };
}

function hasNum(list: number[], v: number): boolean {
    for (const x of list) {
        if (x === v) {
            return true;
        }
    }
    return false;
}

function loadSave(): HabSave {
    const out = emptySave();
    try {
        const saved = storage.get<HabSave>(SAVE_KEY, emptySave());
        if (Array.isArray(saved.found)) {
            for (const id of saved.found) {
                if (isValidId(id) && !hasId(out.found, id)) {
                    out.found.push(id);
                }
            }
        }
        if (Array.isArray(saved.pets)) {
            for (const id of saved.pets) {
                if (isValidId(id) && !hasId(out.pets, id)) {
                    out.pets.push(id);
                }
            }
        }
        if (Array.isArray(saved.photos)) {
            for (const p of saved.photos) {
                if (p !== null && p !== undefined && isValidId(p.dino) && typeof p.place === "string") {
                    out.photos.push({ dino: p.dino, place: p.place });
                }
            }
        }
        out.dived = saved.dived === true;
        if (Array.isArray(saved.stars)) {
            for (const st of saved.stars) {
                if (typeof st === "number" && st >= 0 && !hasNum(out.stars, st)) {
                    out.stars.push(st);
                }
            }
        }
        if (typeof saved.snacks === "number" && saved.snacks > 0) {
            out.snacks = Math.floor(saved.snacks);
        }
        if (typeof saved.fetch === "number" && saved.fetch > 0) {
            out.fetch = Math.floor(saved.fetch);
        }
        // Friendship hearts were added later; older saves simply start with zero hearts.
        if (saved.friends !== undefined && saved.friends !== null) {
            const ids: DinoId[] = ["trike", "trex", "brachio", "steg", "ptero", "sarc", "mega", "anky", "para"];
            for (const id of ids) {
                const p = saved.friends[id];
                if (typeof p === "number" && p > 0) {
                    out.friends[id] = Math.min(MAX_FRIEND_POINTS, Math.floor(p));
                }
            }
        }
    } catch (e) {
        if (e instanceof Error) {
            // Unreadable save: start fresh, the game still works for this session.
        }
    }
    return out;
}

let state: HabSave = loadSave();

export function saveHabData(): void {
    try {
        storage.set<HabSave>(SAVE_KEY, {
            found: state.found.slice(),
            pets: state.pets.slice(),
            photos: state.photos.slice(),
            dived: state.dived,
            stars: state.stars.slice(),
            snacks: state.snacks,
            fetch: state.fetch,
            friends: copyFriends(state.friends),
        });
    } catch (e) {
        if (e instanceof Error) {
            // Ignore storage failures: progress still works for this session.
        }
    }
}

/** The live save (treat as read-only outside this module). */
export function getHabSave(): HabSave {
    return state;
}

export function addFound(id: DinoId): void {
    if (!hasId(state.found, id)) {
        state.found.push(id);
        saveHabData();
    }
}

export function addPetFriend(id: DinoId): void {
    if (!hasId(state.pets, id)) {
        state.pets.push(id);
        saveHabData();
    }
}

export function addPhoto(dino: DinoId, place: string): PhotoEntry {
    const entry: PhotoEntry = { dino: dino, place: place };
    state.photos.push(entry);
    while (state.photos.length > MAX_PHOTOS) {
        state.photos.shift();
    }
    saveHabData();
    return entry;
}

export function markDived(): void {
    if (!state.dived) {
        state.dived = true;
        saveHabData();
    }
}

/** Records a collected star (index into the play pack's star list). */
export function addStarIndex(i: number): boolean {
    if (hasNum(state.stars, i)) {
        return false;
    }
    state.stars.push(i);
    saveHabData();
    return true;
}

export function hasStarIndex(i: number): boolean {
    return hasNum(state.stars, i);
}

/** Counts one snack eaten by a dino. */
export function addSnack(): void {
    state.snacks += 1;
    saveHabData();
}

/** Counts one completed game of fetch. */
export function addFetch(): void {
    state.fetch += 1;
    saveHabData();
}

/** Hearts earned with a dino so far (0..MAX_FRIEND_POINTS). */
export function friendPoints(id: DinoId): number {
    return state.friends[id];
}

/** Adds one care point (pet / feed / fetch / brush) and returns the new total. */
export function addFriendPoint(id: DinoId): number {
    const before = state.friends[id];
    const next = before >= MAX_FRIEND_POINTS ? MAX_FRIEND_POINTS : before + 1;
    if (next !== before) {
        state.friends[id] = next;
        saveHabData();
    }
    return next;
}

/** Clears the saved habitat data (tests and the parent reset option). */
export function resetHabData(): void {
    state = emptySave();
    saveHabData();
}

/** Clears only the photos (tests). */
export function resetPhotos(): void {
    state.photos = [];
    saveHabData();
}
