import * as THREE from 'three';

export type FlowerId =
  | 'pink-neon-rose'
  | 'blue-spider-lily'
  | 'night-sunflower'
  | 'red-coral-rose'
  | 'pink-peach-peonies'
  | 'blue-magenta-rose';

export interface FlowerChapter {
  id: FlowerId;
  index: number;
  title: string;
  subtitle: string;
  accentHex: string;
  startTime: number; // seconds
  endTime: number; // seconds
}

export const TOTAL_SHOWCASE_DURATION = 84; // 84 seconds (within 75-90s spec)

export const FLOWER_CHAPTERS: FlowerChapter[] = [
  {
    id: 'pink-neon-rose',
    index: 1,
    title: 'Pink Neon Rose',
    subtitle: 'Spiraling magenta glass petals & emerald neon-veined foliage',
    accentHex: '#ff3da5',
    startTime: 0,
    endTime: 14,
  },
  {
    id: 'blue-spider-lily',
    index: 2,
    title: 'Electric Blue Spider Lily',
    subtitle: 'Curling cyan-rimmed ribbons, golden-beaded filaments & dewdrops',
    accentHex: '#00d8ff',
    startTime: 14,
    endTime: 28,
  },
  {
    id: 'night-sunflower',
    index: 3,
    title: 'Golden Night Sunflower',
    subtitle: 'Amber-lit petals, dark teal leaves & luminous crescent moon core',
    accentHex: '#ffb703',
    startTime: 28,
    endTime: 42,
  },
  {
    id: 'red-coral-rose',
    index: 4,
    title: 'Red Coral Glass Rose',
    subtitle: 'Smoked ruby glass layers with crisp coral-white outlines',
    accentHex: '#ff4d6d',
    startTime: 42,
    endTime: 56,
  },
  {
    id: 'pink-peach-peonies',
    index: 5,
    title: 'Pink-Peach Peonies',
    subtitle: 'Twin ruffled translucent blooms with warm peach-gold hearts',
    accentHex: '#ff9e80',
    startTime: 56,
    endTime: 70,
  },
  {
    id: 'blue-magenta-rose',
    index: 6,
    title: 'Blue-Magenta Neon Rose',
    subtitle: 'Sapphire-indigo petals lit by blazing magenta rims & inner fire',
    accentHex: '#c026d3',
    startTime: 70,
    endTime: 84,
  },
];

export interface FlowerUpdateParams {
  /** 0..1 local progress within the flower's 14s chapter */
  localProgress: number;
  /** 0..1 bloom unfolding progress */
  bloomProgress: number;
  /** 0..1 outline/vein draw-on progress */
  drawProgress: number;
  /** 0..1 visibility/emergence factor (1 = fully solid, 0 = dissolved) */
  visibility: number;
  /** 0..1 dissolve into spiraling particles */
  dissolve: number;
  /** 0..1 finale glow boost */
  glowBoost: number;
  /** global elapsed time in seconds for gentle ambient sway/flicker */
  elapsed: number;
}

export interface FlowerInstance {
  id: FlowerId;
  group: THREE.Group;
  /** Center point for camera framing */
  focusTarget: THREE.Vector3;
  /** Update per frame */
  update: (params: FlowerUpdateParams) => void;
  /** Clean up geometries, materials, textures */
  dispose: () => void;
}
