// ==========================================
// 7. ІНТЕРАКТИВНИЙ ХАБ (CANVAS-КІМНАТА)
// ==========================================
function isHubActive() {
  if (!state.profile || state.activeStep !== "step-hub") return false;
  if (hub.modalOpen) return false;
  if (typeof isAdminMenuOpen === "function" && isAdminMenuOpen()) return false;
  const profileSection = document.getElementById("section-profile");
  if (profileSection?.classList.contains("active")) return false;
  const step = document.getElementById("step-hub");
  return Boolean(step && !step.classList.contains("hidden"));
}

function startHubLoop() {
  if (hub.running) return;
  if (!hub.grid.length || !hub.player) initHubMap();
  hub.running = true;
  hub.lastTime = performance.now();
  hub.keys.clear();
  hub.rafId = requestAnimationFrame(hubLoop);
  drawHub(performance.now());
}

function stopHubLoop() {
  hub.running = false;
  if (hub.rafId) cancelAnimationFrame(hub.rafId);
  hub.rafId = null;
  hub.keys.clear();
  if (typeof onHubProximityLeave === "function") onHubProximityLeave();
  const notice = document.getElementById("hub-lock-notice");
  if (notice) notice.classList.add("hidden");
  hub.lockNoticeVisible = false;
}

function hubLoop() {
  if (!hub.running) return;
  if (!isHubActive()) {
    hub.running = false;
    hub.rafId = null;
    return;
  }
  const now = performance.now();
  const previousTime = Number.isFinite(hub.lastTime) ? hub.lastTime : now;
  const dt = Math.min(Math.max(0, (now - previousTime) / 1000), 0.1);
  hub.lastTime = now;
  updateHub(dt);
  drawHub(now);
  hub.rafId = requestAnimationFrame(hubLoop);
}

function getHubObjectHitboxRect(obj, W = hubCanvas.width, H = hubCanvas.height) {
  const hb = obj.hitbox || { x: 0, y: 0, w: 0, h: 0 };
  return { x: hb.x * W, y: hb.y * H, w: hb.w * W, h: hb.h * H };
}

function getHubObjectCenter(obj) {
  const x = obj.relX * hubCanvas.width;
  const y = obj.relY * hubCanvas.height;
  return { x, y, feetY: getHubFeetY(y) };
}

function canWalkHubCell(col, row) {
  if (hub.grid[row]?.[col] !== 0) return false;
  const W = hubCanvas.width;
  const H = hubCanvas.height;
  const cx = (col + 0.5) * HUB_TILE;
  const cy = (row + 0.5) * HUB_TILE;
  const objects = [HUB_COFFEE, HUB_LEADERBOARD_STAND];
  for (const obj of objects) {
    const rect = getHubObjectHitboxRect(obj, W, H);
    if (cx >= rect.x && cx <= rect.x + rect.w && cy >= rect.y && cy <= rect.y + rect.h) return false;
  }
  return true;
}

function triggerHubCoffeeFx() {
  if (!hub.coffeeFx) hub.coffeeFx = { timer: 0, duration: 1.5 };
  hub.coffeeFx.duration = 1.5;
  hub.coffeeFx.timer = 1.5;
}

function updateHub(dt) {
  if (!hub.player || !hub.grid.length) return;
  const player = hub.player;
  hub.npcZonePulse += dt;

  const left = hub.keys.has("KeyA") || hub.keys.has("ArrowLeft");
  const right = hub.keys.has("KeyD") || hub.keys.has("ArrowRight");
  const up = hub.keys.has("KeyW") || hub.keys.has("ArrowUp");
  const down = hub.keys.has("KeyS") || hub.keys.has("ArrowDown");
  let wantedX = Number(right) - Number(left);
  let wantedY = Number(down) - Number(up);
  if (wantedX && wantedY) {
    if (player.dirX) wantedY = 0;
    else wantedX = 0;
  }
  if (wantedX || wantedY) {
    player.facingDir = wantedX > 0 ? "right" : wantedX < 0 ? "left" : wantedY > 0 ? "down" : "up";
    player.idleTimer = 3.5;
  } else {
    player.idleTimer = Math.max(0, (player.idleTimer || 0) - dt);
  }

  const speed = HUB_TILE * 3.6 * dt;
  const centerX = (player.col + 0.5) * HUB_TILE;
  const centerY = (player.row + 0.5) * HUB_TILE;
  const offsetX = player.x - centerX;
  const offsetY = player.y - centerY;
  const atCenter = Math.abs(offsetX) <= speed && Math.abs(offsetY) <= speed;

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
  } else if ((wantedX && player.dirY) || (wantedY && player.dirX)) {
    const closeToCenter = player.dirX ? Math.abs(offsetX) <= speed : Math.abs(offsetY) <= speed;
    if (closeToCenter) {
      player.x = centerX;
      player.y = centerY;
      player.col = Math.round(player.x / HUB_TILE - 0.5);
      player.row = Math.round(player.y / HUB_TILE - 0.5);
      player.dirX = wantedX;
      player.dirY = wantedY;
    }
  }

  const nextCol = player.col + player.dirX;
  const nextRow = player.row + player.dirY;
  if (player.dirX || player.dirY) {
    if (!canWalkHubCell(nextCol, nextRow)) {
      player.x = centerX;
      player.y = centerY;
      player.dirX = 0;
      player.dirY = 0;
    } else {
      const targetX = (nextCol + 0.5) * HUB_TILE;
      const targetY = (nextRow + 0.5) * HUB_TILE;
      if (player.dirX) player.x += Math.sign(targetX - player.x) * Math.min(speed, Math.abs(targetX - player.x));
      else player.y += Math.sign(targetY - player.y) * Math.min(speed, Math.abs(targetY - player.y));
      if (player.x !== centerX || player.y !== centerY) player.idleTimer = 3.5;
      if (player.x === targetX && player.y === targetY) {
        player.col = nextCol;
        player.row = nextRow;
      }
    }
  }

  const npcCenterX = (HUB_NPC.col + 0.5) * HUB_TILE;
  const npcCenterY = (HUB_NPC.row + 0.5) * HUB_TILE;
  const npcDistance = Math.hypot(player.x - npcCenterX, player.y - npcCenterY) / HUB_TILE;
  const nearNpc = npcDistance <= 2.2;
  if (nearNpc !== hub.nearNpc) {
    hub.nearNpc = nearNpc;
    if (nearNpc) {
      if (typeof onHubNpcProximityEnter === "function") onHubNpcProximityEnter();
    } else if (typeof onHubNpcProximityLeave === "function") {
      onHubNpcProximityLeave();
    }
  }

  let nearestPortal = null;
  let bestPortalDistance = Infinity;
  HUB_PORTALS.forEach((portal) => {
    const px = (portal.col + 0.5) * HUB_TILE;
    const py = (portal.row + 0.5) * HUB_TILE;
    const dist = Math.hypot(player.x - px, player.y - py) / HUB_TILE;
    if (dist <= 2.0 && dist < bestPortalDistance) {
      bestPortalDistance = dist;
      nearestPortal = portal;
    }
  });
  hub.nearPortalId = nearestPortal ? nearestPortal.id : null;

  const archiveX = HUB_ARCHIVE.relX * hubCanvas.width;
  const archiveY = HUB_ARCHIVE.relY * hubCanvas.height;
  hub.nearArchive = Math.hypot(player.x - archiveX, player.y - archiveY) / HUB_TILE <= HUB_ARCHIVE.triggerRadius;

  const coffee = getHubObjectCenter(HUB_COFFEE);
  hub.nearCoffee = Math.hypot(player.x - coffee.x, player.y - coffee.y) / HUB_TILE <= HUB_COFFEE.triggerRadius;
  const stand = getHubObjectCenter(HUB_LEADERBOARD_STAND);
  hub.nearLeaderboard = Math.hypot(player.x - stand.x, player.y - stand.y) / HUB_TILE <= HUB_LEADERBOARD_STAND.triggerRadius;
  if (hub.coffeeFx && hub.coffeeFx.timer > 0) {
    hub.coffeeFx.timer = Math.max(0, hub.coffeeFx.timer - dt);
  }

  const lockedNear = Boolean(nearestPortal && nearestPortal.requiresDuo && state.selectedMode !== "duo");
  if (lockedNear !== Boolean(hub.lockNoticeVisible)) {
    hub.lockNoticeVisible = lockedNear;
    const notice = document.getElementById("hub-lock-notice");
    if (notice) notice.classList.toggle("hidden", !lockedNear);
  }
}

