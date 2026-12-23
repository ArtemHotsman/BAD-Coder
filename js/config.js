// ==========================================
// 1. КОНФІГУРАЦІЯ, СТАН ГРИ ТА ПРОФІЛІ
// ==========================================
const MAX_LEVEL = 5;
const EMP_BOMB_ID = 106;
const BOMB_SCORE_COST = 150;
const WAVE_PICKUP_MIN_INTERVAL = 3.5;
const WAVE_PICKUP_MAX_INTERVAL = 7.5;
const WAVE_PICKUP_MAX_COUNT = 6;
const WAVE_PICKUP_MIN_LIFE = 12;
const WAVE_PICKUP_MAX_LIFE = 16;
const WAVE_PICKUP_BLINK_TIME = 3;
const WAVE_PICKUP_RARE_CHANCE = 0.2;
const EMP_BOMB_LEVELS = {
  1: { maxBombs: 3, radius: 1, fuse: 2.0, cooldown: 1.2, breakFirewall: false, bonusScore: false, clearProjectiles: false, mega: false },
  2: { maxBombs: 4, radius: 2, fuse: 1.8, cooldown: 1.0, breakFirewall: false, bonusScore: false, clearProjectiles: false, mega: false },
  3: { maxBombs: 5, radius: 2, fuse: 1.6, cooldown: 1.0, breakFirewall: true, bonusScore: true, clearProjectiles: false, mega: false },
  4: { maxBombs: 6, radius: 3, fuse: 1.4, cooldown: 0.85, breakFirewall: true, bonusScore: true, clearProjectiles: false, mega: false },
  5: { maxBombs: 8, radius: 3, fuse: 1.2, cooldown: 0.7, breakFirewall: true, bonusScore: true, clearProjectiles: true, mega: true }
};
const DEFAULT_TOOLS = [
  { id: 101, name: "Щит від галюцинацій", level: 1, maxLevel: MAX_LEVEL },
  { id: 102, name: "Подвійний еспресо", level: 1, maxLevel: MAX_LEVEL },
  { id: 103, name: "Git Revert", level: 1, maxLevel: MAX_LEVEL },
  { id: 104, name: "Механічна клавіатура", level: 1, maxLevel: MAX_LEVEL },
  { id: 105, name: "Дебагер-сканер", level: 1, maxLevel: MAX_LEVEL },
  { id: EMP_BOMB_ID, key: "emp_bomb", name: "EMP-Бомба", level: 1, maxLevel: MAX_LEVEL, icon: "assets/bomb.png" }
];

function getEmpBombConfig(level = 1) {
  const safeLevel = Math.min(MAX_LEVEL, Math.max(1, Number(level) || 1));
  return EMP_BOMB_LEVELS[safeLevel];
}

function getEmpBombLevelFromProfile(profile = state.profile) {
  const utilities = Array.isArray(profile?.utilities) ? profile.utilities : state.tools;
  const stored = (utilities || []).find((tool) => tool.id === EMP_BOMB_ID);
  return Math.min(MAX_LEVEL, Math.max(1, Number(stored?.level) || 1));
}

function getMaxBombs(level = getEmpBombLevelFromProfile()) {
  return getEmpBombConfig(level).maxBombs;
}

const STACK_CAFFEINE = { Frontend: 5, Backend: 7, Fullstack: 9, Hardcore: 5 };

function isHardcoreProfile(profile = state.profile) {
  if (!profile) return false;
  if (VALID_SPECIALIZATIONS.includes(profile.stack)) return profile.stack === "Hardcore";
  return profile.hardcore === true;
}

