// ==========================================
// 6.1. РЕЖИМ ХВИЛЬ
// ==========================================
function spawnWaveBonusTokens(count = 3) {
  const occupied = new Set([
    ...game.players.map((p) => `${p.col},${p.row}`),
    ...game.enemies.map((e) => `${e.col},${e.row}`),
    ...game.tokensList.map((t) => `${t.col},${t.row}`),
    ...game.bombs.map((b) => `${b.col},${b.row}`)
  ]);
  const candidates = [];
  for (let row = 1; row < GRID_ROWS - 1; row++) {
    for (let col = 1; col < GRID_COLS - 1; col++) {
      if (game.grid[row][col] === 0 && !occupied.has(`${col},${row}`)) candidates.push([col, row]);
    }
  }
  for (let i = 0; i < count && candidates.length; i++) {
    const pickIndex = Math.floor(Math.random() * candidates.length);
    const [col, row] = candidates.splice(pickIndex, 1)[0];
    game.tokensList.push({ col, row, type: "any" });
  }
}

let wavePickupSeq = 0;

function randomWavePickupInterval() {
  return WAVE_PICKUP_MIN_INTERVAL + Math.random() * (WAVE_PICKUP_MAX_INTERVAL - WAVE_PICKUP_MIN_INTERVAL);
}

function randomWavePickupLife() {
  return WAVE_PICKUP_MIN_LIFE + Math.random() * (WAVE_PICKUP_MAX_LIFE - WAVE_PICKUP_MIN_LIFE);
}

function getWavePickupCap() {
  const configured = Number(game.wavePickupCap) || WAVE_PICKUP_MAX_COUNT;
  return Math.min(WAVE_PICKUP_MAX_COUNT, Math.max(5, Math.floor(configured)));
}

function spawnWavePickup() {
  if (!Array.isArray(game.wavePickups)) game.wavePickups = [];
  if (game.wavePickups.length >= getWavePickupCap()) return null;

  const occupied = new Set([
    ...game.players.flatMap((p) => {
      const selfCol = Math.floor(p.x / TILE_SIZE);
      const selfRow = Math.floor(p.y / TILE_SIZE);
      return [`${p.col},${p.row}`, `${selfCol},${selfRow}`];
    }),
    ...game.enemies.flatMap((e) => [
      `${e.col},${e.row}`,
      ...(Number.isFinite(e.targetCol) && Number.isFinite(e.targetRow) ? [`${e.targetCol},${e.targetRow}`] : [])
    ]),
    ...(game.tokensList || []).map((t) => `${t.col},${t.row}`),
    ...(game.bombs || []).map((b) => `${b.col},${b.row}`),
    ...game.wavePickups.map((pickup) => `${pickup.col},${pickup.row}`),
    ...(game.explosions || []).flatMap((explosion) => explosion.cells.map((cell) => `${cell.col},${cell.row}`))
  ]);

  const candidates = [];
  for (let row = 1; row < GRID_ROWS - 1; row++) {
    for (let col = 1; col < GRID_COLS - 1; col++) {
      if (game.grid[row]?.[col] === 0 && !occupied.has(`${col},${row}`)) {
        candidates.push([col, row]);
      }
    }
  }
  if (!candidates.length) return null;

  const [col, row] = candidates[Math.floor(Math.random() * candidates.length)];
  const rare = Math.random() < WAVE_PICKUP_RARE_CHANCE;
  const value = rare ? 150 : (Math.random() < 0.5 ? 50 : 75);
  const color = rare ? "#fbbf24" : (value >= 75 ? "#00ff9d" : "#38bdf8");
  wavePickupSeq += 1;
  const pickup = {
    id: wavePickupSeq,
    col,
    row,
    x: (col + 0.5) * TILE_SIZE,
    y: (row + 0.5) * TILE_SIZE,
    rare,
    value,
    color,
    life: randomWavePickupLife(),
    maxLife: WAVE_PICKUP_MAX_LIFE
  };
  pickup.maxLife = pickup.life;
  game.wavePickups.push(pickup);
  return pickup;
}

