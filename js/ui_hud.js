function formatClock(seconds) {
  const safeSeconds = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(safeSeconds / 60)).padStart(2, "0")}:${String(safeSeconds % 60).padStart(2, "0")}`;
}

function formatElapsedClock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function formatPreciseTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  return `${String(minutes).padStart(2, "0")}:${rest.toFixed(1).padStart(4, "0")}`;
}

function updateHUD() {
  const tokensEl = document.getElementById("hud-tokens");
  if (tokensEl) tokensEl.textContent = state.tokens;
  const caffeineEl = document.getElementById("hud-caffeine");
  if (caffeineEl) caffeineEl.textContent = state.profile ? `${state.profile.caffeine}/10` : "0/10";

  const profileAvatar = document.getElementById("profile-shortcut-avatar");
  if (profileAvatar) {
    profileAvatar.textContent = state.profile?.nickname?.slice(0, 2).toUpperCase() || "??";
    profileAvatar.style.backgroundColor = state.profile?.color || "var(--bg-elevated)";
  }
  const caffeine = state.profile?.caffeine || 5;
  if (caffeineEl) caffeineEl.title = `Бонус: +${Math.max(0, (caffeine - 5) * 3)}с до раунду, +${Math.floor(caffeine / 3)} до кліку A/D`;
  document.getElementById("hud-caffeine-pill")?.classList.toggle("low-caffeine", Boolean(state.profile && state.profile.caffeine <= 2));

  const maxBombs = getMaxBombs();
  const currentBombs = Math.max(0, Math.floor(Number(state.profile?.bombs) || 0));
  const bombsEl = document.getElementById("hud-bombs");
  if (bombsEl) bombsEl.textContent = `${currentBombs}/${maxBombs}`;
  const topBombButton = document.getElementById("btn-buy-bomb-top");
  if (topBombButton) {
    const full = currentBombs >= maxBombs;
    const poor = state.tokens < 25;
    const scoreShopMode = game.isRunning && (game.modeType === "waves" || game.modeType === "pvp");
    topBombButton.disabled = !state.profile || full || poor || scoreShopMode;
    topBombButton.title = scoreShopMode
      ? `У матчі бомби купуються за очки (${BOMB_SCORE_COST} очок, клавіші B / K)`
      : full
        ? `Ліміт бомб ${currentBombs}/${maxBombs} — покращте EMP-Бомбу в Арсеналі`
        : poor ? "Потрібно 25 токенів" : "Купити +1 EMP-бомбу за 25 токенів";
  }
  const bombPill = document.getElementById("hud-bombs-pill");
  if (bombPill) bombPill.classList.toggle("empty", currentBombs <= 0);

  updateArenaHUD();
  updatePvpHUD();
  updateFullscreenHUD();
  updateExtraLifeButton();
}

function renderAbilityIndicator(id, player, keyLabel = "Q", prefix = "") {
  const el = typeof id === "string" ? document.getElementById(id) : id;
  if (!el) return;
  if (!player) {
    el.classList.add("hidden");
    el.textContent = "";
    return;
  }
  const spec = getAbilitySpec();
  const ready = typeof isAbilityReady === "function"
    ? isAbilityReady(player, spec)
    : (spec.hardcore ? (Number(player.abilityCharges) || 0) > 0 : (Number(player.abilityCooldown) || 0) <= 0);
  el.classList.remove("hidden");
  el.classList.toggle("ability-ready", ready);
  el.classList.toggle("ability-cooldown", !ready);
  const keyTag = `[${keyLabel}]`;
  const lead = prefix ? `${prefix} ` : "";
  if (spec.hardcore) {
    const charges = Math.max(0, Number(player.abilityCharges) || 0);
    const max = Math.max(1, Number(player.abilityMaxCharges) || 1);
    el.textContent = `${lead}${spec.name} ${keyTag} ${charges}/${max}`;
  } else {
    const cooldown = Math.max(0, Number(player.abilityCooldown) || 0);
    const stateText = cooldown > 0 ? `${cooldown.toFixed(1)}s` : "ГОТОВО";
    el.textContent = `${lead}${spec.name} ${keyTag} ${stateText}`;
  }
}

function renderEffectChips(id, world) {
  const el = typeof id === "string" ? document.getElementById(id) : id;
  if (!el) return;
  if (!world) {
    el.classList.add("hidden");
    el.innerHTML = "";
    delete el.dataset.sig;
    return;
  }
  const chips = [];
  const breakpoint = Number(world.breakpointTimer) || 0;
  if (breakpoint > 0) {
    chips.push({ cls: "breakpoint", text: `BREAKPOINT ${breakpoint.toFixed(1)}s`, icon: "assets/drop_breakpoint.png", fallback: "||" });
  }
  if (world.decoy && (Number(world.decoy.timer) || 0) > 0) {
    chips.push({ cls: "duck", text: `DUCK ${Number(world.decoy.timer).toFixed(1)}s`, icon: "assets/drop_rubber_duck.png", fallback: "🦆" });
  }
  const rateLimit = Number(world.rateLimitTimer) || 0;
  if (rateLimit > 0) {
    chips.push({ cls: "ratelimit", text: `429 LIMIT ${rateLimit.toFixed(1)}s`, icon: "assets/drop_rate_limit.png", fallback: "429" });
  }
  const panic = Number(world.kernelPanicTimer) || 0;
  if (panic > 0) chips.push({ cls: "panic", text: `KERNEL PANIC ${panic.toFixed(1)}s` });
  if (world.side && (Number(world.sabotageCooldown) || 0) > 0) {
    chips.push({ cls: "sabotage", text: `⚡ SABOTAGE ${Number(world.sabotageCooldown).toFixed(1)}s` });
  }
  const sig = chips.map((chip) => `${chip.cls}:${chip.text}`).join("|");
  el.classList.toggle("hidden", chips.length === 0);
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;
  el.innerHTML = chips.map((chip) => {
    const iconHtml = chip.icon
      ? `<span class="effect-chip-icon" aria-hidden="true"><img src="${chip.icon}" alt="" onerror="this.classList.add('is-missing')"><span class="effect-chip-icon-fallback">${chip.fallback}</span></span>`
      : "";
    return `<span class="effect-chip effect-chip-${chip.cls}">${iconHtml}<span class="effect-chip-text">${chip.text}</span></span>`;
  }).join("");
}

function renderComboWidget(id, player) {
  const el = typeof id === "string" ? document.getElementById(id) : id;
  if (!el) return;
  const count = typeof getActiveComboCount === "function" ? getActiveComboCount(player) : 0;
  const timer = Number(player?.comboTimer) || 0;
  const mult = getComboMultiplier(count);
  if (!player || mult < 2 || timer <= 0) {
    el.classList.add("hidden");
    el.style.opacity = "";
    delete el.dataset.mult;
    return;
  }
  el.classList.remove("hidden");
  const ratio = Math.max(0, Math.min(1, timer / COMBO_TIMER));
  el.style.opacity = String(Math.max(0.25, Math.min(1, ratio + 0.15)));
  el.classList.remove("combo-tier-2", "combo-tier-3", "combo-tier-4");
  el.classList.add(`combo-tier-${mult}`);
  el.dataset.mult = String(mult);
  const label = el.querySelector(".combo-label");
  if (label) label.textContent = `COMBO ×${mult}`;
  const fill = el.querySelector(".combo-bar-fill");
  if (fill) fill.style.width = `${Math.round(ratio * 100)}%`;
}

function hidePvpSabotageUI() {
  ["pvp-sabotage-left", "pvp-sabotage-right"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("active");
    el.setAttribute("aria-hidden", "true");
  });
}

function syncPvpSabotageUI() {
  const active = game.modeType === "pvp" && Boolean(game.pvp) && game.isRunning && !game.pvp.finished;
  const apply = (id, world) => {
    const el = document.getElementById(id);
    if (!el) return;
    const panic = Boolean(active && world && (Number(world.kernelPanicTimer) || 0) > 0);
    el.classList.toggle("active", panic);
    el.setAttribute("aria-hidden", String(!panic));
  };
  apply("pvp-sabotage-left", game.pvp?.left);
  apply("pvp-sabotage-right", game.pvp?.right);
}

function updateArenaHUD() {
  const setText = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  };
  const maxBombs = getMaxBombs();
  const levelLabel = document.getElementById("arena-level-label");
  const waveIndicator = document.getElementById("arena-wave-indicator");
  const enemiesIndicator = document.getElementById("arena-enemies-indicator");
  const timeValue = document.getElementById("arena-timer");
  const scoreValue = document.getElementById("arena-score");
  const bombValue = document.getElementById("arena-bombs");
  const hpValue = document.getElementById("arena-hp");
  const waveBuyButton = document.getElementById("btn-buy-bomb-arena");
  const setWaveBuyVisible = (visible) => {
    if (!waveBuyButton) return;
    waveBuyButton.classList.toggle("hidden", !visible);
    if (!visible) waveBuyButton.disabled = true;
  };

  if (game.modeType === "pvp" && game.pvp) {
    const left = game.pvp.left;
    const right = game.pvp.right;
    if (levelLabel) levelLabel.textContent = "PVP // ДУЕЛЬ";
    waveIndicator?.classList.add("hidden");
    enemiesIndicator?.classList.add("hidden");
    setWaveBuyVisible(false);
    if (timeValue) timeValue.textContent = formatPreciseTime(left.elapsed);
    if (scoreValue) scoreValue.textContent = String((left.score || 0) + (right.score || 0));
    if (bombValue) bombValue.textContent = `P1 ${left.bombsLeft}/${left.bombsMax} | P2 ${right.bombsLeft}/${right.bombsMax}`;
    if (hpValue) {
      const fmt = (world) => "♥".repeat(Math.max(0, world.hp)) + "♡".repeat(Math.max(0, world.maxHp - world.hp));
      hpValue.textContent = `P1 ${fmt(left)} | P2 ${fmt(right)}`;
    }
    renderAbilityIndicator("arena-ability", null);
    renderAbilityIndicator("arena-ability-p2", null);
    renderEffectChips("arena-effects", null);
    renderComboWidget("arena-combo", null);
    return;
  }

  if (game.modeType === "waves") {
    if (levelLabel) levelLabel.textContent = "WAVES";
    waveIndicator?.classList.remove("hidden");
    enemiesIndicator?.classList.remove("hidden");
    setWaveBuyVisible(true);
    setText("arena-wave", String(game.waves?.wave || 1).padStart(2, "0"));
    setText("arena-enemies", String(game.enemies?.length || 0));
    setText("arena-timer", formatElapsedClock(game.elapsedTime || 0));
    setText("arena-score", String(game.score || 0));
    const matchBombs = Math.max(0, Number(game.bombsLeft ?? 0));
    setText("arena-bombs", `${matchBombs}/${maxBombs}`);
    if (waveBuyButton) {
      waveBuyButton.textContent = `+1 💣 (${BOMB_SCORE_COST} очок)`;
      waveBuyButton.disabled = !game.isRunning || game.isPaused || matchBombs >= maxBombs || (game.score || 0) < BOMB_SCORE_COST;
      waveBuyButton.title = matchBombs >= maxBombs
        ? `Ліміт бомб ${matchBombs}/${maxBombs}`
        : `Купити +1 бомбу матчевого запасу за ${BOMB_SCORE_COST} очок (B)`;
    }
    const hp = Math.min(game.maxHp, Math.max(0, game.hp));
    if (hpValue) hpValue.textContent = "♥".repeat(hp) + "♡".repeat(Math.max(0, game.maxHp - hp));
    const wPlayers = game.players || [];
    renderAbilityIndicator("arena-ability", wPlayers[0], "Q", wPlayers[1] ? "P1" : "");
    renderAbilityIndicator("arena-ability-p2", wPlayers[1], "L", "P2");
    renderEffectChips("arena-effects", game);
    renderComboWidget("arena-combo", typeof getComboOwnerPlayer === "function" ? getComboOwnerPlayer(game) : wPlayers[0]);
    return;
  }

  setWaveBuyVisible(false);
  if (levelLabel) levelLabel.textContent = `LVL ${String(game.level || state.selectedLevel || 1).padStart(2, "0")}`;
  waveIndicator?.classList.add("hidden");
  enemiesIndicator?.classList.add("hidden");
  setText("arena-timer", formatClock(game.timeLeft || 0));
  setText("arena-score", String(game.score || 0));
  setText("arena-bombs", `${Math.max(0, Number(game.bombsLeft ?? state.profile?.bombs ?? 0))}/${maxBombs}`);
  const hp = Math.min(game.maxHp, Math.max(0, game.hp));
  if (hpValue) hpValue.textContent = "♥".repeat(hp) + "♡".repeat(Math.max(0, game.maxHp - hp));
  const cPlayers = game.players || [];
  renderAbilityIndicator("arena-ability", cPlayers[0], "Q", cPlayers[1] ? "P1" : "");
  renderAbilityIndicator("arena-ability-p2", cPlayers[1], "L", "P2");
  renderEffectChips("arena-effects", game);
  renderComboWidget("arena-combo", typeof getComboOwnerPlayer === "function" ? getComboOwnerPlayer(game) : cPlayers[0]);
}

function updatePvpHUD() {
  const hud = document.getElementById("pvp-hud");
  if (!hud) return;
  if (game.modeType !== "pvp" || !game.pvp) {
    hud.classList.add("hidden");
    hidePvpSabotageUI();
    return;
  }
  hud.classList.remove("hidden");
  const fill = (prefix, world, keyLabel) => {
    const setText = (id, value) => {
      const node = document.getElementById(id);
      if (node) node.textContent = value;
    };
    const collected = Math.max(0, (world.tokensTotal || 0) - world.tokensList.length);
    setText(`${prefix}-tokens`, `${collected}/${world.tokensTotal}`);
    const hp = Math.min(world.maxHp, Math.max(0, world.hp));
    setText(`${prefix}-hp`, "♥".repeat(hp) + "♡".repeat(Math.max(0, world.maxHp - hp)));
    setText(`${prefix}-bombs`, `${Math.max(0, world.bombsLeft)}/${world.bombsMax}`);
    setText(`${prefix}-score`, String(Math.max(0, Math.floor(world.score || 0))));
    const time = world.finishTime != null
      ? world.finishTime
      : world.resultTime != null ? world.resultTime : world.elapsed;
    setText(`${prefix}-time`, formatPreciseTime(time));
    const buyButton = document.getElementById(`${prefix}-bomb-buy`);
    if (buyButton) {
      buyButton.textContent = `+1 💣 (${BOMB_SCORE_COST})`;
      buyButton.disabled = !game.isRunning || game.isPaused || game.pvp.finished ||
        world.bombsLeft >= world.bombsMax || (world.score || 0) < BOMB_SCORE_COST;
    }
    const player = world.player || world.players?.[0] || null;
    renderAbilityIndicator(`${prefix}-ability`, player, keyLabel);
    renderEffectChips(`${prefix}-effects`, world);
    renderComboWidget(`${prefix}-combo`, player);
  };
  fill("pvp-p1", game.pvp.left, "Q");
  fill("pvp-p2", game.pvp.right, "L");
  syncPvpSabotageUI();
}

function updateFullscreenHUD() {
  const setText = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  };
  const maxBombs = getMaxBombs();
  const waveWrap = document.getElementById("fs-wave-wrap");
  const bombsValue = game.modeType === "pvp" && game.pvp
    ? `${game.pvp.left.bombsLeft}/${game.pvp.left.bombsMax} · ${game.pvp.right.bombsLeft}/${game.pvp.right.bombsMax}`
    : `${Math.max(0, Number(game.bombsLeft ?? state.profile?.bombs ?? 0))}/${maxBombs}`;

  const fsPvpExtra = document.getElementById("fs-pvp-extra");
  if (game.modeType === "pvp" && game.pvp) {
    const left = game.pvp.left;
    const right = game.pvp.right;
    const hearts = (world) => "♥".repeat(Math.max(0, world.hp)) + "♡".repeat(Math.max(0, world.maxHp - world.hp));
    setText("fs-level", "PVP // ДУЕЛЬ");
    waveWrap?.classList.add("hidden");
    setText("fs-hp", `P1 ${hearts(left)} | P2 ${hearts(right)}`);
    setText("fs-time", formatPreciseTime(left.elapsed));
    setText("fs-score", String((left.score || 0) + (right.score || 0)));
    fsPvpExtra?.classList.remove("hidden");
    const leftPlayer = left.player || left.players?.[0] || null;
    const rightPlayer = right.player || right.players?.[0] || null;
    renderAbilityIndicator("fs-pvp-p1-ability", leftPlayer, "Q", "P1");
    renderAbilityIndicator("fs-pvp-p2-ability", rightPlayer, "L", "P2");
    renderEffectChips("fs-pvp-p1-effects", left);
    renderEffectChips("fs-pvp-p2-effects", right);
    renderComboWidget("fs-pvp-p1-combo", leftPlayer);
    renderComboWidget("fs-pvp-p2-combo", rightPlayer);
    renderAbilityIndicator("fs-ability", null);
    renderAbilityIndicator("fs-ability-p2", null);
    renderEffectChips("fs-effects", null);
    renderComboWidget("fs-combo", null);
  } else if (game.modeType === "waves") {
    fsPvpExtra?.classList.add("hidden");
    setText("fs-level", "WAVES");
    waveWrap?.classList.remove("hidden");
    setText("fs-wave", String(game.waves?.wave || 1));
    setText("fs-enemies", String(game.enemies?.length || 0));
    setText("fs-hp", "♥".repeat(Math.max(0, game.hp || 0)) + "♡".repeat(Math.max(0, (game.maxHp || 3) - (game.hp || 0))));
    setText("fs-time", formatElapsedClock(game.elapsedTime || 0));
    setText("fs-score", String(game.score || 0));
    const wPlayers = game.players || [];
    renderAbilityIndicator("fs-ability", wPlayers[0], "Q", wPlayers[1] ? "P1" : "");
    renderAbilityIndicator("fs-ability-p2", wPlayers[1], "L", "P2");
    renderEffectChips("fs-effects", game);
    renderComboWidget("fs-combo", typeof getComboOwnerPlayer === "function" ? getComboOwnerPlayer(game) : wPlayers[0]);
  } else {
    fsPvpExtra?.classList.add("hidden");
    setText("fs-level", `LVL ${String(game.level || state.selectedLevel || 1).padStart(2, "0")}`);
    waveWrap?.classList.add("hidden");
    setText("fs-hp", "♥".repeat(Math.max(0, game.hp || 0)) + "♡".repeat(Math.max(0, (game.maxHp || 3) - (game.hp || 0))));
    setText("fs-time", formatClock(game.timeLeft || 0));
    setText("fs-score", String(game.score || 0));
    const cPlayers = game.players || [];
    renderAbilityIndicator("fs-ability", cPlayers[0], "Q", cPlayers[1] ? "P1" : "");
    renderAbilityIndicator("fs-ability-p2", cPlayers[1], "L", "P2");
    renderEffectChips("fs-effects", game);
    renderComboWidget("fs-combo", typeof getComboOwnerPlayer === "function" ? getComboOwnerPlayer(game) : cPlayers[0]);
  }
  setText("fs-bombs", bombsValue);
  setText("fs-caffeine", `${state.profile?.caffeine ?? 0}/10`);
  const fsBuyButton = document.getElementById("btn-buy-bomb-fs");
  if (fsBuyButton) {
    const isWaves = game.modeType === "waves" && game.isRunning;
    fsBuyButton.classList.toggle("hidden", !isWaves);
    if (isWaves) {
      const matchBombs = Math.max(0, Number(game.bombsLeft ?? 0));
      fsBuyButton.textContent = `+1 💣 (${BOMB_SCORE_COST} очок)`;
      fsBuyButton.disabled = game.isPaused || matchBombs >= maxBombs || (game.score || 0) < BOMB_SCORE_COST;
    } else {
      fsBuyButton.disabled = true;
    }
  }
  const fsNextButton = document.getElementById("btn-fs-next-level");
  if (fsNextButton) {
    const canGoNext = game.modeType === "campaign" && !game.isRunning && game.matchFinished && game.result === "win" && game.level < 12;
    fsNextButton.classList.toggle("hidden", !canGoNext);
  }
  const fsRestartButton = document.getElementById("btn-fs-restart");
  if (fsRestartButton) {
    const canRestart = !game.isRunning && game.matchFinished && (game.modeType === "campaign" || game.modeType === "waves");
    fsRestartButton.classList.toggle("hidden", !canRestart);
  }
  const fsLevelsButton = document.getElementById("btn-fs-levels");
  if (fsLevelsButton) {
    const canGoLevels = game.modeType === "campaign" && (game.isPaused || (!game.isRunning && game.matchFinished));
    fsLevelsButton.classList.toggle("hidden", !canGoLevels);
  }
  const fsPauseButton = document.getElementById("btn-fs-pause");
  if (fsPauseButton) {
    fsPauseButton.disabled = !game.isRunning;
    fsPauseButton.textContent = game.isPaused ? "▶ ПРОДОВЖИТИ" : "⏸ ПАУЗА";
  }
  updatePvpHUD();
  updateFullscreenStruggleHUD();
}

function updateFullscreenStruggleHUD() {
  const panel = document.getElementById("fs-struggle-panel");
  if (!panel) return;
  const active = Boolean(game.isRunning && game.phase === "BOSS" && game.boss?.struggleActive);
  panel.classList.toggle("hidden", !active);
  const value = Math.max(0, Math.min(100, Number(game.boss?.struggleValue) || 0));
  const bar = document.getElementById("fs-struggle-bar");
  if (bar) bar.style.width = `${value}%`;
  const percent = document.getElementById("fs-struggle-percent");
  if (percent) percent.textContent = `${Math.round(value)}%`;
}

function updateArenaHP() {
  updateArenaHUD();
  updateFullscreenHUD();
  updateExtraLifeButton();
}

function updateExtraLifeButton() {
  const button = document.getElementById("btn-buy-hp");
  if (!button) return;
  const hardcore = isHardcoreProfile();
  const pvp = game.modeType === "pvp";
  button.title = hardcore ? "У режимі Хардкор завжди 1 HP!" : pvp ? "Екстра-життя недоступні у PvP" : "Купити +1 екстра-життя за 3 одиниці кофеїну";
  button.disabled = hardcore || pvp || !game.isRunning || !state.profile || Number(state.profile.caffeine) < 4 || game.hp >= game.maxHp;
}

function buyExtraLife() {
  if (!game.isRunning || !state.profile) {
    showToast("Екстра-життя можна придбати лише під час матчу.");
    return;
  }
  if (game.modeType === "pvp") {
    showToast("Екстра-життя недоступні у PvP (ДУЕЛЬ).");
    return;
  }
  if (isHardcoreProfile()) {
    showToast("У режимі Хардкор не можна купувати життя!");
    return;
  }
  if (Number(state.profile.caffeine) < 4) {
    showToast("Недостатньо кофеїну для екстра життя (потрібно мінімум 4/10)!");
    return;
  }
  if (game.hp >= game.maxHp) {
    showToast("Досягнуто ліміту екстра-життів (5 HP)!");
    return;
  }
  state.profile.caffeine -= 3;
  game.hp += 1;
  syncProfileProgress();
  updateHUD();
  renderProfile();
  updateArenaHP();
  showToast("Екстра життя! +1 HP (-3 кофеїну)");
}

function exitFullscreenIfActive(element) {
  if (!document.fullscreenElement) return;
  if (element && document.fullscreenElement !== element) return;
  document.exitFullscreen?.().catch(() => {});
}

function toggleAppFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => showToast("Не вдалося вийти з повноекранного режиму."));
    return;
  }
  const root = document.documentElement;
  const request = root?.requestFullscreen?.bind(root);
  if (!request) {
    showToast("Повноекранний режим не підтримується цим браузером.");
    return;
  }
  request().catch(() => showToast("Не вдалося відкрити повноекранний режим."));
}

function toggleArenaFullscreen() {
  toggleAppFullscreen();
}

function toggleHubFullscreen() {
  toggleAppFullscreen();
}

function updateFullscreenButton() {
  const isFs = Boolean(document.fullscreenElement);
  const profileOpen = Boolean(document.getElementById("section-profile")?.classList.contains("active"));
  const inHub = isFs && !profileOpen && state.activeStep === "step-hub";
  const inLevels = isFs && !profileOpen && state.activeStep === "step-level";
  const inArena = isFs && !profileOpen && state.activeStep === "step-arena";

  document.body.classList.toggle("is-app-fullscreen", isFs);

  const button = document.getElementById("btn-fullscreen");
  const wrapper = document.querySelector(".canvas-wrapper");
  wrapper?.classList.toggle("is-fullscreen", inArena);
  document.getElementById("canvas-fs-hud")?.classList.toggle("hidden", !inArena);
  if (button) {
    button.textContent = isFs ? "🗗 ЗВИЧАЙНИЙ ЕКРАН" : "⛶ НА ВЕСЬ ЕКРАН";
    button.setAttribute("aria-pressed", String(isFs));
  }

  const hubButton = document.getElementById("btn-hub-fullscreen");
  const hubWrapper = document.getElementById("hub-canvas-wrapper");
  hubWrapper?.classList.toggle("is-fullscreen", inHub);
  document.getElementById("hub-fs-hud")?.classList.toggle("hidden", !inHub);
  if (hubButton) {
    hubButton.textContent = isFs ? "🗗 ЗВИЧАЙНИЙ ЕКРАН" : "⛶ НА ВЕСЬ ЕКРАН";
    hubButton.setAttribute("aria-pressed", String(isFs));
  }

  document.getElementById("btn-level-fs-exit")?.classList.toggle("hidden", !inLevels);

  updateFullscreenHUD();
}

function renderEnemyGuide() {
  const grid = document.querySelector(".enemy-guide-grid");
  if (!grid) return;
  grid.innerHTML = ENEMY_GUIDE_DATA.map((enemy) => `
    <article class="enemy-guide-card">
      ${enemy.sprite
        ? `<img src="${enemy.sprite}" alt="${enemy.spriteAlt}" style="image-rendering: pixelated;" />`
        : `<span class="enemy-guide-badge${enemy.badgeClass ? ` enemy-guide-badge-${enemy.badgeClass}` : ""}">${enemy.badge || "AI"}</span>`}
      <div><h4>${enemy.name}</h4><p><b>Швидкість:</b> ${enemy.speed}</p><p>${enemy.description}</p>${enemy.projectileSprite ? `<img class="projectile-preview" src="${enemy.projectileSprite}" alt="${enemy.projectileAlt}" />` : ""}</div>
    </article>
  `).join("");
}

// ==========================================
// 4.1. ДІАЛОГИ SYSADMIN, МОДАЛКА ТА ХАБ
// ==========================================
function buildHubDialogueLines() {
  const profile = state.profile;
  const lines = [];
  const nickname = profile?.nickname || "кодер";
  const bombs = Math.max(0, Math.floor(Number(profile?.bombs) || 0));
  const maxBombs = getMaxBombs();
  const caffeine = Number(profile?.caffeine) || 5;

  lines.push(`Вітаю в хабі, ${nickname}! SysAdmin на зв'язку: тут твоя база перед рейдом.`);
  if (isHardcoreProfile(profile)) {
    lines.push("Hardcore активовано: 1 HP, життя не купуються, але очки ×1.5. Грай чисто, без зайвих вибухів під ногами.");
  }
  const abilitySpec = getAbilitySpec(profile);
  lines.push(`Спеціалізація ${abilitySpec.id}: активна ульта «${abilitySpec.name}» на [Q]${abilitySpec.hardcore ? " (1 заряд на рівень або хвилю)" : ` (перезарядка ${abilitySpec.cooldown} с)`}. Змінити спеціалізацію можна в профілі.`);
  if (caffeine <= 2) {
    lines.push("Кофеїн на нулі (≤2/10): швидкість падає, а сила кліку A/D слабшає. Купи каву за 30 токенів у Спорядженні.");
  }
  if (bombs <= 0) {
    lines.push("Бомб у тебе 0! Відкрий [E] Спорядження та купи +1 💣 за 25 токенів — інакше фаєрвол тебе переживе.");
  }
  lines.push("Двері підкажуть шлях: зелені «РІВНІ» — кампанія 1–12, блакитні «ХВИЛІ» — нескінченна оборона, помаранчеві «PVP (ДУЕЛЬ)» — лише для Duo.");
  lines.push("Порада: [E] біля столу відкриває Арсенал утиліт — перетягуй карти у слоти й прокачуй EMP-Бомбу до Lv.5.");
  lines.push("EMP-Бомба ставиться на F (P1/Solo) або M (P2). Вибух іде хрестом, ламає фаєрвол, а з Lv.3 пробиває firewall_1 наскрізь.");
  if (bombs > 0) {
    lines.push(`У тебе ${bombs}/${maxBombs} EMP-бомб. Власний вибух знімає 1 HP, якщо invuln-таймер не активний — тікай за ріг!`);
  }
  lines.push("У «ХВИЛЯХ» кожна 3-тя хвиля дає бонусну пачку токенів і бомб. Максимальна хвиля зберігається в профілі.");
  lines.push("DeepSeek стріляє плазмою за вектором руху — не стій на лінії вогню. Copilot не стріляє й не ламає блоки, але BFS веде його прямо до тебе.");
  lines.push("Не забувай про [01. РЕЖИМ]: у Solo двері PVP заблоковані, у Duo — відкривають двобій на двох однакових картах.");
  return lines;
}

