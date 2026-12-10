import type { MaterialSound } from '../audio/asmrEngine';

export type ItemShape =
  | 'gulab'
  | 'ladoo'
  | 'samosa'
  | 'jalebi'
  | 'momo'
  | 'dosa'
  | 'biryani'
  | 'lassi'
  | 'thali'
  | 'teacup'
  | 'macaron'
  | 'croissant'
  | 'petal'
  | 'pebble'
  | 'mochi';

export interface ItemTemplate {
  id: string;
  label: string;
  tier: 1 | 2 | 3;
  radius: number;
  color: string;
  accent: string;
  material: MaterialSound;
  shape: ItemShape;
}

export interface DioramaTheme {
  id: string;
  name: string;
  subtitle: string;
  unlockCost: number;
  bgInner: string;
  bgOuter: string;
  patternColor: string;
  patternType: 'linen' | 'tatami' | 'marble' | 'wood';
  items: ItemTemplate[];
}

export interface RippleSkin {
  id: string;
  name: string;
  unlockCost: number;
  coreColor: string;
  midColor: string;
  glowColor: string;
  ringColor: string;
  hatColor?: string;
  glassesColor?: string;
  isCharacter?: boolean;
  characterKind?: 'hole' | 'chef' | 'uncle' | 'spirit';
}

export const DIORAMA_THEMES: DioramaTheme[] = [
  {
    id: 'street-feast',
    name: 'Grand Street Feast',
    subtitle: 'Samosas, jalebi, gulab jamun & royal biryani',
    unlockCost: 0,
    bgInner: '#fdf4e7',
    bgOuter: '#ebd7ba',
    patternColor: 'rgba(186, 146, 98, 0.22)',
    patternType: 'linen',
    items: [
      { id: 'gulab-jamun', label: 'Gulab Jamun', tier: 1, radius: 13, color: '#7a3e1d', accent: '#c97a40', material: 'soft', shape: 'gulab' },
      { id: 'motichoor-ladoo', label: 'Ladoo', tier: 1, radius: 13, color: '#f59e0b', accent: '#fde68a', material: 'soft', shape: 'ladoo' },
      { id: 'crispy-samosa', label: 'Samosa', tier: 2, radius: 19, color: '#d99b43', accent: '#f5cb7f', material: 'wood', shape: 'samosa' },
      { id: 'sweet-jalebi', label: 'Jalebi', tier: 2, radius: 19, color: '#f97316', accent: '#fdba74', material: 'wood', shape: 'jalebi' },
      { id: 'steamed-momo', label: 'Momos', tier: 2, radius: 18, color: '#faf6ee', accent: '#e5dccb', material: 'soft', shape: 'momo' },
      { id: 'biryani-pot', label: 'Biryani Pot', tier: 3, radius: 29, color: '#b45309', accent: '#fbbf24', material: 'ceramic', shape: 'biryani' },
      { id: 'masala-dosa', label: 'Masala Dosa', tier: 3, radius: 28, color: '#d49a45', accent: '#f7dfaa', material: 'wood', shape: 'dosa' },
    ],
  },
  {
    id: 'mithai-chai',
    name: 'Mithai & Chai Counter',
    subtitle: 'Hot masala chai, kulfi, jalebi & sweet ladoos',
    unlockCost: 60,
    bgInner: '#fbf1ea',
    bgOuter: '#e6cfc0',
    patternColor: 'rgba(176, 122, 92, 0.2)',
    patternType: 'wood',
    items: [
      { id: 'kesar-ladoo', label: 'Kesar Ladoo', tier: 1, radius: 13, color: '#f59e0b', accent: '#fef08a', material: 'soft', shape: 'ladoo' },
      { id: 'rose-gulab', label: 'Rose Jamun', tier: 1, radius: 13, color: '#8a4424', accent: '#f9a8d4', material: 'soft', shape: 'gulab' },
      { id: 'golden-jalebi', label: 'Hot Jalebi', tier: 2, radius: 19, color: '#ea580c', accent: '#fed7aa', material: 'wood', shape: 'jalebi' },
      { id: 'masala-chai', label: 'Masala Chai', tier: 2, radius: 20, color: '#fff8f0', accent: '#b87644', material: 'ceramic', shape: 'teacup' },
      { id: 'mango-lassi', label: 'Mango Lassi', tier: 3, radius: 27, color: '#fbbf24', accent: '#fef3c7', material: 'ceramic', shape: 'lassi' },
      { id: 'festive-thali', label: 'Sweet Thali', tier: 3, radius: 30, color: '#cbd5e1', accent: '#f59e0b', material: 'ceramic', shape: 'thali' },
    ],
  },
  {
    id: 'street-chaat',
    name: 'Street Chaat Cart',
    subtitle: 'Crispy samosas, momos, dosa & mango lassi',
    unlockCost: 110,
    bgInner: '#f4f6eb',
    bgOuter: '#d5dec0',
    patternColor: 'rgba(128, 148, 96, 0.22)',
    patternType: 'tatami',
    items: [
      { id: 'mini-kachori', label: 'Kachori', tier: 1, radius: 13, color: '#c98838', accent: '#f5d08a', material: 'wood', shape: 'ladoo' },
      { id: 'paneer-bite', label: 'Paneer Tikka', tier: 1, radius: 13, color: '#dc6b2f', accent: '#fde047', material: 'soft', shape: 'gulab' },
      { id: 'chaat-samosa', label: 'Punjabi Samosa', tier: 2, radius: 20, color: '#d99b43', accent: '#fae0a8', material: 'wood', shape: 'samosa' },
      { id: 'tandoori-momo', label: 'Tandoori Momo', tier: 2, radius: 18, color: '#f97316', accent: '#ffedd5', material: 'soft', shape: 'momo' },
      { id: 'ghee-dosa', label: 'Ghee Roast Dosa', tier: 3, radius: 29, color: '#ca8a04', accent: '#fef08a', material: 'wood', shape: 'dosa' },
      { id: 'cool-lassi', label: 'Kesar Lassi', tier: 3, radius: 27, color: '#fde047', accent: '#ffffff', material: 'ceramic', shape: 'lassi' },
    ],
  },
  {
    id: 'bakery-morning',
    name: 'Warm Bakery Morning',
    subtitle: 'Buttery croissants, macarons & latte cups',
    unlockCost: 170,
    bgInner: '#fbf3ea',
    bgOuter: '#ead6c0',
    patternColor: 'rgba(189, 146, 112, 0.22)',
    patternType: 'marble',
    items: [
      { id: 'choco-truffle', label: 'Choco Truffle', tier: 1, radius: 12, color: '#5c3317', accent: '#a86b42', material: 'soft', shape: 'gulab' },
      { id: 'berry-tart', label: 'Berry Drop', tier: 1, radius: 13, color: '#e68398', accent: '#ffd4de', material: 'soft', shape: 'petal' },
      { id: 'rose-macaron', label: 'Rose Macaron', tier: 2, radius: 19, color: '#f2a2b5', accent: '#fff5f7', material: 'soft', shape: 'macaron' },
      { id: 'pistachio-macaron', label: 'Pistachio Macaron', tier: 2, radius: 19, color: '#9fd1a1', accent: '#f2faee', material: 'soft', shape: 'macaron' },
      { id: 'butter-croissant', label: 'Croissant', tier: 3, radius: 28, color: '#e3a65b', accent: '#fad7a0', material: 'soft', shape: 'croissant' },
      { id: 'latte-cup', label: 'Latte Cup', tier: 3, radius: 27, color: '#fffaf5', accent: '#c98a5b', material: 'ceramic', shape: 'teacup' },
    ],
  },
];

