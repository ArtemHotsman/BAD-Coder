// ==========================================
// 9. ADMIN-МЕНЮ (ТЕСТУВАННЯ ТА КЕРУВАННЯ ГРОЮ)
// ==========================================
const adminState = {
  open: false,
  godMode: false,
  freezeAI: false,
  hubDebugHitboxes: false,
  pausedGame: false,
  hubWasRunning: false,
  resetArmed: false,
  resetTimer: null
};

function isAdminMenuOpen() {
  return adminState.open;
}

function adminSetModalVisible(visible) {
  const modal = document.getElementById("admin-modal");
  if (modal) modal.classList.toggle("hidden", !visible);
}

function adminRefresh() {
  const setText = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  };
  if (!state.profile) return;

  const maxBombs = getMaxBombs(getEmpBombLevelFromProfile());
  setText("admin-stat-tokens", String(Number(state.tokens) || 0));
  setText("admin-stat-caffeine", `${Number(state.profile.caffeine) || 0}/10`);
  setText("admin-stat-levels", `${Math.max(1, Number(state.profile.unlockedLevel) || 1)}/12`);

  let bombText = `${Number(state.profile.bombs) || 0}/${maxBombs}`;
  let scoreText = "—";
  if (game.isRunning && game.modeType === "pvp" && game.pvp) {
    const left = game.pvp.left;
    const right = game.pvp.right;
    bombText = `P1 ${left.bombsLeft}/${left.bombsMax} · P2 ${right.bombsLeft}/${right.bombsMax}`;
    scoreText = `P1 ${left.score || 0} · P2 ${right.score || 0}`;
  } else if (game.isRunning && game.modeType === "waves") {
    bombText = `${Math.max(0, Number(game.bombsLeft) || 0)}/${maxBombs} (матч)`;
    scoreText = String(game.score || 0);
  } else if (game.isRunning) {
    bombText = `${Math.max(0, Number(game.bombsLeft ?? state.profile.bombs) || 0)}/${maxBombs}`;
    scoreText = String(game.score || 0);
  }
  setText("admin-stat-bombs", bombText);
  setText("admin-stat-score", scoreText);

  let skinsText = "—";
  if (typeof getCosmeticCatalog === "function") {
    const catalog = getCosmeticCatalog(state.profile);
    const allItems = [...catalog.firewall, ...catalog.hero];
    const unlockedCount = allItems.filter((item) => item.unlocked).length;
    skinsText = state.profile.unlockAllSkins === true
      ? `Усі ${allItems.length}/${allItems.length} (адмін)`
      : `${unlockedCount}/${allItems.length}`;
  }
  setText("admin-stat-skins", skinsText);
  const unlockSkinsBtn = document.getElementById("admin-unlock-skins");
  if (unlockSkinsBtn) {
    const unlockedAll = state.profile.unlockAllSkins === true;
    unlockSkinsBtn.disabled = unlockedAll;
    unlockSkinsBtn.textContent = unlockedAll ? "Усі скіни розблоковано" : "Розблокувати всі скіни";
  }

  const stackSelect = document.getElementById("admin-stack-select");
  if (stackSelect) {
    stackSelect.value = isHardcoreProfile() ? "Hardcore" : (["Frontend", "Backend", "Fullstack"].includes(state.profile.stack) ? state.profile.stack : "Frontend");
    stackSelect.disabled = false;
  }

  const godCheck = document.getElementById("admin-god-mode");
  if (godCheck) godCheck.checked = Boolean(adminState.godMode);
  const freezeCheck = document.getElementById("admin-freeze-ai");
  if (freezeCheck) freezeCheck.checked = Boolean(adminState.freezeAI);
  const hitboxCheck = document.getElementById("admin-hub-hitboxes");
  if (hitboxCheck) hitboxCheck.checked = Boolean(adminState.hubDebugHitboxes);

  const matchActive = Boolean(game.isRunning && !game.matchFinished);
  const status = document.getElementById("admin-combat-status");
  if (status) {
    const modeLabel = game.modeType === "pvp" ? "PVP" : game.modeType === "waves" ? "WAVES" : "CAMP";
    status.textContent = matchActive ? `АКТИВНО · ${modeLabel}` : "Матч неактивний";
    status.classList.toggle("active", matchActive);
  }

  const setDisabled = (id, disabled) => {
    const node = document.getElementById(id);
    if (node) node.disabled = Boolean(disabled);
  };
  setDisabled("admin-score-p1", !matchActive);
  setDisabled("admin-score-p2", !(matchActive && game.modeType === "pvp" && game.pvp));
  setDisabled("admin-restore-hp", !matchActive);
  setDisabled("admin-kill-enemies", !matchActive);
  const canSpawnTest = !matchActive || game.phase !== "COLLECT";
  setDisabled("admin-spawn-gpt", canSpawnTest);
  setDisabled("admin-spawn-copilot", canSpawnTest);
  setDisabled("admin-spawn-deepseek", canSpawnTest);
  setDisabled("admin-spawn-glitch", canSpawnTest);
  setDisabled("admin-spawn-scraper", canSpawnTest);
  setDisabled("admin-spawn-code-drop", canSpawnTest);
  setDisabled("admin-reset-q", !matchActive);
  setDisabled("admin-instant-win", !matchActive);
  setDisabled("admin-summon-boss", !(matchActive && game.modeType === "campaign" && game.phase === "COLLECT"));
  setDisabled("admin-jump-level", !state.profile);
  setDisabled("admin-jump-wave", !state.profile);

  setDisabled("admin-unlock-achievements", !state.profile);
  setDisabled("admin-reset-achievements", !state.profile);
  const achTotal = Array.isArray(ACHIEVEMENTS_CONFIG) ? ACHIEVEMENTS_CONFIG.length : 20;
  const achCount = Array.isArray(state.profile?.achievements)
    ? state.profile.achievements.filter((id) => ACHIEVEMENTS_CONFIG.some((a) => a.id === id)).length
    : 0;
  setText("admin-stat-achievements", `${achCount}/${achTotal}`);

  const resetAchBtn = document.getElementById("admin-reset-achievements");
  if (resetAchBtn) {
    resetAchBtn.textContent = adminState.resetAchArmed
      ? "⚠ НАТИСНІТЬ ЩЕ РАЗ (СКИНУТИ)"
      : "Скинути досягнення";
    resetAchBtn.classList.toggle("armed", Boolean(adminState.resetAchArmed));
  }

  const resetButton = document.getElementById("admin-reset-data");
  if (resetButton) {
    resetButton.textContent = adminState.resetArmed
      ? "⚠ НАТИСНІТЬ ЩЕ РАЗ ДЛЯ СКИДАННЯ"
      : "Скинути профіль / рекорди";
    resetButton.classList.toggle("armed", adminState.resetArmed);
  }
}