// Косметичні скіни: каталог, стилі та умови розблокування за реальним прогресом профілю.
const FIREWALL_SKIN_STYLES = {
  cyber_cyan: { id: "cyber_cyan", name: "Cyber Cyan", sprite: "firewall_1", spritePath: "assets/firewall_1.png", color: "#38bdf8", accent: "#7dd3fc", spark: "#38bdf8", fill: "rgba(56,189,248,0.16)", ring: "56,189,248" },
  matrix_green: { id: "matrix_green", name: "Matrix Green", sprite: "firewall_green", spritePath: "assets/firewall_green.png", color: "#22c55e", accent: "#86efac", spark: "#4ade80", fill: "rgba(34,197,94,0.16)", ring: "34,197,94" },
  kernel_red: { id: "kernel_red", name: "Kernel Red", sprite: "firewall_red", spritePath: "assets/firewall_red.png", color: "#ef4444", accent: "#fca5a5", spark: "#f87171", fill: "rgba(239,68,68,0.17)", ring: "239,68,68" },
  pink_firewall: { id: "pink_firewall", name: "Pink Firewall", sprite: "pink_firewall", spritePath: "assets/pink_firewall.png", color: "#ff2bd6", accent: "#f472b6", spark: "#ff2bd6", fill: "rgba(255,43,214,0.18)", ring: "255,43,214" }
};
const HERO_SKIN_STYLES = {
  p1: { id: "p1", name: "Cyan Dev", sprite: "p1", previewPath: "assets/p1_down.png", color: "#38bdf8", accent: "#bae6fd" },
  p2: { id: "p2", name: "Crimson Dev", sprite: "p2", previewPath: "assets/p2_down.png", color: "#ef4444", accent: "#fca5a5" },
  p3: { id: "p3", name: "Green Dev", sprite: "p3", previewPath: "assets/p3_down.png", color: "#22c55e", accent: "#86efac" },
  p4: { id: "p4", name: "White Dev", sprite: "p4", previewPath: "assets/p4_down.png", color: "#e2e8f0", accent: "#ffffff" }
};
function getCosmeticProgress(profile = state.profile) {
  const unlockedLevel = Math.max(1, Number(profile?.unlockedLevel) || 1);
  const nickname = String(profile?.nickname || "").trim().toLocaleLowerCase();
  const campaignRow = nickname
    ? (Array.isArray(state.leaderboard) ? state.leaderboard : [])
      .find((row) => String(row.nickname || "").trim().toLocaleLowerCase() === nickname)
    : null;
  const levelsCompleted = Math.max(unlockedLevel - 1, Number(campaignRow?.levelsCompleted) || 0);
  const level12Cleared = Number(campaignRow?.levelsCompleted) >= 12;
  let waveBoardBest = 0;
  if (nickname && typeof loadWaveLeaderboard === "function") {
    const waveRow = loadWaveLeaderboard().find((row) => String(row.nickname || "").trim().toLocaleLowerCase() === nickname);
    waveBoardBest = Number(waveRow?.bestWave) || 0;
  }
  const bestWave = Math.max(0, Math.floor(Math.max(Number(profile?.bestWave) || 0, waveBoardBest)));
  const hardcoreWins = Math.max(0, Math.floor(Number(profile?.hardcoreWins) || 0));
  const hasPinkScreen = Array.isArray(profile?.achievements) && profile.achievements.includes("pink_screen_of_death");
  return { levelsCompleted, level12Cleared, bestWave, hardcoreWins, hasPinkScreen };
}
const FIREWALL_SKINS = [
  {
    id: "cyber_cyan",
    name: "Cyber Cyan",
    description: "Класичний неоново-блакитний контур і блакитні іскри firewall_1.",
    condition: "Доступно за замовчуванням",
    unlocked: () => true
  },
  {
    id: "matrix_green",
    name: "Matrix Green",
    description: "Смарагдовий неон і зелені іскри для блоків firewall_1.",
    condition: "Потрібно: пройти 3 рівні кампанії",
    unlocked: (progress) => progress.levelsCompleted >= 3
  },
  {
    id: "kernel_red",
    name: "Kernel Red",
    description: "Червоний аварійний контур фаєрволу та іскри ядра.",
    condition: "Потрібно: перемога в Hardcore або пройдений 12-й рівень",
    unlocked: (progress) => progress.hardcoreWins >= 1 || progress.level12Cleared
  },
  {
    id: "pink_firewall",
    name: "Pink Firewall",
    lockedName: "???",
    description: "Неоново-рожевий секретний фаєрвол із рожевими іскрами (#ff2bd6).",
    condition: "Секретне досягнення",
    secret: true,
    unlocked: (progress) => progress.hasPinkScreen
  }
];
const HERO_SKINS = [
  {
    id: "p1",
    name: "Cyan Dev",
    description: "Блакитне худі розробника. Стартовий скін для P1 / Solo.",
    condition: "Доступно одразу",
    unlocked: () => true
  },
  {
    id: "p2",
    name: "Crimson Dev",
    description: "Червоне худі розробника. Стартовий скін для P2 у Duo.",
    condition: "Доступно одразу",
    unlocked: () => true
  },
  {
    id: "p3",
    name: "Green Dev",
    description: "Зелене худі розробника для ветеранів «Хвиль».",
    condition: "Потрібно: Хвиля 5+",
    unlocked: (progress) => progress.bestWave >= 5
  },
  {
    id: "p4",
    name: "White Dev",
    description: "Біле худі розробника для тих, хто пережив Хвилю 10 або Hardcore.",
    condition: "Потрібно: Хвиля 10+ або перемога в Hardcore",
    unlocked: (progress) => progress.bestWave >= 10 || progress.hardcoreWins >= 1
  }
];
function normalizeProfileCosmeticSelection(profile) {
  if (!profile || typeof profile !== "object") return profile;
  if (typeof normalizeProfileCosmetics === "function") normalizeProfileCosmetics(profile);
  if (!FIREWALL_SKIN_STYLES[profile.equippedFirewallTheme]) profile.equippedFirewallTheme = "cyber_cyan";
  if (!HERO_SKIN_STYLES[profile.equippedHeroSkinP1]) profile.equippedHeroSkinP1 = "p1";
  if (!HERO_SKIN_STYLES[profile.equippedHeroSkinP2]) profile.equippedHeroSkinP2 = "p2";
  if ("equippedHeroTint" in profile) delete profile.equippedHeroTint;
  return profile;
}
function getFirewallSkinById(id) {
  return FIREWALL_SKINS.find((item) => item.id === id) || FIREWALL_SKINS[0];
}
function getHeroSkinById(id) {
  return HERO_SKINS.find((item) => item.id === id) || HERO_SKINS[0];
}
function getEquippedFirewallTheme(profile = state.profile) {
  const id = profile?.equippedFirewallTheme;
  return FIREWALL_SKIN_STYLES[id] || FIREWALL_SKIN_STYLES.cyber_cyan;
}
function getEquippedHeroSkin(playerSlot = 1, profile = state.profile) {
  const raw = playerSlot === 2 ? profile?.equippedHeroSkinP2 : profile?.equippedHeroSkinP1;
  if (HERO_SKIN_STYLES[raw]) return raw;
  return playerSlot === 2 ? "p2" : "p1";
}
function isSkinUnlocked(kind, id, profile = state.profile) {
  if (!profile) return false;
  const list = kind === "firewall" ? FIREWALL_SKINS : (kind === "hero" || kind === "hero_p1" || kind === "hero_p2") ? HERO_SKINS : [];
  const item = list.find((entry) => entry.id === id);
  if (!item) return false;
  if (profile.unlockAllSkins === true) return true;
  return Boolean(item.unlocked(getCosmeticProgress(profile)));
}
function getCosmeticCatalog(profile = state.profile) {
  const progress = getCosmeticProgress(profile);
  const unlockAll = profile?.unlockAllSkins === true;
  const equippedP1 = getEquippedHeroSkin(1, profile);
  const equippedP2 = getEquippedHeroSkin(2, profile);
  const build = (list, styles, equippedId, kind) => list.map((item) => ({
    kind,
    id: item.id,
    name: item.name,
    lockedName: item.lockedName || "",
    secret: Boolean(item.secret),
    description: item.description,
    condition: item.condition,
    style: styles[item.id],
    unlocked: unlockAll || Boolean(item.unlocked(progress)),
    equipped: equippedId === item.id,
    ...(kind === "hero" ? { equippedP1: equippedP1 === item.id, equippedP2: equippedP2 === item.id } : {})
  }));
  return {
    progress,
    firewall: build(FIREWALL_SKINS, FIREWALL_SKIN_STYLES, profile?.equippedFirewallTheme || "cyber_cyan", "firewall"),
    hero: build(HERO_SKINS, HERO_SKIN_STYLES, equippedP1, "hero")
  };
}

