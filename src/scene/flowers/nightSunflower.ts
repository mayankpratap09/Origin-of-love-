import * as THREE from 'three';
import { createCrescentMoonGeometry, createLeafGeometry, createSunflowerPetalGeometry } from '../geometryUtils';
import { createFilamentMaterial, createNeonLeafMaterial, createNeonPetalMaterial } from '../shaders';
import { FlowerInstance, FlowerUpdateParams } from '../types';

interface SunPetalRecord {
  pivot: THREE.Group;
  material: THREE.ShaderMaterial;
  closedPitch: number;
  openPitch: number;
  indexNorm: number;
}

export function createNightSunflower(haloTexture: THREE.CanvasTexture): FlowerInstance {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const petalRecords: SunPetalRecord[] = [];
  const leafMaterials: THREE.ShaderMaterial[] = [];

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.35, 0);
  // Slight organic face angle toward the viewer
  headGroup.rotation.x = -0.15;
  root.add(headGroup);

  // Soft golden-amber radial bloom halo
  const haloMat = new THREE.SpriteMaterial({
    map: haloTexture,
    color: 0xffa62b,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.set(0, 0, 0.05);
  haloSprite.scale.set(3.4, 3.4, 1);
  headGroup.add(haloSprite);
  disposables.push(haloMat);

  // Dark starry disc receptacle behind the crescent moon
  const discGeo = new THREE.CylinderGeometry(0.46, 0.42, 0.09, 40);
  discGeo.rotateX(Math.PI / 2);
  const discMat = new THREE.MeshStandardMaterial({
    color: 0x1a0d02,
    emissive: 0x5c2b04,
    emissiveIntensity: 0.75,
    roughness: 0.65,
    metalness: 0.15,
    transparent: true,
    opacity: 0.94,
  });
  const discMesh = new THREE.Mesh(discGeo, discMat);
  discMesh.position.z = -0.02;
  headGroup.add(discMesh);
  disposables.push(discGeo, discMat);

  // Glowing golden ring framing the disc center
  const ringGeo = new THREE.TorusGeometry(0.46, 0.014, 10, 48);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffc857,
    transparent: true,
    opacity: 0.85,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.z = 0.02;
  headGroup.add(ringMesh);
  disposables.push(ringGeo, ringMat);

  // Luminous 3D Crescent Moon nestled right in the center of the sunflower (matching Image 2!)
  const moonGeo = createCrescentMoonGeometry(0.32, 0.255, 0.13);
  const moonMat = new THREE.MeshStandardMaterial({
    color: 0xfff8d6,
    emissive: 0xffd166,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 1.0,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.set(-0.02, 0.01, 0.08);
  moonMesh.rotation.z = -0.32;
  headGroup.add(moonMesh);
  disposables.push(moonGeo, moonMat);

  // Dedicated crescent moon soft halo
  const moonHaloMat = new THREE.SpriteMaterial({
    map: haloTexture,
    color: 0xffe896,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.position.set(-0.02, 0.01, 0.12);
  moonHalo.scale.set(1.35, 1.35, 1);
  headGroup.add(moonHalo);
  disposables.push(moonHaloMat);

  // Two dense alternating whorls of golden-orange glowing sunflower ray petals
  const layers = [
    { count: 22, r: 0.43, len: 0.82, wid: 0.23, arch: 0.16, zOff: 0.03, pitchOpen: 0.18 },
    { count: 22, r: 0.45, len: 0.96, wid: 0.25, arch: 0.22, zOff: -0.02, pitchOpen: 0.34 },
  ];

  let globalIdx = 0;
  const totalPetals = 44;

  layers.forEach((layer, lIdx) => {
    for (let i = 0; i < layer.count; i++) {
      const ang = (i / layer.count) * Math.PI * 2 + lIdx * (Math.PI / layer.count);
      const pGeo = createSunflowerPetalGeometry(layer.len, layer.wid, layer.arch);
      disposables.push(pGeo);

      const pMat = createNeonPetalMaterial({
        coreColor: 0xd9480f, // Deep amber base
        midColor: 0xff9f1c, // Golden-orange petal body
        edgeColor: 0xfff3b0, // Warm luminous sunlit edge
        outlineColor: 0xffd166, // Glowing gold outline
        outlineWidth: 0.06,
        outlineIntensity: 1.8,
        hatchDensity: 24,
        hatchIntensity: 0.65,
        opacity: 0.72,
        fresnelPower: 2.0,
        fresnelIntensity: 1.0,
        ribCurvature: 0.12,
      });
      disposables.push(pMat);

      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(ang) * layer.r, Math.sin(ang) * layer.r, layer.zOff);
      pivot.rotation.z = ang - Math.PI * 0.5;

      const mesh = new THREE.Mesh(pGeo, pMat);
      mesh.renderOrder = 20 + globalIdx;
      pivot.add(mesh);
      headGroup.add(pivot);

      petalRecords.push({
        pivot,
        material: pMat,
        closedPitch: -1.15, // Cupped forward around the moon bud before blooming
        openPitch: layer.pitchOpen,
        indexNorm: globalIdx / (totalPetals - 1),
      });
      globalIdx++;
    }
  });

  // Dark teal stem & large dark teal neon-veined leaves (matching Image 2!)
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.22, -0.05),
    new THREE.Vector3(-0.04, -0.45, -0.04),
    new THREE.Vector3(0.03, -1.18, 0.02),
    new THREE.Vector3(0, -1.9, 0),
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 24, 0.04, 10, false);
  const stemMat = createFilamentMaterial(0x04363c, 0x2ec4b6);
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  root.add(stemMesh);
  disposables.push(stemGeo, stemMat);

  const leafMat = createNeonLeafMaterial({
    baseColor: 0x032b30, // Deep dark teal
    tipColor: 0x0a5c63,
    veinColor: 0x2ec4b6, // Luminous cyan-teal veins
    outlineColor: 0x64dfdf,
    veinDensity: 17,
    outlineWidth: 0.055,
  });
  leafMaterials.push(leafMat);
  disposables.push(leafMat);

  const leafSpecs = [
    { pos: [0.02, -0.42, 0.0], rotY: 0.65, rotX: 0.25, len: 1.05, wid: 0.72 },
    { pos: [-0.03, -0.64, 0.02], rotY: -1.85, rotX: 0.28, len: 1.0, wid: 0.68 },
    { pos: [0.02, -0.96, -0.02], rotY: 2.35, rotX: 0.34, len: 0.92, wid: 0.62 },
  ];

  leafSpecs.forEach((spec, idx) => {
    const lGeo = createLeafGeometry(spec.len, spec.wid, 0.22, 0.055);
    disposables.push(lGeo);
    const lMesh = new THREE.Mesh(lGeo, leafMat);
    lMesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    lMesh.rotation.set(spec.rotX, spec.rotY, 0);
    lMesh.renderOrder = 10 + idx;
    root.add(lMesh);
  });

  const update = (params: FlowerUpdateParams) => {
    const { bloomProgress, drawProgress, visibility, dissolve, glowBoost, elapsed } = params;

    for (let i = 0; i < petalRecords.length; i++) {
      const p = petalRecords[i];
      const delay = p.indexNorm * 0.42;
      const localBloom = THREE.MathUtils.clamp((bloomProgress - delay) / (1.0 - delay), 0, 1);
      const eased = 1 - Math.pow(1 - localBloom, 3);
      const wave = Math.sin(elapsed * 1.15 + i * 0.45) * 0.018;

      p.pivot.rotation.x = THREE.MathUtils.lerp(p.closedPitch, p.openPitch, eased) + wave;

      const petalDraw = THREE.MathUtils.clamp((drawProgress - p.indexNorm * 0.25) / 0.75, 0, 1);
      p.material.uniforms.uTime.value = elapsed;
      p.material.uniforms.uDrawProgress.value = petalDraw;
      p.material.uniforms.uReveal.value = visibility;
      p.material.uniforms.uDissolve.value = dissolve;
      p.material.uniforms.uGlowBoost.value = glowBoost;
    }

    // Crescent moon gradually lights up after petals open
    const moonPower = THREE.MathUtils.smoothstep(drawProgress, 0.35, 0.95) * visibility * (1.0 - dissolve);
    moonMat.opacity = moonPower;
    moonMat.emissiveIntensity = (1.6 + 0.6 * Math.sin(elapsed * 1.5)) * moonPower * (1.0 + glowBoost * 0.4);
    moonMesh.visible = moonPower > 0.02;
    moonHaloMat.opacity = 0.78 * moonPower * (1.0 + glowBoost * 0.35);

    discMat.opacity = 0.92 * visibility * (1.0 - dissolve);
    ringMat.opacity = 0.85 * moonPower;

    const veinProg = THREE.MathUtils.clamp((drawProgress - 0.15) / 0.85, 0, 1);
    leafMat.uniforms.uTime.value = elapsed;
    leafMat.uniforms.uVeinProgress.value = veinProg;
    leafMat.uniforms.uReveal.value = visibility;
    leafMat.uniforms.uDissolve.value = dissolve;
    leafMat.uniforms.uGlowBoost.value = glowBoost;

    stemMat.uniforms.uTime.value = elapsed;
    stemMat.uniforms.uDrawProgress.value = THREE.MathUtils.clamp(drawProgress * 1.35, 0, 1);
    stemMat.uniforms.uReveal.value = visibility;
    stemMat.uniforms.uDissolve.value = dissolve;
    stemMat.uniforms.uGlowBoost.value = glowBoost;

    haloMat.opacity = 0.56 * visibility * (1.0 - dissolve) * (1.0 + glowBoost * 0.4);
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    id: 'night-sunflower',
    group: root,
    focusTarget: new THREE.Vector3(0, 0.35, 0),
    update,
    dispose,
  };
}
