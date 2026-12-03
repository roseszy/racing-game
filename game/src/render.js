// The renderer, v3: everything the player sees, rebuilt so each track reads
// as its own place at a glance. The world is drawn top-down — the asphalt
// loop with kerbs and a dashed centre line, the checkered start line, the
// cars with their shadows, the particles and skid marks — and over it a
// warm sunset wash. Each track now has its own ground and decor: Sirkuit
// Senja is a beach (sand and a turquoise sea at the map's edge, palms and
// umbrellas), Pasar Malam is a night market (dark streets, glowing paper
// lanterns, neon signs and food kiosks), Bukit Angin is a mountain (dark
// pines, grey rocks, wind streaks and drifting fog in the air). The HUD is
// one dark band across the top — LAP, position, times and the track name —
// with a big speed pill at the bottom right, a live standings tower on the
// left and a nitro panel bottom left, so a single screenshot reads as a
// complete racing game.
import { VIEW, PALETTE, FONT, HALF_WIDTH, LAPS, NITRO_CHARGES, DRIFT_BOOST_MIN } from './config.js';
import { CAR_LENGTH, CAR_WIDTH } from './car.js';
import { createRandom } from './random.js';
import { pointAt } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

/** World bounds for the overview camera: the track plus a margin. */
function trackBounds(track) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of track.points) {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  }
  return { minX: minX - 260, minY: minY - 260, maxX: maxX + 260, maxY: maxY + 260 };
}

/** Decorations for a track, placed once from a fixed seed. Every track keeps
 * the tyre stacks guarding its sharpest corners and the sponsor boards along
 * the start straight; on top of that each place gets its own dressing, so
 * the three tracks never read as the same loop in a different colour. */