function openAdminMenu() {
  if (!state.profile) return;
  if (adminState.open) return;
  adminState.open = true;
  adminState.resetArmed = false;
  adminSetModalVisible(true);

  adminState.pausedGame = Boolean(game.isRunning && !game.isPaused);
  if (adminState.pausedGame) toggleGamePause();

  adminState.hubWasRunning = Boolean(hub.running);
  if (hub.running) stopHubLoop();

  adminRefresh();
  document.getElementById("btn-admin-close")?.focus();
}

function closeAdminMenu() {
  if (!adminState.open) return;
  adminState.open = false;
  adminSetModalVisible(false);
  if (adminState.resetTimer) {
    clearTimeout(adminState.resetTimer);
    adminState.resetTimer = null;
  }
  adminState.resetArmed = false;

  const shouldResumeGame = adminState.pausedGame;
  adminState.pausedGame = false;
  if (shouldResumeGame && game.isRunning && game.isPaused) {
    toggleGamePause();
  }

  const shouldResumeHub = adminState.hubWasRunning;
  adminState.hubWasRunning = false;
  if (shouldResumeHub && state.activeStep === "step-hub" && !hub.modalOpen && isHubActive()) {
    hub.lastTime = performance.now();
    startHubLoop();
  }
}

function toggleAdminMenu() {
  if (adminState.open) closeAdminMenu();
  else openAdminMenu();
}

function adminSaveProfileUI(extra) {
  if (!state.profile) return;
  if (typeof extra === "function") extra();
  syncProfileProgress();
  upsertSavedProfile(state.profile);
  saveAll();
  updateHUD();
  renderProfile();
  renderLoadout();
  if (typeof renderSkinsPanel === "function") renderSkinsPanel();
  adminRefresh();
  if (game.isRunning) drawGame();
  if (state.activeStep === "step-hub" && typeof drawHub === "function") drawHub();
}

