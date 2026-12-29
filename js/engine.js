// ==========================================
// 5. ФІЗИКА РУХУ, ФАЄРВОЛ, БОМБИ, ХВИЛІ, PVP ТА ХАБ
// ==========================================
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const hubCanvas = document.getElementById("hub-canvas");
const hubCtx = hubCanvas.getContext("2d");
hubCtx.imageSmoothingEnabled = false;

function drawSpriteOn(targetCtx, name, x, y, w, h, fallback, tint = "none") {
  targetCtx.imageSmoothingEnabled = false;
  const img = SPRITES[name];
  if (img && img.complete && img.naturalWidth > 0) {
    if (tint !== "none") { targetCtx.save(); targetCtx.shadowColor = tint; targetCtx.shadowBlur = 12; }
    targetCtx.drawImage(img, x, y, w, h);
    if (tint !== "none") targetCtx.restore();
  } else if (fallback) fallback();
}

function drawSprite(name, x, y, w, h, fallback, tint = "none") {
  drawSpriteOn(ctx, name, x, y, w, h, fallback, tint);
}

function drawHeroSpriteOn(targetCtx, skinId, dir, x, y, w, h, fallback) {
  targetCtx.imageSmoothingEnabled = false;
  const safeSkin = typeof HERO_SKIN_STYLES !== "undefined" && HERO_SKIN_STYLES[skinId] ? skinId : "p1";
  const safeDir = ["up", "down", "left", "right"].includes(dir) ? dir : "down";
  const isReady = (key) => {
    const img = SPRITES[key];
    return Boolean(img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
  };
  const primaryKey = `${safeSkin}_${safeDir}`;
  const fallbackKey = `p1_${safeDir}`;
  const key = isReady(primaryKey) ? primaryKey : isReady(fallbackKey) ? fallbackKey : isReady("p1_down") ? "p1_down" : null;
  if (key) {
    targetCtx.drawImage(SPRITES[key], x, y, w, h);
  } else if (fallback) {
    fallback();
  }
}

function getFirewallSparkColor() {
  if (typeof getEquippedFirewallTheme === "function") return getEquippedFirewallTheme().spark;
  return "#38bdf8";
}

function getDirectionSuffix(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "up" : "down";
}

function addGameScore(points) {
  game.score += points;
  game.levelScore = game.score;
  const scoreEl = document.getElementById("arena-score");
  if (scoreEl) scoreEl.textContent = game.levelScore;
  updateFullscreenHUD();
}

function addScore(world, points) {
  if (world === game) addGameScore(points);
  else world.score += points;
}

function spawnParticles(x, y, color, count = 14, world = game) {
  if (!world.particles) world.particles = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 140;
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.6 + Math.random() * 0.4,
      color
    });
  }
}

function updateWorldParticles(world, dt) {
  if (!world.particles) return;
  world.particles.forEach((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  });
  world.particles = world.particles.filter((p) => p.life > 0);
}

function ensureWorldSystems(world) {
  if (!world) return world;
  if (!Array.isArray(world.codeDrops)) world.codeDrops = [];
  if (!Number.isFinite(Number(world.codeDropTimer))) world.codeDropTimer = randomCodeDropInterval();
  if (!Number.isFinite(Number(world.breakpointTimer))) world.breakpointTimer = 0;
  if (!Number.isFinite(Number(world.rateLimitTimer))) world.rateLimitTimer = 0;
  if (world.decoy === undefined) world.decoy = null;
  if (!Array.isArray(world.corruptedTiles)) world.corruptedTiles = [];
  if (!Array.isArray(world.voltageTiles)) world.voltageTiles = [];
  if (!Number.isFinite(Number(world.voltageClock))) world.voltageClock = 0;
  if (!Array.isArray(world.teleports)) world.teleports = [];
  if (!Number.isFinite(Number(world.sabotageCooldown))) world.sabotageCooldown = 0;
  if (!Number.isFinite(Number(world.kernelPanicTimer))) world.kernelPanicTimer = 0;
  if (!Array.isArray(world.notices)) world.notices = [];
  if (!Array.isArray(world.abilityRings)) world.abilityRings = [];
  if (!Array.isArray(world.abilityBeams)) world.abilityBeams = [];
  if (!Array.isArray(world.bonusLoot)) world.bonusLoot = [];
  if (!Array.isArray(world.wavePickups)) world.wavePickups = [];
  return world;
}

function getWorldCols(world) {
  return world?.grid?.[0]?.length || GRID_COLS;
}

function getWorldRows(world) {
  return world?.grid?.length || GRID_ROWS;
}

function pushWorldNotice(world, text, color = "#e6fff4", options = {}) {
  if (!world || !text) return;
  if (!Array.isArray(world.notices)) world.notices = [];
  const maxLife = options.maxLife ?? options.life ?? 0.9;
  world.notices.push({
    x: options.x ?? (getWorldCols(world) * TILE_SIZE) / 2,
    y: options.y ?? TILE_SIZE * 2.1,
    text,
    color,
    life: options.life ?? maxLife,
    maxLife,
    rise: options.rise ?? 22
  });
}

function drawWorldNotices(world) {
  if (!Array.isArray(world.notices) || !world.notices.length) return;
  world.notices.forEach((notice) => {
    const ratio = Math.max(0, Math.min(1, notice.life / (notice.maxLife || 1)));
    const y = notice.y - (1 - ratio) * (notice.rise ?? 22);
    ctx.save();
    ctx.globalAlpha = Math.min(1, notice.life * 2.4);
    ctx.font = "bold 14px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(7,11,14,0.92)";
    ctx.strokeText(notice.text, notice.x, y);
    ctx.fillStyle = notice.color;
    ctx.fillText(notice.text, notice.x, y);
    ctx.restore();
  });
}

function getActiveComboCount(player) {
  if (!player) return 0;
  return (Number(player.comboTimer) || 0) > 0 ? Math.max(0, Math.floor(Number(player.comboCount) || 0)) : 0;
}

function getComboOwnerPlayer(world) {
  if (!world) return null;
  if (world.player) return world.player;
  const players = Array.isArray(world.players) ? world.players : [];
  let best = players[0] || null;
  let bestCount = -1;
  for (const player of players) {
    const active = getActiveComboCount(player);
    if (active > bestCount) {
      bestCount = active;
      best = player;
    }
  }
  return best;
}

function resetWorldCombos(world) {
  if (!world || !Array.isArray(world.players)) return;
  world.players.forEach((player) => {
    player.comboCount = 0;
    player.comboTimer = 0;
    player.tokenStreak = 0;
  });
}

function incrementCombo(player, world, amount = 1, options = {}) {
  if (!player || amount <= 0) return { prevMult: 1, mult: 1, count: 0 };
  const activeBefore = getActiveComboCount(player);
  const prevMult = getComboMultiplier(activeBefore);
  const nextCount = activeBefore + Math.floor(amount);
  player.comboCount = nextCount;
  player.comboTimer = COMBO_TIMER;
  player.comboBest = Math.max(Number(player.comboBest) || 0, nextCount);
  const mult = getComboMultiplier(nextCount);
  if (!options.silent && mult > prevMult && mult >= 2) {
    pushWorldNotice(world, `COMBO ×${mult}!`, "#facc15", {
      x: options.x ?? player.x,
      y: (options.y ?? player.y - TILE_SIZE * 0.35) - TILE_SIZE * 0.35,
      life: 0.95
    });
    if (typeof playComboSound === "function") playComboSound(mult);
  }
  if (mult >= 4 && typeof unlockAchievement === "function") {
    unlockAchievement("combo_x4");
  }
  return { prevMult, mult, count: nextCount };
}

function updateComboTimers(world, dt) {
  if (!world || !Array.isArray(world.players)) return;
  world.players.forEach((player) => {
    if ((Number(player.comboTimer) || 0) > 0) {
      player.comboTimer = Math.max(0, player.comboTimer - dt);
      if (player.comboTimer === 0) player.comboCount = 0;
    } else if ((Number(player.comboCount) || 0) !== 0) {
      player.comboCount = 0;
    }
  });
}

function updateWorldPlayerCooldowns(world, dt) {
  if (!world || !Array.isArray(world.players)) return;
  world.players.forEach((player) => {
    player.abilityCooldown = Math.max(0, (Number(player.abilityCooldown) || 0) - dt);
    player.teleportCooldown = Math.max(0, (Number(player.teleportCooldown) || 0) - dt);
    player.projectileInvuln = Math.max(0, (Number(player.projectileInvuln) || 0) - dt);
    player.abilityReadyPulse = Math.max(0, (Number(player.abilityReadyPulse) || 0) - dt);
  });
}

// ---------- VPN-телепорти ----------
function getPortalAt(world, col, row) {
  if (!world || !Array.isArray(world.teleports)) return null;
  for (const pair of world.teleports) {
    if (!pair || !Array.isArray(pair.cells)) continue;
    for (let index = 0; index < pair.cells.length; index++) {
      const cell = pair.cells[index];
      if (cell.col === col && cell.row === row) {
        return { pair, index, cell, partner: pair.cells[1 - index] };
      }
    }
  }
  return null;
}

function handlePlayerTeleport(player, world) {
  if (!player || !world) return false;
  if ((Number(player.teleportCooldown) || 0) > 0) return false;
  const portal = getPortalAt(world, player.col, player.row);
  if (!portal || !portal.partner) return false;
  if (world.grid?.[portal.partner.row]?.[portal.partner.col] !== 0) return false;
  const fromX = player.x;
  const fromY = player.y;
  player.col = portal.partner.col;
  player.row = portal.partner.row;
  player.x = (player.col + 0.5) * TILE_SIZE;
  player.y = (player.row + 0.5) * TILE_SIZE;
  player.teleportCooldown = TELEPORT_PLAYER_COOLDOWN;
  spawnParticles(fromX, fromY, portal.pair.color || "#2dd4bf", 14, world);
  spawnParticles(player.x, player.y, portal.pair.color || "#2dd4bf", 14, world);
  if (typeof playTeleportSound === "function") playTeleportSound();
  world.vpnUses = (Number(world.vpnUses) || 0) + 1;
  if (world.vpnUses >= 5 && typeof unlockAchievement === "function") {
    unlockAchievement("vpn_runner");
  }
  return true;
}

function handleProjectileTeleport(projectile, world) {
  if (!projectile || !world) return false;
  if ((Number(projectile.teleportCooldown) || 0) > 0) return false;
  const col = Math.floor(projectile.x / TILE_SIZE);
  const row = Math.floor(projectile.y / TILE_SIZE);
  const portal = getPortalAt(world, col, row);
  if (!portal || !portal.partner) return false;
  if (world.grid?.[portal.partner.row]?.[portal.partner.col] !== 0) return false;
  const fromX = projectile.x;
  const fromY = projectile.y;
  projectile.x = (portal.partner.col + 0.5) * TILE_SIZE;
  projectile.y = (portal.partner.row + 0.5) * TILE_SIZE;
  projectile.teleportCooldown = TELEPORT_PROJECTILE_COOLDOWN;
  spawnParticles(fromX, fromY, portal.pair.color || "#a855f7", 8, world);
  spawnParticles(projectile.x, projectile.y, portal.pair.color || "#a855f7", 8, world);
  return true;
}

// ---------- Code Drops ----------
let codeDropSeq = 0;
let bonusLootSeq = 0;

