// ---------- PvP-саботаж ----------
function getPvpOpponentWorld(world) {
  if (!game.pvp || !world || !world.side) return null;
  return world.side === "left" ? game.pvp.right : game.pvp.left;
}

function spawnSabotageGpt(victim) {
  if (!victim || !Array.isArray(victim.grid)) return false;
  const cols = getWorldCols(victim);
  const rows = getWorldRows(victim);
  const players = (victim.players || []).filter((player) => !player.eliminated);
  const occupied = new Set();
  (victim.enemies || []).forEach((enemy) => {
    occupied.add(`${enemy.col},${enemy.row}`);
    if (Number.isFinite(enemy.targetCol) && Number.isFinite(enemy.targetRow)) occupied.add(`${enemy.targetCol},${enemy.targetRow}`);
  });
  (victim.tokensList || []).forEach((token) => occupied.add(`${token.col},${token.row}`));
  (victim.bombs || []).forEach((bomb) => occupied.add(`${bomb.col},${bomb.row}`));
  (victim.wavePickups || []).forEach((pickup) => occupied.add(`${pickup.col},${pickup.row}`));
  (victim.codeDrops || []).forEach((drop) => occupied.add(`${drop.col},${drop.row}`));
  const candidates = [];
  for (let row = 1; row < rows - 1; row++) {
    for (let col = 1; col < cols - 1; col++) {
      if (victim.grid[row]?.[col] !== 0 || occupied.has(`${col},${row}`)) continue;
      if (players.some((player) => Math.floor(player.x / TILE_SIZE) === col && Math.floor(player.y / TILE_SIZE) === row)) continue;
      const minDist = players.length
        ? Math.min(...players.map((player) => Math.hypot(player.x - (col + 0.5) * TILE_SIZE, player.y - (row + 0.5) * TILE_SIZE)))
        : Infinity;
      if (minDist >= TILE_SIZE * SABOTAGE_GPT_MIN_DISTANCE) candidates.push({ col, row });
    }
  }
  if (!candidates.length) return false;
  const cell = candidates[Math.floor(Math.random() * candidates.length)];
  const enemy = buildEnemyObject("gpt", cell, { speed: 86 * 0.95, vx: 1, vy: 0, maxSpeed: 170 });
  victim.enemies.push(enemy);
  spawnParticles(enemy.x, enemy.y, "#f97316", 16, victim);
  return true;
}

function countReachableWalkable(world, startCol, startRow) {
  const rows = getWorldRows(world);
  const cols = getWorldCols(world);
  const seen = new Set([`${startCol},${startRow}`]);
  const queue = [[startCol, startRow]];
  for (let index = 0; index < queue.length; index++) {
    const [col, row] = queue[index];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = col + dx;
      const ny = row + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (world.grid[ny]?.[nx] !== 0) continue;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push([nx, ny]);
    }
  }
  return seen.size;
}

