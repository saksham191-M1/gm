import {
  type DioramaTheme,
  type ItemTemplate,
  type RippleSkin,
  mulberry32,
} from './themes';

let hathiImage: HTMLImageElement | null = null;
if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
  hathiImage = new Image();
  hathiImage.src = '/dr-hathi.jpg';
}

export type GameMode = 'zen' | 'orders';

export interface BoardItem {
  uid: number;
  template: ItemTemplate;
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  rotation: number;
  wobble: number;
  collecting: boolean;
  bounceCooldown: number;
}

export interface OrderTarget {
  templateId: string;
  label: string;
  color: string;
  needed: number;
  collected: number;
}

export interface RingEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color: string;
}

export interface RippleState {
  x: number;
  y: number;
  tx: number;
  ty: number;
  radius: number;
  targetRadius: number;
  tier: 1 | 2 | 3;
  xp: number;
  xpToNext: number;
  magnetUntil: number;
  levelPulse: number;
  mouthOpen: number;
  chewTimer: number;
}

export interface GameState {
  width: number;
  height: number;
  mode: GameMode;
  ripple: RippleState;
  items: BoardItem[];
  orders: OrderTarget[];
  rings: RingEffect[];
  particles: Particle[];
  collectedCount: number;
  totalCollectible: number;
  completed: boolean;
  isDaily: boolean;
}

export interface StepCallbacks {
  onCollect: (template: ItemTemplate) => void;
  onBounce: () => void;
  onLevelUp: (newTier: 1 | 2 | 3) => void;
  onComplete: () => void;
}

const TIER_RADII: Record<1 | 2 | 3, number> = {
  1: 32,
  2: 50,
  3: 72,
};

export function canCollectBySize(itemRadius: number, rippleRadius: number): boolean {
  return itemRadius <= rippleRadius * 0.85;
}

export function createBoard(
  theme: DioramaTheme,
  mode: GameMode,
  width: number,
  height: number,
  options?: { seed?: number; isDaily?: boolean }
): GameState {
  const rng = mulberry32(options?.seed ?? Date.now());
  const cx = width / 2;
  const cy = height / 2;
  const pad = 54;

  const tier1 = theme.items.filter((i) => i.tier === 1);
  const tier2 = theme.items.filter((i) => i.tier === 2);
  const tier3 = theme.items.filter((i) => i.tier === 3);

  const spawnList: ItemTemplate[] = [];
  for (let i = 0; i < 18; i++) spawnList.push(tier1[i % tier1.length]);
  for (let i = 0; i < 10; i++) spawnList.push(tier2[i % tier2.length]);
  for (let i = 0; i < 6; i++) spawnList.push(tier3[i % tier3.length]);

  const items: BoardItem[] = [];
  let uid = 1;

  for (const template of spawnList) {
    let x = cx;
    let y = cy;
    for (let attempt = 0; attempt < 30; attempt++) {
      x = pad + rng() * Math.max(40, width - pad * 2);
      y = pad + 40 + rng() * Math.max(40, height - pad * 2 - 40);
      const distCenter = Math.hypot(x - cx, y - cy);
      if (distCenter < 80) continue;
      const overlaps = items.some(
        (other) => Math.hypot(other.x - x, other.y - y) < other.template.radius + template.radius + 10
      );
      if (!overlaps) break;
    }

    items.push({
      uid: uid++,
      template,
      x,
      y,
      vx: 0,
      vy: 0,
      scale: 1,
      rotation: rng() * Math.PI * 2,
      wobble: 0,
      collecting: false,
      bounceCooldown: 0,
    });
  }

  const orders: OrderTarget[] = [];
  if (mode === 'orders') {
    const pick1 = tier1[Math.floor(rng() * tier1.length)];
    const pick2 = tier2[Math.floor(rng() * tier2.length)];
    const pick3 = tier3[Math.floor(rng() * tier3.length)];

    orders.push(
      {
        templateId: pick1.id,
        label: pick1.label,
        color: pick1.color,
        needed: Math.min(6, items.filter((i) => i.template.id === pick1.id).length),
        collected: 0,
      },
      {
        templateId: pick2.id,
        label: pick2.label,
        color: pick2.color,
        needed: Math.min(4, items.filter((i) => i.template.id === pick2.id).length),
        collected: 0,
      },
      {
        templateId: pick3.id,
        label: pick3.label,
        color: pick3.color,
        needed: Math.min(2, items.filter((i) => i.template.id === pick3.id).length),
        collected: 0,
      }
    );
  }

  const totalCollectible =
    mode === 'zen'
      ? items.length
      : orders.reduce((acc, o) => acc + o.needed, 0);

  return {
    width,
    height,
    mode,
    ripple: {
      x: cx,
      y: cy,
      tx: cx,
      ty: cy,
      radius: TIER_RADII[1],
      targetRadius: TIER_RADII[1],
      tier: 1,
      xp: 0,
      xpToNext: 8,
      magnetUntil: 0,
      levelPulse: 0,
      mouthOpen: 0,
      chewTimer: 0,
    },
    items,
    orders,
    rings: [],
    particles: [],
    collectedCount: 0,
    totalCollectible,
    completed: false,
    isDaily: Boolean(options?.isDaily),
  };
}