export const RIPPLE_SKINS: RippleSkin[] = [
  {
    id: 'classic-hole',
    name: '3D Feast Hole',
    unlockCost: 0,
    coreColor: '#090d16',
    midColor: '#1e293b',
    glowColor: '#f59e0b',
    ringColor: 'rgba(245, 158, 11, 0.48)',
    isCharacter: false,
  },
  {
    id: 'emerald-hole',
    name: 'Emerald Vortex Hole',
    unlockCost: 80,
    coreColor: '#041f1e',
    midColor: '#0f766e',
    glowColor: '#5eead4',
    ringColor: 'rgba(94, 234, 212, 0.5)',
    isCharacter: false,
  },
  {
    id: 'chef-golgappa',
    name: 'Chef Golgappa',
    unlockCost: 120,
    coreColor: '#f4c7a1',
    midColor: '#e8a87c',
    glowColor: '#fde68a',
    ringColor: 'rgba(245, 158, 11, 0.45)',
    hatColor: '#ffffff',
    glassesColor: '#1e293b',
    isCharacter: true,
    characterKind: 'chef',
  },
  {
    id: 'chai-uncle',
    name: 'Chai Uncle',
    unlockCost: 160,
    coreColor: '#f7cba4',
    midColor: '#e59a68',
    glowColor: '#fb923c',
    ringColor: 'rgba(249, 115, 22, 0.5)',
    glassesColor: '#78350f',
    isCharacter: true,
    characterKind: 'uncle',
  },
  {
    id: 'mochi-spirit',
    name: 'Mochi Spirit',
    unlockCost: 200,
    coreColor: '#fbcfe8',
    midColor: '#f472b6',
    glowColor: '#fdf2f8',
    ringColor: 'rgba(244, 114, 182, 0.45)',
    isCharacter: true,
    characterKind: 'spirit',
  },
];

export const NEGATIVE_DROP_ITEMS: Array<{ template: ItemTemplate; penalty: number }> = [
  {
    penalty: 5,
    template: {
      id: 'burnt-toast',
      label: 'Burnt Toast (-5)',
      tier: 1,
      radius: 16,
      color: '#3f3f46',
      accent: '#ef4444',
      material: 'wood',
      shape: 'pebble',
    },
  },
  {
    penalty: 8,
    template: {
      id: 'spoiled-ladoo',
      label: 'Spoiled Sweet (-8)',
      tier: 1,
      radius: 16,
      color: '#65a30d',
      accent: '#bef264',
      material: 'soft',
      shape: 'ladoo',
    },
  },
  {
    penalty: 10,
    template: {
      id: 'fiery-chilli',
      label: 'Fiery Chilli (-10)',
      tier: 1,
      radius: 17,
      color: '#dc2626',
      accent: '#fde047',
      material: 'wood',
      shape: 'petal',
    },
  },
];

export function getLevelCursorSkin(level: number, fallback: RippleSkin): RippleSkin {
  const order = ['classic-hole', 'chef-golgappa', 'chai-uncle', 'mochi-spirit'];
  const id = order[(level - 1) % order.length];
  return RIPPLE_SKINS.find((s) => s.id === id) ?? fallback;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashDateSeed(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
