// ==========================================
// 4. ГЕНЕРАЦІЯ РІВНІВ ТА КАРТИ (1–12)
// ==========================================
function initPlayerAbilityFields(player) {
  const spec = getAbilitySpec();
  player.abilityCooldown = 0;
  player.abilityMaxCharges = spec.hardcore ? 1 : 0;
  player.abilityCharges = player.abilityMaxCharges;
  player.abilityReadyPulse = 0;
  player.teleportCooldown = 0;
  player.projectileInvuln = 0;
  player.comboCount = 0;
  player.comboTimer = 0;
  player.comboBest = 0;
  player.tokenStreak = 0;
  player.dashTrail = null;
  return player;
}

function buildEnemyObject(type, cell, options = {}) {
  const enemyType = ["gpt", "copilot", "deepseek", "glitch", "scraper"].includes(type) ? type : "gpt";
  const isDeepSeek = enemyType === "deepseek";
  const isCopilot = enemyType === "copilot";
  const isGlitch = enemyType === "glitch";
  const isScraper = enemyType === "scraper";
  const diffBase = state.settings.difficulty === "junior" ? 0.75 : state.settings.difficulty === "senior" ? 1.4 : 1;
  const typeSpeed = isDeepSeek ? 0.82 : isGlitch ? GLITCH_SPEED_MULT : isScraper ? SCRAPER_SPEED_MULT : 1;
  const rawSpeed = options.speed ?? 86 * diffBase * typeSpeed;
  const speed = Math.min(options.maxSpeed ?? 210, rawSpeed);
  const vx = options.vx ?? (Math.random() < 0.5 ? 1 : -1);
  const vy = options.vy ?? 0;
  const names = { gpt: "GPT", copilot: "Copilot", deepseek: "DeepSeek Droid", glitch: "Glitch Bug", scraper: "Scraper Drone" };
  const ai = isScraper ? "scraper" : (isCopilot || isDeepSeek || isGlitch) ? "chase" : "random";
  const enemy = {
    col: cell.col,
    row: cell.row,
    x: (cell.col + 0.5) * TILE_SIZE,
    y: (cell.row + 0.5) * TILE_SIZE,
    targetCol: null,
    targetRow: null,
    speed,
    baseSpeed: speed,
    vx,
    vy,
    dir: vx > 0 ? "right" : vx < 0 ? "left" : getDirectionSuffix(0, vy || 1),
    name: options.name || names[enemyType],
    sprite: enemyType,
    ai,
    type: enemyType,
    canShoot: isDeepSeek,
    ...(isDeepSeek ? { shotCooldown: options.shotCooldown ?? (1.8 + Math.random() * 0.8) } : {}),
    ...(isGlitch ? {
      corruptTimer: GLITCH_LEAVE_INTERVAL,
      glitchTeleportTimer: randomGlitchTeleportInterval(),
      blinkTimer: 0
    } : {})
  };
  return enemy;
}