function handleHubInteraction() {
  if (!hub.player || hub.modalOpen) return;
  const player = hub.player;

  let nearestPortal = null;
  let bestDistance = Infinity;
  HUB_PORTALS.forEach((portal) => {
    const px = (portal.col + 0.5) * HUB_TILE;
    const py = (portal.row + 0.5) * HUB_TILE;
    const dist = Math.hypot(player.x - px, player.y - py) / HUB_TILE;
    if (dist <= 2.0 && dist < bestDistance) {
      bestDistance = dist;
      nearestPortal = portal;
    }
  });

  if (nearestPortal) {
    if (nearestPortal.requiresDuo && state.selectedMode !== "duo") {
      hub.lockNoticeVisible = true;
      document.getElementById("hub-lock-notice")?.classList.remove("hidden");
      showToast("PVP (ДУЕЛЬ) доступний лише у режимі Duo. Поверніться до [01. РЕЖИМ].");
      return;
    }
    if (typeof openHubPortal === "function") openHubPortal(nearestPortal.id);
    return;
  }

  const archiveX = HUB_ARCHIVE.relX * hubCanvas.width;
  const archiveY = HUB_ARCHIVE.relY * hubCanvas.height;
  const archiveDistance = Math.hypot(player.x - archiveX, player.y - archiveY) / HUB_TILE;
  if (archiveDistance <= HUB_ARCHIVE.triggerRadius && typeof openArchiveModal === "function") {
    openArchiveModal();
    return;
  }

  const npcCenterX = (HUB_NPC.col + 0.5) * HUB_TILE;
  const npcCenterY = (HUB_NPC.row + 0.5) * HUB_TILE;
  const npcDistance = Math.hypot(player.x - npcCenterX, player.y - npcCenterY) / HUB_TILE;
  if (npcDistance <= 2.2 && typeof openLoadoutModal === "function") {
    openLoadoutModal();
    return;
  }

  const coffee = getHubObjectCenter(HUB_COFFEE);
  const coffeeDistance = Math.hypot(player.x - coffee.x, player.y - coffee.y) / HUB_TILE;
  if (coffeeDistance <= HUB_COFFEE.triggerRadius) {
    if (typeof buyCoffee === "function") buyCoffee("machine");
    return;
  }

  const stand = getHubObjectCenter(HUB_LEADERBOARD_STAND);
  const standDistance = Math.hypot(player.x - stand.x, player.y - stand.y) / HUB_TILE;
  if (standDistance <= HUB_LEADERBOARD_STAND.triggerRadius && typeof openHubRecordsModal === "function") {
    openHubRecordsModal();
  }
}

function handleHubKeyDown(e) {
  if (!isHubActive()) return;
  if (typeof isAdminMenuOpen === "function" && isAdminMenuOpen()) return;
  if (e.target && (e.target.matches?.("input, textarea, select") || e.target.isContentEditable)) return;
  const code = e.code;
  if (code === "Space" || e.key === " ") {
    e.preventDefault();
    return;
  }
  const movementKeys = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
  if (movementKeys.includes(code)) {
    hub.keys.add(code);
    if (code.startsWith("Arrow")) e.preventDefault();
    return;
  }
  if (e.repeat) return;
  if ((code === "KeyE" || code === "Enter" || code === "NumpadEnter") && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
    if (code === "Enter" || code === "NumpadEnter") e.preventDefault();
    handleHubInteraction();
  }
}

function handleHubKeyUp(e) {
  hub.keys.delete(e.code);
}

