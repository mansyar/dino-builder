// "My Dino Book": the collection page opened from the picker. One page per creature with its
// portrait, sticker, where it lives, hearts (found / friend / photos), its photos and the bonus
// sticker row.
import { DINOS } from "../game/config";
import type { DinoId } from "../game/config";
import { MAX_FRIEND_POINTS } from "../habitat/habSave";
import type { HabSave } from "../habitat/habSave";
import { DINO_ART } from "./dinoArt";

export type AlbumData = { index: number; built: boolean[]; save: HabSave };

export const albumActions = {
    close: (): void => {},
    prev: (): void => {},
    next: (): void => {},
};

const ICON_BOOK = `<svg viewBox="0 0 64 64" width="100%" height="100%"><rect x="10" y="12" width="44" height="42" rx="7" fill="#ffffff" stroke="#2c5d8f" stroke-width="5"/><path d="M32 14v38" stroke="#2c5d8f" stroke-width="4"/><path d="M18 24h8M18 32h8M38 24h8M38 32h8M38 40h8" stroke="#41b6d9" stroke-width="4" stroke-linecap="round"/><path d="M10 24H6v22a6 6 0 0 0 6 6h6V12h-2" fill="none" stroke="#eb524b" stroke-width="4" stroke-linejoin="round"/></svg>`;
const ICON_BACK = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M40 12L18 32L40 52" fill="none" stroke="#2c5d8f" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICON_LEFT = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M41 13L18 32L41 51z" fill="#2c5d8f" stroke="#2c5d8f" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M36 22L25 32" fill="none" stroke="#7bcce8" stroke-width="3.5" stroke-linecap="round" opacity="0.65"/></svg>`;
const ICON_RIGHT = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M23 13L46 32L23 51z" fill="#2c5d8f" stroke="#2c5d8f" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 22L39 32" fill="none" stroke="#7bcce8" stroke-width="3.5" stroke-linecap="round" opacity="0.65"/></svg>`;
const ICON_STAR_GOLD = `<svg viewBox="0 0 64 64" width="100%" height="100%"><polygon points="32,6 39.6,22.8 58,24.8 44.2,37.4 48,55.5 32,46 16,55.5 19.8,37.4 6,24.8 24.4,22.8" fill="#ffe566" stroke="#e28e00" stroke-width="3.5" stroke-linejoin="round"/><path d="M22 28L32 16" stroke="#fff7c2" stroke-width="3" stroke-linecap="round" opacity="0.8"/></svg>`;
const ICON_STAR_EMPTY = `<svg viewBox="0 0 64 64" width="100%" height="100%"><polygon points="32,7 39.4,23.5 57.5,25.5 44,37.8 47.6,55.5 32,46.4 16.4,55.5 20,37.8 6.5,25.5 24.6,23.5" fill="none" stroke="#9db4c8" stroke-width="4.5" stroke-linejoin="round" stroke-dasharray="6 4"/></svg>`;
const ICON_HEART = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M32 55C9 41 7 24 18 17c7-5 12-1 14 5 2-6 7-10 14-5 11 7 9 24-14 38z" fill="#ff6fa8" stroke="#b53c6b" stroke-width="4.5" stroke-linejoin="round"/><path d="M20 25c1-4 5-7 9-5" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.85"/></svg>`;
const ICON_HEART_OFF = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M32 55C9 41 7 24 18 17c7-5 12-1 14 5 2-6 7-10 14-5 11 7 9 24-14 38z" fill="none" stroke="#a9bfd2" stroke-width="4.5" stroke-linejoin="round" stroke-dasharray="6 4"/></svg>`;
const ICON_PAW = `<svg viewBox="0 0 64 64" width="100%" height="100%"><g fill="#ffc436" stroke="#b06f00" stroke-width="4" stroke-linejoin="round"><ellipse cx="32" cy="43" rx="13" ry="10.5"/><ellipse cx="14.5" cy="31" rx="5.5" ry="7.5"/><ellipse cx="24.5" cy="19.5" rx="5.5" ry="8"/><ellipse cx="39.5" cy="19.5" rx="5.5" ry="8"/><ellipse cx="49.5" cy="31" rx="5.5" ry="7.5"/></g></svg>`;
const ICON_PAW_OFF = `<svg viewBox="0 0 64 64" width="100%" height="100%"><g fill="none" stroke="#a9bfd2" stroke-width="4" stroke-dasharray="6 4"><ellipse cx="32" cy="43" rx="13" ry="10.5"/><ellipse cx="14.5" cy="31" rx="5.5" ry="7.5"/><ellipse cx="24.5" cy="19.5" rx="5.5" ry="8"/><ellipse cx="39.5" cy="19.5" rx="5.5" ry="8"/><ellipse cx="49.5" cy="31" rx="5.5" ry="7.5"/></g></svg>`;
const ICON_CAMERA = `<svg viewBox="0 0 64 64" width="100%" height="100%"><rect x="7" y="19" width="50" height="34" rx="8" fill="#41b6d9" stroke="#2c5d8f" stroke-width="4.5"/><path d="M22 19l4-7h12l4 7" fill="#2c5d8f"/><circle cx="32" cy="36" r="11" fill="#ffffff" stroke="#2c5d8f" stroke-width="4"/><circle cx="32" cy="36" r="5" fill="#2c5d8f"/><circle cx="48" cy="27" r="3" fill="#ffe566"/></svg>`;
const ICON_CAMERA_OFF = `<svg viewBox="0 0 64 64" width="100%" height="100%"><rect x="7" y="19" width="50" height="34" rx="8" fill="none" stroke="#a9bfd2" stroke-width="4.5" stroke-dasharray="7 5"/><circle cx="32" cy="36" r="10" fill="none" stroke="#a9bfd2" stroke-width="4" stroke-dasharray="6 4"/></svg>`;
const ICON_HOME_MARK = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M32 58V34" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/><circle cx="32" cy="24" r="17" fill="#7fcf6a" stroke="#3f9a4a" stroke-width="4"/><circle cx="22" cy="28" r="8" fill="#8edb78"/><circle cx="42" cy="28" r="8" fill="#6fc25c"/></svg>`;
const ICON_MYSTERY = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="27" fill="#dce9f2" stroke="#9db4c8" stroke-width="4" stroke-dasharray="7 5"/><text x="32" y="44" text-anchor="middle" font-size="34" font-weight="900" fill="#7d9cb8" font-family="sans-serif">?</text></svg>`;

// Bonus sticker icons
const B_STAR = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="28" fill="#ffd84f" stroke="#e28e00" stroke-width="4"/><polygon points="32,12 37,26 52,27 40,36 44,50 32,42 20,50 24,36 12,27 27,26" fill="#fffbe0" stroke="#e28e00" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
const B_MAG = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="28" fill="#9fe0f5" stroke="#2c5d8f" stroke-width="4"/><circle cx="28" cy="28" r="13" fill="#ffffff" stroke="#2c5d8f" stroke-width="4.5"/><path d="M38 38L50 50" stroke="#2c5d8f" stroke-width="7" stroke-linecap="round"/><path d="M23 28a5 5 0 0 1 5-5" fill="none" stroke="#8fd9f0" stroke-width="3" stroke-linecap="round"/></svg>`;
const B_HEART = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="28" fill="#ffc2d6" stroke="#b53c6b" stroke-width="4"/><path d="M32 50C15 40 14 28 22 23c5-3 9-1 10 4 1-5 5-7 10-4 8 5 7 17-10 27z" fill="#ff6fa8" stroke="#b53c6b" stroke-width="3"/><path d="M22 30c1-3 3-5 6-4" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" opacity="0.9"/></svg>`;
const B_CAM = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="28" fill="#c9ecf7" stroke="#2a8db0" stroke-width="4"/><rect x="14" y="22" width="36" height="25" rx="6" fill="#ffffff" stroke="#2c5d8f" stroke-width="3.5"/><circle cx="32" cy="34" r="8" fill="#41b6d9" stroke="#2c5d8f" stroke-width="3.5"/><circle cx="43" cy="27" r="2.2" fill="#ffe566"/></svg>`;
const B_WAVE = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="28" fill="#5fd0e6" stroke="#1c6b96" stroke-width="4"/><path d="M8 30c6-6 12-6 18 0s12 6 18 0 8-4 12-2" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/><path d="M8 42c6-6 12-6 18 0s12 6 18 0 8-4 12-2" fill="none" stroke="#d4f6ff" stroke-width="5" stroke-linecap="round"/></svg>`;
const B_SKY = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="28" fill="#d9f0fb" stroke="#2c5d8f" stroke-width="4"/><path d="M10 38C20 22 30 16 32 16s10 6 22 22C42 32 36 30 32 30s-8 2-22 8z" fill="#3cb8dc" stroke="#2c5d8f" stroke-width="3" stroke-linejoin="round"/><circle cx="32" cy="22" r="3" fill="#eb524b"/></svg>`;
const B_BESTIES = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="28" fill="#ffd6e4" stroke="#b53c6b" stroke-width="4"/><path d="M23 48C9 39 8 27 15 22c4-3 8-1 9 3 1-4 5-6 9-3 7 5 6 17-10 26z" fill="#ff6fa8" stroke="#b53c6b" stroke-width="3"/><path d="M41 34c0-5 3-8 7-8s7 3 7 8c0 6-7 11-14 15-2-1-4-3-6-4" fill="#ffe566" stroke="#b8860b" stroke-width="3" stroke-linejoin="round"/></svg>`;
const B_MEDAL = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="28" fill="#ffe9a8" stroke="#b8860b" stroke-width="4"/><polygon points="32,10 38,25 54,26 42,36 46,52 32,43 18,52 22,36 10,26 26,25" fill="#ffc436" stroke="#b8860b" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="33" r="5" fill="#fff7c2"/></svg>`;

type BadgeDef = { key: string; label: string; icon: string };
const BADGES: BadgeDef[] = [
    { key: "first", label: "First Build", icon: B_STAR },
    { key: "spotter", label: "Spotter", icon: B_MAG },
    { key: "friend", label: "Friend", icon: B_HEART },
    { key: "photo", label: "Photo", icon: B_CAM },
    { key: "diver", label: "Diver", icon: B_WAVE },
    { key: "sky", label: "Sky", icon: B_SKY },
    { key: "besties", label: "Best Friends", icon: B_BESTIES },
    { key: "all", label: "All " + DINOS.length, icon: B_MEDAL },
];

function computeBadges(built: boolean[], save: HabSave): boolean[] {
    let builtCount = 0;
    for (const b of built) {
        if (b) {
            builtCount += 1;
        }
    }
    let sky = false;
    for (const f of save.found) {
        if (f === "ptero") {
            sky = true;
        }
    }
    // Best Friends: every built dino has all of its friendship hearts.
    let besties = builtCount >= 1;
    for (let i = 0; i < DINOS.length; i++) {
        const def = DINOS[i];
        if (def === undefined || built[i] !== true) {
            continue;
        }
        if (save.friends[def.id] < MAX_FRIEND_POINTS) {
            besties = false;
        }
    }
    return [
        builtCount >= 1,
        save.found.length >= 1,
        save.pets.length >= 1,
        save.photos.length >= 1,
        save.dived,
        sky,
        besties,
        builtCount >= DINOS.length,
    ];
}

function make(tag: string, className: string, parent: HTMLElement): HTMLElement {
    const el = document.createElement(tag);
    el.className = className;
    parent.appendChild(el);
    return el;
}

let builtRoot: HTMLElement | undefined = undefined;
let artBox: HTMLElement | undefined = undefined;
let artSvg: HTMLElement | undefined = undefined;
let artLock: HTMLElement | undefined = undefined;
let nameEl: HTMLElement | undefined = undefined;
let starIcon: HTMLElement | undefined = undefined;
let starText: HTMLElement | undefined = undefined;
let homeText: HTMLElement | undefined = undefined;
let chipFound: HTMLElement | undefined = undefined;
let chipFriend: HTMLElement | undefined = undefined;
let chipPhotos: HTMLElement | undefined = undefined;
let chipStars: HTMLElement | undefined = undefined;
let chipSnacks: HTMLElement | undefined = undefined;

const STAR_TOTAL_ALBUM = 12; // keep in sync with STAR_TOTAL in habitat/play.ts
const ICON_STAR_SMALL = `<svg viewBox="0 0 32 32" width="100%" height="100%"><polygon points="16,3 19.8,11.2 29,12.4 22.2,18.8 24,27.8 16,23.2 8,27.8 9.8,18.8 3,12.4 12.2,11.2" fill="#ffd84f" stroke="#2c5d8f" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
const ICON_SNACK_SMALL = `<svg viewBox="0 0 32 32" width="100%" height="100%"><circle cx="12" cy="19" r="7.5" fill="#eb524b" stroke="#2c5d8f" stroke-width="2.4"/><circle cx="21" cy="21" r="6.5" fill="#f46d8f" stroke="#2c5d8f" stroke-width="2.4"/><path d="M16 10C20 6 25 7 26 8C24 11 20 12 17 12z" fill="#4ca64a" stroke="#2c5d8f" stroke-width="2"/></svg>`;
let photoStrip: HTMLElement | undefined = undefined;
let countEl: HTMLElement | undefined = undefined;
let dotsEl: HTMLElement | undefined = undefined;
let dots: HTMLElement[] = [];
let badgeEls: HTMLElement[] = [];
let friendHearts: HTMLElement | undefined = undefined;