function getWorldCodeDropCellOccupied(world, col, row) {
  const occupied = new Set();
  (world.players || []).forEach((player) => {
    occupied.add(`${player.col},${player.row}`);
    occupied.add(`${Math.floor(player.x / TILE_SIZE)},${Math.floor(player.y / TILE_SIZE)}`);
  });
  (world.enemies || []).forEach((enemy) => {
    occupied.add(`${enemy.col},${enemy.row}`);
    if (Number.isFinite(enemy.targetCol) && Number.isFinite(enemy.targetRow)) occupied.add(`${enemy.targetCol},${enemy.targetRow}`);
  });
  (world.tokensList || []).forEach((token) => occupied.add(`${token.col},${token.row}`));
  (world.bombs || []).forEach((bomb) => occupied.add(`${bomb.col},${bomb.row}`));
  (world.wavePickups || []).forEach((pickup) => occupied.add(`${pickup.col},${pickup.row}`));
  (world.codeDrops || []).forEach((drop) => occupied.add(`${drop.col},${drop.row}`));
  (world.bonusLoot || []).forEach((loot) => occupied.add(`${loot.col},${loot.row}`));
  (world.explosions || []).forEach((explosion) => explosion.cells.forEach((cell) => occupied.add(`${cell.col},${cell.row}`)));
  if (world.decoy) occupied.add(`${world.decoy.col},${world.decoy.row}`);
  return occupied.has(`${col},${row}`);
}

function spawnCodeDrop(world, forcedType = null, options = {}) {
  if (!world || !Array.isArray(world.grid) || !world.grid.length) return null;
  ensureWorldSystems(world);
  if (!options.ignoreCap && world.codeDrops.length >= CODE_DROP_MAX_ACTIVE) return null;
  const cols = getWorldCols(world);
  const rows = getWorldRows(world);
  const blockedExtra = new Set();
  (world.teleports || []).forEach((pair) => pair.cells.forEach((cell) => blockedExtra.add(`${cell.col},${cell.row}`)));
  (world.voltageTiles || []).forEach((tile) => blockedExtra.add(`${tile.col},${tile.row}`));
  const candidates = [];
  for (let row = 1; row < rows - 1; row++) {
    for (let col = 1; col < cols - 1; col++) {
      if (world.grid[row]?.[col] !== 0) continue;
      if (blockedExtra.has(`${col},${row}`)) continue;
      if (getWorldCodeDropCellOccupied(world, col, row)) continue;
      candidates.push([col, row]);
    }
  }
  if (!candidates.length) return null;
  const [col, row] = candidates[Math.floor(Math.random() * candidates.length)];
  const type = forcedType && CODE_DROP_DEFS[forcedType]
    ? forcedType
    : CODE_DROP_IDS[Math.floor(Math.random() * CODE_DROP_IDS.length)];
  codeDropSeq += 1;
  const drop = {
    id: codeDropSeq,
    type,
    col,
    row,
    x: (col + 0.5) * TILE_SIZE,
    y: (row + 0.5) * TILE_SIZE,
    life: CODE_DROP_LIFE,
    maxLife: CODE_DROP_LIFE
  };
  world.codeDrops.push(drop);
  return drop;
}

function applyCodeDrop(world, player, drop) {
  const def = CODE_DROP_DEFS[drop.type] || CODE_DROP_DEFS.breakpoint;
  if (drop.type === "breakpoint") {
    world.breakpointTimer = def.duration;
  } else if (drop.type === "duck") {
    world.decoy = {
      col: drop.col,
      row: drop.row,
      x: drop.x,
      y: drop.y,
      timer: def.duration,
      maxTimer: def.duration
    };
  } else if (drop.type === "ratelimit") {
    world.rateLimitTimer = def.duration;
  }
  spawnParticles(drop.x, drop.y, def.color, 18, world);
  spawnParticles(drop.x, drop.y, def.accent, 8, world);
  pushWorldNotice(world, `+ ${def.name.toUpperCase()} ${def.duration.toFixed(1)}s`, def.accent, {
    x: drop.x,
    y: drop.y - TILE_SIZE * 0.35,
    life: 1.35
  });
  if (player) incrementCombo(player, world, 1, { x: player.x, y: player.y - TILE_SIZE * 0.2, silent: true });
  if (typeof playCodeDropSound === "function") playCodeDropSound(drop.type);
}

function updateCodeDrops(world, dt) {
  ensureWorldSystems(world);
  world.codeDropTimer = Math.max(0, (Number(world.codeDropTimer) || 0) - dt);
  if (world.codeDropTimer <= 0) {
    if (world.codeDrops.length < CODE_DROP_MAX_ACTIVE) spawnCodeDrop(world);
    world.codeDropTimer = randomCodeDropInterval();
  }
  world.codeDrops.forEach((drop) => { drop.life -= dt; });
  world.codeDrops = world.codeDrops.filter((drop) => drop.life > 0);
  for (const drop of [...world.codeDrops]) {
    const collector = (world.players || []).find((player) =>
      !player.eliminated && Math.hypot(player.x - drop.x, player.y - drop.y) <= TILE_SIZE * 0.55);
    if (!collector) continue;
    const index = world.codeDrops.indexOf(drop);
    if (index === -1) continue;
    world.codeDrops.splice(index, 1);
    applyCodeDrop(world, collector, drop);
  }
}

// ---------- Зіпсовані тайли та струм ----------
function leaveCorruptedTile(world, enemy) {
  if (!world || !enemy) return;
  if (!Array.isArray(world.corruptedTiles)) world.corruptedTiles = [];
  const col = enemy.col;
  const row = enemy.row;
  if (world.grid?.[row]?.[col] !== 0) return;
  const existing = world.corruptedTiles.find((tile) => tile.col === col && tile.row === row);
  if (existing) {
    existing.timer = CORRUPTED_TILE_LIFE;
    existing.maxTimer = CORRUPTED_TILE_LIFE;
  } else {
    world.corruptedTiles.push({ col, row, timer: CORRUPTED_TILE_LIFE, maxTimer: CORRUPTED_TILE_LIFE });
    if (world.corruptedTiles.length > 48) world.corruptedTiles.shift();
  }
  const cx = (col + 0.5) * TILE_SIZE;
  const cy = (row + 0.5) * TILE_SIZE;
  spawnParticles(cx, cy, "#a855f7", 8, world);
  spawnParticles(cx, cy, "#22c55e", 4, world);
}

function isPlayerOnCorruptedTile(player, world) {
  if (!player || !world || !Array.isArray(world.corruptedTiles) || !world.corruptedTiles.length) return false;
  const col = Math.floor(player.x / TILE_SIZE);
  const row = Math.floor(player.y / TILE_SIZE);
  return world.corruptedTiles.some((tile) => tile.col === col && tile.row === row && tile.timer > 0);
}

function tryGlitchShift(world, enemy) {
  if (!world || !enemy) return false;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let i = dirs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
  }
  for (const [dx, dy] of dirs) {
    const midCol = enemy.col + dx;
    const midRow = enemy.row + dy;
    const destCol = enemy.col + dx * 2;
    const destRow = enemy.row + dy * 2;
    if (world.grid?.[midRow]?.[midCol] !== 0 || world.grid?.[destRow]?.[destCol] !== 0) continue;
    if (isEnemyCellOccupied(world, destCol, destRow, enemy)) continue;
    const destX = (destCol + 0.5) * TILE_SIZE;
    const destY = (destRow + 0.5) * TILE_SIZE;
    const tooCloseToPlayer = (world.players || []).some((player) =>
      !player.eliminated && Math.hypot(player.x - destX, player.y - destY) < TILE_SIZE * 1.5);
    if (tooCloseToPlayer) continue;
    const fromX = enemy.x;
    const fromY = enemy.y;
    enemy.col = destCol;
    enemy.row = destRow;
    enemy.x = destX;
    enemy.y = destY;
    enemy.targetCol = null;
    enemy.targetRow = null;
    enemy.blinkTimer = 0.55;
    spawnParticles(fromX, fromY, "#a855f7", 10, world);
    spawnParticles(fromX, fromY, "#22c55e", 5, world);
    spawnParticles(destX, destY, "#a855f7", 10, world);
    spawnParticles(destX, destY, "#22c55e", 5, world);
    return true;
  }
  return false;
}

function getVoltagePhase(voltageClock) {
  const time = ((Number(voltageClock) || 0) % VOLTAGE_PERIOD + VOLTAGE_PERIOD) % VOLTAGE_PERIOD;
  if (time >= VOLTAGE_ACTIVE_START) return "active";
  if (time >= VOLTAGE_WARNING_START) return "warning";
  return "inactive";
}

function isVoltageCellActive(world, col, row) {
  if (!world || !Array.isArray(world.voltageTiles) || !world.voltageTiles.length) return false;
  if (getVoltagePhase(world.voltageClock) !== "active") return false;
  return world.voltageTiles.some((tile) => tile.col === col && tile.row === row);
}

function awardEnemyKill(world, enemy, options = {}) {
  const baseByType = { deepseek: 140, copilot: 110, glitch: 120, scraper: 130, gpt: 80 };
  const base = baseByType[enemy.type] || 80;
  const comboPlayer = options.comboPlayer || getComboOwnerPlayer(world);
  const mult = options.multiplier ?? getComboMultiplier(getActiveComboCount(comboPlayer));
  const points = Math.round(base * mult) + (options.bonusScore ? 25 : 0);
  addScore(world, points);
  const color = enemy.type === "deepseek" ? "#d946ef"
    : enemy.type === "glitch" ? "#a855f7"
      : enemy.type === "scraper" ? "#fbbf24"
        : "#f97316";
  spawnParticles(enemy.x, enemy.y, color, 22, world);
  if (enemy.type === "glitch") spawnParticles(enemy.x, enemy.y, "#22c55e", 8, world);
  if (enemy.type === "scraper") {
    spawnParticles(enemy.x, enemy.y, "#fde68a", 10, world);
    if (options.byBomb || options.bySudo) handleScraperLoot(world, enemy);
  }
  if (mult > 1) {
    pushWorldNotice(world, `+${points} ×${mult}`, "#facc15", {
      x: enemy.x,
      y: enemy.y - TILE_SIZE * 0.3,
      life: 0.75
    });
  }
  return points;
}

function updateVoltageTiles(world) {
  if (!world || !Array.isArray(world.voltageTiles) || !world.voltageTiles.length) return false;
  if (getVoltagePhase(world.voltageClock) !== "active") return false;
  const killed = [];
  const survivors = [];
  for (const enemy of world.enemies || []) {
    const col = Math.floor(enemy.x / TILE_SIZE);
    const row = Math.floor(enemy.y / TILE_SIZE);
    if (isVoltageCellActive(world, col, row)) {
      killed.push(enemy);
      const cx = (col + 0.5) * TILE_SIZE;
      const cy = (row + 0.5) * TILE_SIZE;
      spawnParticles(cx, cy, "#67e8f9", 16, world);
      spawnParticles(cx, cy, "#e0f2fe", 8, world);
    } else {
      survivors.push(enemy);
    }
  }
  if (killed.length) {
    world.enemies = survivors;
    const owner = getComboOwnerPlayer(world);
    killed.forEach((enemy) => awardEnemyKill(world, enemy, { comboPlayer: owner, source: "voltage" }));
    if (typeof unlockAchievement === "function") unlockAchievement("voltage_kill");
  }
  for (const player of world.players || []) {
    if (player.eliminated) continue;
    if ((Number(world.invulnTimer) || 0) > 0) continue;
    const col = Math.floor(player.x / TILE_SIZE);
    const row = Math.floor(player.y / TILE_SIZE);
    if (!isVoltageCellActive(world, col, row)) continue;
    if (typeof adminState !== "undefined" && adminState.godMode) continue;
    const nextHp = Math.max(0, world.hp - 1);
    spawnParticles(player.x, player.y, "#67e8f9", 16, world);
    if (typeof playVoltageSound === "function") playVoltageSound();
    if (applyDamageToWorld(world, player, "#67e8f9", `Удар струмом! HP: ${nextHp}/${world.maxHp}`, { respawn: false })) {
      return true;
    }
    break;
  }
  return false;
}

