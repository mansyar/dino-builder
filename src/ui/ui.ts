// Overlay UI: polished chunky toy-app HUD with crisp inline SVG icons,
// screw-token pips, collector medallion, sunburst sticker badge, and segmented hold ring.
import { DINOS, SCREWS } from "../game/config";
import type { Mode } from "../game/config";
import { albumActions, buildAlbum, renderAlbum } from "./album";
import type { AlbumData } from "./album";
import { currentInputMode, onInputModeChange } from "../game/inputMode";
import type { InputMode } from "../game/inputMode";
import "./ui.css";


export const uiActions = {
    play: (): void => {},
    home: (): void => {},
    apart: (): void => {},
    done: (): void => {},
    turn: (): void => {},
    prev: (): void => {},
    next: (): void => {},
    habitat: (): void => {},
    habHome: (): void => {},
    pet: (): void => {},
    brush: (): void => {},
    photo: (): void => {},
    album: (): void => {},
    albumClose: (): void => {},
    albumPrev: (): void => {},
    albumNext: (): void => {},
    throwBall: (): void => {},
    feedDino: (): void => {},
};

/** Held state of the on-screen habitat controls (virtual thumbstick + right-side action buttons). */
export const habHold = {
    walk: false,
    left: false,
    right: false,
    up: false,
    down: false,
    stickX: 0,
    stickY: 0,
};

/** One-shot requests raised by on-screen habitat buttons. */
export const habTap = {
    jump: false,
};

const ICON_HOME = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M12 31L32 13L52 31V52a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5V31z" fill="#fff6e0" stroke="#2c5d8f" stroke-width="4.5" stroke-linejoin="round"/><path d="M6 31L32 9L58 31" fill="none" stroke="#eb524b" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M26 57V41a6 6 0 0 1 12 0v16" fill="#41b6d9" stroke="#2c5d8f" stroke-width="4"/><circle cx="32" cy="24" r="4.2" fill="#ffc436" stroke="#2c5d8f" stroke-width="3"/></svg>`;

const ICON_TURN = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M17 26A17 17 0 0 1 48 22" fill="none" stroke="#2c5d8f" stroke-width="7.5" stroke-linecap="round"/><polygon points="52,14 54,29 39,26" fill="#2c5d8f" stroke="#2c5d8f" stroke-width="2" stroke-linejoin="round"/><path d="M47 38A17 17 0 0 1 16 42" fill="none" stroke="#3cb8dc" stroke-width="7.5" stroke-linecap="round"/><polygon points="12,50 10,35 25,38" fill="#3cb8dc" stroke="#3cb8dc" stroke-width="2" stroke-linejoin="round"/></svg>`;

const ICON_PREV = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M41 13L18 32L41 51z" fill="#2c5d8f" stroke="#2c5d8f" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M36 22L25 32" fill="none" stroke="#7bcce8" stroke-width="3.5" stroke-linecap="round" opacity="0.65"/></svg>`;

const ICON_NEXT = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M23 13L46 32L23 51z" fill="#2c5d8f" stroke="#2c5d8f" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 22L39 32" fill="none" stroke="#7bcce8" stroke-width="3.5" stroke-linecap="round" opacity="0.65"/></svg>`;

const ICON_WRENCH = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M42 10a14 14 0 0 0-13 18L11 46a6.5 6.5 0 0 0 9.2 9.2L38 37a14 14 0 0 0 18-13 14 14 0 0 0-1.5-6l-8.2 8.2-7.5-7.5 8.2-8.2A14 14 0 0 0 42 10z" fill="#ffffff" stroke="#b95a14" stroke-width="3.5" stroke-linejoin="round"/></svg>`;

const ICON_STAR_OUTLINE = `<svg viewBox="0 0 64 64" width="100%" height="100%"><polygon points="32,7 39.4,23.5 57.5,25.5 44,37.8 47.6,55.5 32,46.4 16.4,55.5 20,37.8 6.5,25.5 24.6,23.5" fill="none" stroke="#7d9cb8" stroke-width="4.5" stroke-linejoin="round" stroke-dasharray="6 4"/></svg>`;

const ICON_STAR_GOLD = `<svg viewBox="0 0 64 64" width="100%" height="100%"><polygon points="32,6 39.6,22.8 58,24.8 44.2,37.4 48,55.5 32,46 16,55.5 19.8,37.4 6,24.8 24.4,22.8" fill="#ffffff" stroke="#e28e00" stroke-width="3.5" stroke-linejoin="round"/><path d="M22 28L32 16" stroke="#fff7c2" stroke-width="3" stroke-linecap="round" opacity="0.8"/></svg>`;

const ICON_STAR_BTN = `<svg viewBox="0 0 64 64" width="100%" height="100%"><polygon points="32,6 39.6,22.8 58,24.8 44.2,37.4 48,55.5 32,46 16,55.5 19.8,37.4 6,24.8 24.4,22.8" fill="#ffe566" stroke="#1e7d43" stroke-width="3.5" stroke-linejoin="round"/></svg>`;