/** Creates the Dino Book DOM once inside the HUD. */
export function buildAlbum(hud: HTMLElement): void {
    const root = make("div", "album", hud);
    builtRoot = root;
    const book = make("div", "album-book", root);

    const closeBtn = make("button", "icon-btn album-close", book);
    const closeIcon = make("span", "btn-icon", closeBtn);
    closeIcon.innerHTML = ICON_BACK;
    closeBtn.addEventListener("click", () => albumActions.close());

    const head = make("div", "album-head", book);
    const headIcon = make("span", "album-head-icon", head);
    headIcon.innerHTML = ICON_BOOK;
    const headTitle = make("span", "album-head-title", head);
    headTitle.textContent = "My Dino Book";
    countEl = make("span", "album-count", head);

    const prevBtn = make("button", "icon-btn album-arrow album-prev", book);
    const prevIcon = make("span", "btn-icon", prevBtn);
    prevIcon.innerHTML = ICON_LEFT;
    prevBtn.addEventListener("click", () => albumActions.prev());

    const nextBtn = make("button", "icon-btn album-arrow album-next", book);
    const nextIcon = make("span", "btn-icon", nextBtn);
    nextIcon.innerHTML = ICON_RIGHT;
    nextBtn.addEventListener("click", () => albumActions.next());

    const page = make("div", "album-page", book);
    artBox = make("div", "album-art", page);
    artSvg = make("div", "album-art-svg", artBox);
    artLock = make("div", "album-art-lock", artBox);
    artLock.innerHTML = ICON_MYSTERY;

    const info = make("div", "album-info", page);
    nameEl = make("div", "album-name", info);
    const starRow = make("div", "album-star-row", info);
    starIcon = make("span", "album-star-icon", starRow);
    starText = make("span", "album-star-text", starRow);
    const homeRow = make("div", "album-home-row", info);
    const homeIcon = make("span", "album-home-icon", homeRow);
    homeIcon.innerHTML = ICON_HOME_MARK;
    homeText = make("span", "album-home-text", homeRow);
    const friendRow = make("div", "album-friend-row", info);
    const friendIcon = make("span", "album-friend-icon", friendRow);
    friendIcon.innerHTML = ICON_HEART;
    friendHearts = make("span", "album-friend-hearts", friendRow);
    const stats = make("div", "album-stats", info);
    chipFound = make("div", "album-chip", stats);
    chipFound.innerHTML = ICON_HEART;
    chipFriend = make("div", "album-chip", stats);
    chipFriend.innerHTML = ICON_PAW;
    chipPhotos = make("div", "album-chip album-chip-photos", stats);
    chipPhotos.innerHTML = ICON_CAMERA;
    chipStars = make("div", "album-chip album-chip-count", stats);
    chipStars.innerHTML = ICON_STAR_SMALL;
    chipSnacks = make("div", "album-chip album-chip-count", stats);
    chipSnacks.innerHTML = ICON_SNACK_SMALL;
    const stripLabel = make("div", "album-strip-label", info);
    stripLabel.textContent = "Photos";
    photoStrip = make("div", "album-photos", info);

    const badgeRow = make("div", "album-badges", book);
    for (const b of BADGES) {
        const el = make("div", "album-badge", badgeRow);
        const ic = make("div", "album-badge-icon", el);
        ic.innerHTML = b.icon;
        const lb = make("span", "album-badge-label", el);
        lb.textContent = b.label;
        badgeEls.push(el);
    }

    dotsEl = make("div", "album-dots", book);
    for (let i = 0; i < DINOS.length; i++) {
        const d = make("div", "album-dot", dotsEl);
        dots.push(d);
    }
}