function generateTeleportPairs(world, cols, rows, excluded = []) {
  const blocked = new Set(excluded.map((cell) => `${cell.col ?? cell[0]},${cell.row ?? cell[1]}`));
  const candidates = [];
  for (let row = 1; row < rows - 1; row++) {
    for (let col = 1; col < cols - 1; col++) {
      if (world.grid[row]?.[col] !== 0) continue;
      const onEdge = row === 1 || row === rows - 2 || col === 1 || col === cols - 2;
      if (onEdge && !blocked.has(`${col},${row}`)) candidates.push({ col, row });
    }
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  if (candidates.length < 4) {
    for (let row = 1; row < rows - 1 && candidates.length < 4; row++) {
      for (let col = 1; col < cols - 1 && candidates.length < 4; col++) {
        if (world.grid[row]?.[col] !== 0 || blocked.has(`${col},${row}`)) continue;
        if (candidates.some((cell) => cell.col === col && cell.row === row)) continue;
        candidates.push({ col, row });
      }
    }
  }
  if (candidates.length < 4) return [];
  const [a1, a2, b1, b2] = candidates.slice(0, 4);
  return [
    { id: "A", color: "#2dd4bf", cells: [a1, a2] },
    { id: "B", color: "#a855f7", cells: [b1, b2] }
  ];
}

function generateVoltageTiles(world, level, cols, rows, excluded = []) {
  const count = Math.min(VOLTAGE_MAX_TILES, Math.max(VOLTAGE_MIN_TILES, 3 + (level % 4)));
  const blocked = new Set(excluded.map((cell) => `${cell.col ?? cell[0]},${cell.row ?? cell[1]}`));
  const candidates = [];
  for (let row = 1; row < rows - 1; row++) {
    for (let col = 1; col < cols - 1; col++) {
      if (world.grid[row]?.[col] !== 0 || blocked.has(`${col},${row}`)) continue;
      if ((col + row) % 2 !== 0) continue;
      candidates.push({ col, row });
    }
  }
  if (candidates.length < count) {
    for (let row = 1; row < rows - 1; row++) {
      for (let col = 1; col < cols - 1; col++) {
        if (world.grid[row]?.[col] !== 0 || blocked.has(`${col},${row}`)) continue;
        if (candidates.some((cell) => cell.col === col && cell.row === row)) continue;
        candidates.push({ col, row });
      }
    }
  }
  candidates.sort((a, b) => ((a.col * 37 + a.row * 53 + level * 29) % 101) - ((b.col * 37 + b.row * 53 + level * 29) % 101));
  return candidates.slice(0, Math.min(count, candidates.length));
}

function resetWorldSpecialState(world, resetTimer = true) {
  world.codeDrops = [];
  if (resetTimer) world.codeDropTimer = randomCodeDropInterval();
  world.breakpointTimer = 0;
  world.rateLimitTimer = 0;
  world.decoy = null;
  world.corruptedTiles = [];
  world.voltageTiles = [];
  world.voltageClock = 0;
  world.teleports = [];
  world.sabotageCooldown = 0;
  world.kernelPanicTimer = 0;
  world.notices = [];
  world.abilityRings = [];
  world.abilityBeams = [];
  world.bonusLoot = [];
}

function configureArenaForLevel(level) {
  if (level <= 3) {
    GRID_COLS = 13;
    GRID_ROWS = 9;
  } else if (level <= 9) {
    GRID_COLS = 17;
    GRID_ROWS = 11;
  } else {
    GRID_COLS = 19;
    GRID_ROWS = 13;
  }
  canvas.width = GRID_COLS * TILE_SIZE;
  canvas.height = GRID_ROWS * TILE_SIZE;
  ctx.imageSmoothingEnabled = false;
  if (canvas.parentElement) {
    canvas.parentElement.style.aspectRatio = `${GRID_COLS} / ${GRID_ROWS}`;
    canvas.parentElement.style.setProperty("--arena-ratio", String(GRID_COLS / GRID_ROWS));
  }
}

function floodReachable(startCol, startRow) {
  const reached = new Set();
  const queue = [[startCol, startRow]];
  for (let index = 0; index < queue.length; index++) {
    const [col, row] = queue[index];
    const key = `${col},${row}`;
    if (reached.has(key) || game.grid[row]?.[col] !== 0) continue;
    reached.add(key);
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy]) => queue.push([col + dx, row + dy]));
  }
  return reached;
}

function connectAllWalkableCells(startCol, startRow) {
  let reached = floodReachable(startCol, startRow);
  for (let row = 1; row < GRID_ROWS - 1; row++) {
    for (let col = 1; col < GRID_COLS - 1; col++) {
      if (game.grid[row][col] !== 0 || reached.has(`${col},${row}`)) continue;
      const queue = [[col, row]];
      const parent = new Map([[`${col},${row}`, null]]);
      let joinKey = null;
      for (let index = 0; index < queue.length && !joinKey; index++) {
        const [cx, cy] = queue[index];
        for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx <= 0 || nx >= GRID_COLS - 1 || ny <= 0 || ny >= GRID_ROWS - 1) continue;
          const key = `${nx},${ny}`;
          if (parent.has(key)) continue;
          parent.set(key, `${cx},${cy}`);
          if (reached.has(key)) { joinKey = key; break; }
          queue.push([nx, ny]);
        }
      }
      if (joinKey) {
        let key = joinKey;
        while (key) {
          const [pathCol, pathRow] = key.split(",").map(Number);
          game.grid[pathRow][pathCol] = 0;
          key = parent.get(key);
        }
        reached = floodReachable(startCol, startRow);
      }
    }
  }
}

