function buyCoffee(source = "ui") {
  if (!state.profile) return false;
  const currentCaffeine = Number(state.profile.caffeine) || 1;
  if (currentCaffeine >= 10) {
    if (typeof playPurchaseSound === "function") playPurchaseSound(false);
    showToast("Кофеїн уже на максимумі (10/10)!");
    return false;
  }
  if (state.tokens < 30) {
    if (typeof playPurchaseSound === "function") playPurchaseSound(false);
    showToast("Недостатньо токенів для кави (потрібно 30).");
    return false;
  }
  state.tokens -= 30;
  state.profile.caffeine = Math.min(10, currentCaffeine + 1);
  upsertSavedProfile(state.profile);
  saveAll();
  checkAutoAchievements();
  if (typeof playCoffeeSound === "function") playCoffeeSound();
  if (typeof triggerHubCoffeeFx === "function") triggerHubCoffeeFx();
  updateHUD();
  renderProfile();
  if (state.activeStep === "step-hub") renderLoadout();
  showToast("Кава придбана: +1 кофеїн (-30 токенів).");
  return true;
}

function buyBomb() {
  if (!state.profile) return false;
  if (game.isRunning && (game.modeType === "waves" || game.modeType === "pvp")) return false;
  const maxBombs = getMaxBombs();
  const current = Math.max(0, Math.floor(Number(state.profile.bombs) || 0));
  if (current >= maxBombs) {
    showToast(`Ліміт бомб ${current}/${maxBombs}! Покращте EMP-Бомбу в Арсеналі утиліт.`);
    return false;
  }
  if (state.tokens < 25) {
    showToast("Недостатньо токенів для бомби (потрібно 25).");
    return false;
  }
  state.tokens -= 25;
  state.profile.bombs = current + 1;
  if (game.isRunning && game.modeType === "campaign") {
    game.bombsLeft = Math.min(maxBombs, state.profile.bombs);
  }
  upsertSavedProfile(state.profile);
  saveAll();
  updateHUD();
  renderLoadout();
  showToast(`EMP-бомба придбана: ${state.profile.bombs}/${maxBombs} (-25 токенів).`);
  return true;
}

function flashHudPurchase(targets, success) {
  targets.filter(Boolean).forEach((el) => {
    const cls = success ? "hud-buy-flash" : "hud-buy-denied";
    el.classList.remove("hud-buy-flash", "hud-buy-denied");
    void el.offsetWidth;
    el.classList.add(cls);
    window.setTimeout(() => el.classList.remove(cls), 430);
  });
}

function buyWaveBomb(playerId = 1) {
  if (!state.profile || !game.isRunning || game.isPaused || game.modeType !== "waves" || game.phase !== "COLLECT") return false;
  if (playerId === 2 && !game.players?.[1]) return false;
  const maxBombs = getMaxBombs();
  const current = Math.max(0, Number(game.bombsLeft) || 0);
  const score = Math.max(0, Number(game.score) || 0);
  const targets = [
    document.getElementById("arena-bombs-wrap"),
    document.getElementById("arena-score"),
    document.getElementById("fs-bombs"),
    document.getElementById("fs-score"),
    document.getElementById("btn-buy-bomb-arena"),
    document.getElementById("btn-buy-bomb-fs")
  ];
  if (current >= maxBombs || score < BOMB_SCORE_COST) {
    playPurchaseSound(false);
    flashHudPurchase(targets, false);
    return false;
  }
  game.score = score - BOMB_SCORE_COST;
  game.levelScore = game.score;
  game.bombsLeft = current + 1;
  playPurchaseSound(true);
  updateArenaHUD();
  updateFullscreenHUD();
  updatePvpHUD();
  flashHudPurchase(targets, true);
  return true;
}

function buyPvpBomb(side = "left") {
  if (!state.profile || !game.isRunning || game.isPaused || game.modeType !== "pvp" || !game.pvp || game.pvp.finished) return false;
  const world = side === "right" ? game.pvp.right : game.pvp.left;
  if (!world) return false;
  const prefix = side === "right" ? "pvp-p2" : "pvp-p1";
  const current = Math.max(0, Number(world.bombsLeft) || 0);
  const maxBombs = Math.max(0, Number(world.bombsMax) || 0);
  const score = Math.max(0, Number(world.score) || 0);
  const targets = [
    document.getElementById(`${prefix}-bombs`),
    document.getElementById(`${prefix}-score`),
    document.getElementById(`${prefix}-bomb-buy`),
    document.getElementById("arena-bombs-wrap")
  ];
  if (current >= maxBombs || score < BOMB_SCORE_COST) {
    playPurchaseSound(false);
    flashHudPurchase(targets, false);
    return false;
  }
  world.score = score - BOMB_SCORE_COST;
  world.bombsLeft = current + 1;
  playPurchaseSound(true);
  updatePvpHUD();
  updateArenaHUD();
  updateFullscreenHUD();
  flashHudPurchase(targets, true);
  return true;
}