// ---------- Рендер хабу ----------
function drawHubFallback(now) {
  const w = hubCanvas.width, h = hubCanvas.height, T = HUB_TILE;
  hubCtx.fillStyle = "#0b0e14";
  hubCtx.fillRect(0, 0, w, h);

  for (let row = 0; row < HUB_ROWS; row++) {
    for (let col = 0; col < HUB_COLS; col++) {
      const x = col * T, y = row * T;
      const solid = hub.grid[row][col] === 1;
      if (!solid) {
        hubCtx.fillStyle = (row + col) % 2 === 0 ? "#0b0e14" : "#131b26";
        hubCtx.fillRect(x, y, T, T);
        hubCtx.strokeStyle = "rgba(28,36,48,0.85)";
        hubCtx.lineWidth = 1;
        hubCtx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
        continue;
      }

      const isOuter = row === 0 || row === HUB_ROWS - 1 || col === 0 || col === HUB_COLS - 1;
      const isPartition = (row === 8 || row === 9) && col > 0 && col < HUB_COLS - 1;
      const isDesk = row >= 20 && row <= 21 && col >= 2 && col <= 7;
      const isRack = (col === 1 || col === HUB_COLS - 2) && !isDesk;

      if (isDesk) {
        hubCtx.fillStyle = row === 20 ? "#7c4a24" : "#5b3418";
        hubCtx.fillRect(x, y, T, T);
        hubCtx.fillStyle = "#3b2110";
        hubCtx.fillRect(x, y + T - 4, T, 4);
        continue;
      }

      hubCtx.fillStyle = isOuter ? "#070a0f" : isPartition ? "#1c2430" : "#131b26";
      hubCtx.fillRect(x, y, T, T);
      hubCtx.strokeStyle = "#1c2430";
      hubCtx.lineWidth = 2;
      hubCtx.strokeRect(x + 1, y + 1, T - 2, T - 2);

      if (isRack) {
        hubCtx.fillStyle = "#1c2430";
        hubCtx.fillRect(x + 3, y + 3, T - 6, T - 6);
        hubCtx.fillStyle = "#0b0e14";
        hubCtx.fillRect(x + 6, y + 6, T - 12, T - 12);
        for (let led = 0; led < 3; led++) {
          const hue = (row + col + led) % 3 === 0 ? "#ef4444" : (row + col + led) % 2 === 0 ? "#38bdf8" : "#00ff9d";
          hubCtx.fillStyle = hue;
          hubCtx.fillRect(x + 9 + led * 5, y + 8 + ((led + row) % 2) * 8, 3, 3);
        }
        hubCtx.fillStyle = "rgba(239,68,68,0.5)";
        hubCtx.fillRect(x, y + T / 2 - 1, 2, 2);
      }
    }
  }

  // Неонові кабелі вздовж стійок.
  const drawCable = (x1, y1, x2, y2, color) => {
    hubCtx.save();
    hubCtx.strokeStyle = color;
    hubCtx.lineWidth = 2;
    hubCtx.shadowColor = color;
    hubCtx.shadowBlur = 6;
    hubCtx.beginPath();
    hubCtx.moveTo(x1, y1);
    hubCtx.lineTo(x2, y2);
    hubCtx.stroke();
    hubCtx.restore();
  };
  drawCable(1.5 * T, 10.5 * T, 1.5 * T, 23.5 * T, "#ef4444");
  drawCable(24.5 * T, 10.5 * T, 24.5 * T, 23.5 * T, "#38bdf8");
  drawCable(2.5 * T, 8.5 * T, 10.5 * T, 8.5 * T, "#38bdf8");
  drawCable(15.5 * T, 8.5 * T, 23.5 * T, 8.5 * T, "#ef4444");

  // Дверний прохід.
  hubCtx.fillStyle = "#0b0e14";
  hubCtx.fillRect(11 * T, 8 * T, 4 * T, 2 * T);
  hubCtx.fillStyle = "#38bdf8";
  hubCtx.fillRect(11 * T, 8 * T, 3, 2 * T);
  hubCtx.fillRect(15 * T - 3, 8 * T, 3, 2 * T);

  // Стіл: монітори, лампа, чашка, крісло.
  const deskX = 2 * T, deskY = 20 * T;
  hubCtx.fillStyle = "#2b180c";
  hubCtx.fillRect(deskX + 14, deskY - 16, 26, 18);
  hubCtx.fillStyle = "#0b0e14";
  hubCtx.fillRect(deskX + 17, deskY - 13, 20, 12);
  hubCtx.fillStyle = "#00ff9d";
  hubCtx.fillRect(deskX + 19, deskY - 11, 16, 2);
  hubCtx.fillRect(deskX + 19, deskY - 7, 11, 2);
  hubCtx.fillStyle = "#2b180c";
  hubCtx.fillRect(deskX + 58, deskY - 16, 26, 18);
  hubCtx.fillStyle = "#0b0e14";
  hubCtx.fillRect(deskX + 61, deskY - 13, 20, 12);
  hubCtx.fillStyle = "#00ff9d";
  hubCtx.fillRect(deskX + 63, deskY - 11, 16, 2);
  hubCtx.fillRect(deskX + 63, deskY - 7, 9, 2);
  // лампа
  hubCtx.fillStyle = "#f59e0b";
  hubCtx.fillRect(deskX + 48, deskY - 24, 8, 6);
  hubCtx.fillStyle = "#fde68a";
  hubCtx.fillRect(deskX + 46, deskY - 20, 12, 5);
  hubCtx.fillStyle = "#475569";
  hubCtx.fillRect(deskX + 51, deskY - 15, 2, 15);
  // чашка
  hubCtx.fillStyle = "#e2e8f0";
  hubCtx.fillRect(deskX + 104, deskY - 8, 9, 9);
  hubCtx.fillStyle = "#7c4a24";
  hubCtx.fillRect(deskX + 106, deskY - 10, 5, 2);
  // крісло
  hubCtx.fillStyle = "#1c2430";
  hubCtx.fillRect(4 * T + 3, 22 * T + 2, T - 6, T - 8);
  hubCtx.fillStyle = "#253347";
  hubCtx.fillRect(4 * T + 6, 22 * T + 4, T - 12, T - 16);
  hubCtx.fillStyle = "#0b0e14";
  hubCtx.fillRect(4 * T + T / 2 - 2, 22 * T + T - 6, 4, 6);
}

function drawPixelTag(text, centerX, topY, color, bg = "rgba(7,11,14,0.92)") {
  hubCtx.save();
  hubCtx.font = "bold 10px 'JetBrains Mono', monospace";
  hubCtx.textAlign = "center";
  hubCtx.textBaseline = "top";
  const width = hubCtx.measureText(text).width + 12;
  const x = Math.max(2, Math.min(hubCanvas.width - width - 2, centerX - width / 2));
  hubCtx.fillStyle = bg;
  hubCtx.fillRect(x, topY, width, 16);
  hubCtx.strokeStyle = color;
  hubCtx.lineWidth = 1;
  hubCtx.strokeRect(x + 0.5, topY + 0.5, width - 1, 15);
  hubCtx.fillStyle = color;
  hubCtx.fillText(text, x + width / 2, topY + 3);
  hubCtx.restore();
}

function drawLockIcon(centerX, centerY, color) {
  hubCtx.save();
  hubCtx.fillStyle = color;
  hubCtx.fillRect(centerX - 9, centerY - 2, 18, 14);
  hubCtx.strokeStyle = color;
  hubCtx.lineWidth = 4;
  hubCtx.beginPath();
  hubCtx.arc(centerX, centerY - 2, 7, Math.PI, 0);
  hubCtx.stroke();
  hubCtx.fillStyle = "#070b0e";
  hubCtx.fillRect(centerX - 2, centerY + 3, 4, 5);
  hubCtx.restore();
}

function getHubPortalFrameRect(portalId) {
  const rel = HUB_PORTAL_FRAMES[portalId] || { x: 0, y: 0, w: 0.1, h: 0.175 };
  const W = hubCanvas.width;
  const H = hubCanvas.height;
  const x = rel.x * W;
  const y = rel.y * H;
  const w = rel.w * W;
  const h = rel.h * H;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2, bottom: y + h };
}

