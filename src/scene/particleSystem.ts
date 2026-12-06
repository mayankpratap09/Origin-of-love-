import * as THREE from 'three';

export interface ParticleState {
  elapsed: number;
  accentColor: THREE.Color;
  /** 0..1 intensity of spiral dissolve vortex */
  dissolveVortex: number;
  /** 0..1 intensity of opening emergence seed particle */
  openingSeed: number;
  /** 0..1 visibility of Night Sunflower starry Milky Way backdrop */
  milkyWayIntensity: number;
  /** 0..1 visibility of golden firefly bokeh (for Night Sunflower & general ambient) */
  fireflyBoost: number;
}

const SPARK_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aColor;

  varying float vAlpha;
  varying vec3 vColor;

  uniform float uTime;
  uniform float uVortex;
  uniform float uPixelRatio;

  void main() {
    vColor = aColor;
    vec3 pos = position;

    // Gentle upward float + organic curl
    float t = uTime * aSpeed + aPhase * 6.2831;
    pos.x += sin(t * 0.9 + pos.y * 1.4) * 0.16;
    pos.z += cos(t * 0.8 + pos.x * 1.4) * 0.16;
    pos.y += mod(uTime * 0.18 * aSpeed + aPhase * 4.0, 3.8) - 1.9;

    // Spiral inward/upward during dissolve transitions
    if (uVortex > 0.001) {
      float angle = uVortex * 5.0 + aPhase * 6.2831;
      float r = mix(length(pos.xz), 0.12, uVortex * 0.85);
      pos.x = cos(angle) * r;
      pos.z = sin(angle) * r;
      pos.y = mix(pos.y, 0.25 + (aPhase - 0.5) * 0.8, uVortex * 0.7);
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * uPixelRatio * (280.0 / max(1.0, -mvPosition.z));

    float twinkle = 0.45 + 0.55 * sin(uTime * 2.2 * aSpeed + aPhase * 12.0);
    vAlpha = twinkle * (0.65 + uVortex * 0.35);
  }
`;

const SPARK_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  uniform vec3 uAccent;
  uniform float uTintMix;
  uniform float uGlobalOpacity;

  void main() {
    vec2 cxy = 2.0 * gl_PointCoord - 1.0;
    float r = dot(cxy, cxy);
    if (r > 1.0) discard;

    float core = exp(-r * 5.2);
    float halo = pow(1.0 - r, 2.2) * 0.55;
    vec3 col = mix(vColor, uAccent, uTintMix);
    gl_FragColor = vec4(col * (1.1 + core * 0.8), (core + halo) * vAlpha * uGlobalOpacity);
  }
`;

export class ShowcaseParticleSystem {
  public readonly group = new THREE.Group();

  private ambientPoints: THREE.Points;
  private ambientMat: THREE.ShaderMaterial;

  private milkyWayPoints: THREE.Points;
  private milkyWayMat: THREE.ShaderMaterial;

  private seedSprite: THREE.Sprite;
  private seedMat: THREE.SpriteMaterial;

  private haloTexture: THREE.CanvasTexture;

  constructor(haloTexture: THREE.CanvasTexture, pixelRatio: number) {
    this.haloTexture = haloTexture;

    // 1. Ambient sparks, pollen & firefly bokeh (180 particles)
    const count = 180;
    const pos = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const goldCol = new THREE.Color(0xffbe3d);
    const roseCol = new THREE.Color(0xff77c8);
    const cyanCol = new THREE.Color(0x52e5ff);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const r = 0.65 + Math.random() * 2.6;
      const theta = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(theta) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 3.2;
      pos[i * 3 + 2] = Math.sin(theta) * r;

      sizes[i] = i % 5 === 0 ? 0.34 + Math.random() * 0.28 : 0.12 + Math.random() * 0.16;
      phases[i] = Math.random();
      speeds[i] = 0.45 + Math.random() * 0.9;

      if (i % 3 === 0) tmpCol.copy(goldCol);
      else if (i % 3 === 1) tmpCol.copy(roseCol);
      else tmpCol.copy(cyanCol);

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    const ambientGeo = new THREE.BufferGeometry();
    ambientGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    ambientGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    ambientGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    ambientGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    ambientGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.ambientMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uVortex: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uAccent: { value: new THREE.Color(0xff66c4) },
        uTintMix: { value: 0.65 },
        uGlobalOpacity: { value: 0.85 },
      },
      vertexShader: SPARK_VERTEX,
      fragmentShader: SPARK_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.ambientPoints = new THREE.Points(ambientGeo, this.ambientMat);
    this.ambientPoints.frustumCulled = false;
    this.group.add(this.ambientPoints);

    // 2. Milky Way & starry night backdrop exclusively for Night Sunflower (Flower 03)
    const starCount = 520;
    const starPos = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    const starPhase = new Float32Array(starCount);
    const starSpeed = new Float32Array(starCount);
    const starColor = new Float32Array(starCount * 3);

    const warmStar = new THREE.Color(0xffe6a3);
    const tealDust = new THREE.Color(0x64dfdf);
    const paleStar = new THREE.Color(0xdbeafe);

    for (let i = 0; i < starCount; i++) {
      // Diagonal Milky Way band behind the sunflower
      const bandT = (Math.random() - 0.5) * 14.0;
      const bandSpread = (Math.random() - 0.5) * (Math.random() < 0.72 ? 1.8 : 6.5);
      const angle = 0.48; // diagonal tilt
      const x = bandT * Math.cos(angle) - bandSpread * Math.sin(angle);
      const y = bandT * Math.sin(angle) + bandSpread * Math.cos(angle) + 0.4;
      const z = -4.2 - Math.random() * 4.5;

      starPos[i * 3] = x;
      starPos[i * 3 + 1] = y;
      starPos[i * 3 + 2] = z;

      starSize[i] = i % 9 === 0 ? 0.42 : 0.1 + Math.random() * 0.16;
      starPhase[i] = Math.random();
      starSpeed[i] = 0.25 + Math.random() * 0.45;

      const pick = Math.random();
      if (pick < 0.4) tmpCol.copy(warmStar);
      else if (pick < 0.72) tmpCol.copy(tealDust);
      else tmpCol.copy(paleStar);

      starColor[i * 3] = tmpCol.r;
      starColor[i * 3 + 1] = tmpCol.g;
      starColor[i * 3 + 2] = tmpCol.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
    starGeo.setAttribute('aSpeed', new THREE.BufferAttribute(starSpeed, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColor, 3));

    this.milkyWayMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uVortex: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uAccent: { value: new THREE.Color(0xffd166) },
        uTintMix: { value: 0.12 },
        uGlobalOpacity: { value: 0.0 },
      },
      vertexShader: SPARK_VERTEX,
      fragmentShader: SPARK_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.milkyWayPoints = new THREE.Points(starGeo, this.milkyWayMat);
    this.milkyWayPoints.frustumCulled = false;
    this.group.add(this.milkyWayPoints);

    // 3. Opening emergence seed particle
    this.seedMat = new THREE.SpriteMaterial({
      map: this.haloTexture,
      color: 0xff80c8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.seedSprite = new THREE.Sprite(this.seedMat);
    this.seedSprite.position.set(0, 0.2, 0);
    this.seedSprite.scale.set(0.4, 0.4, 1);
    this.group.add(this.seedSprite);
  }

  public update(state: ParticleState) {
    this.ambientMat.uniforms.uTime.value = state.elapsed;
    this.ambientMat.uniforms.uVortex.value = state.dissolveVortex;
    (this.ambientMat.uniforms.uAccent.value as THREE.Color).copy(state.accentColor);
    this.ambientMat.uniforms.uTintMix.value = state.fireflyBoost > 0.5 ? 0.35 : 0.72;
    this.ambientMat.uniforms.uGlobalOpacity.value = 0.78 + state.fireflyBoost * 0.25;

    this.milkyWayMat.uniforms.uTime.value = state.elapsed * 0.45;
    this.milkyWayMat.uniforms.uGlobalOpacity.value = state.milkyWayIntensity * 0.88;
    this.milkyWayPoints.visible = state.milkyWayIntensity > 0.01;

    if (state.openingSeed > 0.005) {
      this.seedSprite.visible = true;
      this.seedMat.opacity = state.openingSeed;
      const s = 0.22 + Math.sin(state.elapsed * 6.0) * 0.06 + (1.0 - state.openingSeed) * 0.35;
      this.seedSprite.scale.set(s, s, 1);
    } else {
      this.seedSprite.visible = false;
    }
  }

  public setPixelRatio(pr: number) {
    this.ambientMat.uniforms.uPixelRatio.value = pr;
    this.milkyWayMat.uniforms.uPixelRatio.value = pr;
  }

  public dispose() {
    this.ambientPoints.geometry.dispose();
    this.ambientMat.dispose();
    this.milkyWayPoints.geometry.dispose();
    this.milkyWayMat.dispose();
    this.seedMat.dispose();
  }
}