// ==========================================
// 3. АРСЕНАЛ УТИЛІТ ТА ПРОКАЧКА
// ==========================================
function getToolLevel(id) {
  return state.tools.find((tool) => tool.id === id)?.level || 0;
}

function getEquippedToolLevel(id) {
  return state.activeSlots.includes(id) ? getToolLevel(id) : 0;
}

function getToolBonusText(tool) {
  const level = tool.level;
  if (tool.id === EMP_BOMB_ID || tool.key === "emp_bomb") {
    const cfg = getEmpBombConfig(level);
    const parts = [
      `Макс: ${cfg.maxBombs}`,
      `Радіус: ${cfg.radius}`,
      `Затримка: ${cfg.fuse.toFixed(1)}с`,
      `КД: ${cfg.cooldown}с`
    ];
    if (cfg.breakFirewall) parts.push("пробиває firewall_1");
    if (cfg.bonusScore) parts.push("+очки");
    if (cfg.clearProjectiles) parts.push("знищує снаряди DeepSeek");
    if (cfg.mega) parts.push("мега-іскра");
    return parts.join(" · ");
  }
  const descriptions = {
    101: `+${20 * level}% до зони скіл-чеку`,
    102: `+${15 * level}% до швидкості руху`,
    103: `+${15 * level}с до таймера`,
    104: `+${25 * level}% до сили кліку A/D`,
    105: `+${25 * level} токенів за перемогу`
  };
  return descriptions[tool.id] || "Бойова утиліта";
}

function upgradeSelectedUtilities() {
  const selectedTools = state.tools.filter((tool) =>
    state.selectedForUpgrade.includes(tool.id) && tool.level < tool.maxLevel
  );
  const totalCost = selectedTools.reduce((sum, tool) => sum + tool.level * 50, 0);
  if (!selectedTools.length) return;
  if (state.tokens < totalCost) {
    showToast("Недостатньо токенів для покращення обраних утиліт.");
    return;
  }

  state.tokens -= totalCost;
  const selectedIds = new Set(selectedTools.map((tool) => tool.id));
  state.tools = state.tools.map((tool) => selectedIds.has(tool.id)
    ? { ...tool, level: Math.min(tool.maxLevel, tool.level + 1) }
    : tool
  );
  state.selectedForUpgrade = [];
  saveAll();
  updateHUD();
  renderLoadout();
  showToast(`Утиліти покращено! Витрачено ${totalCost} токенів.`);
}

function renderLoadout() {
  const availZone = document.getElementById("available-tools-zone");
  const activeZone = document.getElementById("active-slots-zone");
  if (!availZone || !activeZone) return;
  availZone.innerHTML = "";
  activeZone.innerHTML = "";

  state.tools.forEach((tool) => {
    const isActive = state.activeSlots.includes(tool.id);
    const isSelected = state.selectedForUpgrade.includes(tool.id);
    const atMax = tool.level >= tool.maxLevel;
    const iconHtml = tool.id === EMP_BOMB_ID
      ? '<img class="tool-icon" src="assets/bomb.png" alt="EMP-Бомба" />'
      : "";

    const el = document.createElement("div");
    el.className = `tool-item upgrade-card ${isSelected ? "selected" : ""} ${atMax ? "maxed" : ""}`;
    el.draggable = true;
    el.dataset.id = tool.id;

    el.innerHTML = `
      <div>
        <strong>${iconHtml}${tool.name}</strong>
        <span class="badge ${atMax ? "max-level-badge" : ""}">${atMax ? `MAX (Lv.${tool.level})` : `Lv.${tool.level} / ${tool.maxLevel}`}</span>
        <div class="hint">${getToolBonusText(tool)}</div>
      </div>
      <span class="tool-drag-handle" aria-hidden="true">⠿</span>
    `;

    el.addEventListener("dragstart", (e) => {
      state.draggedToolId = tool.id;
      e.dataTransfer.setData("text/plain", String(tool.id));
      e.dataTransfer.effectAllowed = "move";
    });
    el.addEventListener("dragend", () => {
      state.suppressToolClickId = tool.id;
      window.setTimeout(() => { state.suppressToolClickId = null; }, 180);
    });

    if (isActive) {
      activeZone.append(el);
    } else {
      availZone.append(el);
    }
  });

  document.getElementById("active-slots-count").textContent = state.activeSlots.length;
  document.getElementById("selected-tools-count").textContent = state.selectedForUpgrade.length;
  const craftBtn = document.getElementById("btn-craft-selected");
  if (craftBtn) {
    const craftCost = state.selectedForUpgrade.reduce((sum, id) => {
      const tool = state.tools.find((item) => item.id === id);
      return sum + (tool ? tool.level * 50 : 0);
    }, 0);
    craftBtn.textContent = `Покращити обрані (${craftCost} токенів)`;
    craftBtn.disabled = state.selectedForUpgrade.length === 0 || state.tokens < craftCost;
  }

  const maxBombs = getMaxBombs();
  const currentBombs = Math.max(0, Math.floor(Number(state.profile?.bombs) || 0));
  const bombsCount = document.getElementById("loadout-bombs-count");
  if (bombsCount) bombsCount.textContent = `${currentBombs}/${maxBombs}`;
  const buyBombBtn = document.getElementById("btn-buy-bomb");
  if (buyBombBtn) {
    const full = currentBombs >= maxBombs;
    buyBombBtn.textContent = full ? "МАКС. ЗАПАС" : "+1 💣 (25)";
    buyBombBtn.disabled = !state.profile || full || state.tokens < 25;
    buyBombBtn.title = full
      ? "Покращте EMP-Бомбу, щоб збільшити місткість"
      : "Купити +1 EMP-бомбу за 25 токенів";
  }

  const caffeineCount = document.getElementById("loadout-caffeine-count");
  if (caffeineCount) caffeineCount.textContent = `${Math.max(0, Math.min(10, Number(state.profile?.caffeine) || 0))}/10`;
  const buyCoffeeModalBtn = document.getElementById("btn-buy-coffee-modal");
  if (buyCoffeeModalBtn) {
    const caffeine = Number(state.profile?.caffeine) || 0;
    buyCoffeeModalBtn.disabled = !state.profile || caffeine >= 10 || state.tokens < 30;
    buyCoffeeModalBtn.title = caffeine >= 10 ? "Кофеїн на максимумі" : "Купити каву: +1 кофеїн за 30 токенів";
  }
}