function getHubFeetY(centerY) {
  return centerY + HUB_TILE * 0.38;
}

function drawHubPortalsOverlay(now) {
  HUB_PORTALS.forEach((portal, index) => {
    const frame = getHubPortalFrameRect(portal.id);
    const locked = portal.requiresDuo && state.selectedMode !== "duo";
    const color = locked ? "#f97316" : portal.color;
    const pulse = 0.5 + 0.5 * Math.sin(now / 340 + index * 1.7);
    const isNear = hub.nearPortalId === portal.id;

    drawPixelTag(locked ? "[ТІЛЬКИ DUO]" : portal.title, frame.cx, frame.y - 22, color);

    hubCtx.save();
    hubCtx.strokeStyle = color;
    hubCtx.lineWidth = 3;
    hubCtx.globalAlpha = locked ? 0.42 : 0.72 + pulse * 0.24;
    hubCtx.shadowColor = color;
    hubCtx.shadowBlur = locked ? 0 : 7 + pulse * 5;
    const fx = Math.round(frame.x) + 0.5;
    const fy = Math.round(frame.y) + 0.5;
    const fw = Math.round(frame.w);
    const fh = Math.round(frame.h);
    hubCtx.strokeRect(fx, fy, fw, fh);

    if (isNear && !locked) {
      hubCtx.globalAlpha = 0.55 + 0.35 * pulse;
      hubCtx.lineWidth = 2;
      hubCtx.shadowBlur = 12 + pulse * 6;
      hubCtx.strokeRect(fx, fy, fw, fh);
    }
    hubCtx.restore();

    if (locked) {
      drawLockIcon(frame.cx, frame.cy, "#f97316");
    }
  });
}

function drawHubNpcZone(now) {
  const T = HUB_TILE;
  const nx = (HUB_NPC.col + 0.5) * T;
  const ny = (HUB_NPC.row + 0.5) * T;
  const feetY = getHubFeetY(ny);
  const pulse = 0.72 + 0.28 * Math.sin(now / 420);
  hubCtx.save();
  const zone = hubCtx.createRadialGradient(nx, feetY, 6, nx, feetY, T * 2.6);
  zone.addColorStop(0, `rgba(0,255,157,${0.2 * pulse})`);
  zone.addColorStop(0.55, `rgba(0,255,157,${0.09 * pulse})`);
  zone.addColorStop(1, "rgba(0,255,157,0)");
  hubCtx.fillStyle = zone;
  hubCtx.beginPath();
  hubCtx.arc(nx, feetY, T * 2.6, 0, Math.PI * 2);
  hubCtx.fill();
  hubCtx.globalAlpha = 0.55;
  hubCtx.strokeStyle = "#00ff9d";
  hubCtx.lineWidth = 1.5;
  hubCtx.beginPath();
  hubCtx.arc(nx, feetY, T * (1.45 + pulse * 0.12), 0, Math.PI * 2);
  hubCtx.stroke();
  hubCtx.restore();
}

function drawHubNpc() {
  const T = HUB_TILE;
  const nx = (HUB_NPC.col + 0.5) * T;
  const ny = (HUB_NPC.row + 0.5) * T;
  const feetY = getHubFeetY(ny);
  const size = T * 1.6;
  const topY = feetY - size;

  hubCtx.save();
  hubCtx.fillStyle = "rgba(0,0,0,0.45)";
  hubCtx.beginPath();
  hubCtx.ellipse(nx, feetY, T * 0.46, T * 0.16, 0, 0, Math.PI * 2);
  hubCtx.fill();
  hubCtx.restore();

  drawSpriteOn(hubCtx, "SysAdmin", nx - size / 2, topY, size, size, () => {
    const s = size * 0.82;
    const x = nx - s / 2;
    const y = feetY - s;
    hubCtx.fillStyle = "#1c2430";
    hubCtx.fillRect(x + s * 0.18, y + s * 0.12, s * 0.64, s * 0.76);
    hubCtx.fillStyle = "#2d3d52";
    hubCtx.fillRect(x + s * 0.28, y, s * 0.44, s * 0.34);
    hubCtx.fillStyle = "#38bdf8";
    hubCtx.fillRect(x + s * 0.3, y + s * 0.14, s * 0.4, s * 0.12);
    hubCtx.fillStyle = "#f1f5f9";
    hubCtx.fillRect(x + s * 0.16, y + s * 0.48, s * 0.22, s * 0.22);
    hubCtx.fillStyle = "#00ff9d";
    hubCtx.fillRect(x + s * 0.14, y + s * 0.52, s * 0.26, s * 0.05);
  });

  hubCtx.save();
  hubCtx.font = "bold 9px 'JetBrains Mono', monospace";
  hubCtx.textAlign = "center";
  hubCtx.textBaseline = "bottom";
  const label = "SysAdmin";
  const width = hubCtx.measureText(label).width + 10;
  const labelBottom = topY - 4;
  hubCtx.fillStyle = "rgba(7,11,14,0.9)";
  hubCtx.fillRect(nx - width / 2, labelBottom - 14, width, 14);
  hubCtx.fillStyle = "#00ff9d";
  hubCtx.fillText(label, nx, labelBottom - 2);
  hubCtx.restore();
}

function drawHubArchiveZone(now) {
  const T = HUB_TILE;
  const ax = HUB_ARCHIVE.relX * hubCanvas.width;
  const ay = HUB_ARCHIVE.relY * hubCanvas.height;
  const feetY = getHubFeetY(ay);
  const pulse = 0.72 + 0.28 * Math.sin(now / 430 + 1.2);
  const radius = HUB_ARCHIVE.triggerRadius * T;
  hubCtx.save();
  const zone = hubCtx.createRadialGradient(ax, feetY, 5, ax, feetY, radius);
  zone.addColorStop(0, `rgba(56,189,248,${0.24 * pulse})`);
  zone.addColorStop(0.55, `rgba(251,191,36,${0.13 * pulse})`);
  zone.addColorStop(1, "rgba(251,191,36,0)");
  hubCtx.fillStyle = zone;
  hubCtx.beginPath();
  hubCtx.arc(ax, feetY, radius, 0, Math.PI * 2);
  hubCtx.fill();

  hubCtx.globalAlpha = hub.nearArchive ? 0.95 : 0.58;
  hubCtx.lineWidth = hub.nearArchive ? 2 : 1.5;
  hubCtx.strokeStyle = "#38bdf8";
  hubCtx.beginPath();
  hubCtx.arc(ax, feetY, T * (1.3 + pulse * 0.14), 0, Math.PI * 2);
  hubCtx.stroke();
  hubCtx.strokeStyle = "rgba(251,191,36,0.85)";
  hubCtx.beginPath();
  hubCtx.arc(ax, feetY, T * (1.55 + pulse * 0.1), 0, Math.PI * 2);
  hubCtx.setLineDash([4, 5]);
  hubCtx.stroke();
  hubCtx.restore();
}

