// One pointer stream for both mouse and finger: the game only reads this.
import { input } from "clay";

type TouchLike = {
    readonly kind: string;
    readonly pointerId: number;
    readonly clientX: number;
    readonly clientY: number;
    readonly pressure: number;
};

export class PointerState {
    /** 0 = up, 1 = mouse, 100 + touch id = finger. */
    id: number = 0;
    x: number = 0;
    y: number = 0;
    down: boolean = false;
    justDown: boolean = false;
    justUp: boolean = false;
    /** True when the press that set justDown came from a finger (touch) rather than the mouse. */
    justDownTouch: boolean = false;

    update(): void {
        this.justDown = false;
        this.justUp = false;
        this.justDownTouch = false;

        const touches: TouchLike[] = [];
        input.pointer.drainEvents((e: TouchLike) => {
            touches.push(e);
        });
        for (const e of touches) {
            if (e.kind === "down") {
                if (this.id === 0) {
                    this.id = 100 + e.pointerId;
                    this.x = e.clientX;
                    this.y = e.clientY;
                    this.down = true;
                    this.justDown = true;
                    this.justDownTouch = true;
                }
            } else if (e.kind === "move") {
                if (this.id === 100 + e.pointerId) {
                    this.x = e.clientX;
                    this.y = e.clientY;
                }
            } else {
                if (this.id === 100 + e.pointerId) {
                    this.x = e.clientX;
                    this.y = e.clientY;
                    this.id = 0;
                    this.down = false;
                    this.justUp = true;
                }
            }
        }

        if (this.id === 1) {
            this.x = input.pointer.x;
            this.y = input.pointer.y;
            if (input.pointer.justReleased(0) || !input.pointer.isDown(0)) {
                this.id = 0;
                this.down = false;
                this.justUp = true;
            }
        } else if (this.id === 0 && input.pointer.justPressed(0)) {
            this.id = 1;
            this.x = input.pointer.x;
            this.y = input.pointer.y;
            this.down = true;
            this.justDown = true;
        }
    }
}

export const pointer = new PointerState();

export function update(): void {
    pointer.update();
}
