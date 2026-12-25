// Unified Keyboard + Pointer + Multi-Touch input manager
export class InputManager {
  constructor() {
    this.keys = new Set();
    this.touch = new Set();
    this.prevJump = false;
    this.prevAttack = false;
    this.prevDash = false;
    this.prevInteract = false;
    this.jumpBuffer = 0;
    this.attackQueued = false;
    this.dashQueued = false;
    this.interactQueued = false;
    this.weaponSelectQueued = null;
    this.weaponCycleQueued = 0;
    this.pauseQueued = false;
    this.pointerAttack = false;
    this.enabled = true;
    this.touchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.boundListeners = [];
  }

  attach(canvas, touchContainer) {
    const onKeyDown = (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') this.jumpBuffer = 0.14;
        if (code === 'KeyJ' || code === 'KeyZ') this.attackQueued = true;
        if (code === 'KeyK' || code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight') this.dashQueued = true;
        if (code === 'KeyF' || code === 'Enter') this.interactQueued = true;
        if (code === 'KeyP' || code === 'Escape') this.pauseQueued = true;
        if (code === 'KeyQ') this.weaponCycleQueued = -1;
        if (code === 'KeyE') this.weaponCycleQueued = 1;
        if (code.startsWith('Digit')) {
          const n = parseInt(code.slice(5), 10);
          if (n >= 1 && n <= 5) this.weaponSelectQueued = n - 1;
        }
      }
      this.keys.add(code);
    };

    const onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    const onBlur = () => {
      this.keys.clear();
      this.touch.clear();
      this.pointerAttack = false;
    };

    const onWheel = (e) => {
      if (!this.enabled) return;
      if (Math.abs(e.deltaY) > 6) {
        this.weaponCycleQueued = e.deltaY > 0 ? 1 : -1;
      }
    };

    const onMouseDown = (e) => {
      if (e.button === 0 && e.target === canvas) {
        this.pointerAttack = true;
        this.attackQueued = true;
      }
    };
    const onMouseUp = () => {
      this.pointerAttack = false;
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);

    // Multi-touch virtual buttons (pointer events + touch safety)
    const buttons = touchContainer.querySelectorAll('[data-action]');
    const activePointers = new Map(); // pointerId -> { action, el }

    const releasePointer = (pid) => {
      const rec = activePointers.get(pid);
      if (!rec) return;
      activePointers.delete(pid);
      // Only remove action if no other pointer holds it
      let stillHeld = false;
      for (const other of activePointers.values()) {
        if (other.action === rec.action) stillHeld = true;
      }
      if (!stillHeld) {
        this.touch.delete(rec.action);
        rec.el.classList.remove('pressed');
      }
    };

    buttons.forEach((btn) => {
      const action = btn.dataset.action;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture?.(e.pointerId);
        activePointers.set(e.pointerId, { action, el: btn });
        if (!this.touch.has(action)) {
          if (action === 'jump') this.jumpBuffer = 0.14;
          if (action === 'attack') this.attackQueued = true;
          if (action === 'dash') this.dashQueued = true;
          if (navigator.vibrate) try { navigator.vibrate(10); } catch {}
        }
        this.touch.add(action);
        btn.classList.add('pressed');
      });
      btn.addEventListener('pointerup', (e) => releasePointer(e.pointerId));
      btn.addEventListener('pointercancel', (e) => releasePointer(e.pointerId));
      btn.addEventListener('lostpointercapture', (e) => releasePointer(e.pointerId));
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  tick(dt) {
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
  }

  get left() {
    return this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touch.has('left');
  }
  get right() {
    return this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touch.has('right');
  }
  get up() {
    return this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touch.has('up');
  }
  get down() {
    return this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touch.has('down');
  }
  get jumpHeld() {
    return this.keys.has('Space') || this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touch.has('jump');
  }
  get attackHeld() {
    return this.keys.has('KeyJ') || this.keys.has('KeyZ') || this.touch.has('attack') || this.pointerAttack;
  }

  consumeJump() {
    if (this.jumpBuffer > 0) {
      this.jumpBuffer = 0;
      return true;
    }
    return false;
  }
  consumeAttack() {
    const v = this.attackQueued;
    this.attackQueued = false;
    return v;
  }
  consumeDash() {
    const v = this.dashQueued;
    this.dashQueued = false;
    return v;
  }
  consumeInteract() {
    const v = this.interactQueued;
    this.interactQueued = false;
    return v;
  }
  consumePause() {
    const v = this.pauseQueued;
    this.pauseQueued = false;
    return v;
  }
  consumeWeaponSelect() {
    const v = this.weaponSelectQueued;
    this.weaponSelectQueued = null;
    return v;
  }
  consumeWeaponCycle() {
    const v = this.weaponCycleQueued;
    this.weaponCycleQueued = 0;
    return v;
  }
}
