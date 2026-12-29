import * as THREE from 'three';
import { TimeOfDay, WeatherType } from './types';

export function createSkyDome(time: TimeOfDay, weather: WeatherType): {
  mesh: THREE.Mesh;
  dispose: () => void;
} {
  const presets = {
    dia: {
      top: weather === 'lluvia' ? '#3b4a5e' : '#2563a8',
      horizon: weather === 'lluvia' ? '#64748b' : '#b7d8f0',
      sunColor: weather === 'lluvia' ? '#cbd5e1' : '#fff7dc',
      cloudColor: weather === 'lluvia' ? '#6b7280' : '#f8fafc',
      cloudDensity: weather === 'lluvia' ? 0.72 : 0.42,
      sunDir: new THREE.Vector3(0.45, 0.42, -0.78).normalize(),
    },
    atardecer: {
      top: weather === 'lluvia' ? '#2c2533' : '#2d3560',
      horizon: weather === 'lluvia' ? '#5c4749' : '#f59254',
      sunColor: '#ffbe76',
      cloudColor: '#fdba74',
      cloudDensity: weather === 'lluvia' ? 0.75 : 0.46,
      sunDir: new THREE.Vector3(-0.6, 0.18, -0.78).normalize(),
    },
    noche: {
      top: '#040711',
      horizon: weather === 'lluvia' ? '#141d30' : '#131d36',
      sunColor: '#cbd5e1',
      cloudColor: '#1e293b',
      cloudDensity: 0.25,
      sunDir: new THREE.Vector3(0.35, 0.45, -0.8).normalize(),
    },
  };

  const p = presets[time];
  const geo = new THREE.SphereGeometry(920, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(p.top) },
      uHorizonColor: { value: new THREE.Color(p.horizon) },
      uSunColor: { value: new THREE.Color(p.sunColor) },
      uCloudColor: { value: new THREE.Color(p.cloudColor) },
      uCloudDensity: { value: p.cloudDensity },
      uSunDir: { value: p.sunDir },
      uIsNight: { value: time === 'noche' ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uCloudColor;
      uniform float uCloudDensity;
      uniform vec3 uSunDir;
      uniform float uIsNight;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.62));

        // Sun / Moon glow disk
        float sunAmt = max(0.0, dot(d, uSunDir));
        col += uSunColor * pow(sunAmt, 160.0) * 1.4 * (1.0 - uIsNight * 0.45);
        col += uSunColor * pow(sunAmt, 10.0) * 0.25 * (1.0 - uIsNight * 0.75);

        // Soft layered clouds above horizon
        if (d.y > 0.02) {
          vec2 cuv = d.xz / (d.y + 0.18) * 1.65;
          float n = fbm(cuv);
          float cloudMask = smoothstep(1.0 - uCloudDensity, 0.92, n) * smoothstep(0.02, 0.22, d.y);
          col = mix(col, uCloudColor, cloudMask * 0.68);
        }

        // Subtle stars at night
        if (uIsNight > 0.5 && d.y > 0.08) {
          float s = hash(floor(d.xz / (d.y + 0.1) * 95.0));
          float star = step(0.9965, s) * smoothstep(0.08, 0.45, d.y);
          col += vec3(0.85, 0.9, 1.0) * star * 0.9;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  return {
    mesh,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