// ---------- Здобич Scraper ----------
function getWorldBombCapacity(world) {
  return getMaxBombs(getEmpBombLevelFromProfile());
}

function getWorldBombsAvailable(world) {
  if (!world) return 0;
  if (world.side) return Math.max(0, Number(world.bombsLeft) || 0);
  if (world === game && game.modeType === "waves") return Math.max(0, Number(game.bombsLeft) || 0);
  if (world === game && game.modeType === "campaign") {
    return Math.max(0, Math.floor(Number(state.profile?.bombs ?? game.bombsLeft) || 0));
  }
  return Math.max(0, Number(world.bombsLeft) || 0);
}

function addFreeBombCharge(world) {
  const maxBombs = getWorldBombCapacity(world);
  if (world.side) {
    if ((Number(world.bombsLeft) || 0) >= (Number(world.bombsMax) || maxBombs)) return false;
    world.bombsLeft = Math.min(Number(world.bombsMax) || maxBombs, (Number(world.bombsLeft) || 0) + 1);
    return true;
  }
  if (world === game && game.modeType === "waves") {
    if ((Number(game.bombsLeft) || 0) >= maxBombs) return false;
    game.bombsLeft = Math.min(maxBombs, (Number(game.bombsLeft) || 0) + 1);
    return true;
  }
  if (state.profile) {
    const current = Math.max(0, Math.floor(Number(state.profile.bombs) || 0));
    if (current >= maxBombs) return false;
    state.profile.bombs = current + 1;
    if (world === game) game.bombsLeft = state.profile.bombs;
    syncProfileProgress();
    saveData("profile", state.profile);
    saveData("savedProfiles", state.savedProfiles);
    updateHUD();
    return true;
  }
  if ((Number(game.bombsLeft) || 0) >= maxBombs) return false;
  game.bombsLeft = Math.min(maxBombs, (Number(game.bombsLeft) || 0) + 1);
  return true;
}

function handleScraperLoot(world, enemy) {
  if (!world || !enemy) return;
  ensureWorldSystems(world);
  if (typeof unlockAchievement === "function") unlockAchievement("scraper_hunter");
  const value = SCRAPER_LOOT_VALUES[Math.floor(Math.random() * SCRAPER_LOOT_VALUES.length)];
  const col = enemy.col;
  const row = enemy.row;
  const x = enemy.x;
  const y = enemy.y;
  bonusLootSeq += 1;
  world.bonusLoot.push({
    id: bonusLootSeq,
    kind: "score",
    value,
    col,
    row,
    x,
    y,
    life: SCRAPER_LOOT_LIFE,
    maxLife: SCRAPER_LOOT_LIFE,
    color: "#fbbf24"
  });
  spawnParticles(x, y, "#fbbf24", 18, world);
  spawnParticles(x, y, "#fde68a", 2, world);
  pushWorldNotice(world, `SCRAPER LOOT +${value}!`, "#fde68a", { x, y: y - TILE_SIZE * 0.4, life: 1.2 });
  const bombsNow = getWorldBombsAvailable(world);
  const maxBombs = getWorldBombCapacity(world);
  if (bombsNow < maxBombs && Math.random() < SCRAPER_FREE_BOMB_CHANCE) {
    bonusLootSeq += 1;
    world.bonusLoot.push({
      id: bonusLootSeq,
      kind: "bomb",
      col,
      row,
      x,
      y,
      life: SCRAPER_LOOT_LIFE,
      maxLife: SCRAPER_LOOT_LIFE,
      color: "#f97316"
    });
    if (typeof playBombPlaceSound === "function") playBombPlaceSound();
  }
}

function updateBonusLoot(world, dt) {
  if (!world || !Array.isArray(world.bonusLoot) || !world.bonusLoot.length) return;
  world.bonusLoot.forEach((loot) => { loot.life -= dt; });
  world.bonusLoot = world.bonusLoot.filter((loot) => loot.life > 0);
  let changed = false;
  for (const loot of [...world.bonusLoot]) {
    const collector = (world.players || []).find((player) =>
      !player.eliminated && Math.hypot(player.x - loot.x, player.y - loot.y) <= TILE_SIZE * 0.55);
    if (!collector) continue;
    const index = world.bonusLoot.indexOf(loot);
    if (index === -1) continue;
    if (loot.kind === "bomb") {
      if (!addFreeBombCharge(world)) continue;
      world.bonusLoot.splice(index, 1);
      spawnParticles(loot.x, loot.y, "#f97316", 12, world);
      pushWorldNotice(world, "+1 💣 БЕЗКОШТОВНО!", "#fdba74", { x: loot.x, y: loot.y - TILE_SIZE * 0.35, life: 1.1 });
      if (typeof playPickupSound === "function") playPickupSound(false);
      changed = true;
      continue;
    }
    world.bonusLoot.splice(index, 1);
    const combo = incrementCombo(collector, world, 1, { x: loot.x, y: loot.y - TILE_SIZE * 0.25 });
    const mult = combo.mult;
    const awarded = Math.round((Number(loot.value) || 150) * mult);
    addScore(world, awarded);
    spawnParticles(loot.x, loot.y, "#fbbf24", 20, world);
    spawnParticles(loot.x, loot.y, "#fde68a", 8, world);
    pushWorldNotice(world, `+${awarded}${mult > 1 ? ` ×${mult}` : ""}`, "#fde68a", {
      x: loot.x,
      y: loot.y - TILE_SIZE * 0.55,
      life: 1
    });
    if (typeof playPickupSound === "function") playPickupSound(true);
    changed = true;
  }
  if (changed) {
    updateArenaHUD();
    updatePvpHUD();
    updateFullscreenHUD();
  }
}

function updateWorldEffects(world, dt) {
  if (!world) return false;
  ensureWorldSystems(world);
  world.breakpointTimer = Math.max(0, (Number(world.breakpointTimer) || 0) - dt);
  world.rateLimitTimer = Math.max(0, (Number(world.rateLimitTimer) || 0) - dt);
  world.kernelPanicTimer = Math.max(0, (Number(world.kernelPanicTimer) || 0) - dt);
  world.sabotageCooldown = Math.max(0, (Number(world.sabotageCooldown) || 0) - dt);
  if (world.decoy) {
    world.decoy.timer = Math.max(0, (Number(world.decoy.timer) || 0) - dt);
    if (world.decoy.timer <= 0) world.decoy = null;
  }
  world.corruptedTiles.forEach((tile) => { tile.timer -= dt; });
  world.corruptedTiles = world.corruptedTiles.filter((tile) => tile.timer > 0);
  world.abilityRings.forEach((ring) => { ring.life -= dt; });
  world.abilityRings = world.abilityRings.filter((ring) => ring.life > 0);
  world.abilityBeams.forEach((beam) => { beam.life -= dt; });
  world.abilityBeams = world.abilityBeams.filter((beam) => beam.life > 0);
  (world.players || []).forEach((player) => {
    if (player.dashTrail) {
      player.dashTrail.life -= dt;
      if (player.dashTrail.life <= 0) player.dashTrail = null;
    }
  });
  world.notices.forEach((notice) => { notice.life -= dt; });
  world.notices = world.notices.filter((notice) => notice.life > 0);

  updateCodeDrops(world, dt);
  updateBonusLoot(world, dt);
  world.voltageClock = (Number(world.voltageClock) || 0) + dt;
  if (updateVoltageTiles(world)) return true;
  return false;
}

// ---------- Активні здібності (Q / L) ----------
function getPlayerAbilityWorldSide(player) {
  if (!player) return null;
  if (player.labelSide) return player.labelSide;
  return player.id === 2 ? "right" : "left";
}

function isAbilityReady(player, spec = getAbilitySpec()) {
  if (!player) return false;
  if (spec.hardcore) return (Number(player.abilityCharges) || 0) > 0;
  return (Number(player.abilityCooldown) || 0) <= 0;
}

function triggerAbility(world, player) {
  if (!world || !player || !game.isRunning || game.isPaused) return false;
  if (game.phase !== "COLLECT") return false;
  const spec = getAbilitySpec();
  if (!isAbilityReady(player, spec)) return false;
  if (player.eliminated) return false;
  let used = false;
  if (spec.id === "Frontend") used = executeFrontendDash(world, player);
  else if (spec.id === "Backend") used = executeBackendRollback(world, player);
  else if (spec.id === "Fullstack") used = executeFullstackPulse(world, player);
  else if (spec.id === "Hardcore") used = executeHardcoreKill(world, player);
  if (!used) return false;
  if (spec.hardcore) {
    player.abilityCharges = Math.max(0, (Number(player.abilityCharges) || 0) - 1);
  } else {
    player.abilityCooldown = spec.cooldown;
  }
  player.abilityReadyPulse = 0.35;
  if (typeof playAbilitySound === "function") playAbilitySound(spec.id.toLowerCase());
  updateArenaHUD();
  updatePvpHUD();
  updateFullscreenHUD();
  return true;
}

function executeFrontendDash(world, player) {
  const vectors = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  let [dx, dy] = vectors[player.facingDir] || [Math.sign(player.dirX) || 1, Math.sign(player.dirY) || 0];
  if (Math.abs(dx) + Math.abs(dy) !== 1) { dx = 1; dy = 0; }
  const cols = getWorldCols(world);
  const rows = getWorldRows(world);
  const startX = player.x;
  const startY = player.y;
  let startCol = player.col;
  let startRow = player.row;
  let moved = 0;
  for (let step = 0; step < 2; step++) {
    const nextCol = player.col + dx;
    const nextRow = player.row + dy;
    if (nextCol <= 0 || nextRow <= 0 || nextCol >= cols - 1 || nextRow >= rows - 1) break;
    if (world.grid?.[nextRow]?.[nextCol] !== 0) break;
    player.col = nextCol;
    player.row = nextRow;
    player.x = (nextCol + 0.5) * TILE_SIZE;
    player.y = (nextRow + 0.5) * TILE_SIZE;
    moved++;
    spawnParticles(player.x, player.y, "#38bdf8", 10, world);
    spawnParticles(player.x, player.y, "#e879f9", 6, world);
    collectPlayerToken(player, world);
    if (world === game && game.phase !== "COLLECT") break;
  }
  if (!moved) return false;
  player.dirX = 0;
  player.dirY = 0;
  player.projectileInvuln = Math.max(Number(player.projectileInvuln) || 0, 0.35);
  player.dashTrail = {
    x1: startX,
    y1: startY,
    x2: player.x,
    y2: player.y,
    life: 0.34,
    maxLife: 0.34
  };
  pushWorldNotice(world, "CSS DASH!", "#7dd3fc", { x: player.x, y: player.y - TILE_SIZE * 0.4, life: 0.75 });
  if (world === game && game.phase === "COLLECT") handlePlayerTeleport(player, world);
  void startCol;
  void startRow;
  return true;
}

