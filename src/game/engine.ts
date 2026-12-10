import {
  NEGATIVE_DROP_ITEMS,
  type DioramaTheme,
  type ItemTemplate,
  type RippleSkin,
  mulberry32,
} from './themes';

export type GameMode = 'arcade' | 'zen' | 'orders';

export const AVOID_HAZARD_TEMPLATE: ItemTemplate = {
  id: 'bitter-karela',
  label: 'Bitter Karela',
  tier: 1,
  radius: 17,
  color: '#15803d',
  accent: '#ef4444',
  material: 'wood',
  shape: 'petal',
};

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
  isHazard?: boolean;
  penalty?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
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

export interface ArcadeGoal {
  kind: 'score' | 'collect_item' | 'reach_tier';
  targetItemId?: string;
  targetItemLabel?: string;
  targetCount?: number;
  collectedCount?: number;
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
  floatingTexts: FloatingText[];
  collectedCount: number;
  totalCollectible: number;
  completed: boolean;
  isDaily: boolean;
  score: number;
  level: number;
  levelTargetScore: number;
  levelGoal: ArcadeGoal;
  timeLeft: number;
  timeUp: boolean;
  doubleRateUntil: number;
  hearts: number;
  maxHearts: number;
  outOfChances: boolean;
  avoidLabel: string;
  spawnTimer: number;
  nextUid: number;
  hurtTimer: number;
  memeBubbleTimer: number;
  themeItems: ItemTemplate[];
}

export function getLevelGoal(level: number): number {
  return 170 + (level - 1) * 60;
}

export interface StepCallbacks {
  onCollect: (template: ItemTemplate) => void;
  onBounce: () => void;
  onLevelUp: (newTier: 1 | 2 | 3) => void;
  onComplete: () => void;
  onHitHazard?: () => void;
  onOutOfChances?: () => void;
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
  options?: { seed?: number; isDaily?: boolean; level?: number; carryScore?: number; mercyEase?: boolean }
): GameState {
  const rng = mulberry32(options?.seed ?? Date.now());
  const cx = width / 2;
  const cy = height / 2;
  const pad = 54;

  const tier1 = theme.items.filter((i) => i.tier === 1);
  const tier2 = theme.items.filter((i) => i.tier === 2);
  const tier3 = theme.items.filter((i) => i.tier === 3);

  const spawnList: ItemTemplate[] = [];
  if (mode !== 'arcade') {
    for (let i = 0; i < 18; i++) spawnList.push(tier1[i % tier1.length]);
    for (let i = 0; i < 10; i++) spawnList.push(tier2[i % tier2.length]);
    for (let i = 0; i < 6; i++) spawnList.push(tier3[i % tier3.length]);
  }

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

  const level = options?.level ?? 1;
  const carryScore = options?.carryScore ?? 0;
  const mercy = Boolean(options?.mercyEase);

  let levelGoal: ArcadeGoal = { kind: 'score' };
  const cycle = (level - 1) % 3;
  if (cycle === 1 && theme.items.length > 0) {
    const target = theme.items[level % theme.items.length];
    const baseCount = 8 + Math.min(4, Math.floor(level / 2));
    levelGoal = {
      kind: 'collect_item',
      targetItemId: target.id,
      targetItemLabel: target.label,
      targetCount: mercy ? Math.max(4, Math.floor(baseCount * 0.85)) : baseCount,
      collectedCount: 0,
    };
  } else if (cycle === 2) {
    levelGoal = { kind: 'reach_tier' };
  }

  const rawGoal = getLevelGoal(level);
  const adjustedGoal = mercy ? Math.round(rawGoal * 0.85) : rawGoal;

  return {
    width,
    height,
    mode,
    ripple: {
      x: cx,
      y: mode === 'arcade' ? Math.max(120, height - 110) : cy,
      tx: cx,
      ty: mode === 'arcade' ? Math.max(120, height - 110) : cy,
      radius: TIER_RADII[1],
      targetRadius: TIER_RADII[1],
      tier: 1,
      xp: 0,
      xpToNext: 12,
      magnetUntil: 0,
      levelPulse: 0,
      mouthOpen: 0,
      chewTimer: 0,
    },
    items,
    orders,
    rings: [],
    particles: [],
    floatingTexts: [],
    collectedCount: 0,
    totalCollectible,
    completed: false,
    isDaily: Boolean(options?.isDaily),
    score: carryScore,
    level,
    levelTargetScore: carryScore + adjustedGoal,
    levelGoal,
    timeLeft: 24 + Math.min(10, (level - 1) * 2) + (mercy ? 5 : 0),
    timeUp: false,
    doubleRateUntil: 0,
    hearts: 3,
    maxHearts: 3,
    outOfChances: false,
    avoidLabel: AVOID_HAZARD_TEMPLATE.label,
    spawnTimer: 0.45,
    nextUid: uid,
    hurtTimer: 0,
    memeBubbleTimer: 0,
    themeItems: theme.items,
  };
}