function startHubDialogueTyping() {
  clearInterval(hubTypingInterval);
  const textEl = document.getElementById("hub-dialogue-text");
  if (textEl) textEl.textContent = "";
  let visible = 0;
  const fullText = hub.dialogue.fullText || "";
  if (!fullText) return;
  hubTypingInterval = window.setInterval(() => {
    const box = document.getElementById("hub-dialogue");
    if (!box || box.classList.contains("hidden") || !hub.dialogue.fullText) {
      clearInterval(hubTypingInterval);
      hubTypingInterval = null;
      return;
    }
    visible += 2;
    const slice = hub.dialogue.fullText.slice(0, visible);
    hub.dialogue.visibleText = slice;
    if (textEl) textEl.textContent = slice;
    if (visible >= hub.dialogue.fullText.length) {
      clearInterval(hubTypingInterval);
      hubTypingInterval = null;
    }
  }, 16);
}

function showNextHubDialogueLine() {
  const lines = buildHubDialogueLines();
  if (!lines.length) return;
  let nextIndex = (Number(hub.dialogue.index) + 1) % lines.length;
  if (lines.length > 1 && lines[nextIndex] === hub.dialogue.lineKey) {
    nextIndex = (nextIndex + 1) % lines.length;
  }
  hub.dialogue.index = nextIndex;
  const text = lines[nextIndex];
  hub.dialogue.lineKey = text;
  hub.dialogue.fullText = text;
  hub.dialogue.visibleText = "";
  document.getElementById("hub-dialogue")?.classList.remove("hidden");
  startHubDialogueTyping();
}

