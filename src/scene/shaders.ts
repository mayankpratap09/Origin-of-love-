import * as THREE from 'three';

export interface NeonPetalUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uCoreColor: THREE.IUniform<THREE.Color>;
  uMidColor: THREE.IUniform<THREE.Color>;
  uEdgeColor: THREE.IUniform<THREE.Color>;
  uOutlineColor: THREE.IUniform<THREE.Color>;
  uOutlineWidth: THREE.IUniform<number>;
  uOutlineIntensity: THREE.IUniform<number>;
  uHatchDensity: THREE.IUniform<number>;
  uHatchIntensity: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
  uDrawProgress: THREE.IUniform<number>;
  uReveal: THREE.IUniform<number>;
  uDissolve: THREE.IUniform<number>;
  uGlowBoost: THREE.IUniform<number>;
  uFresnelPower: THREE.IUniform<number>;
  uFresnelIntensity: THREE.IUniform<number>;
  uRibCurvature: THREE.IUniform<number>;
  uInnerLayerBoost: THREE.IUniform<number>;
}

export interface NeonPetalOptions {
  coreColor: number;
  midColor: number;
  edgeColor: number;
  outlineColor: number;
  outlineWidth?: number;
  outlineIntensity?: number;
  hatchDensity?: number;
  hatchIntensity?: number;
  opacity?: number;
  fresnelPower?: number;
  fresnelIntensity?: number;
  ribCurvature?: number;
  innerLayerBoost?: number;
}

const PETAL_VERTEX_SHADER = /* glsl */ `
  attribute float aEdgeDist;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  varying float vEdgeDist;

  uniform float uTime;
  uniform float uDissolve;

  // Deterministic pseudo-noise for organic dissolve dispersion
  float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vUv = uv;
    vEdgeDist = aEdgeDist;
    vLocalPos = position;

    vec3 pos = position;

    // Gentle breathing shimmer at petal tip
    float tipWeight = smoothstep(0.3, 1.0, uv.y);
    pos.z += sin(uTime * 1.4 + position.x * 3.5 + uv.y * 4.0) * 0.012 * tipWeight;

    // Spiral particle dispersion during dissolve transition
    if (uDissolve > 0.001) {
      float n = hash13(position * 17.3);
      float angle = uDissolve * 3.8 + n * 6.2831;
      float radialLift = uDissolve * (0.4 + n * 1.1);
      pos.x += cos(angle) * radialLift * 0.35;
      pos.z += sin(angle) * radialLift * 0.35;
      pos.y += uDissolve * (0.35 + n * 0.9);
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vViewPos = -mvPosition.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const PETAL_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  varying float vEdgeDist;

  uniform float uTime;
  uniform vec3 uCoreColor;
  uniform vec3 uMidColor;
  uniform vec3 uEdgeColor;
  uniform vec3 uOutlineColor;
  uniform float uOutlineWidth;
  uniform float uOutlineIntensity;
  uniform float uHatchDensity;
  uniform float uHatchIntensity;
  uniform float uOpacity;
  uniform float uDrawProgress;
  uniform float uReveal;
  uniform float uDissolve;
  uniform float uGlowBoost;
  uniform float uFresnelPower;
  uniform float uFresnelIntensity;
  uniform float uRibCurvature;
  uniform float uInnerLayerBoost;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    if (uReveal <= 0.005 || uDissolve >= 0.995) discard;

    // Dissolve mask with luminous edge spark
    float nVal = noise2(vUv * 11.0 + vec2(0.0, vUv.y * 4.0));
    float dissolveMask = 1.0;
    float dissolveEdge = 0.0;
    if (uDissolve > 0.001) {
      float thresh = uDissolve * 1.15;
      if (nVal < thresh) discard;
      dissolveEdge = smoothstep(thresh + 0.14, thresh, nVal);
    }

    vec3 viewDir = normalize(vViewPos);
    vec3 nrm = normalize(vNormalView);
    if (!gl_FrontFacing) nrm = -nrm;

    float ndotv = clamp(abs(dot(viewDir, nrm)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, uFresnelPower);

    // Three-stop translucent glass color gradient from petal base to tip
    float v = clamp(vUv.y, 0.0, 1.0);
    vec3 baseTint = mix(uCoreColor, uMidColor, smoothstep(0.05, 0.58, v));
    baseTint = mix(baseTint, uEdgeColor, smoothstep(0.55, 0.98, v));

    // Fine parallel etched hatch lines running radially along the petal
    float archOffset = (vUv.x - 0.5) * uRibCurvature * (1.0 - v * 0.4);
    float ribPhase = (vUv.x - 0.5) * uHatchDensity + archOffset * 18.0;
    float fineLines = pow(0.5 + 0.5 * sin(ribPhase * 6.28318), 6.0);
    float microLines = pow(0.5 + 0.5 * sin(ribPhase * 12.56636 + 1.2), 10.0) * 0.55;
    float crossEtch = pow(0.5 + 0.5 * sin((v * 24.0 + abs(vUv.x - 0.5) * 6.0) * 6.28318), 8.0) * 0.25;
    float hatchPattern = (fineLines + microLines + crossEtch) * smoothstep(0.02, 0.22, v) * smoothstep(1.0, 0.85, vEdgeDist);

    // Progressive outline draw-on from base up both edges to tip
    float perimeterCoord = v * 0.9 + abs(vUv.x - 0.5) * 0.2;
    float drawMask = smoothstep(uDrawProgress + 0.08, uDrawProgress - 0.12, perimeterCoord);

    // Crisp luminous neon outline right on the petal edge (vEdgeDist == 0 at perimeter)
    float outerRim = 1.0 - smoothstep(0.0, uOutlineWidth, vEdgeDist);
    float softHaloRim = 1.0 - smoothstep(0.0, uOutlineWidth * 3.6, vEdgeDist);
    float outlineMask = (outerRim * 1.15 + softHaloRim * 0.42) * drawMask;

    // Glass surface specular sheen + subsurface glow
    vec3 glassColor = baseTint * (0.48 + 0.52 * uInnerLayerBoost);
    glassColor += uMidColor * fresnel * uFresnelIntensity;
    glassColor += mix(uMidColor, uOutlineColor, 0.6) * hatchPattern * uHatchIntensity * (0.35 + 0.65 * drawMask);

    // Add intense neon rim and soft internal edge halo
    float boost = 1.0 + uGlowBoost * 0.65;
    glassColor += uOutlineColor * outlineMask * uOutlineIntensity * boost;
    glassColor += vec3(1.0, 0.96, 0.98) * outerRim * 0.55 * drawMask * boost;

    // Spark edge when dissolving
    glassColor += uOutlineColor * dissolveEdge * 2.4;

    // Progressive appearance: outlines appear first, then translucent glass fills in
    float bodyReveal = smoothstep(0.2, 0.85, uReveal);
    float outlineReveal = smoothstep(0.0, 0.45, uReveal);

    float alpha = clamp(
      (uOpacity * (0.45 + 0.55 * fresnel) * bodyReveal) +
      (outlineMask * 0.85 * outlineReveal) +
      (hatchPattern * 0.22 * bodyReveal),
      0.0,
      0.96
    );

    gl_FragColor = vec4(glassColor * (outlineReveal * 0.35 + bodyReveal * 0.65), alpha);
  }
`;

