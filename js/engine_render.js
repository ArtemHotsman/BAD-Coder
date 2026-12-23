function drawBombsAndExplosions(world, now) {
  if (!world.bombs) world.bombs = [];
  if (!world.explosions) world.explosions = [];

  world.bombs.forEach((bomb) => {
    const blink = bomb.fuse < 0.6 && Math.floor(now / 90) % 2 === 0;
    const pulse = 1 + Math.sin(now / 120 + bomb.placedAt * 0.01) * 0.08;
    const size = TILE_SIZE * 0.62 * pulse;
    const x = bomb.x - size / 2;
    const y = bomb.y - size / 2;
    drawSpriteOn(ctx, "bomb", x, y, size, size, () => {
      const radius = size * 0.36;
      ctx.save();
      ctx.fillStyle = blink ? "#ef4444" : "#1c2430";
      ctx.beginPath();
      ctx.arc(bomb.x, bomb.y + size * 0.08, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = blink ? "#fff7e6" : "#ff5a36";
      ctx.fillRect(bomb.x - radius * 0.35, bomb.y - radius * 0.1, radius * 0.7, radius * 0.5);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bomb.x + radius * 0.25, bomb.y - radius * 0.7);
      ctx.lineTo(bomb.x + radius * 0.55, bomb.y - radius * 1.15);
      ctx.stroke();
      ctx.fillStyle = blink ? "#fde68a" : "#38bdf8";
      ctx.fillRect(bomb.x + radius * 0.5, bomb.y - radius * 1.35, 5, 5);
      ctx.restore();
    });
    if (blink) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(bomb.x - TILE_SIZE * 0.32, bomb.y - TILE_SIZE * 0.32, TILE_SIZE * 0.64, TILE_SIZE * 0.64);
      ctx.restore();
    }
  });

  world.explosions.forEach((explosion) => {
    const t = Math.max(0, explosion.life / explosion.maxLife);
    ctx.save();
    for (const cell of explosion.cells) {
      const cx = cell.col * TILE_SIZE;
      const cy = cell.row * TILE_SIZE;
      const inset = (1 - t) * TILE_SIZE * 0.12;
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.fillStyle = explosion.mega ? "#fde68a" : "#f97316";
      ctx.fillRect(cx + inset + 2, cy + inset + 2, TILE_SIZE - inset * 2 - 4, TILE_SIZE - inset * 2 - 4);
      ctx.globalAlpha = Math.min(1, t * 1.8);
      ctx.fillStyle = explosion.mega ? "#38bdf8" : "#fef3c7";
      const core = TILE_SIZE * 0.22 + (1 - t) * TILE_SIZE * 0.12;
      ctx.fillRect(cell.col * TILE_SIZE + TILE_SIZE / 2 - core / 2, cell.row * TILE_SIZE + TILE_SIZE / 2 - core / 2, core, core);
    }
    if (explosion.mega) {
      const progress = 1 - t;
      ctx.globalAlpha = t * 0.85;
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 4;
      const ringRadius = TILE_SIZE * 0.5 + progress * (explosion.radius + 0.8) * TILE_SIZE;
      ctx.beginPath();
      ctx.arc(explosion.x, explosion.y, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawCorruptedTiles(world, now) {
  if (!Array.isArray(world.corruptedTiles) || !world.corruptedTiles.length) return;
  world.corruptedTiles.forEach((tile) => {
    if (tile.timer <= 0) return;
    const x = tile.col * TILE_SIZE;
    const y = tile.row * TILE_SIZE;
    const fade = Math.min(1, tile.timer / 1.4);
    const pulse = 0.7 + Math.sin(now / 170 + tile.col * 1.3 + tile.row * 2.1) * 0.3;
    ctx.save();
    ctx.globalAlpha = 0.55 * fade;
    ctx.fillStyle = "#3b0764";
    ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    ctx.globalAlpha = 0.38 * fade * pulse;
    ctx.fillStyle = "#581c87";
    ctx.fillRect(x + 9, y + 9, TILE_SIZE - 18, TILE_SIZE - 18);
    const roll = Math.floor(now / 150 + tile.col * 5 + tile.row * 7);
    for (let i = 0; i < 6; i++) {
      const gx = ((tile.col * 13 + i * 17 + roll * 3) % 10) / 10;
      const gy = ((tile.row * 11 + i * 23 + roll * 5) % 10) / 10;
      ctx.globalAlpha = 0.5 * fade;
      ctx.fillStyle = i % 2 === 0 ? "#22c55e" : "#a855f7";
      ctx.fillRect(
        Math.round(x + 8 + gx * (TILE_SIZE - 24)),
        Math.round(y + 8 + gy * (TILE_SIZE - 24)),
        7, 7
      );
    }
    ctx.restore();
  });
}

function drawVoltageTiles(world, now) {
  if (!Array.isArray(world.voltageTiles) || !world.voltageTiles.length) return;
  const phase = getVoltagePhase(world.voltageClock);
  world.voltageTiles.forEach((tile) => {
    const x = tile.col * TILE_SIZE;
    const y = tile.row * TILE_SIZE;
    ctx.save();
    if (phase === "inactive") {
      ctx.strokeStyle = "rgba(56,189,248,0.22)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 7.5, y + 7.5, TILE_SIZE - 15, TILE_SIZE - 15);
      ctx.fillStyle = "rgba(56,189,248,0.12)";
      for (let gx = 0; gx < 3; gx++) {
        for (let gy = 0; gy < 3; gy++) {
          ctx.fillRect(x + 16 + gx * 14, y + 16 + gy * 14, 4, 4);
        }
      }
    } else if (phase === "warning") {
      const blink = Math.floor(now / 105) % 2 === 0;
      ctx.fillStyle = blink ? "rgba(251,191,36,0.18)" : "rgba(251,146,60,0.08)";
      ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      ctx.strokeStyle = blink ? "#fbbf24" : "#b45309";
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.strokeStyle = "rgba(251,191,36,0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + TILE_SIZE / 2, y + 14);
      ctx.lineTo(x + TILE_SIZE - 16, y + TILE_SIZE / 2);
      ctx.lineTo(x + TILE_SIZE / 2, y + TILE_SIZE - 14);
      ctx.lineTo(x + 16, y + TILE_SIZE / 2);
      ctx.closePath();
      ctx.stroke();
    } else {
      const pulse = 0.75 + Math.sin(now / 45 + tile.col * 1.9 + tile.row * 1.3) * 0.25;
      ctx.fillStyle = `rgba(103,232,249,${0.34 * pulse})`;
      ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.shadowColor = "#67e8f9";
      ctx.shadowBlur = 18;
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      for (let arc = 0; arc < 2; arc++) {
        ctx.beginPath();
        const phaseShift = now / 70 + arc * 2.4 + tile.col;
        for (let step = 0; step <= 4; step++) {
          const px = x + 10 + (step / 4) * (TILE_SIZE - 20);
          const py = y + TILE_SIZE / 2 + Math.sin(phaseShift + step * 2.5) * 16 * (arc === 0 ? 1 : -1);
          if (step === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = arc === 0 ? "#f0fdff" : "#7dd3fc";
        ctx.lineWidth = arc === 0 ? 3 : 2;
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
    }
    ctx.restore();
  });
}

function drawTeleportPortals(world, now) {
  if (!Array.isArray(world.teleports) || !world.teleports.length) return;
  world.teleports.forEach((pair, pairIndex) => {
    if (!pair || !Array.isArray(pair.cells)) return;
    const isB = pair.id === "B";
    const color = pair.color || (isB ? "#a855f7" : "#2dd4bf");
    const spriteName = isB ? "vpn_portal_b" : "vpn_portal_a";
    const rotateDir = isB ? 1 : -1;
    pair.cells.forEach((cell, index) => {
      const cx = (cell.col + 0.5) * TILE_SIZE;
      const cy = (cell.row + 0.5) * TILE_SIZE;
      const pulse = 1 + Math.sin(now / 240 + index * 1.7 + cell.col) * 0.08;
      const rotation = rotateDir * (now / 3200) + index * 0.35;
      const framePulse = 0.55 + Math.sin(now / 180 + index * 1.1 + pairIndex) * 0.22;
      const size = TILE_SIZE * 0.82 * pulse;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotation);
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      drawSpriteOn(ctx, spriteName, -size / 2, -size / 2, size, size, () => {
        ctx.fillStyle = "rgba(7,11,14,0.72)";
        ctx.fillRect(-TILE_SIZE * 0.32, -TILE_SIZE * 0.32, TILE_SIZE * 0.64, TILE_SIZE * 0.64);
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, TILE_SIZE * 0.26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(0, 0, TILE_SIZE * 0.14, 0, Math.PI * 1.35);
        ctx.stroke();
      });
      ctx.restore();

      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.globalAlpha = framePulse;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - TILE_SIZE * 0.36, cy - TILE_SIZE * 0.36, TILE_SIZE * 0.72, TILE_SIZE * 0.72);
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.fillStyle = color;
      ctx.fillRect(cx - TILE_SIZE * 0.36, cy - TILE_SIZE * 0.36, 8, 3);
      ctx.fillRect(cx - TILE_SIZE * 0.36, cy - TILE_SIZE * 0.36, 3, 8);
      ctx.fillRect(cx + TILE_SIZE * 0.36 - 8, cy + TILE_SIZE * 0.36 - 3, 8, 3);
      ctx.fillRect(cx + TILE_SIZE * 0.36 - 3, cy + TILE_SIZE * 0.36 - 8, 3, 8);
      const label = `VPN-${pair.id || (isB ? "B" : "A")}`;
      ctx.font = "bold 8px monospace";
      const labelWidth = Math.ceil(ctx.measureText(label).width) + 8;
      const labelX = Math.round(cx - labelWidth / 2);
      const labelY = Math.round(cy + TILE_SIZE * 0.23);
      ctx.fillStyle = "rgba(7,11,14,0.86)";
      ctx.fillRect(labelX, labelY, labelWidth, 12);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.strokeRect(labelX + 0.5, labelY + 0.5, labelWidth - 1, 11);
      ctx.fillStyle = "#f0fdff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, cx, labelY + 6.5);
      ctx.restore();
    });
  });
}

function drawPixelDuck(cx, cy, unit) {
  const px = (dx, dy, w, h, color) => {
    const x = Math.round(cx + (dx - 3.5) * unit);
    const y = Math.round(cy + (dy - 3.5) * unit);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(1, Math.round(w * unit)), Math.max(1, Math.round(h * unit)));
  };
  px(1, 3, 5, 3, "#facc15");
  px(2, 1, 3, 2, "#facc15");
  px(2, 2, 4, 1, "#fde047");
  px(1, 5, 4, 1, "#eab308");
  px(0, 2, 2, 2, "#eab308");
  px(4, 4, 1, 2, "#facc15");
  px(5, 2, 1, 1, "#fb923c");
  px(6, 2, 1, 1, "#f97316");
  px(3, 1, 1, 1, "#0b0e14");
  px(2, 6, 1, 1, "#fb923c");
  px(4, 6, 1, 1, "#fb923c");
}

function drawDecoy(world, now) {
  const decoy = world.decoy;
  if (!decoy || decoy.timer <= 0) return;
  const cx = decoy.x;
  const cy = decoy.y;
  const pulse = 1 + Math.sin(now / 180) * 0.08;
  ctx.save();
  ctx.shadowColor = "#facc15";
  ctx.shadowBlur = 18;
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = "rgba(250,204,21,0.08)";
  ctx.beginPath();
  ctx.arc(cx, cy, TILE_SIZE * 0.44 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(250,204,21,0.72)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, TILE_SIZE * 0.44 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, TILE_SIZE * 0.52 * pulse, now / 300, now / 300 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
  const duckSize = TILE_SIZE * 0.72 * pulse;
  drawSpriteOn(ctx, "drop_rubber_duck", cx - duckSize / 2, cy - duckSize / 2, duckSize, duckSize, () => {
    drawPixelDuck(cx, cy, TILE_SIZE * 0.082);
  });
  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 9px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`DECOY ${Math.max(0, decoy.timer).toFixed(1)}s`, cx, cy - TILE_SIZE * 0.56);
  ctx.restore();
}

function drawBonusLoot(world, now) {
  if (!Array.isArray(world.bonusLoot) || !world.bonusLoot.length) return;
  world.bonusLoot.forEach((loot) => {
    const ratio = loot.life / (loot.maxLife || SCRAPER_LOOT_LIFE);
    const blinking = loot.life <= 3 && Math.floor(now / 130) % 2 === 0;
    const pulse = 1 + Math.sin(now / 160 + loot.id) * 0.09;
    ctx.save();
    ctx.globalAlpha = blinking ? 0.4 : 1;
    if (loot.kind === "bomb") {
      const size = TILE_SIZE * 0.5 * pulse;
      ctx.shadowColor = "#f97316";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#1c2430";
      ctx.beginPath();
      ctx.arc(loot.x, loot.y + 3, size * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fdba74";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#f97316";
      ctx.fillRect(loot.x - size * 0.22, loot.y - 2, size * 0.44, 8);
      ctx.fillStyle = "#fde68a";
      ctx.fillRect(loot.x + 2, loot.y - size * 0.55, 5, 5);
      ctx.shadowBlur = 0;
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fdba74";
      ctx.fillText("+1 BOMB", loot.x, loot.y + TILE_SIZE * 0.55);
    } else {
      const size = TILE_SIZE * 0.46 * pulse;
      const spriteSize = Math.round(TILE_SIZE * 0.68 * pulse);
      ctx.imageSmoothingEnabled = false;
      drawSpriteOn(ctx, "token_orange", Math.round(loot.x - spriteSize / 2), Math.round(loot.y - spriteSize / 2), spriteSize, spriteSize, () => {
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 18;
        ctx.fillStyle = "#92400e";
        ctx.beginPath();
        ctx.moveTo(loot.x, loot.y - size);
        ctx.lineTo(loot.x + size * 0.82, loot.y);
        ctx.lineTo(loot.x, loot.y + size);
        ctx.lineTo(loot.x - size * 0.82, loot.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.shadowBlur = 0;
      });
      ctx.fillStyle = "#fef3c7";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(7,11,14,0.9)";
      ctx.strokeText(`+${loot.value}`, loot.x, loot.y + TILE_SIZE * 0.42);
      ctx.fillText(`+${loot.value}`, loot.x, loot.y + TILE_SIZE * 0.42);
      if (ratio < 0.35) {
        ctx.strokeStyle = "rgba(250,204,21,0.6)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(loot.x, loot.y, TILE_SIZE * 0.42, 0, Math.PI * 2 * ratio);
        ctx.stroke();
      }
    }
    ctx.restore();
  });
}

const CODE_DROP_SPRITES = {
  breakpoint: "drop_breakpoint",
  duck: "drop_rubber_duck",
  ratelimit: "drop_rate_limit"
};
const CODE_DROP_RING_COLORS = {
  breakpoint: "#38bdf8",
  duck: "#facc15",
  ratelimit: "#c084fc"
};

function drawCodeDrops(world, now) {
  if (!Array.isArray(world.codeDrops) || !world.codeDrops.length) return;
  world.codeDrops.forEach((drop) => {
    const def = CODE_DROP_DEFS[drop.type] || CODE_DROP_DEFS.breakpoint;
    if (drop.life <= CODE_DROP_BLINK_TIME && Math.floor(now / 130) % 2 === 0) return;
    const ringColor = CODE_DROP_RING_COLORS[drop.type] || def.color;
    const pulse = 1 + Math.sin(now / 190 + drop.id * 1.4) * 0.08;
    const ringPulse = 1 + Math.sin(now / 250 + drop.id) * 0.12;
    const levitate = Math.sin(now / 320 + drop.id * 1.1) * 4;
    const cy = drop.y + levitate;
    const size = TILE_SIZE * 0.72 * pulse;

    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.shadowColor = ringColor;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(drop.x, drop.y + TILE_SIZE * 0.24, TILE_SIZE * 0.30 * ringPulse, TILE_SIZE * 0.13 * ringPulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = ringColor;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = ringColor;
    ctx.shadowBlur = 14;
    drawSpriteOn(ctx, CODE_DROP_SPRITES[drop.type] || CODE_DROP_SPRITES.breakpoint, drop.x - size / 2, cy - size / 2, size, size, () => {
      const x = drop.x - size / 2;
      const y = cy - size / 2;
      ctx.fillStyle = "#07111a";
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 6, y + 6, size - 12, size - 12);
      if (drop.type === "breakpoint") {
        ctx.fillStyle = "#7dd3fc";
        const barW = size * 0.13;
        const barH = size * 0.42;
        const barY = cy - barH / 2;
        ctx.fillRect(drop.x - size * 0.19 - barW / 2, barY, barW, barH);
        ctx.fillRect(drop.x + size * 0.19 - barW / 2, barY, barW, barH);
        ctx.fillStyle = "#e0f2fe";
        ctx.fillRect(drop.x - size * 0.19 - barW / 2, barY, barW * 0.5, barH);
        ctx.fillRect(drop.x + size * 0.19 - barW / 2, barY, barW * 0.5, barH);
      } else if (drop.type === "duck") {
        drawPixelDuck(drop.x, cy, size * 0.115);
      } else {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `bold ${Math.round(size * 0.34)}px monospace`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#4c1d95";
        ctx.strokeText("429", drop.x, cy + 1);
        ctx.fillStyle = "#fb923c";
        ctx.fillText("429", drop.x, cy + 1);
      }
    });
    ctx.restore();
  });
}

function drawAbilityVisuals(world, now) {
  (world.players || []).forEach((player) => {
    const trail = player.dashTrail;
    if (!trail) return;
    const t = Math.max(0, trail.life / (trail.maxLife || 0.34));
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 20;
    ctx.globalAlpha = t * 0.85;
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 12 * t + 3;
    ctx.beginPath();
    ctx.moveTo(trail.x1, trail.y1);
    ctx.lineTo(trail.x2, trail.y2);
    ctx.stroke();
    ctx.strokeStyle = "#e879f9";
    ctx.lineWidth = 4 * t + 1;
    ctx.beginPath();
    ctx.moveTo(trail.x1, trail.y1);
    ctx.lineTo(trail.x2, trail.y2);
    ctx.stroke();
    ctx.strokeStyle = "#f0fdff";
    ctx.lineWidth = 2 * t + 1;
    ctx.beginPath();
    ctx.moveTo(trail.x1, trail.y1);
    ctx.lineTo(trail.x2, trail.y2);
    ctx.stroke();
    ctx.restore();
  });

  (world.abilityRings || []).forEach((ring) => {
    const t = Math.max(0, ring.life / (ring.maxLife || 0.45));
    const progress = 1 - t;
    const radius = Math.max(8, (ring.maxRadius || TILE_SIZE * 2) * progress);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.4);
    ctx.shadowColor = ring.color || "#38bdf8";
    ctx.shadowBlur = 18;
    ctx.strokeStyle = ring.color || "#38bdf8";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#f0fdff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });

  (world.abilityBeams || []).forEach((beam) => {
    const t = Math.max(0, beam.life / (beam.maxLife || 0.38));
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.5);
    ctx.shadowColor = beam.color || "#ff2d55";
    ctx.shadowBlur = 22;
    ctx.strokeStyle = beam.color || "#ff2d55";
    ctx.lineWidth = 10 * t + 3;
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();
    ctx.strokeStyle = "#ffe4e6";
    ctx.lineWidth = 3 * t + 1;
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();
    ctx.fillStyle = "#ff2d55";
    ctx.globalAlpha = t;
    ctx.fillRect(beam.x2 - 8, beam.y2 - 8, 16, 16);
    ctx.restore();
  });
}

function drawGlitchFallback(enemy, now) {
  const u = TILE_SIZE * 0.076;
  const cx = enemy.x;
  const cy = enemy.y;
  const px = (dx, dy, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(cx + (dx - 3.5) * u), Math.round(cy + (dy - 3.5) * u), Math.ceil(w * u), Math.ceil(h * u));
  };
  px(1, 2, 5, 4, "#581c87");
  px(2, 1, 3, 1, "#7e22ce");
  px(0, 3, 1, 2, "#a855f7");
  px(6, 3, 1, 2, "#a855f7");
  px(1, 5, 5, 1, "#22c55e");
  px(2, 2, 1, 1, "#d9f99d");
  px(4, 2, 1, 1, "#d9f99d");
  px(2, 3, 1, 1, "#22c55e");
  px(4, 3, 1, 1, "#22c55e");
  px(3, 0, 1, 1, "#a855f7");
  const tick = Math.floor(now / 110 + enemy.col + enemy.row) % 2;
  if (tick === 0) {
    px(0, 5, 1, 1, "#22c55e");
    px(6, 1, 1, 1, "#a855f7");
  } else {
    px(5, 5, 1, 1, "#a855f7");
    px(1, 1, 1, 1, "#22c55e");
  }
}

function drawScraperFallback(enemy, now) {
  const u = TILE_SIZE * 0.078;
  const cx = enemy.x;
  const cy = enemy.y;
  const px = (dx, dy, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(cx + (dx - 3.5) * u), Math.round(cy + (dy - 3.5) * u), Math.ceil(w * u), Math.ceil(h * u));
  };
  px(1, 2, 5, 3, "#b45309");
  px(2, 1, 3, 1, "#f59e0b");
  px(2, 5, 3, 1, "#f59e0b");
  px(0, 3, 1, 1, "#fbbf24");
  px(6, 3, 1, 1, "#fbbf24");
  px(2, 2, 3, 1, "#fbbf24");
  px(2, 3, 3, 1, "#0b0e14");
  px(2, 3, 1, 1, "#fdba74");
  px(4, 3, 1, 1, "#fdba74");
  px(1, 5, 1, 2, "#fde68a");
  px(5, 5, 1, 2, "#fde68a");
  px(2, 6, 1, 1, "#fbbf24");
  px(4, 6, 1, 1, "#fbbf24");
  if (Math.floor(now / 230 + enemy.col) % 2 === 0) px(3, 0, 1, 1, "#fef08a");
}

function drawEnemyStatusBadges(world, enemy, now) {
  const frozen = (Number(world.breakpointTimer) || 0) > 0;
  if (frozen) {
    ctx.save();
    ctx.globalAlpha = 0.3 + (Math.sin(now / 140) + 1) * 0.05;
    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(enemy.x - TILE_SIZE * 0.34, enemy.y - TILE_SIZE * 0.34, TILE_SIZE * 0.68, TILE_SIZE * 0.68);
    ctx.restore();
    const bx = enemy.x - 12;
    const by = enemy.y - TILE_SIZE * (world.rateLimitTimer > 0 ? 0.96 : 0.72);
    ctx.save();
    ctx.fillStyle = "rgba(7,17,26,0.92)";
    ctx.fillRect(bx, by, 24, 14);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 0.5, by + 0.5, 23, 13);
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(bx + 6, by + 3, 4, 8);
    ctx.fillRect(bx + 14, by + 3, 4, 8);
    ctx.restore();
  }
  if ((Number(world.rateLimitTimer) || 0) > 0 && enemy.type === "deepseek" && enemy.canShoot) {
    const bx = enemy.x - 15;
    const by = enemy.y - TILE_SIZE * 0.72;
    ctx.save();
    ctx.fillStyle = "rgba(7,17,26,0.92)";
    ctx.fillRect(bx, by, 30, 13);
    ctx.strokeStyle = "#fb923c";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 0.5, by + 0.5, 29, 12);
    ctx.fillStyle = "#fdba74";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("429", enemy.x, by + 7);
    ctx.restore();
  }
}

function drawWorldTilesAndEntities(world, now) {
  ensureWorldSystems(world);
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const tile = world.grid[r][c];
      if (tile === 1) {
        drawSprite(`wall_server_${world.wallVariants[r][c]}`, c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE, () => {
          ctx.fillStyle = "#334155";
          ctx.fillRect(c * TILE_SIZE + 2, r * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        });
      } else if (tile === 2) {
        const fx = c * TILE_SIZE;
        const fy = r * TILE_SIZE;
        const theme = typeof getEquippedFirewallTheme === "function" ? getEquippedFirewallTheme() : null;
        const themeSprite = theme?.sprite || "firewall_1";
        const drawFirewallFallback = () => {
          drawSprite("firewall_1", fx, fy, TILE_SIZE, TILE_SIZE, () => {
            ctx.fillStyle = theme?.color || "#0284c7";
            ctx.fillRect(fx + 4, fy + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          });
        };
        if (themeSprite !== "firewall_1") {
          drawSprite(themeSprite, fx, fy, TILE_SIZE, TILE_SIZE, drawFirewallFallback);
        } else {
          drawFirewallFallback();
        }
      }
    }
  }

  drawCorruptedTiles(world, now);
  drawVoltageTiles(world, now);
  drawTeleportPortals(world, now);
  if (world.decoy && world.decoy.timer > 0) drawDecoy(world, now);
  drawBonusLoot(world, now);
  drawCodeDrops(world, now);

  world.tokensList.forEach((t) => {
    const tokenSize = TILE_SIZE * 0.6, tokenInset = (TILE_SIZE - tokenSize) / 2;
    drawSprite(t.type === "orange" ? "token_orange" : "token_blue", t.col * TILE_SIZE + tokenInset, t.row * TILE_SIZE + tokenInset, tokenSize, tokenSize, () => {
      ctx.beginPath();
      ctx.arc(t.col * TILE_SIZE + TILE_SIZE / 2, t.row * TILE_SIZE + TILE_SIZE / 2, 9, 0, Math.PI * 2);
      ctx.fillStyle = t.type === "orange" ? "#f97316" : "#38bdf8";
      ctx.fill();
    });
  });

  world.players.forEach((p) => {
    if (world.invulnTimer > 0 && Math.floor(performance.now() / 100) % 2 === 0) return;
    const suffix = p.idleTimer > 0 ? (p.facingDir || "down") : "down";
    const drawX = p.x - (TILE_SIZE - 2) / 2;
    const drawY = p.y - (TILE_SIZE - 2) / 2;
    const drawSize = TILE_SIZE - 2;
    const fallback = () => {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - TILE_SIZE * 0.38, p.y - TILE_SIZE * 0.38, TILE_SIZE * 0.76, TILE_SIZE * 0.76);
    };
    const isP2 = p.id === 2 || world.side === "right";
    const skinId = typeof getEquippedHeroSkin === "function"
      ? getEquippedHeroSkin(isP2 ? 2 : 1)
      : (isP2 ? "p2" : "p1");
    drawHeroSpriteOn(ctx, skinId, suffix, drawX, drawY, drawSize, drawSize, fallback);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText(p.label, p.x, p.y + TILE_SIZE * 0.45);
  });

  world.enemies.forEach((e) => {
    const validDir = ["up", "down", "left", "right"].includes(e.dir) ? e.dir : getDirectionSuffix(e.vx || 0, e.vy || 1);
    const suffix = validDir;
    const isNewEnemy = e.type === "glitch" || e.type === "scraper";
    const enemySize = TILE_SIZE * (isNewEnemy ? 0.90 : 0.88);
    const blinking = e.type === "glitch" && (Number(e.blinkTimer) || 0) > 0 && Math.floor(now / 65) % 2 === 0;
    ctx.save();
    if (blinking) ctx.globalAlpha = 0.32;
    if (isNewEnemy) {
      e.dir = validDir;
      const dirKey = `${e.type}_${validDir}`;
      const downKey = `${e.type}_down`;
      const isSpriteReady = (key) => {
        const img = SPRITES[key];
        return Boolean(img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
      };
      const spriteKey = isSpriteReady(dirKey) ? dirKey : isSpriteReady(downKey) ? downKey : null;
      if (spriteKey) {
        const img = SPRITES[spriteKey];
        const scale = Math.min(enemySize / img.naturalWidth, enemySize / img.naturalHeight);
        const drawW = Math.round(img.naturalWidth * scale);
        const drawH = Math.round(img.naturalHeight * scale);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, Math.round(e.x - drawW / 2), Math.round(e.y - drawH / 2), drawW, drawH);
      } else if (e.type === "glitch") {
        drawGlitchFallback(e, now);
      } else {
        drawScraperFallback(e, now);
      }
    } else {
      drawSprite(`${e.sprite}_${suffix}`, e.x - enemySize / 2, e.y - enemySize / 2, enemySize, enemySize, () => {
        if (e.type === "deepseek") {
          ctx.fillStyle = "#7e22ce";
          ctx.fillRect(e.x - TILE_SIZE * 0.3, e.y - TILE_SIZE * 0.27, TILE_SIZE * 0.6, TILE_SIZE * 0.54);
          ctx.fillStyle = "#e879f9";
          ctx.fillRect(e.x - TILE_SIZE * 0.18, e.y - TILE_SIZE * 0.11, TILE_SIZE * 0.36, TILE_SIZE * 0.12);
          ctx.fillStyle = "#f5d0fe";
          ctx.fillRect(e.x - TILE_SIZE * 0.06, e.y - TILE_SIZE * 0.08, TILE_SIZE * 0.12, TILE_SIZE * 0.06);
          return;
        }
        ctx.beginPath();
        ctx.arc(e.x, e.y, TILE_SIZE * 0.32, 0, Math.PI * 2);
        ctx.fillStyle = "#ef4444";
        ctx.fill();
      });
    }
    ctx.restore();
    if (e.type === "glitch" && (Number(e.blinkTimer) || 0) > 0) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      const shift = Math.floor(now / 40) % 2 === 0 ? 6 : -6;
      ctx.fillStyle = "#a855f7";
      ctx.fillRect(e.x - TILE_SIZE * 0.28 + shift, e.y - TILE_SIZE * 0.3, 10, 4);
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(e.x + TILE_SIZE * 0.12 - shift, e.y + TILE_SIZE * 0.2, 12, 4);
      ctx.restore();
    }
    drawEnemyStatusBadges(world, e, now);
  });

  world.projectiles.forEach((projectile) => {
    const diameter = projectile.radius * 2;
    drawSprite("deepseek_projectile", projectile.x - projectile.radius, projectile.y - projectile.radius, diameter, diameter, () => {
      ctx.save();
      ctx.shadowColor = "#d946ef";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "#e879f9";
      ctx.beginPath();
      ctx.arc(projectile.x, projectile.y, projectile.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fae8ff";
      ctx.beginPath();
      ctx.arc(projectile.x, projectile.y, projectile.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    if ((Number(world.breakpointTimer) || 0) > 0) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#7dd3fc";
      ctx.fillRect(projectile.x - projectile.radius * 1.4, projectile.y - projectile.radius * 1.4, projectile.radius * 2.8, projectile.radius * 2.8);
      ctx.restore();
    }
  });

  drawBombsAndExplosions(world, now);
  drawAbilityVisuals(world, now);
  drawWorldNotices(world);
}

function drawPvpWorldScene(world, offsetX) {
  const halfW = canvas.width / 2;
  const height = canvas.height;
  ctx.save();
  ctx.beginPath();
  ctx.rect(offsetX, 0, halfW, height);
  ctx.clip();
  ctx.translate(offsetX, 0);
  if (world.shakeTime > 0) {
    ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  }

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "#0b0e14" : "#1c2430";
      ctx.fillRect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = "rgba(56,189,248,0.06)";
      ctx.lineWidth = 1;
      ctx.strokeRect(c * TILE_SIZE + 0.5, r * TILE_SIZE + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
    }
  }

  drawWorldTilesAndEntities(world, performance.now());

  world.particles.forEach((p) => {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  });
  ctx.globalAlpha = 1;

  ctx.restore();
}

function drawPvpScene(now) {
  const pvp = game.pvp;
  if (!pvp) return;
  ctx.fillStyle = "#070b0e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawPvpWorldScene(pvp.left, 0);
  drawPvpWorldScene(pvp.right, canvas.width / 2);

  const dividerX = canvas.width / 2;
  ctx.save();
  ctx.shadowColor = "#38bdf8";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(dividerX - 2, 0, 4, canvas.height);
  ctx.restore();

  if (game.isPaused) {
    ctx.fillStyle = "rgba(4, 8, 14, 0.72)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#00ff9d";
    ctx.font = "bold 22px monospace";
    ctx.textAlign = "center";
    ctx.fillText("[ ПАУЗА // НАТИСНІТЬ «ПРОДОВЖИТИ» ]", canvas.width / 2, canvas.height / 2);
  }

  if (pvp.finished) {
    ctx.fillStyle = "rgba(4, 8, 14, 0.62)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

function drawGame() {
  ctx.imageSmoothingEnabled = false;
  if (game.modeType === "pvp" && game.pvp) {
    drawPvpScene(performance.now());
    return;
  }

  ctx.save();

  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, "#0b1120");
  grad.addColorStop(1, "#1e1b4b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (game.shakeTime > 0) {
    ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
  }

  if (game.phase === "IDLE") {
    if (game.modeType === "waves" && game.resultSummary) {
      const summary = game.resultSummary;
      ctx.fillStyle = "rgba(4, 8, 14, 0.82)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 4;
      ctx.strokeRect(48, canvas.height * 0.25, canvas.width - 96, 240);
      ctx.textAlign = "center";
      ctx.fillStyle = "#f97316";
      ctx.font = "bold 22px monospace";
      ctx.fillText("WAVES // СЕСІЮ ЗАВЕРШЕНО", canvas.width / 2, canvas.height * 0.35);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 15px monospace";
      ctx.fillText(`ДОСЯГНУТО ХВИЛІ: ${summary.wave}`, canvas.width / 2, canvas.height * 0.44);
      ctx.fillStyle = "#00ff9d";
      ctx.fillText(`МАКС. ХВИЛЯ: ${summary.bestWave}`, canvas.width / 2, canvas.height * 0.51);
      ctx.fillStyle = "#38bdf8";
      ctx.fillText(`ОЧКИ: ${summary.score} // ТОКЕНИ: +${summary.tokens}`, canvas.width / 2, canvas.height * 0.58);
      ctx.restore();
      return;
    }
    if (game.result) {
      const victory = game.result === "win";
      const accent = victory ? "#00ff9d" : "#f97316";
      const vignette = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 30, canvas.width / 2, canvas.height / 2, canvas.width * 0.72);
      vignette.addColorStop(0, "rgba(7, 11, 16, 0.94)");
      vignette.addColorStop(1, "rgba(2, 4, 8, 0.99)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(68, canvas.height * 0.33, canvas.width - 136, 172);
      ctx.textAlign = "center";
      ctx.font = "bold 23px monospace";
      const title = victory ? "ACCESS GRANTED // 200 OK" : "FATAL ERROR 0xDEAD";
      const subtitle = victory ? "[ NODE_BYPASSED // CLAUDE NEUTRALIZED ]" : "[ CONNECTION LOST // SYSTEM OVERRIDE FAILED ]";
      ctx.fillStyle = victory ? "rgba(0,255,157,.35)" : "rgba(249,115,22,.48)";
      ctx.fillText(title, canvas.width / 2 + 2, canvas.height * 0.43);
      ctx.fillStyle = accent;
      ctx.fillText(title, canvas.width / 2, canvas.height * 0.43 - 2);
      ctx.font = "bold 14px monospace";
      ctx.fillStyle = "#d4d4d4";
      ctx.fillText(subtitle, canvas.width / 2, canvas.height * 0.50);
      ctx.fillStyle = accent;
      ctx.font = "12px monospace";
      ctx.fillText(`LVL ${String(game.level).padStart(2, "0")} // SCORE ${game.levelScore}`, canvas.width / 2, canvas.height * 0.56);
    } else {
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 24px monospace";
      ctx.textAlign = "center";
      ctx.fillText("Оберіть режим, рівень і спорядження перед рейдом.", canvas.width / 2, canvas.height / 2);
    }
    ctx.restore();
    return;
  }

  if (game.phase === "COLLECT") {
    const now = performance.now();
    drawWorldTilesAndEntities(game, now);
    if (game.modeType === "waves") drawWavePickups(game, now);
  } else if (game.phase === "BOSS") {
    const cx = canvas.width / 2;
    const cy = canvas.height * 0.48;

    const bob = Math.sin(performance.now() / 260) * 5;
    const bossSprite = SPRITES.boss_claude?.complete && SPRITES.boss_claude.naturalWidth ? "boss_claude" : "enemy_copilot";
    drawSprite(bossSprite, cx - 56 + (game.shakeTime > 0 ? (Math.random() - 0.5) * 8 : 0), cy - 56 + bob, 112, 112, () => { ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.arc(cx, cy, 42, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 22px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`БОС: ${game.boss.name} (${game.boss.hp} HP)`, cx, 60);

    ctx.fillStyle = "#334155";
    ctx.fillRect(cx - 180, 80, 360, 22);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(cx - 180, 80, (360 * game.boss.hp) / game.boss.maxHp, 22);

    ctx.beginPath();
    ctx.arc(cx, cy, 85, 0, Math.PI * 2);
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 16;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 85, game.boss.targetStart, game.boss.targetStart + game.boss.targetSize);
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 18;
    ctx.stroke();

    const nx = cx + Math.cos(game.boss.needleAngle) * 95;
    const ny = cy + Math.sin(game.boss.needleAngle) * 95;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(nx, ny);
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "15px monospace";
    ctx.fillText("Тисніть [SPACE], коли стрілка в зеленій зоні!", cx, canvas.height * 0.78);
  }

  game.particles.forEach((p) => {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  });
  ctx.globalAlpha = 1;

  if (game.modeType === "waves" && game.phase === "COLLECT") {
    drawWavePickupPopups();
  }

  if (game.modeType === "waves" && game.phase === "COLLECT" && game.waves) {
    const bannerText = game.waves.clearText || game.waves.banner;
    const showBanner = bannerText && (game.waves.bannerTime > 0 || game.waves.intermission > 0);
    if (showBanner) {
      ctx.save();
      ctx.font = "bold 15px monospace";
      const textWidth = ctx.measureText(bannerText).width;
      const boxW = Math.min(canvas.width - 40, textWidth + 44);
      const boxX = (canvas.width - boxW) / 2;
      const boxY = 22;
      ctx.fillStyle = "rgba(7,11,14,0.92)";
      ctx.fillRect(boxX, boxY, boxW, 42);
      ctx.strokeStyle = game.waves.clearText ? "#00ff9d" : "#38bdf8";
      ctx.lineWidth = 2;
      ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, 41);
      ctx.fillStyle = game.waves.clearText ? "#00ff9d" : "#e6fff4";
      ctx.textAlign = "center";
      ctx.fillText(bannerText, canvas.width / 2, boxY + 27);
      ctx.restore();
    }
  }

  if (game.level === 12 && game.phase !== "IDLE") {
    const pulse = 0.65 + (Math.sin(performance.now() / 120) + 1) * 0.17;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 45, 85, ${pulse})`;
    ctx.shadowColor = "#ff1744";
    ctx.shadowBlur = 16;
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
    ctx.restore();
  }

  if (game.isPaused) {
    ctx.fillStyle = "rgba(4, 8, 14, 0.78)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#00ff9d";
    ctx.lineWidth = 3;
    ctx.strokeRect(70, canvas.height * 0.40, canvas.width - 140, 120);
    ctx.fillStyle = "#00ff9d";
    ctx.font = "bold 19px monospace";
    ctx.textAlign = "center";
    ctx.fillText("[ ПАУЗА // НАТИСНІТЬ «ПРОДОВЖИТИ» ]", canvas.width / 2, canvas.height * 0.50 + 8);
  }

  ctx.restore();
}