function hideHubDialogue() {
  clearInterval(hubTypingInterval);
  hubTypingInterval = null;
  document.getElementById("hub-dialogue")?.classList.add("hidden");
  const textEl = document.getElementById("hub-dialogue-text");
  if (textEl) textEl.textContent = "";
  hub.dialogue.fullText = "";
  hub.dialogue.visibleText = "";
}

function advanceHubDialogue() {
  if (!hub.nearNpc) return;
  const box = document.getElementById("hub-dialogue");
  if (!box || box.classList.contains("hidden")) return;
  showNextHubDialogueLine();
}

function onHubNpcProximityEnter() {
  if (!state.profile) return;
  if (!Number.isFinite(hub.dialogue.index)) hub.dialogue.index = -1;
  showNextHubDialogueLine();
}

function onHubNpcProximityLeave() {
  hideHubDialogue();
}

function onHubProximityLeave() {
  hideHubDialogue();
}

function setArchiveTab(tabId) {
  const tabs = ["story", "gameplay", "enemies"];
  const target = tabs.includes(tabId) ? tabId : "story";
  document.querySelectorAll("#modal-archive [data-archive-tab]").forEach((button) => {
    const active = button.dataset.archiveTab === target;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll("#modal-archive [data-archive-panel]").forEach((panel) => {
    panel.classList.toggle("hidden", panel.dataset.archivePanel !== target);
  });
}

function openArchiveModal() {
  if (!state.profile || state.activeStep !== "step-hub" || hub.modalOpen) return;
  hub.modalOpen = true;
  if (hub.running) stopHubLoop();
  setArchiveTab("story");
  const modal = document.getElementById("modal-archive");
  if (modal) modal.classList.remove("hidden");
  document.getElementById("btn-archive-close")?.focus();
}

function closeArchiveModal() {
  const modal = document.getElementById("modal-archive");
  if (!modal || modal.classList.contains("hidden")) return;
  modal.classList.add("hidden");
  hub.modalOpen = false;
  if (state.activeStep === "step-hub" && state.profile) {
    hub.nearArchive = false;
    hub.lockNoticeVisible = false;
    startHubLoop();
  }
}

function openHubRecordsModal() {
  if (!state.profile || state.activeStep !== "step-hub" || hub.modalOpen) return;
  hub.modalOpen = true;
  if (hub.running) stopHubLoop();
  renderLeaderboard();
  const modal = document.getElementById("hub-records-modal");
  if (modal) modal.classList.remove("hidden");
  document.getElementById("btn-hub-records-close")?.focus();
}

function closeHubRecordsModal() {
  const modal = document.getElementById("hub-records-modal");
  if (!modal || modal.classList.contains("hidden")) return;
  modal.classList.add("hidden");
  hub.modalOpen = false;
  if (state.activeStep === "step-hub" && state.profile) {
    hub.nearLeaderboard = false;
    hub.lockNoticeVisible = false;
    startHubLoop();
  }
}

function startCampaignLevel(level) {
  if (!state.profile) return;
  const unlocked = Math.max(1, Number(state.profile.unlockedLevel) || 1);
  if (!level || level > unlocked) {
    showToast("Рівень заблоковано! Спочатку пройдіть попередній рівень.");
    return;
  }
  state.selectedLevel = level;
  syncProfileProgress();
  goToStep("step-arena");
  startGame("campaign");
}

function startWaveMode() {
  if (!state.profile) return;
  goToStep("step-arena");
  startGame("waves");
}

function startPvpMode() {
  if (!state.profile) return;
  if (state.selectedMode !== "duo") {
    showToast("PVP (ДУЕЛЬ) доступний лише у режимі Duo!");
    return;
  }
  goToStep("step-arena");
  startGame("pvp");
}

function openHubPortal(portalId) {
  if (portalId === "levels") goToStep("step-level");
  else if (portalId === "waves") startWaveMode();
  else if (portalId === "pvp") {
    if (state.selectedMode !== "duo") {
      showToast("PVP (ДУЕЛЬ) доступний лише у режимі Duo. Поверніться до [01. РЕЖИМ].");
      return;
    }
    startPvpMode();
  }
}

function showPvpResult(winnerSide, reason, left, right) {
  const result = document.getElementById("pvp-result");
  if (!result) return;
  const title = document.getElementById("pvp-result-title");
  if (title) title.textContent = `ПЕРЕМОЖЕЦЬ: ${winnerSide === "left" ? "P1" : "P2"}!`;
  const reasonEl = document.getElementById("pvp-result-reason");
  if (reasonEl) {
    reasonEl.textContent = reason === "tokens"
      ? "Усі токени зібрано — швидкість вирішила двобій."
      : "Суперник втратив усі HP.";
  }
  const setTime = (id, world) => {
    const el = document.getElementById(id);
    if (!el || !world) return;
    const time = world.finishTime != null
      ? world.finishTime
      : world.resultTime != null ? world.resultTime : world.elapsed;
    el.textContent = formatPreciseTime(time);
  };
  setTime("pvp-result-time-p1", left);
  setTime("pvp-result-time-p2", right);
  result.classList.remove("hidden");
}

