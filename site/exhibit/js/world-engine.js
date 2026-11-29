/* ============================================================================
   별과 모닥불 사이 · 풀스크린 Three.js 2.5D 깊이 패럴랙스 & GLSL 대기 월드 엔진 (world-engine.js)
   ----------------------------------------------------------------------------
   - ConeGeometry / SphereGeometry 나무·천막·사람 등 저폴리곤 도형 클립아트 0%
   - 1단계 파이프라인에서 생성한 거장 원화 + Depth-Anything-V2 깊이 맵(*_depth.png) +
     법선 맵(*_normal.png) + 발광 마스크(*_glow.png) 기반 2.5D 입체 공간('빛의 벙커' 기법)
   - Yale Bright Star Catalog 실제 항성 4,304개 360° 천구 + 성좌 연결(묘성·삼성·북두성)
   - 창세기 18장: 36°C 아지랑이 굴절 -> 상수리나무 나뭇잎 빛무늬(Gobo Dappled Light)
   - 룻기 1~2장: InstancedMesh 8,500줄기 곡선 보리 이삭 파도 & 손끝 바람결 물리 반응
   - 요한복음 21장: 실시간 GLSL 수면 반사 물결 + 숨결 숯불 지피기 색온도(남색->주황) 전환
   - UnrealBloomPass 빛 번짐 + GPU 불티·물안개·먼지·김 파티클
   ============================================================================ */

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/* -------------------- 1. 배경 천구(은하수 & 대기 박명) GLSL -------------------- */
const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vWorldDir;
  uniform float uTime;
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGlowColor;
  uniform float uMilkyWayVisibility;
  uniform float uWarmth;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec3(1.7, -1.2, 0.9);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    float horizonCurve = pow(1.0 - clamp(abs(dir.y), 0.0, 1.0), 3.2);

    vec3 zenith = mix(uZenithColor, vec3(0.11, 0.08, 0.14), uWarmth * 0.55);
    vec3 horizon = mix(uHorizonColor, vec3(0.76, 0.39, 0.19), uWarmth * 0.78);
    vec3 col = mix(horizon, zenith, smoothstep(0.46, 0.92, h));
    col += uGlowColor * horizonCurve * (0.28 + uWarmth * 0.45);

    // 은하수 성운 띠 (광야 별밤·대문에서 서서히 드러남)
    if (uMilkyWayVisibility > 0.01 && dir.y > -0.08) {
      vec3 galDir = normalize(vec3(dir.x * 0.82 - dir.y * 0.57, dir.x * 0.57 + dir.y * 0.82, dir.z));
      float band = exp(-pow(galDir.x * 3.1 + sin(galDir.z * 2.0) * 0.25, 2.0));
      float neb = fbm(galDir * 6.5 + vec3(0.0, 0.0, uTime * 0.004));
      float dust = smoothstep(0.38, 0.75, fbm(galDir * 13.0));
      vec3 mwCol = mix(vec3(0.20, 0.27, 0.46), vec3(0.55, 0.48, 0.62), neb);
      col += mwCol * band * neb * (1.0 - dust * 0.55) * uMilkyWayVisibility * smoothstep(-0.05, 0.25, dir.y);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

/* -------------------- 2. 2.5D 깊이 패럴랙스 + 법선 조명 + 대기 효과 GLSL -------------------- */
const DEPTH_STAGE_VERT = /* glsl */ `
  uniform sampler2D uDepthMap;
  uniform float uDepthScale;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vEdgeFade;

  void main() {
    vUv = uv;
    // 가장자리가 찢어지지 않도록 테두리 변위는 부드럽게 0으로 감쇠
    vec2 border = smoothstep(vec2(0.0), vec2(0.22), uv) * smoothstep(vec2(0.0), vec2(0.22), 1.0 - uv);
    float edgeMask = border.x * border.y;
    vEdgeFade = edgeMask;

    float d = texture2D(uDepthMap, uv).r;
    vec3 pos = position;
    // 근경(d=1)은 앞으로, 원경(d=0)은 뒤로 입체 돌출
    pos.z += (d - 0.35) * uDepthScale * edgeMask;

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const DEPTH_STAGE_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uColorMap;
  uniform sampler2D uDepthMap;
  uniform sampler2D uNormalMap;
  uniform sampler2D uGlowMap;

  uniform float uTime;
  uniform float uOpacity;
  uniform float uExposure;
  uniform float uWarmth;       // 갈릴리 숯불·여명 온기 (0=차가운 새벽 남색, 1=따뜻한 주황)
  uniform float uShadeProgress;// 마므레 그늘 깊이 (0=36°C 아지랑이 뙤약볕, 1=25°C 상수리나무 그늘 빛무늬)
  uniform int uAtmosphereMode; // 0=기본밤/모닥불, 1=마므레아지랑이+그늘, 2=보리밭석양, 3=별밤야경, 4=갈릴리새벽, 5=파피루스호롱불

  uniform vec3 uLightPos;
  uniform vec3 uLightColor;
  uniform float uLightIntensity;
  uniform vec3 uFogColor;
  uniform vec2 uPointerUv;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vEdgeFade;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  // 상수리나무 잎사귀 사이로 흔들리는 빛무늬(Gobo Dappled Caustics)
  float leafGoboPattern(vec2 uv, float t) {
    vec2 windShift = vec2(sin(t * 0.45) * 0.04, cos(t * 0.35) * 0.03);
    float n1 = noise2(uv * 9.5 + windShift);
    float n2 = noise2(uv * 19.0 - windShift * 1.4);
    float canopy = smoothstep(0.42, 0.74, n1 * 0.65 + n2 * 0.35);
    return canopy;
  }

  void main() {
    vec2 uv = vUv;
    float depth = texture2D(uDepthMap, uv).r;

    // [창세기 18장 마므레] 36°C 석회암 열기 아지랑이 굴절 -> 그늘로 걸어 들어가면 진정됨
    if (uAtmosphereMode == 1) {
      vec2 inner = smoothstep(vec2(0.0), vec2(0.18), vUv) * smoothstep(vec2(0.0), vec2(0.18), 1.0 - vUv);
      float heatAmt = (1.0 - uShadeProgress) * (1.0 - depth * 0.55) * 0.0022 * inner.x * inner.y;
      uv.x += sin(uv.y * 52.0 - uTime * 3.4 + uv.x * 12.0) * heatAmt;
      uv.y += cos(uv.x * 38.0 - uTime * 2.7) * heatAmt * 0.6;
      uv = clamp(uv, 0.002, 0.998);
    }

    vec4 texCol = texture2D(uColorMap, uv);
    vec3 normalSample = texture2D(uNormalMap, uv).rgb * 2.0 - 1.0;
    vec3 N = normalize(vec3(normalSample.xy * 1.35, normalSample.z));
    float glowMask = texture2D(uGlowMap, uv).r;

    // 3D 동적 광원 (모닥불·호롱불·여명 일렁임)
    vec3 Lvec = uLightPos - vWorldPos;
    float dist = length(Lvec);
    vec3 L = normalize(Lvec);
    float atten = 1.0 / (1.0 + 0.045 * dist + 0.0075 * dist * dist);
    float diff = max(dot(N, L), 0.0);

    vec3 baseCol = texCol.rgb * uExposure;

    // 모드별 대기 색온도 및 빛무늬 연출 (하이라이트 과노출 억제 소프트 숄더 적용)
    if (uAtmosphereMode == 1) {
      // 마므레: 36°C 석회암 열기 -> 상수리나무 그늘 아래 서늘한 초록·황금 빛무늬(Gobo)
      vec3 hotSun = baseCol * vec3(1.06, 0.99, 0.88);
      float sunFleck = leafGoboPattern(uv, uTime);
      vec3 coolShade = baseCol * mix(vec3(0.56, 0.68, 0.65), vec3(0.98, 0.94, 0.78), sunFleck);
      baseCol = mix(hotSun, coolShade, uShadeProgress);
    } else if (uAtmosphereMode == 2) {
      // 룻기 보리밭: 황금빛 석양 역광
      baseCol *= vec3(1.08, 0.95, 0.80);
    } else if (uAtmosphereMode == 4) {
      // 요한복음 21장 새벽 갈릴리: 차가운 푸른 물안개 -> 숯불 지피면 따뜻한 주황 여명으로 전환
      float luma = dot(baseCol, vec3(0.299, 0.587, 0.114));
      vec3 coldDawn = mix(vec3(luma) * vec3(0.45, 0.64, 0.95), baseCol * vec3(0.58, 0.75, 1.05), 0.6);
      vec3 warmMorning = baseCol * vec3(1.16, 0.92, 0.74) + vec3(0.11, 0.045, 0.01) * (0.35 + depth * 0.65);
      baseCol = mix(coldDawn, warmMorning, uWarmth);
    } else if (uAtmosphereMode == 5) {
      // 파피루스 서재: 어두운 밤 책상 위 호롱불 집중 조명
      float lampSpot = smoothstep(1.22, 0.12, length((uv - vec2(0.5, 0.5)) * vec2(1.1, 0.92)));
      baseCol *= (0.32 + lampSpot * 0.85) * vec3(1.05, 0.90, 0.72);
    }

    // 동적 법선 조명 및 발광 마스크 합성 (흰색 옷·하늘 하이라이트 롤오프 보호)
    vec3 litCol = baseCol * (0.74 + 0.26 * depth);
    litCol += baseCol * diff * uLightColor * uLightIntensity * atten * 0.65;
    litCol += uLightColor * glowMask * (0.28 + 0.16 * sin(uTime * 2.6 + uv.x * 6.0)) * (0.45 + uWarmth * 0.65);
    litCol = litCol / (1.0 + litCol * 0.22);

    // 풀스크린 오버스캔: 어색한 타원형 갈색 테두리를 없애고 원경(하늘)만 별밤 천구와 자연스럽게 투과 합성
    float skyBlend = 1.0;
    if (uAtmosphereMode == 0 || uAtmosphereMode == 3) {
      // 대문·별밤에서는 원경 하늘 영역으로 실제 4,304개 별빛이 은은히 비쳐 나오도록 블렌딩
      skyBlend = mix(0.62, 0.98, smoothstep(0.12, 0.52, depth));
    }

    float bottomBlend = (uAtmosphereMode == 4) ? smoothstep(0.02, 0.28, vUv.y) : 1.0;
    vec3 finalCol = mix(litCol, uFogColor, (1.0 - depth) * 0.16);
    gl_FragColor = vec4(finalCol, skyBlend * bottomBlend * uOpacity);
  }
`;

/* -------------------- 3. 갈릴리 실시간 반사 수면 GLSL -------------------- */
const WATER_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform float uWarmth;
  uniform vec3 uFirePos;
  uniform float uVisibility;

  float waveHeight(vec2 p, float t) {
    float w = 0.0;
    w += sin(p.x * 2.8 + t * 1.15) * 0.35;
    w += sin(p.y * 4.4 - t * 0.95 + p.x * 1.3) * 0.28;
    w += sin((p.x - p.y) * 7.2 + t * 1.7) * 0.14;
    w += cos((p.x + p.y * 1.6) * 12.5 - t * 2.2) * 0.07;
    return w;
  }

  void main() {
    if (uVisibility <= 0.01) discard;
    vec2 p = vWorldPos.xz * 0.65;
    float eps = 0.06;
    float h0 = waveHeight(p, uTime);
    float hx = waveHeight(p + vec2(eps, 0.0), uTime);
    float hz = waveHeight(p + vec2(0.0, eps), uTime);
    vec3 N = normalize(vec3(h0 - hx, 0.28, h0 - hz));

    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);

    vec3 coldDeep = vec3(0.03, 0.07, 0.15);
    vec3 coldSky  = vec3(0.12, 0.24, 0.44);
    vec3 warmDeep = vec3(0.08, 0.07, 0.11);
    vec3 warmSky  = vec3(0.68, 0.36, 0.19);

    vec3 deepCol = mix(coldDeep, warmDeep, uWarmth);
    vec3 reflCol = mix(coldSky, warmSky, uWarmth);
    vec3 col = mix(deepCol, reflCol, clamp(fresnel * 0.85 + 0.12, 0.0, 1.0));

    // 해변 숯불이 물결 위에 길게 어른거리는 주황빛 반사길
    vec3 L = normalize(uFirePos - vWorldPos);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 42.0);
    float fireTrail = exp(-abs(vWorldPos.x - uFirePos.x) * 0.45);
    col += vec3(1.0, 0.52, 0.18) * spec * fireTrail * (0.45 + uWarmth * 1.65);

    float distFade = 1.0 - smoothstep(4.0, 26.0, length(vWorldPos.xz));
    gl_FragColor = vec4(col, clamp(distFade * uVisibility * 0.92, 0.0, 0.95));
  }