function drawHubArchive(now) {
  const T = HUB_TILE;
  const ax = HUB_ARCHIVE.relX * hubCanvas.width;
  const ay = HUB_ARCHIVE.relY * hubCanvas.height;
  const feetY = getHubFeetY(ay);
  const size = T * 1.85;
  const topY = feetY - size;

  hubCtx.save();
  hubCtx.fillStyle = "rgba(0,0,0,0.45)";
  hubCtx.beginPath();
  hubCtx.ellipse(ax, feetY, T * 0.5, T * 0.16, 0, 0, Math.PI * 2);
  hubCtx.fill();
  hubCtx.restore();

  drawSpriteOn(hubCtx, "archive_terminal", ax - size / 2, topY, size, size, () => {
    const s = size * 0.86;
    const x = ax - s / 2;
    const y = feetY - s;
    const ledBlink = Math.floor(now / 420) % 2 === 0;
    hubCtx.save();
    hubCtx.imageSmoothingEnabled = false;
    hubCtx.fillStyle = "#0b0e14";
    hubCtx.fillRect(x, y, s, s);
    hubCtx.fillStyle = "#1c2430";
    hubCtx.fillRect(x + s * 0.08, y + s * 0.05, s * 0.68, s * 0.86);
    hubCtx.fillRect(x + s * 0.74, y + s * 0.22, s * 0.2, s * 0.46);
    hubCtx.fillStyle = "#253347";
    hubCtx.fillRect(x + s * 0.14, y + s * 0.14, s * 0.56, s * 0.34);
    hubCtx.fillStyle = "#06251f";
    hubCtx.fillRect(x + s * 0.18, y + s * 0.18, s * 0.48, s * 0.26);
    hubCtx.strokeStyle = "#34d399";
    hubCtx.lineWidth = 2;
    hubCtx.strokeRect(x + s * 0.18, y + s * 0.18, s * 0.48, s * 0.26);
    hubCtx.fillStyle = "#67e8f9";
    hubCtx.fillRect(x + s * 0.24, y + s * 0.23, s * 0.16, s * 0.13);
    hubCtx.fillRect(x + s * 0.24, y + s * 0.23, s * 0.06, s * 0.2);
    hubCtx.fillRect(x + s * 0.43, y + s * 0.23, s * 0.14, s * 0.16);
    hubCtx.fillRect(x + s * 0.43, y + s * 0.23, s * 0.14, s * 0.04);
    hubCtx.fillStyle = "#fbbf24";
    hubCtx.fillRect(x + s * 0.14, y + s * 0.08, s * 0.08, s * 0.04);
    hubCtx.fillStyle = ledBlink ? "#fbbf24" : "#92400e";
    hubCtx.fillRect(x + s * 0.58, y + s * 0.08, s * 0.08, s * 0.04);
    hubCtx.fillStyle = "#38bdf8";
    hubCtx.fillRect(x + s * 0.2, y + s * 0.62, s * 0.46, s * 0.04);
    hubCtx.fillStyle = "#94a3b8";
    for (let i = 0; i < 3; i++) {
      hubCtx.fillRect(x + s * 0.78, y + s * (0.26 + i * 0.14), s * 0.12, s * 0.08);
    }
    hubCtx.restore();
  });

  drawPixelTag(HUB_ARCHIVE.name, ax, topY - 21, "#67e8f9", "rgba(7,11,14,0.94)");
}

function drawHubInteractiveZone(now, obj, rgb, isNear, phase) {
  const T = HUB_TILE;
  const { x, feetY } = getHubObjectCenter(obj);
  const pulse = 0.72 + 0.28 * Math.sin(now / 430 + phase);
  const radius = obj.triggerRadius * T;
  hubCtx.save();
  const zone = hubCtx.createRadialGradient(x, feetY, 4, x, feetY, radius);
  zone.addColorStop(0, `rgba(${rgb},${(isNear ? 0.28 : 0.2) * pulse})`);
  zone.addColorStop(0.55, `rgba(${rgb},${(isNear ? 0.14 : 0.09) * pulse})`);
  zone.addColorStop(1, `rgba(${rgb},0)`);
  hubCtx.fillStyle = zone;
  hubCtx.beginPath();
  hubCtx.arc(x, feetY, radius, 0, Math.PI * 2);
  hubCtx.fill();

  hubCtx.globalAlpha = isNear ? 0.95 : 0.55;
  hubCtx.strokeStyle = `rgba(${rgb},0.9)`;
  hubCtx.lineWidth = isNear ? 2 : 1.5;
  hubCtx.beginPath();
  hubCtx.arc(x, feetY, T * (0.78 + pulse * 0.1), 0, Math.PI * 2);
  hubCtx.stroke();
  hubCtx.globalAlpha = isNear ? 0.65 : 0.32;
  hubCtx.setLineDash([4, 5]);
  hubCtx.beginPath();
  hubCtx.arc(x, feetY, radius - 2, 0, Math.PI * 2);
  hubCtx.stroke();
  hubCtx.setLineDash([]);
  hubCtx.restore();
}

