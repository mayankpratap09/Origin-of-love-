import * as THREE from 'three';
import { createLeafGeometry, createRosePetalGeometry } from '../geometryUtils';
import { createFilamentMaterial, createNeonLeafMaterial, createNeonPetalMaterial } from '../shaders';
import { FlowerId, FlowerInstance, FlowerUpdateParams } from '../types';

export interface RoseStyleConfig {
  id: FlowerId;
  coreColor: number;
  midColor: number;
  edgeColor: number;
  outlineColor: number;
  outerPetalTint?: number;
  outerOutlineTint?: number;
  hatchDensity: number;
  hatchIntensity: number;
  outlineWidth: number;
  outlineIntensity: number;
  opacity: number;
  leafBaseColor: number;
  leafTipColor: number;
  leafVeinColor: number;
  leafOutlineColor: number;
  leafVeinDensity: number;
  stemBaseColor: number;
  stemTipColor: number;
  haloColor: number;
  whorlCount: number;
  petalsTotal: number;
  ruffleAmp?: number;
  ruffleFreq?: number;
  notchDepth?: number;
  tipCurlScale?: number;
  includeCompanionBloom?: boolean;
  includeStamens?: boolean;
}

interface PetalRecord {
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  closedTilt: number;
  openTilt: number;
  whorlNorm: number; // 0 = innermost, 1 = outermost
  indexNorm: number;
}