export function isNearGoal(state: GameState, levelStartScore = 0): boolean {
  if (state.levelGoal.kind === 'collect_item') {
    const target = state.levelGoal.targetCount ?? 1;
    const got = state.levelGoal.collectedCount ?? 0;
    return got / target >= 0.75;
  }
  if (state.levelGoal.kind === 'reach_tier') {
    return state.ripple.tier >= 2 && state.ripple.xp >= 6;
  }
  const goalSpan = Math.max(1, state.levelTargetScore - levelStartScore);
  const earned = Math.max(0, state.score - levelStartScore);
  return earned / goalSpan >= 0.75;
}

export function isArcadeGoalComplete(state: GameState): boolean {
  if (state.levelGoal.kind === 'collect_item') {
    return (state.levelGoal.collectedCount ?? 0) >= (state.levelGoal.targetCount ?? 1);
  }
  if (state.levelGoal.kind === 'reach_tier') {
    return state.ripple.tier >= 3;
  }
  return state.score >= state.levelTargetScore;
}
export function activateDoubleRate(state: GameState, durationMs = 15000): void {
  state.doubleRateUntil = performance.now() + durationMs;
}

export function addExtraTime(state: GameState, seconds = 15): void {
  state.timeLeft += seconds;
  state.timeUp = false;
  state.outOfChances = false;
}

export function resumeArcadeAfterAd(state: GameState): void {
  state.hearts = 2;
  state.outOfChances = false;
  state.hurtTimer = 0;
  // Clear hazards near Dr. Hathi so resuming is always fair
  state.items = state.items.filter(
    (it) => !it.isHazard || Math.hypot(it.x - state.ripple.x, it.y - state.ripple.y) > 160
  );
}