const ICON_CHECK = `<svg viewBox="0 0 40 40" width="100%" height="100%"><path d="M9 21L17 29L31 12" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ICON_CROSS = `<svg viewBox="0 0 40 40" width="100%" height="100%"><path d="M20 11v18M11 20h18" fill="none" stroke="currentColor" stroke-width="5.2" stroke-linecap="round"/></svg>`;

const ICON_SPARKLE = `<svg viewBox="0 0 48 48" width="100%" height="100%"><path d="M24 3L29 19L45 24L29 29L24 45L19 29L3 24L19 19z" fill="#ffd84f" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/></svg>`;

const ICON_DOT_STAR = `<svg viewBox="0 0 32 32" width="100%" height="100%"><polygon points="16,3 19.8,11.2 29,12.4 22.2,18.8 24,27.8 16,23.2 8,27.8 9.8,18.8 3,12.4 12.2,11.2" fill="#ffffff"/></svg>`;

const ICON_RAWR_BURST = `<svg viewBox="0 0 260 120" width="100%" height="100%"><g stroke="#ffd23f" stroke-width="7" stroke-linecap="round"><line x1="20" y1="22" x2="48" y2="38"/><line x1="12" y1="68" x2="42" y2="66"/><line x1="238" y1="18" x2="210" y2="36"/><line x1="248" y1="66" x2="218" y2="64"/><line x1="128" y1="4" x2="128" y2="24"/><line x1="80" y1="10" x2="90" y2="28"/><line x1="178" y1="10" x2="168" y2="28"/></g></svg>`;

const ICON_SUNBURST = `<svg viewBox="0 0 260 260" width="100%" height="100%"><g fill="#ffe873" opacity="0.45"><polygon points="130,130 112,0 148,0"/><polygon points="130,130 220,18 248,46"/><polygon points="130,130 260,112 260,148"/><polygon points="130,130 242,220 214,248"/><polygon points="130,130 148,260 112,260"/><polygon points="130,130 40,242 12,214"/><polygon points="130,130 0,148 0,112"/><polygon points="130,130 18,40 46,12"/></g></svg>`;

const ICON_EXPLORE = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="26" fill="#9fe0f5" stroke="#2c5d8f" stroke-width="5"/><polygon points="32,12 41,32 32,38 23,32" fill="#eb524b" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/><polygon points="32,52 41,32 32,38 23,32" fill="#ffffff" stroke="#2c5d8f" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="32" r="4" fill="#ffc436" stroke="#2c5d8f" stroke-width="2.5"/></svg>`;

const ICON_HEART = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M32 55C9 41 7 24 18 17c7-5 12-1 14 5 2-6 7-10 14-5 11 7 9 24-14 38z" fill="#ff6fa8" stroke="#b53c6b" stroke-width="4.5" stroke-linejoin="round"/><path d="M20 25c1-4 5-7 9-5" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.85"/></svg>`;

const ICON_HEART_OUTLINE = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M32 55C9 41 7 24 18 17c7-5 12-1 14 5 2-6 7-10 14-5 11 7 9 24-14 38z" fill="none" stroke="#a9bfd2" stroke-width="4.5" stroke-linejoin="round" stroke-dasharray="6 4"/></svg>`;
const ICON_BRUSH = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M15 30c8-6 19-6 25 0l-4 14c-6 5-13 5-18 0z" fill="#3cb8dc" stroke="#2c5d8f" stroke-width="4" stroke-linejoin="round"/><path d="M40 32l15-16c3-3 7-1 5 3L47 38" fill="#ffd645" stroke="#2c5d8f" stroke-width="4" stroke-linejoin="round"/><path d="M17 49c2 5 6 7 11 7s9-2 11-7" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/><circle cx="22" cy="16" r="3.6" fill="#ffffff" stroke="#2c5d8f" stroke-width="3"/><circle cx="35" cy="11" r="2.8" fill="#ffffff" stroke="#2c5d8f" stroke-width="3"/></svg>`;
const ICON_PAW = `<svg viewBox="0 0 64 64" width="100%" height="100%"><g fill="#ffffff" stroke="#2c5d8f" stroke-width="4" stroke-linejoin="round"><ellipse cx="32" cy="43" rx="13" ry="10.5"/><ellipse cx="14.5" cy="31" rx="5.5" ry="7.5"/><ellipse cx="24.5" cy="19.5" rx="5.5" ry="8"/><ellipse cx="39.5" cy="19.5" rx="5.5" ry="8"/><ellipse cx="49.5" cy="31" rx="5.5" ry="7.5"/></g></svg>`;

