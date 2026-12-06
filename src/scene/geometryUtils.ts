import * as THREE from 'three';

export interface RosePetalConfig {
  width: number;
  height: number;
  cupDepth: number;
  tipCurl: number;
  ruffleAmp?: number;
  ruffleFreq?: number;
  notchDepth?: number;
  taperBase?: number;
  segsU?: number;
  segsV?: number;
}

/**
 * Parametric cupped rose/peony petal with exact UV (u: 0..1 width, v: 0..1 base-to-tip)
 * and `aEdgeDist` attribute (0 on the outer petal silhouette, ~0.5 in center)
 * for razor-sharp neon outline rendering.
 */
export function createRosePetalGeometry(cfg: RosePetalConfig): THREE.BufferGeometry {
  const segsU = cfg.segsU ?? 22;
  const segsV = cfg.segsV ?? 26;
  const ruffleAmp = cfg.ruffleAmp ?? 0.025;
  const ruffleFreq = cfg.ruffleFreq ?? 3.0;
  const notchDepth = cfg.notchDepth ?? 0.0;
  const taperBase = cfg.taperBase ?? 0.18;

  const vertCount = (segsU + 1) * (segsV + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const edgeDists = new Float32Array(vertCount);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;
  let edgePtr = 0;

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV; // 0 = base, 1 = tip

    // Botanical rose/peony width profile: narrow base -> rounded broad shoulder -> curved tip
    const widthProfile =
      taperBase +
      (1.0 - taperBase) * Math.sin(Math.pow(v, 0.72) * Math.PI * 0.92);

    // Optional scalloped/notched top edge (great for peonies)
    const tipNotch =
      notchDepth > 0
        ? notchDepth * Math.pow(v, 3.0)
        : 0;

    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU; // 0..1 across width
      const s = u * 2.0 - 1.0; // -1..1 symmetric

      const x = s * cfg.width * 0.5 * widthProfile;

      // Rounded top curve + optional subtle central cleft or ruffle scallop
      const topArch = Math.sqrt(Math.max(0.0, 1.0 - s * s * 0.62));
      const ruffleY =
        notchDepth > 0
          ? Math.sin(s * Math.PI * ruffleFreq) * notchDepth * 0.45 * Math.pow(v, 2.2)
          : 0;
      const y = v * cfg.height * (0.72 + 0.28 * topArch) - tipNotch * (1.0 - Math.abs(s)) + ruffleY;

      // Cupping curvature across U and V, plus recurved outer lip at the tip
      const cupU = (1.0 - s * s) * cfg.cupDepth * Math.sin(v * Math.PI * 0.85);
      const baseArch = Math.sin(v * Math.PI * 0.6) * cfg.cupDepth * 0.35;
      const tipFlip = Math.pow(Math.max(0, v - 0.55) / 0.45, 2.0) * cfg.tipCurl * (0.45 + 0.55 * s * s);
      const ruffleZ = Math.sin(s * Math.PI * ruffleFreq + v * 2.0) * ruffleAmp * Math.pow(v, 1.4);

      const z = cupU + baseArch - tipFlip + ruffleZ;

      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;

      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;

      // Exact normalized distance to the perimeter (left/right edges & top rim)
      const distSide = 1.0 - Math.abs(s);
      const distTop = 1.0 - v;
      const distBottom = v * 2.2 + 0.15;
      edgeDists[edgePtr++] = Math.min(distSide, distTop, distBottom);
    }
  }

  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * (segsU + 1) + iu;
      const b = a + 1;
      const c = (iv + 1) * (segsU + 1) + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aEdgeDist', new THREE.BufferAttribute(edgeDists, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface RibbonPetalConfig {
  length: number;
  width: number;
  curlAngle: number;
  ruffleAmp: number;
  ruffleFreq: number;
  twist?: number;
}

/**
 * Long, thick, ruffled, curling ribbon petal for the Electric Blue Spider Lily.
 */
