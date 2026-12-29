import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GraphicsQuality } from './types';

/**
 * Combined mobile-optimized Radial Speed Motion Blur + Filmic Color Grading pass.
 * Preserves center car sharpness while progressively blurring periphery at high speed.
 */
const CinematicMotionGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBlurStrength: { value: 0.0 },
    uBlurSamples: { value: 5.0 },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.08 },
    uVignette: { value: 0.2 },
    uFogTint: { value: new THREE.Color('#0a0f1c') },
    uVolumetricHaze: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uBlurStrength;
    uniform float uBlurSamples;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignette;
    uniform vec3 uFogTint;
    uniform float uVolumetricHaze;
    varying vec2 vUv;

    void main() {
      vec2 center = vec2(0.5, 0.52);
      vec2 dir = vUv - center;
      float dist = length(dir);

      vec4 col = texture2D(tDiffuse, vUv);

      // Progressive peripheral radial motion blur (protects center vehicle readability)
      float edgeMask = smoothstep(0.18, 0.65, dist);
      float blur = uBlurStrength * edgeMask;
      if (blur > 0.001) {
        vec3 acc = col.rgb;
        float total = 1.0;
        int samples = int(uBlurSamples);
        for (int i = 1; i <= 8; i++) {
          if (i > samples) break;
          float t = float(i) / max(1.0, float(samples));
          vec2 offset = dir * blur * t * 0.06;
          acc += texture2D(tDiffuse, clamp(vUv - offset, 0.0, 1.0)).rgb;
          total += 1.0;
        }
        col.rgb = acc / total;
      }

      // Subtle atmospheric upper-horizon volumetric haze scatter
      if (uVolumetricHaze > 0.001) {
        float hazeBand = smoothstep(0.32, 0.72, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        col.rgb = mix(col.rgb, uFogTint, hazeBand * uVolumetricHaze);
      }

      // Subtle cinematic contrast & natural saturation around luminance
      col.rgb = (col.rgb - 0.5) * uContrast + 0.5;
      float luma = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722));
      col.rgb = mix(vec3(luma), col.rgb, uSaturation);

      // Soft optical peripheral vignette
      float vig = smoothstep(0.88, 0.34, dist);
      col.rgb *= mix(1.0 - uVignette, 1.0, vig);

      gl_FragColor = vec4(max(vec3(0.0), col.rgb), col.a);
    }
  `,
};

export class CinematicPostPipeline {
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bloomPass: UnrealBloomPass;
  private gradePass: ShaderPass;
  private outputPass: OutputPass;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
  ) {
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.12, 0.28, 1.24);
    this.gradePass = new ShaderPass(CinematicMotionGradeShader);
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(this.outputPass);

    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(width, height);
  }

  public applyQuality(quality: GraphicsQuality): void {
    if (quality === 'alta') {
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.14;
      this.bloomPass.radius = 0.28;
      this.bloomPass.threshold = 1.22;
      this.gradePass.uniforms.uBlurSamples.value = 7.0;
    } else if (quality === 'media') {
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.09;
      this.bloomPass.radius = 0.22;
      this.bloomPass.threshold = 1.32;
      this.gradePass.uniforms.uBlurSamples.value = 4.0;
    } else {
      this.bloomPass.enabled = false;
      this.gradePass.uniforms.uBlurSamples.value = 0.0;
    }
  }

  public updateFrame(params: {
    motionBlurAmount: number; // 0..1
    contrast: number;
    saturation: number;
    vignette: number;
    fogTint: THREE.Color;
    volumetricHaze: number; // 0..0.3
  }): void {
    const u = this.gradePass.uniforms;
    u.uBlurStrength.value = params.motionBlurAmount;
    u.uContrast.value = params.contrast;
    u.uSaturation.value = params.saturation;
    u.uVignette.value = params.vignette;
    u.uFogTint.value.copy(params.fogTint);
    u.uVolumetricHaze.value = params.volumetricHaze;
  }

  public setPixelRatio(ratio: number): void {
    this.composer.setPixelRatio(ratio);
  }

  public setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
  }

  public render(): void {
    this.composer.render();
  }

  public dispose(): void {
    this.bloomPass.dispose();
    this.renderPass.dispose();
    this.gradePass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
  }
}