function initGridAndEntities() {
  const level = Math.max(1, Math.min(12, Number(game.level) || 1));
  configureArenaForLevel(level);
  const stage = level <= 3 ? 1 : level <= 6 ? 2 : level <= 9 ? 3 : 4;
  const p1Spawn = { col: 1, row: 1 };
  const p2Spawn = { col: GRID_COLS - 2, row: GRID_ROWS - 2 };
  const centerCol = Math.floor(GRID_COLS / 2), centerRow = Math.floor(GRID_ROWS / 2);
  const isSpawn = (col,row) => (col === p1Spawn.col && row === p1Spawn.row) || (col === p2Spawn.col && row === p2Spawn.row);

  game.grid = Array.from({ length: GRID_ROWS }, (_, row) => Array.from({ length: GRID_COLS }, (_, col) => {
    if (row === 0 || row === GRID_ROWS - 1 || col === 0 || col === GRID_COLS - 1) return 1;
    if (isSpawn(col,row)) return 0;
    if (stage === 1) return row % 2 === 0 && col % 2 === 0 ? 1 : 0;
    if (stage === 2 && level === 4) {
      const corridorGap = col === centerCol || (row % 4 === 0 && Math.abs(col-centerCol) === 2);
      return row % 2 === 0 && col % 2 === 0 && !corridorGap ? 1 : 0;
    }
    if (stage === 2 && level === 5) {
      const centralRoom = Math.abs(col-centerCol) <= 2 && Math.abs(row-centerRow) <= 1;
      const outerRack = col % 4 === 0 && row % 2 === 1 && col !== 1 && col !== GRID_COLS - 2;
      return !centralRoom && ((row % 2 === 0 && col % 2 === 0) || outerRack) ? 1 : 0;
    }
    if (stage === 2 && level === 6) {
      const chessRack = row % 2 === 0 && col % 2 === 0;
      const sideRack = row % 2 === 1 && col % 4 === 0 && row % 4 !== 1;
      return chessRack || sideRack ? 1 : 0;
    }
    if (stage === 3) {
      const layout = (level - 7) % 3;
      if (layout === 0) return row % 2 === 0 && col % 2 === 0 && col !== centerCol ? 1 : 0;
      if (layout === 1) return (row % 2 === 0 && col % 2 === 0) || (col % 4 === 0 && row % 2 === 1 && Math.abs(row-centerRow) > 1) ? 1 : 0;
      return row % 2 === 0 && (col % 2 === 0 || (col % 4 === 1 && row % 4 === 0)) ? 1 : 0;
    }
    return (row % 2 === 0 && col % 2 === 0) || (row % 2 === 0 && col % 4 === 1 && (row + col + level) % 3 !== 0) ? 1 : 0;
  }));
  game.wallVariants = Array.from({ length: GRID_ROWS }, (_, row) =>
    Array.from({ length: GRID_COLS }, (_, col) => ((row * 7 + col * 11) % 4) + 1));

  game.players = [{ id: 1, ...p1Spawn, x: (p1Spawn.col + 0.5) * TILE_SIZE, y: (p1Spawn.row + 0.5) * TILE_SIZE, vx: 0, vy: 0,
    dir: "right", dirX: 1, dirY: 0, facingDir: "right", idleTimer: 3.5,
    color: state.profile?.color || "#38bdf8", tokenType: "blue", label: "P1", lastMoveAt: 0, bombCooldown: 0, collected: 0 }];
  if (game.mode === "duo" || game.mode === "1v1") {
    game.players.push({ id: 2, ...p2Spawn, x: (p2Spawn.col + 0.5) * TILE_SIZE, y: (p2Spawn.row + 0.5) * TILE_SIZE, vx: 0, vy: 0,
      dir: "left", dirX: -1, dirY: 0, facingDir: "left", idleTimer: 3.5,
      color: game.mode === "duo" ? "#f97316" : "#ef4444", tokenType: "orange", label: game.mode === "duo" ? "P2" : "AI-P2", lastMoveAt: 0, bombCooldown: 0, collected: 0 });
  }

  if (stage >= 3) {
    const count = stage === 3 ? 9 + level - 7 : 16 + (level - 10) * 2;
    const candidates = [];
    for (let row = 2; row < GRID_ROWS - 2; row++) for (let col = 2; col < GRID_COLS - 2; col++) {
      if (game.grid[row][col] === 0 && !isSpawn(col,row) && (row * 13 + col * 7 + level * 5) % 3 === 0) candidates.push([col,row]);
    }
    candidates.sort((a,b) => ((a[0] * 17 + a[1] * 31 + level * 13) % 97) - ((b[0] * 17 + b[1] * 31 + level * 13) % 97));
    candidates.slice(0,count).forEach(([col,row]) => { game.grid[row][col] = 2; });
    const barrierRow = centerRow % 2 === 1 ? centerRow : centerRow - 1;
    for (let col = centerCol - 1; col <= centerCol + 1; col++) {
      if (game.grid[barrierRow][col] === 0 && !isSpawn(col,barrierRow)) game.grid[barrierRow][col] = 2;
    }
  }
  connectAllWalkableCells(p1Spawn.col, p1Spawn.row);
  game.players.forEach((player) => { game.grid[player.row][player.col] = 0; });
  game.players.forEach((player) => initPlayerAbilityFields(player));

  const starts = game.players.map((player) => ({ col: player.col, row: player.row }));
  resetWorldSpecialState(game);
  if (level >= 4) {
    game.teleports = generateTeleportPairs(game, GRID_COLS, GRID_ROWS, starts);
  }
  if (level >= 5) {
    const teleportCells = game.teleports.flatMap((pair) => pair.cells);
    game.voltageTiles = generateVoltageTiles(game, level, GRID_COLS, GRID_ROWS, [...starts, ...teleportCells]);
  }

  const roster = level === 1 ? ["random"] : level === 2 ? ["chase"] : level === 3 ? ["random","chase"]
    : level === 4 ? ["random","random","chase"] : level <= 6 ? ["random","chase","chase"]
      : level <= 9 ? ["random","random","chase","chase"]
        : level === 12 ? ["random","random","chase","chase","chase"] : ["random","random","chase","chase"];
  const diffBase = state.settings.difficulty === "junior" ? 0.75 : state.settings.difficulty === "senior" ? 1.4 : 1;
  const speedScale = 1 + (level - 1) * 0.045 + (level >= 5 ? 0.08 : 0);
  game.enemies = [];
  const enemyRoster = [...roster];
  const shooterCount = level === 12 ? 2 : level >= 10 ? 1 : 0;
  for (let shooter = 0; shooter < shooterCount; shooter++) enemyRoster.push("shooter");
  const glitchCount = level >= 7 ? (level >= 10 ? 2 : 1) : 0;
  for (let bug = 0; bug < glitchCount; bug++) enemyRoster.push("glitch");
  for (const ai of enemyRoster) {
    const candidates = [];
    for (let row = 1; row < GRID_ROWS - 1; row++) for (let col = 1; col < GRID_COLS - 1; col++) {
      if (game.grid[row][col] !== 0 || starts.some((p) => p.col === col && p.row === row) || game.enemies.some((e) => e.col === col && e.row === row)) continue;
      const playerDistance = Math.min(...starts.map((p) => Math.abs(p.col-col) + Math.abs(p.row-row)));
      candidates.push({ col, row, score: playerDistance + Math.random() * 0.25 });
    }
    candidates.sort((a,b) => b.score-a.score);
    const spawn = candidates[0] || { col: GRID_COLS - 2, row: 1 };
    const isDeepSeek = ai === "shooter" && level >= 10 && level <= 12;
    const enemyType = isDeepSeek ? "deepseek" : ai === "random" ? "gpt" : ai === "chase" ? "copilot" : "glitch";
    const typeSpeed = enemyType === "deepseek" ? 0.82 : enemyType === "glitch" ? GLITCH_SPEED_MULT : 1;
    game.enemies.push(buildEnemyObject(enemyType, spawn, {
      speed: 90 * diffBase * speedScale * typeSpeed,
      vx: 1,
      vy: 0,
      maxSpeed: 210,
      ...(isDeepSeek ? { shotCooldown: 2.2 + Math.random() * 0.6 } : {})
    }));
  }

  const teleportCells = game.teleports.flatMap((pair) => pair.cells);
  const voltageBlocked = new Set(game.voltageTiles.map((tile) => `${tile.col},${tile.row}`));
  const occupied = new Set([
    ...starts,
    ...game.enemies,
    ...teleportCells
  ].map((point) => `${point.col},${point.row}`));
  const reachable = floodReachable(p1Spawn.col, p1Spawn.row);
  const tokenCells = [...reachable].map((key) => key.split(",").map(Number)).filter(([col,row]) => !occupied.has(`${col},${row}`) && !voltageBlocked.has(`${col},${row}`));
  tokenCells.sort((a,b) => ((a[0]*19+a[1]*23+level*11)%101) - ((b[0]*19+b[1]*23+level*11)%101));
  const tokenCount = 12 + level * 2 + (level >= 10 ? 6 : 0);
  game.tokensList = tokenCells.slice(0, tokenCount).map(([col,row], index) => ({ col, row, type: game.mode === "duo" ? (index % 2 ? "orange" : "blue") : "any" }));
}