export function createSpiderLilyPetalGeometry(cfg: RibbonPetalConfig): THREE.BufferGeometry {
  const segsU = 14;
  const segsV = 36;
  const twist = cfg.twist ?? 0.35;

  const vertCount = (segsU + 1) * (segsV + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const edgeDists = new Float32Array(vertCount);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;
  let edgePtr = 0;

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    // Narrow base, swells through mid-ribbon, tapers gracefully to a curled point
    const wProfile = Math.sin(Math.pow(v, 0.6) * Math.PI) * 0.92 + 0.08 * (1.0 - v);

    // S-curve spine arching outward and curling down/back at the tip
    const spineAngle = v * cfg.curlAngle;
    const spineR = v * cfg.length;
    const baseY = Math.sin(v * Math.PI * 0.85) * 0.28 - Math.pow(v, 2.3) * 0.55;
    const baseZ = spineR * (1.0 - 0.22 * v * v) + Math.sin(spineAngle) * 0.16;

    const twistAng = v * twist;
    const cosT = Math.cos(twistAng);
    const sinT = Math.sin(twistAng);

    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const s = u * 2.0 - 1.0;

      const localX = s * cfg.width * 0.5 * wProfile;
      // Central keel/crest + wavy ruffled edges
      const keelY = (1.0 - Math.abs(s)) * 0.032 * (1.0 - v * 0.5);
      const ruffle = Math.sin(v * Math.PI * cfg.ruffleFreq + s * 1.5) * cfg.ruffleAmp * Math.abs(s) * Math.sin(v * Math.PI);

      const rx = localX * cosT - (keelY + ruffle) * sinT;
      const ry = baseY + localX * sinT + (keelY + ruffle) * cosT;

      positions[ptr++] = rx;
      positions[ptr++] = ry;
      positions[ptr++] = baseZ;

      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;

      edgeDists[edgePtr++] = Math.min(1.0 - Math.abs(s), 1.0 - v, v * 2.5 + 0.1);
    }
  }

  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * (segsU + 1) + iu;
      const b = a + 1;
      const c = (iv + 1) * (segsU + 1) + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aEdgeDist', new THREE.BufferAttribute(edgeDists, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Pointed, fluted ray petal for the Golden Night Sunflower.
 */
export function createSunflowerPetalGeometry(length: number, width: number, arch = 0.14): THREE.BufferGeometry {
  const segsU = 12;
  const segsV = 22;

  const vertCount = (segsU + 1) * (segsV + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const edgeDists = new Float32Array(vertCount);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;
  let edgePtr = 0;

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    // Lanceolate pointed silhouette
    const wProfile = Math.sin(Math.pow(v, 0.58) * Math.PI) * (1.0 - Math.pow(v, 3.2) * 0.35);

    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const s = u * 2.0 - 1.0;

      const x = s * width * 0.5 * wProfile;
      const y = v * length;
      // Gentle outward arch + twin longitudinal ridges
      const flute = Math.cos(s * Math.PI * 2.0) * 0.014 * Math.sin(v * Math.PI);
      const z = Math.sin(v * Math.PI * 0.78) * arch - Math.pow(v, 2.1) * arch * 0.75 + flute;

      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;

      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;

      edgeDists[edgePtr++] = Math.min(1.0 - Math.abs(s), (1.0 - v) * 1.4, v * 2.5 + 0.15);
    }
  }

  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * (segsU + 1) + iu;
      const b = a + 1;
      const c = (iv + 1) * (segsU + 1) + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aEdgeDist', new THREE.BufferAttribute(edgeDists, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Botanical serrated leaf geometry for roses, peonies, and sunflower.
 */
export function createLeafGeometry(length: number, width: number, arch = 0.22, serration = 0.05): THREE.BufferGeometry {
  const segsU = 16;
  const segsV = 26;

  const vertCount = (segsU + 1) * (segsV + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const edgeDists = new Float32Array(vertCount);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;
  let edgePtr = 0;

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    const serrate = 1.0 + Math.sin(v * Math.PI * 14.0) * serration * Math.sin(v * Math.PI);
    const wProfile = Math.sin(Math.pow(v, 0.55) * Math.PI) * serrate;

    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const s = u * 2.0 - 1.0;

      const x = s * width * 0.5 * wProfile;
      const z = v * length;
      // Subtle V-fold along midrib + natural downward droop
      const midribFold = Math.abs(s) * 0.045 * Math.sin(v * Math.PI);
      const y = Math.sin(v * Math.PI * 0.7) * arch * 0.45 - Math.pow(v, 1.8) * arch + midribFold;

      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;

      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;

      edgeDists[edgePtr++] = Math.min(1.0 - Math.abs(s), 1.0 - v, v * 2.5 + 0.1);
    }
  }

  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * (segsU + 1) + iu;
      const b = a + 1;
      const c = (iv + 1) * (segsU + 1) + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aEdgeDist', new THREE.BufferAttribute(edgeDists, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3D extruded crescent moon for the center of the Golden Night Sunflower.
 */
export function createCrescentMoonGeometry(outerR = 0.34, innerR = 0.27, offset = 0.14): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const steps = 48;

  // Outer arc from top horn to bottom horn (left side crescent)
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI * 0.62 + (i / steps) * Math.PI * 1.24;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  // Inner cutout arc returning from top to bottom
  const topX = Math.cos(Math.PI * 0.62) * outerR;
  const topY = Math.sin(Math.PI * 0.62) * outerR;
  const botX = Math.cos(-Math.PI * 0.62) * outerR;
  const botY = Math.sin(-Math.PI * 0.62) * outerR;

  const startA = Math.atan2(topY, topX - offset);
  const endA = Math.atan2(botY, botX - offset);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startA + t * (endA - startA);
    const x = offset + Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 4,
    curveSegments: 32,
  });
  geo.center();
  return geo;
}
