import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createBlueMagentaRose } from './flowers/blueMagentaRose';
import { createBlueSpiderLily } from './flowers/blueSpiderLily';
import { createNightSunflower } from './flowers/nightSunflower';
import { createPinkNeonRose } from './flowers/pinkNeonRose';
import { createPinkPeachPeonies } from './flowers/pinkPeachPeonies';
import { createRedCoralRose } from './flowers/redCoralRose';
import { ShowcaseParticleSystem } from './particleSystem';
import { createHaloTexture } from './shaders';
import { FLOWER_CHAPTERS, FlowerInstance, TOTAL_SHOWCASE_DURATION } from './types';

export type CameraMode = 'cinema' | 'free';

export interface EngineCallbacks {
  onTimelineUpdate: (timeSec: number, chapterIndex: number) => void;
  onCameraModeChange: (mode: CameraMode) => void;
  onContextLostChange: (lost: boolean) => void;
}

function detectSoftwareGl(): boolean {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class ShowcaseEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private haloTexture: THREE.CanvasTexture;
  private flowers: FlowerInstance[] = [];
  private particleSystem: ShowcaseParticleSystem;

  private keyLight: THREE.PointLight;
  private rimLight: THREE.PointLight;
  private fadeOverlayMat: THREE.MeshBasicMaterial;
  private fadeQuad: THREE.Mesh;

  // Playback state
  private currentTime = 0; // 0..84s
  private elapsed = 0; // continuous clock for ambient shimmer
  private isPlaying = true;
  private playbackSpeed = 1.0;
  private cameraMode: CameraMode = 'cinema';
  private bloomIntensity = 1.0;

  // Loop & lifecycle
  private frameId = 0;
  private lastNow = performance.now();
  private disposed = false;
  private lastReportedTenths = -1;
  private lastReportedChapter = -1;

  // Pre-allocated zero-GC math objects
  private readonly _camDesiredPos = new THREE.Vector3();
  private readonly _camDesiredTarget = new THREE.Vector3();
  private readonly _accentColor = new THREE.Color();

  private handleResizeBound: () => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const pixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // Enables crisp frame capture export
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);

    // Studio environment reflection map for translucent glass & dewdrops
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    this.camera.position.set(0.15, 0.85, 3.6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 1.2;
    this.controls.maxDistance = 7.5;
    this.controls.enablePan = true;
    this.controls.target.set(0, 0.22, 0);

    // Switch gracefully to free orbit when the user grabs the canvas
    this.controls.addEventListener('start', () => {
      if (this.cameraMode !== 'free') {
        this.cameraMode = 'free';
        this.callbacks.onCameraModeChange('free');
      }
    });

    // Subtle colored luminescence lighting originating from the flowers themselves
    const hemi = new THREE.HemisphereLight(0xd8e8ff, 0x050508, 0.35);
    this.scene.add(hemi);

    this.keyLight = new THREE.PointLight(0xff4da6, 2.2, 10, 1.4);
    this.keyLight.position.set(0.6, 1.2, 1.5);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.PointLight(0x38bdf8, 1.4, 12, 1.4);
    this.rimLight.position.set(-1.4, 0.8, -1.8);
    this.scene.add(this.rimLight);

    this.haloTexture = createHaloTexture();

    // Instantiate all 6 species individually; only the active flower is visible
    this.flowers = [
      createPinkNeonRose(this.haloTexture),
      createBlueSpiderLily(this.haloTexture),
      createNightSunflower(this.haloTexture),
      createRedCoralRose(this.haloTexture),
      createPinkPeachPeonies(this.haloTexture),
      createBlueMagentaRose(this.haloTexture),
    ];

    this.flowers.forEach((f, idx) => {
      f.group.visible = idx === 0;
      this.scene.add(f.group);
    });

    this.particleSystem = new ShowcaseParticleSystem(this.haloTexture, pixelRatio);
    this.scene.add(this.particleSystem.group);

    // Camera-attached fade-to-black screen quad for opening/finale fade
    const quadGeo = new THREE.PlaneGeometry(20, 20);
    this.fadeOverlayMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    this.fadeQuad = new THREE.Mesh(quadGeo, this.fadeOverlayMat);
    this.fadeQuad.position.set(0, 0, -0.5);
    this.fadeQuad.renderOrder = 9999;
    this.camera.add(this.fadeQuad);
    this.scene.add(this.camera);

    // Post-processing bloom on hardware GPUs
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setSize(width, height);
      this.composer.setPixelRatio(pixelRatio);

      const renderPass = new RenderPass(this.scene, this.camera);
      this.composer.addPass(renderPass);

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.78, // strength
        0.55, // radius
        0.24, // threshold so neon edges & hatch lines glow richly without blowing out
      );
      this.composer.addPass(this.bloomPass);

      const outputPass = new OutputPass();
      this.composer.addPass(outputPass);

      this.renderer.compile(this.scene, this.camera);
    }

    this.handleResizeBound = this.onResize.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLostChange(true);
    };
    this.handleContextRestoredBound = () => {
      this.callbacks.onContextLostChange(false);
    };

    window.addEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    // Jump slightly past black opening seed so initial frame immediately reveals luminous emerging Pink Neon Rose if paused or on first paint
    this.currentTime = 1.6;
    this.tick();
  }

  public setPlaying(playing: boolean) {
    this.isPlaying = playing;
    this.lastNow = performance.now();
  }

  public setSpeed(speed: number) {
    this.playbackSpeed = speed;
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.callbacks.onCameraModeChange(mode);
  }

  public setBloomIntensity(val: number) {
    this.bloomIntensity = val;
    if (this.bloomPass) {
      this.bloomPass.strength = 0.78 * val;
    }
  }

  public seekToTime(timeSec: number) {
    this.currentTime = THREE.MathUtils.clamp(timeSec, 0, TOTAL_SHOWCASE_DURATION - 0.01);
  }

  public jumpToChapter(index: number) {
    const ch = FLOWER_CHAPTERS[index];
    if (!ch) return;
    // Start slightly into bloom emergence for immediate clarity when clicking a chapter
    this.currentTime = ch.startTime + (index === 0 ? 1.5 : 0.85);
  }

  public captureHighResFrame(): string {
    const prevWidth = this.container.clientWidth || window.innerWidth;
    const prevHeight = this.container.clientHeight || window.innerHeight;
    const prevPR = this.renderer.getPixelRatio();

    // Render at crisp 16:9 UHD (3840x2160) on GPU or current res on software WebGL
    const exportW = this.isSoftwareGl ? prevWidth : 3840;
    const exportH = this.isSoftwareGl ? prevHeight : 2160;

    if (!this.isSoftwareGl) {
      this.camera.aspect = exportW / exportH;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(exportW, exportH, false);
      if (this.composer) {
        this.composer.setPixelRatio(1);
        this.composer.setSize(exportW, exportH);
        this.bloomPass?.resolution.set(exportW, exportH);
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    const dataUrl = this.renderer.domElement.toDataURL('image/png');

    if (!this.isSoftwareGl) {
      this.camera.aspect = prevWidth / prevHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(prevPR);
      this.renderer.setSize(prevWidth, prevHeight, false);
      if (this.composer) {
        this.composer.setPixelRatio(prevPR);
        this.composer.setSize(prevWidth, prevHeight);
        this.bloomPass?.resolution.set(prevWidth, prevHeight);
      }
    }

    return dataUrl;
  }

  private onResize() {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const pr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(width, height);
    this.particleSystem.setPixelRatio(pr);

    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(width, height);
      this.bloomPass?.resolution.set(width, height);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateChoreography(delta: number) {
    if (this.isPlaying) {
      this.currentTime += delta * this.playbackSpeed;
      if (this.currentTime >= TOTAL_SHOWCASE_DURATION) {
        this.currentTime = 0; // Seamless loop back to opening black screen
      }
    }

    // Determine active chapter (0..5)
    let activeIdx = 0;
    for (let i = 0; i < FLOWER_CHAPTERS.length; i++) {
      if (this.currentTime >= FLOWER_CHAPTERS[i].startTime && this.currentTime < FLOWER_CHAPTERS[i].endTime) {
        activeIdx = i;
        break;
      }
    }

    const chapter = FLOWER_CHAPTERS[activeIdx];
    const chapterDur = chapter.endTime - chapter.startTime; // 14s
    const localSec = this.currentTime - chapter.startTime;
    const localNorm = THREE.MathUtils.clamp(localSec / chapterDur, 0, 1);

    // Opening (0.0s..1.1s of chapter 0): tiny glowing particle appears from pure black
    let openingSeed = 0;
    if (activeIdx === 0 && localSec < 1.8) {
      openingSeed = Math.sin(THREE.MathUtils.clamp(localSec / 1.8, 0, 1) * Math.PI);
    } else if (activeIdx > 0 && localSec < 0.7) {
      openingSeed = Math.sin(THREE.MathUtils.clamp(localSec / 0.7, 0, 1) * Math.PI) * 0.7;
    }

    // Reveal / Outline draw-on / Bloom unfolding / Spiral Dissolve curve within the 14s chapter
    const emergenceStart = activeIdx === 0 ? 0.65 : 0.15;
    const visibility = THREE.MathUtils.smoothstep(localSec, emergenceStart, emergenceStart + 1.4);
    const drawProgress = THREE.MathUtils.smoothstep(localSec, emergenceStart + 0.1, 6.2);
    const bloomProgress = THREE.MathUtils.smoothstep(localSec, emergenceStart + 0.4, 7.6);

    // Transition dissolve into spiraling particles at end of chapters 0..4; finale glow + fade to black in chapter 5
    let dissolve = 0;
    let fadeOutBlack = 0;
    let glowBoost = 0;

    if (activeIdx < 5) {
      dissolve = THREE.MathUtils.smoothstep(localSec, 11.9, 13.75);
      // Brief dip to complete black right at chapter boundary
      fadeOutBlack =
        THREE.MathUtils.smoothstep(localSec, 13.55, 13.95) *
        (1.0 - THREE.MathUtils.smoothstep(localSec, 13.95, 14.0));
    } else {
      // Finale: gradually illuminate every petal & internal structure to max intensity, then fade to black
      glowBoost = THREE.MathUtils.smoothstep(localSec, 8.5, 12.2) * 1.15;
      fadeOutBlack = THREE.MathUtils.smoothstep(localSec, 12.6, 13.95);
    }

    // Opening fade from pure black at t = 0..0.45s
    const openingBlack = activeIdx === 0 ? 1.0 - THREE.MathUtils.smoothstep(localSec, 0.0, 0.45) : 0;
    this.fadeOverlayMat.opacity = Math.max(openingBlack, fadeOutBlack);
    this.fadeQuad.visible = this.fadeOverlayMat.opacity > 0.005;

    // Update active flower and hide others strictly (one flower at a time!)
    for (let i = 0; i < this.flowers.length; i++) {
      const f = this.flowers[i];
      const isActive = i === activeIdx;
      f.group.visible = isActive && visibility > 0.005;
      if (isActive) {
        f.update({
          localProgress: localNorm,
          bloomProgress,
          drawProgress,
          visibility,
          dissolve,
          glowBoost,
          elapsed: this.elapsed,
        });
      }
    }

    // Update colored glow lighting to match the active flower
    this._accentColor.set(chapter.accentHex);
    this.keyLight.color.copy(this._accentColor);
    this.keyLight.intensity = (2.0 + glowBoost * 1.2) * (1.0 - dissolve);

    // Milky Way & golden firefly bokeh strictly for Flower 03 (Night Sunflower)
    const isSunflower = activeIdx === 2;
    const milkyWayIntensity = isSunflower
      ? THREE.MathUtils.smoothstep(localSec, 0.6, 2.5) * (1.0 - dissolve)
      : 0;
    const fireflyBoost = isSunflower ? visibility * (1.0 - dissolve) : 0;

    this.particleSystem.update({
      elapsed: this.elapsed,
      accentColor: this._accentColor,
      dissolveVortex: dissolve,
      openingSeed,
      milkyWayIntensity,
      fireflyBoost,
    });

    // Cinematic macro camera choreography when in cinema mode
    const activeFlower = this.flowers[activeIdx];
    if (this.cameraMode === 'cinema') {
      // Smooth orbital angle + macro push-in during petal/filament details + gentle pull-out at full bloom
      const orbitAngle = localNorm * Math.PI * 1.35 + activeIdx * 0.65;
      const macroPush = Math.sin(THREE.MathUtils.clamp((localNorm - 0.18) / 0.52, 0, 1) * Math.PI);
      const baseRadius = activeIdx === 1 ? 3.55 : activeIdx === 4 ? 3.4 : 3.05; // Slightly wider for multi-bloom spider lily & twin peonies
      const radius = baseRadius - macroPush * 0.92 + (activeIdx === 5 ? THREE.MathUtils.smoothstep(localSec, 9.0, 12.5) * 0.4 : 0);
      const elevation = 0.68 + Math.sin(localNorm * Math.PI * 2.0) * 0.42 - macroPush * 0.16;

      this._camDesiredPos.set(
        Math.sin(orbitAngle) * radius,
        activeFlower.focusTarget.y + elevation,
        Math.cos(orbitAngle) * radius,
      );

      // Gentle focus shift from stem/leaves up into petal heart
      const targetShiftY = THREE.MathUtils.lerp(-0.12, 0.12, macroPush);
      this._camDesiredTarget.set(
        activeFlower.focusTarget.x,
        activeFlower.focusTarget.y + targetShiftY,
        activeFlower.focusTarget.z,
      );

      const lambda = this.isSoftwareGl ? 10 : 2.8;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this._camDesiredPos.x, lambda, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this._camDesiredPos.y, lambda, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this._camDesiredPos.z, lambda, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this._camDesiredTarget.x, lambda, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this._camDesiredTarget.y, lambda, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this._camDesiredTarget.z, lambda, delta);
    }

    this.controls.update();

    // Throttle React UI timeline callbacks to 10Hz to avoid unnecessary re-renders
    const tenths = Math.floor(this.currentTime * 10);
    if (tenths !== this.lastReportedTenths || activeIdx !== this.lastReportedChapter) {
      this.lastReportedTenths = tenths;
      this.lastReportedChapter = activeIdx;
      this.callbacks.onTimelineUpdate(this.currentTime, activeIdx);
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDelta = (now - this.lastNow) / 1000;
    this.lastNow = now;
    const delta = Math.min(rawDelta, 0.08);
    this.elapsed += delta;

    this.updateChoreography(delta);

    if (this.isSoftwareGl || !this.composer) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.flowers.forEach((f) => f.dispose());
    this.particleSystem.dispose();
    this.haloTexture.dispose();
    this.fadeQuad.geometry.dispose();
    this.fadeOverlayMat.dispose();
    this.controls.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
