import * as THREE from 'three';
import { FlowerInstance } from '../types';
import { buildRoseOrPeony } from './roseBuilder';

export function createPinkNeonRose(haloTexture: THREE.CanvasTexture): FlowerInstance {
  return buildRoseOrPeony(
    {
      id: 'pink-neon-rose',
      coreColor: 0xff007f, // Hot magenta core
      midColor: 0xff3da5, // Vibrant neon pink glass
      edgeColor: 0xffe4f5, // Pale pink-white edges
      outlineColor: 0xff8ad4, // Bright neon pink outline
      hatchDensity: 40, // Many fine parallel hatch lines along every petal
      hatchIntensity: 0.88,
      outlineWidth: 0.058,
      outlineIntensity: 1.9,
      opacity: 0.54,
      leafBaseColor: 0x022819, // Dark emerald base
      leafTipColor: 0x064e3b,
      leafVeinColor: 0x22ff88, // Dense glowing neon-green veins
      leafOutlineColor: 0x6effb8,
      leafVeinDensity: 20, // Very dense fine veins
      stemBaseColor: 0x064e3b,
      stemTipColor: 0x22ff88,
      haloColor: 0xff4da6,
      whorlCount: 6,
      petalsTotal: 36,
      ruffleAmp: 0.02,
      ruffleFreq: 3.0,
      tipCurlScale: 1.05,
    },
    haloTexture,
  );
}
