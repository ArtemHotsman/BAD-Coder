function validateProfile(nickname, motto, password) {
  let valid = true;
  const errNick = document.getElementById("err-nickname");
  const errMotto = document.getElementById("err-motto");
  const errPassword = document.getElementById("err-password");
  errNick.textContent = "";
  errMotto.textContent = "";
  errPassword.textContent = "";

  const cleanNick = nickname.trim();
  if (cleanNick.length < 3 || cleanNick.length > 16) {
    errNick.textContent = "Довжина нікнейму має бути від 3 до 16 символів.";
    valid = false;
  } else if (!/^[A-ZА-ЯІЇЄҐ0-9]/.test(cleanNick)) {
    errNick.textContent = "Нікнейм має починатися з великої літери або цифри.";
    valid = false;
  } else if (!/^[A-Za-zА-Яа-яІіЇїЄєҐґ0-9_]+$/.test(cleanNick)) {
    errNick.textContent = "Дозволені лише літери, цифри та підкреслення.";
    valid = false;
  }

  if (motto.trim().length < 5) {
    errMotto.textContent = "Девіз має містити щонайменше 5 символів.";
    valid = false;
  }
  if (password.length < 4 || password !== password.trim()) {
    errPassword.textContent = "Пароль має містити щонайменше 4 символи без пробілів на початку чи в кінці.";
    valid = false;
  }

  return valid;
}

function renderProfile() {
  const form = document.getElementById("profile-form");
  const card = document.getElementById("profile-card");

  if (!state.profile) {
    form.classList.remove("hidden");
    card.classList.add("hidden");
    document.getElementById("btn-cancel-edit").classList.add("hidden");
    const specialization = document.getElementById("prof-spec");
    specialization.value = "Frontend";
    specialization.disabled = false;
    Array.from(specialization.options).forEach((option) => { option.disabled = false; });
    updateSpecBonusInfo();
  } else {
    normalizeProfileSpecialization(state.profile);
    form.classList.add("hidden");
    card.classList.remove("hidden");

    document.getElementById("card-nickname").textContent = state.profile.nickname;
    document.getElementById("card-stack").textContent = state.profile.stack;
    document.getElementById("card-motto").textContent = `«${state.profile.motto}»`;
    document.getElementById("card-caffeine").textContent = `${state.profile.caffeine}/10`;
    const caffeine = state.profile.caffeine || 5;
    document.getElementById("card-caffeine-bonus").textContent = `+${Math.max(0, (caffeine - 5) * 3)}с до часу, +${Math.floor(caffeine / 3)} до сили кліку A/D`;
    const specBonus = document.getElementById("card-spec-bonus");
    if (specBonus) {
      specBonus.textContent = SPEC_CARD_BONUS[state.profile.stack] || SPEC_CARD_BONUS.Frontend;
      specBonus.classList.toggle("is-hardcore", state.profile.stack === "Hardcore");
    }
    document.getElementById("card-wins").textContent = state.wins;
    const bestWaveEl = document.getElementById("card-best-wave");
    if (bestWaveEl) bestWaveEl.textContent = String(Number(state.profile.bestWave) || 0);
    document.getElementById("hardcore-badge")?.classList.toggle("hidden", !isHardcoreProfile(state.profile));
    updateSpecBonusInfo();

    const avatar = document.getElementById("card-avatar");
    avatar.style.backgroundColor = state.profile.color;
    avatar.textContent = state.profile.nickname.slice(0, 2).toUpperCase();
  }

  updateNavAccess();
  updateHUD();
  renderAchievements();
  renderSavedProfiles();
}