`;

/* -------------------- 4. 실제 항성 4,304개 천구 포인트 GLSL -------------------- */
const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uStarVisibility;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    float twinkle = 0.78 + 0.22 * sin(uTime * 2.3 + aPhase);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    // 지평선 아래 별은 대기 소광으로 자연스럽게 감쇠
    float horizonFade = smoothstep(-0.04, 0.18, normalize(wp.xyz).y);
    vAlpha = twinkle * horizonFade * uStarVisibility;

    vec4 mvPos = viewMatrix * wp;
    gl_PointSize = clamp(aSize * uPixelRatio * (0.85 + 0.2 * twinkle), 1.0, 9.5);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    // 다이아몬드 빛살 + 백색 중심핵 + 실제 흑체 색온도 후광
    float core = exp(-d * d * 7.5);
    float halo = exp(-d * 3.1) * 0.55;
    float crossSpike = (exp(-abs(uv.x) * 26.0) * exp(-abs(uv.y) * 6.0) + exp(-abs(uv.y) * 26.0) * exp(-abs(uv.x) * 6.0)) * 0.35;
    float lum = core + halo + crossSpike;
    vec3 starCol = mix(vColor, vec3(1.0, 0.99, 0.97), core * 0.75);
    gl_FragColor = vec4(starCol * (1.15 + core), clamp(lum * vAlpha, 0.0, 1.0));
  }
`;

