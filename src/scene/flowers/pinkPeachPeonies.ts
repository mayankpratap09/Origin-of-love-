import * as THREE from 'three';
import { FlowerInstance } from '../types';
import { buildRoseOrPeony } from './roseBuilder';

export function createPinkPeachPeonies(haloTexture: THREE.CanvasTexture): FlowerInstance {
  return buildRoseOrPeony(
    {
      id: 'pink-peach-peonies',
      coreColor: 0xff477e, // Warm rose-pink heart
      midColor: 0xff9a76, // Soft pink-peach translucent petals
      edgeColor: 0xfff0e5, // Luminous creamy-peach rim
      outlineColor: 0xffb8a0, // Glowing peach-pink outline
      hatchDensity: 36,
      hatchIntensity: 0.72,
      outlineWidth: 0.052,
      outlineIntensity: 1.75,
      opacity: 0.56,
      leafBaseColor: 0x2d1216,
      leafTipColor: 0x592622,
      leafVeinColor: 0xff9e80,
      leafOutlineColor: 0xffcbb8,
      leafVeinDensity: 16,
      stemBaseColor: 0x592622,
      stemTipColor: 0xff9e80,
      haloColor: 0xff8a7a,
      whorlCount: 6,
      petalsTotal: 42,
      ruffleAmp: 0.042, // Richly ruffled overlapping peony petals
      ruffleFreq: 4.5,
      notchDepth: 0.055,
      tipCurlScale: 0.85,
      includeCompanionBloom: true, // Twin blooms matching image 3
      includeStamens: true,
    },
    haloTexture,
  );
}