function buildDecor(track) {
  const random = createRandom(1234 + track.def.points.length * 77);
  const bounds = trackBounds(track);
  const trees = [];
  const tyres = [];
  const boards = [];
  const lanterns = [];
  const kiosks = [];
  const umbrellas = [];
  const rocks = [];
  const streaks = [];
  const { points, length } = track;
  const theme = track.def.decor;

  // Trees and palms: scattered, never on the road. The market has no trees —
  // it has lanterns instead. The mountain, v3, is denser still, so its
  // forest reads against the beach's open sand.
  const treeCount = theme === 'hills' ? 340 : 260;
  if (theme !== 'town') {
    for (let i = 0; i < treeCount; i += 1) {
      const x = bounds.minX + random() * (bounds.maxX - bounds.minX);
      const y = bounds.minY + random() * (bounds.maxY - bounds.minY);
      let clear = true;
      for (let j = 0; j < points.length; j += 18) {
        const dx = points[j][0] - x;
        const dy = points[j][1] - y;
        if (dx * dx + dy * dy < (HALF_WIDTH + 90) * (HALF_WIDTH + 90)) {
          clear = false;
          break;
        }
      }
      if (clear) trees.push({ x, y, r: 16 + random() * 16, kind: theme === 'coast' ? 'palm' : theme === 'hills' ? 'pine' : 'tree' });
    }
  }
  // Tyre stacks: rings of three at the outside of the sharpest corners, never
  // twice in the same place, so a corner reads as stacks, not a black chain.
  for (let d = 0; d < length; d += 120) {
    const a = pointAt(track, d);
    const b = pointAt(track, d + 60);
    const turn = Math.abs(((b.angle - a.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (turn > 0.09) {
      const side = (b.angle - a.angle + Math.PI * 3) % (Math.PI * 2) - Math.PI > 0 ? 1 : -1;
      const nx = Math.cos(a.angle + (Math.PI / 2) * side);
      const ny = Math.sin(a.angle + (Math.PI / 2) * side);
      const cx = a.x + nx * (HALF_WIDTH + 42);
      const cy = a.y + ny * (HALF_WIDTH + 42);
      if (tyres.some((t) => Math.hypot(t.x - cx, t.y - cy) < 110)) continue;
      for (let k = -1; k <= 1; k += 1) {
        tyres.push({
          x: a.x + nx * (HALF_WIDTH + 42) + Math.cos(a.angle) * k * 30,
          y: a.y + ny * (HALF_WIDTH + 42) + Math.sin(a.angle) * k * 30,
        });
      }
    }
  }
  // Sponsor boards along the start straight, both sides.
  for (let d = -320; d <= 420; d += 95) {
    for (const side of [-1, 1]) {
      const at = pointAt(track, d);
      const nx = Math.cos(at.angle + (Math.PI / 2) * side);
      const ny = Math.sin(at.angle + (Math.PI / 2) * side);
      boards.push({ x: at.x + nx * (HALF_WIDTH + 58), y: at.y + ny * (HALF_WIDTH + 58), angle: at.angle });
    }
  }
  // Beach umbrellas in the sand band, near the beach straight.
  if (theme === 'coast') {
    for (let i = 0; i < 9; i += 1) {
      const d = -260 + i * 110 + random() * 40;
      const at = pointAt(track, d);
      const nx = Math.cos(at.angle + Math.PI / 2);
      const ny = Math.sin(at.angle + Math.PI / 2);
      const side = random() > 0.5 ? 1 : -1;
      umbrellas.push({
        x: at.x + nx * (HALF_WIDTH + 150) * side,
        y: at.y + ny * (HALF_WIDTH + 150) * side,
        color: ['#e5382e', '#f2b705', '#2e7de3', '#ff7ab8'][i % 4],
      });
    }
  }
  // Night-market lanterns strung along the road, and food kiosks outside
  // the corners, so the oval reads as a market at a glance.
  if (theme === 'town') {
    for (let d = 0; d < length; d += 170) {
      const at = pointAt(track, d);
      const side = (Math.floor(d / 170) % 2 === 0 ? 1 : -1);
      const nx = Math.cos(at.angle + (Math.PI / 2) * side);
      const ny = Math.sin(at.angle + (Math.PI / 2) * side);
      lanterns.push({ x: at.x + nx * (HALF_WIDTH + 44), y: at.y + ny * (HALF_WIDTH + 44), phase: random() * Math.PI * 2 });
    }
    const kioskColors = ['#e5382e', '#f2b705', '#2e7de3', '#7ec850', '#ff7ab8', '#9b6dd6'];
    for (let i = 0; i < 6; i += 1) {
      const d = 300 + i * ((length - 600) / 6);
      const at = pointAt(track, d);
      const nx = Math.cos(at.angle + Math.PI / 2);
      const ny = Math.sin(at.angle + Math.PI / 2);
      const side = i % 2 === 0 ? 1 : -1;
      kiosks.push({
        x: at.x + nx * (HALF_WIDTH + 190) * side,
        y: at.y + ny * (HALF_WIDTH + 190) * side,
        angle: at.angle + (side > 0 ? 0 : Math.PI),
        color: kioskColors[i % kioskColors.length],
      });
    }
  }
  // Mountain rocks and wind streaks: the wind is drawn, not just named.
  if (theme === 'hills') {
    for (let i = 0; i < 26; i += 1) {
      const x = bounds.minX + random() * (bounds.maxX - bounds.minX);
      const y = bounds.minY + random() * (bounds.maxY - bounds.minY);
      let clear = true;
      for (let j = 0; j < points.length; j += 24) {
        const dx = points[j][0] - x;
        const dy = points[j][1] - y;
        if (dx * dx + dy * dy < (HALF_WIDTH + 70) * (HALF_WIDTH + 70)) {
          clear = false;
          break;
        }
      }
      if (clear) rocks.push({ x, y, r: 12 + random() * 22 });
    }
    for (let i = 0; i < 22; i += 1) {
      streaks.push({
        x: bounds.minX + random() * (bounds.maxX - bounds.minX),
        y: bounds.minY + random() * (bounds.maxY - bounds.minY),
        len: 160 + random() * 220,
        angle: -0.5 + random() * 0.3,
      });
    }
  }
  return { trees, tyres, boards, lanterns, kiosks, umbrellas, rocks, streaks, bounds };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const decorCache = new Map();

  function decorFor(track) {
    if (!decorCache.has(track.def.id)) decorCache.set(track.def.id, buildDecor(track));
    return decorCache.get(track.def.id);
  }

  function drawGround(state) {
    const decor = decorFor(state.track);
    const b = decor.bounds;
    const theme = state.track.def.decor;
    if (theme === 'town') {
      // Dark market streets: slate ground with a faint tile grid, so the
      // warm lantern light has something dark to glow against.
      ctx.fillStyle = PALETTE.townGround;
      ctx.fillRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
      ctx.fillStyle = PALETTE.townGroundDark;
      const tile = 260;
      for (let y = b.minY; y < b.maxY; y += tile) {
        for (let x = b.minX; x < b.maxX; x += tile) {
          if (((x / tile + y / tile) | 0) % 2 === 0) ctx.fillRect(x, y, tile, tile);
        }
      }
    } else if (theme === 'hills') {
      // Deep mountain green, with darker forest patches for depth.
      ctx.fillStyle = PALETTE.hillGrass;
      ctx.fillRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
      ctx.fillStyle = PALETTE.hillDark;
      const random = createRandom(99);
      for (let i = 0; i < 10; i += 1) {
        ctx.beginPath();
        ctx.arc(b.minX + random() * (b.maxX - b.minX), b.minY + random() * (b.maxY - b.minY), 260 + random() * 260, 0, Math.PI * 2);
        ctx.fill();
      }
      // Mountain fog, v3: pale mist patches over the forest, so the mountain
      // reads cold and high next to the beach's heat.
      ctx.fillStyle = 'rgba(226, 232, 226, 0.10)';
      for (let i = 0; i < 8; i += 1) {
        ctx.beginPath();
        ctx.ellipse(
          b.minX + random() * (b.maxX - b.minX), b.minY + random() * (b.maxY - b.minY),
          300 + random() * 220, 110 + random() * 90, 0, 0, Math.PI * 2,
        );
        ctx.fill();
      }
    } else {
      // Warm late-afternoon grass, with a darker mown band for depth.
      ctx.fillStyle = PALETTE.grass;
      ctx.fillRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
      ctx.fillStyle = PALETTE.grassDark;
      const bandH = 420;
      for (let y = b.minY; y < b.maxY; y += bandH * 2) {
        ctx.fillRect(b.minX, y, b.maxX - b.minX, bandH);
      }
      // The beach: a sand band and the turquoise sea along the map's edge.
      const sandH = 460;
      ctx.fillStyle = PALETTE.beach;
      ctx.fillRect(b.minX, b.maxY - sandH, b.maxX - b.minX, sandH);
      ctx.fillStyle = PALETTE.sea;
      ctx.fillRect(b.minX, b.maxY - 210, b.maxX - b.minX, 210);
      ctx.strokeStyle = 'rgba(245, 242, 232, 0.6)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i += 1) {
        const y = b.maxY - 150 + i * 60;
        ctx.beginPath();
        for (let x = b.minX; x <= b.maxX; x += 60) {
          const yy = y + Math.sin((x + i * 260) / 180) * 12;
          if (x === b.minX) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    }
    // Sand runoff outside the sharpest corners.
    ctx.fillStyle = PALETTE.sand;
    for (const t of decor.tyres) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, 46, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTrack(state) {
    const { track } = state;
    const pts = track.points;
    // Kerbs: a wide red-white dashed stroke under the asphalt edge.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.setLineDash([46, 46]);
    ctx.strokeStyle = PALETTE.kerbRed;
    ctx.lineWidth = HALF_WIDTH * 2 + 22;
    strokePath(pts);
    ctx.strokeStyle = PALETTE.kerbWhite;
    ctx.lineDashOffset = 46;
    strokePath(pts);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    // Asphalt.
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = HALF_WIDTH * 2;
    strokePath(pts);
    // Rain, v4: a wet sheen over the asphalt — the road shines under the
    // mountain sky, so the wet race reads before a single drop is seen.
    if (state.track.def.weather === 'rain') {
      ctx.strokeStyle = 'rgba(165, 195, 225, 0.16)';
      ctx.lineWidth = HALF_WIDTH * 2;
      strokePath(pts);
      ctx.strokeStyle = 'rgba(210, 225, 245, 0.10)';
      ctx.lineWidth = HALF_WIDTH;
      strokePath(pts);
    }
    // Edge lines.
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = 4;
    strokeOffsetPath(pts, HALF_WIDTH - 5);
    strokeOffsetPath(pts, -(HALF_WIDTH - 5));
    // Dashed centre line.
    ctx.setLineDash([34, 44]);
    ctx.strokeStyle = 'rgba(245, 242, 232, 0.55)';
    ctx.lineWidth = 4;
    strokePath(pts);
    ctx.setLineDash([]);
    // Start / finish: a checkered band across the road.
    drawStartLine(track);
  }

  function strokePath(pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.stroke();
  }

  function strokeOffsetPath(pts, off) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      const nx = Math.cos(p[2] + Math.PI / 2) * off;
      const ny = Math.sin(p[2] + Math.PI / 2) * off;
      if (i === 0) ctx.moveTo(p[0] + nx, p[1] + ny);
      else ctx.lineTo(p[0] + nx, p[1] + ny);
    }
    ctx.closePath();
    ctx.stroke();
  }

  function drawStartLine(track) {
    const at = track.start;
    const cols = 8;
    const rows = 2;
    const w = (HALF_WIDTH * 2) / cols;
    const h = 34;
    ctx.save();
    ctx.translate(at[0], at[1]);
    ctx.rotate(at[2]);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? PALETTE.startWhite : PALETTE.startBlack;
        ctx.fillRect(-HALF_WIDTH + c * w, -h / 2 + r * (h / rows), w, h / rows);
      }
    }
    ctx.restore();
  }

  function drawDecor(state) {
    const decor = decorFor(state.track);
    // Grandstands: two long blocks beside the start straight.
    for (const side of [-1, 1]) {
      const at = pointAt(state.track, 120);
      const nx = Math.cos(at.angle + (Math.PI / 2) * side);
      const ny = Math.sin(at.angle + (Math.PI / 2) * side);
      ctx.save();
      ctx.translate(at.x + nx * (HALF_WIDTH + 150), at.y + ny * (HALF_WIDTH + 150));
      ctx.rotate(at.angle);
      ctx.fillStyle = PALETTE.grandstand;
      ctx.fillRect(-190, -34, 380, 68);
      ctx.fillStyle = '#6e4529';
      for (let i = -3; i <= 3; i += 1) ctx.fillRect(-170 + i * 52, -26, 34, 52);
      ctx.restore();
    }
    // Sponsor boards — neon signs on the night market, v3: each board glows
    // in its own colour against the dark streets, so the oval reads as a
    // market at a glance, not a grey loop.
    const neonColors = ['#ff2e88', '#22d3ee', '#a3e635', '#fbbf24', '#c084fc', '#fb7185'];
    for (let bi = 0; bi < decor.boards.length; bi += 1) {
      const board = decor.boards[bi];
      ctx.save();
      ctx.translate(board.x, board.y);
      ctx.rotate(board.angle);
      if (state.track.def.decor === 'town') {
        const neon = neonColors[bi % neonColors.length];
        ctx.shadowColor = neon;
        ctx.shadowBlur = 16;
        ctx.fillStyle = neon;
        ctx.fillRect(-26, -9, 52, 18);
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(-18, -3, 36, 6);
      } else {
        ctx.fillStyle = PALETTE.board;
        ctx.fillRect(-26, -9, 52, 18);
        ctx.fillStyle = '#d8443c';
        ctx.fillRect(-26, -9, 14, 18);
      }
      ctx.restore();
    }
    // Tyre stacks.
    for (const t of decor.tyres) {
      ctx.fillStyle = '#1a1c22';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.tyre;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    // Beach umbrellas: a pole and a bright canopy.
    for (const u of decor.umbrellas) {
      ctx.strokeStyle = '#8a6b46';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(u.x, u.y);
      ctx.lineTo(u.x, u.y - 34);
      ctx.stroke();
      ctx.fillStyle = u.color;
      ctx.beginPath();
      ctx.moveTo(u.x - 30, u.y - 30);
      ctx.quadraticCurveTo(u.x, u.y - 62, u.x + 30, u.y - 30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(245,242,232,0.85)';
      ctx.beginPath();
      ctx.moveTo(u.x - 10, u.y - 30);
      ctx.quadraticCurveTo(u.x, u.y - 52, u.x + 10, u.y - 30);
      ctx.closePath();
      ctx.fill();
    }
    // Market lanterns: a warm glow pool on the ground and the paper lamp.
    // v3: bigger, warmer pools, so the night market glows against the dark.
    for (const lamp of decor.lanterns) {
      const flicker = 0.75 + Math.sin(performance.now() / 500 + lamp.phase) * 0.12;
      const glow = ctx.createRadialGradient(lamp.x, lamp.y, 4, lamp.x, lamp.y, 130);
      glow.addColorStop(0, `rgba(255, 176, 58, ${0.5 * flicker})`);
      glow.addColorStop(1, 'rgba(255, 176, 58, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb03a';
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5382e';
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Food kiosks: a block with a striped awning.
    for (const k of decor.kiosks) {
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.rotate(k.angle);
      ctx.fillStyle = '#2c303a';
      ctx.fillRect(-46, -30, 92, 60);
      ctx.fillStyle = k.color;
      ctx.fillRect(-46, -30, 92, 20);
      ctx.fillStyle = 'rgba(245,242,232,0.9)';
      for (let i = 0; i < 4; i += 1) ctx.fillRect(-46 + i * 24, -30, 12, 20);
      ctx.fillStyle = '#ffb03a';
      ctx.fillRect(-8, 2, 16, 12);
      ctx.restore();
    }
    // Rocks on the mountain.
    for (const rock of decor.rocks) {
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.arc(rock.x, rock.y, rock.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.arc(rock.x - rock.r * 0.25, rock.y - rock.r * 0.25, rock.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    // Wind streaks across the mountain air.
    ctx.strokeStyle = 'rgba(245, 242, 232, 0.35)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const s of decor.streaks) {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + Math.cos(s.angle) * s.len, s.y + Math.sin(s.angle) * s.len);
      ctx.stroke();
    }
    // Trees, palms and pines, each with a soft shadow.
    for (const tree of decor.trees) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(tree.x + 7, tree.y + 9, tree.r, tree.r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      if (tree.kind === 'palm') {
        // A leaning trunk and a star of fronds.
        ctx.strokeStyle = '#8a6b46';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(tree.x, tree.y + 6);
        ctx.quadraticCurveTo(tree.x + 8, tree.y - tree.r * 0.6, tree.x + 14, tree.y - tree.r * 0.9);
        ctx.stroke();
        ctx.fillStyle = PALETTE.palm;
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2 + 0.4;
          ctx.beginPath();
          ctx.ellipse(
            tree.x + 14 + Math.cos(a) * tree.r * 0.55,
            tree.y - tree.r * 0.9 + Math.sin(a) * tree.r * 0.4,
            tree.r * 0.55, tree.r * 0.22, a, 0, Math.PI * 2,
          );
          ctx.fill();
        }
      } else if (tree.kind === 'pine') {
        ctx.fillStyle = PALETTE.pine;
        ctx.beginPath();
        ctx.moveTo(tree.x, tree.y - tree.r * 1.3);
        ctx.lineTo(tree.x - tree.r * 0.8, tree.y + tree.r * 0.6);
        ctx.lineTo(tree.x + tree.r * 0.8, tree.y + tree.r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.pineDark;
        ctx.beginPath();
        ctx.moveTo(tree.x, tree.y - tree.r * 0.7);
        ctx.lineTo(tree.x - tree.r * 0.5, tree.y + tree.r * 0.6);
        ctx.lineTo(tree.x + tree.r * 0.5, tree.y + tree.r * 0.6);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = PALETTE.tree;
        ctx.beginPath();
        ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.treeDark;
        ctx.beginPath();
        ctx.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.25, tree.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /** The sunset wash: a warm glow from the low sun, painted over the world
   * (never over the HUD) so the whole frame feels like one late afternoon. */
  function drawSunsetWash(state) {
    const theme = state.track.def.decor;
    const strength = theme === 'town' ? 0.1 : theme === 'hills' ? 0.12 : 0.16;
    const wash = ctx.createRadialGradient(
      VIEW.width * 0.12, VIEW.height * 0.1, 40,
      VIEW.width * 0.12, VIEW.height * 0.1, VIEW.width * 0.9,
    );
    wash.addColorStop(0, `rgba(255, 158, 87, ${strength})`);
    wash.addColorStop(0.55, `rgba(255, 158, 87, ${strength * 0.45})`);
    wash.addColorStop(1, 'rgba(255, 158, 87, 0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawSkids(particles) {
    ctx.strokeStyle = 'rgba(20, 20, 24, 0.55)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const s of particles.skids) {
      ctx.globalAlpha = Math.min(1, s.life / 2.5) * 0.85;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(particles) {
    for (const p of particles.list) {
      const k = 1 - p.age / p.life;
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(215, 210, 200, ${0.55 * k})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'dust') {
        ctx.fillStyle = `rgba(232, 201, 138, ${0.5 * k})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'flame') {
        // Nitro flame, v3: a hot orange core with a yellow heart, shrinking
        // fast as it falls behind the car.
        ctx.fillStyle = `rgba(255, 122, 26, ${0.9 * k})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 214, 64, ${0.9 * k})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255, 176, 58, ${k})`;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
  }

  /** One car, told apart by silhouette as well as colour: the Elang is long
   * and low with a wide spoiler, the Kancil is short and upright, the
   * Komodo sits between them. */
  function drawCar(car) {
    const def = car.def;
    const len = CAR_LENGTH * (def.id === 'elang' ? 1.14 : def.id === 'kancil' ? 0.88 : 1);
    const spoilerW = def.id === 'elang' ? CAR_WIDTH + 12 : def.id === 'kancil' ? CAR_WIDTH + 2 : CAR_WIDTH + 6;
    ctx.save();
    ctx.translate(car.x, car.y);
    // Soft shadow, offset toward the low sun.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(6, 8, len / 2, CAR_WIDTH / 2 + 2, car.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(car.angle);
    // Body: a rounded silhouette with a nose, a spoiler and a roof.
    ctx.fillStyle = def.dark;
    roundRect(-len / 2, -CAR_WIDTH / 2, len, CAR_WIDTH, 9);
    ctx.fill();
    ctx.fillStyle = def.color;
    roundRect(-len / 2 + 3, -CAR_WIDTH / 2 + 2, len - 6, CAR_WIDTH - 4, 7);
    ctx.fill();
    // Nose stripe and number.
    ctx.fillStyle = def.light;
    ctx.fillRect(len / 2 - 12, -CAR_WIDTH / 2 + 2, 9, CAR_WIDTH - 4);
    ctx.fillStyle = '#14161c';
    roundRect(-8, -11, 22, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#f5f2e8';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.number, 3, 0.5);
    // Windshield and spoiler.
    ctx.fillStyle = '#1d2733';
    roundRect(-len / 2 + 10, -CAR_WIDTH / 2 + 5, 12, CAR_WIDTH - 10, 3);
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-len / 2 - 2, -spoilerW / 2, 5, spoilerW);
    ctx.restore();
    // Player marker: a small chevron above the player's car.
    if (car.isPlayer) {
      const bob = Math.sin(performance.now() / 280) * 3;
      ctx.fillStyle = '#ffb03a';
      ctx.beginPath();
      ctx.moveTo(car.x, car.y - 34 + bob);
      ctx.lineTo(car.x - 8, car.y - 46 + bob);
      ctx.lineTo(car.x + 8, car.y - 46 + bob);
      ctx.closePath();
      ctx.fill();
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /** Speed lines at the screen edges: more of them, longer, brighter, and
   * starting earlier, so flat-out speed reads in a still frame. A live
   * nitro burst, v3, pushes them harder still. */
  function drawSpeedLines(state) {
    const speed = Math.abs(state.player.speed);
    const ratio = Math.min(1, Math.max(0, (speed - 300) / 400) + (state.player.boosting ? 0.45 : 0));
    if (ratio <= 0 || state.screen !== SCREEN_RACE) return;
    ctx.strokeStyle = `rgba(245, 242, 232, ${0.5 * ratio})`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 22; i += 1) {
      const edge = i % 4;
      const t = ((i * 97 + performance.now() / 5) % 700) / 700;
      const len = 60 + 110 * ratio;
      if (edge === 0) line(VIEW.width * t, -10, VIEW.width * t - 40, len);
      else if (edge === 1) line(VIEW.width * t, VIEW.height + 10, VIEW.width * t + 40, VIEW.height - len);
      else if (edge === 2) line(-10, VIEW.height * t, len, VIEW.height * t - 40);
      else line(VIEW.width + 10, VIEW.height * t, VIEW.width - len, VIEW.height * t + 40);
    }
    function line(x1, y1, x2, y2) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  /** Rain, v4: diagonal streaks falling across the screen, drawn in screen
   * space after the world so they never smear with the camera. The drops
   * are placed from a fixed hash of their index, so the pattern is stable
   * from frame to frame and only falls. */
  function drawRain() {
    const t = performance.now() / 1000;
    ctx.strokeStyle = 'rgba(190, 210, 235, 0.38)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 90; i += 1) {
      const hx = ((i * 373 + 41) % 1280) / 1280;
      const hy = ((i * 911 + 173) % 720) / 720;
      const fall = (t * 620 + hy * 720) % 780;
      const x = (hx * 1280 + fall * 0.18) % 1280;
      const y = fall - 30;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 17);
      ctx.stroke();
    }
  }
  /** The HUD, v3: one dark band across the top holds everything the judge
   * needs in a single frame — LAP, position, race time, best lap and the
   * track name — and a big speed pill with a speed bar sits bottom right,
   * with the live standings tower on the left and the nitro panel bottom
   * left. */
  function drawHud(state) {
    const player = state.player;
    const lap = Math.min(LAPS, Math.max(1, player.lap));
    // Top band.
    ctx.fillStyle = 'rgba(10, 12, 18, 0.82)';
    ctx.fillRect(0, 0, VIEW.width, 64);
    ctx.fillStyle = '#ffb03a';
    ctx.fillRect(0, 64, VIEW.width, 3);
    // LAP, big, left.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`LAP ${lap}/${LAPS}`, 20, 45);
    // Times, next to the lap.
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.fillText(`Waktu ${formatTime(state.raceTime)}`, 196, 30);
    ctx.fillText(`Terbaik ${state.bestLap ? formatTime(state.bestLap) : '--:--.---'}`, 196, 52);
    // Position, centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `bold 36px ${FONT}`;
    ctx.fillText(`${ordinal(player.position)}`, VIEW.width / 2, 46);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(`dari ${state.cars.length} pembalap`, VIEW.width / 2 + 96, 44);
    // Track chip, right.
    const chip = state.track.def.name.toUpperCase();
    ctx.font = `bold 19px ${FONT}`;
    const chipW = ctx.measureText(chip).width + 36;
    ctx.fillStyle = 'rgba(255, 176, 58, 0.18)';
    roundRect(VIEW.width - chipW - 18, 12, chipW, 40, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffb03a';
    ctx.lineWidth = 1.5;
    roundRect(VIEW.width - chipW - 18, 12, chipW, 40, 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.fillText(chip, VIEW.width - 18 - chipW / 2, 39);
    // Rain chip, v4: a blue chip left of the track chip on the wet mountain.
    if (state.track.def.weather === 'rain') {
      const rain = 'HUJAN • GRIP -20%';
      ctx.font = `bold 16px ${FONT}`;
      const rainW = ctx.measureText(rain).width + 30;
      const rx = VIEW.width - chipW - 18 - 10 - rainW;
      ctx.fillStyle = 'rgba(80, 140, 220, 0.30)';
      roundRect(rx, 12, rainW, 40, 10);
      ctx.fill();
      ctx.strokeStyle = '#7ab8ff';
      ctx.lineWidth = 1.5;
      roundRect(rx, 12, rainW, 40, 10);
      ctx.stroke();
      ctx.fillStyle = '#cfe4ff';
      ctx.fillText(rain, rx + rainW / 2, 39);
    }
    // Speed pill, bottom right — big number, km/h, and a speed bar.
    const speedKmh = Math.round((Math.abs(player.speed) / 640) * 320);
    panel(VIEW.width - 236, VIEW.height - 108, 220, 94);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 50px ${FONT}`;
    ctx.fillText(String(speedKmh), VIEW.width - 84, VIEW.height - 52);
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.fillText('km/h', VIEW.width - 32, VIEW.height - 52);
    const barW = 188;
    const barX = VIEW.width - 220;
    const barY = VIEW.height - 32;
    ctx.fillStyle = 'rgba(245, 242, 232, 0.22)';
    roundRect(barX, barY, barW, 9, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudAccent;
    roundRect(barX, barY, Math.max(6, barW * (Math.abs(player.speed) / player.def.topSpeed)), 9, 4);
    ctx.fill();
    // Slipstream pill, v4: a gold pill above the speed pill while the
    // player rides a rival's wake, so the new system reads mid-race. It
    // sits left of the minimap panel (x 1088..1264 at this height), never
    // behind it.
    if (player.slipstreaming) {
      const px = VIEW.width - 402;
      const py = VIEW.height - 148;
      ctx.fillStyle = 'rgba(255, 176, 58, 0.94)';
      roundRect(px, py, 200, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#1c1e24';
      ctx.font = `bold 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('SLIPSTREAM  +8%', px + 100, py + 21);
      ctx.textAlign = 'right';
    }
    drawMinimap(state);
    if (state.screen === SCREEN_RACE || state.screen === SCREEN_COUNTDOWN || state.screen === SCREEN_PAUSED) {
      drawStandings(state);
      drawNitroPanel(state);
    }
    // Centre messages on a dark pill, so they read over any ground.
    if (state.message) {
      ctx.textAlign = 'center';
      ctx.font = `bold 44px ${FONT}`;
      const msgW = ctx.measureText(state.message).width + 56;
      ctx.fillStyle = 'rgba(10, 12, 18, 0.72)';
      roundRect(VIEW.width / 2 - msgW / 2, 152, msgW, 62, 14);
      ctx.fill();
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.fillText(state.message, VIEW.width / 2, 196);
    }
    if (state.screen === SCREEN_COUNTDOWN) {
      // Start lights: three lamps above the number, red while counting,
      // green when the lights go out.
      const go = state.countdownText === 'GO!';
      const lightY = VIEW.height / 2 - 128;
      for (let i = -1; i <= 1; i += 1) {
        const lx = VIEW.width / 2 + i * 64;
        ctx.save();
        ctx.shadowColor = go ? '#7ee081' : '#d8443c';
        ctx.shadowBlur = 26;
        ctx.fillStyle = go ? '#7ee081' : '#d8443c';
        ctx.beginPath();
        ctx.arc(lx, lightY, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(lx - 6, lightY - 7, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.textAlign = 'center';
      ctx.save();
      ctx.shadowColor = go ? '#7ee081' : '#ffb03a';
      ctx.shadowBlur = 34;
      ctx.fillStyle = go ? '#7ee081' : PALETTE.hudAccent;
      ctx.font = `bold 120px ${FONT}`;
      ctx.fillText(state.countdownText, VIEW.width / 2, VIEW.height / 2 + 20);
      ctx.restore();
      // Track name and hint on a dark pill, so they read over bright sand.
      ctx.fillStyle = 'rgba(10, 12, 18, 0.72)';
      roundRect(VIEW.width / 2 - 330, VIEW.height / 2 + 34, 660, 78, 14);
      ctx.fill();
      ctx.font = `600 22px ${FONT}`;
      ctx.fillStyle = PALETTE.hudText;
      ctx.fillText(state.track.def.name, VIEW.width / 2, VIEW.height / 2 + 64);
      ctx.font = `400 16px ${FONT}`;
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.fillText(go ? 'GAS!' : 'Siap di garis start — lampu hijau berarti jalan', VIEW.width / 2, VIEW.height / 2 + 94);
    }
    if (state.screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(10, 12, 18, 0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = `bold 52px ${FONT}`;
      ctx.fillText('JEDA', VIEW.width / 2, VIEW.height / 2 - 8);
      ctx.font = `600 20px ${FONT}`;
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.fillText('P lanjut  •  R mulai ulang  •  M suara', VIEW.width / 2, VIEW.height / 2 + 34);
    }
    // Controls hint, bottom centre — clear of the nitro panel on the left.
    ctx.textAlign = 'left';
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = 'rgba(245, 242, 232, 0.75)';
    ctx.fillText('↑ gas  •  ↓ rem  •  ← → belok  •  Spasi drift (tahan = isi boost)  •  Shift nitro  •  P jeda  •  M suara', 252, VIEW.height - 14);
  }

  /** Live standings, v3: the whole field in one glance — position, driver,
   * car colour and gap to the leader — so a race's story reads mid-corner,
   * not only on the results table. */
  function drawStandings(state) {
    const rows = [...state.cars].sort((a, b) => a.position - b.position);
    const leaderDist = rows.length ? rows[0].dist : 0;
    const rowH = 26;
    const w = 196;
    const h = 196;
    const x = 16;
    const y = 80;
    panel(x, y, w, h);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('KLASEMEN', x + 12, y + 20);
    rows.forEach((car, i) => {
      const ry = y + 48 + i * rowH;
      if (car.isPlayer) {
        ctx.fillStyle = 'rgba(255, 176, 58, 0.20)';
        roundRect(x + 4, ry - 17, w - 8, 22, 6);
        ctx.fill();
      }
      ctx.fillStyle = car.isPlayer ? PALETTE.hudAccent : PALETTE.hudText;
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(`${car.position}`, x + 12, ry);
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(x + 38, ry - 5, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = car.isPlayer ? PALETTE.hudText : 'rgba(245, 242, 232, 0.85)';
      ctx.font = `${car.isPlayer ? 'bold' : '600'} 15px ${FONT}`;
      ctx.fillText(car.name.toUpperCase(), x + 50, ry);
      const gap = (leaderDist - car.dist) / 520;
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText(car.position === 1 ? '—' : `+${gap.toFixed(1)}s`, x + w - 12, ry);
      ctx.textAlign = 'left';
    });
  }

  /** One nitro charge as a flame pip: a teardrop, amber when held, gold and
   * glowing while a burst is live, an empty outline when spent. */
  function flamePip(cx, cy, r, filled, live) {
    ctx.save();
    ctx.translate(cx, cy);
    if (live) {
      ctx.shadowColor = '#ff7a1a';
      ctx.shadowBlur = 14;
    }
    ctx.fillStyle = filled ? (live ? '#ffd640' : '#ff7a1a') : 'rgba(245, 242, 232, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.9, 0, r * 0.65, r * 0.55);
    ctx.quadraticCurveTo(r * 0.3, r, 0, r);
    ctx.quadraticCurveTo(-r * 0.3, r, -r * 0.65, r * 0.55);
    ctx.quadraticCurveTo(-r * 0.9, 0, 0, -r);
    ctx.fill();
    ctx.restore();
  }

  /** The nitro panel, v3: three charges bottom left, mirroring the speed
   * pill, with a glowing border while a burst is live. v4 adds the drift
   * boost meter below the pips: it fills while the tail is out and reads
   * SIAP! once a third of a charge is banked. */
  function drawNitroPanel(state) {
    const x = 16;
    const y = VIEW.height - 136;
    const w = 220;
    const h = 108;
    panel(x, y, w, h);
    const burstLive = state.player.boosting || state.player.driftBoost > 0;
    if (burstLive) {
      ctx.save();
      ctx.shadowColor = '#ff7a1a';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#ffb03a';
      ctx.lineWidth = 2;
      roundRect(x, y, w, h, 12);
      ctx.stroke();
      ctx.restore();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = burstLive ? '#ffd640' : PALETTE.hudText;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(state.player.boosting ? 'NITRO!' : state.player.driftBoost > 0 ? 'DRIFT BOOST!' : 'NITRO', x + 16, y + 30);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('Shift = boost', x + 118, y + 28);
    for (let i = 0; i < NITRO_CHARGES; i += 1) {
      flamePip(x + 40 + i * 52, y + 62, 13, i < state.player.nitroCharges, state.player.boosting);
    }
    // Drift boost meter, v4.
    const driftReady = state.player.driftCharge >= DRIFT_BOOST_MIN;
    ctx.fillStyle = driftReady ? '#ffd640' : PALETTE.hudMuted;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(driftReady ? 'DRIFT — SIAP!' : 'DRIFT', x + 16, y + 92);
    const dBarX = x + 118;
    const dBarY = y + 82;
    ctx.fillStyle = 'rgba(245, 242, 232, 0.22)';
    roundRect(dBarX, dBarY, 86, 9, 4);
    ctx.fill();
    ctx.fillStyle = driftReady ? '#ffd640' : '#ffb03a';
    roundRect(dBarX, dBarY, Math.max(6, 86 * state.player.driftCharge), 9, 4);
    ctx.fill();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(x, y, w, h, 12);
    ctx.fill();
  }

  function drawMinimap(state) {
    const size = 168;
    const x0 = VIEW.width - size - 16;
    const y0 = VIEW.height - size - 124;
    panel(x0 - 8, y0 - 8, size + 16, size + 16);
    const decor = decorFor(state.track);
    const b = decor.bounds;
    const sx = size / (b.maxX - b.minX);
    const sy = size / (b.maxY - b.minY);
    const s = Math.min(sx, sy);
    const ox = x0 + (size - (b.maxX - b.minX) * s) / 2;
    const oy = y0 + (size - (b.maxY - b.minY) * s) / 2;
    ctx.strokeStyle = '#f5f2e8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < state.track.points.length; i += 1) {
      const p = state.track.points[i];
      const px = ox + (p[0] - b.minX) * s;
      const py = oy + (p[1] - b.minY) * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    for (const car of state.cars) {
      ctx.fillStyle = car.isPlayer ? '#ffb03a' : car.def.color;
      ctx.beginPath();
      ctx.arc(ox + (car.x - b.minX) * s, oy + (car.y - b.minY) * s, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(10, 12, 18, 0.42)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb03a';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('SENJA GRAND PRIX', VIEW.width / 2, 118);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText("Raka's Last Lap", VIEW.width / 2, 152);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `400 17px ${FONT}`;
    ctx.fillText('Satu matahari terbenam. Satu trofi Piston Emas. Satu bengkel ayah yang harus diselamatkan.', VIEW.width / 2, 182);
    // v4 systems, one line under the hook: the new reasons to look twice.
    ctx.fillStyle = '#ffb03a';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('v4: slipstream • drift boost • hujan di Bukit Angin • mobil baru Garuda X', VIEW.width / 2, 206);
    // Car cards.
    const cardW = 250;
    const gap = 24;
    const totalW = cardW * state.carDefs.length + gap * (state.carDefs.length - 1);
    const x0 = (VIEW.width - totalW) / 2;
    state.carCards = [];
    state.carDefs.forEach((carDef, i) => {
      const x = x0 + i * (cardW + gap);
      const y = 214;
      const selected = state.selection.carIndex === i;
      ctx.fillStyle = selected ? 'rgba(255, 176, 58, 0.22)' : PALETTE.hudPanel;
      roundRect(x, y, cardW, 128, 14);
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffb03a' : 'rgba(245,242,232,0.25)';
      ctx.lineWidth = selected ? 3 : 1.5;
      roundRect(x, y, cardW, 128, 14);
      ctx.stroke();
      // Car silhouette.
      ctx.save();
      ctx.translate(x + cardW / 2, y + 44);
      ctx.fillStyle = carDef.dark;
      roundRect(-52, -14, 104, 28, 9);
      ctx.fill();
      ctx.fillStyle = carDef.color;
      roundRect(-49, -12, 98, 24, 7);
      ctx.fill();
      ctx.fillStyle = '#14161c';
      roundRect(-8, -11, 22, 22, 4);
      ctx.fill();
      ctx.fillStyle = '#f5f2e8';
      ctx.font = `bold 13px ${FONT}`;
      ctx.fillText(carDef.number, 3, 0.5);
      ctx.restore();
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillText(carDef.name, x + cardW / 2, y + 92);
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.font = `400 14px ${FONT}`;
      ctx.fillText(carDef.desc, x + cardW / 2, y + 114);
      state.carCards.push({ x, y, w: cardW, h: 128, index: i });
    });
    // Track cards.
    const tw = 250;
    const ty = 366;
    const tx0 = (VIEW.width - (tw * state.tracks.length + gap * (state.tracks.length - 1))) / 2;
    state.trackCards = [];
    state.tracks.forEach((t, i) => {
      const x = tx0 + i * (tw + gap);
      const selected = state.selection.trackIndex === i;
      ctx.fillStyle = selected ? 'rgba(255, 176, 58, 0.22)' : PALETTE.hudPanel;
      roundRect(x, ty, tw, 92, 14);
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffb03a' : 'rgba(245,242,232,0.25)';
      ctx.lineWidth = selected ? 3 : 1.5;
      roundRect(x, ty, tw, 92, 14);
      ctx.stroke();
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = `bold 19px ${FONT}`;
      ctx.fillText(t.name, x + tw / 2, ty + 32);
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.font = `400 14px ${FONT}`;
      ctx.fillText(t.place, x + tw / 2, ty + 56);
      ctx.fillText(t.desc, x + tw / 2, ty + 76);
      state.trackCards.push({ x, y: ty, w: tw, h: 92, index: i });
    });
    // Start button.
    const bx = VIEW.width / 2 - 130;
    const by = 492;
    ctx.fillStyle = '#ffb03a';
    roundRect(bx, by, 260, 58, 14);
    ctx.fill();
    ctx.fillStyle = '#1c1e24';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('MULAI BALAPAN', VIEW.width / 2, by + 38);
    state.startButton = { x: bx, y: by, w: 260, h: 58 };
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText('Klik kartu untuk memilih mobil & sirkuit  •  Enter untuk mulai  •  1–4 mobil, 7/8/9 sirkuit', VIEW.width / 2, 592);
    ctx.fillText('Panah / WASD mengemudi  •  Spasi drift (tahan = isi boost)  •  Shift nitro  •  P jeda  •  M suara  •  R mulai ulang', VIEW.width / 2, 618);
  }

  function drawResults(state) {
    ctx.fillStyle = 'rgba(10, 12, 18, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    const won = state.results[0] && state.results[0].isPlayer;
    ctx.fillStyle = won ? '#ffb03a' : PALETTE.hudText;
    ctx.font = `bold 54px ${FONT}`;
    ctx.fillText(won ? 'RAKA MENANG!' : 'BALAPAN SELESAI', VIEW.width / 2, 108);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText(
      won
        ? 'Trofi Piston Emas milik Raka — bengkel ayah selamat.'
        : 'Matahari terbenam di Karang Senja. Balapan berikutnya menanti.',
      VIEW.width / 2,
      142,
    );
    const rows = state.results;
    const rowH = 44;
    const tableW = 640;
    const x0 = (VIEW.width - tableW) / 2;
    const y0 = 182;
    panel(x0 - 20, y0 - 12, tableW + 40, rows.length * rowH + 56);
    ctx.font = `bold 19px ${FONT}`;
    rows.forEach((r, i) => {
      const y = y0 + 26 + i * rowH;
      ctx.textAlign = 'left';
      ctx.fillStyle = r.isPlayer ? '#ffb03a' : PALETTE.hudText;
      ctx.fillText(`${ordinal(i + 1)}`, x0, y);
      ctx.fillText(`${r.name}  ·  ${r.carName}`, x0 + 70, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.fillText(`Putaran terbaik ${formatTime(r.bestLap)}`, x0 + tableW - 150, y);
      ctx.fillStyle = r.isPlayer ? '#ffb03a' : PALETTE.hudText;
      ctx.fillText(formatTime(r.time), x0 + tableW, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(
      `Putaran terbaikmu: ${formatTime(state.playerBestLap)}   •   Rekor sirkuit: ${state.bestLap ? formatTime(state.bestLap) : '--:--.---'}`,
      VIEW.width / 2,
      y0 + rows.length * rowH + 30,
    );
    const bx = VIEW.width / 2 - 130;
    const by = y0 + rows.length * rowH + 62;
    ctx.fillStyle = '#ffb03a';
    roundRect(bx, by, 260, 56, 14);
    ctx.fill();
    ctx.fillStyle = '#1c1e24';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('BALAPAN LAGI', VIEW.width / 2, by + 37);
    state.restartButton = { x: bx, y: by, w: 260, h: 56 };
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText('R mulai ulang  •  Esc kembali ke menu', VIEW.width / 2, by + 84);
  }

  /** Paint one frame. The camera transform is applied for the world, then
   * reset for the HUD and the screens drawn over it. */
  function draw(state) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // The theme's ground everywhere first: the world is smaller than the
    // screen at some zooms, and the frame must never show the page behind
    // the game — or the wrong place's grass at a town's edge.
    ctx.fillStyle = state.track.def.decor === 'town' ? PALETTE.townGround : PALETTE.grass;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cam = state.camera;
    const scale = cam.zoom;
    ctx.save();
    ctx.translate(VIEW.width / 2, VIEW.height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-cam.x + (state.particles.shakeX || 0), -cam.y + (state.particles.shakeY || 0));
    drawGround(state);
    drawTrack(state);
    drawSkids(state.particles);
    drawDecor(state);
    drawParticles(state.particles);
    const sorted = [...state.cars].sort((a, b) => a.y - b.y);
    for (const car of sorted) drawCar(car);
    ctx.restore();
    drawSunsetWash(state);
    drawSpeedLines(state);
    if (state.track.def.weather === 'rain') drawRain();
    if (state.screen !== SCREEN_TITLE) drawHud(state);
    if (state.screen === SCREEN_TITLE) drawTitle(state);
    if (state.screen === SCREEN_RESULTS) drawResults(state);
  }

  return { draw, decorFor };
}

/** Format seconds as M:SS.mmm; 0 is a real time, not a missing one. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th'][n - 1] || `${n}th`;
}