function adminAdjustTokens(delta) {
  if (!state.profile) return;
  state.tokens = Math.max(0, Math.floor((Number(state.tokens) || 0) + delta));
  adminSaveProfileUI();
}

function adminSetTokensFromInput() {
  if (!state.profile) return;
  const input = document.getElementById("admin-tokens-input");
  const value = Math.floor(Number(input?.value));
  if (!Number.isFinite(value) || value < 0) return;
  state.tokens = value;
  adminSaveProfileUI();
}

function adminAddScore(side) {
  if (!state.profile || !game.isRunning || game.matchFinished) return;
  if (game.modeType === "pvp" && game.pvp) {
    const targetSide = side === "right" ? "right" : "left";
    const world = targetSide === "right" ? game.pvp.right : game.pvp.left;
    world.score = (Number(world.score) || 0) + 500;
  } else {
    addGameScore(500);
  }
  updateArenaHUD();
  updatePvpHUD();
  updateFullscreenHUD();
  adminRefresh();
  drawGame();
}

function adminSetCaffeine(value) {
  if (!state.profile) return;
  state.profile.caffeine = Math.max(1, Math.min(10, Number(value) || 1));
  adminSaveProfileUI();
}

function adminSetBombsMax() {
  if (!state.profile) return;
  const maxBombs = getMaxBombs(getEmpBombLevelFromProfile());
  if (game.isRunning && game.modeType === "pvp" && game.pvp) {
    [game.pvp.left, game.pvp.right].forEach((world) => {
      world.bombsMax = maxBombs;
      world.bombsLeft = maxBombs;
    });
  } else if (game.isRunning && game.modeType === "waves") {
    game.bombsLeft = maxBombs;
  } else {
    state.profile.bombs = maxBombs;
    if (game.isRunning && game.modeType === "campaign") game.bombsLeft = maxBombs;
  }
  adminSaveProfileUI();
  updateArenaHUD();
  updatePvpHUD();
  updateFullscreenHUD();
}

function adminAddBombs(amount = 5) {
  if (!state.profile) return;
  const maxBombs = getMaxBombs(getEmpBombLevelFromProfile());
  if (game.isRunning && game.modeType === "pvp" && game.pvp) {
    [game.pvp.left, game.pvp.right].forEach((world) => {
      world.bombsMax = Math.max(world.bombsMax, maxBombs);
      world.bombsLeft = Math.min(world.bombsMax, (Number(world.bombsLeft) || 0) + amount);
    });
  } else if (game.isRunning && game.modeType === "waves") {
    game.bombsLeft = Math.min(maxBombs, (Number(game.bombsLeft) || 0) + amount);
  } else {
    state.profile.bombs = Math.min(maxBombs, (Number(state.profile.bombs) || 0) + amount);
    if (game.isRunning && game.modeType === "campaign") game.bombsLeft = state.profile.bombs;
  }
  adminSaveProfileUI();
  updateArenaHUD();
  updatePvpHUD();
  updateFullscreenHUD();
}

function adminUpgradeAllTools() {
  if (!state.profile) return;
  state.tools = state.tools.map((tool) => ({ ...tool, level: tool.maxLevel || MAX_LEVEL }));
  const maxBombs = getMaxBombs(MAX_LEVEL);
  if (game.isRunning && game.modeType === "pvp" && game.pvp) {
    game.pvp.left.bombsMax = maxBombs;
    game.pvp.right.bombsMax = maxBombs;
  }
  adminSaveProfileUI();
  updateArenaHUD();
  updatePvpHUD();
  updateFullscreenHUD();
}

function adminUnlockAllLevels() {
  if (!state.profile) return;
  state.profile.unlockedLevel = 12;
  adminSaveProfileUI();
  renderFlow();
}

function adminUnlockAllSkins() {
  if (!state.profile) return;
  state.profile.unlockAllSkins = true;
  adminSaveProfileUI();
  if (typeof renderSkinsPanel === "function") renderSkinsPanel();
}