// ==========================================
// 4.1. ХАБ: СІТКА КІМНАТИ (26x26, 30px)
// ==========================================
function resetHubPlayerSpawn() {
  const { col, row } = HUB_SPAWN;
  hub.player = {
    col, row,
    x: (col + 0.5) * HUB_TILE,
    y: (row + 0.5) * HUB_TILE,
    dir: HUB_SPAWN.dir,
    dirX: 0, dirY: 0,
    vx: 0, vy: 0, speed: 0,
    facingDir: HUB_SPAWN.facingDir,
    idleTimer: 3.5
  };
  hub.keys.clear();
  hub.nearNpc = false;
  hub.nearPortalId = null;
  hub.nearArchive = false;
  hub.nearCoffee = false;
  hub.nearLeaderboard = false;
  if (hub.coffeeFx) hub.coffeeFx.timer = 0;
  hub.promptTarget = null;
  hub.lockNoticeVisible = false;
  if (typeof hideHubDialogue === "function") hideHubDialogue();
  if (hub.dialogue) {
    hub.dialogue.index = -1;
    hub.dialogue.lineKey = "";
    hub.dialogue.fullText = "";
    hub.dialogue.visibleText = "";
    hub.dialogue.revealTimer = 0;
  }
  if (typeof document !== "undefined") {
    document.getElementById("hub-lock-notice")?.classList.add("hidden");
    document.getElementById("modal-archive")?.classList.add("hidden");
    document.getElementById("hub-records-modal")?.classList.add("hidden");
  }
}

