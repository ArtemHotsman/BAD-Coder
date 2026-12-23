// Prefixed localStorage adapter for BAD-Coder.
const PREFIX = "badCoder_";
const VALID_SPECIALIZATIONS = ["Frontend", "Backend", "Fullstack", "Hardcore"];
const DEFAULT_FIREWALL_THEME = "cyber_cyan";
const DEFAULT_HERO_SKIN_P1 = "p1";
const DEFAULT_HERO_SKIN_P2 = "p2";
const VALID_HERO_SKINS = ["p1", "p2", "p3", "p4"];

function normalizeProfileCosmetics(profile) {
  if (!profile || typeof profile !== "object") return profile;
  if (typeof profile.equippedFirewallTheme !== "string" || !profile.equippedFirewallTheme) {
    profile.equippedFirewallTheme = DEFAULT_FIREWALL_THEME;
  }
  if (!VALID_HERO_SKINS.includes(profile.equippedHeroSkinP1)) {
    profile.equippedHeroSkinP1 = DEFAULT_HERO_SKIN_P1;
  }
  if (!VALID_HERO_SKINS.includes(profile.equippedHeroSkinP2)) {
    profile.equippedHeroSkinP2 = DEFAULT_HERO_SKIN_P2;
  }
  if ("equippedHeroTint" in profile) {
    delete profile.equippedHeroTint;
  }
  profile.heroSkinsInitialized = Boolean(profile.heroSkinsInitialized);
  profile.hardcoreWins = Math.max(0, Math.floor(Number(profile.hardcoreWins) || 0));
  profile.unlockAllSkins = Boolean(profile.unlockAllSkins);
  const rawAch = Array.isArray(profile.achievements) ? profile.achievements : [];
  profile.achievements = [...new Set(rawAch.filter((id) => typeof id === "string" && id.trim()))];
  const rawClaimed = Array.isArray(profile.achievementRewardsClaimed)
    ? profile.achievementRewardsClaimed
    : profile.achievements;
  profile.achievementRewardsClaimed = [...new Set(rawClaimed.filter((id) => typeof id === "string" && id.trim()))];
  return profile;
}

function normalizeProfileSpecialization(profile) {
  if (!profile || typeof profile !== "object") return profile;
  const explicitStack = VALID_SPECIALIZATIONS.includes(profile.stack) ? profile.stack : null;
  const stack = explicitStack || (profile.hardcore === true ? "Hardcore" : "Frontend");
  profile.stack = stack;
  profile.hardcore = stack === "Hardcore";
  normalizeProfileCosmetics(profile);
  return profile;
}

/**
 * Stores a JSON-serializable value under the project prefix.
 */
function saveData(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (err) {
    console.error("Помилка запису в localStorage:", err);
  }
}

/**
 * Loads a JSON value, falling back when the key is missing or invalid.
 */
function loadData(key, defaultValue) {
  const text = localStorage.getItem(PREFIX + key);
  if (text === null) return defaultValue;
  try {
    return JSON.parse(text);
  } catch (err) {
    console.warn(`Пошкоджений JSON у ключі ${PREFIX + key}, повернуто значення за замовчуванням.`);
    return defaultValue;
  }
}

const WAVE_LEADERBOARD_LIMIT = 10;

function isBetterWaveRecord(candidate, existing) {
  if (!existing) return true;
  if (candidate.bestWave !== existing.bestWave) return candidate.bestWave > existing.bestWave;
  if (candidate.bestScore !== existing.bestScore) return candidate.bestScore > existing.bestScore;
  return candidate.bestTime > existing.bestTime;
}

function normalizeWaveLeaderboard(entries) {
  const unique = new Map();
  (Array.isArray(entries) ? entries : []).forEach((entry) => {
    const record = {
      nickname: String(entry?.nickname || "").trim(),
      bestWave: Math.max(0, Math.floor(Number(entry?.bestWave ?? entry?.wave) || 0)),
      bestScore: Math.max(0, Math.floor(Number(entry?.bestScore ?? entry?.score) || 0)),
      bestTime: Math.max(0, Math.floor(Number(entry?.bestTime ?? entry?.time) || 0)),
      spec: String(entry?.spec || entry?.stack || "Frontend")
    };
    if (!record.nickname) return;
    const key = record.nickname.toLocaleLowerCase();
    const old = unique.get(key);
    if (!old || isBetterWaveRecord(record, old)) unique.set(key, record);
  });
  return [...unique.values()]
    .sort((a, b) => b.bestWave - a.bestWave || b.bestScore - a.bestScore || b.bestTime - a.bestTime)
    .slice(0, WAVE_LEADERBOARD_LIMIT);
}

function loadWaveLeaderboard() {
  return normalizeWaveLeaderboard(loadData("waveLeaderboard", []));
}

function saveWaveRecord(entry) {
  const nickname = String(entry?.nickname || "").trim();
  const current = loadWaveLeaderboard();
  if (!nickname) return current;

  const candidate = {
    nickname,
    bestWave: Math.max(0, Math.floor(Number(entry?.bestWave ?? entry?.wave) || 0)),
    bestScore: Math.max(0, Math.floor(Number(entry?.bestScore ?? entry?.score) || 0)),
    bestTime: Math.max(0, Math.floor(Number(entry?.bestTime ?? entry?.time) || 0)),
    spec: String(entry?.spec || entry?.stack || "Frontend")
  };
  const key = nickname.toLocaleLowerCase();
  const existing = current.find((row) => row.nickname.toLocaleLowerCase() === key);
  const next = isBetterWaveRecord(candidate, existing)
    ? current.filter((row) => row.nickname.toLocaleLowerCase() !== key).concat(candidate)
    : current;
  const sorted = normalizeWaveLeaderboard(next);
  saveData("waveLeaderboard", sorted);
  return sorted;
}

function clearWaveLeaderboard() {
  saveData("waveLeaderboard", []);
  return [];
}

/**
 * Removes only keys owned by this project.
 */
function clearProjectStorage() {
  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const fullKey = localStorage.key(i);
    if (fullKey && fullKey.startsWith(PREFIX)) {
      keysToRemove.push(fullKey);
    }
  }
  keysToRemove.forEach((fullKey) => localStorage.removeItem(fullKey));
}