const ICON_UP = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M14 42L32 20L50 42" fill="none" stroke="#2c5d8f" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ICON_DOWN = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M14 22L32 44L50 22" fill="none" stroke="#2c5d8f" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ICON_BALL = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="25" fill="#ffd645" stroke="#2c5d8f" stroke-width="4.5"/><path d="M9 24Q32 34 55 24" fill="none" stroke="#eb524b" stroke-width="6"/><path d="M12 46Q32 34 52 46" fill="none" stroke="#3cb8dc" stroke-width="6"/></svg>`;

const ICON_BERRY = `<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M32 14C40 8 48 10 50 12C46 18 40 20 34 20z" fill="#4ca64a" stroke="#2c5d8f" stroke-width="3.5" stroke-linejoin="round"/><circle cx="24" cy="36" r="13" fill="#eb524b" stroke="#2c5d8f" stroke-width="4"/><circle cx="42" cy="40" r="11" fill="#f46d8f" stroke="#2c5d8f" stroke-width="4"/><circle cx="20" cy="32" r="3" fill="#fff" opacity="0.7"/></svg>`;

const ICON_STAR_PILL = `<svg viewBox="0 0 48 48" width="100%" height="100%"><polygon points="24,5 30,17.5 44,19.5 33.5,29.5 36,43.5 24,37 12,43.5 14.5,29.5 4,19.5 18,17.5" fill="#ffd84f" stroke="#e0a400" stroke-width="3" stroke-linejoin="round"/></svg>`;

const ICON_BOOK = `<svg viewBox="0 0 64 64" width="100%" height="100%"><rect x="12" y="12" width="40" height="42" rx="7" fill="#ffffff" stroke="#2c5d8f" stroke-width="5"/><path d="M32 14v38" stroke="#2c5d8f" stroke-width="4"/><path d="M19 25h7M19 33h7M38 25h7M38 33h7M38 41h7" stroke="#41b6d9" stroke-width="4" stroke-linecap="round"/><path d="M12 12h-4v30a6 6 0 0 0 6 6h2" fill="none" stroke="#eb524b" stroke-width="4.5" stroke-linejoin="round"/></svg>`;

const ICON_SHUTTER = `<svg viewBox="0 0 64 64" width="100%" height="100%"><circle cx="32" cy="32" r="26" fill="#ffffff" stroke="#2c5d8f" stroke-width="5"/><circle cx="32" cy="32" r="17" fill="#41b6d9" stroke="#2c5d8f" stroke-width="4"/><circle cx="32" cy="32" r="9" fill="#2c5d8f"/><circle cx="37" cy="27" r="3" fill="#bdeaf7"/><circle cx="51" cy="14" r="5" fill="#eb524b" stroke="#ffffff" stroke-width="2.5"/></svg>`;

function make(tag: string, className: string, parent: HTMLElement): HTMLElement {
    const el = document.createElement(tag);
    el.className = className;
    parent.appendChild(el);
    return el;
}

const hud = make("div", "hud m-pick", document.body);
const habTint = make("div", "hab-tint", hud);

// ---- top bar (build + take apart) ----
const homeBtn = make("button", "icon-btn home-btn", hud);
const homeIcon = make("span", "btn-icon", homeBtn);
homeIcon.innerHTML = ICON_HOME;
homeBtn.addEventListener("click", () => uiActions.home());

const turnBtn = make("button", "icon-btn turn-btn", hud);
const turnIcon = make("span", "btn-icon turn-icon", turnBtn);
turnIcon.innerHTML = ICON_TURN;
turnBtn.addEventListener("click", () => uiActions.turn());

const pipsRow = make("div", "pips", hud);
const pips: HTMLElement[] = [];
const pipDone: boolean[] = [];
for (const info of SCREWS) {
    const pip = make("div", "pip " + (info.cream ? "cream" : "pink"), pipsRow);
    pip.innerHTML = ICON_CROSS;
    pips.push(pip);
    pipDone.push(false);
}

// ---- picker ----
const pick = make("div", "pick", hud);
const titleWrap = make("div", "title-wrap", pick);
const sparkleL = make("span", "title-sparkle sparkle-l", titleWrap);
sparkleL.innerHTML = ICON_SPARKLE;
const title = make("div", "title", titleWrap);
title.textContent = "Dino Builder";
const sparkleR = make("span", "title-sparkle sparkle-r", titleWrap);
sparkleR.innerHTML = ICON_SPARKLE;

const dinoName = make("div", "dino-name", pick);
const dinoDots = make("div", "dino-dots", pick);
const dots: HTMLElement[] = [];
const dotGot: boolean[] = [];
for (let i = 0; i < DINOS.length; i++) {
    dots.push(make("div", "dino-dot", dinoDots));
    dotGot.push(false);
}

// Big arrows on the sides of the picker to flip through the dino shelf.
const prevBtn = make("button", "icon-btn arrow-btn arrow-prev", hud);
const prevIcon = make("span", "btn-icon arrow-icon", prevBtn);
prevIcon.innerHTML = ICON_PREV;
prevBtn.addEventListener("click", () => uiActions.prev());