function resetHubPlayer() {
  resetHubPlayerSpawn();
}

function initHubMap() {
  hub.grid = Array.from({ length: HUB_ROWS }, () => Array(HUB_COLS).fill(0));
  const setSolid = (col, row) => {
    if (row >= 0 && row < HUB_ROWS && col >= 0 && col < HUB_COLS) hub.grid[row][col] = 1;
  };

  for (let col = 0; col < HUB_COLS; col++) {
    setSolid(col, 0);
    setSolid(col, HUB_ROWS - 1);
  }
  for (let row = 0; row < HUB_ROWS; row++) {
    setSolid(0, row);
    setSolid(HUB_COLS - 1, row);
  }

  // Горизонтальна перегородка між верхньою та нижньою кімнатами з широким проходом по центру.
  for (let col = 1; col < HUB_COLS - 1; col++) {
    setSolid(col, 8);
    setSolid(col, 9);
  }
  for (let col = 11; col <= 14; col++) {
    hub.grid[8][col] = 0;
    hub.grid[9][col] = 0;
  }

  // Серверні стійки вздовж бічних стін.
  [[1, 2, 6], [HUB_COLS - 2, 2, 6], [1, 11, 14], [1, 18, 22], [HUB_COLS - 2, 11, 14], [HUB_COLS - 2, 18, 22]].forEach(([col, from, to]) => {
    for (let row = from; row <= to; row++) setSolid(col, row);
  });

  // Машини порталів у верхній кімнаті (3 клітинки в ширину, 2 у глибину).
  HUB_PORTALS.forEach((portal) => {
    for (let dc = -1; dc <= 1; dc++) {
      setSolid(portal.col + dc, 1);
      setSolid(portal.col + dc, 2);
    }
  });

  // Стіл у нижньому лівому куті та клітинка NPC SysAdmin.
  for (let col = 2; col <= 7; col++) {
    setSolid(col, 20);
    setSolid(col, 21);
  }
  setSolid(HUB_NPC.col, HUB_NPC.row);

  // Термінал «АРХІВ» у нижній правій кімнаті.
  if (typeof HUB_ARCHIVE !== "undefined") {
    setSolid(HUB_ARCHIVE.col, HUB_ARCHIVE.row);
  }

  resetHubPlayerSpawn();
}

