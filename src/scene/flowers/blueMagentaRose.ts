import * as THREE from 'three';
import { FlowerInstance } from '../types';
import { buildRoseOrPeony } from './roseBuilder';

export function createBlueMagentaRose(haloTexture: THREE.CanvasTexture): FlowerInstance {
  return buildRoseOrPeony(
    {
      id: 'blue-magenta-rose',
      coreColor: 0xff0099, // Intense blazing magenta core
      midColor: 0x7c1fff, // Vivid violet-magenta inner petals
      edgeColor: 0x80eaff, // Electric cyan-blue highlights
      outlineColor: 0xff3dc8, // Magenta luminous outlines
      outerPetalTint: 0x0a3cff, // Deep electric blue outer petals
      outerOutlineTint: 0x38bdf8, // Blue-cyan contrast on outer rim
      hatchDensity: 38,
      hatchIntensity: 0.82,
      outlineWidth: 0.062,
      outlineIntensity: 2.05,
      opacity: 0.58,
      leafBaseColor: 0x051b3d,
      leafTipColor: 0x0f3b6e,
      leafVeinColor: 0x00e5ff,
      leafOutlineColor: 0xff3dc8,
      leafVeinDensity: 18,
      stemBaseColor: 0x0f3b6e,
      stemTipColor: 0xff3dc8,
      haloColor: 0xb026ff,
      whorlCount: 6,
      petalsTotal: 34,
      ruffleAmp: 0.03,
      ruffleFreq: 3.8,
      tipCurlScale: 1.12,
    },
    haloTexture,
  );
}