export function boostRippleSize(state: GameState, onLevelUp?: (tier: 1 | 2 | 3) => void): void {
  const { ripple } = state;
  if (ripple.tier < 3) {
    ripple.tier = (ripple.tier + 1) as 1 | 2 | 3;
    ripple.targetRadius = TIER_RADII[ripple.tier];
    ripple.xp = 0;
    ripple.xpToNext = ripple.tier === 2 ? 10 : 999;
    ripple.levelPulse = 1;
    onLevelUp?.(ripple.tier);
  } else {
    ripple.targetRadius = Math.min(76, ripple.targetRadius + 8);
    ripple.levelPulse = 1;
  }
}

export function activateMagnet(state: GameState, durationMs = 15000): void {
  state.ripple.magnetUntil = performance.now() + durationMs;
}

function isOrderTargetNeeded(state: GameState, templateId: string): boolean {
  return state.orders.some((o) => o.templateId === templateId && o.collected < o.needed);
}

export function stepGame(state: GameState, dt: number, now: number, cb: StepCallbacks): void {
  if (state.completed) return;

  const { ripple } = state;
  const clampedDt = Math.min(0.05, dt);

  // Silky-smooth, responsive cursor tracking (feels like a native cursor with gentle polish)
  const followFactor = 1 - Math.exp(-28 * clampedDt);
  ripple.x += (ripple.tx - ripple.x) * followFactor;
  ripple.y += (ripple.ty - ripple.y) * followFactor;
  ripple.x = Math.max(ripple.radius, Math.min(state.width - ripple.radius, ripple.x));
  ripple.y = Math.max(ripple.radius + 32, Math.min(state.height - ripple.radius, ripple.y));

  ripple.radius += (ripple.targetRadius - ripple.radius) * Math.min(1, clampedDt * 10);
  if (ripple.levelPulse > 0) ripple.levelPulse = Math.max(0, ripple.levelPulse - clampedDt * 1.8);
  if (ripple.chewTimer > 0) ripple.chewTimer = Math.max(0, ripple.chewTimer - clampedDt);

  const magnetActive = ripple.magnetUntil > now;
  let anyCollecting = false;

  // Update items
  for (let i = state.items.length - 1; i >= 0; i--) {
    const item = state.items[i];
    if (item.bounceCooldown > 0) item.bounceCooldown = Math.max(0, item.bounceCooldown - clampedDt);
    if (item.wobble > 0) item.wobble = Math.max(0, item.wobble - clampedDt * 3);

    const dx = ripple.x - item.x;
    const dy = ripple.y - item.y;
    const dist = Math.hypot(dx, dy) || 0.001;

    if (item.collecting) {
      anyCollecting = true;
      const pull = 340 * clampedDt;
      const angle = Math.atan2(dy, dx) + 0.35;
      item.x += Math.cos(angle) * pull;
      item.y += Math.sin(angle) * pull;
      item.scale = Math.max(0, item.scale - clampedDt * 4.8);
      item.rotation += clampedDt * 6;

      if (dist < ripple.radius * 0.32 || item.scale <= 0.12) {
        state.items.splice(i, 1);
        finalizeCollect(state, item, cb);
      }
      continue;
    }

    item.x += item.vx * clampedDt;
    item.y += item.vy * clampedDt;
    item.vx *= 0.88;
    item.vy *= 0.88;
    item.x = Math.max(24, Math.min(state.width - 24, item.x));
    item.y = Math.max(54, Math.min(state.height - 24, item.y));

    if (magnetActive && canCollectBySize(item.template.radius, ripple.radius)) {
      const eligible = state.mode === 'zen' || isOrderTargetNeeded(state, item.template.id);
      if (eligible && dist < 240) {
        item.x += (dx / dist) * 165 * clampedDt;
        item.y += (dy / dist) * 165 * clampedDt;
      }
    }

    const pullZone = ripple.radius * 1.08;
    if (dist < pullZone) {
      if (!canCollectBySize(item.template.radius, ripple.radius)) {
        const push = (pullZone - dist) * 3.5;
        item.vx -= (dx / dist) * push;
        item.vy -= (dy / dist) * push;
        item.wobble = 1;
      } else if (state.mode === 'orders' && !isOrderTargetNeeded(state, item.template.id)) {
        if (item.bounceCooldown <= 0) {
          item.vx -= (dx / dist) * 260;
          item.vy -= (dy / dist) * 260;
          item.wobble = 1;
          item.bounceCooldown = 0.45;
          state.rings.push({
            x: item.x,
            y: item.y,
            radius: item.template.radius,
            maxRadius: item.template.radius + 26,
            alpha: 0.5,
            color: 'rgba(255, 255, 255, 0.7)',
          });
          cb.onBounce();
        }
      } else {
        item.collecting = true;
        anyCollecting = true;
      }
    }
  }

  // Smooth mouth animation
  const targetMouth = anyCollecting ? 1 : 0;
  ripple.mouthOpen += (targetMouth - ripple.mouthOpen) * Math.min(1, clampedDt * 16);

  // Update rings
  for (let i = state.rings.length - 1; i >= 0; i--) {
    const r = state.rings[i];
    r.radius += (r.maxRadius - r.radius) * 0.14;
    r.alpha -= clampedDt * 1.6;
    if (r.alpha <= 0.02) state.rings.splice(i, 1);
  }

  // Update particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * clampedDt;
    p.y += p.vy * clampedDt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.alpha -= clampedDt * 1.5;
    if (p.alpha <= 0.02) state.particles.splice(i, 1);
  }
}