function updateWavePickups(dt) {
  if (!Array.isArray(game.wavePickups)) game.wavePickups = [];
  if (!Array.isArray(game.wavePickupPopups)) game.wavePickupPopups = [];

  game.wavePickupPopups.forEach((popup) => {
    popup.life = Math.max(0, popup.life - dt);
  });
  game.wavePickupPopups = game.wavePickupPopups.filter((popup) => popup.life > 0);

  game.wavePickupTimer = Math.max(0, Number(game.wavePickupTimer) || 0) - dt;
  if (game.wavePickupTimer <= 0) {
    spawnWavePickup();
    game.wavePickupTimer = randomWavePickupInterval();
  }

  game.wavePickups.forEach((pickup) => {
    pickup.life -= dt;
  });
  game.wavePickups = game.wavePickups.filter((pickup) => pickup.life > 0);

  let scoreChanged = false;
  for (const pickup of [...game.wavePickups]) {
    const collector = game.players.find((player) =>
      !player.eliminated && Math.hypot(player.x - pickup.x, player.y - pickup.y) <= TILE_SIZE * 0.55);
    if (!collector) continue;
    const index = game.wavePickups.indexOf(pickup);
    if (index === -1) continue;
    game.wavePickups.splice(index, 1);
    const combo = incrementCombo(collector, game, 1, {
      x: pickup.x,
      y: pickup.y - TILE_SIZE * 0.25
    });
    const awarded = Math.round(pickup.value * combo.mult);
    addScore(game, awarded);
    scoreChanged = true;
    spawnParticles(pickup.x, pickup.y, pickup.color, pickup.rare ? 18 : 11, game);
    spawnParticles(pickup.x, pickup.y, "#e6fff4", pickup.rare ? 7 : 4, game);
    game.wavePickupPopups.push({
      x: pickup.x,
      y: pickup.y - TILE_SIZE * 0.25,
      text: `+${awarded}${combo.mult > 1 ? ` ×${combo.mult}` : ""}`,
      color: pickup.color,
      life: 1,
      maxLife: 1
    });
    if (typeof playPickupSound === "function") playPickupSound(Boolean(pickup.rare));
  }
  if (scoreChanged) {
    updateArenaHUD();
    updateFullscreenHUD();
  }
}

function drawWavePickups(world, now) {
  if (!Array.isArray(world.wavePickups) || world.wavePickups.length === 0) return;
  world.wavePickups.forEach((pickup) => {
    const blinking = pickup.life <= WAVE_PICKUP_BLINK_TIME && Math.floor(now / 130) % 2 === 0;
    const pulse = 1 + Math.sin(now / 170 + pickup.id * 1.7) * 0.09;
    const size = TILE_SIZE * (pickup.rare ? 0.5 : 0.42) * pulse;
    const cx = pickup.x;
    const cy = pickup.y;
    const diamond = (scale) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - size * 0.78 * scale);
      ctx.lineTo(cx + size * 0.58 * scale, cy);
      ctx.lineTo(cx, cy + size * 0.78 * scale);
      ctx.lineTo(cx - size * 0.58 * scale, cy);
      ctx.closePath();
    };

    const isRare = Boolean(pickup.rare || Number(pickup.value) >= 150);
    const spriteName = isRare ? "token_orange" : (Number(pickup.value) >= 75 ? "token_green" : "token_blue");
    const spriteSize = Math.round(TILE_SIZE * (isRare ? 0.68 : 0.58) * pulse);

    ctx.save();
    ctx.globalAlpha = blinking ? 0.32 : 1;
    ctx.imageSmoothingEnabled = false;
    drawSpriteOn(ctx, spriteName, Math.round(cx - spriteSize / 2), Math.round(cy - spriteSize / 2), spriteSize, spriteSize, () => {
      ctx.shadowColor = pickup.color;
      ctx.shadowBlur = pickup.rare ? 19 : 12;
      ctx.fillStyle = pickup.color;
      diamond(1);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = "#07111a";
      diamond(0.62);
      ctx.fill();
      ctx.fillStyle = pickup.rare ? "#fde68a" : "#e6fff4";
      const core = pickup.rare ? 5 : 4;
      ctx.fillRect(cx - core / 2, cy - core / 2, core, core);
      ctx.fillRect(cx - 2, cy - core - 3, 4, 3);
    });

    if (isRare) {
      ctx.globalAlpha = blinking ? 0.18 : 0.65;
      ctx.fillStyle = "#fde68a";
      const sparkle = Math.floor(now / 120 + pickup.id) % 2 === 0;
      if (sparkle) {
        ctx.fillRect(cx - size * 0.86, cy - 2, 4, 4);
        ctx.fillRect(cx + size * 0.78, cy - 6, 3, 3);
      }
    }
    ctx.restore();
  });
}

function drawWavePickupPopups() {
  if (!Array.isArray(game.wavePickupPopups)) return;
  game.wavePickupPopups.forEach((popup) => {
    const ratio = Math.max(0, Math.min(1, popup.life / popup.maxLife));
    const y = popup.y - (1 - ratio) * 34;
    ctx.save();
    ctx.globalAlpha = Math.min(1, popup.life * 2.2);
    ctx.font = "bold 15px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(7,11,14,0.92)";
    ctx.strokeText(popup.text, popup.x, y);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, popup.x, y);
    ctx.restore();
  });
}