// ==========================================
// 4.2. РЕЖИМ ХВИЛЬ: ФІКСОВАНА АРЕНА 19x13
// ==========================================
function initWavesArena() {
  configureArenaForLevel(10);
  game.grid = Array.from({ length: GRID_ROWS }, (_, row) => Array.from({ length: GRID_COLS }, (_, col) => {
    if (row === 0 || row === GRID_ROWS - 1 || col === 0 || col === GRID_COLS - 1) return 1;
    return 0;
  }));
  [[3, 2], [3, 10], [15, 2], [15, 10], [6, 4], [12, 4], [6, 8], [12, 8]].forEach(([col, row]) => {
    if (game.grid[row] && game.grid[row][col] === 0) game.grid[row][col] = 1;
  });
  game.wallVariants = Array.from({ length: GRID_ROWS }, (_, row) =>
    Array.from({ length: GRID_COLS }, (_, col) => ((row * 7 + col * 11) % 4) + 1));

  const p1Col = 2, p1Row = 6;
  const p2Col = GRID_COLS - 3, p2Row = GRID_ROWS - 7;
  game.players = [{
    id: 1, col: p1Col, row: p1Row,
    x: (p1Col + 0.5) * TILE_SIZE, y: (p1Row + 0.5) * TILE_SIZE,
    vx: 0, vy: 0, dir: "right", dirX: 0, dirY: 0, facingDir: "right", idleTimer: 3.5,
    color: state.profile?.color || "#38bdf8", tokenType: "any", label: "P1", lastMoveAt: 0,
    bombCooldown: 0, collected: 0, eliminated: false
  }];
  if (game.mode === "duo") {
    game.players.push({
      id: 2, col: p2Col, row: p2Row,
      x: (p2Col + 0.5) * TILE_SIZE, y: (p2Row + 0.5) * TILE_SIZE,
      vx: 0, vy: 0, dir: "left", dirX: 0, dirY: 0, facingDir: "left", idleTimer: 3.5,
      color: "#f97316", tokenType: "any", label: "P2", lastMoveAt: 0,
      bombCooldown: 0, collected: 0, eliminated: false
    });
  }
  game.players.forEach((player) => initPlayerAbilityFields(player));
  game.tokensList = [];
  game.enemies = [];
  game.projectiles = [];
  game.particles = [];
  game.bombs = [];
  game.explosions = [];
  game.wavePickups = [];
  game.wavePickupPopups = [];
  resetWorldSpecialState(game);
}

function createWaveRoster(waveNumber) {
  const wave = Math.max(1, Number(waveNumber) || 1);
  const total = Math.min(18, 3 + (wave - 1) * 2);
  const deepseek = wave >= 3 ? Math.min(3, 1 + Math.floor((wave - 3) / 4)) : 0;
  const copilot = wave >= 2 ? Math.min(6, 1 + Math.floor((wave - 2) / 2)) : 0;
  const glitch = wave >= 4 ? Math.min(4, 1 + Math.floor((wave - 4) / 3)) : 0;
  const scraper = wave >= 3 ? Math.min(2, 1 + Math.floor((wave - 3) / 5)) : 0;
  const gpt = Math.max(0, total - deepseek - copilot - glitch - scraper);
  return [
    ...Array.from({ length: gpt }, () => "gpt"),
    ...Array.from({ length: copilot }, () => "copilot"),
    ...Array.from({ length: deepseek }, () => "deepseek"),
    ...Array.from({ length: glitch }, () => "glitch"),
    ...Array.from({ length: scraper }, () => "scraper")
  ];
}

