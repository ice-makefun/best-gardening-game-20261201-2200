// Verdant Acres — everything the player sees, drawn with canvas
// primitives. No image assets: soil, plants, the gardener and the HUD are
// all shapes and text, so the game loads nothing but its own files.
import {
  CANVAS,
  CAN_CAPACITY,
  CROPS,
  DAY_SECONDS,
  GARDEN,
  PLOT,
  SEASONS,
  TOTAL_DAYS,
  WIN_COINS,
} from './config.js';
import { plotAt, plotRect, plotStage, seasonOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerpColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const mix = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS.width;
  canvas.height = CANVAS.height;

  function text(str, x, y, size, color, align = 'left', bold = false) {
    ctx.fillStyle = color;
    ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawBackground(season) {
    ctx.fillStyle = season.grass;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    // A soft sky band behind the top bar.
    ctx.fillStyle = season.sky;
    ctx.fillRect(0, 0, CANVAS.width, 88);
    // A few decorative flowers on the grass edge.
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 12; i += 1) {
      const fx = 30 + ((i * 97) % 1220);
      const fy = 648 + ((i * 53) % 60);
      ctx.beginPath();
      ctx.arc(fx, fy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCalendar(state) {
    const x0 = 360;
    const y0 = 14;
    const cw = 31;
    const ch = 26;
    text('SEASON', x0, y0 - 8, 11, '#5b4a2f', 'left', true);
    for (let d = 1; d <= TOTAL_DAYS; d += 1) {
      const s = SEASONS[seasonOf(d)];
      const x = x0 + (d - 1) * cw;
      ctx.fillStyle = s.sky;
      ctx.fillRect(x, y0, cw - 2, ch);
      ctx.strokeStyle = d === state.day ? '#b3541e' : 'rgba(90,70,40,0.35)';
      ctx.lineWidth = d === state.day ? 3 : 1;
      ctx.strokeRect(x, y0, cw - 2, ch);
      text(String(d), x + (cw - 2) / 2, y0 + ch / 2 + 1, 12, '#4a3a22', 'center', d === state.day);
    }
    // Season names under their weeks.
    const names = ['Spring', 'Summer', 'Autumn', 'Winter'];
    for (let s = 0; s < 4; s += 1) {
      const x = x0 + s * 7 * cw + (7 * cw) / 2;
      text(names[s], x, y0 + ch + 12, 11, '#5b4a2f', 'center', true);
    }
  }

  function drawTopBar(state) {
    ctx.fillStyle = 'rgba(255,251,240,0.92)';
    ctx.fillRect(0, 0, CANVAS.width, 88);
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(0, 88, CANVAS.width, 4);
    text('VERDANT ACRES', 20, 30, 24, '#2f6b2f', 'left', true);
    text('a garden tale', 20, 56, 13, '#6b7a4a', 'left');
    // Coins.
    ctx.fillStyle = '#fff3c4';
    roundRect(ctx, 230, 18, 125, 44, 8);
    ctx.fill();
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 2;
    ctx.stroke();
    text('◉', 244, 41, 20, '#c9a227', 'left', true);
    text(`${state.coins} coins`, 268, 41, 16, '#5b4a2f', 'left', true);
    drawCalendar(state);
    // Day, weather and the day timer. The day never reads past the
    // season's last day, even on the final screen.
    const season = SEASONS[seasonOf(state.day)];
    const shownDay = Math.min(state.day, TOTAL_DAYS);
    text(`Day ${shownDay} / ${TOTAL_DAYS} · ${season.name}`, 360, 76, 15, '#4a3a22', 'left', true);
    text(state.rain ? '☂ Rain — beds watered free' : '☀ Dry day', 620, 76, 14, '#4a6b8a', 'left');
    const tw = 160;
    ctx.fillStyle = '#d8cbb0';
    roundRect(ctx, 1080, 66, tw, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#e8a33d';
    roundRect(ctx, 1080, 66, Math.max(4, tw * (state.dayTime / DAY_SECONDS)), 10, 5);
    ctx.fill();
    text('daylight', 1020, 71, 11, '#5b4a2f', 'left');
  }

  function drawPlant(ctx2, crop, stage, cx, cy, scale, pulse) {
    const c = CROPS[crop];
    const s = scale;
    if (stage === 0) {
      // Seeds: three little mounds in the soil.
      ctx2.fillStyle = '#e8d9a8';
      for (const dx of [-14, 0, 14]) {
        ctx2.beginPath();
        ctx2.arc(cx + dx * s, cy + 6 * s, 5 * s, 0, Math.PI * 2);
        ctx2.fill();
      }
      return;
    }
    // Stems and leaves, bigger with every stage.
    ctx2.strokeStyle = c.leaf;
    ctx2.lineWidth = 4 * s;
    ctx2.lineCap = 'round';
    const h = stage === 1 ? 14 : stage === 2 ? 26 : 36;
    ctx2.beginPath();
    ctx2.moveTo(cx, cy + 10 * s);
    ctx2.lineTo(cx, cy + (10 - h) * s);
    ctx2.stroke();
    ctx2.fillStyle = c.leaf;
    for (const [dx, dy, r] of [[-10, -6, 8], [10, -8, 8], [0, -h - 2, 9]]) {
      ctx2.beginPath();
      ctx2.ellipse(cx + dx * s, cy + dy * s, r * s, (r * 0.55) * s, dx * 0.06, 0, Math.PI * 2);
      ctx2.fill();
    }
    if (stage >= 2) {
      // A second stem for a fuller plant.
      ctx2.strokeStyle = c.leaf;
      ctx2.beginPath();
      ctx2.moveTo(cx, cy + 10 * s);
      ctx2.lineTo(cx + 12 * s, cy - 8 * s);
      ctx2.stroke();
      ctx2.fillStyle = c.leaf;
      ctx2.beginPath();
      ctx2.ellipse(cx + 16 * s, cy - 10 * s, 7 * s, 4 * s, 0.5, 0, Math.PI * 2);
      ctx2.fill();
    }
    if (stage === 3) {
      // The fruit: the crop's own colour and shape.
      const fruits = crop === 0 ? 3 : crop === 1 ? 4 : crop === 2 ? 2 : 1;
      const pr = crop === 3 ? 13 : 8;
      for (let i = 0; i < fruits; i += 1) {
        const fx = cx + (i - (fruits - 1) / 2) * 18 * s;
        const fy = cy - (4 + (i % 2) * 8) * s;
        ctx2.fillStyle = c.color;
        ctx2.beginPath();
        ctx2.arc(fx, fy, pr * s * (0.85 + 0.15 * pulse), 0, Math.PI * 2);
        ctx2.fill();
        ctx2.fillStyle = 'rgba(255,255,255,0.45)';
        ctx2.beginPath();
        ctx2.arc(fx - 3 * s, fy - 3 * s, 2.5 * s, 0, Math.PI * 2);
        ctx2.fill();
      }
    }
  }

  function drawPlot(state, index, t) {
    const r = plotRect(index);
    const plot = state.plots[index];
    // Soil: dark when wet, pale when dry.
    const soil = lerpColor('#c9a06b', '#6b4a2f', plot.moisture);
    ctx.fillStyle = soil;
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,20,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Furrows.
    ctx.strokeStyle = 'rgba(60,40,20,0.25)';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i += 1) {
      const y = r.y + (r.h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(r.x + 8, y);
      ctx.lineTo(r.x + r.w - 8, y);
      ctx.stroke();
    }
    if (plot.crop >= 0) {
      const stage = plotStage(plot);
      const pulse = plot.growth >= 1 ? 1 + 0.08 * Math.sin(t * 4 + index) : 1;
      drawPlant(ctx, plot.crop, stage, r.x + r.w / 2, r.y + r.h / 2 + 8, 1.1, pulse);
      if (plot.growth >= 1) {
        // Ripe: a soft glow and a pick-me marker.
        ctx.fillStyle = 'rgba(255,240,150,0.25)';
        ctx.beginPath();
        ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 52, 0, Math.PI * 2);
        ctx.fill();
        text('✦ ripe', r.x + r.w / 2, r.y + 16, 13, '#fff3c4', 'center', true);
      }
      // Water drops on a thirsty plant.
      if (plot.moisture < 0.3 && plot.growth < 1) {
        text('💧', r.x + r.w - 16, r.y + 18, 16, '#ffffff', 'center');
      }
    }
    // A pest on this bed: a beetle with a warning mark.
    if (state.pest.active && state.pest.plot === index) {
      const px = r.x + r.w / 2;
      const py = r.y + r.h / 2;
      ctx.fillStyle = '#2b2b2b';
      ctx.beginPath();
      ctx.ellipse(px, py, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2b2b2b';
      ctx.lineWidth = 2;
      for (const [dx, dy] of [[-8, -8], [8, -8], [-10, 0], [10, 0], [-8, 8], [8, 8]]) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + dx, py + dy);
        ctx.stroke();
      }
      text('!', px, py - 26, 22, '#d7263d', 'center', true);
    }
  }

  function drawGardener(state) {
    const g = state.gardener;
    const x = g.x;
    const y = g.y;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 22, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: a green apron over a shirt.
    ctx.fillStyle = '#4a7c59';
    roundRect(ctx, x - 13, y - 6, 26, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#e8b04b';
    ctx.fillRect(x - 13, y + 8, 26, 6);
    // Head and straw hat.
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(x, y - 14, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath();
    ctx.ellipse(x, y - 20, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(x - 7, y - 30, 14, 8);
    // The watering can, held out to the side.
    const canX = x + 20;
    const canY = y + 2;
    ctx.fillStyle = '#7fa8c9';
    roundRect(ctx, canX - 2, canY - 8, 16, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#5b7d9e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(canX - 2, canY - 4);
    ctx.lineTo(canX - 12, canY - 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(canX + 14, canY - 2);
    ctx.quadraticCurveTo(canX + 24, canY - 6, canX + 22, canY + 4);
    ctx.stroke();
    // Water left in the can, as a blue fill.
    const fill = state.can / CAN_CAPACITY;
    ctx.fillStyle = '#3d7ab8';
    ctx.fillRect(canX + 1, canY + 3 - 8 * fill, 10, 8 * fill);
  }

  function drawRain(t) {
    ctx.strokeStyle = 'rgba(180,210,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 40; i += 1) {
      const x = ((i * 173 + t * 220) % 1300) - 10;
      const y = ((i * 97 + t * 420) % 720) - 10;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 18);
      ctx.stroke();
    }
  }

  function drawBottomBar(state, hoverPlot) {
    ctx.fillStyle = 'rgba(255,251,240,0.95)';
    ctx.fillRect(0, 648, CANVAS.width, 72);
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(0, 648, CANVAS.width, 3);
    // Seed shop: four seeds, each with a count, a price and a key.
    text('SEEDS — click to buy, 1–4 to pick', 20, 662, 11, '#5b4a2f', 'left', true);
    for (let i = 0; i < 4; i += 1) {
      const c = CROPS[i];
      const x = 20 + i * 150;
      const selected = state.tool === i;
      ctx.fillStyle = selected ? '#dff0c8' : '#ffffff';
      roundRect(ctx, x, 670, 140, 42, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? '#4a7c59' : '#c9b98f';
      ctx.lineWidth = selected ? 3 : 1;
      ctx.stroke();
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(x + 16, 691, 9, 0, Math.PI * 2);
      ctx.fill();
      text(c.name, x + 32, 684, 13, '#3a2f1d', 'left', true);
      text(`x${state.seeds[i]} · ${c.seedCost}c`, x + 32, 702, 12, '#6b7a4a', 'left');
      text(`[${i + 1}]`, x + 118, 691, 12, '#8a7a5a', 'left', true);
    }
    // The watering can and its water.
    const canX = 630;
    text('CAN [5]', canX, 662, 11, '#5b4a2f', 'left', true);
    ctx.fillStyle = state.tool === 4 ? '#dff0c8' : '#ffffff';
    roundRect(ctx, canX, 670, 120, 42, 8);
    ctx.fill();
    ctx.strokeStyle = state.tool === 4 ? '#4a7c59' : '#c9b98f';
    ctx.lineWidth = state.tool === 4 ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = '#d8e8f5';
    roundRect(ctx, canX + 10, 678, 60, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#3d7ab8';
    const w = 60 * (state.can / CAN_CAPACITY);
    if (w > 0) {
      roundRect(ctx, canX + 10, 678, w, 26, 4);
      ctx.fill();
    }
    text(`${state.can}/${CAN_CAPACITY}`, canX + 78, 691, 13, '#3a2f1d', 'left', true);
    // Harvest inventory: what the season has yielded so far.
    const hx = 770;
    text('HARVEST', hx, 662, 11, '#5b4a2f', 'left', true);
    for (let i = 0; i < 4; i += 1) {
      const c = CROPS[i];
      const x = hx + i * 62;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(x + 8, 691, 8, 0, Math.PI * 2);
      ctx.fill();
      text(`x${state.harvest[i]}`, x + 20, 691, 13, '#3a2f1d', 'left', true);
    }
    // Sleep button and hints.
    ctx.fillStyle = '#4a7c59';
    roundRect(ctx, 1030, 670, 110, 42, 8);
    ctx.fill();
    text('💤 Sleep [N]', 1085, 691, 15, '#ffffff', 'center', true);
    text('P pause · M mute', 1150, 684, 11, '#6b7a4a', 'left');
    text('R restart', 1150, 702, 11, '#6b7a4a', 'left');
    // Hovered bed tooltip.
    if (hoverPlot >= 0) {
      const plot = state.plots[hoverPlot];
      const label = plot.crop < 0
        ? 'Empty bed — plant a seed'
        : plot.growth >= 1
          ? `${CROPS[plot.crop].name} is ripe — click to harvest (+${CROPS[plot.crop].sellPrice}c)`
          : `${CROPS[plot.crop].name} · stage ${plotStage(plot) + 1}/4 · water ${Math.round(plot.moisture * 100)}%`;
      text(label, 20, 640, 13, '#4a3a22', 'left', true);
    }
    // A short-lived message line above the bar.
    if (state.message && state.messageTime > 0) {
      text(state.message, CANVAS.width / 2, 640, 14, '#2f6b2f', 'center', true);
    }
  }

  function drawTitle(state, best) {
    // A garden at its best behind the title.
    drawBackground(SEASONS[0]);
    for (let i = 0; i < state.plots.length; i += 1) drawPlot(state, i, 0);
    ctx.fillStyle = 'rgba(20,40,20,0.45)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    text('VERDANT ACRES', CANVAS.width / 2, 210, 64, '#fff8e0', 'center', true);
    text('A garden tale — plant, water, harvest, and beat the season', CANVAS.width / 2, 270, 22, '#ffe9b0', 'center');
    text('Four crops on four schedules. Water carries between days.', CANVAS.width / 2, 306, 18, '#dff0c8', 'center');
    text(`Seasons change the growth. Reach ${WIN_COINS} coins by Day 28 to win.`, CANVAS.width / 2, 332, 18, '#dff0c8', 'center');
    ctx.fillStyle = '#4a7c59';
    roundRect(ctx, CANVAS.width / 2 - 190, 380, 380, 56, 12);
    ctx.fill();
    text('Press Enter or click to start', CANVAS.width / 2, 408, 20, '#ffffff', 'center', true);
    text('WASD / arrows to walk · mouse to tend the beds · 1–5 tools · N sleep', CANVAS.width / 2, 470, 16, '#ffffff', 'center');
    if (best > 0) text(`Best season: ${best} coins`, CANVAS.width / 2, 510, 16, '#ffe9b0', 'center', true);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20,40,20,0.55)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    text('PAUSED', CANVAS.width / 2, 330, 56, '#fff8e0', 'center', true);
    text('Press P or Esc to keep gardening', CANVAS.width / 2, 390, 20, '#dff0c8', 'center');
  }

  function drawOver(state, best) {
    ctx.fillStyle = state.won ? 'rgba(30,70,30,0.72)' : 'rgba(40,30,20,0.72)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    text(state.won ? 'HARVEST FESTIVAL!' : 'SEASON OVER', CANVAS.width / 2, 220, 56, '#fff8e0', 'center', true);
    text(state.overReason, CANVAS.width / 2, 280, 20, '#ffe9b0', 'center');
    text(`Harvests: ${state.totalHarvest} · Earned: ${state.totalEarned} coins · Best: ${best}`, CANVAS.width / 2, 330, 18, '#dff0c8', 'center');
    ctx.fillStyle = '#4a7c59';
    roundRect(ctx, CANVAS.width / 2 - 190, 380, 380, 56, 12);
    ctx.fill();
    text('Press R to play again', CANVAS.width / 2, 408, 20, '#ffffff', 'center', true);
  }

  return {
    draw(state, screen, best, t, hoverPlot) {
      const season = SEASONS[seasonOf(state.day)];
      if (screen === SCREEN_TITLE) {
        drawTitle(state, best);
        return;
      }
      drawBackground(season);
      for (let i = 0; i < state.plots.length; i += 1) drawPlot(state, i, t);
      drawGardener(state);
      if (state.rain) drawRain(t);
      drawTopBar(state);
      drawBottomBar(state, hoverPlot);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawOver(state, best);
    },
  };
}
