import * as THREE from 'three';
import { createSpiderLilyPetalGeometry } from '../geometryUtils';
import { createFilamentMaterial, createNeonPetalMaterial } from '../shaders';
import { FlowerInstance, FlowerUpdateParams } from '../types';

interface LilyPetalRecord {
  pivot: THREE.Group;
  material: THREE.ShaderMaterial;
  closedPitch: number;
  openPitch: number;
  indexNorm: number;
}

interface LilyFilamentRecord {
  material: THREE.ShaderMaterial;
  beadMesh: THREE.Mesh;
  beadMat: THREE.MeshBasicMaterial;
  sparkBasePos: THREE.Vector3;
  indexNorm: number;
}

interface DewdropRecord {
  mesh: THREE.Mesh;
  baseScale: number;
  phase: number;
}

export function createBlueSpiderLily(haloTexture: THREE.CanvasTexture): FlowerInstance {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const petalRecords: LilyPetalRecord[] = [];
  const filamentRecords: LilyFilamentRecord[] = [];
  const dewdropRecords: DewdropRecord[] = [];
  const stemMaterials: THREE.ShaderMaterial[] = [];
  const haloMats: THREE.SpriteMaterial[] = [];

  const dewGeo = new THREE.SphereGeometry(0.026, 12, 12);
  const dewMat = new THREE.MeshPhysicalMaterial({
    color: 0xc8f6ff,
    emissive: 0x1688ff,
    emissiveIntensity: 0.55,
    roughness: 0.05,
    metalness: 0.0,
    transparent: true,
    opacity: 0.85,
    clearcoat: 1.0,
  });
  const beadGeo = new THREE.SphereGeometry(0.025, 10, 10);
  disposables.push(dewGeo, dewMat, beadGeo);

  // Orange-gold sparks floating off the filament tips (110 sparks dedicated to the spider lily)
  const sparkCount = 110;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkSeeds: { origin: THREE.Vector3; speed: number; phase: number }[] = [];

  const sparkGeo = new THREE.BufferGeometry();
  const sparkMat = new THREE.PointsMaterial({
    map: haloTexture,
    color: 0xffae34,
    size: 0.14,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  disposables.push(sparkGeo, sparkMat);

  const buildSingleLilyBloom = (
    offset: THREE.Vector3,
    scale: number,
    rot: THREE.Euler,
    petalCount: number,
    filamentCount: number,
  ) => {
    const bloom = new THREE.Group();
    bloom.position.copy(offset);
    bloom.scale.setScalar(scale);
    bloom.rotation.copy(rot);
    root.add(bloom);

    // Core cyan-blue halo
    const haloMat = new THREE.SpriteMaterial({
      map: haloTexture,
      color: 0x00b4ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0, 0.15, 0);
    halo.scale.set(2.5, 2.5, 1);
    bloom.add(halo);
    haloMats.push(haloMat);
    disposables.push(haloMat);

    // Thick, ruffled, curling ribbon petals in electric blue with bright cyan edge streaks
    for (let i = 0; i < petalCount; i++) {
      const t = i / petalCount;
      const angle = t * Math.PI * 2 + (i % 2) * 0.18;
      const layer = i % 2;

      const pGeo = createSpiderLilyPetalGeometry({
        length: 0.92 + layer * 0.16,
        width: 0.17 + (i % 3) * 0.02,
        curlAngle: 1.55 + (i % 2) * 0.35,
        ruffleAmp: 0.042,
        ruffleFreq: 5.5,
        twist: (i % 2 === 0 ? 1 : -1) * 0.42,
      });
      disposables.push(pGeo);

      const pMat = createNeonPetalMaterial({
        coreColor: 0x0524a8, // Deep electric cobalt
        midColor: 0x1668ff, // Electric blue
        edgeColor: 0x70f8ff, // Bright cyan streaks
        outlineColor: 0x00f6ff, // Neon cyan edge highlight
        outlineWidth: 0.085,
        outlineIntensity: 2.15,
        hatchDensity: 18, // Longitudinal highlight streaks along curl
        hatchIntensity: 0.95,
        opacity: 0.68,
        fresnelPower: 1.8,
        fresnelIntensity: 1.35,
        ribCurvature: 0.1,
      });
      disposables.push(pMat);

      const pivot = new THREE.Group();
      pivot.rotation.y = angle;
      const mesh = new THREE.Mesh(pGeo, pMat);
      mesh.renderOrder = 25 + i;
      pivot.add(mesh);
      bloom.add(pivot);

      // Dewdrops perched along the curved ribbon petals
      if (i % 2 === 0) {
        const drop = new THREE.Mesh(dewGeo, dewMat);
        drop.position.set(0.02, 0.16, 0.45 + (i % 3) * 0.14);
        pivot.add(drop);
        dewdropRecords.push({ mesh: drop, baseScale: 0.9 + (i % 2) * 0.35, phase: i * 0.8 });
      }

      petalRecords.push({
        pivot,
        material: pMat,
        closedPitch: -0.95, // Folded upward before blooming
        openPitch: -0.1 + layer * 0.18,
        indexNorm: i / petalCount,
      });
    }

    // Long, ultra-thin radiating filaments curling outward with glowing gold beads at the tips
    for (let f = 0; f < filamentCount; f++) {
      const t = f / filamentCount;
      const angle = t * Math.PI * 2 + 0.11;
      const reach = 1.48 + (f % 3) * 0.24;
      const arcUp = 0.55 + (f % 4) * 0.15;
      const curlUp = 0.26 + (f % 2) * 0.12;

      const dirX = Math.cos(angle);
      const dirZ = Math.sin(angle);

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dirX * 0.04, 0.05, dirZ * 0.04),
        new THREE.Vector3(dirX * reach * 0.35, arcUp * 0.72, dirZ * reach * 0.35),
        new THREE.Vector3(dirX * reach * 0.72, arcUp * 0.48, dirZ * reach * 0.72),
        new THREE.Vector3(dirX * reach * 0.96, arcUp * 0.2, dirZ * reach * 0.96),
        new THREE.Vector3(dirX * (reach + 0.04), arcUp * 0.2 + curlUp, dirZ * (reach + 0.04)),
      ]);

      const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.0068, 6, false);
      const fMat = createFilamentMaterial(0x0088ff, 0x99f6ff);
      const tubeMesh = new THREE.Mesh(tubeGeo, fMat);
      tubeMesh.renderOrder = 40;
      bloom.add(tubeMesh);
      disposables.push(tubeGeo, fMat);

      const tipLocal = curve.getPoint(1);
      const beadMat = new THREE.MeshBasicMaterial({ color: 0xffcc4d });
      const beadMesh = new THREE.Mesh(beadGeo, beadMat);
      beadMesh.position.copy(tipLocal);
      bloom.add(beadMesh);
      disposables.push(beadMat);

      // Dewdrop sitting midway along select filaments
      if (f % 3 === 0) {
        const midPt = curve.getPoint(0.55);
        const drop = new THREE.Mesh(dewGeo, dewMat);
        drop.position.copy(midPt);
        bloom.add(drop);
        dewdropRecords.push({ mesh: drop, baseScale: 0.72, phase: f * 1.1 });
      }

      // Register world-space origin for floating orange-gold sparks
      const worldOrigin = tipLocal.clone().multiplyScalar(scale).applyEuler(rot).add(offset);
      for (let s = 0; s < 3; s++) {
        if (sparkSeeds.length < sparkCount) {
          sparkSeeds.push({
            origin: worldOrigin.clone(),
            speed: 0.4 + Math.random() * 0.7,
            phase: Math.random() * Math.PI * 2,
          });
        }
      }

      filamentRecords.push({
        material: fMat,
        beadMesh,
        beadMat,
        sparkBasePos: worldOrigin,
        indexNorm: t,
      });
    }
  };

  // Cluster of 3 blooms on one graceful stem (matching image 1)
  buildSingleLilyBloom(new THREE.Vector3(0.05, 0.42, 0.02), 1.0, new THREE.Euler(0.18, 0.1, -0.05), 10, 20);
  buildSingleLilyBloom(new THREE.Vector3(-0.68, -0.14, 0.24), 0.78, new THREE.Euler(0.32, 0.65, 0.28), 8, 14);
  buildSingleLilyBloom(new THREE.Vector3(0.62, -0.34, -0.16), 0.72, new THREE.Euler(0.28, -0.75, -0.25), 8, 12);

  // Fill remaining spark seeds around the cluster
  while (sparkSeeds.length < sparkCount) {
    sparkSeeds.push({
      origin: new THREE.Vector3(
        (Math.random() - 0.5) * 2.2,
        (Math.random() - 0.3) * 1.6,
        (Math.random() - 0.5) * 1.8,
      ),
      speed: 0.35 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
    });
  }

  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparksPoints = new THREE.Points(sparkGeo, sparkMat);
  sparksPoints.frustumCulled = false;
  root.add(sparksPoints);

  // Main curving stem + companion pedicels
  const stemMat = createFilamentMaterial(0x061b66, 0x00d8ff);
  stemMaterials.push(stemMat);
  disposables.push(stemMat);

  const mainStemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.42, 0.02),
    new THREE.Vector3(-0.08, -0.25, 0.04),
    new THREE.Vector3(0.04, -1.05, -0.02),
    new THREE.Vector3(0.0, -1.85, 0.0),
  ]);
  const branchL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.06, -0.45, 0.03),
    new THREE.Vector3(-0.36, -0.32, 0.15),
    new THREE.Vector3(-0.68, -0.14, 0.24),
  ]);
  const branchR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, -0.62, 0.01),
    new THREE.Vector3(0.32, -0.5, -0.08),
    new THREE.Vector3(0.62, -0.34, -0.16),
  ]);

  [mainStemCurve, branchL, branchR].forEach((curve, idx) => {
    const g = new THREE.TubeGeometry(curve, 24, idx === 0 ? 0.03 : 0.02, 8, false);
    const m = new THREE.Mesh(g, stemMat);
    m.renderOrder = 6;
    root.add(m);
    disposables.push(g);
  });

  const update = (params: FlowerUpdateParams) => {
    const { bloomProgress, drawProgress, visibility, dissolve, glowBoost, elapsed } = params;

    for (let i = 0; i < petalRecords.length; i++) {
      const p = petalRecords[i];
      const delay = p.indexNorm * 0.35;
      const localBloom = THREE.MathUtils.clamp((bloomProgress - delay) / (1.0 - delay), 0, 1);
      const eased = 1 - Math.pow(1 - localBloom, 3);
      const sway = Math.sin(elapsed * 1.2 + i * 0.7) * 0.022;

      p.pivot.rotation.x = THREE.MathUtils.lerp(p.closedPitch, p.openPitch, eased) + sway;

      p.material.uniforms.uTime.value = elapsed;
      p.material.uniforms.uDrawProgress.value = THREE.MathUtils.clamp((drawProgress - p.indexNorm * 0.2) / 0.8, 0, 1);
      p.material.uniforms.uReveal.value = visibility;
      p.material.uniforms.uDissolve.value = dissolve;
      p.material.uniforms.uGlowBoost.value = glowBoost;
    }

    // Filaments extend outward & uncurl progressively, then gold beads light up
    const filDraw = THREE.MathUtils.clamp((drawProgress - 0.18) / 0.82, 0, 1);
    for (let i = 0; i < filamentRecords.length; i++) {
      const f = filamentRecords[i];
      const localDraw = THREE.MathUtils.clamp((filDraw - f.indexNorm * 0.18) / 0.82, 0, 1);
      f.material.uniforms.uTime.value = elapsed;
      f.material.uniforms.uDrawProgress.value = localDraw;
      f.material.uniforms.uReveal.value = visibility;
      f.material.uniforms.uDissolve.value = dissolve;
      f.material.uniforms.uGlowBoost.value = glowBoost;

      const beadActive = localDraw > 0.92 && visibility > 0.25 && dissolve < 0.85;
      f.beadMesh.visible = beadActive;
      const pulse = 0.88 + 0.22 * Math.sin(elapsed * 3.0 + i);
      f.beadMesh.scale.setScalar((1.0 - dissolve) * pulse * (1.0 + glowBoost * 0.35));
    }

    // Dewdrops glisten gently
    const dewVis = visibility * (1.0 - dissolve);
    dewMat.opacity = 0.82 * dewVis;
    for (let i = 0; i < dewdropRecords.length; i++) {
      const d = dewdropRecords[i];
      d.mesh.visible = dewVis > 0.15;
      const shimmer = 0.92 + 0.12 * Math.sin(elapsed * 2.2 + d.phase);
      d.mesh.scale.setScalar(d.baseScale * shimmer * THREE.MathUtils.smoothstep(bloomProgress, 0.3, 0.85));
    }

    // Floating orange-gold sparks drifting off the filament tips
    const posAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sparkCount; i++) {
      const s = sparkSeeds[i];
      const cycle = ((elapsed * s.speed * 0.38 + s.phase) % 1 + 1) % 1;
      const driftY = cycle * 0.72;
      const driftX = Math.sin(elapsed * 1.4 + s.phase) * 0.14;
      const driftZ = Math.cos(elapsed * 1.2 + s.phase) * 0.14;
      posAttr.setXYZ(i, s.origin.x + driftX, s.origin.y + driftY, s.origin.z + driftZ);
    }
    posAttr.needsUpdate = true;
    sparkMat.opacity = 0.88 * visibility * (1.0 - dissolve) * THREE.MathUtils.smoothstep(drawProgress, 0.45, 0.95);

    for (let i = 0; i < stemMaterials.length; i++) {
      stemMaterials[i].uniforms.uTime.value = elapsed;
      stemMaterials[i].uniforms.uDrawProgress.value = THREE.MathUtils.clamp(drawProgress * 1.4, 0, 1);
      stemMaterials[i].uniforms.uReveal.value = visibility;
      stemMaterials[i].uniforms.uDissolve.value = dissolve;
      stemMaterials[i].uniforms.uGlowBoost.value = glowBoost;
    }

    for (let i = 0; i < haloMats.length; i++) {
      haloMats[i].opacity = 0.52 * visibility * (1.0 - dissolve) * (1.0 + glowBoost * 0.4);
    }
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    id: 'blue-spider-lily',
    group: root,
    focusTarget: new THREE.Vector3(0, 0.18, 0),
    update,
    dispose,
  };
}