const nextBtn = make("button", "icon-btn arrow-btn arrow-next", hud);
const nextIcon = make("span", "btn-icon arrow-icon", nextBtn);
nextIcon.innerHTML = ICON_NEXT;
nextBtn.addEventListener("click", () => uiActions.next());

const stickerSlot = make("div", "sticker-slot", hud);
const slotCircle = make("div", "slot-circle", stickerSlot);
slotCircle.innerHTML = ICON_STAR_OUTLINE;
const slotCount = make("div", "slot-count", stickerSlot);
slotCount.textContent = "0 / " + DINOS.length;

const pickBottom = make("div", "pick-bottom", hud);
const playBtn = make("button", "btn btn-play", pickBottom);
const playShine = make("span", "btn-shine", playBtn);
playShine.textContent = "";
const playLabel = make("span", "btn-label", playBtn);
playLabel.textContent = "BUILD!";
playBtn.addEventListener("click", () => uiActions.play());

// ---- built actions ----
const builtActions = make("div", "built-actions", hud);
const apartBtn = make("button", "btn btn-apart", builtActions);
make("span", "btn-shine", apartBtn);
const apartIcon = make("span", "inline-icon", apartBtn);
apartIcon.innerHTML = ICON_WRENCH;
const apartText = make("span", "btn-text", apartBtn);
apartText.textContent = "Take apart";
apartBtn.addEventListener("click", () => uiActions.apart());

const doneBtn = make("button", "btn btn-done", builtActions);
make("span", "btn-shine", doneBtn);
const doneIcon = make("span", "inline-icon", doneBtn);
doneIcon.innerHTML = ICON_STAR_BTN;
const doneText = make("span", "btn-text", doneBtn);
doneText.textContent = "All done!";
doneBtn.addEventListener("click", () => uiActions.done());

// ---- explore button: opens the open-world habitat (shown in pick + built once a dino is built) ----
const exploreBtn = make("button", "btn btn-habitat", hud);
make("span", "btn-shine", exploreBtn);
const exploreIcon = make("span", "inline-icon", exploreBtn);
exploreIcon.innerHTML = ICON_EXPLORE;
const exploreText = make("span", "btn-text", exploreBtn);
exploreText.textContent = "Explore!";
exploreBtn.addEventListener("click", () => uiActions.habitat());

// ---- dino book: opens the collection page (shown in pick + built) ----
const albumBtn = make("button", "icon-btn btn-album", hud);
const albumIcon = make("span", "btn-icon album-btn-icon", albumBtn);
albumIcon.innerHTML = ICON_BOOK;
albumBtn.addEventListener("click", () => uiActions.album());
buildAlbum(hud);
albumActions.close = () => uiActions.albumClose();
albumActions.prev = () => uiActions.albumPrev();
albumActions.next = () => uiActions.albumNext();

// ---- camera shutter (habitat photo mode) + flash ----
const flashEl = make("div", "hab-flash", hud);
const habCameraBtn = make("button", "icon-btn hab-camera", hud);
const habCameraIcon = make("span", "btn-icon", habCameraBtn);
habCameraIcon.innerHTML = ICON_SHUTTER;
habCameraBtn.addEventListener("pointerdown", (e: PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    uiActions.photo();
});

// ---- habitat HUD ----
const habHomeBtn = make("button", "icon-btn hab-home-btn", hud);
const habHomeIcon = make("span", "btn-icon", habHomeBtn);
habHomeIcon.innerHTML = ICON_HOME;
habHomeBtn.addEventListener("pointerdown", (e: PointerEvent) => {
    e.stopPropagation();
});
habHomeBtn.addEventListener("click", () => uiActions.habHome());

const habFound = make("div", "hab-found", hud);
const habFoundIcon = make("span", "hab-found-icon", habFound);
habFoundIcon.innerHTML = ICON_HEART;
const habFoundText = make("span", "hab-found-text", habFound);
habFoundText.textContent = "0 / 0";

const habStars = make("div", "hab-stars", hud);
const habStarsIcon = make("span", "hab-stars-icon", habStars);
habStarsIcon.innerHTML = ICON_STAR_PILL;
const habStarsText = make("span", "hab-stars-text", habStars);
habStarsText.textContent = "0 / 12";

const habSnackEl = make("div", "hab-snack", hud);
const habSnackIcon = make("span", "hab-snack-icon", habSnackEl);
habSnackIcon.innerHTML = ICON_BERRY;
const habSnackText = make("span", "hab-snack-text", habSnackEl);

const habToastEl = make("div", "hab-toast", hud);

const habPadLeft = make("div", "hab-pad hab-pad-left", hud);
const habPadRight = make("div", "hab-pad hab-pad-right", hud);
const habUpRow = make("div", "hab-up-row", habPadRight);