function handleWaveCleared() {
  const waves = game.waves;
  if (!waves || !waves.active || waves.intermission > 0 || waves.waveBreakTimer > 0) return;
  const clearedWave = Math.max(1, waves.wave);
  waves.active = false;
  waves.intermission = 2.5;
  waves.waveBreakTimer = 2.5;
  waves.bannerTime = 2.5;

  const tokenReward = 10 + clearedWave * 5;
  const bonusBombs = clearedWave % 3 === 0 ? 2 : 1;
  if (state.profile) {
    state.tokens = (Number(state.tokens) || 0) + tokenReward;
    state.profile.bestWave = Math.max(Number(state.profile.bestWave) || 0, clearedWave);
    const maxBombs = getMaxBombs(getEmpBombLevelFromProfile());
    game.bombsLeft = Math.min(maxBombs, (Number(game.bombsLeft) || 0) + bonusBombs);
    waves.tokensEarned = (Number(waves.tokensEarned) || 0) + tokenReward;
    if (typeof checkWaveAchievements === "function") checkWaveAchievements(clearedWave);
    syncProfileProgress();
    saveAll();
    updateHUD();
    const bestWaveCard = document.getElementById("card-best-wave");
    if (bestWaveCard) bestWaveCard.textContent = String(state.profile.bestWave);
  }

  addScore(game, 100 * clearedWave);
  const bonusNote = clearedWave % 3 === 0 ? " + БОНУС-ПАЧКА ТОКЕНІВ" : "";
  waves.clearText = `ХВИЛЯ ${clearedWave} ОЧИЩЕНА! +${tokenReward} ТОКЕНІВ${bonusNote}`;
  waves.banner = waves.clearText;
  if (clearedWave % 3 === 0) spawnWaveBonusTokens(3);
  updateArenaHUD();
  updateFullscreenHUD();
}

function finalizeWaveRunRecord() {
  if (!state.profile || game.modeType !== "waves" || game.waveRunRecorded) return null;
  const reachedWave = Math.max(0, Math.floor(Number(game.waves?.wave) || 0));
  if (reachedWave < 1) return null;
  game.waveRunRecorded = true;
  const elapsedSeconds = Math.max(0, Math.floor(Number(game.elapsedTime ?? game.waves?.elapsedSeconds) || 0));
  const score = Math.max(0, Math.floor(Number(game.levelScore ?? game.score) || 0));
  state.profile.bestWave = Math.max(Number(state.profile.bestWave) || 0, reachedWave);
  const list = saveWaveRecord({
    nickname: state.profile.nickname,
    bestWave: reachedWave,
    bestScore: score,
    bestTime: elapsedSeconds,
    spec: state.profile.stack || "Frontend"
  });
  syncProfileProgress();
  saveAll();
  updateHUD();
  const bestWaveCard = document.getElementById("card-best-wave");
  if (bestWaveCard) bestWaveCard.textContent = String(state.profile.bestWave);
  if (typeof renderWaveLeaderboard === "function") renderWaveLeaderboard();
  return list;
}

function finishWaves() {
  if (game.matchFinished) return;
  game.matchFinished = true;
  game.result = "loss";
  game.phase = "IDLE";
  const reachedWave = Math.max(1, game.waves.wave);

  if (state.profile) {
    if (isHardcoreProfile()) {
      const bonus = Math.round(game.levelScore * 0.5);
      game.levelScore += bonus;
      game.score += bonus;
    }
    const bestWave = Math.max(reachedWave, Number(state.profile.bestWave) || 0);
    state.profile.bestWave = bestWave;
    state.profile.caffeine = Math.max(1, (Number(state.profile.caffeine) || 1) - 2);
    const nickname = state.profile.nickname.trim();
    const key = nickname.toLocaleLowerCase();
    const existing = state.leaderboard.find((row) => row.nickname?.toLocaleLowerCase() === key);
    const record = {
      nickname,
      levelsCompleted: existing?.levelsCompleted || 0,
      score: (existing?.score || 0) + game.levelScore,
      date: new Date().toLocaleDateString("uk-UA"),
      spec: state.profile.stack || "Frontend"
    };
    state.leaderboard = normalizeLeaderboard([
      ...state.leaderboard.filter((row) => row.nickname?.toLocaleLowerCase() !== key),
      record
    ]);
    game.resultSummary = {
      wave: reachedWave,
      bestWave,
      score: game.levelScore,
      tokens: Number(game.waves.tokensEarned) || 0
    };
  } else {
    game.resultSummary = {
      wave: reachedWave,
      bestWave: reachedWave,
      score: game.levelScore,
      tokens: Number(game.waves.tokensEarned) || 0
    };
  }

  finalizeWaveRunRecord();

  if (state.profile) {
    syncProfileProgress();
    saveAll();
    updateHUD();
    renderProfile();
    renderLeaderboard();
  }

  stopGame();

  const timeIndicator = document.getElementById("arena-result-time");
  const scoreIndicator = document.getElementById("arena-result-score");
  if (timeIndicator) timeIndicator.classList.remove("hidden");
  const timeValue = document.getElementById("arena-result-time-value");
  if (timeValue) timeValue.textContent = `Хвиля ${reachedWave}`;
  if (scoreIndicator) scoreIndicator.classList.remove("hidden");
  const scoreValue = document.getElementById("arena-result-score-value");
  if (scoreValue) scoreValue.textContent = `${game.levelScore} очк.`;
  document.getElementById("btn-next-level")?.classList.add("hidden");
  document.getElementById("btn-restart-level")?.classList.remove("hidden");
  updateFullscreenHUD();
  showToast(`Хвилі завершено! Макс. хвиля: ${game.resultSummary.bestWave}`);
  drawGame();
}