/* -------------------- 5. GPU 불티·물안개·먼지·김 파티클 GLSL -------------------- */
const PARTICLE_VERT = /* glsl */ `
  attribute vec3 aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform int uParticleKind; // 0=불티(상승), 1=황금먼지/김(부유), 2=물안개/훈기
  uniform float uBurst;
  uniform vec3 uOrigin;
  varying float vAlpha;
  varying vec3 vCol;

  void main() {
    vec3 p = position;
    float t = fract(uTime * (0.09 + aSeed.x * 0.14) + aSeed.y);

    if (uParticleKind == 0) {
      // 모닥불·숯불 불티가 밤하늘로 회오리치며 치솟음
      float rise = t * (4.2 + uBurst * 4.8);
      p.x = uOrigin.x + (aSeed.x - 0.5) * (1.8 + rise * 0.45) + sin(uTime * 1.7 + aSeed.z * 6.2) * 0.35;
      p.y = uOrigin.y + rise;
      p.z = uOrigin.z + (aSeed.z - 0.5) * 1.8 + cos(uTime * 1.4 + aSeed.x * 6.2) * 0.25;
      vCol = mix(vec3(1.0, 0.78, 0.36), vec3(0.95, 0.32, 0.08), t);
      vAlpha = sin(t * 3.14159) * (0.55 + uBurst * 0.45);
    } else {
      // 상수리나무 그늘 빛먼지 · 보리밭 금빛 겨 · 화덕 수증기
      p.x += sin(uTime * 0.42 + aSeed.y * 6.28) * 0.75;
      p.y += mod(uTime * 0.12 + aSeed.z * 4.0, 4.2) - 1.4;
      p.z += cos(uTime * 0.36 + aSeed.x * 6.28) * 0.65;
      vCol = (uParticleKind == 2) ? vec3(0.75, 0.85, 1.0) : vec3(1.0, 0.88, 0.64);
      vAlpha = (0.22 + uBurst * 0.45) * (0.5 + 0.5 * sin(uTime * 1.3 + aSeed.x * 9.0));
    }

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    float baseSize = (uParticleKind == 0) ? (18.0 + uBurst * 14.0) : 22.0;
    gl_PointSize = clamp(baseSize * uPixelRatio / max(-mvPos.z, 1.0), 1.5, 14.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  precision highp float;
  varying float vAlpha;
  varying vec3 vCol;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float soft = pow(1.0 - d, 2.2);
    gl_FragColor = vec4(vCol, soft * vAlpha);
  }
`;