function drawHubCoffeeMachine(now) {
  const T = HUB_TILE;
  const { x: cx, feetY } = getHubObjectCenter(HUB_COFFEE);
  const w = T * 0.98;
  const h = T * 1.18;
  const left = cx - w / 2;
  const top = feetY - h;

  hubCtx.save();
  hubCtx.fillStyle = "rgba(0,0,0,0.42)";
  hubCtx.beginPath();
  hubCtx.ellipse(cx, feetY, T * 0.46, T * 0.15, 0, 0, Math.PI * 2);
  hubCtx.fill();
  hubCtx.restore();

  drawSpriteOn(hubCtx, "coffee_machine", left, top, w, h, () => {
    const x = Math.round(left);
    const y = Math.round(top);
    const iw = Math.round(w);
    const ih = Math.round(h);
    const greenOn = Math.floor(now / 480) % 2 === 0;
    hubCtx.save();
    hubCtx.imageSmoothingEnabled = false;
    // корпус автомата
    hubCtx.fillStyle = "#0b0e14";
    hubCtx.fillRect(x, y, iw, ih);
    hubCtx.fillStyle = "#1f2937";
    hubCtx.fillRect(x + 2, y + 2, iw - 4, ih - 4);
    hubCtx.fillStyle = "#f59e0b";
    hubCtx.fillRect(x, y + 4, 2, ih - 8);
    hubCtx.fillRect(x + iw - 2, y + 4, 2, ih - 8);
    // верхня панель
    hubCtx.fillStyle = "#0b1220";
    hubCtx.fillRect(x + 3, y + 3, iw - 6, 7);
    // екран/меню
    hubCtx.fillStyle = "#06251f";
    hubCtx.fillRect(x + 4, y + 12, iw - 8, 7);
    hubCtx.fillStyle = "#34d399";
    hubCtx.fillRect(x + 6, y + 14, Math.max(4, iw - 16), 2);
    // індикатор: зелений / бурштиновий блимають по черзі
    hubCtx.fillStyle = greenOn ? "#22c55e" : "#14532d";
    hubCtx.fillRect(x + iw - 8, y + 13, 3, 3);
    hubCtx.fillStyle = greenOn ? "#78350f" : "#fbbf24";
    hubCtx.fillRect(x + iw - 13, y + 13, 3, 3);
    // сопло й чашка
    hubCtx.fillStyle = "#94a3b8";
    hubCtx.fillRect(Math.round(cx) - 2, y + 20, 4, 5);
    hubCtx.fillStyle = "#e2e8f0";
    hubCtx.fillRect(Math.round(cx) - 4, y + 26, 8, 5);
    hubCtx.fillStyle = "#7c4a24";
    hubCtx.fillRect(Math.round(cx) - 3, y + 26, 6, 2);
    // панель монет/кнопок і піддон
    hubCtx.fillStyle = "#475569";
    hubCtx.fillRect(x + 4, y + ih - 12, 5, 6);
    hubCtx.fillStyle = "#fbbf24";
    hubCtx.fillRect(x + 5, y + ih - 10, 3, 2);
    hubCtx.fillStyle = "#334155";
    hubCtx.fillRect(x + 3, y + ih - 4, iw - 6, 3);
    hubCtx.restore();
  });

  const labelY = feetY - T * 1.2 - 21;
  drawPixelTag("КАВА", cx, labelY, "#fbbf24", "rgba(7,11,14,0.94)");
}

function drawHubLeaderboardStand(now) {
  const T = HUB_TILE;
  const { x: cx, feetY } = getHubObjectCenter(HUB_LEADERBOARD_STAND);
  const w = T * 1.14;
  const h = T * 1.2;
  const left = cx - w / 2;
  const top = feetY - h;

  hubCtx.save();
  hubCtx.fillStyle = "rgba(0,0,0,0.42)";
  hubCtx.beginPath();
  hubCtx.ellipse(cx, feetY, T * 0.5, T * 0.15, 0, 0, Math.PI * 2);
  hubCtx.fill();
  hubCtx.restore();

  drawSpriteOn(hubCtx, "leaderboard_stand", left, top, w, h, () => {
    const mx = Math.round(left);
    const my = Math.round(top);
    const mw = Math.round(w);
    const mh = Math.round(h * 0.74);
    const screenX = mx + 3;
    const screenY = my + 4;
    const screenW = mw - 6;
    const screenH = mh - 8;
    hubCtx.save();
    hubCtx.imageSmoothingEnabled = false;
    // підставка
    hubCtx.fillStyle = "#1f2937";
    hubCtx.fillRect(Math.round(cx - w * 0.28), feetY - 4, Math.round(w * 0.56), 4);
    hubCtx.fillStyle = "#334155";
    hubCtx.fillRect(Math.round(cx) - 2, my + mh - 2, 4, Math.max(2, Math.round(feetY - 4 - (my + mh - 2))));
    // широкий неоновий монітор
    hubCtx.fillStyle = "#0b1220";
    hubCtx.fillRect(mx, my, mw, mh);
    hubCtx.strokeStyle = "#22d3ee";
    hubCtx.lineWidth = 2;
    hubCtx.strokeRect(mx + 1, my + 1, mw - 2, mh - 2);
    hubCtx.fillStyle = "#071a24";
    hubCtx.fillRect(screenX, screenY, screenW, screenH);
    // рядки рейтингу, що рухаються
    const rowCount = 4;
    const rowH = Math.max(3, Math.floor(screenH / rowCount));
    for (let i = 0; i < rowCount; i++) {
      const rowY = screenY + 1 + i * rowH;
      const rankColor = i === 0 ? "#fde047" : i === 1 ? "#67e8f9" : "#22c55e";
      const barColor = i === 0 ? "#fbbf24" : "#22d3ee";
      const maxBar = Math.max(2, screenW - 6);
      const barLen = Math.min(maxBar, 5 + ((i * 4 + Math.floor(now / 170)) % maxBar));
      hubCtx.fillStyle = rankColor;
      hubCtx.fillRect(screenX + 1, rowY + 1, 2, 2);
      hubCtx.fillStyle = barColor;
      hubCtx.fillRect(screenX + 4, rowY + 1, barLen, 2);
      if (rowY + 3 < screenY + screenH) {
        const thinLen = Math.min(maxBar, 3 + ((i * 3 + Math.floor(now / 240)) % maxBar));
        hubCtx.fillStyle = "rgba(103,232,249,0.42)";
        hubCtx.fillRect(screenX + 4, rowY + 4, thinLen, 1);
      }
    }
    // біжучий сканлайн і статусний піксель
    const scanY = screenY + (Math.floor(now / 22) % Math.max(1, screenH));
    hubCtx.fillStyle = "rgba(103,232,249,0.18)";
    hubCtx.fillRect(screenX, scanY, screenW, 1);
    hubCtx.fillStyle = Math.floor(now / 500) % 2 === 0 ? "#f472b6" : "#831843";
    hubCtx.fillRect(mx + mw - 5, my + 2, 2, 2);
    hubCtx.restore();
  });

  const labelY = feetY - T * 1.2 - 21;
  drawPixelTag("ТОП-10", cx, labelY, "#67e8f9", "rgba(7,11,14,0.94)");
}