function bindHold(b: HTMLElement, name: "walk" | "left" | "right" | "up" | "down"): void {
    const release = (): void => {
        habHold[name] = false;
        b.classList.remove("held");
    };
    b.addEventListener("pointerdown", (e: PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        habHold[name] = true;
        b.classList.add("held");
    });
    b.addEventListener("pointerup", release);
    b.addEventListener("pointercancel", release);
}

function holdBtn(cls: string, icon: string, label: string, name: "walk" | "left" | "right" | "up" | "down", parent: HTMLElement): HTMLElement {
    const b = make("button", "hab-btn " + cls, parent);
    const ic = make("span", "hab-icon", b);
    ic.innerHTML = icon;
    if (label !== "") {
        const lb = make("span", "hab-label", b);
        lb.textContent = label;
    }
    bindHold(b, name);
    return b;
}

// ---- left virtual thumbstick (walk forward/back + turn left/right) ----
const habStick = make("div", "hab-stick", habPadLeft);
make("div", "hab-stick-ring", habStick);
const habStickKnob = make("div", "hab-stick-knob", habStick);
const STICK_DEAD = 0.14;
let stickId = -1;
let stickCx = 0;
let stickCy = 0;
let stickMaxR = 40;

function resetStick(): void {
    stickId = -1;
    habHold.stickX = 0;
    habHold.stickY = 0;
    habStick.classList.remove("held");
    habStickKnob.style.transform = "translate(0px, 0px)";
}

function updateStick(clientX: number, clientY: number): void {
    const dx = clientX - stickCx;
    const dy = clientY - stickCy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const clamped = dist > stickMaxR ? stickMaxR : dist;
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;
    const kx = nx * clamped;
    const ky = ny * clamped;
    habStickKnob.style.transform = "translate(" + kx.toFixed(1) + "px, " + ky.toFixed(1) + "px)";

    const mag = clamped / Math.max(1, stickMaxR);
    if (mag < STICK_DEAD) {
        habHold.stickX = 0;
        habHold.stickY = 0;
    } else {
        const scaled = (mag - STICK_DEAD) / (1 - STICK_DEAD);
        habHold.stickX = nx * scaled;
        habHold.stickY = -ny * scaled; // screen up = positive forward
    }
}

habStick.addEventListener("pointerdown", (e: PointerEvent) => {
    if (stickId !== -1) {
        return;
    }
    e.stopPropagation();
    e.preventDefault();
    habStick.setPointerCapture(e.pointerId);
    stickId = e.pointerId;
    const rect = habStick.getBoundingClientRect();
    stickCx = rect.left + rect.width * 0.5;
    stickCy = rect.top + rect.height * 0.5;
    stickMaxR = Math.max(18, rect.width * 0.34);
    habStick.classList.add("held");
    updateStick(e.clientX, e.clientY);
});

habStick.addEventListener("pointermove", (e: PointerEvent) => {
    if (e.pointerId !== stickId) {
        return;
    }
    e.stopPropagation();
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
});

habStick.addEventListener("pointerup", (e: PointerEvent) => {
    if (e.pointerId !== stickId) {
        return;
    }
    e.stopPropagation();
    e.preventDefault();
    resetStick();
});

habStick.addEventListener("pointercancel", (e: PointerEvent) => {
    if (e.pointerId === stickId) {
        resetStick();
    }
});

holdBtn("hab-walk", ICON_PAW, "", "walk", habPadRight);
holdBtn("hab-up", ICON_UP, "Jump", "up", habUpRow);
holdBtn("hab-down", ICON_DOWN, "Dive", "down", habUpRow);

const habPetBtn = make("button", "btn btn-pet hab-pet", hud);
make("span", "btn-shine", habPetBtn);
const habPetIcon = make("span", "inline-icon", habPetBtn);
habPetIcon.innerHTML = ICON_HEART;
const habPetText = make("span", "btn-text", habPetBtn);
habPetText.textContent = "Pet";
habPetBtn.addEventListener("pointerdown", (e: PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    uiActions.pet();
});

const habBrushBtn = make("button", "btn btn-brush hab-brush", hud);
make("span", "btn-shine", habBrushBtn);
const habBrushIcon = make("span", "inline-icon", habBrushBtn);
habBrushIcon.innerHTML = ICON_BRUSH;
const habBrushText = make("span", "btn-text", habBrushBtn);
habBrushText.textContent = "Brush";
habBrushBtn.addEventListener("pointerdown", (e: PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    uiActions.brush();
});

const habPlayBtn = make("button", "btn btn-playball hab-play", hud);
make("span", "btn-shine", habPlayBtn);
const habPlayIcon = make("span", "inline-icon", habPlayBtn);
habPlayIcon.innerHTML = ICON_BALL;
const habPlayText = make("span", "btn-text", habPlayBtn);
habPlayText.textContent = "Throw!";
habPlayBtn.addEventListener("pointerdown", (e: PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    uiActions.throwBall();
});