export function createNeonPetalMaterial(options: NeonPetalOptions): THREE.ShaderMaterial {
  const uniforms: NeonPetalUniforms = {
    uTime: { value: 0 },
    uCoreColor: { value: new THREE.Color(options.coreColor) },
    uMidColor: { value: new THREE.Color(options.midColor) },
    uEdgeColor: { value: new THREE.Color(options.edgeColor) },
    uOutlineColor: { value: new THREE.Color(options.outlineColor) },
    uOutlineWidth: { value: options.outlineWidth ?? 0.055 },
    uOutlineIntensity: { value: options.outlineIntensity ?? 1.75 },
    uHatchDensity: { value: options.hatchDensity ?? 34.0 },
    uHatchIntensity: { value: options.hatchIntensity ?? 0.72 },
    uOpacity: { value: options.opacity ?? 0.58 },
    uDrawProgress: { value: 1.0 },
    uReveal: { value: 1.0 },
    uDissolve: { value: 0.0 },
    uGlowBoost: { value: 0.0 },
    uFresnelPower: { value: options.fresnelPower ?? 2.2 },
    uFresnelIntensity: { value: options.fresnelIntensity ?? 1.15 },
    uRibCurvature: { value: options.ribCurvature ?? 0.35 },
    uInnerLayerBoost: { value: options.innerLayerBoost ?? 1.0 },
  };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: PETAL_VERTEX_SHADER,
    fragmentShader: PETAL_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
}

export interface NeonLeafOptions {
  baseColor: number;
  tipColor: number;
  veinColor: number;
  outlineColor: number;
  veinDensity?: number;
  outlineWidth?: number;
}