function executeBackendRollback(world, player) {
  let acted = false;
  const candidates = (world.enemies || []).filter((enemy) => {
    const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    return dist <= TILE_SIZE * 3.05 && enemy.type !== "claude";
  });
  candidates.sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
  const target = candidates[0];
  if (target) {
    let dx = target.col - player.col;
    let dy = target.row - player.row;
    if (dx === 0 && dy === 0) {
      const vectors = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      [dx, dy] = vectors[player.facingDir] || [1, 0];
    }
    if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) { dx = Math.sign(dx); dy = 0; }
    else if (dy !== 0) { dx = 0; dy = Math.sign(dy); }
    else { dx = 1; dy = 0; }
    const cols = getWorldCols(world);
    const rows = getWorldRows(world);
    let pushed = 0;
    const fromX = target.x;
    const fromY = target.y;
    for (let step = 0; step < 2; step++) {
      const nextCol = target.col + dx;
      const nextRow = target.row + dy;
      if (nextCol <= 0 || nextRow <= 0 || nextCol >= cols - 1 || nextRow >= rows - 1) break;
      if (world.grid?.[nextRow]?.[nextCol] !== 0) break;
      if (isEnemyCellOccupied(world, nextCol, nextRow, target)) break;
      if ((world.players || []).some((pl) => pl.col === nextCol && pl.row === nextRow)) break;
      target.col = nextCol;
      target.row = nextRow;
      target.x = (nextCol + 0.5) * TILE_SIZE;
      target.y = (nextRow + 0.5) * TILE_SIZE;
      pushed++;
    }
    if (pushed) {
      target.targetCol = null;
      target.targetRow = null;
      spawnParticles(fromX, fromY, "#22c55e", 12, world);
      spawnParticles(target.x, target.y, "#38bdf8", 12, world);
      pushWorldNotice(world, "SQL ROLLBACK!", "#22c55e", { x: target.x, y: target.y - TILE_SIZE * 0.35, life: 0.8 });
      acted = true;
    }
  }
  const vectors = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const [fx, fy] = vectors[player.facingDir] || [Math.sign(player.dirX) || 1, Math.sign(player.dirY) || 0];
  if (Math.abs(fx) + Math.abs(fy) === 1) {
    const fcol = player.col + fx;
    const frow = player.row + fy;
    if (world.grid?.[frow]?.[fcol] === 2) {
      world.grid[frow][fcol] = 0;
      spawnParticles((fcol + 0.5) * TILE_SIZE, (frow + 0.5) * TILE_SIZE, getFirewallSparkColor(), 14, world);
      spawnParticles((fcol + 0.5) * TILE_SIZE, (frow + 0.5) * TILE_SIZE, "#22c55e", 8, world);
      addScore(world, 25);
      if (typeof playWallSound === "function") playWallSound();
      acted = true;
    }
  }
  return acted;
}

function executeFullstackPulse(world, player) {
  const radius = TILE_SIZE * 2;
  const beforeProjectiles = (world.projectiles || []).length;
  world.projectiles = (world.projectiles || []).filter((projectile) => {
    if (Math.hypot(projectile.x - player.x, projectile.y - player.y) > radius + projectile.radius) return true;
    spawnParticles(projectile.x, projectile.y, "#38bdf8", 10, world);
    spawnParticles(projectile.x, projectile.y, "#e0f2fe", 4, world);
    return false;
  });
  const cols = getWorldCols(world);
  const rows = getWorldRows(world);
  (world.enemies || []).forEach((enemy) => {
    const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (dist > radius + TILE_SIZE * 0.25 || dist === 0) return;
    let dx = Math.sign(enemy.x - player.x);
    let dy = Math.sign(enemy.y - player.y);
    if (Math.abs(enemy.x - player.x) > Math.abs(enemy.y - player.y)) dy = 0;
    else dx = 0;
    if (dx === 0 && dy === 0) return;
    const nextCol = enemy.col + dx;
    const nextRow = enemy.row + dy;
    if (nextCol <= 0 || nextRow <= 0 || nextCol >= cols - 1 || nextRow >= rows - 1) return;
    if (world.grid?.[nextRow]?.[nextCol] !== 0) return;
    if (isEnemyCellOccupied(world, nextCol, nextRow, enemy)) return;
    enemy.col = nextCol;
    enemy.row = nextRow;
    enemy.x = (nextCol + 0.5) * TILE_SIZE;
    enemy.y = (nextRow + 0.5) * TILE_SIZE;
    enemy.targetCol = null;
    enemy.targetRow = null;
    spawnParticles(enemy.x, enemy.y, "#38bdf8", 8, world);
  });
  world.abilityRings.push({
    x: player.x,
    y: player.y,
    radius: 0,
    maxRadius: radius,
    life: 0.45,
    maxLife: 0.45,
    color: "#38bdf8"
  });
  spawnParticles(player.x, player.y, "#38bdf8", 20, world);
  spawnParticles(player.x, player.y, "#e879f9", 10, world);
  pushWorldNotice(world, "CI/CD PULSE!", "#7dd3fc", { x: player.x, y: player.y - TILE_SIZE * 0.4, life: 0.85 });
  void beforeProjectiles;
  return true;
}

function executeHardcoreKill(world, player) {
  const candidates = (world.enemies || []).filter((enemy) => enemy.type !== "claude" && enemy.name !== "Claude");
  if (!candidates.length) return false;
  candidates.sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
  const target = candidates[0];
  const index = world.enemies.indexOf(target);
  if (index === -1) return false;
  world.enemies.splice(index, 1);
  world.abilityBeams.push({
    x1: player.x,
    y1: player.y,
    x2: target.x,
    y2: target.y,
    life: 0.38,
    maxLife: 0.38,
    color: "#ff2d55"
  });
  spawnParticles(target.x, target.y, "#ff2d55", 26, world);
  spawnParticles(target.x, target.y, "#22c55e", 12, world);
  spawnParticles(target.x, target.y, "#e2e8f0", 8, world);
  pushWorldNotice(world, `sudo kill -9 ${target.name || "BUG"}`, "#ff5a72", {
    x: target.x,
    y: target.y - TILE_SIZE * 0.4,
    life: 1.1
  });
  const awarded = awardEnemyKill(world, target, {
    comboPlayer: player,
    bySudo: true,
    allowScraperLoot: true
  });
  void awarded;
  return true;
}

function resetHardcoreAbilityForWave() {
  const spec = getAbilitySpec();
  if (!spec.hardcore) return;
  (game.players || []).forEach((player) => {
    player.abilityCooldown = 0;
    player.abilityMaxCharges = 1;
    player.abilityCharges = 1;
  });
}

// BFS шукає найкоротший вільний шлях; переслідувачі переходять на випадковий крок, якщо проходу немає.
function findChaseStep(world, enemy, targets) {
  let bestFirst = null;
  let bestDistance = Infinity;
  for (const target of targets) {
    const queue = [[enemy.col, enemy.row, null, 0]];
    const seen = new Set([`${enemy.col},${enemy.row}`]);
    for (let index = 0; index < queue.length; index++) {
      const [col, row, first, distance] = queue[index];
      if (col === target.col && row === target.row) {
        if (distance < bestDistance && first) { bestDistance = distance; bestFirst = first; }
        break;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = col + dx, ny = row + dy;
        const tile = world.grid[ny]?.[nx];
        if (tile === undefined || tile !== 0 || isEnemyCellOccupied(world, nx, ny, enemy)) continue;
        const key = `${nx},${ny}`;
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push([nx, ny, first || [dx, dy], distance + 1]);
      }
    }
  }
  return bestFirst;
}

function isEnemyCellOccupied(world, col, row, self) {
  return world.enemies.some((other) => other !== self && (
    (other.col === col && other.row === row) || (other.targetCol === col && other.targetRow === row)
  ));
}

// facingDir визначає напрямок ланцюгового будівництва або руйнування фаєрволу.
function toggleFirewallLine(player, world = game) {
  if (!player) return;
  const centerX = Math.round(player.x);
  const centerY = Math.round(player.y);
  const gx = Math.floor(centerX / TILE_SIZE);
  const gy = Math.floor(centerY / TILE_SIZE);
  const vectors = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const [dx, dy] = vectors[player.facingDir] || [Math.sign(player.dirX), Math.sign(player.dirY)];
  if (Math.abs(dx) + Math.abs(dy) !== 1) return;

  const inBounds = (x, y) => x > 0 && x < GRID_COLS - 1 && y > 0 && y < GRID_ROWS - 1;
  const isServerWall = (x, y) => !inBounds(x, y) || world.grid[y]?.[x] === 1;
  const hasFirewall = (x, y) => world.grid[y]?.[x] === 2;
  const isOccupied = (x, y) => world.players.some((other) =>
    Math.floor(Math.round(other.x) / TILE_SIZE) === x && Math.floor(Math.round(other.y) / TILE_SIZE) === y
  ) || world.enemies.some((enemy) =>
    (enemy.col === x && enemy.row === y) || (enemy.targetCol === x && enemy.targetRow === y)
  );

  let cx = gx + dx;
  let cy = gy + dy;
  if (!inBounds(cx, cy) || isServerWall(cx, cy)) return;

  if (hasFirewall(cx, cy)) {
    let removed = 0;
    while (inBounds(cx, cy) && hasFirewall(cx, cy)) {
      world.grid[cy][cx] = 0;
      spawnParticles(cx * TILE_SIZE + TILE_SIZE / 2, cy * TILE_SIZE + TILE_SIZE / 2, getFirewallSparkColor(), 12, world);
      removed++;
      cx += dx;
      cy += dy;
    }
    if (removed) playWallSound();
    return;
  }

  if (world.grid[cy]?.[cx] !== 0 || isOccupied(cx, cy)) return;
  let placed = 0;
  while (inBounds(cx, cy) && !isServerWall(cx, cy) && !hasFirewall(cx, cy) && !isOccupied(cx, cy)) {
    world.grid[cy][cx] = 2;
    placed++;
    cx += dx;
    cy += dy;
  }
  if (placed) playWallSound();
}

function collectPlayerToken(player, world = game) {
  const idx = world.tokensList.findIndex((token) => token.col === player.col && token.row === player.row);
  if (idx < 0) return;
  const token = world.tokensList[idx];
  if (token.type !== "any" && token.type !== player.tokenType) return;
  world.tokensList.splice(idx, 1);
  const combo = incrementCombo(player, world, 1, {
    x: player.x,
    y: player.y - TILE_SIZE * 0.25
  });
  const points = 50 * combo.mult;
  addScore(world, points);
  if (combo.mult > 1) {
    pushWorldNotice(world, `+${points} ×${combo.mult}`, "#facc15", {
      x: player.x,
      y: player.y - TILE_SIZE * 0.12,
      life: 0.7
    });
  }
  spawnParticles(player.x, player.y, token.type === "orange" ? "#f97316" : "#38bdf8", 10, world);
  player.collected = (player.collected || 0) + 1;

  if (world !== game) {
    if (world.side) {
      player.tokenStreak = (Number(player.tokenStreak) || 0) + 1;
      if (player.tokenStreak >= SABOTAGE_TOKEN_STREAK && (Number(world.sabotageCooldown) || 0) <= 0) {
        player.tokenStreak = 0;
        triggerPvpSabotage(world, "tokens");
      }
    }
    return;
  }

  if (game.modeType === "waves") {
    if (state.profile) {
      state.tokens = (Number(state.tokens) || 0) + 5;
      game.waves.tokensEarned = (Number(game.waves.tokensEarned) || 0) + 5;
      syncProfileProgress();
      updateHUD();
    }
    return;
  }

  if (game.modeType === "campaign") {
    if (game.mode === "1v1") game.players[0].collected = (game.players[0].collected || 0) + 1;
    const remainingForTeam = game.mode === "duo"
      ? game.tokensList.some((item) => item.type === "blue" || item.type === "orange")
      : game.tokensList.length > 0;
    if (!remainingForTeam) startBossPhase();
  }
}