function adminUnlockAllAchievements() {
  if (!state.profile || !Array.isArray(ACHIEVEMENTS_CONFIG)) return;
  if (!Array.isArray(state.profile.achievements)) state.profile.achievements = [];
  if (!Array.isArray(state.profile.achievementRewardsClaimed)) state.profile.achievementRewardsClaimed = [];
  let added = 0;
  ACHIEVEMENTS_CONFIG.forEach((ach) => {
    if (!state.profile.achievements.includes(ach.id)) {
      state.profile.achievements.push(ach.id);
      added += 1;
    }
    if (!state.profile.achievementRewardsClaimed.includes(ach.id)) {
      state.profile.achievementRewardsClaimed.push(ach.id);
    }
  });
  adminSaveProfileUI();
  if (typeof renderAchievements === "function") renderAchievements();
  if (typeof renderSkinsPanel === "function") renderSkinsPanel();
  if (added > 0 && typeof showAchievementBanner === "function") {
    const pink = ACHIEVEMENTS_CONFIG.find((a) => a.id === "pink_screen_of_death");
    if (pink) showAchievementBanner(pink);
  }
}

function adminResetAchievements() {
  if (!state.profile) return;
  if (!adminState.resetAchArmed) {
    adminState.resetAchArmed = true;
    adminRefresh();
    return;
  }
  adminState.resetAchArmed = false;
  state.profile.achievements = [];
  state.profile.achievementRewardsClaimed = [];
  if (state.profile.equippedFirewallTheme === "pink_firewall" && !state.profile.unlockAllSkins) {
    state.profile.equippedFirewallTheme = "cyber_cyan";
  }
  adminSaveProfileUI();
  if (typeof renderAchievements === "function") renderAchievements();
  if (typeof renderSkinsPanel === "function") renderSkinsPanel();
  if (typeof drawGame === "function" && game.isRunning) drawGame();
}

function adminSwitchSpecialization(value) {
  if (!state.profile) return;
  const allowed = ["Frontend", "Backend", "Fullstack", "Hardcore"];
  if (!allowed.includes(value)) return;
  state.profile.stack = value;
  state.profile.hardcore = value === "Hardcore";
  if (game.isRunning && game.modeType !== "pvp") {
    const hardcore = isHardcoreProfile();
    game.maxHp = hardcore ? 1 : 5;
    game.hp = hardcore ? 1 : Math.min(game.maxHp, Math.max(game.hp, 3));
    updateArenaHP();
  }
  adminSaveProfileUI();
}

function adminRestoreHP() {
  if (!game.isRunning || game.matchFinished) return;
  if (game.modeType === "pvp" && game.pvp) {
    game.pvp.left.hp = game.pvp.left.maxHp;
    game.pvp.right.hp = game.pvp.right.maxHp;
    game.hp = game.pvp.left.hp;
    game.maxHp = game.pvp.left.maxHp;
    updatePvpHUD();
  } else {
    game.hp = game.maxHp;
    updateArenaHP();
  }
  updateArenaHUD();
  updateFullscreenHUD();
  adminRefresh();
  drawGame();
}

function adminKillAllEnemies() {
  if (!game.isRunning || game.matchFinished) return;
  if (game.modeType === "pvp" && game.pvp) {
    game.pvp.left.enemies.length = 0;
    game.pvp.right.enemies.length = 0;
    if (Array.isArray(game.enemies)) game.enemies.length = 0;
  } else {
    game.enemies = [];
    if (game.modeType === "waves" && game.waves?.active) {
      handleWaveCleared();
    }
  }
  updateArenaHUD();
  updatePvpHUD();
  updateFullscreenHUD();
  adminRefresh();
  drawGame();
}

function adminSummonBoss() {
  if (!game.isRunning || game.matchFinished) return;
  if (game.modeType !== "campaign" || game.phase !== "COLLECT") return;
  startBossPhase();
  updateArenaHUD();
  updateFullscreenHUD();
  adminRefresh();
  drawGame();
}

