// ==========================================
// 2. НАВІГАЦІЯ ПО КРОКАХ ТА АВТОРИЗАЦІЯ
// ==========================================
// Переносимо прогрес старого активного профілю до списку облікових записів перед показом входу.
if (state.profile) {
  if (!Array.isArray(state.profile.achievements)) state.profile.achievements = loadData("achievements", []);
  if (!state.profile.id) state.profile.id = `profile_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  if (!Number.isInteger(state.profile.unlockedLevel)) state.profile.unlockedLevel = 1;
  if (!Array.isArray(state.profile.utilities)) state.profile.utilities = normalizeUtilities(state.tools);
  if (!Array.isArray(state.profile.activeSlots)) state.profile.activeSlots = [...state.activeSlots];
  if (!Number.isFinite(Number(state.profile.tokens))) state.profile.tokens = Number(state.tokens) || 150;
  if (!Number.isFinite(Number(state.profile.bombs))) state.profile.bombs = 3;
  if (!Number.isFinite(Number(state.profile.bestWave))) state.profile.bestWave = 0;
  if (typeof normalizeProfileCosmeticSelection === "function") normalizeProfileCosmeticSelection(state.profile);
  upsertSavedProfile(state.profile);
}
state.profile = null;
saveData("profile", null);

const toastQueue = [];
let isToastShowing = false;
let hubTypingInterval = null;

const SPEC_BONUS_INFO = {
  Frontend: "[FRONTEND] +3 до сили кліку A/D у захопленні контексту. Ульта CSS Dash на [Q] (15 с): ривок на 2 клітинки з короткою невразливістю. Можна змінити в профілі.",
  Backend: "[BACKEND] +15 с до таймера кампанії на кожному рівні. Ульта SQL Rollback на [Q] (16 с): відкидає ворога та ламає блок firewall_1 перед собою. Можна змінити в профілі.",
  Fullstack: "[FULLSTACK] Старт 9/10 кофеїну, +1 до сили кліку A/D та +7 с часу. Ульта CI/CD Pulse на [Q] (18 с): хвиля радіусом 2 клітинки, що спалює снаряди DeepSeek. Можна змінити в профілі.",
  Hardcore: "[РЕЖИМ ПІДВИЩЕНОЇ СКЛАДНОСТІ] 1 HP на весь рівень, купівля екстра-життя заблокована, але +50% очок та ульта sudo kill -9 на [Q]. Можна змінити в профілі."
};

const SPEC_CARD_BONUS = {
  Frontend: "Бонус: +3 до кліку A/D · ульта CSS Dash [Q]",
  Backend: "Бонус: +15 с таймера · ульта SQL Rollback [Q]",
  Fullstack: "Бонус: 9/10 кофеїну, +1 клік, +7 с · ульта CI/CD Pulse [Q]",
  Hardcore: "Бонус: 1 HP, без лікування, +50% очок · ульта sudo kill -9 [Q]"
};

function updateSpecBonusInfo() {
  const select = document.getElementById("prof-spec");
  const info = document.getElementById("spec-bonus-info");
  if (!select || !info) return;
  const stack = VALID_SPECIALIZATIONS.includes(select.value) ? select.value : "Frontend";
  info.textContent = SPEC_BONUS_INFO[stack];
  info.dataset.spec = stack;
  info.classList.toggle("is-hardcore", stack === "Hardcore");
}

function clearToasts() {
  toastQueue.length = 0;
  document.getElementById("toast-container")?.replaceChildren();
  isToastShowing = false;
}

function showToast(message) {
  const arena = document.getElementById("step-arena");
  const arenaIsOpen = state.activeStep === "step-arena" || Boolean(arena && !arena.classList.contains("hidden"));
  if (arenaIsOpen && game.isRunning) {
    clearToasts();
    return;
  }
  toastQueue.push(message);
  processToastQueue();
}

function processToastQueue() {
  if (isToastShowing || toastQueue.length === 0) return;
  isToastShowing = true;

  const container = document.getElementById("toast-container");
  const msg = toastQueue.shift();
  const toastEl = document.createElement("div");
  toastEl.className = "toast";
  toastEl.textContent = msg;
  container.append(toastEl);

  requestAnimationFrame(() => toastEl.classList.add("show"));

  setTimeout(() => {
    toastEl.classList.remove("show");
    toastEl.addEventListener("transitionend", () => {
      toastEl.remove();
      isToastShowing = false;
      processToastQueue();
    }, { once: true });
  }, 2600);
}

const achBannerQueue = [];
let isAchBannerShowing = false;
let achBannerTimer = null;

function processAchBannerQueue() {
  if (isAchBannerShowing || achBannerQueue.length === 0) return;
  const banner = document.getElementById("ach-banner");
  if (!banner) return;
  isAchBannerShowing = true;
  const ach = achBannerQueue.shift();
  const isPink = ach.id === "pink_screen_of_death";
  const isSecret = Boolean(ach.secret);

  banner.className = "ach-banner";
  if (isPink) banner.classList.add("is-pink");
  else if (isSecret) banner.classList.add("is-secret");

  const rewardText = Number(ach.reward) > 0 ? `<span class="ach-banner-reward">+${ach.reward} токенів</span>` : "";
  const bodyHtml = isPink
    ? `<div class="ach-banner-row">
         <img class="ach-banner-icon" src="assets/pink_firewall.png" alt="Pink Firewall" />
         <div class="ach-banner-text">
           <strong>СЕКРЕТНЕ ДОСЯГНЕННЯ: ${escapeLeaderboardHtml(ach.title)}!</strong>
           <span>Відкрито скін Pink Firewall ${rewardText}</span>
         </div>
       </div>`
    : `<div class="ach-banner-row">
         <span class="ach-banner-star">${isSecret ? "✦" : "★"}</span>
         <div class="ach-banner-text">
           <strong>${isSecret ? "СЕКРЕТНЕ ДОСЯГНЕННЯ" : "ДОСЯГНЕННЯ ВІДКРИТО"}: ${escapeLeaderboardHtml(ach.title)}</strong>
           <span>${escapeLeaderboardHtml(ach.desc)} ${rewardText}</span>
         </div>
       </div>`;

  banner.innerHTML = bodyHtml;
  banner.classList.remove("hidden");
  requestAnimationFrame(() => banner.classList.add("show"));

  clearTimeout(achBannerTimer);
  achBannerTimer = setTimeout(() => {
    banner.classList.remove("show");
    setTimeout(() => {
      banner.classList.add("hidden");
      isAchBannerShowing = false;
      processAchBannerQueue();
    }, 280);
  }, 3500);
}

function showAchievementBanner(ach) {
  if (!ach) return;
  achBannerQueue.push(ach);
  processAchBannerQueue();
}

function checkWaveAchievements(waveNumber) {
  const wave = Math.max(0, Math.floor(Number(waveNumber) || 0));
  if (wave >= 5) unlockAchievement("wave_5");
  if (wave >= 10) unlockAchievement("wave_10");
}

function unlockAchievement(id, options = {}) {
  if (!state.profile) return false;
  if (!Array.isArray(state.profile.achievements)) state.profile.achievements = [];
  if (!Array.isArray(state.profile.achievementRewardsClaimed)) {
    state.profile.achievementRewardsClaimed = [...state.profile.achievements];
  }
  if (state.profile.achievements.includes(id)) return false;
  const ach = ACHIEVEMENTS_CONFIG.find((a) => a.id === id);
  if (!ach) return false;

  state.profile.achievements.push(id);
  const reward = Math.max(0, Math.floor(Number(ach.reward) || 0));
  if (reward > 0 && !options.noReward && !state.profile.achievementRewardsClaimed.includes(id)) {
    state.profile.achievementRewardsClaimed.push(id);
    state.tokens = (Number(state.tokens) || 0) + reward;
    state.profile.tokens = state.tokens;
  }

  if (!options.skipSave) {
    syncProfileProgress();
    saveData("profile", state.profile);
    upsertSavedProfile(state.profile);
    updateHUD();
  }
  if (!options.silent) {
    showAchievementBanner(ach);
    if (typeof playAchievementSound === "function") playAchievementSound(Boolean(ach.secret));
  }
  renderAchievements();
  if (ach.skinReward && typeof renderSkinsPanel === "function") renderSkinsPanel();
  if (reward > 0 && !options.noReward && state.tokens >= 500 && id !== "rich_dev") {
    unlockAchievement("rich_dev", options);
  }
  return true;
}

function checkAutoAchievements() {
  if (state.profile) unlockAchievement("first_profile");
  if (state.wins >= 1) unlockAchievement("first_win");
  if (state.tokens >= 500) unlockAchievement("rich_dev");
  if (state.profile?.caffeine >= 10) unlockAchievement("caffeine_max");
  if (state.profile?.bestWave >= 5) unlockAchievement("wave_5");
  if (state.profile?.bestWave >= 10) unlockAchievement("wave_10");
}

function renderAchievements() {
  const grid = document.getElementById("achievements-grid");
  if (!grid) return;
  grid.innerHTML = "";
  const unlockedList = Array.isArray(state.profile?.achievements) ? state.profile.achievements : [];
  ACHIEVEMENTS_CONFIG.forEach((ach) => {
    const unlocked = unlockedList.includes(ach.id);
    const isSecret = Boolean(ach.secret);
    const isPink = ach.id === "pink_screen_of_death";
    const div = document.createElement("div");
    div.className = "ach-badge";
    if (unlocked) div.classList.add("unlocked");
    if (isSecret && !unlocked) div.classList.add("is-secret-locked");
    if (isPink && unlocked) div.classList.add("is-pink-unlocked");

    const reward = Number(ach.reward) || 0;
    const rewardHtml = reward > 0 ? `<span class="ach-reward-pill">+${reward} токенів</span>` : "";

    if (!unlocked && isSecret) {
      div.innerHTML = `
        <div class="ach-head">
          <strong>🔒 ???</strong>
          <span class="ach-tag ach-tag-secret">СЕКРЕТНЕ</span>
        </div>
        <p class="hint ach-secret-hint">${escapeLeaderboardHtml(ach.secretHint || "Секретна умова...")}</p>
        ${rewardHtml ? `<div class="ach-meta">${rewardHtml}</div>` : ""}
      `;
    } else if (unlocked && isPink) {
      div.innerHTML = `
        <div class="ach-head">
          <strong>✦ ${escapeLeaderboardHtml(ach.title)}</strong>
          <span class="ach-tag ach-tag-pink">СЕКРЕТНЕ</span>
        </div>
        <p class="hint">${escapeLeaderboardHtml(ach.desc)}</p>
        <div class="ach-meta">
          <span class="ach-skin-reward">
            <img src="${ach.skinRewardIcon || "assets/pink_firewall.png"}" alt="${escapeLeaderboardHtml(ach.skinRewardName || "Pink Firewall")}" />
            Скін: ${escapeLeaderboardHtml(ach.skinRewardName || "Pink Firewall")}
          </span>
          ${rewardHtml}
        </div>
      `;
    } else if (unlocked) {
      div.innerHTML = `
        <div class="ach-head">
          <strong>★ ${escapeLeaderboardHtml(ach.title)}</strong>
        </div>
        <p class="hint">${escapeLeaderboardHtml(ach.desc)}</p>
        ${rewardHtml ? `<div class="ach-meta">${rewardHtml}</div>` : ""}
      `;
    } else {
      div.innerHTML = `
        <div class="ach-head">
          <strong>🔒 ${escapeLeaderboardHtml(ach.title)}</strong>
        </div>
        <p class="hint">${escapeLeaderboardHtml(ach.desc)}</p>
        ${rewardHtml ? `<div class="ach-meta">${rewardHtml}</div>` : ""}
      `;
    }
    grid.append(div);
  });
}

function updateNavAccess() {
  const hasProfile = Boolean(state.profile);
  document.querySelector(".topbar")?.classList.toggle("hidden", !hasProfile);
  document.body.classList.toggle("auth-mode", !hasProfile);
  document.querySelector("#section-profile > .section-header")?.classList.remove("hidden");
  document.getElementById("profile-heading").textContent = hasProfile ? "Профіль розробника" : "Авторизація // Створення профілю";
  document.getElementById("profile-intro").textContent = hasProfile
    ? "Керуйте профілем, досягненнями та налаштуваннями терміналу."
    : "Створіть новий профіль або увійдіть у збережений.";
  document.getElementById("profile-card")?.classList.toggle("hidden", !hasProfile || !state.profile);
  document.getElementById("achievements-card")?.classList.toggle("hidden", !hasProfile);
  document.getElementById("profile-records")?.classList.toggle("hidden", !hasProfile);
  document.getElementById("profile-settings")?.classList.toggle("hidden", !hasProfile);
  document.getElementById("saved-profiles")?.classList.toggle("hidden", hasProfile || state.savedProfiles.length === 0);
  document.getElementById("game-flow")?.classList.toggle("hidden", !hasProfile || document.getElementById("section-profile").classList.contains("active"));
  document.getElementById("btn-open-profile").disabled = !hasProfile;
  document.getElementById("btn-back-to-game")?.classList.toggle("hidden", !hasProfile);
  if (!hasProfile) {
    document.getElementById("section-profile").classList.add("active");
    document.getElementById("game-flow").classList.add("hidden");
  }
}

function openProfile() {
  if (!state.profile) return;
  if (state.activeStep === "step-arena" && game.isRunning && !game.isPaused) {
    toggleGamePause();
  }
  if (hub.modalOpen) {
    hub.modalOpen = false;
    document.getElementById("loadout-modal")?.classList.add("hidden");
    document.getElementById("modal-archive")?.classList.add("hidden");
    document.getElementById("hub-records-modal")?.classList.add("hidden");
  }
  if (hub.running) stopHubLoop();
  document.getElementById("game-flow").classList.add("hidden");
  document.getElementById("section-profile").classList.add("active");
  document.getElementById("btn-open-profile").classList.add("active");
  document.getElementById("btn-back-to-game").classList.remove("hidden");
  if (typeof updateFullscreenButton === "function") updateFullscreenButton();
}

function returnToGame() {
  if (!state.profile) return;
  document.getElementById("section-profile").classList.remove("active");
  document.getElementById("btn-open-profile").classList.remove("active");
  document.getElementById("game-flow").classList.remove("hidden");
  if (typeof updateFullscreenButton === "function") updateFullscreenButton();
  if (state.activeStep === "step-arena" && game.isRunning) {
    game.isPaused = true;
    if (game.rafId) cancelAnimationFrame(game.rafId);
    game.rafId = null;
    game.lastTime = performance.now();
    document.getElementById("btn-pause-game").textContent = "▶ ПРОДОВЖИТИ";
    drawGame();
    updateFullscreenHUD();
  }
  if (state.activeStep === "step-hub" && !hub.modalOpen) {
    hub.nearNpc = false;
    if (typeof resetHubPlayerSpawn === "function") resetHubPlayerSpawn();
    startHubLoop();
  }
}

function handleGlobalKeyDown(e) {
  const target = e.target;
  const isEditable = target && (target.matches?.("input, textarea, select") || target.isContentEditable);
  const isSpace = e.code === "Space" || e.key === " ";

  if (isSpace && !isEditable && !document.body.classList.contains("auth-mode")) {
    const profileOpen = document.getElementById("section-profile")?.classList.contains("active");
    const guideOpen = !document.getElementById("enemy-guide-modal")?.classList.contains("hidden");
    const adminOpen = typeof isAdminMenuOpen === "function" && isAdminMenuOpen();
    const inGameView = state.activeStep === "step-arena" || state.activeStep === "step-hub";
    if (inGameView && !profileOpen && !guideOpen && !hub.modalOpen && !adminOpen) {
      e.preventDefault();
    }
  }

  if (e.key !== "Escape") return;
  e.preventDefault();
  if (typeof isAdminMenuOpen === "function" && isAdminMenuOpen()) {
    closeAdminMenu();
    return;
  }
  const activeElement = document.activeElement;
  if (activeElement && (activeElement.matches("input, textarea") || activeElement.isContentEditable)) {
    activeElement.blur();
  }

  const guide = document.getElementById("enemy-guide-modal");
  if (guide && !guide.classList.contains("hidden")) {
    guide.classList.add("hidden");
    return;
  }

  if (hub.modalOpen) {
    const archiveModal = document.getElementById("modal-archive");
    const recordsModal = document.getElementById("hub-records-modal");
    if (archiveModal && !archiveModal.classList.contains("hidden")) closeArchiveModal();
    else if (recordsModal && !recordsModal.classList.contains("hidden")) closeHubRecordsModal();
    else closeLoadoutModal();
    return;
  }

  if (state.profile && !document.body.classList.contains("auth-mode") &&
      document.getElementById("section-profile").classList.contains("active")) {
    returnToGame();
    return;
  }

  if (state.activeStep === "step-arena" && game.isRunning) {
    toggleGamePause();
    return;
  }

  const previousStep = { "step-level": "step-hub", "step-hub": "step-mode" }[state.activeStep];
  if (previousStep) goToStep(previousStep);
}

function resetHubInteractionState() {
  if (hub.running) stopHubLoop();
  hub.modalOpen = false;
  hub.nearNpc = false;
  hub.nearPortalId = null;
  hub.nearArchive = false;
  hub.nearCoffee = false;
  hub.nearLeaderboard = false;
  hub.promptTarget = null;
  hub.lockNoticeVisible = false;
  hub.dialogue.index = -1;
  hub.dialogue.lineKey = "";
  hideHubDialogue();
  document.getElementById("loadout-modal")?.classList.add("hidden");
  document.getElementById("modal-archive")?.classList.add("hidden");
  document.getElementById("hub-records-modal")?.classList.add("hidden");
  document.getElementById("hub-lock-notice")?.classList.add("hidden");
  if (typeof resetHubPlayerSpawn === "function") resetHubPlayerSpawn();
}

function goToStep(step) {
  if (!state.profile) return;
  const allowed = ["step-mode", "step-hub", "step-level", "step-arena"];
  if (!allowed.includes(step)) step = "step-mode";
  if (["step-hub", "step-level", "step-arena"].includes(step) && !["solo", "duo"].includes(state.selectedMode)) {
    step = "step-mode";
  }
  if (game.isRunning && game.modeType === "waves" && step !== "step-arena" && typeof finalizeWaveRunRecord === "function") {
    finalizeWaveRunRecord();
  }
  if (game.isRunning && step !== "step-arena") stopGame();
  if (typeof exitFullscreenIfActive === "function" && step === "step-mode") {
    exitFullscreenIfActive();
  }
  if (step !== "step-hub") {
    if (hub.running) stopHubLoop();
    hub.modalOpen = false;
    hub.nearArchive = false;
    hub.nearCoffee = false;
    hub.nearLeaderboard = false;
    document.getElementById("loadout-modal")?.classList.add("hidden");
    document.getElementById("modal-archive")?.classList.add("hidden");
    document.getElementById("hub-records-modal")?.classList.add("hidden");
    hideHubDialogue();
  }
  state.activeStep = step;
  saveData("activeStep", step);
  document.getElementById("section-profile").classList.remove("active");
  document.getElementById("btn-open-profile").classList.remove("active");
  document.getElementById("game-flow").classList.remove("hidden");
  renderFlow();
  if (typeof updateFullscreenButton === "function") updateFullscreenButton();
  if (step === "step-hub") {
    hub.nearNpc = false;
    hub.nearArchive = false;
    hub.nearCoffee = false;
    hub.nearLeaderboard = false;
    hub.lockNoticeVisible = false;
    hub.modalOpen = false;
    document.getElementById("hub-records-modal")?.classList.add("hidden");
    if (!hub.grid.length || !hub.player) initHubMap();
    if (typeof resetHubPlayerSpawn === "function") resetHubPlayerSpawn();
    startHubLoop();
  }
}

function renderLevelGrid() {
  const grid = document.getElementById("level-grid");
  if (!grid || !state.profile) return;
  grid.replaceChildren();
  const unlocked = Math.max(1, Number(state.profile.unlockedLevel) || 1);
  for (let level = 1; level <= 12; level++) {
    const isOpen = level <= unlocked;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `level-card ${isOpen ? "unlocked" : "locked"} ${state.selectedLevel === level ? "selected" : ""}`;
    button.dataset.level = String(level);
    button.setAttribute("aria-label", isOpen ? `Рівень ${level}` : `Рівень ${level}, заблоковано`);
    button.innerHTML = isOpen ? `<span class="level-number">${String(level).padStart(2, "0")}</span><small>LEVEL NODE</small>` :
      '<svg class="level-lock" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 1h8v2h2v5h1v7H1V8h1V3h2zm2 2v5h4V3zm0 7v3h4v-3z"/></svg><small>LOCKED</small>';
    grid.append(button);
  }
}

function renderFlow() {
  if (!state.profile) return;
  renderLevelGrid();
  document.querySelectorAll(".flow-step").forEach((el) => el.classList.toggle("hidden", el.id !== state.activeStep));
  document.querySelectorAll("[data-step-label]").forEach((el) => {
    const isCurrent = el.dataset.stepLabel === state.activeStep;
    el.classList.toggle("active", isCurrent);
    el.classList.remove("current", "complete");
  });
  document.querySelectorAll(".mode-card").forEach((el) => el.classList.toggle("selected", el.dataset.mode === state.selectedMode));

  const hubBadge = document.getElementById("hub-mode-badge");
  if (hubBadge) {
    hubBadge.textContent = `РЕЖИМ: ${state.selectedMode === "duo" ? "DUO" : "SOLO"}`;
    hubBadge.classList.toggle("duo", state.selectedMode === "duo");
  }

  const back = document.getElementById("btn-flow-back");
  const next = document.getElementById("btn-flow-next");
  if (back) {
    back.classList.toggle("hidden", ["step-mode", "step-hub", "step-arena"].includes(state.activeStep));
  }
  if (next) {
    next.classList.toggle("hidden", ["step-hub", "step-arena"].includes(state.activeStep));
    next.disabled = state.activeStep === "step-mode"
      ? !["solo", "duo"].includes(state.selectedMode)
      : state.activeStep === "step-level"
        ? !(state.selectedLevel && state.selectedLevel <= (state.profile.unlockedLevel || 1))
        : false;
    next.textContent = state.activeStep === "step-level"
      ? `[ ЗАПУСТИТИ РІВЕНЬ ${String(state.selectedLevel || 1).padStart(2, "0")} ▶ ]`
      : "ДАЛІ ▶";
  }

  const arenaLevelLabel = document.getElementById("arena-level-label");
  if (arenaLevelLabel && state.activeStep !== "step-arena") {
    arenaLevelLabel.textContent = `LVL ${String(state.selectedLevel || 1).padStart(2, "0")}`;
  }
  const lockNotice = document.getElementById("hub-lock-notice");
  if (lockNotice && state.selectedMode === "duo") lockNotice.classList.add("hidden");
}