function placeSabotageFirewalls(victim) {
  if (!victim || !Array.isArray(victim.grid)) return false;
  const player = victim.player || victim.players?.[0];
  if (!player) return false;
  const pc = Math.floor(player.x / TILE_SIZE);
  const pr = Math.floor(player.y / TILE_SIZE);
  const cols = getWorldCols(victim);
  const rows = getWorldRows(victim);
  const blocked = new Set();
  (victim.players || []).forEach((pl) => {
    blocked.add(`${pl.col},${pl.row}`);
    blocked.add(`${Math.floor(pl.x / TILE_SIZE)},${Math.floor(pl.y / TILE_SIZE)}`);
  });
  (victim.enemies || []).forEach((enemy) => {
    blocked.add(`${enemy.col},${enemy.row}`);
    if (Number.isFinite(enemy.targetCol) && Number.isFinite(enemy.targetRow)) blocked.add(`${enemy.targetCol},${enemy.targetRow}`);
  });
  (victim.tokensList || []).forEach((token) => blocked.add(`${token.col},${token.row}`));
  (victim.wavePickups || []).forEach((pickup) => blocked.add(`${pickup.col},${pickup.row}`));
  (victim.bonusLoot || []).forEach((loot) => blocked.add(`${loot.col},${loot.row}`));
  (victim.codeDrops || []).forEach((drop) => blocked.add(`${drop.col},${drop.row}`));
  (victim.bombs || []).forEach((bomb) => blocked.add(`${bomb.col},${bomb.row}`));
  (victim.teleports || []).forEach((pair) => pair.cells.forEach((cell) => blocked.add(`${cell.col},${cell.row}`)));
  if (victim.decoy) blocked.add(`${victim.decoy.col},${victim.decoy.row}`);

  const candidates = [];
  for (let row = 1; row < rows - 1; row++) {
    for (let col = 1; col < cols - 1; col++) {
      const dist = Math.hypot(col - pc, row - pr);
      if (dist < 1 || dist > 2.05) continue;
      if (victim.grid[row]?.[col] !== 0 || blocked.has(`${col},${row}`)) continue;
      candidates.push({ col, row });
    }
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const placed = [];
  for (const cell of candidates) {
    if (placed.length >= SABOTAGE_FIREWALL_TRAPS) break;
    if (victim.grid[cell.row]?.[cell.col] !== 0) continue;
    const before = countReachableWalkable(victim, pc, pr);
    victim.grid[cell.row][cell.col] = 2;
    const after = countReachableWalkable(victim, pc, pr);
    if (after < before - 1) {
      victim.grid[cell.row][cell.col] = 0;
      continue;
    }
    placed.push(cell);
    spawnParticles((cell.col + 0.5) * TILE_SIZE, (cell.row + 0.5) * TILE_SIZE, getFirewallSparkColor(), 10, victim);
  }
  if (placed.length) {
    if (typeof playWallSound === "function") playWallSound();
    return true;
  }
  return false;
}

function triggerPvpSabotage(sourceWorld, reason = "") {
  if (!game.isRunning || game.isPaused || !game.pvp || game.pvp.finished) return null;
  if (!sourceWorld || !sourceWorld.side) return null;
  ensureWorldSystems(sourceWorld);
  if ((Number(sourceWorld.sabotageCooldown) || 0) > 0) return null;
  const victim = getPvpOpponentWorld(sourceWorld);
  if (!victim) return null;
  ensureWorldSystems(victim);
  sourceWorld.sabotageCooldown = SABOTAGE_COOLDOWN;
  const type = SABOTAGE_POOL[Math.floor(Math.random() * SABOTAGE_POOL.length)];
  const def = SABOTAGE_DEFS[type];
  let applied = false;
  if (type === "spawn_gpt") {
    applied = spawnSabotageGpt(victim);
  } else if (type === "kernel_panic") {
    victim.kernelPanicTimer = KERNEL_PANIC_DURATION;
    applied = true;
  } else if (type === "firewall_trap") {
    applied = placeSabotageFirewalls(victim);
  }
  pushWorldNotice(sourceWorld, "⚡ САБОТАЖ ВІДПРАВЛЕНО!", "#facc15", {
    x: (getWorldCols(sourceWorld) * TILE_SIZE) / 2,
    y: TILE_SIZE * 2.1,
    life: 1.5
  });
  pushWorldNotice(victim, `⚠ ДЕБАФ: ${def ? def.notice : type}`, "#f97316", {
    x: (getWorldCols(victim) * TILE_SIZE) / 2,
    y: TILE_SIZE * 2.1,
    life: 1.5
  });
  if (typeof playSabotageSound === "function") playSabotageSound();
  sourceWorld.sabotagesSent = (Number(sourceWorld.sabotagesSent) || 0) + 1;
  if (sourceWorld.sabotagesSent >= 3 && typeof unlockAchievement === "function") {
    unlockAchievement("pvp_ddos");
  }
  return { type, applied, victim };
}

// ==========================================
// 6.2. SPLIT-SCREEN PVP
// ==========================================
function finishPvp(winnerSide, reason) {
  const pvp = game.pvp;
  if (!pvp || pvp.finished) return;
  pvp.finished = true;
  pvp.winner = winnerSide;
  pvp.winnerReason = reason;
  game.matchFinished = true;
  game.result = winnerSide;

  const left = pvp.left;
  const right = pvp.right;
  const winner = winnerSide === "left" ? left : right;
  const loser = winnerSide === "left" ? right : left;
  winner.finished = reason === "tokens";
  winner.finishTime = winner.elapsed;
  winner.resultTime = winner.elapsed;
  loser.resultTime = loser.elapsed;

  game.isRunning = false;
  game.isPaused = false;
  if (game.rafId) cancelAnimationFrame(game.rafId);
  game.rafId = null;
  game.keys.clear();
  document.removeEventListener("keydown", handleGameKeyDown);
  document.removeEventListener("keyup", handleGameKeyUp);
  const pauseButton = document.getElementById("btn-pause-game");
  if (pauseButton) {
    pauseButton.disabled = true;
    pauseButton.textContent = "⏸ ПАУЗА";
  }
  updateExtraLifeButton();
  playVictorySound();
  if (typeof unlockAchievement === "function") unlockAchievement("pvp_win");
  showPvpResult(winnerSide, reason, left, right);
  if (left) left.kernelPanicTimer = 0;
  if (right) right.kernelPanicTimer = 0;
  if (typeof hidePvpSabotageUI === "function") hidePvpSabotageUI();
  updatePvpHUD();
  updateArenaHUD();
  updateFullscreenHUD();
  drawGame();
}

function updatePvp(dt) {
  const pvp = game.pvp;
  if (!pvp || pvp.finished) return;
  const worlds = [pvp.left, pvp.right];

  for (const world of worlds) {
    world.elapsed += dt;
    world.invulnTimer = Math.max(0, world.invulnTimer - dt);
    world.shakeTime = Math.max(0, (world.shakeTime || 0) - dt);
    updateWorldParticles(world, dt);
    updateWorldPlayerCooldowns(world, dt);
    updateComboTimers(world, dt);
    updatePlayerMovement(world, dt);
    if (updateWorldEffects(world, dt)) {
      if (pvp.finished || !game.isRunning) return;
    }
    if (!game.isRunning || pvp.finished) return;
    updateWorldBombs(world, dt);
    if (!game.isRunning || pvp.finished) return;
    if (updateWorldProjectiles(world, dt)) {
      if (pvp.finished || !game.isRunning) return;
    }
    if (updateWorldEnemies(world, dt)) {
      if (pvp.finished || !game.isRunning) return;
    }
  }

  if (pvp.finished) return;
  if (pvp.left.tokensList.length === 0) {
    finishPvp("left", "tokens");
    return;
  }
  if (pvp.right.tokensList.length === 0) {
    finishPvp("right", "tokens");
    return;
  }
  updatePvpHUD();
  updateArenaHUD();
  updateFullscreenHUD();
}