function adminFindSafeSpawnCell(world) {
  const rows = world.grid.length;
  const cols = world.grid[0]?.length || 0;
  const occupied = new Set([
    ...(world.players || []).filter((p) => !p.eliminated).map((p) => `${p.col},${p.row}`),
    ...(world.enemies || []).map((e) => `${e.col},${e.row}`),
    ...(world.tokensList || []).map((t) => `${t.col},${t.row}`),
    ...(world.bombs || []).map((b) => `${b.col},${b.row}`)
  ]);
  const players = (world.players || []).filter((p) => !p.eliminated);
  const gather = (minDist) => {
    const pool = [];
    for (let row = 1; row < rows - 1; row++) {
      for (let col = 1; col < cols - 1; col++) {
        if (world.grid[row][col] !== 0 || occupied.has(`${col},${row}`)) continue;
        const minDistance = players.length
          ? Math.min(...players.map((p) => Math.hypot(col - p.col, row - p.row)))
          : 99;
        if (minDistance >= minDist) pool.push({ col, row, minDistance });
      }
    }
    return pool;
  };
  let pool = gather(3);
  if (!pool.length) pool = gather(2);
  if (!pool.length) return null;
  pool.sort((a, b) => b.minDistance - a.minDistance);
  const topCount = Math.max(1, Math.ceil(pool.length * 0.6));
  return pool[Math.floor(Math.random() * topCount)];
}

function adminBuildEnemy(type, cell) {
  const enemyType = ["gpt", "copilot", "deepseek", "glitch", "scraper"].includes(type) ? type : "gpt";
  if (typeof buildEnemyObject === "function") return buildEnemyObject(enemyType, cell);
  const isDeepSeek = enemyType === "deepseek";
  const diffBase = state.settings.difficulty === "junior" ? 0.75 : state.settings.difficulty === "senior" ? 1.4 : 1;
  const speed = Math.min(170, 86 * diffBase * (isDeepSeek ? 0.82 : 1));
  const vx = Math.random() < 0.5 ? 1 : -1;
  return {
    col: cell.col,
    row: cell.row,
    x: (cell.col + 0.5) * TILE_SIZE,
    y: (cell.row + 0.5) * TILE_SIZE,
    targetCol: null,
    targetRow: null,
    speed,
    baseSpeed: speed,
    vx,
    vy: 0,
    dir: vx > 0 ? "right" : "left",
    name: enemyType === "deepseek" ? "DeepSeek Droid" : enemyType === "copilot" ? "Copilot" : "GPT",
    sprite: enemyType,
    ai: "chase",
    type: enemyType,
    canShoot: isDeepSeek,
    ...(isDeepSeek ? { shotCooldown: 1.8 + Math.random() * 0.8 } : {})
  };
}

function adminSpawnEnemy(type) {
  if (!game.isRunning || game.matchFinished || game.phase !== "COLLECT") return false;
  let spawned = 0;
  if (game.modeType === "pvp" && game.pvp) {
    [game.pvp.left, game.pvp.right].forEach((world) => {
      const cell = adminFindSafeSpawnCell(world);
      if (!cell) return;
      world.enemies.push(adminBuildEnemy(type, cell));
      spawned++;
    });
  } else {
    const cell = adminFindSafeSpawnCell(game);
    if (cell) {
      game.enemies.push(adminBuildEnemy(type, cell));
      spawned++;
    }
  }
  if (spawned) {
    updateArenaHUD();
    updatePvpHUD();
    updateFullscreenHUD();
    adminRefresh();
    drawGame();
  }
  return spawned > 0;
}

function adminSpawnCodeDrop() {
  if (!game.isRunning || game.matchFinished || game.phase !== "COLLECT") return false;
  const worlds = game.modeType === "pvp" && game.pvp ? [game.pvp.left, game.pvp.right] : [game];
  let spawned = 0;
  worlds.forEach((world) => {
    if (world && typeof spawnCodeDrop === "function" && spawnCodeDrop(world, null, { ignoreCap: true })) spawned++;
  });
  if (spawned) {
    updateArenaHUD();
    updatePvpHUD();
    updateFullscreenHUD();
    adminRefresh();
    drawGame();
  }
  return spawned > 0;
}

function adminResetAbilityCooldown() {
  if (!game.isRunning || game.matchFinished) return false;
  const worlds = game.modeType === "pvp" && game.pvp ? [game.pvp.left, game.pvp.right] : [game];
  let touched = 0;
  worlds.forEach((world) => {
    if (!world) return;
    const spec = typeof getAbilitySpec === "function" ? getAbilitySpec() : null;
    (world.players || []).forEach((player) => {
      if (!player) return;
      player.abilityCooldown = 0;
      player.abilityReadyPulse = 0;
      if (spec?.hardcore) {
        player.abilityMaxCharges = Math.max(1, Number(player.abilityMaxCharges) || 1);
        player.abilityCharges = player.abilityMaxCharges;
      }
      touched++;
    });
  });
  if (touched) {
    updateArenaHUD();
    updatePvpHUD();
    updateFullscreenHUD();
    adminRefresh();
    drawGame();
  }
  return touched > 0;
}