function finalizeCollect(state: GameState, item: BoardItem, cb: StepCallbacks): void {
  const { ripple } = state;
  ripple.chewTimer = 0.45;

  state.rings.push({
    x: ripple.x,
    y: ripple.y,
    radius: ripple.radius * 0.75,
    maxRadius: ripple.radius + 42,
    alpha: 0.75,
    color: item.template.color,
  });

  for (let k = 0; k < 7; k++) {
    const a = (Math.PI * 2 * k) / 7 + Math.random() * 0.4;
    const speed = 45 + Math.random() * 75;
    state.particles.push({
      x: ripple.x,
      y: ripple.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      radius: 2.5 + Math.random() * 2.5,
      alpha: 0.9,
      color: k % 2 === 0 ? item.template.color : item.template.accent,
    });
  }

  state.collectedCount += 1;
  cb.onCollect(item.template);

  if (state.mode === 'orders') {
    const order = state.orders.find((o) => o.templateId === item.template.id && o.collected < o.needed);
    if (order) order.collected += 1;
  }

  ripple.xp += 1;
  // Grow smoothly on every single bite so the cursor visibly enlarges & reveals more of Dr. Hathi
  ripple.targetRadius = Math.min(86, ripple.targetRadius + 1.8);
  if (ripple.tier < 3 && ripple.xp >= ripple.xpToNext) {
    boostRippleSize(state, cb.onLevelUp);
  }

  const isDone =
    state.mode === 'zen'
      ? state.items.length === 0
      : state.orders.every((o) => o.collected >= o.needed);

  if (isDone && !state.completed) {
    state.completed = true;
    cb.onComplete();
  }
}