export function boostRippleSize(state: GameState, onLevelUp?: (tier: 1 | 2 | 3) => void): void {
  const { ripple } = state;
  if (ripple.tier < 3) {
    ripple.tier = (ripple.tier + 1) as 1 | 2 | 3;
    ripple.targetRadius = Math.max(ripple.targetRadius, TIER_RADII[ripple.tier]);
    ripple.xp = 0;
    ripple.xpToNext = ripple.tier === 2 ? 18 : 999;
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
  if (state.completed || state.outOfChances) return;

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
  if (state.hurtTimer > 0) state.hurtTimer = Math.max(0, state.hurtTimer - clampedDt);
  if (state.memeBubbleTimer > 0) state.memeBubbleTimer = Math.max(0, state.memeBubbleTimer - clampedDt);

  // Arcade mode: countdown pressure + fast falling food (no prohibited hazards)
  if (state.mode === 'arcade') {
    state.timeLeft = Math.max(0, state.timeLeft - clampedDt);
    if (state.timeLeft <= 0 && !isArcadeGoalComplete(state)) {
      state.timeUp = true;
      state.outOfChances = true;
      cb.onOutOfChances?.();
      return;
    }

    const doubleActive = state.doubleRateUntil > now;
    const isRush = state.timeLeft <= 10;
    state.spawnTimer -= clampedDt;
    if (state.spawnTimer <= 0) {
      const fallSpeed =
        (95 + Math.min(180, state.level * 22 + state.score * 0.14)) *
        (isRush ? 1.25 : 1) *
        (doubleActive ? 1.5 : 1);
      const baseInterval = Math.max(0.28, 0.85 - state.level * 0.05) * (isRush ? 0.72 : 1);
      const spawnInterval = doubleActive ? baseInterval / 1.5 : baseInterval;
      state.spawnTimer = spawnInterval * (0.8 + Math.random() * 0.4);

      const eligibleFoods = state.themeItems.filter(
        (t) => t.tier <= ripple.tier || canCollectBySize(t.radius, ripple.radius)
      );
      const pool = eligibleFoods.length > 0 ? eligibleFoods : state.themeItems;

      // Slower/calmer early drops, ramping up clusters & negative deductors during Rush Time
      const isCluster = Math.random() < (isRush ? 0.34 : 0.12);
      const count = isCluster ? (Math.random() < 0.6 ? 2 : 3) : 1;
      const baseX = 56 + Math.random() * Math.max(40, state.width - 112);

      for (let c = 0; c < count; c++) {
        const isNegative = isCluster
          ? c === count - 1 && Math.random() < 0.25
          : Math.random() < (isRush ? 0.32 : 0.16);
        const negPick = NEGATIVE_DROP_ITEMS[Math.floor(Math.random() * NEGATIVE_DROP_ITEMS.length)];
        const targetMatch =
          state.levelGoal.kind === 'collect_item' && Math.random() < 0.32
            ? state.themeItems.find((t) => t.id === state.levelGoal.targetItemId)
            : undefined;
        const tpl = isNegative
          ? negPick.template
          : targetMatch ?? pool[Math.floor(Math.random() * pool.length)];

        state.items.push({
          uid: state.nextUid++,
          template: tpl,
          x: Math.max(30, Math.min(state.width - 30, baseX + (c - (count - 1) / 2) * 52)),
          y: -28 - c * 26,
          vx: isCluster ? (c - 1) * 28 : (Math.random() - 0.5) * 38,
          vy: fallSpeed * (0.9 + Math.random() * 0.25),
          scale: 1,
          rotation: Math.random() * Math.PI * 2,
          wobble: 0,
          collecting: false,
          bounceCooldown: 0,
          penalty: isNegative ? negPick.penalty : undefined,
        });
      }
    }
  }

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
      const pull = 360 * clampedDt;
      const angle = Math.atan2(dy, dx) + 0.35;
      item.x += Math.cos(angle) * pull;
      item.y += Math.sin(angle) * pull;
      item.scale = Math.max(0, item.scale - clampedDt * 5.2);
      item.rotation += clampedDt * 6;

      if (dist < ripple.radius * 0.34 || item.scale <= 0.12) {
        state.items.splice(i, 1);
        finalizeCollect(state, item, cb);
      }
      continue;
    }

    if (state.mode === 'arcade') {
      item.vy += 40 * clampedDt; // Realistic gravity acceleration
      item.x += (item.vx + Math.sin(now * 0.003 + item.uid) * 14) * clampedDt;
      item.y += item.vy * clampedDt;
      item.rotation += clampedDt * 1.4;
      if (item.x < 24 || item.x > state.width - 24) item.vx *= -1;
      if (item.y > state.height + 40) {
        // Rush-time miss penalty only on later levels (Level 5+) so early levels stay fair
        if (state.level >= 5 && state.timeLeft <= 10 && !item.penalty && !item.isHazard && state.score > 0) {
          state.score = Math.max(0, state.score - 3);
          state.floatingTexts.push({
            x: item.x,
            y: state.height - 24,
            text: '-3',
            color: '#f97316',
            alpha: 0.9,
          });
        }
        state.items.splice(i, 1);
        continue;
      }

      if (magnetActive && !item.isHazard && !item.penalty && dist < 240) {
        item.x += (dx / dist) * 180 * clampedDt;
      }

      if (item.penalty) {
        if (dist < ripple.radius * 0.9 + item.template.radius * 0.6) {
          state.items.splice(i, 1);
          state.score = Math.max(0, state.score - item.penalty);
          state.hurtTimer = 0.45;
          state.floatingTexts.push({
            x: ripple.x,
            y: ripple.y - ripple.radius,
            text: `-${item.penalty}`,
            color: '#ef4444',
            alpha: 1,
          });
          state.rings.push({
            x: ripple.x,
            y: ripple.y,
            radius: ripple.radius * 0.8,
            maxRadius: ripple.radius + 44,
            alpha: 0.85,
            color: '#ef4444',
          });
          cb.onHitHazard?.();
        }
        continue;
      }

      if (dist < ripple.radius * 1.08) {
        item.collecting = true;
        anyCollecting = true;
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

  // Update floating score/penalty popups
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y -= 42 * clampedDt;
    ft.alpha -= clampedDt * 1.35;
    if (ft.alpha <= 0.02) state.floatingTexts.splice(i, 1);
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
  if (state.mode === 'arcade') {
    const prevBucket = Math.floor(state.score / 100);
    const mult = state.doubleRateUntil > performance.now() ? 1.5 : 1;
    const pts = Math.round(5 * item.template.tier * mult);
    state.score += pts;
    state.floatingTexts.push({
      x: ripple.x + (Math.random() - 0.5) * 20,
      y: ripple.y - ripple.radius,
      text: `+${pts}`,
      color: mult > 1 ? '#d97706' : '#0f766e',
      alpha: 1,
    });
    if (state.levelGoal.kind === 'collect_item' && item.template.id === state.levelGoal.targetItemId) {
      state.levelGoal.collectedCount = (state.levelGoal.collectedCount ?? 0) + 1;
    }
    if (Math.floor(state.score / 100) > prevBucket) {
      state.memeBubbleTimer = 1.6;
    }
  }
  cb.onCollect(item.template);

  if (state.mode === 'orders') {
    const order = state.orders.find((o) => o.templateId === item.template.id && o.collected < o.needed);
    if (order) order.collected += 1;
  }

  ripple.xp += 1;
  // Grow slowly and steadily on each bite
  ripple.targetRadius = Math.min(86, ripple.targetRadius + 0.7);
  if (ripple.tier < 3 && ripple.xp >= ripple.xpToNext) {
    boostRippleSize(state, cb.onLevelUp);
  }

  const isDone =
    state.mode === 'arcade'
      ? isArcadeGoalComplete(state)
      : state.mode === 'zen'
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

  // Draw 3D Feast Hole underneath items so falling food drops INTO the hole
  if (!skin.isCharacter) {
    drawClassicRipple(ctx, state.ripple, skin, time, state.hurtTimer);
  }

  // Draw food items sorted by Y for 2.5D depth
  const sorted = [...state.items].sort((a, b) => a.y - b.y);
  for (const item of sorted) {
    const isLockedBySize = !canCollectBySize(item.template.radius, state.ripple.radius);
    const depthScale =
      state.mode === 'arcade'
        ? 0.86 + Math.min(1, Math.max(0, item.y / Math.max(1, state.height))) * 0.2
        : 1;
    drawFoodItem(ctx, item, isLockedBySize, time, depthScale);
  }

  // Draw character cursor on top if selected
  if (skin.isCharacter) {
    drawCharacterCursor(ctx, state.ripple, skin, time, state.hurtTimer, state.memeBubbleTimer);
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

  // Draw floating +score / -penalty popups
  for (const ft of state.floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.alpha);
    ctx.fillStyle = ft.color;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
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

function drawCharacterCursor(
  ctx: CanvasRenderingContext2D,
  ripple: RippleState,
  skin: RippleSkin,
  time: number,
  hurtTimer = 0,
  memeBubbleTimer = 0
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

  // Render original Mochi Spirit or Chai Uncle characters
  if (skin.characterKind === 'spirit' || skin.characterKind === 'uncle') {
    const isSpirit = skin.characterKind === 'spirit';
    const faceGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
    faceGrad.addColorStop(0, isSpirit ? '#fff1f2' : '#fde0c6');
    faceGrad.addColorStop(0.75, skin.coreColor);
    faceGrad.addColorStop(1, skin.midColor);
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Hair / ears
    ctx.fillStyle = '#1c1917';
    if (isSpirit) {
      // Cute mochi leaf sprout on top
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.ellipse(-r * 0.14, -r * 1.02, r * 0.2, r * 0.1, -0.4, 0, Math.PI * 2);
      ctx.ellipse(r * 0.14, -r * 1.02, r * 0.2, r * 0.1, 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Chai Uncle's cozy side hair + warm tea-apron collar
      ctx.beginPath();
      ctx.arc(-r * 0.72, -r * 0.18, r * 0.2, 0, Math.PI * 2);
      ctx.arc(r * 0.72, -r * 0.18, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.lineWidth = Math.max(6, r * 0.18);
      ctx.strokeStyle = '#b45309';
      ctx.stroke();
    }

    // Expressive eyes
    const eyeY = -r * 0.12;
    const eyeX = r * 0.3;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, r * 0.11, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-eyeX - 2, eyeY - 2, r * 0.04, 0, Math.PI * 2);
    ctx.arc(eyeX - 2, eyeY - 2, r * 0.04, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheeks
    ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.48, r * 0.12, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
    ctx.ellipse(r * 0.48, r * 0.12, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Chai Uncle's friendly mustache
    if (!isSpirit) {
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.ellipse(-r * 0.18, r * 0.2, r * 0.22, r * 0.08, -0.2, 0, Math.PI * 2);
      ctx.ellipse(r * 0.18, r * 0.2, r * 0.22, r * 0.08, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dynamic mouth
    const mouthY = r * 0.4;
    if (mouthOpen > 0.15) {
      const openR = r * (0.16 + mouthOpen * 0.2);
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(0, mouthY, openR * 1.1, openR, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = Math.max(2.2, r * 0.07);
      ctx.beginPath();
      ctx.arc(0, mouthY - r * 0.06, r * 0.22, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }

    // Outer glowing rim
    ctx.strokeStyle = hurtTimer > 0 ? '#ef4444' : skin.glowColor;
    ctx.lineWidth = 3.5 + levelPulse * 3 + (hurtTimer > 0 ? 3 : 0);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    if (memeBubbleTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, memeBubbleTimer * 1.5);
      const by = -r - 22;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-42, by - 14, 84, 24, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Yum! +100', 0, by - 2);
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  // Warm face gradient (Chef Golgappa)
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
  time: number,
  hurtTimer = 0
): void {
  const { x, y, radius } = ripple;
  const magnetOn = ripple.magnetUntil > performance.now();

  ctx.save();
  // Pulsing outer attractor rings
  for (let i = 0; i < 3; i++) {
    const phase = (time * 0.55 + i * 0.33) % 1;
    const rr = radius + phase * (magnetOn ? 46 : 30);
    ctx.strokeStyle = hurtTimer > 0 ? 'rgba(239, 68, 68, 0.7)' : skin.ringColor;
    ctx.globalAlpha = (1 - phase) * (magnetOn ? 0.85 : 0.55);
    ctx.lineWidth = magnetOn ? 2.8 : 2;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;

  // 3D recessed outer bevel rim
  const rimGrad = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
  rimGrad.addColorStop(0, hurtTimer > 0 ? '#fca5a5' : skin.glowColor);
  rimGrad.addColorStop(0.5, skin.midColor);
  rimGrad.addColorStop(1, '#020617');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
  ctx.fill();

  // Deep 3D hole abyss center
  const abyssGrad = ctx.createRadialGradient(x, y - radius * 0.12, 2, x, y, radius * 0.92);
  abyssGrad.addColorStop(0, '#020617');
  abyssGrad.addColorStop(0.65, skin.coreColor);
  abyssGrad.addColorStop(0.92, skin.midColor);
  abyssGrad.addColorStop(1, 'rgba(15, 23, 42, 0.9)');
  ctx.fillStyle = abyssGrad;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Subtle swirling depth arcs inside the hole
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.6;
  for (let s = 0; s < 2; s++) {
    const a = time * 2.1 + s * Math.PI;
    ctx.beginPath();
    ctx.arc(x, y, radius * (0.45 + s * 0.2), a, a + 1.2);
    ctx.stroke();
  }

  // Crisp glowing rim highlight
  ctx.strokeStyle = hurtTimer > 0 ? '#ef4444' : skin.glowColor;
  ctx.lineWidth = 2.5 + ripple.levelPulse * 3 + (hurtTimer > 0 ? 2 : 0);
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.94, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawFoodItem(
  ctx: CanvasRenderingContext2D,
  item: BoardItem,
  lockedBySize: boolean,
  time: number,
  depthScale = 1
): void {
  const { template, x, y, scale, rotation, wobble } = item;
  const r = template.radius * scale * depthScale;
  if (r <= 1) return;

  ctx.save();
  const wobbleOffset = wobble > 0 ? Math.sin(time * 36) * wobble * 3 : 0;
  ctx.translate(x + wobbleOffset, y);

  // Subtle rising steam wisps on hot dishes
  if (
    !item.penalty &&
    (template.shape === 'biryani' ||
      template.shape === 'samosa' ||
      template.shape === 'dosa' ||
      template.shape === 'teacup' ||
      template.shape === 'momo')
  ) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (let s = -1; s <= 1; s += 2) {
      const sy = -r * 0.9 - ((time * 18 + s * 6) % 10);
      ctx.beginPath();
      ctx.moveTo(s * r * 0.28, sy);
      ctx.quadraticCurveTo(s * r * 0.1, sy - 5, s * r * 0.32, sy - 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.rotate(rotation);

  // 2.5D shadow
  ctx.fillStyle = 'rgba(42, 34, 28, 0.17)';
  ctx.beginPath();
  ctx.ellipse(3, 6, r * 0.95, r * 0.74, 0, 0, Math.PI * 2);
  ctx.fill();

  if (lockedBySize) {
    ctx.globalAlpha = 0.88;
  }

  if (item.penalty) {
    // Negative score-cutting item (-5 Burnt Toast / -10 Fiery Chilli) with clear red badge
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4 + Math.sin(time * 8) * 1.5, 0, Math.PI * 2);
    ctx.stroke();

    if (item.penalty >= 10) {
      // Fiery Chilli (-10)
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.45, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(r * 0.72, -r * 0.3, r * 0.25, r * 0.2);
    } else if (item.penalty === 8) {
      // Spoiled Sweet Lookalike (-8)
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#bef264';
      for (let k = 0; k < 4; k++) {
        const a = k * 1.6;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Burnt Toast (-5)
      ctx.fillStyle = '#3f3f46';
      ctx.beginPath();
      ctx.roundRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56, 4);
      ctx.fill();
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Crisp red "-5" / "-10" pill (upright)
    ctx.rotate(-rotation);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(-14, -r - 12, 28, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`-${item.penalty}`, 0, -r - 4);
    ctx.restore();
    ctx.restore();
    return;
  }

  if (item.isHazard) {
    // Red warning aura around the blocking food item ("Bitter Karela")
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 5 + Math.sin(time * 8) * 1.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.05, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ridges on Bitter Karela
    ctx.fillStyle = '#166534';
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.arc(k * r * 0.32, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Small red X badge
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(r * 0.65, -r * 0.65, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(r * 0.52, -r * 0.78);
    ctx.lineTo(r * 0.78, -r * 0.52);
    ctx.moveTo(r * 0.78, -r * 0.78);
    ctx.lineTo(r * 0.52, -r * 0.52);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }

  switch (template.shape) {
    case 'gulab': {
      // Rich glossy caramelized Gulab Jamun with pistachio speck
      const g = ctx.createRadialGradient(-r * 0.32, -r * 0.32, 1, 0, 0, r);
      g.addColorStop(0, '#d97706');
      g.addColorStop(0.55, template.color);
      g.addColorStop(1, '#451a03');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(69, 26, 3, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Syrupy gloss
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.32, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();
      // Pistachio fleck
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(r * 0.12, -r * 0.22, r * 0.18, r * 0.1);
      break;
    }
    case 'ladoo': {
      // Textured Motichoor Ladoo with boondi pearls & cashew sliver
      const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
      g.addColorStop(0, '#fcd34d');
      g.addColorStop(0.65, template.color);
      g.addColorStop(1, '#b45309');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ea580c';
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        const rad = i === 0 ? 0 : r * 0.48;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad, r * 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(-r * 0.15, -r * 0.25, r * 0.22, r * 0.1, 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'samosa': {
      // 3D Crispy Golden Samosa with crimped pastry edge & toasted spots
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, '#fbbf24');
      g.addColorStop(0.6, template.color);
      g.addColorStop(1, '#92400e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.0);
      ctx.quadraticCurveTo(r * 0.95, r * 0.1, r * 0.88, r * 0.72);
      ctx.quadraticCurveTo(0, r * 0.88, -r * 0.88, r * 0.72);
      ctx.quadraticCurveTo(-r * 0.95, r * 0.1, 0, -r * 1.0);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Pastry fold ridge
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.7);
      ctx.lineTo(0, r * 0.55);
      ctx.stroke();
      // Crispy blister dots
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(-r * 0.3, r * 0.2, r * 0.08, 0, Math.PI * 2);
      ctx.arc(r * 0.32, r * 0.25, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'jalebi': {
      // Glossy syrupy Jalebi coil with highlight
      ctx.strokeStyle = '#c2410c';
      ctx.lineWidth = Math.max(4, r * 0.28);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4.5; a += 0.25) {
        const sr = (a / (Math.PI * 4.5)) * r * 0.88;
        const px = Math.cos(a) * sr;
        const py = Math.sin(a) * sr;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = Math.max(2.2, r * 0.16);
      ctx.stroke();
      break;
    }
    case 'momo': {
      // Realistic steamed Momo dumpling with radial pleats & red chutney dot
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.25, 2, 0, 0, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#e7e0d0');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.08, r * 0.96, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = '#c4b89f';
      ctx.lineWidth = 1.6;
      for (let p = -2; p <= 2; p++) {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.42);
        ctx.quadraticCurveTo(p * r * 0.16, -r * 0.05, p * r * 0.3, r * 0.26);
        ctx.stroke();
      }
      // Red chutney dot on top
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -r * 0.42, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'dosa': {
      // Golden-roasted Masala Dosa cone with spiced potato filling peek
      const g = ctx.createLinearGradient(-r, -r * 0.4, r, r * 0.4);
      g.addColorStop(0, '#b45309');
      g.addColorStop(0.5, '#f59e0b');
      g.addColorStop(1, '#fde68a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.46);
      ctx.lineTo(r * 1.0, 0);
      ctx.lineTo(-r * 0.95, r * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      // Potato masala peek inside open end
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(-r * 0.78, 0, r * 0.22, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'biryani': {
      // Copper handi pot with saffron-white rice grains & coriander
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      // Saffron rice streaks
      ctx.fillStyle = '#f59e0b';
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35, r * 0.22, r * 0.1, a, 0, Math.PI * 2);
        ctx.fill();
      }
      // Fresh coriander & fried onion
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(-r * 0.18, -r * 0.14, r * 0.14, 0, Math.PI * 2);
      ctx.arc(r * 0.22, r * 0.12, r * 0.12, 0, Math.PI * 2);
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