function adminInstantWinOrSkip() {
  if (!game.isRunning || game.matchFinished) return;
  if (game.modeType === "waves") {
    game.enemies = [];
    handleWaveCleared();
    updateArenaHUD();
    updateFullscreenHUD();
    adminRefresh();
    drawGame();
    return;
  }
  if (game.modeType === "pvp" && game.pvp) {
    finishPvp("left", "tokens");
  } else {
    finishMatch(true);
  }
  adminState.pausedGame = false;
  adminState.hubWasRunning = false;
  closeAdminMenu();
}

function adminPrepareJump() {
  adminState.pausedGame = false;
  adminState.hubWasRunning = false;
  closeAdminMenu();
  stopGame();
  if (!["solo", "duo"].includes(state.selectedMode)) {
    state.selectedMode = "solo";
  }
}

function adminJumpToLevel(level) {
  if (!state.profile) return;
  const target = Math.max(1, Math.min(12, Math.floor(Number(level) || 1)));
  adminPrepareJump();
  state.selectedLevel = target;
  state.profile.unlockedLevel = Math.max(Number(state.profile.unlockedLevel) || 1, target);
  syncProfileProgress();
  saveAll();
  goToStep("step-arena");
  startGame("campaign");
  updateHUD();
}

function adminJumpToWave(waveNumber) {
  if (!state.profile) return;
  const target = Math.max(1, Math.floor(Number(waveNumber) || 1));
  adminPrepareJump();
  goToStep("step-arena");
  startGame("waves");
  if (!game.isRunning) return;
  game.waves.wave = target;
  game.waves.active = true;
  game.waves.intermission = 0;
  game.waves.waveBreakTimer = 0;
  game.waves.clearText = "";
  game.waves.banner = `ХВИЛЯ ${target} // СТАРТ`;
  game.waves.bannerTime = 1.8;
  game.enemies = [];
  game.projectiles = [];
  game.particles = [];
  game.bombs = [];
  game.explosions = [];
  game.elapsedTime = 0;
  game.waves.elapsedSeconds = 0;
  if (typeof checkWaveAchievements === "function") checkWaveAchievements(target);
  spawnWaveEnemies(target);
  game.lastTime = performance.now();
  updateArenaHUD();
  updateFullscreenHUD();
  updateHUD();
  drawGame();
}

function adminToggleHubHitboxes(checked) {
  adminState.hubDebugHitboxes = Boolean(checked);
  if (state.activeStep === "step-hub" && hub.grid.length) {
    drawHub(performance.now());
  }
}

function adminRespawnHubPlayer() {
  if (!state.profile) return;
  if (!hub.grid.length) initHubMap();
  resetHubPlayerSpawn();
  if (hub.grid.length) drawHub(performance.now());
  adminRefresh();
}

function adminResetProfileData() {
  const button = document.getElementById("admin-reset-data");
  if (!adminState.resetArmed) {
    adminState.resetArmed = true;
    adminRefresh();
    if (adminState.resetTimer) clearTimeout(adminState.resetTimer);
    adminState.resetTimer = window.setTimeout(() => {
      adminState.resetArmed = false;
      adminState.resetTimer = null;
      adminRefresh();
    }, 4000);
    return;
  }
  if (adminState.resetTimer) {
    clearTimeout(adminState.resetTimer);
    adminState.resetTimer = null;
  }
  adminState.resetArmed = false;
  adminState.open = false;
  adminState.pausedGame = false;
  adminState.hubWasRunning = false;
  adminSetModalVisible(false);
  stopGame();
  if (typeof resetHubInteractionState === "function") resetHubInteractionState();
  if (typeof clearWaveLeaderboard === "function") clearWaveLeaderboard();
  clearProjectStorage();
  if (typeof renderLeaderboard === "function") renderLeaderboard();
  window.location.reload();
}

function adminHandleHotkey(e) {
  if (e.repeat) return;
  const isF8 = e.code === "F8";
  const isTilde = e.code === "Backquote";
  if (!isF8 && !isTilde) return;
  const target = e.target;
  if (isTilde && target && (target.matches?.("input, textarea, select") || target.isContentEditable)) return;
  e.preventDefault();
  toggleAdminMenu();
}