const CODE_DROP_MIN_INTERVAL = 14;
const CODE_DROP_MAX_INTERVAL = 22;
const CODE_DROP_MAX_ACTIVE = 2;
const CODE_DROP_LIFE = 12;
const CODE_DROP_BLINK_TIME = 3;
const CODE_DROP_DEFS = {
  breakpoint: { id: "breakpoint", name: "Breakpoint", symbol: "||", color: "#38bdf8", accent: "#7dd3fc", duration: 4.0 },
  duck: { id: "duck", name: "Rubber Duck", symbol: "🦆", color: "#facc15", accent: "#fde68a", duration: 6.0 },
  ratelimit: { id: "ratelimit", name: "Rate Limit 429", symbol: "429", color: "#a855f7", accent: "#fb923c", duration: 6.0 }
};
const CODE_DROP_IDS = ["breakpoint", "duck", "ratelimit"];

const SABOTAGE_COOLDOWN = 4.0;
const SABOTAGE_TOKEN_STREAK = 3;
const SABOTAGE_POOL = ["spawn_gpt", "kernel_panic", "firewall_trap"];
const SABOTAGE_DEFS = {
  spawn_gpt: { name: "Зайвий GPT-бот", notice: "Зайвий GPT-бот!" },
  kernel_panic: { name: "KERNEL PANIC", notice: "KERNEL PANIC!" },
  firewall_trap: { name: "Пастка фаєрволу", notice: "Пастка фаєрволу!" }
};
const KERNEL_PANIC_DURATION = 2.5;
const SABOTAGE_FIREWALL_TRAPS = 2;
const SABOTAGE_GPT_MIN_DISTANCE = 3;

