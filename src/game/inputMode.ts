// Which control type the child used last: touch, gamepad, or keyboard + mouse.
// The habitat HUD shows only that type's controls and hints (ui.ts listens via onInputModeChange).
import { input } from "clay";
import type { KeyboardCode } from "clay";
import { lowTier } from "./perf";
import { pointer } from "./pointer";

export type InputMode = "touch" | "gamepad" | "keyboard";

const KEYCODES: KeyboardCode[] = [
    "KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyB", "KeyF", "KeyR", "KeyP", "KeyH",
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "ShiftLeft", "ShiftRight",
    "KeyC", "ControlLeft", "Escape", "Enter",
];

// Phones start in touch mode, desktops in keyboard/mouse mode until another device is used.
let mode: InputMode = lowTier() ? "touch" : "keyboard";
const listeners: ((m: InputMode) => void)[] = [];

export function currentInputMode(): InputMode {
    return mode;
}

export function onInputModeChange(fn: (m: InputMode) => void): void {
    listeners.push(fn);
}

function setMode(next: InputMode): void {
    if (next === mode) {
        return;
    }
    mode = next;
    for (const fn of listeners) {
        fn(next);
    }
}

/** Test/debug hook: forces the active input mode (e.g. tests that drive the on-screen touch controls with a mouse). */
export function debugSetInputMode(next: InputMode): void {
    setMode(next);
}

/** Called every frame from the habitat update: switches on the latest touch, key or gamepad activity. */
export function pollInputMode(): void {
    if (pointer.justDown) {
        // A finger press selects touch controls; a mouse press selects keyboard + mouse mode.
        setMode(pointer.justDownTouch ? "touch" : "keyboard");
    }
    for (const k of KEYCODES) {
        if (input.keyboard.isDown(k)) {
            setMode("keyboard");
            break;
        }
    }
    const pads = input.gamepads;
    for (const pad of pads) {
        let active = false;
        for (const b of pad.buttons) {
            if (b.pressed) {
                active = true;
                break;
            }
        }
        if (!active) {
            for (const a of pad.axes) {
                if (a > 0.35 || a < -0.35) {
                    active = true;
                    break;
                }
            }
        }
        if (active) {
            setMode("gamepad");
            break;
        }
    }
}
