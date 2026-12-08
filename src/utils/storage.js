const STORAGE_KEYS = {
  SOLVED: 'underpants_solved_puzzles_v1',
  STATS: 'underpants_stats_v1',
  SETTINGS: 'underpants_settings_v1',
  ACTIVE: 'underpants_active_session_v1',
  CUSTOM_PACKS: 'underpants_custom_packs_v1',
  CUSTOM_HIGHLIGHT_RULES: 'underpants_custom_highlight_rules_v1',
};

const DEFAULT_SETTINGS = {
  cipherMode: 'classic',
  caesarKeyword: 'UNDERPANTS',
  caesarShift: 0,
  showAuthorClue: true,
  showFrequencyHelper: true,
  selectedPackId: 'wit-one-liners',
};

const DEFAULT_STATS = {
  totalSolved: 0,
  currentStreak: 0,
  bestStreak: 0,
  totalHintsUsed: 0,
  fastestSeconds: null,
};

function safeRead(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota / private mode errors gracefully
  }
}

export function loadSolvedPuzzles() {
  return safeRead(STORAGE_KEYS.SOLVED, {});
}

export function saveSolvedPuzzles(solvedMap) {
  safeWrite(STORAGE_KEYS.SOLVED, solvedMap);
}

export function loadStats() {
  return { ...DEFAULT_STATS, ...safeRead(STORAGE_KEYS.STATS, {}) };
}

export function saveStats(stats) {
  safeWrite(STORAGE_KEYS.STATS, stats);
}

export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...safeRead(STORAGE_KEYS.SETTINGS, {}) };
}

export function saveSettings(settings) {
  safeWrite(STORAGE_KEYS.SETTINGS, settings);
}

export function loadActiveSession() {
  return safeRead(STORAGE_KEYS.ACTIVE, null);
}

export function saveActiveSession(session) {
  if (!session) {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.ACTIVE);
    } catch {
      // ignore
    }
    return;
  }
  safeWrite(STORAGE_KEYS.ACTIVE, session);
}

export function loadCustomPacks() {
  const packs = safeRead(STORAGE_KEYS.CUSTOM_PACKS, []);
  return Array.isArray(packs) ? packs : [];
}

export function saveCustomPacks(packs) {
  safeWrite(STORAGE_KEYS.CUSTOM_PACKS, packs);
}

export function loadCustomHighlightRules() {
  const rules = safeRead(STORAGE_KEYS.CUSTOM_HIGHLIGHT_RULES, []);
  return Array.isArray(rules) ? rules : [];
}

export function saveCustomHighlightRules(rules) {
  safeWrite(STORAGE_KEYS.CUSTOM_HIGHLIGHT_RULES, rules);
}

export function getLocalUserDataSnapshot() {
  return {
    solvedPuzzles: loadSolvedPuzzles(),
    stats: loadStats(),
    settings: loadSettings(),
    activeSession: loadActiveSession(),
    customPacks: loadCustomPacks(),
    customHighlightRules: loadCustomHighlightRules(),
  };
}

/**
 * Merges browser localStorage data with disk-backed user-data.json so no solved
 * history, custom highlight rules, or custom packs are ever lost across ports/restarts.
 */
export function mergeUserData(localData, diskData) {
  const disk = diskData && typeof diskData === 'object' ? diskData : {};
  const hasDiskData = Object.keys(disk).length > 0;

  const solvedPuzzles = {
    ...(disk.solvedPuzzles && typeof disk.solvedPuzzles === 'object' ? disk.solvedPuzzles : {}),
    ...(localData.solvedPuzzles || {}),
  };

  // Merge custom highlight rules by id (and dedupe identical name+pattern)
  const ruleMap = new Map();
  const seenRuleSig = new Set();
  for (const list of [disk.customHighlightRules, localData.customHighlightRules]) {
    if (!Array.isArray(list)) continue;
    for (const rule of list) {
      if (!rule || !rule.id || !rule.pattern) continue;
      const sig = `${rule.name}::${rule.pattern}`;
      if (ruleMap.has(rule.id) || seenRuleSig.has(sig)) continue;
      ruleMap.set(rule.id, rule);
      seenRuleSig.add(sig);
    }
  }
  const customHighlightRules = Array.from(ruleMap.values());

  // Merge custom packs by id
  const packMap = new Map();
  for (const list of [disk.customPacks, localData.customPacks]) {
    if (!Array.isArray(list)) continue;
    for (const pack of list) {
      if (!pack || !pack.id) continue;
      packMap.set(pack.id, pack);
    }
  }
  const customPacks = Array.from(packMap.values());

  const dStats = { ...DEFAULT_STATS, ...(disk.stats || {}) };
  const lStats = { ...DEFAULT_STATS, ...(localData.stats || {}) };
  const mergedFastest =
    dStats.fastestSeconds !== null && lStats.fastestSeconds !== null
      ? Math.min(dStats.fastestSeconds, lStats.fastestSeconds)
      : dStats.fastestSeconds ?? lStats.fastestSeconds;

  const stats = {
    totalSolved: Math.max(
      dStats.totalSolved || 0,
      lStats.totalSolved || 0,
      Object.keys(solvedPuzzles).length
    ),
    currentStreak: Math.max(dStats.currentStreak || 0, lStats.currentStreak || 0),
    bestStreak: Math.max(dStats.bestStreak || 0, lStats.bestStreak || 0),
    totalHintsUsed: Math.max(dStats.totalHintsUsed || 0, lStats.totalHintsUsed || 0),
    fastestSeconds: mergedFastest,
  };

  const settings = hasDiskData && disk.settings
    ? { ...DEFAULT_SETTINGS, ...localData.settings, ...disk.settings }
    : { ...DEFAULT_SETTINGS, ...(localData.settings || {}) };

  const activeSession =
    (hasDiskData && disk.activeSession) || localData.activeSession || null;

  return {
    solvedPuzzles,
    stats,
    settings,
    activeSession,
    customPacks,
    customHighlightRules,
  };
}

export async function fetchDiskUserData() {
  try {
    const res = await fetch('/api/user-data', { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function saveDiskUserData(payload) {
  try {
    await fetch('/api/user-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch {
    // Ignore when running without dev/preview server middleware
  }
}

export function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds || 0));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
