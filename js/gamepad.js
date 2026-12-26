// Universal Gamepad & Arcade Joystick Manager (Xbox, PlayStation, Switch, MFi, USB Arcade Fightsticks)
export class GamepadManager {
  constructor() {
    this.connected = false;
    this.activeIndex = -1;
    this.name = '';
    this.kind = ''; // 'xbox' | 'arcade' | 'ps' | 'switch' | 'generic'
    this.prevButtons = new Map();
    this.prevAxesDir = { left: false, right: false, up: false, down: false };
    this.prevRsDir = { left: false, right: false, up: false, down: false };
    this.navRepeatTimer = 0;
    this.navLastDir = null;

    // Live held directional & action states (read by InputManager)
    this.left = false;
    this.right = false;
    this.up = false;
    this.down = false;
    this.jumpHeld = false;
    this.attackHeld = false;
    this.dashHeld = false;

    // Callbacks registered by CoreDelverGame
    this.onConnect = null;
    this.onDisconnect = null;
    this.onMenuBack = null;
    this.onMenuTab = null;

    this.focusedEl = null;
    this.boundConnect = (e) => this.handleConnect(e);
    this.boundDisconnect = (e) => this.handleDisconnect(e);
    window.addEventListener('gamepadconnected', this.boundConnect);
    window.addEventListener('gamepaddisconnected', this.boundDisconnect);
  }

  classifyController(id = '') {
    const s = id.toLowerCase();
    if (s.includes('xbox') || s.includes('xinput') || s.includes('045e')) return { kind: 'xbox', label: 'Xbox Controller' };
    if (s.includes('playstation') || s.includes('dualshock') || s.includes('dualsense') || s.includes('054c')) return { kind: 'ps', label: 'PlayStation Pad' };
    if (s.includes('nintendo') || s.includes('switch') || s.includes('pro controller') || s.includes('057e')) return { kind: 'switch', label: 'Switch Controller' };
    if (
      s.includes('arcade') || s.includes('fight') || s.includes('dragonrise') ||
      s.includes('zero delay') || s.includes('brook') || s.includes('hori') ||
      s.includes('qamba') || s.includes('qanba') || s.includes('mayflash') ||
      s.includes('generic usb joystick') || s.includes('0079') || s.includes('07b5')
    ) {
      return { kind: 'arcade', label: 'Arcade Joystick' };
    }
    const clean = id.replace(/\(.*?\)/g, '').trim();
    return { kind: 'generic', label: clean ? clean.slice(0, 22) : 'Controller' };
  }

  handleConnect(e) {
    const gp = e.gamepad;
    if (!gp) return;
    this.activeIndex = gp.index;
    this.connected = true;
    const info = this.classifyController(gp.id);
    this.kind = info.kind;
    this.name = info.label;
    this.prevButtons.clear();
    this.rumble(120, 0.25, 0.35);
    if (this.onConnect) this.onConnect(this.name, this.kind);
  }

  handleDisconnect(e) {
    const gp = e.gamepad;
    if (gp && gp.index === this.activeIndex) {
      this.activeIndex = -1;
      this.connected = false;
      this.clearHeld();
      this.clearFocus();
      if (this.onDisconnect) this.onDisconnect(this.name);
      this.name = '';
      this.kind = '';
    }
  }

  clearHeld() {
    this.left = false;
    this.right = false;
    this.up = false;
    this.down = false;
    this.jumpHeld = false;
    this.attackHeld = false;
    this.dashHeld = false;
  }