function updatePlayerMovement(world, dt) {
  const fatiguePenalty = state.profile?.caffeine <= 2 ? 0.85 : 1;
  const speedBonus = (1 + getEquippedToolLevel(102) * 0.15) * (state.profile?.caffeine >= 8 ? 1.1 : 1) * fatiguePenalty;
  const maxSpeed = TILE_SIZE * 3.78 * speedBonus;
  for (const player of world.players) {
    const isP1 = player.id === 1;
    const left = game.keys.has(isP1 ? "KeyA" : "ArrowLeft");
    const right = game.keys.has(isP1 ? "KeyD" : "ArrowRight");
    const up = game.keys.has(isP1 ? "KeyW" : "ArrowUp");
    const down = game.keys.has(isP1 ? "KeyS" : "ArrowDown");
    let wantedX = Number(right) - Number(left), wantedY = Number(down) - Number(up);
    if (wantedX && wantedY) {
      if (player.dirX) wantedY = 0;
      else wantedX = 0;
    }
    if (wantedX || wantedY) {
      player.facingDir = wantedX > 0 ? "right" : wantedX < 0 ? "left" : wantedY > 0 ? "down" : "up";
      player.dir = player.facingDir;
      player.idleTimer = 3.5;
    } else {
      player.idleTimer = Math.max(0, (player.idleTimer || 0) - dt);
    }
    const speed = maxSpeed * (isPlayerOnCorruptedTile(player, world) ? CORRUPTED_TILE_SLOW : 1) * dt;
    const centerX = (player.col + 0.5) * TILE_SIZE;
    const centerY = (player.row + 0.5) * TILE_SIZE;
    const offsetX = player.x - centerX;
    const offsetY = player.y - centerY;
    const atCenter = Math.abs(offsetX) <= speed && Math.abs(offsetY) <= speed;

    // Поворот відбувається в центрі тайла; рух завжди лишається на одній осі.
    if (atCenter) {
      player.x = centerX;
      player.y = centerY;
      if (wantedX || wantedY) {
        player.dirX = wantedX;
        player.dirY = wantedY;
      } else {
        player.dirX = 0;
        player.dirY = 0;
      }
    } else if (wantedX && player.dirY || wantedY && player.dirX) {
      // Черга повороту: дотягуємося до найближчого центру без руху по діагоналі.
      const closeToCenter = player.dirX ? Math.abs(offsetX) <= speed : Math.abs(offsetY) <= speed;
      if (closeToCenter) {
        player.x = centerX;
        player.y = centerY;
        player.col = Math.round(player.x / TILE_SIZE - 0.5);
        player.row = Math.round(player.y / TILE_SIZE - 0.5);
        player.dirX = wantedX;
        player.dirY = wantedY;
      }
    }

    const nextCol = player.col + player.dirX;
    const nextRow = player.row + player.dirY;
    if (player.dirX || player.dirY) {
      if (world.grid[nextRow]?.[nextCol] !== 0) {
        player.x = centerX;
        player.y = centerY;
        player.dirX = 0;
        player.dirY = 0;
      } else {
        const targetX = (nextCol + 0.5) * TILE_SIZE;
        const targetY = (nextRow + 0.5) * TILE_SIZE;
        if (player.dirX) player.x += Math.sign(targetX - player.x) * Math.min(speed, Math.abs(targetX - player.x));
        else player.y += Math.sign(targetY - player.y) * Math.min(speed, Math.abs(targetY - player.y));
        if (player.x !== centerX || player.y !== centerY) player.idleTimer = 3.5;
        if (player.x === targetX && player.y === targetY) {
          player.col = nextCol;
          player.row = nextRow;
          collectPlayerToken(player, world);
          if (world === game && game.phase !== "COLLECT") return;
          if (handlePlayerTeleport(player, world)) {
            if (world === game && game.phase !== "COLLECT") return;
            continue;
          }
        }
      }
    }
    if (world === game && game.phase !== "COLLECT") return;
  }
}

// ==========================================
// 5.1. EMP-БОМБИ
// ==========================================
function getCurrentBombsForWorld(world) {
  if (world && world.side) return Math.max(0, Number(world.bombsLeft) || 0);
  if (world === game && game.modeType === "waves") return Math.max(0, Number(game.bombsLeft) || 0);
  return Math.max(0, Math.floor(Number(state.profile?.bombs) || 0));
}

function placeBomb(world, player) {
  if (!world || !player || !game.isRunning || game.isPaused) return false;
  if ((player.bombCooldown || 0) > 0) return false;
  if (game.phase !== "COLLECT") return false;

  const level = getEmpBombLevelFromProfile();
  const cfg = getEmpBombConfig(level);
  const isPvpWorld = Boolean(world.side);
  const available = getCurrentBombsForWorld(world);
  if (available <= 0) return false;

  const col = Math.floor(player.x / TILE_SIZE);
  const row = Math.floor(player.y / TILE_SIZE);
  if (world.grid[row]?.[col] === undefined || world.grid[row][col] === 1) return false;
  if (world.bombs.some((bomb) => bomb.col === col && bomb.row === row)) return false;

  const isWavesMatch = world === game && game.modeType === "waves";
  if (isPvpWorld) {
    world.bombsLeft = Math.max(0, world.bombsLeft - 1);
  } else if (isWavesMatch) {
    game.bombsLeft = Math.max(0, available - 1);
  } else if (state.profile) {
    state.profile.bombs = Math.max(0, available - 1);
    game.bombsLeft = state.profile.bombs;
    syncProfileProgress();
    saveData("profile", state.profile);
    saveData("savedProfiles", state.savedProfiles);
  }

  world.bombs.push({
    col, row,
    x: (col + 0.5) * TILE_SIZE,
    y: (row + 0.5) * TILE_SIZE,
    fuse: cfg.fuse,
    fuseTotal: cfg.fuse,
    radius: cfg.radius,
    level,
    ownerId: player.id,
    breakFirewall: cfg.breakFirewall,
    bonusScore: cfg.bonusScore,
    clearProjectiles: cfg.clearProjectiles,
    mega: cfg.mega,
    placedAt: performance.now()
  });
  player.bombCooldown = cfg.cooldown;
  playBombPlaceSound();
  if (world === game) {
    updateHUD();
    updateArenaHUD();
    updateFullscreenHUD();
  } else {
    updatePvpHUD();
  }
  return true;
}

function detonateBomb(world, bomb) {
  const cells = [];
  const cellKeys = new Set();
  const addCell = (col, row) => {
    if (col < 0 || row < 0 || col >= GRID_COLS || row >= GRID_ROWS) return;
    const key = `${col},${row}`;
    if (cellKeys.has(key)) return;
    cellKeys.add(key);
    cells.push({ col, row });
  };

  let hitFirewall = false;
  addCell(bomb.col, bomb.row);
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    for (let step = 1; step <= bomb.radius; step++) {
      const col = bomb.col + dx * step;
      const row = bomb.row + dy * step;
      if (col < 0 || row < 0 || col >= GRID_COLS || row >= GRID_ROWS) break;
      const tile = world.grid[row]?.[col];
      if (tile === undefined || tile === 1) break;
      addCell(col, row);
      if (tile === 2) {
        hitFirewall = true;
        world.grid[row][col] = 0;
        spawnParticles((col + 0.5) * TILE_SIZE, (row + 0.5) * TILE_SIZE, getFirewallSparkColor(), 12, world);
        addScore(world, bomb.bonusScore ? 25 : 10);
        if (!bomb.breakFirewall) break;
      }
    }
  }

  // Знищуємо ворогів у зоні ураження.
  const survivors = [];
  const killed = [];
  for (const enemy of world.enemies) {
    const ec = Math.floor(enemy.x / TILE_SIZE);
    const er = Math.floor(enemy.y / TILE_SIZE);
    if (!cellKeys.has(`${ec},${er}`)) {
      survivors.push(enemy);
      continue;
    }
    killed.push(enemy);
  }
  world.enemies = survivors;
  const comboOwner = getComboOwnerPlayer(world);
  if (killed.length >= 2 && comboOwner) {
    const combo = incrementCombo(comboOwner, world, COMBO_MULTIKILL_BONUS, {
      x: bomb.x,
      y: bomb.y - TILE_SIZE * 0.1,
      silent: true
    });
    pushWorldNotice(world, "MULTI-KILL! +2", "#facc15", {
      x: bomb.x,
      y: bomb.y - TILE_SIZE * 0.35,
      life: 1.1
    });
    if (combo.mult > combo.prevMult && combo.mult >= 2) {
      pushWorldNotice(world, `COMBO ×${combo.mult}!`, "#fde68a", {
        x: bomb.x,
        y: bomb.y - TILE_SIZE * 0.75,
        life: 1.05
      });
      if (typeof playComboSound === "function") playComboSound(combo.mult);
    }
  }
  killed.forEach((enemy) => {
    awardEnemyKill(world, enemy, {
      comboPlayer: comboOwner,
      bonusScore: Boolean(bomb.bonusScore),
      byBomb: true,
      source: "bomb"
    });
  });
  if (killed.length && world.side) triggerPvpSabotage(world, "emp");

  if (bomb.clearProjectiles) {
    world.projectiles = world.projectiles.filter((projectile) => {
      const pc = Math.floor(projectile.x / TILE_SIZE);
      const pr = Math.floor(projectile.y / TILE_SIZE);
      if (!cellKeys.has(`${pc},${pr}`)) return true;
      spawnParticles(projectile.x, projectile.y, "#d946ef", 8, world);
      return false;
    });
  }

  for (const cell of cells) {
    spawnParticles(
      (cell.col + 0.5) * TILE_SIZE,
      (cell.row + 0.5) * TILE_SIZE,
      bomb.mega ? "#e0f2fe" : "#38bdf8",
      bomb.mega ? 12 : 5,
      world
    );
  }
  spawnParticles(bomb.x, bomb.y, "#f97316", bomb.mega ? 44 : 24, world);

  world.explosions.push({
    cells,
    cellKeys,
    x: bomb.x,
    y: bomb.y,
    col: bomb.col,
    row: bomb.row,
    radius: bomb.radius,
    level: bomb.level,
    mega: bomb.mega,
    life: 0.42,
    maxLife: 0.42
  });
  world.shakeTime = Math.max(world.shakeTime || 0, bomb.mega ? 0.55 : 0.4);
  playExplosionSound();

  // Досягнення бомби (включно із секретними) перевіряємо й зберігаємо ДО перевірки смерті / Game Over та незалежно від God Mode.
  const hitSelf = (world.players || []).some((player) => {
    if (player.eliminated) return false;
    const pc = Math.floor(player.x / TILE_SIZE);
    const pr = Math.floor(player.y / TILE_SIZE);
    return cellKeys.has(`${pc},${pr}`);
  });
  if (typeof unlockAchievement === "function") {
    if (killed.length >= 1) unlockAchievement("first_bomb_kill");
    if (killed.length >= 2) unlockAchievement("double_bomb_kill");
    if (hitSelf) {
      unlockAchievement("friday_deploy");
      if (killed.length >= 1 && hitFirewall) {
        unlockAchievement("pink_screen_of_death");
      }
    }
  }

  let defeated = false;
  for (const player of world.players) {
    if (world.invulnTimer > 0) break;
    const pc = Math.floor(player.x / TILE_SIZE);
    const pr = Math.floor(player.y / TILE_SIZE);
    if (!cellKeys.has(`${pc},${pr}`)) continue;
    const nextHp = Math.max(0, world.hp - 1);
    if (applyDamageToWorld(world, player, "#f97316", `Вибух власної бомби! HP: ${nextHp}/${world.maxHp}`, { respawn: false })) {
      defeated = true;
      break;
    }
  }
  return !defeated;
}