const COMBO_TIMER = 3.5;
const COMBO_MULTIKILL_BONUS = 2;

const VOLTAGE_PERIOD = 4.0;
const VOLTAGE_WARNING_START = 2.2;
const VOLTAGE_ACTIVE_START = 3.2;
const VOLTAGE_MIN_TILES = 3;
const VOLTAGE_MAX_TILES = 6;

const CORRUPTED_TILE_LIFE = 7.0;
const CORRUPTED_TILE_SLOW = 0.7;
const GLITCH_LEAVE_INTERVAL = 5.0;
const GLITCH_TELEPORT_MIN = 6.0;
const GLITCH_TELEPORT_MAX = 8.0;
const GLITCH_SPEED_MULT = 1.2;

const SCRAPER_SPEED_MULT = 1.05;
const SCRAPER_FREE_BOMB_CHANCE = 0.5;
const SCRAPER_LOOT_VALUES = [150, 200];
const SCRAPER_LOOT_LIFE = 12;

const TELEPORT_PLAYER_COOLDOWN = 0.45;
const TELEPORT_PROJECTILE_COOLDOWN = 0.25;

const ABILITY_DEFS = {
  Frontend: { id: "Frontend", name: "CSS Dash", cooldown: 15, hardcore: false },
  Backend: { id: "Backend", name: "SQL Rollback", cooldown: 16, hardcore: false },
  Fullstack: { id: "Fullstack", name: "CI/CD Pulse", cooldown: 18, hardcore: false },
  Hardcore: { id: "Hardcore", name: "sudo kill -9", cooldown: 0, hardcore: true }
};

function getAbilitySpec(profile = state.profile) {
  if (isHardcoreProfile(profile)) return ABILITY_DEFS.Hardcore;
  const stack = profile?.stack;
  if (stack && ABILITY_DEFS[stack] && !ABILITY_DEFS[stack].hardcore) return ABILITY_DEFS[stack];
  return ABILITY_DEFS.Frontend;
}

function getComboMultiplier(comboCount) {
  const count = Math.max(0, Math.floor(Number(comboCount) || 0));
  if (count >= 6) return 4;
  if (count >= 4) return 3;
  if (count >= 2) return 2;
  return 1;
}

function randomCodeDropInterval() {
  return CODE_DROP_MIN_INTERVAL + Math.random() * (CODE_DROP_MAX_INTERVAL - CODE_DROP_MIN_INTERVAL);
}

function randomGlitchTeleportInterval() {
  return GLITCH_TELEPORT_MIN + Math.random() * (GLITCH_TELEPORT_MAX - GLITCH_TELEPORT_MIN);
}

