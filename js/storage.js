// Multi-slot localStorage persistence + JSON Export/Import
const STORAGE_KEY = 'core_delver_saves_v1';
const PREFS_KEY = 'core_delver_prefs_v1';
export const SLOT_COUNT = 3;

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { lastSlot: null, slots: Array(SLOT_COUNT).fill(null) };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.slots)) return { lastSlot: null, slots: Array(SLOT_COUNT).fill(null) };
    while (parsed.slots.length < SLOT_COUNT) parsed.slots.push(null);
    return parsed;
  } catch {
    return { lastSlot: null, slots: Array(SLOT_COUNT).fill(null) };
  }
}

function writeAll(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function getSaveStore() {
  return readAll();
}

export function getLatestSave() {
  const store = readAll();
  if (store.lastSlot !== null && store.slots[store.lastSlot]) {
    return { slot: store.lastSlot, data: store.slots[store.lastSlot] };
  }
  let best = null;
  for (let i = 0; i < store.slots.length; i++) {
    const s = store.slots[i];
    if (s && (!best || (s.updatedAt || 0) > (best.data.updatedAt || 0))) {
      best = { slot: i, data: s };
    }
  }
  return best;
}

export function saveToSlot(slotIdx, snapshot) {
  if (slotIdx < 0 || slotIdx >= SLOT_COUNT) return false;
  const store = readAll();
  store.slots[slotIdx] = {
    ...snapshot,
    version: 1,
    updatedAt: Date.now(),
  };
  store.lastSlot = slotIdx;
  return writeAll(store);
}

export function deleteSlot(slotIdx) {
  const store = readAll();
  store.slots[slotIdx] = null;
  if (store.lastSlot === slotIdx) {
    store.lastSlot = store.slots.findIndex(Boolean);
    if (store.lastSlot === -1) store.lastSlot = null;
  }
  return writeAll(store);
}

export function createEmptySave() {
  return {
    version: 1,
    updatedAt: Date.now(),
    checkpointId: 'surface_camp',
    checkpointX: 0,
    checkpointY: 0,
    hp: 100,
    maxHp: 100,
    energy: 100,
    maxEnergy: 100,
    gold: 0,
    gems: 0,
    bestDepth: 0,
    currentDepth: 0,
    biomeName: 'SURFACE CAMP',
    playTimeSec: 0,
    enemiesDefeated: 0,
    deaths: 0,
    bossDefeated: false,
    unlockedWeapons: ['pickaxe'],
    equippedWeapon: 'pickaxe',
    upgrades: { damage: 0, hp: 0, energy: 0, boots: 0, lamp: 0, armor: 0, magnet: 0, crit: 0 },
    relics: [],
    sigils: [],
    openedChests: [],
    activatedCheckpoints: ['surface_camp'],
    collectedItems: [],
    brokenTiles: [],
    // Core Delver 3.0 Abyssal Expedition progression
    xp: 0,
    level: 1,
    potions: 2,
    elixirs: 1,
    bombs: 3,
    torches: 5,
    completedQuests: [],
    achievements: [],
    loreFound: [],
    talkedNpcs: [],
    brokenCrates: [],
    blocksMined: 0,
    crits: 0,
    parries: 0,
    maxCombo: 0,
    potionsUsed: 0,
    elixirsUsed: 0,
    torchesPlaced: 0,
    bombsUsed: 0,
    visitedBiomes: ['surface'],
    tutorialDone: false,
    introSeen: false,
    placedTorches: [],
    coreCollected: false,
    hintedRelic: null,
    ascension: 0,
    // Core Delver 5.0 tracking
    discoveredEnemies: [],
    killsByKind: {},
    milestonesReached: [],
    maxStreak: 0,
    // Core Delver 6.0 World Expansion tracking
    secretsFound: [],
    openedDoors: [],
    portalsUsed: 0,
  };
}

export function exportSavesJSON() {
  const store = readAll();
  return JSON.stringify(store, null, 2);
}

export function importSavesJSON(text) {
  try {
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.slots)) return false;
    const clean = { lastSlot: parsed.lastSlot ?? null, slots: Array(SLOT_COUNT).fill(null) };
    for (let i = 0; i < SLOT_COUNT; i++) {
      if (parsed.slots[i] && typeof parsed.slots[i] === 'object') {
        clean.slots[i] = { ...createEmptySave(), ...parsed.slots[i] };
      }
    }
    return writeAll(clean);
  } catch {
    return false;
  }
}

export function loadPrefs() {
  const defaults = {
    muted: false,
    music: true,
    sfx: true,
    shake: true,
    difficulty: 'hard',
    peacefulMode: false,
    touchMode: null,
  };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

export function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