function spawnWaveEnemies(waveNumber) {
  const wave = Math.max(1, Number(waveNumber) || 1);
  const roster = createWaveRoster(wave);
  const diffBase = state.settings.difficulty === "junior" ? 0.75 : state.settings.difficulty === "senior" ? 1.4 : 1;
  const waveSpeed = Math.min(1.55, 1 + (wave - 1) * 0.05);
  const starts = game.players.map((player) => ({ col: player.col, row: player.row }));
  const occupied = new Set([
    ...starts.map((p) => `${p.col},${p.row}`),
    ...game.enemies.map((enemy) => `${enemy.col},${enemy.row}`),
    ...game.tokensList.map((token) => `${token.col},${token.row}`)
  ]);

  roster.forEach((type, index) => {
    const candidates = [];
    for (let row = 1; row < GRID_ROWS - 1; row++) {
      for (let col = 1; col < GRID_COLS - 1; col++) {
        if (game.grid[row][col] !== 0 || occupied.has(`${col},${row}`)) continue;
        const minDistance = Math.min(...starts.map((p) => Math.hypot(col - p.col, row - p.row)));
        if (minDistance < 3) continue;
        candidates.push({ col, row, distance: minDistance });
      }
    }
    let pool = candidates;
    if (!pool.length) {
      for (let row = 1; row < GRID_ROWS - 1; row++) {
        for (let col = 1; col < GRID_COLS - 1; col++) {
          if (game.grid[row][col] !== 0 || occupied.has(`${col},${row}`)) continue;
          const minDistance = Math.min(...starts.map((p) => Math.hypot(col - p.col, row - p.row)));
          if (minDistance >= 2) pool.push({ col, row, distance: minDistance });
        }
      }
    }
    if (!pool.length) {
      for (let row = 1; row < GRID_ROWS - 1; row++) {
        for (let col = 1; col < GRID_COLS - 1; col++) {
          if (game.grid[row][col] === 0 && !occupied.has(`${col},${row}`)) pool.push({ col, row, distance: 0 });
        }
      }
    }
    if (!pool.length) return;
    pool.sort((a, b) => b.distance - a.distance);
    const topCount = Math.max(1, Math.ceil(pool.length * 0.65));
    const pick = pool[Math.floor(Math.random() * topCount)];
    occupied.add(`${pick.col},${pick.row}`);

    const enemyType = ["deepseek", "copilot", "glitch", "scraper"].includes(type) ? type : "gpt";
    const typeSpeed = enemyType === "deepseek" ? 0.82 : enemyType === "glitch" ? GLITCH_SPEED_MULT : enemyType === "scraper" ? SCRAPER_SPEED_MULT : 1;
    const rawSpeed = 86 * diffBase * waveSpeed * typeSpeed;
    const speed = Math.min(enemyType === "glitch" || enemyType === "scraper" ? 210 : 170, rawSpeed);
    const vx = index % 2 === 0 ? 1 : -1;
    game.enemies.push(buildEnemyObject(enemyType, pick, {
      speed,
      vx,
      vy: 0,
      ...(enemyType === "deepseek" ? { shotCooldown: 1.8 + Math.random() * 0.8 } : {})
    }));
  });
}

// ==========================================
// 4.3. PVP-ДУЕЛЬ: ДВІ ІДЕНТИЧНІ КАРТИ 9x9
// ==========================================
function buildPvpLayoutTemplate() {
  return {
    cols: 9,
    rows: 9,
    playerStart: { col: 1, row: 1 },
    walls: [[2, 2], [6, 2], [2, 6], [6, 6]],
    firewalls: [[4, 4], [4, 5]],
    tokens: [[7, 1], [1, 7], [7, 7], [3, 4], [5, 4], [4, 2]],
    enemies: [
      { type: "gpt", col: 7, row: 6 },
      { type: "gpt", col: 1, row: 5 },
      { type: "deepseek", col: 7, row: 3 }
    ]
  };
}