function hasId(list: DinoId[], id: DinoId): boolean {
    for (const x of list) {
        if (x === id) {
            return true;
        }
    }
    return false;
}

function setChip(el: HTMLElement | undefined, on: boolean, iconOn: string, iconOff: string, label: string): void {
    if (el === undefined) {
        return;
    }
    el.className = on ? "album-chip on" : "album-chip";
    el.innerHTML = (on ? iconOn : iconOff) + `<span class="album-chip-label">${label}</span>`;
}

function setPhotoChip(el: HTMLElement | undefined, count: number): void {
    if (el === undefined) {
        return;
    }
    el.className = count > 0 ? "album-chip album-chip-photos on" : "album-chip album-chip-photos";
    el.innerHTML = (count > 0 ? ICON_CAMERA : ICON_CAMERA_OFF) + `<span class="album-chip-label">${count}</span>`;
}

function setCountChip(el: HTMLElement | undefined, count: number, total: number, icon: string): void {
    if (el === undefined) {
        return;
    }
    el.className = count > 0 ? "album-chip album-chip-count on" : "album-chip album-chip-count";
    el.innerHTML = icon + `<span class="album-chip-label">${total > 0 ? count + " / " + total : count}</span>`;
}

/** Renders the album page for DINOS[data.index]. */
export function renderAlbum(data: AlbumData): void {
    if (builtRoot === undefined || artBox === undefined || artSvg === undefined || artLock === undefined) {
        return;
    }
    const n = DINOS.length;
    const idx = ((data.index % n) + n) % n;
    const def = DINOS[idx];
    if (def === undefined || nameEl === undefined || starIcon === undefined || starText === undefined || homeText === undefined) {
        return;
    }
    const built = data.built[idx] === true;
    const save = data.save;

    artSvg.innerHTML = DINO_ART[def.id];
    artBox.className = built ? "album-art" : "album-art locked";
    artLock.className = built ? "album-art-lock" : "album-art-lock on";
    nameEl.textContent = def.name;

    starIcon.innerHTML = built ? ICON_STAR_GOLD : ICON_STAR_EMPTY;
    starText.textContent = built ? "Sticker earned!" : "Build me!";

    homeText.textContent = built ? "Lives in " + def.homeName : "Waiting for you in the habitat";

    if (friendHearts !== undefined) {
        const pts = built ? save.friends[def.id] : 0;
        let heartsHtml = "";
        for (let i = 0; i < MAX_FRIEND_POINTS; i++) {
            heartsHtml += i < pts ? `<span class="ah on">${ICON_HEART}</span>` : `<span class="ah">${ICON_HEART_OFF}</span>`;
        }
        friendHearts.innerHTML = heartsHtml;
    }

    const found = hasId(save.found, def.id);
    const friend = hasId(save.pets, def.id);
    setChip(chipFound, found, ICON_HEART, ICON_HEART_OFF, "Found");
    setChip(chipFriend, friend, ICON_PAW, ICON_PAW_OFF, "Friend");

    let count = 0;
    for (const p of save.photos) {
        if (p.dino === def.id) {
            count += 1;
        }
    }
    setPhotoChip(chipPhotos, count);
    setCountChip(chipStars, save.stars.length, STAR_TOTAL_ALBUM, ICON_STAR_SMALL);
    setCountChip(chipSnacks, save.snacks, 0, ICON_SNACK_SMALL);

    if (photoStrip !== undefined) {
        photoStrip.innerHTML = "";
        const shown: number[] = [];
        for (let i = save.photos.length - 1; i >= 0 && shown.length < 4; i--) {
            const p = save.photos[i];
            if (p !== undefined && p.dino === def.id) {
                shown.push(i);
            }
        }
        if (shown.length === 0) {
            const empty = make("div", "polaroid empty", photoStrip);
            const art = make("div", "polaroid-art", empty);
            art.innerHTML = ICON_CAMERA_OFF;
            const cap = make("div", "polaroid-cap", empty);
            cap.textContent = built ? "Take a photo!" : "…";
        } else {
            for (const pi of shown) {
                const p = save.photos[pi];
                if (p === undefined) {
                    continue;
                }
                const card = make("div", "polaroid", photoStrip);
                const art = make("div", "polaroid-art", card);
                art.innerHTML = DINO_ART[p.dino];
                const cap = make("div", "polaroid-cap", card);
                cap.textContent = p.place;
            }
        }
    }

    let builtCount = 0;
    for (const b of data.built) {
        if (b) {
            builtCount += 1;
        }
    }
    if (countEl !== undefined) {
        countEl.textContent = builtCount + " / " + n;
    }

    const got = computeBadges(data.built, save);
    for (let i = 0; i < badgeEls.length; i++) {
        const el = badgeEls[i];
        if (el !== undefined) {
            el.className = got[i] === true ? "album-badge got" : "album-badge";
        }
    }

    for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        if (d !== undefined) {
            d.className = "album-dot" + (i === idx ? " cur" : "") + (data.built[i] === true ? " got" : "");
        }
    }
}