const LEAF_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  varying float vEdgeDist;

  uniform float uTime;
  uniform vec3 uBaseColor;
  uniform vec3 uTipColor;
  uniform vec3 uVeinColor;
  uniform vec3 uOutlineColor;
  uniform float uVeinDensity;
  uniform float uOutlineWidth;
  uniform float uVeinProgress;
  uniform float uReveal;
  uniform float uDissolve;
  uniform float uGlowBoost;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    if (uReveal <= 0.005 || uDissolve >= 0.995) discard;

    float nVal = noise2(vUv * 12.0);
    float dissolveEdge = 0.0;
    if (uDissolve > 0.001) {
      float thresh = uDissolve * 1.15;
      if (nVal < thresh) discard;
      dissolveEdge = smoothstep(thresh + 0.14, thresh, nVal);
    }

    vec3 viewDir = normalize(vViewPos);
    vec3 nrm = normalize(vNormalView);
    if (!gl_FrontFacing) nrm = -nrm;
    float fresnel = pow(1.0 - clamp(abs(dot(viewDir, nrm)), 0.0, 1.0), 2.4);

    float v = clamp(vUv.y, 0.0, 1.0);
    float centerDist = abs(vUv.x - 0.5) * 2.0; // 0 at midrib, 1 at margin

    // Central midrib vein
    float midrib = exp(-centerDist * 28.0) * (1.0 - smoothstep(0.92, 1.0, v));

    // Primary angled pinnate veins curving outward toward tip
    float veinCoord = v * uVeinDensity - centerDist * 3.8;
    float primaryVeins = pow(0.5 + 0.5 * cos(veinCoord * 6.28318), 14.0);
    // Secondary dense fine venation
    float fineVeins = pow(0.5 + 0.5 * cos((veinCoord * 2.5 + centerDist * 1.2) * 6.28318), 16.0) * 0.55;
    float veinPattern = (primaryVeins + fineVeins) * smoothstep(0.02, 0.12, centerDist) * smoothstep(1.0, 0.08, vEdgeDist);

    // Light fills veins progressively from base to tip
    float veinFill = smoothstep(uVeinProgress + 0.06, uVeinProgress - 0.14, v * 0.88 + centerDist * 0.12);

    // Glowing neon outline along serrated leaf edge
    float edgeRim = 1.0 - smoothstep(0.0, uOutlineWidth, vEdgeDist);
    float edgeHalo = 1.0 - smoothstep(0.0, uOutlineWidth * 3.0, vEdgeDist);

    vec3 bodyCol = mix(uBaseColor, uTipColor, v * 0.75 + fresnel * 0.35);
    float boost = 1.0 + uGlowBoost * 0.55;

    vec3 finalCol = bodyCol * 0.65;
    finalCol += uTipColor * fresnel * 0.45;
    finalCol += uVeinColor * (midrib * 1.45 + veinPattern * 1.15) * veinFill * boost;
    finalCol += uOutlineColor * (edgeRim * 1.55 + edgeHalo * 0.4) * veinFill * boost;
    finalCol += uOutlineColor * dissolveEdge * 2.2;

    float alpha = clamp((0.68 + edgeRim * 0.3) * smoothstep(0.0, 0.4, uReveal), 0.0, 0.96);
    gl_FragColor = vec4(finalCol, alpha);
  }
`;

export function createNeonLeafMaterial(options: NeonLeafOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(options.baseColor) },
      uTipColor: { value: new THREE.Color(options.tipColor) },
      uVeinColor: { value: new THREE.Color(options.veinColor) },
      uOutlineColor: { value: new THREE.Color(options.outlineColor) },
      uVeinDensity: { value: options.veinDensity ?? 16.0 },
      uOutlineWidth: { value: options.outlineWidth ?? 0.055 },
      uVeinProgress: { value: 1.0 },
      uReveal: { value: 1.0 },
      uDissolve: { value: 0.0 },
      uGlowBoost: { value: 0.0 },
    },
    vertexShader: PETAL_VERTEX_SHADER,
    fragmentShader: LEAF_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

const FILAMENT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  uniform float uTime;
  uniform float uDissolve;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float tip = smoothstep(0.2, 1.0, uv.x);
    pos.y += sin(uTime * 1.6 + position.x * 2.5 + position.z * 2.5) * 0.015 * tip;

    if (uDissolve > 0.001) {
      pos.y += uDissolve * (0.4 + uv.x * 0.8);
      pos.x += sin(uv.x * 8.0 + uDissolve * 4.0) * uDissolve * 0.3;
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FILAMENT_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  uniform vec3 uBaseColor;
  uniform vec3 uTipColor;
  uniform float uDrawProgress;
  uniform float uReveal;
  uniform float uDissolve;
  uniform float uGlowBoost;

  void main() {
    if (uReveal <= 0.005 || uDissolve >= 0.995) discard;
    if (vUv.x > uDrawProgress) discard;

    float fadeTip = smoothstep(uDrawProgress, max(0.0, uDrawProgress - 0.08), vUv.x);
    vec3 col = mix(uBaseColor, uTipColor, smoothstep(0.15, 0.95, vUv.x));
    float headGlow = smoothstep(max(0.0, uDrawProgress - 0.09), uDrawProgress, vUv.x) * (1.0 - step(0.99, uDrawProgress));

    vec3 viewDir = normalize(vViewPos);
    vec3 nrm = normalize(vNormalView);
    float core = 0.55 + 0.45 * abs(dot(viewDir, nrm));
    float boost = 1.0 + uGlowBoost * 0.6;

    vec3 outCol = col * (1.15 + core * 0.65) * boost + vec3(1.0) * headGlow * 1.4;
    float alpha = (1.0 - uDissolve) * fadeTip * smoothstep(0.0, 0.3, uReveal);
    gl_FragColor = vec4(outCol, clamp(alpha, 0.0, 1.0));
  }
`;

export function createFilamentMaterial(baseColor: number, tipColor: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(baseColor) },
      uTipColor: { value: new THREE.Color(tipColor) },
      uDrawProgress: { value: 1.0 },
      uReveal: { value: 1.0 },
      uDissolve: { value: 0.0 },
      uGlowBoost: { value: 0.0 },
    },
    vertexShader: FILAMENT_VERTEX_SHADER,
    fragmentShader: FILAMENT_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function createHaloTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