function updateWorldBombs(world, dt) {
  if (!Array.isArray(world.bombs)) world.bombs = [];
  if (!Array.isArray(world.explosions)) world.explosions = [];
  world.players.forEach((player) => {
    player.bombCooldown = Math.max(0, (player.bombCooldown || 0) - dt);
  });

  const remaining = [];
  let stopped = false;
  for (const bomb of world.bombs) {
    bomb.fuse -= dt;
    if (bomb.fuse <= 0) {
      detonateBomb(world, bomb);
      if (!game.isRunning) {
        stopped = true;
        break;
      }
    } else {
      remaining.push(bomb);
    }
  }
  if (stopped) {
    if (world !== game) world.bombs = remaining;
    return;
  }
  world.bombs = remaining;

  world.explosions.forEach((explosion) => { explosion.life -= dt; });
  world.explosions = world.explosions.filter((explosion) => explosion.life > 0);
}

// ==========================================
// 5.2. ШКОДА, СНАРЯДИ ТА ОНОВЛЕННЯ ВОРОГІВ
// ==========================================
function applyDamageToWorld(world, player, color, message, options = {}) {
  if (typeof adminState !== "undefined" && adminState.godMode) return false;
  world.hp = Math.max(0, world.hp - 1);
  world.invulnTimer = 1.5;
  world.shakeTime = Math.max(world.shakeTime || 0, 0.35);
  playDamageSound();
  spawnParticles(player.x, player.y, color, 18, world);
  resetWorldCombos(world);

  if (options.respawn) {
    if (world.spawn) {
      player.col = world.spawn.col;
      player.row = world.spawn.row;
    } else {
      player.col = player.id === 1 ? 1 : GRID_COLS - 2;
      player.row = player.id === 1 ? 1 : GRID_ROWS - 2;
    }
    player.x = (player.col + 0.5) * TILE_SIZE;
    player.y = (player.row + 0.5) * TILE_SIZE;
    player.dirX = 0;
    player.dirY = 0;
    player.vx = 0;
    player.vy = 0;
  }

  if (world === game) {
    updateArenaHP();
    showToast(message);
  } else {
    updatePvpHUD();
  }

  if (world.hp <= 0) {
    if (world === game) {
      if (game.modeType === "waves") finishWaves();
      else finishMatch(false);
    } else {
      finishPvp(world.side === "left" ? "right" : "left", "hp");
    }
    return true;
  }
  return false;
}

function updateWorldProjectiles(world, dt) {
  const survivors = [];
  const frozen = (Number(world.breakpointTimer) || 0) > 0;
  for (const projectile of world.projectiles) {
    projectile.teleportCooldown = Math.max(0, (Number(projectile.teleportCooldown) || 0) - dt);
    if (!frozen) {
      const nextX = projectile.x + projectile.vx * dt;
      const nextY = projectile.y + projectile.vy * dt;
      const col = Math.floor(nextX / TILE_SIZE), row = Math.floor(nextY / TILE_SIZE);
      const tile = world.grid[row]?.[col];
      if (tile === undefined || tile === 1 || tile === 2) {
        spawnParticles(nextX, nextY, "#d946ef", 10, world);
        continue;
      }
      projectile.x = nextX;
      projectile.y = nextY;
      handleProjectileTeleport(projectile, world);
    }
    let hitPlayer = false;
    for (const player of world.players) {
      if (player.eliminated) continue;
      if (Math.hypot(player.x - projectile.x, player.y - projectile.y) > TILE_SIZE * 0.32 + projectile.radius) continue;
      hitPlayer = true;
      if ((Number(world.invulnTimer) || 0) <= 0 && (Number(player.projectileInvuln) || 0) <= 0) {
        const nextHp = Math.max(0, world.hp - 1);
        if (applyDamageToWorld(world, player, "#d946ef", `Влучання DeepSeek! HP: ${nextHp}/${world.maxHp}`, { respawn: false })) {
          world.projectiles = [];
          return true;
        }
      }
      break;
    }
    if (!hitPlayer) survivors.push(projectile);
  }
  world.projectiles = survivors;
  return false;
}

function updateWorldEnemies(world, dt) {
  if (typeof adminState !== "undefined" && adminState.freezeAI) return false;
  if ((Number(world.breakpointTimer) || 0) > 0) return false;
  if (!Array.isArray(world.wavePickups)) world.wavePickups = [];

  for (const enemy of world.enemies) {
    const isScraper = enemy.type === "scraper" || enemy.ai === "scraper";
    if (enemy.type === "deepseek" && enemy.canShoot) {
      enemy.shotCooldown = Math.max(0, (Number(enemy.shotCooldown) || 0) - dt);
      if (enemy.shotCooldown <= 0 && (Number(world.rateLimitTimer) || 0) <= 0) {
        let dx = Math.sign(enemy.vx || 0);
        let dy = Math.sign(enemy.vy || 0);
        if (Math.abs(dx) + Math.abs(dy) !== 1) {
          const dirs = [{ dx: 0, dy: -1 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 }];
          const chosen = dirs[Math.floor(Math.random() * dirs.length)];
          dx = chosen.dx;
          dy = chosen.dy;
        }
        world.projectiles.push({
          x: enemy.x + dx * TILE_SIZE * 0.3,
          y: enemy.y + dy * TILE_SIZE * 0.3,
          vx: dx * 280,
          vy: dy * 280,
          radius: TILE_SIZE * 0.12,
          teleportCooldown: 0
        });
        enemy.shotCooldown = 2.2 + Math.random() * 0.6;
      }
    }

    if (enemy.type === "glitch") {
      enemy.blinkTimer = Math.max(0, (Number(enemy.blinkTimer) || 0) - dt);
      enemy.corruptTimer = (Number.isFinite(Number(enemy.corruptTimer)) ? enemy.corruptTimer : GLITCH_LEAVE_INTERVAL) - dt;
      if (enemy.corruptTimer <= 0) {
        leaveCorruptedTile(world, enemy);
        enemy.corruptTimer = GLITCH_LEAVE_INTERVAL;
      }
      enemy.glitchTeleportTimer = (Number.isFinite(Number(enemy.glitchTeleportTimer)) ? enemy.glitchTeleportTimer : randomGlitchTeleportInterval()) - dt;
      if (enemy.glitchTeleportTimer <= 0) {
        tryGlitchShift(world, enemy);
        enemy.glitchTeleportTimer = randomGlitchTeleportInterval();
      }
    }

    if (isScraper) {
      const baseSpeed = Number(enemy.baseSpeed) || Number(enemy.speed) || 86;
      enemy.baseSpeed = baseSpeed;
      const hasPickups = world.wavePickups.some((pickup) => pickup.life > 0);
      enemy.speed = Math.min(210, hasPickups ? baseSpeed : baseSpeed * 1.2);
    }

    if (enemy.targetCol === null) {
      const canEnter = (col, row) => world.grid[row]?.[col] === 0 && !isEnemyCellOccupied(world, col, row, enemy);
      const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => canEnter(enemy.col + dx, enemy.row + dy));
      let choice = null;
      if (isScraper) {
        const pickupTargets = world.wavePickups
          .filter((pickup) => pickup.life > 0)
          .map((pickup) => ({ col: pickup.col, row: pickup.row }));
        if (pickupTargets.length) choice = findChaseStep(world, enemy, pickupTargets);
        if (!choice && directions.length) {
          const forward = directions.filter(([dx, dy]) => !(dx === enemy.vx && dy === enemy.vy));
          const options = forward.length ? forward : directions;
          choice = options[Math.floor(Math.random() * options.length)];
        }
      } else if (enemy.ai === "random" && directions.length) {
        const forward = directions.filter(([dx, dy]) => !(dx === enemy.vx && dy === enemy.vy));
        const options = forward.length ? forward : directions;
        choice = options[Math.floor(Math.random() * options.length)];
      } else if (enemy.ai === "chase") {
        const useDecoy = world.decoy && world.decoy.timer > 0
          && (enemy.type === "copilot" || enemy.type === "deepseek");
        if (useDecoy && !world.decoy.distracted) {
          world.decoy.distracted = true;
          if (typeof unlockAchievement === "function") unlockAchievement("duck_decoy");
        }
        const targets = useDecoy
          ? [{ col: world.decoy.col, row: world.decoy.row }]
          : world.players.filter((player) => !player.eliminated);
        choice = findChaseStep(world, enemy, targets);
        if (!choice && directions.length) choice = directions[Math.floor(Math.random() * directions.length)];
      }
      if (choice) {
        [enemy.vx, enemy.vy] = choice;
        enemy.dir = getDirectionSuffix(enemy.vx, enemy.vy);
        enemy.targetCol = enemy.col + enemy.vx;
        enemy.targetRow = enemy.row + enemy.vy;
      }
    }

    if (enemy.targetCol !== null && isEnemyCellOccupied(world, enemy.targetCol, enemy.targetRow, enemy)) {
      enemy.targetCol = null;
      enemy.targetRow = null;
      enemy.vx = -enemy.vx;
      enemy.vy = -enemy.vy;
      enemy.dir = getDirectionSuffix(enemy.vx, enemy.vy);
    }

    if (enemy.targetCol !== null) {
      const tile = world.grid[enemy.targetRow]?.[enemy.targetCol];
      if (tile !== 0) {
        enemy.targetCol = null;
        enemy.targetRow = null;
        enemy.vx = -enemy.vx;
        enemy.vy = -enemy.vy;
        enemy.dir = getDirectionSuffix(enemy.vx, enemy.vy);
      } else {
        const tx = enemy.targetCol * TILE_SIZE + TILE_SIZE / 2;
        const ty = enemy.targetRow * TILE_SIZE + TILE_SIZE / 2;
        const dx = tx - enemy.x, dy = ty - enemy.y;
        const distance = Math.hypot(dx, dy), step = enemy.speed * dt;
        if (distance <= step || distance === 0) {
          enemy.x = tx;
          enemy.y = ty;
          enemy.col = enemy.targetCol;
          enemy.row = enemy.targetRow;
          enemy.targetCol = null;
          enemy.targetRow = null;
        } else {
          if (enemy.type === "glitch" || enemy.type === "scraper") {
            enemy.dir = getDirectionSuffix(dx, dy);
          }
          enemy.x += dx / distance * step;
          enemy.y += dy / distance * step;
        }
      }
    }

    if (isScraper) {
      for (let i = world.wavePickups.length - 1; i >= 0; i--) {
        const pickup = world.wavePickups[i];
        if (Math.hypot(pickup.x - enemy.x, pickup.y - enemy.y) > TILE_SIZE * 0.5) continue;
        world.wavePickups.splice(i, 1);
        spawnParticles(pickup.x, pickup.y, "#fbbf24", 14, world);
        spawnParticles(pickup.x, pickup.y, "#f97316", 8, world);
        pushWorldNotice(world, "SCRAPER STEAL!", "#fbbf24", {
          x: pickup.x,
          y: pickup.y - TILE_SIZE * 0.35,
          life: 0.9
        });
        if (typeof playStealSound === "function") playStealSound();
        break;
      }
    }

    if (isScraper) continue;
    for (const pl of world.players) {
      if (world.invulnTimer > 0) break;
      if (pl.eliminated) continue;
      const px = pl.x;
      const py = pl.y;
      if (Math.hypot(px - enemy.x, py - enemy.y) < TILE_SIZE * 0.6) {
        const nextHp = Math.max(0, world.hp - 1);
        if (applyDamageToWorld(world, pl, "#f97316", `Удар від ${enemy.name}! HP: ${nextHp}/${world.maxHp}`, { respawn: true })) {
          return true;
        }
        break;
      }
    }
  }
  return false;
}