function openLoadoutModal() {
  if (!state.profile || state.activeStep !== "step-hub" || hub.modalOpen) return;
  hub.modalOpen = true;
  if (hub.running) stopHubLoop();
  renderLoadout();
  renderSkinsPanel();
  setLoadoutTab("utilities");
  const modal = document.getElementById("loadout-modal");
  if (modal) modal.classList.remove("hidden");
  const doneBtn = document.getElementById("btn-loadout-done");
  if (doneBtn) doneBtn.focus();
}

function setLoadoutTab(tabId) {
  const tabs = ["utilities", "skins"];
  const target = tabs.includes(tabId) ? tabId : "utilities";
  document.querySelectorAll("#loadout-modal [data-loadout-tab]").forEach((button) => {
    const active = button.dataset.loadoutTab === target;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll("#loadout-modal [data-loadout-panel]").forEach((panel) => {
    panel.classList.toggle("hidden", panel.dataset.loadoutPanel !== target);
  });
}

function renderSkinsPanel() {
  const catalogEl = document.getElementById("skins-catalog");
  if (!catalogEl || typeof getCosmeticCatalog !== "function") return;
  const catalog = getCosmeticCatalog(state.profile);
  const noteEl = document.getElementById("skins-unlock-note");
  if (noteEl) {
    noteEl.textContent = state.profile?.unlockAllSkins
      ? "Адмін-режим: усі скіни відкрито"
      : `Рівнів пройдено: ${catalog.progress.levelsCompleted} · Хвиля: ${catalog.progress.bestWave} · Hardcore-перемог: ${catalog.progress.hardcoreWins}`;
  }
  const renderGroup = (title, hint, items, previewKind) => `
    <section class="skins-group">
      <div class="skins-group-head">
        <h4>[ ${title} ]</h4>
        <span class="skins-group-hint">${hint}</span>
      </div>
      <div class="skins-grid">
        ${items
          .map((item) => {
            const style = item.style || {};
            const previewStyle = `--skin-color:${style.color || "#67e8f9"};--skin-accent:${style.accent || "#ffffff"};--skin-glow:${style.glow || "rgba(103,232,249,0.35)"};`;
            const stateClass = (previewKind === "hero" ? (item.equippedP1 || item.equippedP2) : item.equipped)
              ? "is-equipped"
              : item.unlocked ? "" : "is-locked";
            let actionHtml;
            if (!item.unlocked) {
              actionHtml = `<span class="skin-lock">🔒 ЗАБЛОКОВАНО</span>`;
            } else if (previewKind === "hero") {
              const p1Html = item.equippedP1
                ? `<span class="skin-active-badge">[ P1 ✓ ]</span>`
                : `<button type="button" class="btn btn-small skin-equip-btn" data-skin-kind="hero_p1" data-skin-id="${item.id}">[ P1 ]</button>`;
              const p2Html = item.equippedP2
                ? `<span class="skin-active-badge skin-active-badge-p2">[ P2 ✓ ]</span>`
                : `<button type="button" class="btn btn-small skin-equip-btn" data-skin-kind="hero_p2" data-skin-id="${item.id}">[ P2 ]</button>`;
              actionHtml = `<div class="skin-action-duo">${p1Html}${p2Html}</div>`;
            } else {
              actionHtml = item.equipped
                ? `<span class="skin-active-badge">[ АКТИВНО ]</span>`
                : `<button type="button" class="btn btn-small skin-equip-btn" data-skin-kind="${item.kind}" data-skin-id="${item.id}">[ ОБРАТИ ]</button>`;
            }
            const conditionHtml = item.unlocked
              ? ""
              : `<div class="skin-condition">${escapeLeaderboardHtml(item.condition)}</div>`;
            const isSecretLocked = Boolean(item.secret && !item.unlocked);
            const displayName = isSecretLocked ? (item.lockedName || "???") : item.name;
            const displayDesc = isSecretLocked ? "Секретне досягнення" : (item.description || "");
            const spriteSrc = previewKind === "firewall"
              ? (style.spritePath || (style.sprite ? `assets/${style.sprite}.png` : "assets/firewall_1.png"))
              : (style.previewPath || `assets/${item.id}_down.png`);
            const previewImgHtml = previewKind === "firewall"
              ? `<img class="skin-preview-firewall-img" src="${spriteSrc}" alt="${escapeLeaderboardHtml(displayName)}" />`
              : `<img class="skin-preview-hero-img" src="${spriteSrc}" alt="${escapeLeaderboardHtml(displayName)}" />`;
            const previewLabel = isSecretLocked ? "LOCKED" : item.name;
            return `
              <article class="skin-card ${stateClass}${isSecretLocked ? " is-secret-skin" : ""}${item.id === "pink_firewall" && item.unlocked ? " is-pink-skin" : ""}">
                <div class="skin-preview skin-preview-${previewKind}" style="${previewStyle}">
                  <span class="skin-preview-label">${escapeLeaderboardHtml(previewLabel)}</span>
                  ${previewImgHtml}
                </div>
                <div class="skin-info">
                  <div class="skin-name-row">
                    <strong>${escapeLeaderboardHtml(displayName)}</strong>
                    ${(previewKind === "hero" ? (item.equippedP1 || item.equippedP2) : item.equipped) ? `<span class="skin-active-dot" aria-hidden="true"></span>` : ""}
                  </div>
                  <div class="skin-desc">${escapeLeaderboardHtml(displayDesc)}</div>
                  ${conditionHtml}
                </div>
                <div class="skin-action">${actionHtml}</div>
              </article>
            `;
          })
          .join("")}
      </div>
    </section>
  `;
  catalogEl.innerHTML =
    renderGroup("ФАЄРВОЛ", "Стиль firewall у бою", catalog.firewall, "firewall") +
    renderGroup("ГЕРОЙ", "Скіни p1–p4 для P1 та P2 (хаб, бій, Duo, PvP)", catalog.hero, "hero");
}

function equipSkin(kind, id) {
  if (!state.profile || typeof isSkinUnlocked !== "function") return;
  if (!["firewall", "hero", "hero_p1", "hero_p2"].includes(kind)) return;
  const checkKind = kind === "firewall" ? "firewall" : "hero";
  if (!isSkinUnlocked(checkKind, id, state.profile)) {
    showToast("Цей скін ще заблоковано — виконай умову відкриття.");
    return;
  }
  if (kind === "firewall") {
    state.profile.equippedFirewallTheme = id;
  } else if (kind === "hero_p2") {
    state.profile.equippedHeroSkinP2 = id;
    state.profile.heroSkinsInitialized = true;
  } else {
    state.profile.equippedHeroSkinP1 = id;
    state.profile.heroSkinsInitialized = true;
  }
  normalizeProfileCosmeticSelection(state.profile);
  syncProfileProgress();
  saveAll();
  renderSkinsPanel();
  renderProfile();
  updateHUD();
  if (typeof showToast === "function") showToast("Скін застосовано!");
  if (typeof drawHub === "function" && state.activeStep === "step-hub" && !hub.running) drawHub();
  if (typeof drawGame === "function" && game.isRunning) drawGame();
}

function closeLoadoutModal() {
  if (!hub.modalOpen) return;
  hub.modalOpen = false;
  document.getElementById("loadout-modal")?.classList.add("hidden");
  if (state.activeStep === "step-hub" && state.profile) {
    hub.nearNpc = false;
    hub.lockNoticeVisible = false;
    startHubLoop();
  }
}