function drawHubCoffeeFx(now) {
  const fx = hub.coffeeFx;
  if (!fx || fx.timer <= 0) return;
  const T = HUB_TILE;
  const duration = Math.max(0.1, Number(fx.duration) || 1.5);
  const elapsed = Math.max(0, duration - fx.timer);
  const fade = Math.max(0, Math.min(1, fx.timer / 0.4));
  const { x: cx, feetY } = getHubObjectCenter(HUB_COFFEE);
  const nozzleY = feetY - T * 0.9;

  hubCtx.save();
  // піксельна пара над кавоматом
  for (let i = 0; i < 6; i++) {
    const local = (elapsed * 0.95 + i * 0.17) % 1;
    const px = Math.round(cx + Math.sin(i * 1.7 + elapsed * 4) * 8 - 2);
    const py = Math.round(nozzleY - local * 26);
    const alpha = Math.sin(local * Math.PI) * fade * 0.85;
    if (alpha <= 0.02) continue;
    hubCtx.fillStyle = `rgba(226,232,240,${alpha.toFixed(3)})`;
    const puff = 2 + (i % 2) * 2;
    hubCtx.fillRect(px, py, puff, puff);
  }
  // напис +кофеїн над автоматом і над героєм
  const lift = Math.min(12, elapsed * 11);
  hubCtx.font = "bold 10px 'JetBrains Mono', monospace";
  hubCtx.textAlign = "center";
  hubCtx.textBaseline = "middle";
  hubCtx.globalAlpha = fade;
  hubCtx.fillStyle = "#0b0e14";
  hubCtx.fillText("+кофеїн", cx + 1, feetY - T * 1.5 - lift + 1);
  hubCtx.fillStyle = "#fde68a";
  hubCtx.fillText("+кофеїн", cx, feetY - T * 1.5 - lift);
  if (hub.player) {
    const heroTop = getHubFeetY(hub.player.y) - T * 1.75 - lift;
    hubCtx.fillStyle = "#0b0e14";
    hubCtx.fillText("+кофеїн", hub.player.x + 1, heroTop + 1);
    hubCtx.fillStyle = "#fbbf24";
    hubCtx.fillText("+кофеїн", hub.player.x, heroTop);
  }
  hubCtx.restore();
}

function drawHubPlayer() {
  if (!hub.player) return;
  const T = HUB_TILE;
  const p = hub.player;
  const suffix = p.idleTimer > 0 ? (p.facingDir || "up") : "down";
  const size = T * 1.5;
  const feetY = getHubFeetY(p.y);
  const topY = feetY - size;

  hubCtx.save();
  hubCtx.fillStyle = "rgba(0,0,0,0.42)";
  hubCtx.beginPath();
  hubCtx.ellipse(p.x, feetY, T * 0.42, T * 0.15, 0, 0, Math.PI * 2);
  hubCtx.fill();
  hubCtx.restore();

  const heroFallback = () => {
    hubCtx.fillStyle = state.profile?.color || "#38bdf8";
    hubCtx.fillRect(p.x - T * 0.42, topY + size * 0.18, T * 0.84, size * 0.8);
    hubCtx.fillStyle = "#0b0e14";
    hubCtx.fillRect(p.x - T * 0.22, topY + size * 0.42, T * 0.44, T * 0.18);
  };
  const skinId = typeof getEquippedHeroSkin === "function" ? getEquippedHeroSkin(1) : "p1";
  drawHeroSpriteOn(hubCtx, skinId, suffix, p.x - size / 2, topY, size, size, heroFallback);
}

function drawHubPrompts() {
  if (!hub.player) return;
  const T = HUB_TILE;
  const player = hub.player;

  if (hub.nearPortalId) {
    const portal = HUB_PORTALS.find((item) => item.id === hub.nearPortalId);
    if (portal) {
      const locked = portal.requiresDuo && state.selectedMode !== "duo";
      const frame = getHubPortalFrameRect(portal.id);
      const promptY = Math.min(hubCanvas.height - 20, frame.bottom + 4);
      drawPixelTag(locked ? "[E] ТІЛЬКИ DUO" : "[E] Відкрити", frame.cx, promptY, locked ? "#f97316" : portal.color, "rgba(7,11,14,0.97)");
    }
    return;
  }

  const ax = HUB_ARCHIVE.relX * hubCanvas.width;
  const ay = HUB_ARCHIVE.relY * hubCanvas.height;
  const archiveDist = Math.hypot(player.x - ax, player.y - ay) / T;
  if (archiveDist <= HUB_ARCHIVE.triggerRadius) {
    const feetY = getHubFeetY(ay);
    const headTop = feetY - T * 1.85;
    drawPixelTag("[E] Архів", ax, headTop - 42, "#67e8f9", "rgba(7,11,14,0.97)");
    return;
  }

  const nx = (HUB_NPC.col + 0.5) * T;
  const ny = (HUB_NPC.row + 0.5) * T;
  const dist = Math.hypot(player.x - nx, player.y - ny) / T;
  if (dist <= 2.2) {
    const feetY = getHubFeetY(ny);
    const headTop = feetY - T * 1.6;
    drawPixelTag("[E] Спорядження", nx, headTop - 38, "#00ff9d", "rgba(7,11,14,0.97)");
    return;
  }

  const coffee = getHubObjectCenter(HUB_COFFEE);
  const coffeeDist = Math.hypot(player.x - coffee.x, player.y - coffee.y) / T;
  if (coffeeDist <= HUB_COFFEE.triggerRadius) {
    const maxed = Number(state.profile?.caffeine) >= 10;
    const promptText = maxed ? "[E] Кофеїн 10/10" : "[E] Випити каву (30)";
    const machineTop = coffee.feetY - T * 1.2;
    drawPixelTag(promptText, coffee.x, machineTop - 40, "#fbbf24", "rgba(7,11,14,0.97)");
    return;
  }

  const stand = getHubObjectCenter(HUB_LEADERBOARD_STAND);
  const standDist = Math.hypot(player.x - stand.x, player.y - stand.y) / T;
  if (standDist <= HUB_LEADERBOARD_STAND.triggerRadius) {
    const standTop = stand.feetY - T * 1.2;
    drawPixelTag("[E] Рейтинги", stand.x, standTop - 40, "#67e8f9", "rgba(7,11,14,0.97)");
  }
}