const habFeedBtn = make("button", "btn btn-feed hab-feed", hud);
make("span", "btn-shine", habFeedBtn);
const habFeedIcon = make("span", "inline-icon", habFeedBtn);
habFeedIcon.innerHTML = ICON_BERRY;
const habFeedText = make("span", "btn-text", habFeedBtn);
habFeedText.textContent = "Feed";
habFeedBtn.addEventListener("pointerdown", (e: PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    uiActions.feedDino();
});

// friendship hearts chip (shown while a dino is close enough to pet / brush / feed) + control hints
const habFriend = make("div", "hab-friend", hud);
const habFriendHearts = make("span", "hab-friend-hearts", habFriend);
const habHints = make("div", "hab-hints", hud);

// ---- celebration glow ----
const celGlow = make("div", "cel-glow", hud);
const celRays = make("div", "cel-rays", celGlow);
celRays.innerHTML = ICON_SUNBURST;

// ---- stickers and celebration words ----
const stickerPop = make("div", "sticker-pop", hud);
const badgeRays = make("div", "badge-rays", stickerPop);
badgeRays.innerHTML = ICON_SUNBURST;
const badge = make("div", "badge", stickerPop);
const badgeShine = make("div", "badge-shine", badge);
badgeShine.textContent = "";
const badgeStar = make("div", "badge-star", badge);
badgeStar.innerHTML = ICON_STAR_GOLD;
const badgeLabel = make("div", "badge-label", stickerPop);

const roarWrap = make("div", "roar", hud);
const roarBurst = make("div", "roar-burst", roarWrap);
roarBurst.innerHTML = ICON_RAWR_BURST;
const roarText = make("div", "roar-text", roarWrap);
roarText.textContent = "RAWR!";

// ---- hold ring: segmented chunky beads with dark backing ring ----
const ring = make("div", "ring", hud);
make("div", "ring-back", ring);
const DOTS = 16;
const ringDots: HTMLElement[] = [];
for (let i = 0; i < DOTS; i++) {
    const a = (i / DOTS) * Math.PI * 2 - Math.PI / 2;
    const dot = make("div", "rdot", ring);
    dot.style.left = (72 + Math.cos(a) * 56 - 9) + "px";
    dot.style.top = (72 + Math.sin(a) * 56 - 9) + "px";
    ringDots.push(dot);
}

// ---- loading screen (front boot + first Explore build) ----
const loadScreen = make("div", "loading-screen on", document.body);
const loadCard = make("div", "loading-card", loadScreen);
const loadBadge = make("div", "loading-badge", loadCard);
loadBadge.innerHTML = ICON_STAR_GOLD;
const loadTitle = make("div", "loading-title", loadCard);
loadTitle.textContent = "Dino Builder";
const loadSub = make("div", "loading-sub", loadCard);
loadSub.textContent = "Waking up the dinos...";
const loadTrack = make("div", "loading-track", loadCard);
const loadFill = make("div", "loading-fill", loadTrack);

let loadPct = -1;
let loadSubShown = "";
let loadTitleShown = "Dino Builder";

export function showLoading(titleText: string, subtitle: string, progress: number = 0): void {
    if (titleText !== loadTitleShown) {
        loadTitleShown = titleText;
        loadTitle.textContent = titleText;
    }
    loadScreen.classList.add("on");
    setLoading(subtitle, progress);
}

export function setLoading(subtitle: string, progress: number): void {
    if (subtitle !== loadSubShown) {
        loadSubShown = subtitle;
        loadSub.textContent = subtitle;
    }
    const clamped = progress < 0 ? 0 : progress > 1 ? 1 : progress;
    const pct = Math.round(clamped * 100);
    if (pct !== loadPct) {
        loadPct = pct;
        loadFill.style.width = pct + "%";
    }
}

export function hideLoading(): void {
    loadScreen.classList.remove("on");
}

export function setLowTierUi(on: boolean): void {
    lowTierUi = on;
    if (on) {
        hud.classList.add("low-tier");
        loadScreen.classList.add("low-tier");
    } else {
        hud.classList.remove("low-tier");
        loadScreen.classList.remove("low-tier");
    }
}

let roarOn = false;
let popOn = false;
let lowTierUi = false;

let habClass = "";
let uiMode: Mode = "pick";
let inputMode: InputMode = currentInputMode();
let hintsShown = "";

function inputModeClass(): string {
    return inputMode === "touch" ? " im-touch" : inputMode === "gamepad" ? " im-pad" : " im-kb";
}

function hintChip(key: string, label: string): string {
    return `<span class="hint"><span class="hint-key">${key}</span>${label}</span>`;
}