export function buildRoseOrPeony(
  cfg: RoseStyleConfig,
  haloTexture: THREE.CanvasTexture,
): FlowerInstance {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const petalRecords: PetalRecord[] = [];
  const leafMaterials: THREE.ShaderMaterial[] = [];
  const stemMaterials: THREE.ShaderMaterial[] = [];
  const stamenMaterials: THREE.ShaderMaterial[] = [];

  const goldenAngle = 2.39996323; // 137.508 deg phyllotaxis

  const createBloomHead = (
    headOffset: THREE.Vector3,
    headScale: number,
    headTilt: THREE.Euler,
  ) => {
    const headGroup = new THREE.Group();
    headGroup.position.copy(headOffset);
    headGroup.scale.setScalar(headScale);
    headGroup.rotation.copy(headTilt);
    root.add(headGroup);

    // Soft core halo sprite for authentic luminous heart
    const haloMat = new THREE.SpriteMaterial({
      map: haloTexture,
      color: cfg.haloColor,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.position.set(0, 0.34, 0);
    haloSprite.scale.set(2.4, 2.4, 1);
    headGroup.add(haloSprite);
    disposables.push(haloMat);

    // Optional glowing golden-peach stamen ring (used for Pink-Peach Peonies)
    if (cfg.includeStamens) {
      const stamenCount = 28;
      const stamenMat = createFilamentMaterial(cfg.coreColor, 0xffe08a);
      stamenMaterials.push(stamenMat);
      disposables.push(stamenMat);

      const beadGeo = new THREE.SphereGeometry(0.022, 8, 8);
      const beadMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
      disposables.push(beadGeo, beadMat);

      for (let s = 0; s < stamenCount; s++) {
        const ang = (s / stamenCount) * Math.PI * 2 + (s % 2) * 0.14;
        const rBase = 0.04 + (s % 3) * 0.028;
        const h = 0.28 + (s % 4) * 0.04;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.cos(ang) * rBase, 0.02, Math.sin(ang) * rBase),
          new THREE.Vector3(Math.cos(ang) * (rBase + 0.07), h * 0.55, Math.sin(ang) * (rBase + 0.07)),
          new THREE.Vector3(Math.cos(ang) * (rBase + 0.14), h, Math.sin(ang) * (rBase + 0.14)),
        ]);
        const tubeGeo = new THREE.TubeGeometry(curve, 10, 0.005, 5, false);
        const tubeMesh = new THREE.Mesh(tubeGeo, stamenMat);
        headGroup.add(tubeMesh);
        disposables.push(tubeGeo);

        const tip = curve.getPoint(1);
        const bead = new THREE.Mesh(beadGeo, beadMat);
        bead.position.copy(tip);
        headGroup.add(bead);
      }
    }

    // Build layered spiral petals
    const total = cfg.petalsTotal;
    for (let i = 0; i < total; i++) {
      const t = i / (total - 1); // 0 = innermost core petal, 1 = outermost petal
      const whorlNorm = Math.min(1, Math.floor(t * cfg.whorlCount) / Math.max(1, cfg.whorlCount - 1));

      const width = 0.24 + t * 0.62;
      const height = 0.42 + t * 0.56;
      const cupDepth = 0.14 + (1.0 - t) * 0.09;
      const tipCurl = (0.04 + Math.pow(t, 1.35) * 0.24) * (cfg.tipCurlScale ?? 1.0);

      const petalGeo = createRosePetalGeometry({
        width,
        height,
        cupDepth,
        tipCurl,
        ruffleAmp: (cfg.ruffleAmp ?? 0.022) * (0.4 + t * 0.9),
        ruffleFreq: cfg.ruffleFreq ?? 3.0,
        notchDepth: cfg.notchDepth ? cfg.notchDepth * (0.35 + t * 0.65) : 0,
        taperBase: 0.22 - t * 0.06,
        segsU: 20,
        segsV: 24,
      });
      disposables.push(petalGeo);

      // Blend inner core palette vs outer petal palette (crucial for Blue-Magenta Rose!)
      const midHex =
        cfg.outerPetalTint !== undefined && t > 0.45
          ? new THREE.Color(cfg.midColor).lerp(new THREE.Color(cfg.outerPetalTint), (t - 0.45) / 0.55).getHex()
          : cfg.midColor;
      const outHex =
        cfg.outerOutlineTint !== undefined && t > 0.55
          ? new THREE.Color(cfg.outlineColor).lerp(new THREE.Color(cfg.outerOutlineTint), (t - 0.55) / 0.45).getHex()
          : cfg.outlineColor;

      const petalMat = createNeonPetalMaterial({
        coreColor: cfg.coreColor,
        midColor: midHex,
        edgeColor: cfg.edgeColor,
        outlineColor: outHex,
        outlineWidth: cfg.outlineWidth,
        outlineIntensity: cfg.outlineIntensity * (1.12 - t * 0.18),
        hatchDensity: cfg.hatchDensity + t * 10,
        hatchIntensity: cfg.hatchIntensity,
        opacity: cfg.opacity,
        innerLayerBoost: 1.25 - t * 0.35,
      });
      disposables.push(petalMat);

      const pivot = new THREE.Group();
      const angle = i * goldenAngle;
      const radius = 0.025 + Math.pow(t, 1.15) * 0.25;
      const yBase = 0.06 * (1.0 - t);

      pivot.position.set(Math.cos(angle) * radius, yBase, Math.sin(angle) * radius);
      pivot.rotation.y = -angle + Math.PI * 0.5;

      const mesh = new THREE.Mesh(petalGeo, petalMat);
      mesh.renderOrder = 20 + i;
      pivot.add(mesh);
      headGroup.add(pivot);

      const closedTilt = 0.08 + t * 0.14; // Tightly furled bud
      const openTilt = 0.16 + Math.pow(t, 0.85) * 1.02; // Lush spiraling rose bloom

      petalRecords.push({
        pivot,
        mesh,
        material: petalMat,
        closedTilt,
        openTilt,
        whorlNorm,
        indexNorm: t,
      });
    }

    // Calyx sepals cupping the base
    const sepalMat = createNeonLeafMaterial({
      baseColor: cfg.leafBaseColor,
      tipColor: cfg.leafTipColor,
      veinColor: cfg.leafVeinColor,
      outlineColor: cfg.leafOutlineColor,
      veinDensity: cfg.leafVeinDensity * 0.7,
    });
    leafMaterials.push(sepalMat);
    disposables.push(sepalMat);

    const sepalGeo = createLeafGeometry(0.45, 0.16, 0.16, 0.02);
    disposables.push(sepalGeo);

    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      const sepalPivot = new THREE.Group();
      sepalPivot.position.set(Math.cos(a) * 0.08, -0.02, Math.sin(a) * 0.08);
      sepalPivot.rotation.y = -a + Math.PI * 0.5;
      sepalPivot.rotation.x = 0.35;
      const sepal = new THREE.Mesh(sepalGeo, sepalMat);
      sepal.renderOrder = 10;
      sepalPivot.add(sepal);
      headGroup.add(sepalPivot);
    }

    return haloMat;
  };

  const heroHaloMat = createBloomHead(
    new THREE.Vector3(0, 0.22, 0),
    1.0,
    new THREE.Euler(0.18, 0, 0),
  );

  let companionHaloMat: THREE.SpriteMaterial | null = null;
  if (cfg.includeCompanionBloom) {
    companionHaloMat = createBloomHead(
      new THREE.Vector3(-0.78, -0.26, 0.26),
      0.74,
      new THREE.Euler(0.32, 0.45, 0.16),
    );
  }

  // Graceful glowing stem
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.18, 0),
    new THREE.Vector3(-0.06, -0.45, -0.04),
    new THREE.Vector3(0.05, -1.15, 0.03),
    new THREE.Vector3(0.0, -1.85, 0.0),
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 28, 0.036, 10, false);
  const stemMat = createFilamentMaterial(cfg.stemBaseColor, cfg.stemTipColor);
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  stemMesh.renderOrder = 5;
  root.add(stemMesh);
  stemMaterials.push(stemMat);
  disposables.push(stemGeo, stemMat);

  if (cfg.includeCompanionBloom) {
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, -0.68, 0.02),
      new THREE.Vector3(-0.38, -0.48, 0.16),
      new THREE.Vector3(-0.76, -0.28, 0.24),
    ]);
    const branchGeo = new THREE.TubeGeometry(branchCurve, 20, 0.028, 8, false);
    const branchMesh = new THREE.Mesh(branchGeo, stemMat);
    root.add(branchMesh);
    disposables.push(branchGeo);
  }

  // Dark emerald / teal / crimson neon-veined foliage leaves
  const mainLeafMat = createNeonLeafMaterial({
    baseColor: cfg.leafBaseColor,
    tipColor: cfg.leafTipColor,
    veinColor: cfg.leafVeinColor,
    outlineColor: cfg.leafOutlineColor,
    veinDensity: cfg.leafVeinDensity,
    outlineWidth: 0.058,
  });
  leafMaterials.push(mainLeafMat);
  disposables.push(mainLeafMat);

  const leafSpecs = [
    { pos: [0.02, -0.18, 0.02], rotY: 0.45, rotX: 0.25, len: 0.88, wid: 0.56 },
    { pos: [-0.02, -0.24, -0.02], rotY: 2.55, rotX: 0.22, len: 0.84, wid: 0.52 },
    { pos: [0.04, -0.32, -0.04], rotY: -1.35, rotX: 0.3, len: 0.92, wid: 0.58 },
    { pos: [-0.05, -0.62, 0.04], rotY: 1.3, rotX: 0.35, len: 0.78, wid: 0.48 },
    { pos: [0.04, -0.82, -0.02], rotY: -2.6, rotX: 0.38, len: 0.72, wid: 0.44 },
  ];

  leafSpecs.forEach((spec, idx) => {
    const lGeo = createLeafGeometry(spec.len, spec.wid, 0.2, 0.045);
    disposables.push(lGeo);
    const lMesh = new THREE.Mesh(lGeo, mainLeafMat);
    lMesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    lMesh.rotation.set(spec.rotX, spec.rotY, 0);
    lMesh.renderOrder = 12 + idx;
    root.add(lMesh);
  });

  const update = (params: FlowerUpdateParams) => {
    const { bloomProgress, drawProgress, visibility, dissolve, glowBoost, elapsed } = params;

    for (let i = 0; i < petalRecords.length; i++) {
      const p = petalRecords[i];
      // Stagger unfolding from central petals outward!
      const delay = p.indexNorm * 0.52;
      const localBloom = THREE.MathUtils.clamp((bloomProgress - delay) / (1.0 - delay), 0, 1);
      const easedBloom = 1 - Math.pow(1 - localBloom, 3);

      const breathe = Math.sin(elapsed * 1.1 + i * 0.4) * 0.015;
      p.pivot.rotation.x = THREE.MathUtils.lerp(p.closedTilt, p.openTilt, easedBloom) + breathe;

      // Progressive outline draw-on slightly staggered per petal
      const petalDraw = THREE.MathUtils.clamp((drawProgress - p.indexNorm * 0.35) / 0.65, 0, 1);
      p.material.uniforms.uTime.value = elapsed;
      p.material.uniforms.uDrawProgress.value = petalDraw;
      p.material.uniforms.uReveal.value = visibility;
      p.material.uniforms.uDissolve.value = dissolve;
      p.material.uniforms.uGlowBoost.value = glowBoost;
    }

    const veinProg = THREE.MathUtils.clamp((drawProgress - 0.15) / 0.85, 0, 1);
    for (let i = 0; i < leafMaterials.length; i++) {
      const m = leafMaterials[i];
      m.uniforms.uTime.value = elapsed;
      m.uniforms.uVeinProgress.value = veinProg;
      m.uniforms.uReveal.value = visibility;
      m.uniforms.uDissolve.value = dissolve;
      m.uniforms.uGlowBoost.value = glowBoost;
    }

    for (let i = 0; i < stemMaterials.length; i++) {
      const m = stemMaterials[i];
      m.uniforms.uTime.value = elapsed;
      m.uniforms.uDrawProgress.value = THREE.MathUtils.clamp(drawProgress * 1.35, 0, 1);
      m.uniforms.uReveal.value = visibility;
      m.uniforms.uDissolve.value = dissolve;
      m.uniforms.uGlowBoost.value = glowBoost;
    }

    for (let i = 0; i < stamenMaterials.length; i++) {
      const m = stamenMaterials[i];
      m.uniforms.uTime.value = elapsed;
      m.uniforms.uDrawProgress.value = THREE.MathUtils.clamp((drawProgress - 0.25) / 0.75, 0, 1);
      m.uniforms.uReveal.value = visibility;
      m.uniforms.uDissolve.value = dissolve;
      m.uniforms.uGlowBoost.value = glowBoost;
    }

    const haloAlpha = 0.48 * visibility * (1.0 - dissolve) * (1.0 + glowBoost * 0.45);
    heroHaloMat.opacity = haloAlpha;
    if (companionHaloMat) companionHaloMat.opacity = haloAlpha * 0.85;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    id: cfg.id,
    group: root,
    focusTarget: new THREE.Vector3(cfg.includeCompanionBloom ? -0.22 : 0, 0.22, 0),
    update,
    dispose,
  };
}