const ACHIEVEMENTS_CONFIG = [
  { id: "first_profile", title: "Junior на старті", desc: "Створити профіль розробника", reward: 0 },
  { id: "first_win", title: "Перший коміт у прод", desc: "Перемогти нейромережу на Арені", reward: 0 },
  { id: "claude_slayer", title: "Вбивця Claude", desc: "Перемогти Claude 3.5 Sonnet", reward: 0 },
  { id: "duo_team", title: "Парне програмування", desc: "Перемогти у режимі Дуо", reward: 0 },
  { id: "rich_dev", title: "Токен-магнат", desc: "Накопичити 500+ токенів", reward: 0 },
  { id: "caffeine_max", title: "Кофеїновий овердрайв", desc: "Досягти максимального рівня кофеїну 10/10", reward: 0 },
  { id: "first_bomb_kill", title: "Сапер на проді", desc: "Підірвати першого ворога за допомогою EMP-бомби", reward: 50 },
  { id: "double_bomb_kill", title: "Drop Database", desc: "Знищити 2+ ворогів однією EMP-бомбою (MULTI-KILL)", reward: 100 },
  { id: "combo_x4", title: "Оверклок ×4", desc: "Розігнати комбо-множник до ×4", reward: 100 },
  { id: "voltage_kill", title: "Багфікс під напругою", desc: "Знищити ворога, заманивши його на плитку перенапруги", reward: 75 },
  { id: "wave_5", title: "Нічний хотфікс", desc: "Дійти до 5-ї хвилі в режимі «Хвилі»", reward: 100 },
  { id: "wave_10", title: "Senior-виживальник", desc: "Дійти до 10-ї хвилі в режимі «Хвилі»", reward: 200 },
  { id: "scraper_hunter", title: "Антискрейпер", desc: "Підірвати Scraper (або стерти через sudo kill -9) і вибити подвійний лут", reward: 75 },
  { id: "pvp_win", title: "Холівар виграно", desc: "Здобути першу перемогу в PvP-дуелі (Duo)", reward: 100 },
  { id: "pvp_ddos", title: "DDoS-атака", desc: "Відправити супернику 3 саботажі за одну PvP-дуель", reward: 100 },
  { id: "duck_decoy", title: "Кря-дебаггінг", desc: "Поставити Rubber Duck і відволікти нею бота (Copilot / DeepSeek)", reward: 50 },
  { id: "vpn_runner", title: "Через VPN", desc: "Скористатися VPN-тунелем 5 разів за один матч", reward: 50 },
  { id: "hardcore_clear", title: "sudo kill -9", desc: "Пройти будь-який рівень кампанії у спеціалізації Hardcore (1 HP)", reward: 150 },
  {
    id: "friday_deploy",
    title: "Деплой у п'ятницю",
    desc: "Отримати шкоду від власної EMP-бомби",
    reward: 50,
    secret: true,
    secretHint: "Не стій там, де щойно закомітив вибухівку..."
  },
  {
    id: "pink_screen_of_death",
    title: "Pink Screen of Death",
    desc: "Одним вибухом EMP-бомби одночасно зачепити ворога, блок firewall_1 і самого себе",
    reward: 150,
    secret: true,
    secretHint: "Коли один коміт ламає ворогів, захист і тебе — система фарбується в рожевий...",
    skinReward: "pink_firewall",
    skinRewardName: "Pink Firewall",
    skinRewardIcon: "assets/pink_firewall.png"
  }
];

const ENEMY_GUIDE_DATA = [
  {
    name: "GPT-Bot",
    sprite: "assets/gpt_down.png",
    spriteAlt: "Спрайт GPT-Bot",
    speed: "Середня",
    description: "Хаотично патрулює сервери та змінює напрямок на перехрестях (рівні 1, 3–12)."
  },
  {
    name: "Copilot-Tracker",
    sprite: "assets/copilot_down.png",
    spriteAlt: "Спрайт Copilot-Tracker",
    speed: "Висока",
    description: "Переслідує гравця найкоротшим шляхом (BFS); якщо шлях перекрито фаєрволом — переходить у випадковий патруль. Не стріляє та не ламає фаєрволи."
  },
  {
    name: "DeepSeek-Droid",
    sprite: "assets/deepseek_down.png",
    spriteAlt: "Спрайт DeepSeek-Droid",
    speed: "Середня",
    description: "Переслідує гравця по сітці (BFS), повертається у бік руху та періодично випускає плазмові заряди ортогонально у 4 випадкові боки: вгору, вниз, вліво або вправо.",
    projectileSprite: "assets/deepseek_projectile.png",
    projectileAlt: "Фіолетовий плазмовий снаряд"
  },
  {
    name: "Glitch / Bug",
    sprite: "assets/glitch_down.png",
    spriteAlt: "Спрайт Glitch / Bug",
    speed: "Висока",
    description: "Переслідує гравця по сітці (BFS), залишає глітч-калюжі, що сповільнюють рух на 30% (7 с), і періодично телепортується на 2 клітинки (раз на 6–8 с), тримаючись щонайменше 1.5 клітинки від гравця."
  },
  {
    name: "Scraper / Token-Stealer",
    sprite: "assets/scraper_down.png",
    spriteAlt: "Спрайт Scraper / Token-Stealer",
    speed: "Висока",
    description: "У «Хвилях» полює за бонусними пачками очок і краде їх, не завдаючи шкоди гравцю напряму. Знищений вибухом бомби чи ульти, залишає подвійну здобич: бонусні очки (+150 або +200) та 50% шанс на безкоштовну EMP-бомбу."
  },
  {
    name: "Claude Boss",
    sprite: "assets/boss_claude.png",
    spriteAlt: "Спрайт боса Claude",
    speed: "Фінальний бос",
    description: "З'являється після збору токенів; атакує скіл-чеком (<kbd>Space</kbd>) та захопленням контексту (<kbd>A</kbd>/<kbd>D</kbd>)."
  }
];

