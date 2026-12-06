import * as THREE from 'three';
import { FlowerInstance } from '../types';
import { buildRoseOrPeony } from './roseBuilder';

export function createRedCoralRose(haloTexture: THREE.CanvasTexture): FlowerInstance {
  return buildRoseOrPeony(
    {
      id: 'red-coral-rose',
      coreColor: 0xb80028, // Deep smoked ruby core
      midColor: 0xff3b5c, // Translucent coral-red glass
      edgeColor: 0xffd1da, // Luminous coral-white outer edge
      outlineColor: 0xff758f, // Glowing red-pink outline
      hatchDensity: 32,
      hatchIntensity: 0.65,
      outlineWidth: 0.06,
      outlineIntensity: 1.95,
      opacity: 0.48,
      leafBaseColor: 0x2b0710, // Dark ruby-tinted glass leaves
      leafTipColor: 0x5c1122,
      leafVeinColor: 0xff6b81,
      leafOutlineColor: 0xffa6b4,
      leafVeinDensity: 15,
      stemBaseColor: 0x5c1122,
      stemTipColor: 0xff758f,
      haloColor: 0xff3b5c,
      whorlCount: 5,
      petalsTotal: 30,
      ruffleAmp: 0.024,
      ruffleFreq: 2.5,
      tipCurlScale: 1.15,
    },
    haloTexture,
  );
}
