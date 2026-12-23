import { SpellId } from "./types";

export interface InputCallbacks {
  onCastSpell: (spell: SpellId) => void;
  onDodge: () => void;
  onInteractLoot: () => void;
  onToggleGear: () => void;
  onTogglePause: () => void;
}

export class InputManager {
  private keys = new Set<string>();
  public moveX = 0;
  public moveZ = 0;

  // Mouse normalized device coordinates (-1..1)
  public mouseNdcX = 0;
  public mouseNdcY = 0;
  public hasMouseMoved = false;

  // Stick aim vector (world XZ) from gamepad or touch right stick
  public stickAimX = 0;
  public stickAimZ = 0;
  public usingStickAim = false;

  // Touch virtual sticks
  public touchMoveX = 0;
  public touchMoveZ = 0;
  public touchAimX = 0;
  public touchAimZ = 0;
  public touchAimActive = false;

  public gamepadConnected = false;
  private prevGamepadButtons: boolean[] = [];
  private callbacks: InputCallbacks;
  private canvas: HTMLCanvasElement;
  public uiBlocksCombat = false;

  constructor(canvas: HTMLCanvasElement, callbacks: InputCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.bindEvents();
  }

  private bindEvents(): void {
    window.addEventListener("keydown", (e) => {
      const code = e.code;
      this.keys.add(code);

      if (code === "Escape" || code === "KeyP") {
        e.preventDefault();
        if (!e.repeat) this.callbacks.onTogglePause();
        return;
      }

      if (code === "KeyI" || code === "Tab") {
        e.preventDefault();
        this.callbacks.onToggleGear();
        return;
      }

      if (this.uiBlocksCombat) return;

      if (code === "Digit1") {
        this.callbacks.onCastSpell("fire");
      } else if (code === "Digit2") {
        this.callbacks.onCastSpell("lightning");
      } else if (code === "Digit3" || code === "KeyQ" || code === "KeyE") {
        this.callbacks.onCastSpell("frost");
      } else if (code === "Space" || code === "ShiftLeft" || code === "ShiftRight") {
        e.preventDefault();
        this.callbacks.onDodge();
      } else if (code === "KeyF") {
        this.callbacks.onInteractLoot();
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keys.clear();
    });

    this.canvas.addEventListener("mousemove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseNdcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.hasMouseMoved = true;
      this.usingStickAim = false;
    });

    this.canvas.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });

    this.canvas.addEventListener("mousedown", (e) => {
      if (this.uiBlocksCombat) return;
      const rect = this.canvas.getBoundingClientRect();
      this.mouseNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseNdcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.hasMouseMoved = true;
      this.usingStickAim = false;

      if (e.button === 0) {
        this.callbacks.onCastSpell("fire");
      } else if (e.button === 2) {
        this.callbacks.onCastSpell("lightning");
      } else if (e.button === 1) {
        e.preventDefault();
        this.callbacks.onCastSpell("frost");
      }
    });

    window.addEventListener("gamepadconnected", () => {
      this.gamepadConnected = true;
    });
    window.addEventListener("gamepaddisconnected", () => {
      this.gamepadConnected = false;
    });
  }

  public triggerSpell(spell: SpellId): void {
    if (this.uiBlocksCombat) return;
    this.callbacks.onCastSpell(spell);
  }

  public triggerDodge(): void {
    if (this.uiBlocksCombat) return;
    this.callbacks.onDodge();
  }

  public update(): void {
    let kx = 0;
    let kz = 0;
    if (!this.uiBlocksCombat) {
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) kz -= 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) kz += 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) kx -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) kx += 1;
    }

    // Touch move
    let tx = this.uiBlocksCombat ? 0 : this.touchMoveX;
    let tz = this.uiBlocksCombat ? 0 : this.touchMoveZ;

    // Gamepad poll
    let gx = 0;
    let gz = 0;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let activePad: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) {
        activePad = p;
        break;
      }
    }
    this.gamepadConnected = Boolean(activePad);

    if (activePad) {
      const deadzone = 0.18;
      const lx = activePad.axes[0] ?? 0;
      const ly = activePad.axes[1] ?? 0;
      if (Math.hypot(lx, ly) > deadzone) {
        gx = lx;
        gz = ly;
      }

      const rx = activePad.axes[2] ?? 0;
      const ry = activePad.axes[3] ?? 0;
      if (Math.hypot(rx, ry) > deadzone) {
        this.stickAimX = rx;
        this.stickAimZ = ry;
        this.usingStickAim = true;
      }

      const pressed = activePad.buttons.map((b) => b.pressed || b.value > 0.5);
      const justPressed = (idx: number) => Boolean(pressed[idx] && !this.prevGamepadButtons[idx]);

      if (justPressed(9)) {
        this.callbacks.onTogglePause(); // Start = Pause / Resume / close menus
      } else if (justPressed(8)) {
        this.callbacks.onToggleGear(); // Back / Select = Character & Gear
      } else if (!this.uiBlocksCombat) {
        if (justPressed(7) || justPressed(2)) this.callbacks.onCastSpell("fire"); // RT / X
        if (justPressed(6) || justPressed(3)) this.callbacks.onCastSpell("lightning"); // LT / Y
        if (justPressed(5) || justPressed(1)) this.callbacks.onCastSpell("frost"); // RB / B
        if (justPressed(4) || justPressed(0)) this.callbacks.onDodge(); // LB / A
      }
      this.prevGamepadButtons = pressed;
    }

    if (this.touchAimActive) {
      this.stickAimX = this.touchAimX;
      this.stickAimZ = this.touchAimZ;
      this.usingStickAim = true;
    }

    let mx = kx + tx + gx;
    let mz = kz + tz + gz;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    this.moveX = mx;
    this.moveZ = mz;
  }
}
