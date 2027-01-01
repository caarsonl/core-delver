// Unified Keyboard + Mouse + iOS-safe Multi-Touch + Hardware Gamepad/Arcade Joystick input manager
import { GamepadManager } from './gamepad.js?v=18';

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.touch = new Set();
    this.gamepad = new GamepadManager();
    this.jumpBuffer = 0;
    this.explicitJumpBuffer = 0;
    this.attackQueued = false;
    this.dashQueued = false;
    this.interactQueued = false;
    this.weaponSelectQueued = null;
    this.weaponCycleQueued = 0;
    this.pauseQueued = false;
    this.potionQueued = false;
    this.elixirQueued = false;
    this.bombQueued = false;
    this.torchQueued = false;
    this.mapQueued = false;
    this.codexQueued = false;
    this.pointerAttack = false;
    this.enabled = true;
    this.touchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.activeTouches = new Map(); // touchId -> { action, el }
    this.activePointers = new Map(); // pointerId -> { action, el }
    this.touchContainer = null;
    this.onUserGesture = null;
  }

  clearAll() {
    this.keys.clear();
    this.touch.clear();
    this.gamepad.clearHeld();
    this.jumpBuffer = 0;
    this.explicitJumpBuffer = 0;
    this.pointerAttack = false;
    this.activeTouches.clear();
    this.activePointers.clear();
    if (this.touchContainer) {
      this.touchContainer.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'));
    }
  }

  triggerActionDown(action) {
    if (!this.touch.has(action)) {
      if (action === 'jump') {
        this.jumpBuffer = 0.14;
        this.explicitJumpBuffer = 0.14;
      }
      if (action === 'attack') this.attackQueued = true;
      if (action === 'dash') this.dashQueued = true;
      if (navigator.vibrate) try { navigator.vibrate(10); } catch {}
    }
    this.touch.add(action);
  }

  syncTouchButtons() {
    if (!this.touchContainer) return;
    const heldActions = new Set();
    for (const rec of this.activeTouches.values()) heldActions.add(rec.action);
    for (const rec of this.activePointers.values()) heldActions.add(rec.action);

    this.touch.clear();
    for (const a of heldActions) this.touch.add(a);

    this.touchContainer.querySelectorAll('[data-action]').forEach((btn) => {
      btn.classList.toggle('pressed', heldActions.has(btn.dataset.action));
    });
  }

  findActionButtonAt(x, y, allowNearestDir = false) {
    const el = document.elementFromPoint(x, y);
    if (el) {
      const btn = el.closest('[data-action]');
      if (btn && this.touchContainer?.contains(btn)) return btn;
    }
    if (allowNearestDir && this.touchContainer) {
      const pad = this.touchContainer.querySelector('.touch-left');
      if (pad) {
        const pr = pad.getBoundingClientRect();
        if (x >= pr.left - 24 && x <= pr.right + 28 && y >= pr.top - 24 && y <= pr.bottom + 24) {
          let best = null;
          let bestDist = 72;
          pad.querySelectorAll('[data-action]').forEach((b) => {
            const r = b.getBoundingClientRect();
            const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
            if (d < bestDist) {
              bestDist = d;
              best = b;
            }
          });
          return best;
        }
      }
    }
    return null;
  }

  attach(canvas, touchContainer, onUserGesture = null) {
    this.touchContainer = touchContainer;
    this.onUserGesture = onUserGesture;

    const unlock = () => {
      if (this.onUserGesture) this.onUserGesture();
    };

    const isInsideScrollableModal = (target) => {
      if (!target || !target.closest) return false;
      const modal = target.closest('.modal-card, .overlay');
      if (!modal) return false;
      return !modal.classList.contains('hidden');
    };

    // ===== Keyboard =====
    const onKeyDown = (e) => {
      unlock();
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        if (code === 'Space') {
          this.jumpBuffer = 0.14;
          this.explicitJumpBuffer = 0.14;
        } else if (code === 'KeyW' || code === 'ArrowUp') {
          this.jumpBuffer = 0.14;
        }
        if (code === 'KeyJ' || code === 'KeyZ') this.attackQueued = true;
        if (code === 'KeyK' || code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight') this.dashQueued = true;
        if (code === 'KeyF' || code === 'Enter') this.interactQueued = true;
        if (code === 'KeyP' || code === 'Escape') this.pauseQueued = true;
        if (code === 'KeyH') this.potionQueued = true;
        if (code === 'KeyG') this.bombQueued = true;
        if (code === 'KeyT') this.torchQueued = true;
        if (code === 'KeyR') this.elixirQueued = true;
        if (code === 'KeyM') this.mapQueued = true;
        if (code === 'KeyB' || code === 'Tab') this.codexQueued = true;
        if (code === 'KeyQ') this.weaponCycleQueued = -1;
        if (code === 'KeyE') this.weaponCycleQueued = 1;
        if (code.startsWith('Digit')) {
          const n = parseInt(code.slice(5), 10);
          if (n >= 1 && n <= 9) this.weaponSelectQueued = n - 1;
          else if (n === 0) this.weaponSelectQueued = 9;
        }
        if (code === 'Minus') this.weaponSelectQueued = 10;
      }
      this.keys.add(code);
    };

    const onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    const onResetAll = () => this.clearAll();

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onResetAll);
    window.addEventListener('pagehide', onResetAll);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clearAll();
    });

    // ===== Global iOS Safari long-press / selection / pinch / double-tap / drag shields =====
    const blockEvent = (e) => {
      if (e.target && e.target.closest && e.target.closest('input, textarea, select')) return;
      e.preventDefault();
    };
    document.addEventListener('contextmenu', blockEvent, { passive: false });
    document.addEventListener('selectstart', blockEvent, { passive: false });
    document.addEventListener('dragstart', blockEvent, { passive: false });

    // Prevent iOS Safari pinch-to-zoom gestures completely
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evt) => {
      document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
    });

    // Prevent iOS long-press magnifying glass, callout & rubber-band scroll on canvas/HUD/buttons
    const isScrollableDock = (target) => {
      return !!(target && target.closest && target.closest('.weapon-bar, .quick-item-bar'));
    };

    const preventIOSTouchDefault = (e) => {
      unlock();
      if (isInsideScrollableModal(e.target)) return;
      if (isScrollableDock(e.target)) return;
      // Allow regular taps on normal buttons outside touch-controls (pause, mute, weapon bar, context prompt)
      if (e.target && e.target.closest && e.target.closest('#hud button:not(.t-btn)')) {
        return;
      }
      if (e.cancelable) e.preventDefault();
    };
    document.addEventListener('touchstart', preventIOSTouchDefault, { passive: false });
    document.addEventListener('touchmove', (e) => {
      if (isInsideScrollableModal(e.target) || isScrollableDock(e.target)) return;
      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    // Also block long-press popup directly on canvas
    canvas.addEventListener('touchstart', (e) => {
      unlock();
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', (e) => {
      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    // ===== Mouse / Scroll on Desktop =====
    const onWheel = (e) => {
      if (!this.enabled) return;
      if (Math.abs(e.deltaY) > 6) {
        this.weaponCycleQueued = e.deltaY > 0 ? 1 : -1;
      }
    };
    const onMouseDown = (e) => {
      unlock();
      if (e.button === 0 && e.target === canvas) {
        this.pointerAttack = true;
        this.attackQueued = true;
      }
    };
    const onMouseUp = () => {
      this.pointerAttack = false;
    };
    canvas.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);

    // ===== iOS-native Multi-Touch Virtual Controls (supports thumb-sliding!) =====
    const isDirAction = (a) => a === 'left' || a === 'right' || a === 'up' || a === 'down';

    const onControlsTouchStart = (e) => {
      unlock();
      if (e.cancelable) e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const btn = this.findActionButtonAt(t.clientX, t.clientY, true);
        if (!btn) continue;
        const action = btn.dataset.action;
        this.activeTouches.set(t.identifier, { action, el: btn });
        this.triggerActionDown(action);
      }
      this.syncTouchButtons();
    };

    const onControlsTouchMove = (e) => {
      if (e.cancelable) e.preventDefault();
      let changed = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const prev = this.activeTouches.get(t.identifier);
        if (!prev) continue;
        // Allow smooth thumb sliding across D-pad buttons!
        if (isDirAction(prev.action)) {
          const btn = this.findActionButtonAt(t.clientX, t.clientY, true);
          if (btn && isDirAction(btn.dataset.action)) {
            if (btn.dataset.action !== prev.action) {
              this.activeTouches.set(t.identifier, { action: btn.dataset.action, el: btn });
              changed = true;
            }
          } else {
            // Finger slid completely off D-pad
            this.activeTouches.delete(t.identifier);
            changed = true;
          }
        }
      }
      if (changed) this.syncTouchButtons();
    };

    const onControlsTouchEnd = (e) => {
      if (e.cancelable) e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        this.activeTouches.delete(e.changedTouches[i].identifier);
      }
      // Safety net: if zero fingers remain on screen, guarantee nothing stays stuck!
      if (e.touches && e.touches.length === 0) {
        this.activeTouches.clear();
      }
      this.syncTouchButtons();
    };

    touchContainer.addEventListener('touchstart', onControlsTouchStart, { passive: false });
    touchContainer.addEventListener('touchmove', onControlsTouchMove, { passive: false });
    touchContainer.addEventListener('touchend', onControlsTouchEnd, { passive: false });
    touchContainer.addEventListener('touchcancel', onControlsTouchEnd, { passive: false });

    // Also attach direct safety touchstart/touchend handlers on each virtual button
    // (stops iOS 15-18 from bubbling a synthetic callout on fast/long presses)
    touchContainer.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
      btn.addEventListener('selectstart', (e) => e.preventDefault());
      // Desktop mouse fallback for testing touch pad with mouse
      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') return; // handled by native touch events above
        unlock();
        e.preventDefault();
        btn.setPointerCapture?.(e.pointerId);
        const action = btn.dataset.action;
        this.activePointers.set(e.pointerId, { action, el: btn });
        this.triggerActionDown(action);
        this.syncTouchButtons();
      });
      const releasePtr = (e) => {
        if (e.pointerType === 'touch') return;
        this.activePointers.delete(e.pointerId);
        this.syncTouchButtons();
      };
      btn.addEventListener('pointerup', releasePtr);
      btn.addEventListener('pointercancel', releasePtr);
      btn.addEventListener('lostpointercapture', releasePtr);
    });

    // Global safety net: if an OS gesture swallows a touchend on a single button,
    // resync activeTouches against window touchend/touchcancel!
    const globalTouchRelease = (e) => {
      if (e.touches && e.touches.length === 0 && this.activeTouches.size > 0) {
        this.activeTouches.clear();
        this.syncTouchButtons();
      } else if (e.changedTouches && this.activeTouches.size > 0) {
        let changed = false;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (this.activeTouches.delete(e.changedTouches[i].identifier)) changed = true;
        }
        if (changed) this.syncTouchButtons();
      }
    };
    window.addEventListener('touchend', globalTouchRelease, { passive: true });
    window.addEventListener('touchcancel', globalTouchRelease, { passive: true });
  }

  pollGamepad(dt, mode) {
    this.gamepad.poll(dt, this, mode);
  }

  tick(dt) {
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.explicitJumpBuffer = Math.max(0, this.explicitJumpBuffer - dt);
  }

  get left() {
    return this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touch.has('left') || this.gamepad.left;
  }
  get right() {
    return this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touch.has('right') || this.gamepad.right;
  }
  get up() {
    return this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touch.has('up') || this.gamepad.up;
  }
  get down() {
    return this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touch.has('down') || this.gamepad.down;
  }
  get jumpHeld() {
    return this.keys.has('Space') || this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touch.has('jump') || this.gamepad.jumpHeld;
  }
  get attackHeld() {
    return this.keys.has('KeyJ') || this.keys.has('KeyZ') || this.touch.has('attack') || this.pointerAttack || this.gamepad.attackHeld;
  }

  consumeJump() {
    if (this.jumpBuffer > 0) {
      this.jumpBuffer = 0;
      this.explicitJumpBuffer = 0;
      return true;
    }
    return false;
  }
  consumeExplicitJump() {
    if (this.explicitJumpBuffer > 0) {
      this.explicitJumpBuffer = 0;
      this.jumpBuffer = 0;
      return true;
    }
    return false;
  }
  clearJumpBuffer() {
    this.jumpBuffer = 0;
    this.explicitJumpBuffer = 0;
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
  consumePotion() {
    const v = this.potionQueued;
    this.potionQueued = false;
    return v;
  }
  consumeElixir() {
    const v = this.elixirQueued;
    this.elixirQueued = false;
    return v;
  }
  consumeBomb() {
    const v = this.bombQueued;
    this.bombQueued = false;
    return v;
  }
  consumeTorch() {
    const v = this.torchQueued;
    this.torchQueued = false;
    return v;
  }
  consumeMap() {
    const v = this.mapQueued;
    this.mapQueued = false;
    return v;
  }
  consumeCodex() {
    const v = this.codexQueued;
    this.codexQueued = false;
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