function createPvpWorldFromTemplate(template, side) {
  const { cols, rows } = template;
  const grid = Array.from({ length: rows }, (_, row) => Array.from({ length: cols }, (_, col) => {
    if (row === 0 || row === rows - 1 || col === 0 || col === cols - 1) return 1;
    return 0;
  }));
  template.walls.forEach(([col, row]) => { grid[row][col] = 1; });
  template.firewalls.forEach(([col, row]) => { grid[row][col] = 2; });
  const wallVariants = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => ((row * 7 + col * 11) % 4) + 1));

  const start = template.playerStart;
  const isLeft = side === "left";
  const player = {
    id: isLeft ? 1 : 2,
    label: isLeft ? "P1" : "P2",
    col: start.col, row: start.row,
    x: (start.col + 0.5) * TILE_SIZE, y: (start.row + 0.5) * TILE_SIZE,
    vx: 0, vy: 0,
    dir: isLeft ? "right" : "left",
    dirX: 0, dirY: 0,
    facingDir: isLeft ? "right" : "left",
    idleTimer: 3.5,
    color: isLeft ? (state.profile?.color || "#38bdf8") : "#f97316",
    tokenType: "any",
    labelSide: side,
    lastMoveAt: 0,
    bombCooldown: 0,
    collected: 0,
    eliminated: false
  };

  const tokensList = template.tokens.map(([col, row]) => ({ col, row, type: "any" }));
  const diffBase = state.settings.difficulty === "junior" ? 0.8 : state.settings.difficulty === "senior" ? 1.2 : 1;
  const enemies = template.enemies.map((spec, index) => {
    const isDeepSeek = spec.type === "deepseek";
    const vx = index % 2 === 0 ? -1 : 1;
    return {
      col: spec.col, row: spec.row,
      x: (spec.col + 0.5) * TILE_SIZE, y: (spec.row + 0.5) * TILE_SIZE,
      targetCol: null, targetRow: null,
      speed: 82 * diffBase * (isDeepSeek ? 0.85 : 1),
      vx, vy: 0, dir: vx > 0 ? "right" : "left",
      name: isDeepSeek ? "DeepSeek Droid" : "GPT",
      sprite: isDeepSeek ? "deepseek" : "gpt",
      ai: isDeepSeek ? "chase" : "random",
      type: isDeepSeek ? "deepseek" : "gpt",
      canShoot: isDeepSeek,
      ...(isDeepSeek ? { shotCooldown: 2.4 } : {})
    };
  });

  const bombsMax = getMaxBombs(getEmpBombLevelFromProfile());
  const maxHp = isHardcoreProfile() ? 1 : 3;
  initPlayerAbilityFields(player);
  const world = {
    side,
    label: isLeft ? "P1" : "P2",
    grid,
    wallVariants,
    tokensList,
    tokensTotal: tokensList.length,
    enemies,
    projectiles: [],
    particles: [],
    bombs: [],
    explosions: [],
    players: [player],
    player,
    hp: maxHp,
    maxHp,
    invulnTimer: 0,
    shakeTime: 0,
    bombsLeft: bombsMax,
    bombsMax,
    score: 0,
    elapsed: 0,
    finished: false,
    finishTime: null,
    resultTime: null,
    spawn: { ...start }
  };
  resetWorldSpecialState(world);
  world.teleports = generateTeleportPairs(world, cols, rows, [{ col: start.col, row: start.row }, ...tokensList]);
  return world;
}

function initPvpArena() {
  GRID_COLS = 9;
  GRID_ROWS = 9;
  canvas.width = GRID_COLS * TILE_SIZE * 2;
  canvas.height = GRID_ROWS * TILE_SIZE;
  ctx.imageSmoothingEnabled = false;
  if (canvas.parentElement) {
    canvas.parentElement.style.aspectRatio = "2 / 1";
    canvas.parentElement.style.setProperty("--arena-ratio", "2");
    canvas.parentElement.classList.add("is-pvp");
  }
  const template = buildPvpLayoutTemplate();
  const left = createPvpWorldFromTemplate(template, "left");
  const right = createPvpWorldFromTemplate(template, "right");
  game.pvp = { left, right, finished: false, winner: null, winnerReason: null };
  // Дзеркалимо лівий світ у game для сумісності зі спільними рендер-хелперами.
  game.grid = left.grid;
  game.wallVariants = left.wallVariants;
  game.tokensList = left.tokensList;
  game.enemies = left.enemies;
  game.projectiles = left.projectiles;
  game.particles = left.particles;
  game.players = left.players;
  game.bombs = left.bombs;
  game.explosions = left.explosions;
}