let state = {
  profile: loadData("profile", null),
  savedProfiles: loadData("savedProfiles", []),
  activeStep: loadData("activeStep", "step-mode"),
  selectedMode: loadData("selectedMode", null),
  selectedLevel: loadData("selectedLevel", null),
  tools: loadData("tools", structuredClone(DEFAULT_TOOLS)),
  activeSlots: loadData("activeSlots", []),
  selectedForUpgrade: [],
  tokens: loadData("tokens", 150),
  wins: loadData("wins", 0),
  leaderboard: loadData("leaderboard", []),
  settings: loadData("settings", { theme: "dark", difficulty: "middle" })
};

if (state.profile && typeof state.profile === "object") {
  normalizeProfileSpecialization(state.profile);
  normalizeProfileCosmeticSelection(state.profile);
  saveData("profile", state.profile);
}
if (!Array.isArray(state.savedProfiles)) state.savedProfiles = [];
state.savedProfiles = state.savedProfiles.map((profile) => {
  if (!profile || typeof profile !== "object") return profile;
  normalizeProfileSpecialization(profile);
  normalizeProfileCosmeticSelection(profile);
  const normalizedBombs = Number.isFinite(Number(profile.bombs)) ? Math.max(0, Math.floor(Number(profile.bombs))) : 3;
  const normalizedBestWave = Math.max(0, Math.floor(Number(profile.bestWave) || 0));
  return {
    ...profile,
    bombs: normalizedBombs,
    bestWave: normalizedBestWave
  };
});
function normalizeUtilities(utilities) {
  const saved = Array.isArray(utilities) ? utilities : [];
  const defaults = DEFAULT_TOOLS.map((base) => {
    const stored = saved.find((tool) => tool.id === base.id);
    return {
      ...base,
      ...(stored || {}),
      level: Math.min(MAX_LEVEL, Math.max(1, Number(stored?.level) || 1)),
      maxLevel: MAX_LEVEL
    };
  });
  return defaults.concat(saved.filter((tool) => !DEFAULT_TOOLS.some((base) => base.id === tool.id)));
}

function normalizeLeaderboard(entries) {
  const unique = new Map();
  // Нормалізуємо нікнейм і зводимо дублікати до найкращого результату.
  (Array.isArray(entries) ? entries : []).forEach((entry) => {
    const nickname = String(entry.nickname || entry.name || "").trim();
    if (!nickname) return;
    const key = nickname.toLocaleLowerCase();
    const old = unique.get(key);
    const record = {
      nickname,
      levelsCompleted: Math.max(0, Number(entry.levelsCompleted) || (entry.mode ? 1 : 0)),
      score: Math.max(0, Number(entry.score) || 0),
      date: entry.date || "",
      spec: VALID_SPECIALIZATIONS.includes(entry.spec)
        ? entry.spec
        : (VALID_SPECIALIZATIONS.includes(entry.stack) ? entry.stack : "Frontend")
    };
    unique.set(key, old ? {
      nickname: record.nickname,
      levelsCompleted: Math.max(old.levelsCompleted, record.levelsCompleted),
      score: Math.max(old.score, record.score),
      date: record.date || old.date,
      spec: record.spec || old.spec
    } : record);
  });
  return [...unique.values()];
}
state.leaderboard = normalizeLeaderboard(state.leaderboard);
saveData("leaderboard", state.leaderboard);
state.tools = normalizeUtilities(state.tools);