  getActiveGamepad() {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    if (!pads) return null;
    if (this.activeIndex >= 0 && pads[this.activeIndex]?.connected) {
      return pads[this.activeIndex];
    }
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]?.connected) {
        if (!this.connected) {
          this.handleConnect({ gamepad: pads[i] });
        } else {
          this.activeIndex = pads[i].index;
        }
        return pads[i];
      }
    }
    if (this.connected) {
      this.connected = false;
      this.activeIndex = -1;
      this.clearHeld();
      this.clearFocus();
      if (this.onDisconnect) this.onDisconnect(this.name);
    }
    return null;
  }

  // Decode generic USB HID arcade encoder POV hat switch (axes[9]) when present
  decodeHatSwitch(axisVal) {
    if (axisVal === undefined || axisVal === null || axisVal > 1.1 || axisVal < -1.1) {
      return { left: false, right: false, up: false, down: false };
    }
    // Standard HID mapping: -1.0=N, -0.714=NE, -0.429=E, -0.143=SE, 0.143=S, 0.429=SW, 0.714=W, 1.0=NW
    const v = axisVal;
    return {
      up: v <= -0.65 || v >= 0.9,
      right: v >= -0.8 && v <= -0.05,
      down: v >= -0.25 && v <= 0.55,
      left: v >= 0.35 && v <= 1.05,
    };
  }

  readPressed(gp, idx) {
    const b = gp.buttons?.[idx];
    if (!b) return false;
    return !!(b.pressed || b.value > 0.52);
  }

  rumble(durationMs = 80, weak = 0.2, strong = 0.2) {
    const gp = this.getActiveGamepad();
    if (!gp) return;
    try {
      const act = gp.vibrationActuator;
      if (act && typeof act.playEffect === 'function') {
        act.playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: Math.min(1, Math.max(0, weak)),
          strongMagnitude: Math.min(1, Math.max(0, strong)),
        }).catch(() => {});
      }
    } catch {
      // Ignore on unsupported browsers / arcade sticks
    }
  }

  poll(dt, input, mode) {
    const gp = this.getActiveGamepad();
    if (!gp) return;

    const btn = (i) => this.readPressed(gp, i);
    const justPressed = (i) => {
      const now = btn(i);
      const prev = !!this.prevButtons.get(i);
      return now && !prev;
    };

    // ===== Directions (Left Stick + D-Pad + Arcade HID Hat Switch) =====
    const dead = 0.30;
    const ax = gp.axes?.[0] ?? 0;
    const ay = gp.axes?.[1] ?? 0;
    const hat = gp.mapping !== 'standard' && gp.axes?.length > 9
      ? this.decodeHatSwitch(gp.axes[9])
      : { left: false, right: false, up: false, down: false };

    const leftNow = ax < -dead || btn(14) || hat.left;
    const rightNow = ax > dead || btn(15) || hat.right;
    const upNow = ay < -0.45 || btn(12) || hat.up;
    const downNow = ay > 0.45 || btn(13) || hat.down;

    const dirJust = {
      left: leftNow && !this.prevAxesDir.left,
      right: rightNow && !this.prevAxesDir.right,
      up: upNow && !this.prevAxesDir.up,
      down: downNow && !this.prevAxesDir.down,
    };

    if (mode === 'playing') {
      this.left = leftNow;
      this.right = rightNow;
      this.up = upNow;
      this.down = downNow;

      // Primary action buttons (Standard Xbox + 8-button Arcade Fightstick)
      const jumpNow = btn(0); // A / Arcade bottom-left
      const dashNow = btn(1) || btn(6); // B or LT / Arcade button 2 or 7
      const atkNow = btn(2) || btn(7); // X or RT / Arcade button 3 or 8

      this.jumpHeld = jumpNow;
      this.dashHeld = dashNow;
      this.attackHeld = atkNow;

      if (justPressed(0)) {
        input.jumpBuffer = 0.14;
        input.explicitJumpBuffer = 0.14;
      }
      if (justPressed(2) || justPressed(7)) input.attackQueued = true;
      if (justPressed(1) || justPressed(6)) input.dashQueued = true;
      if (justPressed(3)) input.interactQueued = true; // Y — Talk / Forge / Warp / Lore
      if (justPressed(4)) input.weaponCycleQueued = -1; // LB — Prev weapon
      if (justPressed(5)) input.weaponCycleQueued = 1; // RB — Next weapon
      if (justPressed(8)) input.mapQueued = true; // View/Select — Map
      if (justPressed(9)) input.pauseQueued = true; // Menu/Start — Pause
      if (justPressed(10)) input.potionQueued = true; // L3 — Healing Potion
      if (justPressed(11)) input.bombQueued = true; // R3 — TNT Dynamite

      // Right Stick Quick-Item Wheel (only on standard dual-stick gamepads like Xbox)
      if (gp.mapping === 'standard' && gp.axes?.length >= 4) {
        const rx = gp.axes[2] ?? 0;
        const ry = gp.axes[3] ?? 0;
        const rsUp = ry < -0.68;
        const rsDown = ry > 0.68;
        const rsLeft = rx < -0.68;
        const rsRight = rx > 0.68;
        if (rsUp && !this.prevRsDir.up) input.potionQueued = true;
        if (rsLeft && !this.prevRsDir.left) input.elixirQueued = true;
        if (rsRight && !this.prevRsDir.right) input.bombQueued = true;
        if (rsDown && !this.prevRsDir.down) input.torchQueued = true;
        this.prevRsDir = { left: rsLeft, right: rsRight, up: rsUp, down: rsDown };
      } else {
        this.prevRsDir = { left: false, right: false, up: false, down: false };
      }

      this.clearFocus();
    } else {
      // ===== Menu / Modal Joystick Navigation =====
      this.clearHeld();
      this.ensureFocus();

      const navDir = dirJust.up ? 'up' : dirJust.down ? 'down' : dirJust.left ? 'left' : dirJust.right ? 'right' : null;
      const heldDir = upNow ? 'up' : downNow ? 'down' : leftNow ? 'left' : rightNow ? 'right' : null;

      if (navDir) {
        this.moveFocus(navDir);
        this.navLastDir = navDir;
        this.navRepeatTimer = 0.36;
      } else if (heldDir && heldDir === this.navLastDir) {
        this.navRepeatTimer -= dt;
        if (this.navRepeatTimer <= 0) {
          this.moveFocus(heldDir);
          this.navRepeatTimer = 0.16;
        }
      } else if (!heldDir) {
        this.navLastDir = null;
        this.navRepeatTimer = 0;
      }

      // Confirm focused button (A / X / Start)
      if (justPressed(0) || justPressed(9)) {
        if (this.focusedEl && typeof this.focusedEl.click === 'function') {
          this.focusedEl.click();
          this.rumble(45, 0.12, 0.08);
        }
      }
      // Back / Close modal (B)
      if (justPressed(1) && this.onMenuBack) {
        this.onMenuBack();
      }
      // Cycle modal tabs (LB / RB)
      if (justPressed(4) && this.onMenuTab) this.onMenuTab(-1);
      if (justPressed(5) && this.onMenuTab) this.onMenuTab(1);
    }

    // Save button & axis history for clean edge detection
    const maxBtn = Math.max(18, gp.buttons?.length || 0);
    for (let i = 0; i < maxBtn; i++) {
      this.prevButtons.set(i, btn(i));
    }
    this.prevAxesDir = { left: leftNow, right: rightNow, up: upNow, down: downNow };
  }

  getActiveOverlay() {
    const overlays = document.querySelectorAll('.overlay:not(.hidden)');
    return overlays.length ? overlays[overlays.length - 1] : null;
  }

  getFocusableElements(overlay) {
    if (!overlay) return [];
    const nodes = overlay.querySelectorAll('button:not([disabled]):not(.hidden), input[type="checkbox"]:not([disabled])');
    return Array.from(nodes).filter((el) => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
  }

  ensureFocus() {
    const overlay = this.getActiveOverlay();
    if (!overlay) {
      this.clearFocus();
      return;
    }
    const list = this.getFocusableElements(overlay);
    if (!list.length) {
      this.clearFocus();
      return;
    }
    if (!this.focusedEl || !overlay.contains(this.focusedEl) || !list.includes(this.focusedEl)) {
      // Prefer primary button on first focus
      const preferred = list.find((el) => el.classList.contains('btn-primary')) || list[0];
      this.setFocus(preferred);
    }
  }

  setFocus(el) {
    if (this.focusedEl && this.focusedEl !== el) {
      this.focusedEl.classList.remove('gp-focus');
    }
    this.focusedEl = el || null;
    if (this.focusedEl) {
      this.focusedEl.classList.add('gp-focus');
      try {
        this.focusedEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } catch {}
    }
  }

  clearFocus() {
    if (this.focusedEl) {
      this.focusedEl.classList.remove('gp-focus');
      this.focusedEl = null;
    }
  }

  moveFocus(dir) {
    const overlay = this.getActiveOverlay();
    const list = this.getFocusableElements(overlay);
    if (!list.length) return;
    const cur = this.focusedEl && list.includes(this.focusedEl) ? this.focusedEl : list[0];
    const cr = cur.getBoundingClientRect();
    const cx = cr.left + cr.width / 2;
    const cy = cr.top + cr.height / 2;

    let best = null;
    let bestScore = Infinity;

    for (const el of list) {
      if (el === cur) continue;
      const r = el.getBoundingClientRect();
      const ex = r.left + r.width / 2;
      const ey = r.top + r.height / 2;
      const dx = ex - cx;
      const dy = ey - cy;

      if (dir === 'up' && dy >= -6) continue;
      if (dir === 'down' && dy <= 6) continue;
      if (dir === 'left' && dx >= -6) continue;
      if (dir === 'right' && dx <= 6) continue;

      const primary = dir === 'up' || dir === 'down' ? Math.abs(dy) : Math.abs(dx);
      const secondary = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
      const score = primary + secondary * 2.2;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }

    if (best) {
      this.setFocus(best);
    } else if (dir === 'down' || dir === 'right') {
      const idx = (list.indexOf(cur) + 1) % list.length;
      this.setFocus(list[idx]);
    } else {
      const idx = (list.indexOf(cur) - 1 + list.length) % list.length;
      this.setFocus(list[idx]);
    }
  }

  destroy() {
    window.removeEventListener('gamepadconnected', this.boundConnect);
    window.removeEventListener('gamepaddisconnected', this.boundDisconnect);
  }
}