function renderSavedProfiles() {
  const section = document.getElementById("saved-profiles");
  const list = document.getElementById("saved-profiles-list");
  if (!section || !list) return;
  list.replaceChildren();
  state.savedProfiles.forEach((profile) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "saved-profile-card";
    button.dataset.profileId = profile.id;
    const avatar = document.createElement("span");
    avatar.className = "saved-profile-avatar";
    avatar.textContent = profile.nickname.slice(0, 2).toUpperCase();
    avatar.style.backgroundColor = profile.color || "#38bdf8";
    const details = document.createElement("span");
    details.className = "saved-profile-details";
    const nickname = document.createElement("strong");
    nickname.textContent = profile.nickname;
    const info = document.createElement("small");
    info.textContent = `Кофеїн ${profile.caffeine}/10 · Макс. хвиля ${Number(profile.bestWave) || 0} · Досягнень ${profile.achievements?.length || 0}`;
    details.append(nickname, info);
    button.append(avatar, details);
    list.append(button);
  });
  section.classList.toggle("hidden", Boolean(state.profile) || state.savedProfiles.length === 0);
}

function escapeLeaderboardHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

function renderWaveLeaderboardRows(tbody, rows, emptyText) {
  if (!tbody) return;
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="hint">${emptyText}</td></tr>`;
    return;
  }
  const currentKey = state.profile?.nickname?.trim().toLocaleLowerCase() || "";
  tbody.innerHTML = rows
    .map((row, idx) => {
      const isCurrent = Boolean(currentKey && row.nickname.trim().toLocaleLowerCase() === currentKey);
      const isHardcore = row.spec === "Hardcore";
      const classes = [isCurrent ? "is-current-player" : "", isHardcore ? "is-hardcore-row" : ""].filter(Boolean).join(" ");
      return `
      <tr${classes ? ` class="${classes}"` : ""}>
        <td>${idx + 1}</td>
        <td><strong>${escapeLeaderboardHtml(row.nickname)}</strong></td>
        <td><span class="wave-spec${isHardcore ? " is-hardcore" : ""}">${escapeLeaderboardHtml(row.spec || "Frontend")}</span></td>
        <td>${row.bestWave}</td>
        <td>${row.bestScore}</td>
        <td>${formatElapsedClock(row.bestTime)}</td>
      </tr>
    `;
    })
    .join("");
}

function renderWaveLeaderboard() {
  const rows = loadWaveLeaderboard().slice(0, 10);
  renderWaveLeaderboardRows(
    document.getElementById("wave-leaderboard-body"),
    rows,
    "Поки немає рекордів у режимі «Хвилі»"
  );
  renderWaveLeaderboardRows(
    document.getElementById("hub-wave-leaderboard-body"),
    rows,
    "Поки немає рекордів у режимі «Хвилі»"
  );
}

function renderLedgerRows(tbody, sorted, emptyText) {
  if (!tbody) return;
  if (sorted.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="hint">${emptyText}</td></tr>`;
    return;
  }
  tbody.innerHTML = sorted
    .map(
      (row, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeLeaderboardHtml(row.nickname)}</strong></td>
        <td>${row.levelsCompleted}</td>
        <td>${row.score}</td>
        <td>${escapeLeaderboardHtml(String(row.date ?? ""))}</td>
      </tr>
    `
    )
    .join("");
}

function renderLeaderboard() {
  renderWaveLeaderboard();
  const sorted = normalizeLeaderboard(state.leaderboard)
    .sort((a, b) => b.levelsCompleted - a.levelsCompleted || b.score - a.score)
    .slice(0, 10);
  const emptyText = "Ще немає зіграних матчів. Переможіть ШІ на Арені!";
  renderLedgerRows(document.getElementById("leaderboard-body"), sorted, emptyText);
  renderLedgerRows(document.getElementById("hub-leaderboard-body"), sorted, emptyText);
}

function syncDifficultyCards() {
  document.querySelectorAll(".radio-card").forEach((card) => {
    const radio = card.querySelector('input[name="ai-difficulty"]');
    card.classList.toggle("selected", Boolean(radio?.checked));
  });
}

function applySettings() {
  document.documentElement.setAttribute("data-theme", state.settings.theme);
  const darkTheme = state.settings.theme === "dark";
  document.getElementById("setting-theme-toggle").checked = darkTheme;
  document.getElementById("setting-theme-status").textContent = darkTheme ? "DARK" : "LIGHT";
  document.getElementById("setting-theme-toggle").setAttribute("aria-label", `${darkTheme ? "Темна" : "Світла"} тема`);
  const allowedDifficulties = ["junior", "middle", "senior"];
  const difficulty = allowedDifficulties.includes(state.settings.difficulty) ? state.settings.difficulty : "middle";
  state.settings.difficulty = difficulty;
  document.querySelectorAll('input[name="ai-difficulty"]').forEach((radio) => {
    radio.checked = radio.value === difficulty;
  });
  syncDifficultyCards();
}

let pendingSavedProfileId = null;

function bindUIEvents() {
  document.getElementById("btn-open-profile").addEventListener("click", openProfile);
  document.getElementById("btn-back-to-game").addEventListener("click", () => {
    returnToGame();
  });
  document.getElementById("btn-flow-back").addEventListener("click", () => {
    const steps = ["step-mode", "step-hub", "step-level", "step-arena"];
    const idx = steps.indexOf(state.activeStep);
    if (idx > 0) goToStep(steps[idx - 1]);
  });
  document.getElementById("btn-flow-next").addEventListener("click", () => {
    if (state.activeStep === "step-mode") {
      if (!["solo", "duo"].includes(state.selectedMode)) {
        showToast("Оберіть режим Solo або Duo.");
        return;
      }
      goToStep("step-hub");
    } else if (state.activeStep === "step-level") {
      const level = Number(state.selectedLevel);
      if (!level) {
        showToast("Оберіть рівень на сітці.");
        return;
      }
      startCampaignLevel(level);
    }
  });
  document.getElementById("step-mode").addEventListener("click", (e) => {
    const card = e.target.closest("[data-mode]");
    if (!card) return;
    const mode = card.dataset.mode;
    if (!["solo", "duo"].includes(mode)) return;
    state.selectedMode = mode;
    if (mode === "duo" && state.profile && !state.profile.heroSkinsInitialized) {
      state.profile.equippedHeroSkinP1 = "p1";
      state.profile.equippedHeroSkinP2 = "p2";
      syncProfileProgress();
    }
    saveData("selectedMode", state.selectedMode);
    renderFlow();
  });
  document.getElementById("level-grid").addEventListener("click", (e) => {
    const card = e.target.closest("[data-level]");
    if (!card) return;
    const level = Number(card.dataset.level);
    if (level > (Number(state.profile?.unlockedLevel) || 1)) {
      showToast("Рівень заблоковано! Спочатку пройдіть попередній рівень.");
      return;
    }
    state.selectedLevel = level;
    syncProfileProgress();
    renderFlow();
  });

  const restartCurrentLevel = () => {
    if (!state.profile) return;
    if (game.modeType === "pvp") {
      startPvpMode();
      return;
    }
    if (game.modeType === "waves") {
      startWaveMode();
      return;
    }
    state.selectedLevel = game.level;
    syncProfileProgress();
    goToStep("step-arena");
    startGame("campaign");
  };
  document.getElementById("btn-restart-level").addEventListener("click", restartCurrentLevel);
  document.getElementById("btn-back-loadout").addEventListener("click", () => goToStep("step-hub"));
  document.getElementById("btn-next-level").addEventListener("click", () => {
    if (game.level >= 12) return;
    state.selectedLevel = game.level + 1;
    syncProfileProgress();
    document.getElementById("arena-result-time").classList.add("hidden");
    document.getElementById("arena-result-score").classList.add("hidden");
    document.getElementById("btn-next-level").classList.add("hidden");
    goToStep("step-level");
  });

  // Хаб: навігація, діалоги, модалка спорядження та PvP-результати.
  document.getElementById("btn-hub-back-mode")?.addEventListener("click", () => goToStep("step-mode"));
  document.getElementById("btn-hub-switch-duo")?.addEventListener("click", () => {
    state.selectedMode = "duo";
    if (state.profile && !state.profile.heroSkinsInitialized) {
      state.profile.equippedHeroSkinP1 = "p1";
      state.profile.equippedHeroSkinP2 = "p2";
      syncProfileProgress();
    }
    saveData("selectedMode", state.selectedMode);
    hub.lockNoticeVisible = false;
    document.getElementById("hub-lock-notice")?.classList.add("hidden");
    renderFlow();
    showToast("Режим Duo активовано! Двері PVP (ДУЕЛЬ) відкрито.");
  });
  document.getElementById("btn-hub-dialogue-next")?.addEventListener("click", advanceHubDialogue);
  document.getElementById("btn-loadout-done")?.addEventListener("click", closeLoadoutModal);
  document.querySelectorAll("#loadout-modal [data-loadout-tab]").forEach((button) => {
    button.addEventListener("click", () => setLoadoutTab(button.dataset.loadoutTab));
  });
  const skinsCatalog = document.getElementById("skins-catalog");
  skinsCatalog?.addEventListener("click", (e) => {
    const btn = e.target.closest(".skin-equip-btn");
    if (!btn) return;
    equipSkin(btn.dataset.skinKind, btn.dataset.skinId);
  });
  document.getElementById("btn-hub-records-close")?.addEventListener("click", closeHubRecordsModal);
  const recordsBackdrop = document.getElementById("hub-records-modal");
  recordsBackdrop?.addEventListener("click", (e) => {
    if (e.target === recordsBackdrop) closeHubRecordsModal();
  });
  document.getElementById("btn-archive-close")?.addEventListener("click", closeArchiveModal);
  document.querySelectorAll("#modal-archive [data-archive-tab]").forEach((button) => {
    button.addEventListener("click", () => setArchiveTab(button.dataset.archiveTab));
  });
  const archiveBackdrop = document.getElementById("modal-archive");
  archiveBackdrop?.addEventListener("click", (e) => {
    if (e.target === archiveBackdrop) closeArchiveModal();
  });
  document.getElementById("btn-buy-bomb")?.addEventListener("click", buyBomb);
  document.getElementById("btn-buy-bomb-top")?.addEventListener("click", buyBomb);
  document.getElementById("btn-buy-bomb-arena")?.addEventListener("click", () => buyWaveBomb(1));
  document.getElementById("btn-buy-bomb-fs")?.addEventListener("click", () => buyWaveBomb(1));
  document.getElementById("pvp-p1-bomb-buy")?.addEventListener("click", () => buyPvpBomb("left"));
  document.getElementById("pvp-p2-bomb-buy")?.addEventListener("click", () => buyPvpBomb("right"));
  document.getElementById("btn-pvp-rematch")?.addEventListener("click", startPvpMode);
  document.getElementById("btn-pvp-hub")?.addEventListener("click", () => goToStep("step-hub"));

  const mottoInput = document.getElementById("prof-motto");
  mottoInput.addEventListener("input", () => {
    document.getElementById("motto-counter").textContent = mottoInput.value.length;
  });
  document.getElementById("prof-spec")?.addEventListener("change", updateSpecBonusInfo);

  document.getElementById("profile-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const isInitialRegistration = !state.profile;
    const previousProfileStack = state.profile?.stack || null;
    const wasEditingProfile = Boolean(state.profile);
    const nickname = document.getElementById("prof-nickname").value;
    const stack = document.getElementById("prof-spec").value;
    const color = document.getElementById("prof-color").value;
    const motto = document.getElementById("prof-motto").value;
    const password = document.getElementById("prof-password").value;

    if (!validateProfile(nickname, motto, password)) return;

    if (isInitialRegistration) {
      resetHubInteractionState();
      state.tools = normalizeUtilities(DEFAULT_TOOLS);
      state.activeSlots = [];
      state.tokens = 150;
      state.selectedLevel = null;
      state.selectedMode = null;
      state.activeStep = "step-mode";
      state.selectedForUpgrade = [];
    }
    state.profile = {
      id: state.profile?.id || `profile_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      nickname: nickname.trim(),
      stack,
      color,
      caffeine: !state.profile || state.profile.stack !== stack
        ? (STACK_CAFFEINE[stack] ?? 5)
        : (state.profile.caffeine ?? STACK_CAFFEINE[stack] ?? 5),
      password,
      motto: motto.trim(),
      achievements: state.profile?.achievements || [],
      unlockedLevel: state.profile?.unlockedLevel || 1,
      utilities: state.profile?.utilities || normalizeUtilities(state.tools),
      activeSlots: state.profile?.activeSlots || [...state.activeSlots],
      tokens: state.profile?.tokens ?? state.tokens,
      selectedLevel: state.profile?.selectedLevel || 1,
      bombs: state.profile?.bombs ?? 3,
      bestWave: state.profile?.bestWave ?? 0,
      hardcore: stack === "Hardcore",
      equippedFirewallTheme: state.profile?.equippedFirewallTheme || "cyber_cyan",
      equippedHeroSkinP1: state.profile?.equippedHeroSkinP1 || "p1",
      equippedHeroSkinP2: state.profile?.equippedHeroSkinP2 || "p2",
      heroSkinsInitialized: Boolean(state.profile?.heroSkinsInitialized),
      hardcoreWins: Math.max(0, Math.floor(Number(state.profile?.hardcoreWins) || 0)),
      unlockAllSkins: Boolean(state.profile?.unlockAllSkins)
    };
    normalizeProfileSpecialization(state.profile);

    saveAll();
    checkAutoAchievements();
    upsertSavedProfile(state.profile);
    saveAll();
    renderProfile();
    if (typeof syncSpecializationRuntime === "function") syncSpecializationRuntime(previousProfileStack);
    if (wasEditingProfile) {
      hub.dialogue.index = -1;
      hub.dialogue.lineKey = "";
      const hubDialogueBox = document.getElementById("hub-dialogue");
      if (hubDialogueBox && !hubDialogueBox.classList.contains("hidden")) showNextHubDialogueLine();
    }
    showToast(`Профіль ${state.profile.nickname} збережено!`);
    if (isInitialRegistration) {
      state.activeStep = "step-mode";
      state.selectedLevel = state.selectedLevel || 1;
      saveAll();
      updateNavAccess();
      goToStep("step-mode");
    }
  });

  document.getElementById("btn-edit-profile").addEventListener("click", () => {
    if (!state.profile) return;
    normalizeProfileSpecialization(state.profile);
    document.getElementById("prof-nickname").value = state.profile.nickname;
    const specialization = document.getElementById("prof-spec");
    specialization.value = state.profile.stack || "Frontend";
    specialization.disabled = false;
    Array.from(specialization.options).forEach((option) => { option.disabled = false; });
    document.getElementById("prof-color").value = state.profile.color;
    document.getElementById("prof-password").value = state.profile.password || "";
    document.getElementById("prof-motto").value = state.profile.motto;
    document.getElementById("motto-counter").textContent = state.profile.motto.length;
    updateSpecBonusInfo();
    document.getElementById("profile-form").classList.remove("hidden");
    document.getElementById("profile-card").classList.add("hidden");
    document.getElementById("btn-cancel-edit").classList.remove("hidden");
  });

  document.getElementById("btn-cancel-edit").addEventListener("click", () => {
    renderProfile();
  });

  document.getElementById("btn-switch-profile").addEventListener("click", () => {
    clearActiveLoadout();
    stopGame();
    resetHubInteractionState();
    state.profile = null;
    state.selectedMode = null;
    state.selectedLevel = null;
    state.activeStep = "step-mode";
    saveAll();
    document.getElementById("profile-form").reset();
    document.getElementById("motto-counter").textContent = "0";
    document.getElementById("btn-cancel-edit").classList.add("hidden");
    renderProfile();
    updateNavAccess();
    document.getElementById("section-profile").classList.add("active");
    document.getElementById("btn-back-to-game").classList.add("hidden");
  });

  document.getElementById("btn-delete-profile").addEventListener("click", () => {
    clearActiveLoadout();
    if (state.profile) state.savedProfiles = state.savedProfiles.filter((profile) => profile.id !== state.profile.id);
    state.profile = null;
    stopGame();
    resetHubInteractionState();
    state.selectedMode = null;
    state.selectedLevel = null;
    state.activeStep = "step-mode";
    saveAll();
    renderProfile();
    updateNavAccess();
    document.getElementById("section-profile").classList.add("active");
    document.getElementById("btn-back-to-game").classList.add("hidden");
    renderSavedProfiles();
    showToast("Профіль видалено.");
  });

  document.getElementById("btn-saved-profile-login").addEventListener("click", () => {
    const saved = state.savedProfiles.find((profile) => profile.id === pendingSavedProfileId);
    if (!saved) return;
    const enteredPassword = document.getElementById("saved-profile-password").value;
    const error = document.getElementById("saved-profile-password-error");
    if (typeof saved.password === "string" && saved.password.length > 0 && enteredPassword !== saved.password) {
      error.textContent = "Невірний пароль. Спробуйте ще раз.";
      return;
    }
    if (!saved.password) {
      if (enteredPassword.length < 4 || enteredPassword !== enteredPassword.trim()) {
        error.textContent = "Задайте пароль щонайменше з 4 символів без крайніх пробілів.";
        return;
      }
      saved.password = enteredPassword;
      saveData("savedProfiles", state.savedProfiles);
    }
    stopGame();
    resetHubInteractionState();
    activateProfile(saved);
    state.selectedMode = null;
    state.selectedLevel = null;
    state.activeStep = "step-mode";
    pendingSavedProfileId = null;
    document.getElementById("saved-profile-login").classList.add("hidden");
    saveAll();
    renderLoadout();
    updateHUD();
    renderProfile();
    goToStep("step-mode");
    showToast(`Вітаємо, ${state.profile.nickname}!`);
  });

  document.getElementById("btn-cancel-saved-login").addEventListener("click", () => {
    pendingSavedProfileId = null;
    document.getElementById("saved-profile-login").classList.add("hidden");
    document.getElementById("saved-profile-password").value = "";
    document.getElementById("saved-profile-password-error").textContent = "";
  });

  document.getElementById("saved-profiles-list").addEventListener("click", (e) => {
    const card = e.target.closest("[data-profile-id]");
    if (!card) return;
    const saved = state.savedProfiles.find((profile) => profile.id === card.dataset.profileId);
    if (!saved) return;
    pendingSavedProfileId = saved.id;
    document.getElementById("saved-profile-login-name").textContent = `Вхід у профіль: ${saved.nickname}`;
    document.getElementById("saved-profile-password").value = "";
    document.getElementById("saved-profile-password-error").textContent = saved.password
      ? ""
      : "Для цього старого профілю встановіть новий пароль під час входу.";
    document.getElementById("saved-profile-login").classList.remove("hidden");
    document.getElementById("saved-profile-password").focus();
  });

  document.getElementById("available-tools-zone").addEventListener("click", (e) => {
    const item = e.target.closest(".tool-item");
    if (!item) return;
    const id = Number(item.dataset.id);
    if (state.suppressToolClickId === id) {
      state.suppressToolClickId = null;
      return;
    }
    const tool = state.tools.find((entry) => entry.id === id);
    if (!tool) return;
    if (tool.level >= tool.maxLevel) {
      state.selectedForUpgrade = state.selectedForUpgrade.filter((selectedId) => selectedId !== id);
      showToast("Утиліта вже прокачана до максимального рівня (Lv.5)!");
      renderLoadout();
      return;
    }
    if (state.selectedForUpgrade.includes(id)) {
      state.selectedForUpgrade = state.selectedForUpgrade.filter((selectedId) => selectedId !== id);
    } else {
      state.selectedForUpgrade.push(id);
    }
    renderLoadout();
  });

  document.getElementById("btn-craft-selected").addEventListener("click", upgradeSelectedUtilities);

  document.querySelectorAll(".drop-zone").forEach((zone) => {
    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      zone.classList.add("drag-over");
    });

    zone.addEventListener("dragleave", () => {
      zone.classList.remove("drag-over");
    });

    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      zone.classList.remove("drag-over");
      const toolId = Number(e.dataTransfer.getData("text/plain"));
      if (Number.isNaN(toolId)) return;

      const targetZone = zone.dataset.zone;
      if (targetZone === "active") {
        if (state.activeSlots.includes(toolId)) return;
        if (state.activeSlots.length >= 3) {
          showToast("Максимум 3 активні слоти!");
          return;
        }
        state.activeSlots.push(toolId);
      } else {
        state.activeSlots = state.activeSlots.filter((id) => id !== toolId);
      }

      syncProfileProgress();
      renderLoadout();
    });
  });

  document.getElementById("btn-clear-slots").addEventListener("click", () => {
    clearActiveLoadout();
  });

  document.getElementById("btn-buy-coffee").addEventListener("click", () => buyCoffee("topbar"));
  document.getElementById("btn-buy-coffee-modal")?.addEventListener("click", () => buyCoffee("modal"));
  document.getElementById("btn-pause-game").addEventListener("click", toggleGamePause);
  document.getElementById("btn-buy-hp").addEventListener("click", buyExtraLife);
  document.getElementById("btn-fullscreen").addEventListener("click", toggleArenaFullscreen);
  document.getElementById("btn-fs-next-level")?.addEventListener("click", () => {
    if (game.modeType !== "campaign" || game.level >= 12) return;
    state.selectedLevel = game.level + 1;
    syncProfileProgress();
    document.getElementById("arena-result-time")?.classList.add("hidden");
    document.getElementById("arena-result-score")?.classList.add("hidden");
    document.getElementById("btn-next-level")?.classList.add("hidden");
    startGame("campaign");
  });
  document.getElementById("btn-fs-restart")?.addEventListener("click", restartCurrentLevel);
  document.getElementById("btn-fs-levels")?.addEventListener("click", () => {
    document.getElementById("arena-result-time")?.classList.add("hidden");
    document.getElementById("arena-result-score")?.classList.add("hidden");
    document.getElementById("btn-next-level")?.classList.add("hidden");
    goToStep("step-level");
  });
  document.getElementById("btn-level-fs-exit")?.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => showToast("Не вдалося вийти з повноекранного режиму."));
  });
  document.getElementById("btn-hub-fullscreen")?.addEventListener("click", toggleHubFullscreen);
  document.getElementById("btn-hub-fs-exit")?.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => showToast("Не вдалося вийти з повноекранного режиму."));
  });
  document.getElementById("btn-fs-pause").addEventListener("click", toggleGamePause);
  document.getElementById("btn-fs-exit").addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => showToast("Не вдалося вийти з повноекранного режиму."));
  });
  document.addEventListener("fullscreenchange", updateFullscreenButton);
  document.getElementById("btn-enemy-guide").addEventListener("click", () => {
    if (state.activeStep === "step-arena" && game.isRunning && !game.isPaused) toggleGamePause();
    document.getElementById("enemy-guide-modal").classList.remove("hidden");
    document.getElementById("btn-close-enemy-guide").focus();
  });
  document.getElementById("btn-close-enemy-guide").addEventListener("click", () => {
    document.getElementById("enemy-guide-modal").classList.add("hidden");
  });
  document.getElementById("enemy-guide-modal").addEventListener("click", (e) => {
    if (e.target.id === "enemy-guide-modal") e.currentTarget.classList.add("hidden");
  });
  updateFullscreenButton();
  updateExtraLifeButton();

  document.getElementById("setting-theme-toggle").addEventListener("change", (e) => {
    state.settings.theme = e.target.checked ? "dark" : "light";
    saveData("settings", state.settings);
    applySettings();
  });

  document.getElementById("setting-difficulty-group").addEventListener("change", (e) => {
    const radio = e.target.closest('input[name="ai-difficulty"]');
    if (!radio || !["junior", "middle", "senior"].includes(radio.value)) return;
    state.settings.difficulty = radio.value;
    saveData("settings", state.settings);
    syncDifficultyCards();
    showToast(`Складність змінено на: ${radio.value.toUpperCase()}`);
  });

  document.getElementById("btn-reset-progress").addEventListener("click", () => {
    if (!confirm("Точно видалити всі збереження проєкту з localStorage?")) return;
    stopGame();
    resetHubInteractionState();
    if (typeof clearWaveLeaderboard === "function") clearWaveLeaderboard();
    clearProjectStorage();
    location.reload();
  });
}