function upsertSavedProfile(profile) {
  if (!profile.id) profile.id = `profile_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  normalizeProfileSpecialization(profile);
  normalizeProfileCosmeticSelection(profile);
  const index = state.savedProfiles.findIndex((saved) => saved.id === profile.id);
  const copy = JSON.parse(JSON.stringify(profile));
  if (index === -1) state.savedProfiles.push(copy);
  else state.savedProfiles[index] = copy;
  saveData("savedProfiles", state.savedProfiles);
}

function syncProfileProgress() {
  if (!state.profile) return;
  normalizeProfileSpecialization(state.profile);
  normalizeProfileCosmeticSelection(state.profile);
  state.profile.utilities = normalizeUtilities(state.tools);
  state.profile.activeSlots = [...state.activeSlots];
  state.profile.tokens = Number(state.tokens) || 0;
  state.profile.selectedLevel = Number(state.selectedLevel) || 1;
  const maxBombs = getMaxBombs(getEmpBombLevelFromProfile(state.profile));
  const rawBombs = Number(state.profile.bombs);
  state.profile.bombs = Number.isFinite(rawBombs) ? Math.max(0, Math.min(maxBombs, Math.floor(rawBombs))) : 3;
  state.profile.bestWave = Math.max(0, Math.floor(Number(state.profile.bestWave) || 0));
  upsertSavedProfile(state.profile);
  saveData("profile", state.profile);
}

function clearActiveLoadout() {
  state.activeSlots = [];
  state.selectedForUpgrade = [];
  if (state.profile) syncProfileProgress();
  renderLoadout();
}

function activateProfile(profile) {
  state.profile = JSON.parse(JSON.stringify(profile));
  normalizeProfileSpecialization(state.profile);
  normalizeProfileCosmeticSelection(state.profile);
  state.profile.utilities = normalizeUtilities(state.profile.utilities || DEFAULT_TOOLS);
  const validUtilityIds = new Set(state.profile.utilities.map((tool) => tool.id));
  state.profile.activeSlots = Array.isArray(state.profile.activeSlots)
    ? state.profile.activeSlots.filter((id) => validUtilityIds.has(id)).slice(0, 3)
    : [];
  state.profile.tokens = Number.isFinite(Number(state.profile.tokens)) ? Number(state.profile.tokens) : 150;
  state.profile.achievements = Array.isArray(state.profile.achievements) ? state.profile.achievements : [];
  state.profile.unlockedLevel = Math.max(1, Number(state.profile.unlockedLevel) || 1);
  const rawBombs = state.profile.bombs;
  state.profile.bombs = Number.isFinite(Number(rawBombs)) ? Math.max(0, Math.floor(Number(rawBombs))) : 3;
  const bombMax = getMaxBombs(getEmpBombLevelFromProfile(state.profile));
  state.profile.bombs = Math.min(bombMax, state.profile.bombs);
  state.profile.bestWave = Math.max(0, Math.floor(Number(state.profile.bestWave) || 0));
  state.selectedLevel = Math.min(Number(state.profile.selectedLevel) || 1, state.profile.unlockedLevel);
  state.tools = normalizeUtilities(state.profile.utilities);
    state.activeSlots = [];
  state.profile.activeSlots = [];
  state.selectedForUpgrade = [];
  state.tokens = state.profile.tokens;
  if (!state.selectedLevel || Number(state.selectedLevel) > state.profile.unlockedLevel) state.selectedLevel = 1;
  syncProfileProgress();
}

function saveAll() {
  if (state.profile) syncProfileProgress();
  saveData("profile", state.profile);
  saveData("savedProfiles", state.savedProfiles);
  saveData("activeStep", state.activeStep);
  saveData("selectedMode", state.selectedMode);
  saveData("selectedLevel", state.selectedLevel);
  saveData("wins", state.wins);
  saveData("leaderboard", state.leaderboard);
  saveData("settings", state.settings);
}

// Розміри арени та баланс
let GRID_COLS = 13;
let GRID_ROWS = 9;
const TILE_SIZE = 70;

// Словник спрайтів
const SPRITE_FILES = ["p1_down", "p1_up", "p1_left", "p1_right", "p2_down", "p2_up", "p2_left", "p2_right", "p3_down", "p3_up", "p3_left", "p3_right", "p4_down", "p4_up", "p4_left", "p4_right", "gpt_down", "gpt_up", "gpt_left", "gpt_right", "copilot_down", "copilot_up", "copilot_left", "copilot_right", "deepseek_down", "deepseek_up", "deepseek_left", "deepseek_right", "deepseek_projectile", "glitch_down", "glitch_up", "glitch_left", "glitch_right", "scraper_down", "scraper_up", "scraper_left", "scraper_right", "boss_claude", "enemy_copilot", "firewall_1", "firewall_green", "firewall_red", "pink_firewall", "wall_server_1", "wall_server_2", "wall_server_3", "wall_server_4", "token_green", "token_blue", "token_orange", "bomb", "SysAdmin", "hub_map", "archive_terminal", "drop_breakpoint", "drop_rubber_duck", "drop_rate_limit", "vpn_portal_a", "vpn_portal_b"];
const SPRITES = Object.create(null);

// Хаб: статичні координати та динамічний стан кімнати
const HUB_COLS = 26;
const HUB_ROWS = 26;
const HUB_TILE = 30;
const HUB_SPAWN = { col: 13, row: 14, dir: "up", facingDir: "up" };
const HUB_NPC = { id: "sysadmin", name: "SysAdmin", col: 8, row: 21, sprite: "SysAdmin" };
const HUB_PORTALS = [
  { id: "levels", title: "РІВНІ", col: 7, row: 2, color: "#00ff9d", requiresDuo: false },
  { id: "waves", title: "ХВИЛІ", col: 13, row: 2, color: "#38bdf8", requiresDuo: false },
  { id: "pvp", title: "PVP (ДУЕЛЬ)", col: 18, row: 2, color: "#f97316", requiresDuo: true }
];
// Відносні координати (0..1) спільних рамок порталів відносно розмірів hub_map.
const HUB_PORTAL_FRAMES = {
  levels: { x: 0.24, y: 0.05, w: 0.10, h: 0.175 },
  waves: { x: 0.45, y: 0.05, w: 0.10, h: 0.175 },
  pvp: { x: 0.66, y: 0.05, w: 0.10, h: 0.175 }
};
// Термінал «АРХІВ» у нижній правій кімнаті (навпроти столу SysAdmin).
const HUB_ARCHIVE = {
  id: "archive",
  name: "АРХІВ",
  col: 20,
  row: 21,
  relX: (20 + 0.5) / HUB_COLS,
  relY: (21 + 0.5) / HUB_ROWS,
  triggerRadius: 2.0
};
// Кавомат «КАВА» та неоновий стенд «ТОП-10» на симетричних чистих плитках нижньої кімнати.
const HUB_COFFEE = {
  id: "coffee",
  name: "КАВА",
  col: 3,
  row: 14,
  relX: (3 + 0.5) / HUB_COLS,
  relY: (14 + 0.5) / HUB_ROWS,
  hitbox: { x: 0.106615, y: 0.526692, w: 0.056, h: 0.062 },
  triggerRadius: 1.85,
  color: "#fbbf24"
};
const HUB_LEADERBOARD_STAND = {
  id: "leaderboard",
  name: "ТОП-10",
  col: 22,
  row: 14,
  relX: (22 + 0.5) / HUB_COLS,
  relY: (14 + 0.5) / HUB_ROWS,
  hitbox: { x: 0.837385, y: 0.526692, w: 0.056, h: 0.062 },
  triggerRadius: 1.85,
  color: "#67e8f9"
};
const hub = {
  running: false,
  rafId: null,
  lastTime: 0,
  keys: new Set(),
  grid: [],
  player: null,
  nearNpc: false,
  nearPortalId: null,
  nearArchive: false,
  nearCoffee: false,
  nearLeaderboard: false,
  coffeeFx: { timer: 0, duration: 1.5 },
  dialogueHidden: false,
  dialogue: { index: -1, lineKey: "", fullText: "", visibleText: "", revealTimer: 0 },
  npcZonePulse: 0,
  promptTarget: null,
  modalOpen: false
};

const game = {
  isRunning: false,
  isPaused: false,
  matchFinished: false,
  phase: "IDLE", // IDLE | COLLECT | BOSS
  modeType: "campaign", // campaign | waves | pvp
  mode: "solo",
  level: 1,
  rafId: null,
  lastTime: 0,
  timeLeft: 90,
  initialTime: 90,
  elapsedTime: 0,
  score: 0,
  levelScore: 0,
  hp: 3,
  maxHp: 5,
  invulnTimer: 0,
  result: null,
  resultSummary: null,
  shakeTime: 0,
  grid: [], // 0 - пусто, 1 - стіна, 2 - блок фаєрволу (можна ставити/ламати)
  wallVariants: [],
  tokensList: [],
  enemies: [],
  projectiles: [],
  particles: [],
  players: [],
  bombs: [],
  explosions: [],
  bombsLeft: 3,
  wavePickups: [],
  wavePickupPopups: [],
  wavePickupTimer: 0,
  wavePickupCap: WAVE_PICKUP_MAX_COUNT,
  waveRunRecorded: false,
  codeDrops: [],
  codeDropTimer: 0,
  breakpointTimer: 0,
  rateLimitTimer: 0,
  decoy: null,
  corruptedTiles: [],
  voltageTiles: [],
  voltageClock: 0,
  teleports: [],
  sabotageCooldown: 0,
  kernelPanicTimer: 0,
  notices: [],
  abilityRings: [],
  abilityBeams: [],
  bonusLoot: [],
  keys: new Set(),
  waves: { wave: 0, active: false, intermission: 0, waveBreakTimer: 0, elapsedSeconds: 0, banner: "", bannerTime: 0, clearText: "", nextWaveDelay: 0 },
  pvp: null,
  boss: {
    name: "Claude",
    hp: 100,
    maxHp: 100,
    needleAngle: 0,
    targetStart: 0.5,
    targetSize: 0.7,
    struggleActive: false,
    struggleValue: 50,
    lastStruggleKey: "",
    struggleCooldown: 6
  }
};