export function renderGameScene(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  theme: DioramaTheme,
  skin: RippleSkin,
  time: number
): void {
  const { width, height } = state;

  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    30,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.75
  );
  bg.addColorStop(0, theme.bgInner);
  bg.addColorStop(1, theme.bgOuter);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  drawSurfacePattern(ctx, width, height, theme);

  // Ripple rings behind cursor
  for (const r of state.rings) {
    ctx.save();
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = Math.max(0, r.alpha);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Draw food items sorted by Y for 2.5D depth
  const sorted = [...state.items].sort((a, b) => a.y - b.y);
  for (const item of sorted) {
    const isLockedBySize = !canCollectBySize(item.template.radius, state.ripple.radius);
    drawFoodItem(ctx, item, isLockedBySize, time);
  }

  // Draw Dr. Hathi or Ripple cursor on top so face is always crisp and expressive
  if (skin.isHathi) {
    drawHathiCursor(ctx, state.ripple, skin, time);
  } else {
    drawClassicRipple(ctx, state.ripple, skin, time);
  }

  // Draw particles
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSurfacePattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: DioramaTheme
): void {
  ctx.save();
  ctx.strokeStyle = theme.patternColor;
  ctx.fillStyle = theme.patternColor;
  ctx.lineWidth = 1.6;

  if (theme.patternType === 'linen' || theme.patternType === 'tatami') {
    for (let x = 32; x < w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 32; y < h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (theme.patternType === 'wood') {
    for (let y = 26; y < h; y += 34) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 28) {
        const wave = Math.sin(x * 0.012 + y * 0.03) * 3;
        if (x === 0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
  } else {
    for (let y = 40; y < h; y += 54) {
      for (let x = 40; x < w; x += 54) {
        ctx.beginPath();
        ctx.arc(x + ((y * 7) % 19), y + ((x * 3) % 15), 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawHathiCursor(
  ctx: CanvasRenderingContext2D,
  ripple: RippleState,
  skin: RippleSkin,
  time: number
): void {
  const { x, y, radius, mouthOpen, chewTimer, levelPulse } = ripple;
  const magnetOn = ripple.magnetUntil > performance.now();

  ctx.save();

  // Outer concentric collector rings
  for (let i = 0; i < 2; i++) {
    const phase = (time * 0.55 + i * 0.5) % 1;
    const rr = radius + phase * (magnetOn ? 42 : 24);
    ctx.strokeStyle = skin.ringColor;
    ctx.globalAlpha = (1 - phase) * (magnetOn ? 0.8 : 0.45);
    ctx.lineWidth = magnetOn ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;

  // Soft drop shadow under face
  ctx.fillStyle = 'rgba(60, 42, 28, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 7, radius * 0.96, radius * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle chew / bite bounce
  const chewScale =
    (chewTimer > 0 ? 1 + Math.sin(chewTimer * 28) * 0.06 : 1) *
    (1 + mouthOpen * 0.07);
  ctx.translate(x, y);
  ctx.scale(chewScale, chewScale);

  const r = radius * 0.94;

  if (hathiImage && hathiImage.complete && hathiImage.naturalWidth > 0) {
    // Draw tightly cropped Dr. Hathi face with soft feathered edge for a clean merge
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    const iw = hathiImage.naturalWidth;
    const ih = hathiImage.naturalHeight;
    // Keep ONLY Dr. Hathi's face portrait at all sizes while enlarging & revealing full face/smile
    const growthT = Math.max(0, Math.min(1, (radius - TIER_RADII[1]) / (84 - TIER_RADII[1])));
    const cropFraction = 0.22 + growthT * 0.10; // 0.22 (tight smile/eyes) -> 0.32 (full face portrait only)
    const cropSize = iw * cropFraction;
    const sx = iw * (0.31 - growthT * 0.05);
    const sy = ih * (0.08 - growthT * 0.035);
    ctx.drawImage(hathiImage, sx, sy, cropSize, cropSize, -r, -r, r * 2, r * 2);

    // Feathered warm vignette so studio background blends cleanly into the rim
    const feather = ctx.createRadialGradient(0, 0, r * 0.62, 0, 0, r);
    feather.addColorStop(0, 'rgba(253, 224, 198, 0)');
    feather.addColorStop(0.75, 'rgba(244, 199, 161, 0.28)');
    feather.addColorStop(1, skin.glowColor);
    ctx.fillStyle = feather;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();

    // Outer glowing rim
    ctx.strokeStyle = skin.glowColor;
    ctx.lineWidth = 3.5 + levelPulse * 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Optional Chef or Royal Hat
    if (skin.hatColor) {
      ctx.fillStyle = skin.hatColor;
      ctx.beginPath();
      ctx.roundRect(-r * 0.55, -r * 1.12, r * 1.1, r * 0.36, 6);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 1.15, r * 0.26, 0, Math.PI * 2);
      ctx.arc(0, -r * 1.24, r * 0.3, 0, Math.PI * 2);
      ctx.arc(r * 0.25, -r * 1.15, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return;
  }

  // Warm face gradient
  const faceGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
  faceGrad.addColorStop(0, '#fde0c6');
  faceGrad.addColorStop(0.7, skin.coreColor);
  faceGrad.addColorStop(1, skin.midColor);
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Outer glowing rim
  ctx.strokeStyle = skin.glowColor;
  ctx.lineWidth = 2.5 + levelPulse * 3;
  ctx.stroke();

  // Hair / sideburns (friendly uncle hairline)
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.arc(0, -r * 0.12, r * 0.96, Math.PI * 1.15, Math.PI * 1.85);
  ctx.fill();

  // Optional Chef or Royal Hat
  if (skin.hatColor) {
    ctx.fillStyle = skin.hatColor;
    ctx.beginPath();
    ctx.roundRect(-r * 0.55, -r * 1.12, r * 1.1, r * 0.36, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-r * 0.25, -r * 1.15, r * 0.26, 0, Math.PI * 2);
    ctx.arc(0, -r * 1.24, r * 0.3, 0, Math.PI * 2);
    ctx.arc(r * 0.25, -r * 1.15, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rosy jolly cheeks
  ctx.fillStyle = 'rgba(244, 114, 134, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.52, r * 0.12, r * 0.18, r * 0.12, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.52, r * 0.12, r * 0.18, r * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Round glasses & happy eyes
  const eyeY = -r * 0.14;
  const eyeX = r * 0.32;
  const lensR = r * 0.22;

  ctx.strokeStyle = skin.glassesColor ?? '#1e293b';
  ctx.lineWidth = Math.max(1.8, r * 0.06);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';

  // Left & Right lens
  ctx.beginPath();
  ctx.arc(-eyeX, eyeY, lensR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(eyeX, eyeY, lensR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glasses bridge
  ctx.beginPath();
  ctx.moveTo(-eyeX + lensR, eyeY);
  ctx.lineTo(eyeX - lensR, eyeY);
  ctx.stroke();

  // Eyes (happy curved arcs when chewing, bright pupils otherwise)
  ctx.fillStyle = '#1e293b';
  if (chewTimer > 0.1) {
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY + 2, lensR * 0.45, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(eyeX, eyeY + 2, lensR * 0.45, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, lensR * 0.32, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, lensR * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-eyeX - 1.5, eyeY - 1.5, lensR * 0.12, 0, Math.PI * 2);
    ctx.arc(eyeX - 1.5, eyeY - 1.5, lensR * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Friendly round nose
  ctx.fillStyle = '#e0966c';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.06, r * 0.13, r * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Signature jolly mustache
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.ellipse(-r * 0.18, r * 0.22, r * 0.22, r * 0.1, -0.2, 0, Math.PI * 2);
  ctx.ellipse(r * 0.18, r * 0.22, r * 0.22, r * 0.1, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Dynamic mouth: opens wide for food, smiles when chewing!
  const mouthY = r * 0.44;
  if (mouthOpen > 0.15) {
    const openR = r * (0.14 + mouthOpen * 0.18);
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(0, mouthY, openR * 1.05, openR, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(0, mouthY + openR * 0.45, openR * 0.6, openR * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = Math.max(2, r * 0.065);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, mouthY - r * 0.08, r * 0.24, 0.25, Math.PI - 0.25);
    ctx.stroke();
  }

  ctx.restore();
}

function drawClassicRipple(
  ctx: CanvasRenderingContext2D,
  ripple: RippleState,
  skin: RippleSkin,
  time: number
): void {
  const { x, y, radius } = ripple;
  const magnetOn = ripple.magnetUntil > performance.now();

  ctx.save();
  for (let i = 0; i < 3; i++) {
    const phase = (time * 0.55 + i * 0.33) % 1;
    const rr = radius + phase * (magnetOn ? 46 : 32);
    ctx.strokeStyle = skin.ringColor;
    ctx.globalAlpha = (1 - phase) * (magnetOn ? 0.8 : 0.55);
    ctx.lineWidth = magnetOn ? 2.8 : 2;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  const grad = ctx.createRadialGradient(x, y, 4, x, y, radius + 6);
  grad.addColorStop(0, skin.coreColor);
  grad.addColorStop(0.58, skin.midColor);
  grad.addColorStop(0.88, skin.glowColor);
  grad.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius + 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 2 + ripple.levelPulse * 3;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawFoodItem(
  ctx: CanvasRenderingContext2D,
  item: BoardItem,
  lockedBySize: boolean,
  time: number
): void {
  const { template, x, y, scale, rotation, wobble } = item;
  const r = template.radius * scale;
  if (r <= 1) return;

  ctx.save();
  const wobbleOffset = wobble > 0 ? Math.sin(time * 36) * wobble * 3 : 0;
  ctx.translate(x + wobbleOffset, y);
  ctx.rotate(rotation);

  // 2.5D shadow
  ctx.fillStyle = 'rgba(42, 34, 28, 0.17)';
  ctx.beginPath();
  ctx.ellipse(3, 6, r * 0.95, r * 0.74, 0, 0, Math.PI * 2);
  ctx.fill();

  if (lockedBySize) {
    ctx.globalAlpha = 0.88;
  }

  switch (template.shape) {
    case 'gulab': {
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
      g.addColorStop(0, template.accent);
      g.addColorStop(1, template.color);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.3, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ladoo': {
      ctx.fillStyle = template.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = template.accent;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'samosa': {
      ctx.fillStyle = template.color;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.lineTo(r * 0.92, r * 0.72);
      ctx.lineTo(-r * 0.92, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = template.accent;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(r * 0.5, r * 0.45);
      ctx.lineTo(-r * 0.5, r * 0.45);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'jalebi': {
      ctx.strokeStyle = template.color;
      ctx.lineWidth = Math.max(3, r * 0.24);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4.5; a += 0.3) {
        const sr = (a / (Math.PI * 4.5)) * r * 0.85;
        const px = Math.cos(a) * sr;
        const py = Math.sin(a) * sr;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      break;
    }
    case 'momo': {
      ctx.fillStyle = template.color;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.1, r * 0.95, r * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = template.accent;
      ctx.lineWidth = 2;
      for (let p = -2; p <= 2; p++) {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.45);
        ctx.lineTo(p * r * 0.25, r * 0.15);
        ctx.stroke();
      }
      break;
    }
    case 'dosa': {
      ctx.fillStyle = template.color;
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.38);
      ctx.lineTo(r, 0);
      ctx.lineTo(-r, r * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = template.accent;
      ctx.beginPath();
      ctx.ellipse(-r * 0.6, 0, r * 0.22, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'biryani': {
      // Copper pot + saffron rice top
      ctx.fillStyle = template.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = template.accent;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(-r * 0.2, -r * 0.15, r * 0.15, 0, Math.PI * 2);
      ctx.arc(r * 0.25, r * 0.1, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lassi': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = template.color;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = template.accent;
      ctx.beginPath();
      ctx.arc(-r * 0.2, -r * 0.2, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'thali': {
      ctx.fillStyle = template.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      const bowls = [
        [-r * 0.38, -r * 0.25, '#f59e0b'],
        [r * 0.38, -r * 0.25, '#ef4444'],
        [0, r * 0.35, '#fef3c7'],
      ] as const;
      for (const [bx, by, bc] of bowls) {
        ctx.fillStyle = bc;
        ctx.beginPath();
        ctx.arc(bx, by, r * 0.26, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'teacup': {
      ctx.fillStyle = template.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = template.accent;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'macaron':
    case 'mochi': {
      ctx.fillStyle = template.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = template.accent;
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.3, r * 0.42, r * 0.22, -0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'croissant': {
      ctx.fillStyle = template.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = template.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.5, 0.2, Math.PI - 0.2);
      ctx.stroke();
      break;
    }
    case 'petal':
    case 'pebble': {
      ctx.fillStyle = template.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}