function initAdminMenu() {
  document.addEventListener("keydown", adminHandleHotkey);
  document.getElementById("btn-open-admin")?.addEventListener("click", openAdminMenu);
  document.getElementById("btn-fs-admin")?.addEventListener("click", openAdminMenu);
  document.getElementById("btn-admin-close")?.addEventListener("click", closeAdminMenu);

  document.getElementById("admin-tokens-100")?.addEventListener("click", () => adminAdjustTokens(100));
  document.getElementById("admin-tokens-1000")?.addEventListener("click", () => adminAdjustTokens(1000));
  document.getElementById("admin-tokens-set")?.addEventListener("click", adminSetTokensFromInput);
  document.getElementById("admin-tokens-input")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      adminSetTokensFromInput();
    }
  });
  document.getElementById("admin-score-p1")?.addEventListener("click", () => adminAddScore("left"));
  document.getElementById("admin-score-p2")?.addEventListener("click", () => adminAddScore("right"));
  document.getElementById("admin-caffeine-max")?.addEventListener("click", () => adminSetCaffeine(10));
  document.getElementById("admin-caffeine-min")?.addEventListener("click", () => adminSetCaffeine(1));
  document.getElementById("admin-bombs-max")?.addEventListener("click", adminSetBombsMax);
  document.getElementById("admin-bombs-add")?.addEventListener("click", () => adminAddBombs(5));
  document.getElementById("admin-upgrade-tools")?.addEventListener("click", adminUpgradeAllTools);
  document.getElementById("admin-unlock-levels")?.addEventListener("click", adminUnlockAllLevels);
  document.getElementById("admin-unlock-skins")?.addEventListener("click", adminUnlockAllSkins);
  document.getElementById("admin-unlock-achievements")?.addEventListener("click", adminUnlockAllAchievements);
  document.getElementById("admin-reset-achievements")?.addEventListener("click", adminResetAchievements);
  document.getElementById("admin-stack-select")?.addEventListener("change", (e) => adminSwitchSpecialization(e.target.value));

  document.getElementById("admin-god-mode")?.addEventListener("change", (e) => {
    adminState.godMode = Boolean(e.target.checked);
    adminRefresh();
  });
  document.getElementById("admin-freeze-ai")?.addEventListener("change", (e) => {
    adminState.freezeAI = Boolean(e.target.checked);
    adminRefresh();
  });
  document.getElementById("admin-restore-hp")?.addEventListener("click", adminRestoreHP);
  document.getElementById("admin-kill-enemies")?.addEventListener("click", adminKillAllEnemies);
  document.getElementById("admin-summon-boss")?.addEventListener("click", adminSummonBoss);
  document.getElementById("admin-instant-win")?.addEventListener("click", adminInstantWinOrSkip);
  document.getElementById("admin-spawn-gpt")?.addEventListener("click", () => adminSpawnEnemy("gpt"));
  document.getElementById("admin-spawn-copilot")?.addEventListener("click", () => adminSpawnEnemy("copilot"));
  document.getElementById("admin-spawn-deepseek")?.addEventListener("click", () => adminSpawnEnemy("deepseek"));
  document.getElementById("admin-spawn-glitch")?.addEventListener("click", () => adminSpawnEnemy("glitch"));
  document.getElementById("admin-spawn-scraper")?.addEventListener("click", () => adminSpawnEnemy("scraper"));
  document.getElementById("admin-spawn-code-drop")?.addEventListener("click", adminSpawnCodeDrop);
  document.getElementById("admin-reset-q")?.addEventListener("click", adminResetAbilityCooldown);
  document.getElementById("admin-jump-level")?.addEventListener("click", () => {
    const select = document.getElementById("admin-level-select");
    adminJumpToLevel(select?.value);
  });
  document.getElementById("admin-jump-wave")?.addEventListener("click", () => {
    const select = document.getElementById("admin-wave-select");
    adminJumpToWave(select?.value);
  });

  document.getElementById("admin-hub-hitboxes")?.addEventListener("change", (e) => adminToggleHubHitboxes(e.target.checked));
  document.getElementById("admin-hub-respawn")?.addEventListener("click", adminRespawnHubPlayer);
  document.getElementById("admin-reset-data")?.addEventListener("click", adminResetProfileData);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAdminMenu);
} else {
  initAdminMenu();
}