/** Contextual control hints for the active device (touch uses its own on-screen controls instead). */
function rebuildHints(): void {
    if (inputMode === "touch") {
        if (hintsShown !== "") {
            hintsShown = "";
            habHints.innerHTML = "";
        }
        return;
    }
    const items: string[] = [];
    if (inputMode === "gamepad") {
        items.push(hintChip("LS", "Move"), hintChip("RS", "Look"), hintChip("A", habSwim ? "Rise" : "Jump"));
        if (habSwim) items.push(hintChip("B", "Dive"));
        items.push(hintChip("RT", "Run"));
        if (habPet) items.push(hintChip("X", "Pet"), hintChip("LT", "Brush"));
        if (habPlay) items.push(hintChip("RB", "Throw"));
        if (habFeed) items.push(hintChip("LB", "Feed"));
        items.push(hintChip("Y", "Photo"), hintChip("Start", "Home"));
    } else {
        items.push(hintChip("WASD", "Move"), hintChip("Drag", "Look"), hintChip("Space", habSwim ? "Rise" : "Jump"));
        if (habSwim) items.push(hintChip("C", "Dive"));
        items.push(hintChip("Shift", "Run"));
        if (habPet) items.push(hintChip("E", "Pet"), hintChip("B", "Brush"));
        if (habPlay) items.push(hintChip("R", "Throw"));
        if (habFeed) items.push(hintChip("F", "Feed"));
        items.push(hintChip("P", "Photo"), hintChip("Esc", "Home"));
    }
    const html = items.join("");
    if (html !== hintsShown) {
        hintsShown = html;
        habHints.innerHTML = html;
    }
}

export function setMode(mode: Mode): void {
    uiMode = mode;
    const low = lowTierUi ? " low-tier" : "";
    if (mode === "habitat") {
        rebuildHabClass();
    } else {
        habClass = "";
        hud.className = "hud m-" + mode + low;
    }
    hideRing();
    if (mode !== "celebrate") {
        setRoar(false);
    }
    if (mode !== "celebrate" && mode !== "built") {
        setStickerPop(false);
    }
}

export type HabHudFlags = {
    swim: boolean;
    under: boolean;
    pet: boolean;
    play: boolean;
    feed: boolean;
    snack: string;
    stars: number;
    starsTotal: number;
    found: number;
    total: number;
    /** Friendship hearts earned with the dino nearest the player (0..3). */
    friend: number;
};

let habSwim = false;
let habUnder = false;
let habPet = false;
let habPlay = false;
let habFeed = false;
let habFoundShown = -1;
let habStarsShown = -1;
let habStarsTotalShown = -1;
let habSnackShown = "@";
let habFriendShown = -1;

function rebuildHabClass(): void {
    habClass = (habSwim ? " swim" : "") + (habUnder ? " underwater" : "") + (habPet ? " can-pet" : "") + (habPlay ? " can-play" : "") + (habFeed ? " can-feed" : "");
    hud.className = "hud m-habitat" + habClass + inputModeClass() + (lowTierUi ? " low-tier" : "");
    rebuildHints();
}

onInputModeChange((m: InputMode) => {
    inputMode = m;
    if (uiMode === "habitat") {
        rebuildHabClass();
    }
});

/** Updates the habitat HUD (swim / underwater tint classes, action buttons, counters). */
export function setHabHud(f: HabHudFlags): void {
    if (f.swim !== habSwim || f.under !== habUnder || f.pet !== habPet || f.play !== habPlay || f.feed !== habFeed) {
        habSwim = f.swim;
        habUnder = f.under;
        habPet = f.pet;
        habPlay = f.play;
        habFeed = f.feed;
        rebuildHabClass();
    }
    if (f.found !== habFoundShown) {
        habFoundShown = f.found;
        habFoundText.textContent = f.found + " / " + f.total;
    }
    if (f.stars !== habStarsShown || f.starsTotal !== habStarsTotalShown) {
        habStarsShown = f.stars;
        habStarsTotalShown = f.starsTotal;
        habStarsText.textContent = f.stars + " / " + f.starsTotal;
    }
    if (f.snack !== habSnackShown) {
        habSnackShown = f.snack;
        if (f.snack === "") {
            habSnackEl.classList.remove("on");
        } else {
            habSnackEl.classList.add("on");
            habSnackText.textContent = f.snack + " in hand";
        }
    }
    if (f.friend !== habFriendShown) {
        habFriendShown = f.friend;
        let hearts = "";
        for (let i = 0; i < 3; i++) {
            hearts += i < f.friend ? `<span class="friend-heart on">${ICON_HEART}</span>` : `<span class="friend-heart">${ICON_HEART_OUTLINE}</span>`;
        }
        habFriendHearts.innerHTML = hearts;
    }
}