function drawHubDebugHitboxes() {
  const T = HUB_TILE;
  const W = hubCanvas.width;
  const H = hubCanvas.height;
  hubCtx.save();
  for (let row = 0; row < HUB_ROWS; row++) {
    for (let col = 0; col < HUB_COLS; col++) {
      if (hub.grid[row]?.[col] === 1) {
        hubCtx.fillStyle = "rgba(239,68,68,0.2)";
        hubCtx.fillRect(col * T, row * T, T, T);
        hubCtx.strokeStyle = "rgba(239,68,68,0.75)";
        hubCtx.lineWidth = 1;
        hubCtx.strokeRect(col * T + 0.5, row * T + 0.5, T - 1, T - 1);
      }
    }
  }

  HUB_PORTALS.forEach((portal) => {
    const px = (portal.col + 0.5) * T;
    const py = (portal.row + 0.5) * T;
    const frame = getHubPortalFrameRect(portal.id);
    hubCtx.strokeStyle = portal.color;
    hubCtx.lineWidth = 1.5;
    hubCtx.setLineDash([5, 4]);
    hubCtx.beginPath();
    hubCtx.arc(px, py, 2.0 * T, 0, Math.PI * 2);
    hubCtx.stroke();
    hubCtx.setLineDash([]);
    hubCtx.strokeRect(frame.x + 0.5, frame.y + 0.5, frame.w, frame.h);
    hubCtx.fillStyle = portal.color;
    hubCtx.beginPath();
    hubCtx.arc(px, py, 3, 0, Math.PI * 2);
    hubCtx.fill();
  });

  const nx = (HUB_NPC.col + 0.5) * T;
  const ny = (HUB_NPC.row + 0.5) * T;
  const feetY = getHubFeetY(ny);
  hubCtx.strokeStyle = "#00ff9d";
  hubCtx.lineWidth = 1.5;
  hubCtx.setLineDash([5, 4]);
  hubCtx.beginPath();
  hubCtx.arc(nx, ny, 2.2 * T, 0, Math.PI * 2);
  hubCtx.stroke();
  hubCtx.setLineDash([]);
  hubCtx.beginPath();
  hubCtx.moveTo(nx - 10, ny);
  hubCtx.lineTo(nx + 10, ny);
  hubCtx.moveTo(nx, ny - 10);
  hubCtx.lineTo(nx, ny + 10);
  hubCtx.stroke();
  hubCtx.fillStyle = "#f97316";
  hubCtx.beginPath();
  hubCtx.arc(nx, feetY, 4, 0, Math.PI * 2);
  hubCtx.fill();

  const archiveX = HUB_ARCHIVE.relX * W;
  const archiveY = HUB_ARCHIVE.relY * H;
  const archiveFeetY = getHubFeetY(archiveY);
  hubCtx.strokeStyle = "#fbbf24";
  hubCtx.lineWidth = 1.5;
  hubCtx.setLineDash([5, 4]);
  hubCtx.beginPath();
  hubCtx.arc(archiveX, archiveY, HUB_ARCHIVE.triggerRadius * T, 0, Math.PI * 2);
  hubCtx.stroke();
  hubCtx.setLineDash([]);
  hubCtx.strokeStyle = "#38bdf8";
  hubCtx.lineWidth = 2;
  hubCtx.strokeRect(HUB_ARCHIVE.col * T + 1, HUB_ARCHIVE.row * T + 1, T - 2, T - 2);
  hubCtx.beginPath();
  hubCtx.moveTo(archiveX - 10, archiveY);
  hubCtx.lineTo(archiveX + 10, archiveY);
  hubCtx.moveTo(archiveX, archiveY - 10);
  hubCtx.lineTo(archiveX, archiveY + 10);
  hubCtx.stroke();
  hubCtx.fillStyle = "#fbbf24";
  hubCtx.beginPath();
  hubCtx.arc(archiveX, archiveFeetY, 4, 0, Math.PI * 2);
  hubCtx.fill();
  hubCtx.fillStyle = "rgba(251,191,36,0.9)";
  hubCtx.font = "bold 9px 'JetBrains Mono', monospace";
  hubCtx.textAlign = "left";
  hubCtx.fillText("ARCHIVE", Math.min(W - 54, archiveX + 7), Math.min(H - 6, archiveY + 4));

  [HUB_COFFEE, HUB_LEADERBOARD_STAND].forEach((obj) => {
    const rect = getHubObjectHitboxRect(obj, W, H);
    const center = getHubObjectCenter(obj);
    const label = obj.id === "coffee" ? "COFFEE" : "TOP-10";
    hubCtx.strokeStyle = obj.color;
    hubCtx.fillStyle = obj.id === "coffee" ? "rgba(251,191,36,0.16)" : "rgba(103,232,249,0.16)";
    hubCtx.lineWidth = 2;
    hubCtx.fillRect(rect.x, rect.y, rect.w, rect.h);
    hubCtx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w, rect.h);

    hubCtx.lineWidth = 1.5;
    hubCtx.setLineDash([5, 4]);
    hubCtx.beginPath();
    hubCtx.arc(center.x, center.y, obj.triggerRadius * T, 0, Math.PI * 2);
    hubCtx.stroke();
    hubCtx.setLineDash([]);
    hubCtx.beginPath();
    hubCtx.moveTo(center.x - 8, center.y);
    hubCtx.lineTo(center.x + 8, center.y);
    hubCtx.moveTo(center.x, center.y - 8);
    hubCtx.lineTo(center.x, center.y + 8);
    hubCtx.stroke();
    hubCtx.fillStyle = obj.color;
    hubCtx.beginPath();
    hubCtx.arc(center.x, center.feetY, 4, 0, Math.PI * 2);
    hubCtx.fill();
    hubCtx.font = "bold 9px 'JetBrains Mono', monospace";
    hubCtx.textAlign = obj.id === "coffee" ? "left" : "right";
    const labelX = obj.id === "coffee" ? Math.min(W - 56, center.x + 8) : Math.max(56, center.x - 8);
    hubCtx.fillText(label, labelX, Math.min(H - 6, rect.y - 3));
  });

  if (hub.player) {
    hubCtx.fillStyle = "#facc15";
    hubCtx.beginPath();
    hubCtx.arc(hub.player.x, hub.player.y, 4, 0, Math.PI * 2);
    hubCtx.fill();
    hubCtx.fillStyle = "rgba(250,204,21,0.85)";
    hubCtx.font = "bold 9px 'JetBrains Mono', monospace";
    hubCtx.textAlign = "left";
    hubCtx.fillText("SPAWN", Math.min(W - 44, hub.player.x + 7), Math.min(H - 6, hub.player.y + 4));
  }
  hubCtx.restore();
}

function drawHub(now = performance.now()) {
  hubCtx.imageSmoothingEnabled = false;
  hubCtx.clearRect(0, 0, hubCanvas.width, hubCanvas.height);

  const mapImg = SPRITES.hub_map;
  if (mapImg && mapImg.complete && mapImg.naturalWidth > 0) {
    hubCtx.drawImage(mapImg, 0, 0, hubCanvas.width, hubCanvas.height);
  } else {
    drawHubFallback(now);
  }

  drawHubPortalsOverlay(now);
  drawHubNpcZone(now);
  drawHubNpc(now);
  drawHubArchiveZone(now);
  drawHubArchive(now);
  drawHubInteractiveZone(now, HUB_COFFEE, "251,191,36", hub.nearCoffee, 0.4);
  drawHubCoffeeMachine(now);
  drawHubInteractiveZone(now, HUB_LEADERBOARD_STAND, "103,232,249", hub.nearLeaderboard, 1.8);
  drawHubLeaderboardStand(now);
  drawHubPlayer();
  drawHubCoffeeFx(now);
  drawHubPrompts();
  if (typeof adminState !== "undefined" && adminState.hubDebugHitboxes) {
    drawHubDebugHitboxes();
  }
}