/* -------------------- 6. 룻기 8,500줄기 곡선 보리 이삭 파도 GLSL -------------------- */
const BARLEY_VERT = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  uniform vec3 uPointerWorld;
  uniform float uWindBoost;
  varying float vHeightFrac;
  varying float vSunRim;

  void main() {
    vHeightFrac = clamp(position.y / 0.85, 0.0, 1.0);
    vec3 p = position * aScale;

    // 서풍 물결 파도
    float gust = sin(aOffset.x * 0.45 - uTime * (1.5 + uWindBoost * 1.8) + aOffset.z * 0.32 + aPhase);
    float sway = (gust * 0.22 + 0.14 + uWindBoost * 0.24) * pow(vHeightFrac, 1.65);

    // 손끝(마우스·터치)이 스치고 지나갈 때 줄기가 부드럽게 갈라지며 눕는 물리 반응
    vec2 toStalk = aOffset.xz - uPointerWorld.xz;
    float dist = length(toStalk);
    float touchPush = exp(-dist * dist * 0.55) * pow(vHeightFrac, 1.4) * 0.65;
    vec2 pushDir = dist > 0.001 ? normalize(toStalk) : vec2(1.0, 0.0);

    p.x += sway + pushDir.x * touchPush;
    p.z += sway * 0.35 + pushDir.y * touchPush;
    p.y -= (abs(sway) * 0.18 + touchPush * 0.22);

    vSunRim = clamp(0.45 + gust * 0.3 + vHeightFrac * 0.45, 0.0, 1.2);
    vec4 wp = modelMatrix * vec4(p + aOffset, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BARLEY_FRAG = /* glsl */ `
  precision highp float;
  uniform float uVisibility;
  varying float vHeightFrac;
  varying float vSunRim;
  void main() {
    if (uVisibility <= 0.01) discard;
    vec3 rootCol = vec3(0.10, 0.06, 0.02);
    vec3 earCol  = vec3(0.50, 0.30, 0.07);
    vec3 col = mix(rootCol, earCol, smoothstep(0.15, 0.95, vHeightFrac));
    col *= (0.62 + 0.38 * vSunRim);
    gl_FragColor = vec4(col, uVisibility);
  }
`;

/* ============================================================================
   메인 Three.js 월드 클래스
   ============================================================================ */
export class SensoryWorldEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.manifest = null;
    this.starData = null;
    this.texCache = new Map();
    this.texLoader = new THREE.TextureLoader();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
      alpha: false
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 280);
    this.camera.position.set(0, 0.25, 6.2);

    // UnrealBloomPass 포스트프로세싱 파이프라인
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.52, // strength
      0.66, // radius
      0.66  // threshold
    );
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // 입력 및 카메라 레일 상태
    this.pointerNdc = new THREE.Vector2(0, 0);
    this.smoothPointer = new THREE.Vector2(0, 0);
    this.pointerWorld = new THREE.Vector3(999, 0, 999);
    this.raycaster = new THREE.Raycaster();
    this.groundPlaneMath = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1.85);

    this.railProgress = 0;       // 0.0 -> 1.0 (카메라 전진 깊이)
    this.targetRailProgress = 0;
    this.skyLookYaw = 0;         // 별밤 360° 천구 회전
    this.skyLookPitch = 0.22;
    this.targetYaw = 0;
    this.targetPitch = 0.22;

    this.warmth = 0;
    this.targetWarmth = 0;
    this.shadeProgress = 0;
    this.targetShade = 0;
    this.particleBurst = 0;
    this.windBoost = 0;

    this.mode = "lobby";
    this.clock = new THREE.Clock();
    this.constellationNodes3D = []; // 별자리 화면 투영용
    this.unlockedConstellations = new Set();

    this._buildSkyDome();
    this._buildDepthStage();
    this._buildWaterPlane();
    this._buildBarleyField();
    this._buildParticles();
    this._bindResize();
  }

  async init(manifest, starData, firstScene = "lobby", extraPresets = null) {
    this.extraPresets = extraPresets;
    this.manifest = manifest;
    this.starData = starData;
    if (starData) {
      this._buildYaleStarField(starData);
    }
    await this.transitionToScene(firstScene);
    this._animate();
  }

  _bindResize() {
    window.addEventListener("resize", () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
      this.bloomPass.resolution.set(w, h);
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      if (this.starMat) this.starMat.uniforms.uPixelRatio.value = pr;
      if (this.particleMat) this.particleMat.uniforms.uPixelRatio.value = pr;
      this._fitStageAspect();
    });
  }

  _buildSkyDome() {
    const geo = new THREE.SphereGeometry(140, 48, 32);
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uZenithColor: { value: new THREE.Color("#050915") },
        uHorizonColor: { value: new THREE.Color("#13203B") },
        uGlowColor: { value: new THREE.Color("#C97B3D") },
        uMilkyWayVisibility: { value: 0.85 },
        uWarmth: { value: 0 }
      }
    });
    this.skyMesh = new THREE.Mesh(geo, this.skyMat);
    this.scene.add(this.skyMesh);
  }

  _celestialToVec3(ra, dec, radius = 115) {
    // 유다 광야 위도(31.7°N) 겨울 자정 무렵 오리온과 플레이아데스가 정면 남서쪽 하늘에 오르도록 회전 정렬
    const lstOffset = -1.32;
    const phi = ra + lstOffset;
    const x = radius * Math.cos(dec) * Math.sin(phi);
    const y = radius * (Math.sin(dec) * 0.82 + Math.cos(dec) * Math.cos(phi) * 0.42);
    const z = -radius * (Math.cos(dec) * Math.cos(phi) * 0.88 - Math.sin(dec) * 0.25);
    return new THREE.Vector3(x, y, z);
  }

  _buildYaleStarField(starData) {
    const stars = starData.stars || [];
    const count = stars.length;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const [, ra, dec, vmag, rgb] = stars[i];
      const v = this._celestialToVec3(ra, dec, 118);
      positions[i * 3] = v.x;
      positions[i * 3 + 1] = v.y;
      positions[i * 3 + 2] = v.z;

      colors[i * 3] = rgb[0];
      colors[i * 3 + 1] = rgb[1];
      colors[i * 3 + 2] = rgb[2];

      // 겉보기 등급(-1.46 ~ 5.85)을 물리적 밝기 기반 점 크기로 변환
      const flux = Math.pow(10, -0.28 * (vmag - 1.2));
      sizes[i] = Math.max(1.15, Math.min(7.8, flux * 2.4));
      phases[i] = (i * 1.6180339) % (Math.PI * 2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

    this.starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uStarVisibility: { value: 1.0 }
      }
    });

    this.starPoints = new THREE.Points(geo, this.starMat);
    this.scene.add(this.starPoints);

    // 성좌 연결 광선 그룹 (플레이아데스·오리온·북두성)
    this.constellationGroup = new THREE.Group();
    this.constellationLines = new Map();
    const consts = starData.constellations || {};
    this.constellationNodes3D = [];

    for (const [cid, cmeta] of Object.entries(consts)) {
      const pts3 = cmeta.nodes.map((n) => this._celestialToVec3(n.ra, n.dec, 116));
      this.constellationNodes3D.push({
        id: cid,
        meta: cmeta,
        center3D: pts3[0].clone(),
        nodes3D: pts3
      });

      const lineVerts = [];
      for (const [a, b] of cmeta.edges) {
        if (pts3[a] && pts3[b]) {
          lineVerts.push(pts3[a].x, pts3[a].y, pts3[a].z, pts3[b].x, pts3[b].y, pts3[b].z);
        }
      }
      const lGeo = new THREE.BufferGeometry();
      lGeo.setAttribute("position", new THREE.Float32BufferAttribute(lineVerts, 3));
      const lMat = new THREE.LineBasicMaterial({
        color: new THREE.Color("#F5D38E"),
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending
      });
      const lineSeg = new THREE.LineSegments(lGeo, lMat);
      this.constellationGroup.add(lineSeg);
      this.constellationLines.set(cid, lMat);
    }
    this.scene.add(this.constellationGroup);
  }

  _buildDepthStage() {
    // 220x165 고밀도 격자 위에서 Depth-Anything-V2 깊이 맵으로 2.5D 공간 변위
    const geo = new THREE.PlaneGeometry(9.6, 6.8, 220, 165);
    const placeholder = new THREE.DataTexture(new Uint8Array([18, 24, 38, 255]), 1, 1);
    placeholder.needsUpdate = true;

    this.stageMat = new THREE.ShaderMaterial({
      vertexShader: DEPTH_STAGE_VERT,
      fragmentShader: DEPTH_STAGE_FRAG,
      transparent: true,
      depthWrite: true,
      uniforms: {
        uColorMap: { value: placeholder },
        uDepthMap: { value: placeholder },
        uNormalMap: { value: placeholder },
        uGlowMap: { value: placeholder },
        uDepthScale: { value: 1.55 },
        uTime: { value: 0 },
        uOpacity: { value: 1.0 },
        uExposure: { value: 1.0 },
        uWarmth: { value: 0.0 },
        uShadeProgress: { value: 0.0 },
        uAtmosphereMode: { value: 0 },
        uLightPos: { value: new THREE.Vector3(0.8, -1.2, 2.2) },
        uLightColor: { value: new THREE.Color("#FF9E4A") },
        uLightIntensity: { value: 1.45 },
        uFogColor: { value: new THREE.Color("#0A1020") },
        uPointerUv: { value: new THREE.Vector2(0.5, 0.5) }
      }
    });

    this.stageMesh = new THREE.Mesh(geo, this.stageMat);
    this.stageMesh.position.set(0, 0.25, -1.2);
    this.stageAspect = 1.35;
    this.scene.add(this.stageMesh);
  }

  _fitStageAspect() {
    if (!this.stageMesh) return;
    const viewAspect = window.innerWidth / Math.max(window.innerHeight, 1);
    const camDist = 6.2 - (-1.2); // 7.4
    const frustumH = 2.0 * camDist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const frustumW = frustumH * viewAspect;

    const imgAspect = this.stageAspect || 1.33;
    let targetW, targetH;
    if (this.stageFit === 'contain') {
      // 그림 한 점을 통째로 (2026-11-29): 화면 높이의 88%, 너비의 92%를 넘지 않게 두고 둘레는 어둡게 비워요.
      // 넓은 화면에서 그림이 잘리고 너무 가까워 갑갑하다는 의견이 있었어요. 쓰는 페이지에서 engine.stageFit = 'contain'
      targetH = frustumH * 0.88;
      targetW = targetH * imgAspect;
      if (targetW > frustumW * 0.92) {
        targetW = frustumW * 0.92;
        targetH = targetW / imgAspect;
      }
    } else {
      // object-fit: cover + 18% 패럴랙스 여유분 오버스캔으로 어떤 화면 비율에서도 검은 테두리 0% 보장
      targetW = frustumW * 1.22;
      targetH = targetW / imgAspect;
      if (targetH < frustumH * 1.22) {
        targetH = frustumH * 1.22;
        targetW = targetH * imgAspect;
      }
    }
    this.stageMesh.scale.set(targetW / 9.6, targetH / 6.8, 1.0);
  }

  _buildWaterPlane() {
    const geo = new THREE.PlaneGeometry(54, 38, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.waterMat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uWarmth: { value: 0 },
        uFirePos: { value: new THREE.Vector3(0.35, -1.5, 2.1) },
        uVisibility: { value: 0.0 }
      }
    });
    this.waterMesh = new THREE.Mesh(geo, this.waterMat);
    this.waterMesh.position.set(0, -1.95, 1.0);
    this.scene.add(this.waterMesh);
  }

  _buildBarleyField() {
    // 원뿔/막대기 대신 7단 곡률로 휘어지는 가느다란 식물 줄기 리본 메쉬 8,500개 인스턴싱
    const segs = 7;
    const positions = [];
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const halfW = (1.0 - t * 0.82) * 0.018;
      const y = t * 0.85;
      const droopZ = Math.pow(t, 2.2) * 0.14; // 익은 보리 이삭이 고개 숙인 자연 곡선
      positions.push(-halfW, y, droopZ, halfW, y, droopZ);
      if (i < segs) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const baseGeo = new THREE.BufferGeometry();
    baseGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    baseGeo.setIndex(indices);

    const count = 8500;
    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = baseGeo.index;
    instGeo.attributes.position = baseGeo.attributes.position;

    const offsets = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 15.0;
      const rz = -1.2 + Math.random() * 6.8;
      const hillY = -2.15 + Math.sin(rx * 0.35) * 0.14 - (rz - 2.0) * 0.06;
      offsets[i * 3] = rx;
      offsets[i * 3 + 1] = hillY;
      offsets[i * 3 + 2] = rz;
      scales[i] = 0.68 + Math.random() * 0.58;
      phases[i] = Math.random() * Math.PI * 2;
    }

    instGeo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3));
    instGeo.setAttribute("aScale", new THREE.InstancedBufferAttribute(scales, 1));
    instGeo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));

    this.barleyMat = new THREE.ShaderMaterial({
      vertexShader: BARLEY_VERT,
      fragmentShader: BARLEY_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uPointerWorld: { value: new THREE.Vector3(999, 0, 999) },
        uWindBoost: { value: 0 },
        uVisibility: { value: 0 }
      }
    });

    this.barleyMesh = new THREE.Mesh(instGeo, this.barleyMat);
    this.barleyMesh.frustumCulled = false;
    this.scene.add(this.barleyMesh);
  }

  _buildParticles() {
    const count = 850;
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 11.0;
      pos[i * 3 + 1] = (Math.random() - 0.3) * 5.0;
      pos[i * 3 + 2] = -2.0 + Math.random() * 6.5;
      seeds[i * 3] = Math.random();
      seeds[i * 3 + 1] = Math.random();
      seeds[i * 3 + 2] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));

    this.particleMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uParticleKind: { value: 0 },
        uBurst: { value: 0 },
        uOrigin: { value: new THREE.Vector3(0.4, -1.85, 2.3) }
      }
    });

    this.particles = new THREE.Points(geo, this.particleMat);
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
  }

  async _loadArtPack(slug) {
    if (this.texCache.has(slug)) return this.texCache.get(slug);
    const meta = this.manifest && this.manifest.art && this.manifest.art[slug];
    if (!meta) return null;

    const loadTex = (url, isSrgb = false) =>
      new Promise((resolve) => {
        this.texLoader.load(
          url,
          (t) => {
            t.minFilter = THREE.LinearFilter;
            t.magFilter = THREE.LinearFilter;
            t.generateMipmaps = false;
            if (isSrgb) t.colorSpace = THREE.SRGBColorSpace;
            resolve(t);
          },
          undefined,
          () => resolve(null)
        );
      });

    const [color, depth, normal, glow] = await Promise.all([
      loadTex(meta.color, true),
      loadTex(meta.depth, false),
      loadTex(meta.normal, false),
      loadTex(meta.glow, false)
    ]);

    const pack = { color, depth, normal, glow, aspect: meta.aspect || 1.33, meta };
    this.texCache.set(slug, pack);
    return pack;
  }

  /**
   * 월드 전환: 각 여정 및 장르별 3D 공간 프리셋 세팅
   */
  async transitionToScene(sceneKey) {
    this.mode = sceneKey;
    this.targetRailProgress = 0;
    this.railProgress = 0;
    this.particleBurst = 0;
    this.windBoost = 0;

    const presets = {
      "lobby": {
        art: "lobby_desert",
        atmMode: 0,
        zenith: "#040814",
        horizon: "#13213D",
        glow: "#D97C38",
        fog: "#080E1E",
        lightColor: "#FF9642",
        lightPos: [0.55, -1.55, 2.5],
        lightInt: 1.65,
        exposure: 0.96,
        depthScale: 1.65,
        stars: 0.95,
        milkyWay: 0.88,
        water: 0.0,
        barley: 0.0,
        particleKind: 0,
        particleOrigin: [0.35, -1.9, 2.4],
        stageOpacity: 0.92,
        bloom: 0.56
      },
      "gen-18": {
        art: "mamre_oaks",
        atmMode: 1,
        zenith: "#2A4B7C",
        horizon: "#D9B882",
        glow: "#F2C97D",
        fog: "#241E16",
        lightColor: "#FFE2A8",
        lightPos: [-1.4, 2.2, 2.8],
        lightInt: 1.25,
        exposure: 1.05,
        depthScale: 0.8,
        stars: 0.0,
        milkyWay: 0.0,
        water: 0.0,
        barley: 0.0,
        particleKind: 1,
        particleOrigin: [0.0, -1.2, 2.0],
        stageOpacity: 0.98,
        bloom: 0.42
      },
      "ruth-1-2": {
        art: "ruth_harvest",
        atmMode: 2,
        zenith: "#1F2642",
        horizon: "#B86B35",
        glow: "#F4A24E",
        fog: "#261910",
        lightColor: "#FFB75E",
        lightPos: [-2.2, 1.4, 1.8],
        lightInt: 1.4,
        exposure: 1.0,
        depthScale: 1.6,
        stars: 0.18,
        milkyWay: 0.0,
        water: 0.0,
        barley: 0.96,
        particleKind: 1,
        particleOrigin: [0.0, -1.5, 2.2],
        stageOpacity: 0.95,
        bloom: 0.48
      },
      "night-sky": {
        art: "night_sky_tanner",
        atmMode: 3,
        zenith: "#020510",
        horizon: "#0D1A36",
        glow: "#6C8CD5",
        fog: "#050A18",
        lightColor: "#9AB8FF",
        lightPos: [1.5, 2.2, 2.0],
        lightInt: 0.95,
        exposure: 0.82,
        depthScale: 1.35,
        stars: 1.0,
        milkyWay: 1.0,
        water: 0.0,
        barley: 0.0,
        particleKind: 0,
        particleOrigin: [-1.4, -2.0, 2.0],
        stageOpacity: 0.0, // 별밤에서는 360° 실제 항성 4,304개와 은하수만 주인공 (평면 슬래브 경계 제거)
        bloom: 0.68
      },
      "luke-1-2": {
        art: "luke_shepherds",
        atmMode: 0,
        zenith: "#050B1C",
        horizon: "#162A4F",
        glow: "#E89448",
        fog: "#091224",
        lightColor: "#FFA14A",
        lightPos: [1.6, -1.5, 2.3],
        lightInt: 1.85,
        exposure: 1.02,
        depthScale: 1.7,
        stars: 0.92,
        milkyWay: 0.72,
        water: 0.0,
        barley: 0.22,
        particleKind: 0,
        particleOrigin: [1.35, -1.9, 2.2],
        stageOpacity: 0.96,
        bloom: 0.58
      },
      "john-21": {
        art: "galilee_dawn",
        atmMode: 4,
        zenith: "#061024",
        horizon: "#173156",
        glow: "#E8843C",
        fog: "#0B172B",
        lightColor: "#FF8B38",
        lightPos: [0.35, -1.35, 2.2],
        lightInt: 1.75,
        exposure: 0.96,
        depthScale: 1.65,
        stars: 0.55,
        milkyWay: 0.25,
        water: 1.0,
        barley: 0.0,
        particleKind: 0,
        particleOrigin: [0.35, -1.85, 2.2],
        stageOpacity: 0.94,
        bloom: 0.56
      },
      "epistle": {
        art: "papyrus_p46",
        atmMode: 5,
        zenith: "#080605",
        horizon: "#1C130D",
        glow: "#D4843B",
        fog: "#0E0A07",
        lightColor: "#FFA54F",
        lightPos: [0.6, 0.2, 2.8],
        lightInt: 1.9,
        exposure: 0.88,
        depthScale: 0.95,
        stars: 0.15,
        milkyWay: 0.0,
        water: 0.0,
        barley: 0.0,
        particleKind: 1,
        particleOrigin: [0.0, -1.0, 2.5],
        stageOpacity: 0.78,
        bloom: 0.44
      }
    };

    const cfg = (this.extraPresets && this.extraPresets[sceneKey]) || presets[sceneKey] || presets.lobby;
    const pack = await this._loadArtPack(cfg.art);
    if (pack && pack.color) {
      this.stageMat.uniforms.uColorMap.value = pack.color;
      this.stageMat.uniforms.uDepthMap.value = pack.depth;
      this.stageMat.uniforms.uNormalMap.value = pack.normal;
      this.stageMat.uniforms.uGlowMap.value = pack.glow;
      this.stageAspect = pack.aspect;
      this._fitStageAspect();
    }

    this.stageMat.uniforms.uAtmosphereMode.value = cfg.atmMode;
    this.stageMat.uniforms.uDepthScale.value = cfg.depthScale;
    this.stageMat.uniforms.uExposure.value = cfg.exposure;
    this.stageMat.uniforms.uOpacity.value = cfg.stageOpacity;
    this.stageMat.uniforms.uFogColor.value.set(cfg.fog);
    this.stageMat.uniforms.uLightColor.value.set(cfg.lightColor);
    this.stageMat.uniforms.uLightPos.value.set(...cfg.lightPos);
    this.baseLightIntensity = cfg.lightInt;
    this.baseLightPos = new THREE.Vector3(...cfg.lightPos);

    this.skyMat.uniforms.uZenithColor.value.set(cfg.zenith);
    this.skyMat.uniforms.uHorizonColor.value.set(cfg.horizon);
    this.skyMat.uniforms.uGlowColor.value.set(cfg.glow);
    this.skyMat.uniforms.uMilkyWayVisibility.value = cfg.milkyWay;

    if (this.starMat) this.starMat.uniforms.uStarVisibility.value = cfg.stars;
    this.waterMat.uniforms.uVisibility.value = cfg.water;
    this.barleyMat.uniforms.uVisibility.value = cfg.barley;

    this.particleMat.uniforms.uParticleKind.value = cfg.particleKind;
    this.particleMat.uniforms.uOrigin.value.set(...cfg.particleOrigin);
    this.bloomPass.strength = cfg.bloom;

    // 초기 온도/그늘 값 리셋
    if (sceneKey !== "john-21") {
      this.targetWarmth = 0;
      this.warmth = 0;
    }
    if (sceneKey !== "gen-18") {
      this.targetShade = 0;
      this.shadeProgress = 0;
    }

    // 별밤 모드에서는 플레이아데스(묘성)와 오리온(삼성)이 화면 중앙 상단에 나란히 들어오도록 정밀 조준
    if (sceneKey === "night-sky") {
      this.stageMesh.position.set(0, -2.35, -2.2);
      this.targetYaw = -0.14;
      this.targetPitch = 0.42;
      this.skyLookYaw = -0.14;
      this.skyLookPitch = 0.42;
    } else {
      this.stageMesh.position.set(0, 0.15, -1.2);
      this.targetYaw = 0;
      this.targetPitch = 0;
    }
  }

  onPointerMove(clientX, clientY, isDragging = false, deltaX = 0, deltaY = 0) {
    this.pointerNdc.x = (clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    this.pointerNdc.y = -(clientY / Math.max(window.innerHeight, 1)) * 2 + 1;

    // 3D 지면 교차점 계산 (보리밭 손끝 쓸기 물리 반응용)
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    this.raycaster.ray.intersectPlane(this.groundPlaneMath, this.pointerWorld);
    this.barleyMat.uniforms.uPointerWorld.value.copy(this.pointerWorld);

    if (this.mode === "night-sky" && isDragging) {
      this.targetYaw -= deltaX * 0.0042;
      this.targetPitch = Math.max(-0.02, Math.min(1.05, this.targetPitch + deltaY * 0.0038));
    }
  }

  advanceRail(deltaT) {
    this.targetRailProgress = Math.max(0, Math.min(1, this.targetRailProgress + deltaT));
    if (this.mode === "gen-18") {
      this.targetShade = Math.max(this.targetShade, this.targetRailProgress * 0.85);
    }
    return this.targetRailProgress;
  }

  setRailProgress(t) {
    this.targetRailProgress = Math.max(0, Math.min(1, t));
    if (this.mode === "gen-18") {
      this.targetShade = Math.max(this.targetShade, this.targetRailProgress * 0.85);
    }
  }

  setShadeProgress(val) {
    this.targetShade = Math.max(0, Math.min(1, val));
  }

  setWarmth(val) {
    this.targetWarmth = Math.max(0, Math.min(1, val));
  }

  triggerBurst(amount = 0.9) {
    this.particleBurst = Math.min(1.5, this.particleBurst + amount);
  }

  triggerWindWave(amount = 0.85) {
    this.windBoost = Math.min(1.4, this.windBoost + amount);
  }

  unlockConstellation(cid) {
    this.unlockedConstellations.add(cid);
  }

  /**
   * 별밤(시 8·19, 욥 38) 화면 위에 성좌 터치 노드를 정확히 배치하기 위한 2D 투영 좌표 반환
   */
  getProjectedConstellations() {
    if (this.mode !== "night-sky" || !this.constellationNodes3D.length) return [];
    const w = window.innerWidth;
    const h = window.innerHeight;
    const out = [];

    for (const c of this.constellationNodes3D) {
      const projNodes = [];
      let visibleCount = 0;
      for (const p3 of c.nodes3D) {
        const v = p3.clone().project(this.camera);
        if (v.z < 1.0) visibleCount++;
        projNodes.push({
          x: (v.x * 0.5 + 0.5) * w,
          y: (-v.y * 0.5 + 0.5) * h,
          inFront: v.z < 1.0
        });
      }
      const centerV = c.center3D.clone().project(this.camera);
      out.push({
        id: c.id,
        meta: c.meta,
        inFront: centerV.z < 1.0 && visibleCount >= 2,
        cx: (centerV.x * 0.5 + 0.5) * w,
        cy: (-centerV.y * 0.5 + 0.5) * h,
        nodes: projNodes,
        unlocked: this.unlockedConstellations.has(c.id)
      });
    }
    return out;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    const elapsed = this.clock.getElapsedTime();
    this.smoothPointer.lerp(this.pointerNdc, 0.065);
    this.railProgress += (this.targetRailProgress - this.railProgress) * 0.055;
    this.warmth += (this.targetWarmth - this.warmth) * 0.045;
    this.shadeProgress += (this.targetShade - this.shadeProgress) * 0.045;
    this.particleBurst = Math.max(0, this.particleBurst * 0.965);
    this.windBoost = Math.max(0, this.windBoost * 0.955);

    // 모닥불·호롱불 자연 일렁임 (유기적 사인 합성)
    const flicker =
      1.0 +
      Math.sin(elapsed * 7.3) * 0.08 +
      Math.sin(elapsed * 13.1 + 1.4) * 0.05 +
      Math.cos(elapsed * 3.7) * 0.06;

    if (this.baseLightPos) {
      this.stageMat.uniforms.uLightPos.value.set(
        this.baseLightPos.x + Math.sin(elapsed * 2.9) * 0.09 + this.smoothPointer.x * 0.45,
        this.baseLightPos.y + Math.cos(elapsed * 3.4) * 0.07 + this.smoothPointer.y * 0.35,
        this.baseLightPos.z
      );
      this.stageMat.uniforms.uLightIntensity.value =
        (this.baseLightIntensity || 1.4) * flicker * (1.0 + this.warmth * 0.35 + this.particleBurst * 0.25);
    }

    // 카메라 3D 패럴랙스 & 전진 레일 워킹
    if (this.mode === "night-sky") {
      this.skyLookYaw += (this.targetYaw - this.skyLookYaw) * 0.07;
      this.skyLookPitch += (this.targetPitch - this.skyLookPitch) * 0.07;
      const yaw = this.skyLookYaw + this.smoothPointer.x * 0.12;
      const pitch = this.skyLookPitch + this.smoothPointer.y * 0.08;
      this.camera.position.set(0, 0.1, 4.5 - this.railProgress * 1.1);
      const lookTarget = new THREE.Vector3(
        Math.sin(yaw) * Math.cos(pitch) * 20,
        Math.sin(pitch) * 20,
        -Math.cos(yaw) * Math.cos(pitch) * 20
      );
      this.camera.lookAt(lookTarget);
    } else {
      const zWalk = 6.15 - this.railProgress * 1.85; // 스크롤/진행 시 실제 공간 속으로 걸어 들어감
      const px = this.smoothPointer.x * 0.44;
      const py = 0.22 + this.smoothPointer.y * 0.26 - this.railProgress * 0.08;
      this.camera.position.set(px, py, zWalk);
      this.camera.lookAt(px * 0.28, 0.12 + this.smoothPointer.y * 0.1, -1.2);
    }

    // 성좌 연결 광선 페이드인 (사용자가 별자리를 손으로 깨우기 전에는 기하학 와이어프레임이 보이지 않게 숨김)
    if (this.constellationLines) {
      for (const [cid, mat] of this.constellationLines) {
        const targetOp = this.unlockedConstellations.has(cid) ? 0.86 : 0.0;
        mat.opacity += (targetOp - mat.opacity) * 0.07;
      }
    }

    // 유니폼 갱신
    this.skyMat.uniforms.uTime.value = elapsed;
    this.skyMat.uniforms.uWarmth.value = this.warmth;

    this.stageMat.uniforms.uTime.value = elapsed;
    this.stageMat.uniforms.uWarmth.value = this.warmth;
    this.stageMat.uniforms.uShadeProgress.value = this.shadeProgress;

    if (this.starMat) {
      this.starMat.uniforms.uTime.value = elapsed;
      if (this.mode === "john-21") {
        // 갈릴리 여명이 밝아올수록 새벽별이 서서히 옅어짐
        this.starMat.uniforms.uStarVisibility.value = Math.max(0.08, 0.62 - this.warmth * 0.52);
      }
    }

    this.waterMat.uniforms.uTime.value = elapsed;
    this.waterMat.uniforms.uWarmth.value = this.warmth;

    this.barleyMat.uniforms.uTime.value = elapsed;
    this.barleyMat.uniforms.uWindBoost.value = this.windBoost;

    this.particleMat.uniforms.uTime.value = elapsed;
    this.particleMat.uniforms.uBurst.value = this.particleBurst;

    this.composer.render();
  }
}