let habToastText = "";
export function setHabToast(text: string): void {
    if (text === habToastText) {
        return;
    }
    habToastText = text;
    if (text === "") {
        habToastEl.classList.remove("on");
    } else {
        habToastEl.textContent = text;
        habToastEl.classList.add("on");
    }
}

let habReady = false;
export function setHabitatReady(ready: boolean): void {
    if (ready === habReady) {
        return;
    }
    habReady = ready;
    if (ready) {
        exploreBtn.classList.add("ready");
    } else {
        exploreBtn.classList.remove("ready");
    }
}

/** Resets held flags when leaving the habitat so no button sticks. */
export function resetHabHold(): void {
    habHold.walk = false;
    habHold.left = false;
    habHold.right = false;
    habHold.up = false;
    habHold.down = false;
    habTap.jump = false;
    resetStick();
}

export function setPips(done: boolean[]): void {
    for (let i = 0; i < pips.length; i++) {
        const pip = pips[i];
        const info = SCREWS[i];
        if (pip === undefined || info === undefined) {
            continue;
        }
        const isDone = done[i] === true;
        // Only touch the DOM when a pip actually changes (no SVG subtree churn on every snap).
        if (pipDone[i] !== isDone) {
            pipDone[i] = isDone;
            pip.className = "pip " + (info.cream ? "cream" : "pink") + (isDone ? " done" : "");
            pip.innerHTML = isDone ? ICON_CHECK : ICON_CROSS;
        }
    }
}

export function setDinoName(name: string): void {
    dinoName.textContent = name;
    badgeLabel.textContent = name.toUpperCase();
}

/** Marks which dino of the shelf is shown and which ones already have their sticker. */
export function setDinoMarks(active: number, built: boolean[]): void {
    for (let i = 0; i < dots.length; i++) {
        const dot = dots[i];
        if (dot === undefined) {
            continue;
        }
        const got = built[i] === true;
        dot.className = "dino-dot" + (i === active ? " cur" : "") + (got ? " got" : "");
        if (dotGot[i] !== got) {
            dotGot[i] = got;
            dot.innerHTML = got ? ICON_DOT_STAR : "";
        }
    }
}

let stickerShown = false;
export function setSticker(earned: boolean, count: number, total: number): void {
    stickerSlot.className = earned ? "sticker-slot earned" : "sticker-slot";
    if (stickerShown !== earned) {
        stickerShown = earned;
        slotCircle.innerHTML = earned ? ICON_STAR_GOLD : ICON_STAR_OUTLINE;
    }
    slotCount.textContent = count + " / " + total;
    playLabel.textContent = earned ? "BUILD AGAIN!" : "BUILD!";
}

let lastRingX = -9999;
let lastRingY = -9999;
let lastRingLit = -1;
let lastRingRev = false;
let ringVisible = false;

export function showRing(x: number, y: number, fraction: number, reverse: boolean): void {
    const f = fraction < 0 ? 0 : fraction > 1 ? 1 : fraction;
    const rx = Math.round(x);
    const ry = Math.round(y);
    if (!ringVisible) {
        ringVisible = true;
        ring.style.display = "block";
    }
    if (rx !== lastRingX || ry !== lastRingY) {
        lastRingX = rx;
        lastRingY = ry;
        ring.style.left = (rx - 72) + "px";
        ring.style.top = (ry - 72) + "px";
    }
    if (reverse !== lastRingRev) {
        lastRingRev = reverse;
        ring.className = reverse ? "ring cool" : "ring";
    }
    const lit = Math.round(f * DOTS);
    if (lit !== lastRingLit) {
        lastRingLit = lit;
        for (let i = 0; i < ringDots.length; i++) {
            const dot = ringDots[i];
            if (dot === undefined) {
                continue;
            }
            dot.className = i < lit ? "rdot on" : "rdot";
        }
    }
}

export function hideRing(): void {
    if (ringVisible) {
        ringVisible = false;
        ring.style.display = "none";
        lastRingLit = -1;
    }
}

export function setRoar(on: boolean): void {
    if (on === roarOn) {
        return;
    }
    roarOn = on;
    if (on) {
        roarWrap.classList.add("on");
    } else {
        roarWrap.classList.remove("on");
    }
}

export function setStickerPop(on: boolean): void {
    if (on === popOn) {
        return;
    }
    popOn = on;
    if (on) {
        stickerPop.classList.add("on");
    } else {
        stickerPop.classList.remove("on");
    }
}

/** Renders the Dino Book page for the given creature. */
export function setAlbum(data: AlbumData): void {
    renderAlbum(data);
}

let flashAnim: Animation | undefined = undefined;
/** White camera flash overlay when a habitat photo is taken. */
export function flashCamera(): void {
    if (flashAnim !== undefined) {
        flashAnim.cancel();
    }
    flashAnim = flashEl.animate([{ opacity: 0.95 }, { opacity: 0.55, offset: 0.25 }, { opacity: 0 }], { duration: 520, easing: "ease-out" });
}