// ==========================================
// 6. ФІНАЛЬНИЙ БОС CLAUDE
// ==========================================
function startBossPhase() {
  game.phase = "BOSS";
  game.keys.clear();
  game.projectiles = [];
  game.bombs = [];
  game.explosions = [];
  game.boss.name = "Claude";
  game.boss.maxHp = 100 + (game.level - 1) * 15;
  game.boss.hp = game.boss.maxHp;
  game.boss.struggleActive = false;
  game.boss.struggleValue = 50;
  game.boss.struggleCooldown = 4;

  const shieldLevel = getEquippedToolLevel(101);
  const baseTargetSize = state.profile?.stack === "Backend" ? 0.85 : 0.65;
  game.boss.targetSize = Math.min(Math.PI * 1.5, baseTargetSize * (1 + shieldLevel * 0.2));
  showToast(`Усі токени зібрано! Битва з босом ${game.boss.name}!`);
}

function handleSkillCheckHit() {
  if (game.phase !== "BOSS" || game.boss.struggleActive) return;

  const normAngle = ((game.boss.needleAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const start = game.boss.targetStart;
  const end = start + game.boss.targetSize;

  if (normAngle >= start && normAngle <= end) {
    game.boss.hp = Math.max(0, game.boss.hp - 25);
    addGameScore(120);
    game.boss.targetStart = Math.random() * (Math.PI * 1.4);
    spawnParticles(canvas.width / 2, canvas.height * 0.48, "#22c55e", 22, game);
    showToast("Ідеальний скіл-чек! -25 HP босу!");

    if (game.boss.hp <= 0) finishMatch(true);
  } else {
    game.shakeTime = 0.35;
    damagePlayer("Промах скіл-чеку! -1 HP.");
  }
}

function damagePlayer(message) {
  if (typeof adminState !== "undefined" && adminState.godMode) return;
  game.hp = Math.max(0, game.hp - 1);
  game.shakeTime = 0.4;
  playDamageSound();
  spawnParticles(canvas.width / 2, canvas.height * 0.48, "#f97316", 18, game);
  updateArenaHP();
  showToast(message);
  if (game.hp <= 0) finishMatch(false);
}

// ==========================================
// 6.3. КЛАВІАТУРА БОЮ
// ==========================================
function handleGameKeyDown(e) {
  const code = e.code;
  if (e.target && (e.target.matches?.("input, textarea, select") || e.target.isContentEditable)) return;

  if (code === "Space" || e.key === " ") {
    e.preventDefault();
  }
  if (!game.isRunning || game.isPaused) return;

  if (["Enter", "NumpadEnter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
    e.preventDefault();
  }

  const movementKeys = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

  if (game.modeType === "pvp") {
    if (movementKeys.includes(code)) game.keys.add(code);
    if (e.repeat) return;
    const pvp = game.pvp;
    if (!pvp || pvp.finished) return;
    if (code === "Space") toggleFirewallLine(pvp.left.player, pvp.left);
    if (code === "Enter" || code === "NumpadEnter") toggleFirewallLine(pvp.right.player, pvp.right);
    if (code === "KeyF") placeBomb(pvp.left, pvp.left.player);
    if (code === "KeyM") placeBomb(pvp.right, pvp.right.player);
    if (code === "KeyB") buyPvpBomb("left");
    if (code === "KeyK") buyPvpBomb("right");
    if (code === "KeyQ") triggerAbility(pvp.left, pvp.left.player);
    if (code === "KeyL") triggerAbility(pvp.right, pvp.right.player);
    return;
  }

  if (game.phase === "COLLECT") {
    if (movementKeys.includes(code)) game.keys.add(code);
    if (!e.repeat) {
      if (code === "Space") toggleFirewallLine(game.players[0], game);
      if ((code === "Enter" || code === "NumpadEnter") && game.players[1]) toggleFirewallLine(game.players[1], game);
      if (code === "KeyF") placeBomb(game, game.players[0]);
      if (code === "KeyM" && game.players[1]) placeBomb(game, game.players[1]);
      if (code === "KeyQ" && game.players[0]) triggerAbility(game, game.players[0]);
      if (code === "KeyL" && game.players[1]) triggerAbility(game, game.players[1]);
      if (game.modeType === "waves") {
        if (code === "KeyB") buyWaveBomb(1);
        if (code === "KeyK" && game.players[1]) buyWaveBomb(2);
      }
    }
  }

  if (game.phase === "BOSS") {
    if (code === "Space" && !e.repeat) {
      handleSkillCheckHit();
    }

    if (game.boss.struggleActive) {
      const mechanicalLevel = getEquippedToolLevel(104);
      const basePower = 7 + Math.floor(mechanicalLevel * 1.75);
      const caffeinePower = Math.floor((state.profile?.caffeine || 5) / 3);
      const power = basePower + caffeinePower;
      if ((code === "KeyA" || code === "KeyD") && code !== game.boss.lastStruggleKey) {
        game.boss.lastStruggleKey = code;
        game.boss.struggleValue = Math.min(100, game.boss.struggleValue + power);
      }
      if (game.mode === "1v1" && (code === "ArrowLeft" || code === "ArrowRight")) {
        game.boss.struggleValue = Math.max(0, game.boss.struggleValue - power);
      }

      document.getElementById("struggle-bar").style.width = `${game.boss.struggleValue}%`;
      document.getElementById("struggle-percent").textContent = `${Math.round(game.boss.struggleValue)}%`;

      if (game.boss.struggleValue >= 100) {
        game.boss.struggleActive = false;
        document.getElementById("struggle-panel").classList.add("hidden");
        game.boss.hp = Math.max(0, game.boss.hp - 30);
        addGameScore(150);
        showToast("Ви вирвалися з контексту боса! -30 HP!");
        if (game.boss.hp <= 0) finishMatch(true);
      }
    }
    updateFullscreenStruggleHUD();
  }
}

function handleGameKeyUp(e) {
  game.keys.delete(e.code);
}

// ==========================================
// 6.4. ОНОВЛЕННЯ ГРИ ТА РЕНДЕР АРЕНИ
// ==========================================
function updateGame(dt) {
  if (!game.isRunning || game.isPaused) return;
  if (game.modeType === "pvp") {
    updatePvp(dt);
    return;
  }

  game.invulnTimer = Math.max(0, game.invulnTimer - dt);
  updateWorldPlayerCooldowns(game, dt);
  updateComboTimers(game, dt);

  if (game.modeType === "waves") {
    game.elapsedTime += dt;
    const waves = game.waves;
    waves.elapsedSeconds = game.elapsedTime;
    if (waves.bannerTime > 0) waves.bannerTime = Math.max(0, waves.bannerTime - dt);
    const startNextWave = () => {
      waves.intermission = 0;
      waves.waveBreakTimer = 0;
      waves.wave += 1;
      waves.active = true;
      waves.clearText = "";
      waves.banner = `ХВИЛЯ ${waves.wave} // ПОЧАЛОСЬ!`;
      waves.bannerTime = 1.8;
      if (typeof checkWaveAchievements === "function") checkWaveAchievements(waves.wave);
      resetHardcoreAbilityForWave();
      spawnWaveEnemies(waves.wave);
    };
    if (waves.waveBreakTimer > 0) {
      waves.waveBreakTimer = Math.max(0, waves.waveBreakTimer - dt);
      waves.intermission = waves.waveBreakTimer;
      if (waves.waveBreakTimer <= 0) startNextWave();
    } else if (waves.intermission > 0) {
      waves.intermission = Math.max(0, waves.intermission - dt);
      waves.waveBreakTimer = waves.intermission;
      if (waves.intermission <= 0) startNextWave();
    }
  } else {
    game.timeLeft = Math.max(0, game.timeLeft - dt);
    if (game.timeLeft <= 0) {
      finishMatch(false);
      return;
    }
  }

  if (game.shakeTime > 0) game.shakeTime -= dt;
  updateWorldParticles(game, dt);
  updateArenaHUD();
  updateFullscreenHUD();

  if (game.phase === "COLLECT") {
    updatePlayerMovement(game, dt);
    if (game.phase !== "COLLECT" || !game.isRunning) return;

    if (game.modeType === "waves") updateWavePickups(dt);
    if (game.phase !== "COLLECT" || !game.isRunning) return;

    if (updateWorldEffects(game, dt)) return;
    if (game.phase !== "COLLECT" || !game.isRunning) return;

    updateWorldBombs(game, dt);
    if (!game.isRunning || game.phase !== "COLLECT") return;

    if (updateWorldProjectiles(game, dt)) return;
    if (!game.isRunning || game.phase !== "COLLECT") return;

    if (game.enemies.length > 0) {
      if (updateWorldEnemies(game, dt)) return;
      if (!game.isRunning || game.phase !== "COLLECT") return;
    }

    if (game.modeType === "waves" && game.waves.active && game.waves.intermission <= 0 && game.waves.waveBreakTimer <= 0 && game.enemies.length === 0) {
      handleWaveCleared();
    }
  } else if (game.phase === "BOSS") {
    const speed = (state.settings.difficulty === "senior" ? 4.2 : 3.0) * (game.level === 12 ? 1.2 : 1);
    game.boss.needleAngle += speed * (1 + (game.level - 1) * 0.06) * dt;

    if (!game.boss.struggleActive) {
      game.boss.struggleCooldown -= dt;
      if (game.boss.struggleCooldown <= 0) {
        game.boss.struggleActive = true;
        game.boss.struggleValue = 45;
        game.boss.struggleCooldown = 8;
        document.getElementById("struggle-panel").classList.remove("hidden");
        document.getElementById("struggle-bar").style.width = "45%";
      }
    } else {
      game.boss.struggleValue = Math.max(0, game.boss.struggleValue - 14 * dt);
      document.getElementById("struggle-bar").style.width = `${game.boss.struggleValue}%`;
      document.getElementById("struggle-percent").textContent = `${Math.round(game.boss.struggleValue)}%`;
    }
    updateFullscreenStruggleHUD();
  }
}

// Захищаємо таймер від стрибків часу після паузи або повільного кадру.
function gameLoop() {
  if (!game.isRunning || game.isPaused) return;
  const now = performance.now();
  const previousTime = Number.isFinite(game.lastTime) ? game.lastTime : now;
  const dt = Math.min(Math.max(0, (now - previousTime) / 1000), 0.1);
  game.lastTime = now;

  updateGame(dt);
  drawGame();

  if (game.isRunning && !game.isPaused) {
    game.rafId = requestAnimationFrame(gameLoop);
  } else {
    game.rafId = null;
  }
}

function syncSpecializationRuntime(previousStack = null) {
  const hardcore = isHardcoreProfile();
  const wasHardcore = previousStack === "Hardcore";
  const spec = getAbilitySpec();
  const resetPlayerAbility = (player) => {
    if (!player) return;
    player.abilityCooldown = 0;
    player.abilityReadyPulse = 0;
    player.abilityMaxCharges = spec.hardcore ? 1 : 0;
    player.abilityCharges = spec.hardcore ? 1 : 0;
  };
  const applyWorldHp = (world) => {
    if (!world) return;
    if (hardcore) {
      world.maxHp = 1;
      world.hp = Math.min(Math.max(0, Number(world.hp) || 0), 1);
    } else if (wasHardcore) {
      world.maxHp = 3;
      world.hp = Math.min(Math.max(0, Number(world.hp) || 0), 3);
    }
  };

  if (game.isRunning) {
    if (game.modeType === "pvp" && game.pvp) {
      [game.pvp.left, game.pvp.right].forEach((world) => {
        if (!world) return;
        (world.players || []).forEach(resetPlayerAbility);
        resetPlayerAbility(world.player);
        applyWorldHp(world);
      });
      if (game.pvp.left) {
        game.hp = game.pvp.left.hp;
        game.maxHp = game.pvp.left.maxHp;
      }
    } else {
      (game.players || []).forEach(resetPlayerAbility);
      applyWorldHp(game);
    }
    updateArenaHP();
    updateArenaHUD();
    updatePvpHUD();
    updateFullscreenHUD();
    drawGame();
  } else {
    updateExtraLifeButton();
  }
}

function startGame(modeType = "campaign") {
  if (game.isRunning) return;
  clearToasts();
  game.modeType = ["campaign", "waves", "pvp"].includes(modeType) ? modeType : "campaign";
  game.mode = state.selectedMode || "solo";
  game.level = game.modeType === "campaign" ? (Number(state.selectedLevel) || 1) : 1;
  game.isRunning = true;
  game.isPaused = false;
  game.matchFinished = false;
  game.phase = "COLLECT";
  game.score = 0;
  game.levelScore = 0;
  game.maxHp = isHardcoreProfile() ? 1 : 5;
  game.hp = isHardcoreProfile() ? 1 : 3;
  game.invulnTimer = 0;
  game.result = null;
  game.resultSummary = null;
  game.shakeTime = 0;
  game.elapsedTime = 0;
  game.timeLeft = 0;
  game.initialTime = 0;
  game.keys.clear();
  game.projectiles = [];
  game.particles = [];
  game.bombs = [];
  game.explosions = [];
  game.waves = { wave: 0, active: false, intermission: 0, waveBreakTimer: 0, elapsedSeconds: 0, banner: "", bannerTime: 0, clearText: "", tokensEarned: 0 };
  game.wavePickups = [];
  game.wavePickupPopups = [];
  game.wavePickupTimer = 0;
  game.wavePickupCap = 5 + Math.floor(Math.random() * 2);
  game.waveRunRecorded = false;
  game.vpnUses = 0;
  game.pvpSabotagesSent = 0;
  game.pvp = null;
  resetWorldSpecialState(game);
  game.boss.struggleActive = false;
  game.boss.struggleValue = 50;
  game.boss.lastStruggleKey = "";
  game.rafId = null;

  if (typeof hidePvpSabotageUI === "function") hidePvpSabotageUI();
  const wrapper = canvas.parentElement;
  if (wrapper) wrapper.classList.remove("is-pvp");
  document.getElementById("pvp-result")?.classList.add("hidden");
  document.getElementById("pvp-hud")?.classList.add("hidden");
  document.getElementById("struggle-panel")?.classList.add("hidden");
  document.getElementById("arena-result-time")?.classList.add("hidden");
  document.getElementById("arena-result-score")?.classList.add("hidden");
  document.getElementById("btn-next-level")?.classList.add("hidden");
  document.getElementById("btn-restart-level")?.classList.add("hidden");

  if (document.activeElement && typeof document.activeElement.blur === "function") {
    document.activeElement.blur();
  }

  const maxBombs = getMaxBombs(getEmpBombLevelFromProfile());
  if (state.profile) {
    const rawBombs = state.profile.bombs;
    state.profile.bombs = Number.isFinite(Number(rawBombs)) ? Math.max(0, Math.floor(Number(rawBombs))) : 3;
    state.profile.bombs = Math.min(maxBombs, state.profile.bombs);
  }

  if (game.modeType === "campaign") {
    const extraTime = getEquippedToolLevel(103) * 15;
    const caffeineTimeBonus = Math.max(0, ((state.profile?.caffeine || 5) - 5) * 3);
    game.timeLeft = 90 + extraTime + caffeineTimeBonus;
    game.initialTime = game.timeLeft;
    initGridAndEntities();
    game.bombsLeft = Number(state.profile?.bombs) || 0;
  } else if (game.modeType === "waves") {
    initWavesArena();
    game.bombsLeft = Math.min(maxBombs, Math.max(0, Math.floor(Number(state.profile?.bombs ?? 3))));
    game.waves = {
      wave: 1,
      active: true,
      intermission: 0,
      waveBreakTimer: 0,
      elapsedSeconds: 0,
      banner: "ХВИЛЯ 1 // СТАРТ",
      bannerTime: 1.8,
      clearText: "",
      tokensEarned: 0
    };
    game.wavePickups = [];
    game.wavePickupPopups = [];
    game.wavePickupTimer = randomWavePickupInterval();
    spawnWaveEnemies(1);
  } else if (game.modeType === "pvp") {
    initPvpArena();
    game.hp = game.pvp.left.hp;
    game.maxHp = game.pvp.left.maxHp;
    game.bombsLeft = game.pvp.left.bombsLeft;
    document.getElementById("pvp-hud")?.classList.remove("hidden");
  }

  const scoreEl = document.getElementById("arena-score");
  if (scoreEl) scoreEl.textContent = "0";
  const pauseButton = document.getElementById("btn-pause-game");
  if (pauseButton) {
    pauseButton.disabled = false;
    pauseButton.textContent = "⏸ ПАУЗА";
  }

  updateArenaHP();
  updateArenaHUD();
  updateFullscreenHUD();
  updateHUD();
  game.lastTime = performance.now();
  document.addEventListener("keydown", handleGameKeyDown);
  document.addEventListener("keyup", handleGameKeyUp);
  game.rafId = requestAnimationFrame(gameLoop);
}

function toggleGamePause() {
  if (!game.isRunning) return;
  game.isPaused = !game.isPaused;
  const button = document.getElementById("btn-pause-game");
  if (game.isPaused) {
    if (game.rafId) cancelAnimationFrame(game.rafId);
    game.rafId = null;
    game.keys.clear();
    game.projectiles = [];
    game.bombs = [];
    game.explosions = [];
    if (game.pvp) {
      [game.pvp.left, game.pvp.right].forEach((world) => {
        world.projectiles = [];
        world.bombs = [];
        world.explosions = [];
        world.players.forEach((player) => { player.bombCooldown = 0; });
      });
    }
    if (button) button.textContent = "▶ ПРОДОВЖИТИ";
    updateArenaHUD();
    updateFullscreenHUD();
    drawGame();
    return;
  }
  game.isPaused = false;
  game.keys.clear();
  game.lastTime = performance.now();
  if (button) button.textContent = "⏸ ПАУЗА";
  updateFullscreenHUD();
  game.rafId = requestAnimationFrame(gameLoop);
}

function stopGame() {
  game.isRunning = false;
  game.isPaused = false;
  game.phase = "IDLE";
  if (game.rafId) cancelAnimationFrame(game.rafId);
  game.rafId = null;
  document.removeEventListener("keydown", handleGameKeyDown);
  document.removeEventListener("keyup", handleGameKeyUp);
  game.keys.clear();
  game.projectiles = [];
  game.bombs = [];
  game.explosions = [];
  game.wavePickups = [];
  game.wavePickupPopups = [];
  game.wavePickupTimer = 0;
  game.codeDrops = [];
  game.breakpointTimer = 0;
  game.rateLimitTimer = 0;
  game.decoy = null;
  game.corruptedTiles = [];
  game.voltageTiles = [];
  game.voltageClock = 0;
  game.teleports = [];
  game.sabotageCooldown = 0;
  game.kernelPanicTimer = 0;
  game.notices = [];
  game.abilityRings = [];
  game.abilityBeams = [];
  game.bonusLoot = [];
  if (game.pvp) {
    [game.pvp.left, game.pvp.right].forEach((world) => {
      if (!world) return;
      world.projectiles = [];
      world.bombs = [];
      world.explosions = [];
      world.kernelPanicTimer = 0;
    });
  }
  if (typeof hidePvpSabotageUI === "function") hidePvpSabotageUI();

  const pauseButton = document.getElementById("btn-pause-game");
  if (pauseButton) {
    pauseButton.disabled = true;
    pauseButton.textContent = "⏸ ПАУЗА";
  }
  updateExtraLifeButton();
  document.getElementById("struggle-panel")?.classList.add("hidden");
  document.getElementById("pvp-result")?.classList.add("hidden");
  document.getElementById("pvp-hud")?.classList.add("hidden");
  const wrapper = canvas.parentElement;
  if (wrapper) wrapper.classList.remove("is-pvp");
  game.pvp = null;
  updateFullscreenStruggleHUD();
  drawGame();
}

function finishMatch(isVictory) {
  if (game.matchFinished) return;
  if (game.modeType === "waves") {
    finishWaves();
    return;
  }
  game.matchFinished = true;
  game.result = isVictory ? "win" : "loss";
  const spentSeconds = Math.max(1, Math.round(game.initialTime - game.timeLeft));
  const spentFormatted = formatClock(spentSeconds);
  let earnedTokens = 0;
  if (state.profile) {
    state.profile.caffeine = Math.max(1, (Number(state.profile.caffeine) || 1) - 2);
    upsertSavedProfile(state.profile);
    saveData("profile", state.profile);
    saveData("savedProfiles", state.savedProfiles);
    updateHUD();
    renderProfile();
    showToast("Рівень завершено: -2 кофеїну через втому");
  }
  stopGame();

  if (isVictory) {
    playVictorySound();
    if (isHardcoreProfile()) {
      const bonus = Math.round(game.levelScore * 0.5);
      game.levelScore += bonus;
      game.score += bonus;
      state.profile.hardcoreWins = Math.max(0, Math.floor(Number(state.profile.hardcoreWins) || 0)) + 1;
      const scoreEl = document.getElementById("arena-score");
      if (scoreEl) scoreEl.textContent = String(game.levelScore);
      showToast(`Хардкор-бонус: +${bonus} очок за проходження!`);
    }
    state.profile.unlockedLevel = Math.min(12, Math.max(Number(state.profile.unlockedLevel) || 1, game.level + 1));
    upsertSavedProfile(state.profile);
    const stackBonus = state.profile?.stack === "Fullstack" ? 1.2 : 1;
    const scannerBonus = getEquippedToolLevel(105) * 25;
    earnedTokens = Math.round(150 * stackBonus) + scannerBonus;

    state.tokens += earnedTokens;
    state.wins += 1;

    const nickname = state.profile.nickname.trim();
    const key = nickname.toLocaleLowerCase();
    const existing = state.leaderboard.find((row) => row.nickname?.toLocaleLowerCase() === key);
    const record = {
      nickname,
      levelsCompleted: Math.max(existing?.levelsCompleted || 0, game.level),
      score: (existing?.score || 0) + game.levelScore + earnedTokens,
      date: new Date().toLocaleDateString("uk-UA"),
      spec: state.profile.stack || "Frontend"
    };
    state.leaderboard = normalizeLeaderboard([
      ...state.leaderboard.filter((row) => row.nickname?.toLocaleLowerCase() !== key),
      record
    ]);

    unlockAchievement("claude_slayer");
    if (game.mode === "duo") unlockAchievement("duo_team");
    if (isHardcoreProfile()) unlockAchievement("hardcore_clear");
    checkAutoAchievements();

    saveAll();
    updateHUD();
    renderProfile();
    renderLeaderboard();
    showToast(`Перемога над Claude! +${earnedTokens} токенів!`);
  } else {
    showToast("Час вийшов! Claude закомітив код замість вас.");
  }
  document.getElementById("arena-result-time").classList.remove("hidden");
  document.getElementById("arena-result-time-value").textContent = spentFormatted;
  document.getElementById("arena-result-score").classList.remove("hidden");
  document.getElementById("arena-result-score-value").textContent = `+${game.levelScore + earnedTokens}`;
  document.getElementById("btn-next-level").classList.toggle("hidden", !isVictory || game.level >= 12);
  document.getElementById("btn-restart-level").classList.remove("hidden");
  updateArenaHUD();
  updateFullscreenHUD();
  drawGame();
  saveData("profile", state.profile);
  saveData("savedProfiles", state.savedProfiles);
}

