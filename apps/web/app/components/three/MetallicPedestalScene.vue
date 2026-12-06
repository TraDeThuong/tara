<script setup lang="ts">
import type { HolographicAuthStatus } from './InteractiveCosmicOrb.vue';
import type { ThreeModule, ThreeSceneContext, ThreeSceneHandle } from './types';

const props = withDefaults(
  defineProps<{
    status?: HolographicAuthStatus;
    pointerX?: number;
    pointerY?: number;
    aspectClass?: string;
  }>(),
  {
    status: 'idle',
    pointerX: 0,
    pointerY: 0,
    // Phóng to khung hiển thị thêm ~25%
    aspectClass: 'h-[155px] sm:h-[185px]',
  },
);

const colorMode = useColorMode();

const liveState = {
  status: props.status as HolographicAuthStatus,
  pointerX: props.pointerX,
  pointerY: props.pointerY,
  mode: colorMode.value,
};

watch(
  () => props.status,
  (next) => {
    liveState.status = next;
  },
  { immediate: true },
);

watch(
  () => [props.pointerX, props.pointerY] as const,
  ([px, py]) => {
    liveState.pointerX = px;
    liveState.pointerY = py;
  },
  { immediate: true },
);

let onModeChanged: ((mode: string) => void) | null = null;
watch(
  () => colorMode.value,
  (mode) => {
    liveState.mode = mode;
    onModeChanged?.(mode);
  },
);

interface PedestalPalette {
  idleAccent: number;
  chassisColor: number;
  plateColor: number;
  clampColor: number;
  keyLight: number;
  rimLight: number;
  ambientIntensity: number;
  reflectionOpacity: number;
}

function getPedestalPalette(mode: string): PedestalPalette {
  if (mode === 'dark') {
    return {
      idleAccent: 0x38bdf8,
      chassisColor: 0x131b2b, // Deep machined titanium contrast
      plateColor: 0x354661,   // Dark brushed steel center deck
      clampColor: 0x8ea4c2,   // Crisp gunmetal-silver clamps
      keyLight: 0xe0f2fe,
      rimLight: 0x818cf8,
      ambientIntensity: 0.72,
      reflectionOpacity: 0.44,
    };
  }

  return {
    idleAccent: 0x0284c7,
    chassisColor: 0x94a3b8,
    plateColor: 0xe2e8f0,
    clampColor: 0xf8fafc,
    keyLight: 0xffffff,
    rimLight: 0xa5b4fc,
    ambientIntensity: 1.25,
    reflectionOpacity: 0.34,
  };
}

// Tạo texture vân xước kim loại đồng tâm & hướng tâm thực tế hơn
function createRadialBrushedTexture(THREE: ThreeModule): InstanceType<ThreeModule['CanvasTexture']> {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    const baseGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, size * 0.7);
    baseGrad.addColorStop(0, '#f8fafc');
    baseGrad.addColorStop(0.55, '#cbd5e1');
    baseGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Các vòng tiện CNC đồng tâm tinh tế
    for (let r = 18; r < size * 0.7; r += 3) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 6 === 0 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Các rãnh chia góc kỹ thuật (45 độ)
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.lineWidth = 1.5;
    for (let a = 0; a < 8; a++) {
      const angle = (a * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * 60, cy + Math.sin(angle) * 60);
      ctx.lineTo(cx + Math.cos(angle) * 240, cy + Math.sin(angle) * 240);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createGlowSpriteTexture(THREE: ThreeModule): InstanceType<ThreeModule['CanvasTexture']> {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const half = size / 2;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.25, 'rgba(224, 242, 254, 0.85)');
    gradient.addColorStop(0.6, 'rgba(56, 189, 248, 0.25)');
    gradient.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

// Tạo hình khối bát giác cắt góc (Chamfered Octagon) chuẩn Sci-Fi
function createChamferedOctagonShape(
  THREE: ThreeModule,
  width: number,
  depth: number,
  chamfer: number,
) {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hd = depth / 2;
  const c = Math.min(chamfer, hw * 0.45, hd * 0.45);

  shape.moveTo(-hw + c, -hd);
  shape.lineTo(hw - c, -hd);
  shape.lineTo(hw, -hd + c);
  shape.lineTo(hw, hd - c);
  shape.lineTo(hw - c, hd);
  shape.lineTo(-hw + c, hd);
  shape.lineTo(-hw, hd - c);
  shape.lineTo(-hw, -hd + c);
  shape.closePath();

  return shape;
}

function buildStudioEnvironment(
  THREE: ThreeModule,
  renderer: InstanceType<ThreeModule['WebGLRenderer']>,
  mode: string,
) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const panelGeo = new THREE.PlaneGeometry(9, 5);
  const topMat = new THREE.MeshBasicMaterial({
    color: mode === 'dark' ? 0xbae6fd : 0xffffff,
    side: THREE.DoubleSide,
  });
  const topPanel = new THREE.Mesh(panelGeo, topMat);
  topPanel.position.set(0, 5.5, 1.5);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  const sideGeo = new THREE.PlaneGeometry(6, 5);
  const leftMat = new THREE.MeshBasicMaterial({
    color: mode === 'dark' ? 0x6366f1 : 0xdbeafe,
    side: THREE.DoubleSide,
  });
  const leftPanel = new THREE.Mesh(sideGeo, leftMat);
  leftPanel.position.set(-5.5, 1.5, 2);
  leftPanel.rotation.y = Math.PI / 2;
  envScene.add(leftPanel);

  const rightMat = new THREE.MeshBasicMaterial({
    color: mode === 'dark' ? 0x0ea5e9 : 0xe0f2fe,
    side: THREE.DoubleSide,
  });
  const rightPanel = new THREE.Mesh(sideGeo, rightMat);
  rightPanel.position.set(5.5, 1.5, 2);
  rightPanel.rotation.y = -Math.PI / 2;
  envScene.add(rightPanel);

  const envRT = pmrem.fromScene(envScene, 0.03);

  panelGeo.dispose();
  sideGeo.dispose();
  topMat.dispose();
  leftMat.dispose();
  rightMat.dispose();
  pmrem.dispose();

  return envRT;
}

function setupMetallicPedestal({
  THREE,
  renderer,
  scene,
  camera,
}: ThreeSceneContext): ThreeSceneHandle {
  const palette = getPedestalPalette(liveState.mode);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;

  // Đưa camera lại gần hơn chút để đế to và rõ nét hơn
  camera.fov = 35;
  camera.updateProjectionMatrix();
  camera.position.set(0, 1.48, 4.05);
  camera.lookAt(0, -0.02, 0);

  let envRT = buildStudioEnvironment(THREE, renderer, liveState.mode);
  scene.environment = envRT.texture;

  const brushedTexture = createRadialBrushedTexture(THREE);
  const glowTexture = createGlowSpriteTexture(THREE);

  const ambientLight = new THREE.AmbientLight(0xffffff, palette.ambientIntensity);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(palette.keyLight, 2.1);
  keyLight.position.set(2.5, 4.5, 3.8);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(palette.rimLight, 2.5, 12);
  rimLight.position.set(-3.2, 1.8, 2.0);
  scene.add(rimLight);

  // Phóng to cụm đế lên 1.15x
  const pedestalGroup = new THREE.Group();
  pedestalGroup.position.set(0, -0.08, 0);
  pedestalGroup.scale.setScalar(1.15);
  scene.add(pedestalGroup);

  const underLight = new THREE.PointLight(palette.idleAccent, 2.6, 8);
  underLight.position.set(0, 0.75, 0.2);
  pedestalGroup.add(underLight);

  // 1. TẦNG ĐẾ CHÍNH (Outer Heavy Chassis - Hình bát giác cắt góc)
  const baseShape = createChamferedOctagonShape(THREE, 3.4, 2.15, 0.42);
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.04,
    bevelSegments: 4,
  });
  baseGeo.rotateX(-Math.PI / 2);
  baseGeo.center();

  const baseMat = new THREE.MeshStandardMaterial({
    color: palette.chassisColor,
    metalness: 0.85,
    roughness: 0.34,
    envMapIntensity: 1.3,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = -0.02;
  pedestalGroup.add(baseMesh);

  // 2. RÃNH LED PHÁT SÁNG CHẠY QUANH VIỀN ĐẾ (Neon Trench)
  const neonPts = baseShape.getPoints(32).map((p) => new THREE.Vector3(p.x * 0.96, 0.058, -p.y * 0.96));
  const neonCurve = new THREE.CatmullRomCurve3(neonPts, true);
  const neonTubeGeo = new THREE.TubeGeometry(neonCurve, 96, 0.011, 8, true);
  const neonTubeMat = new THREE.MeshBasicMaterial({
    color: palette.idleAccent,
    transparent: true,
    opacity: 0.85,
  });
  const neonTube = new THREE.Mesh(neonTubeGeo, neonTubeMat);
  pedestalGroup.add(neonTube);

  // 3. TẦNG MÂM XOAY TRUNG TÂM (Upper Brushed Steel Plate)
  const upperShape = createChamferedOctagonShape(THREE, 2.65, 1.65, 0.34);
  const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  upperGeo.rotateX(-Math.PI / 2);
  upperGeo.center();

  const upperMat = new THREE.MeshPhysicalMaterial({
    color: palette.plateColor,
    map: brushedTexture,
    metalness: 0.92,
    roughness: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.5,
  });
  const upperMesh = new THREE.Mesh(upperGeo, upperMat);
  upperMesh.position.y = 0.075;
  pedestalGroup.add(upperMesh);

  // 4. CỤM LÕI PHÁT HOLOGRAM & 4 NGÀM CƠ KHÍ (Mechanical Clamps)
  const emitterGroup = new THREE.Group();
  emitterGroup.position.set(0, 0.115, -0.02);
  pedestalGroup.add(emitterGroup);

  // Vành Bezel ngoài cùng bằng thép bóng
  const outerBezelGeo = new THREE.TorusGeometry(0.92, 0.028, 16, 96);
  const clampMat = new THREE.MeshStandardMaterial({
    color: palette.clampColor,
    metalness: 0.94,
    roughness: 0.16,
    envMapIntensity: 1.6,
  });
  const outerBezel = new THREE.Mesh(outerBezelGeo, clampMat);
  outerBezel.rotation.x = Math.PI / 2;
  emitterGroup.add(outerBezel);

  // 4 Ngàm khóa cơ khí ôm quanh vòng Bezel tạo cảm giác công nghệ cao
  const clampGeo = new THREE.BoxGeometry(0.24, 0.045, 0.11);
  const clampAngles = [Math.PI * 0.22, Math.PI * 0.78, -Math.PI * 0.22, -Math.PI * 0.78];
  for (const angle of clampAngles) {
    const clamp = new THREE.Mesh(clampGeo, clampMat);
    const radius = 0.92;
    clamp.position.set(Math.cos(angle) * radius, 0.015, Math.sin(angle) * radius);
    clamp.rotation.y = -angle + Math.PI / 2;
    emitterGroup.add(clamp);
  }

  // Vòng LED chìm sát mép trong Bezel
  const innerCoreRingGeo = new THREE.TorusGeometry(0.86, 0.012, 12, 96);
  const innerCoreRingMat = new THREE.MeshBasicMaterial({
    color: palette.idleAccent,
    transparent: true,
    opacity: 0.95,
  });
  const innerCoreRing = new THREE.Mesh(innerCoreRingGeo, innerCoreRingMat);
  innerCoreRing.rotation.x = Math.PI / 2;
  innerCoreRing.position.y = 0.006;
  emitterGroup.add(innerCoreRing);

  // 4 Vòng chiếu Hologram phân tầng tạo chiều cao nón ánh sáng
  const ringConfigs = [
    { radius: 0.78, tube: 0.011, arc: Math.PI * 1.45, opacity: 0.85, y: 0.022, speed: -0.22 },
    { radius: 0.62, tube: 0.011, arc: Math.PI * 1.25, opacity: 0.78, y: 0.045, speed: 0.34 },
    { radius: 0.45, tube: 0.01, arc: Math.PI * 1.65, opacity: 0.88, y: 0.072, speed: -0.45 },
    { radius: 0.28, tube: 0.01, arc: Math.PI * 1.2, opacity: 0.95, y: 0.105, speed: 0.6 },
  ];

  const emitterRings: Array<{
    mesh: InstanceType<ThreeModule['Mesh']>;
    mat: InstanceType<ThreeModule['MeshBasicMaterial']>;
    baseY: number;
    baseOpacity: number;
    speed: number;
  }> = [];

  for (let i = 0; i < ringConfigs.length; i++) {
    const cfg = ringConfigs[i]!;
    const geo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 10, 84, cfg.arc);
    const mat = new THREE.MeshBasicMaterial({
      color: palette.idleAccent,
      transparent: true,
      opacity: cfg.opacity,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.y = cfg.y;
    mesh.rotation.z = i * 1.5;
    emitterGroup.add(mesh);
    emitterRings.push({
      mesh,
      mat,
      baseY: cfg.y,
      baseOpacity: cfg.opacity,
      speed: cfg.speed,
    });
  }

  // Đĩa phát sáng lõi trung tâm
  const emitterDiscGeo = new THREE.CircleGeometry(0.85, 64);
  const emitterDiscMat = new THREE.MeshBasicMaterial({
    color: palette.idleAccent,
    map: glowTexture,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const emitterDisc = new THREE.Mesh(emitterDiscGeo, emitterDiscMat);
  emitterDisc.rotation.x = -Math.PI / 2;
  emitterDisc.position.y = 0.008;
  emitterGroup.add(emitterDisc);

  // Center Optical Projector Core (concentrated pinpoint lens at emitter center)
  const coreHotspotMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xf0f9ff,
    transparent: true,
    opacity: liveState.mode === 'dark' ? 0.95 : 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreHotspotSprite = new THREE.Sprite(coreHotspotMat);
  coreHotspotSprite.position.set(0, 0.04, 0);
  coreHotspotSprite.scale.setScalar(0.62);
  emitterGroup.add(coreHotspotSprite);

  // 3D Upward Volumetric Projector Cone (active in Dark Mode)
  const beamUniforms = {
    uColor: { value: new THREE.Color(palette.idleAccent) },
    uIntensity: { value: liveState.mode === 'dark' ? 0.58 : 0.0 },
    uTime: { value: 0 },
  };
  const beamConeGeo = new THREE.CylinderGeometry(1.15, 0.08, 1.35, 48, 1, true);
  const beamConeMat = new THREE.ShaderMaterial({
    uniforms: beamUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float facing = pow(abs(dot(normalize(vNormal), viewDir)), 1.4);
        float verticalFade = smoothstep(1.0, 0.05, vUv.y);
        float rays = 0.85 + 0.15 * sin(vUv.x * 25.1327 + uTime * 0.6);
        float alpha = facing * verticalFade * rays * uIntensity;
        gl_FragColor = vec4(mix(uColor, vec3(0.95, 0.98, 1.0), (1.0 - vUv.y) * 0.35), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beamConeMesh = new THREE.Mesh(beamConeGeo, beamConeMat);
  beamConeMesh.position.set(0, 0.72, 0);
  emitterGroup.add(beamConeMesh);

  // Vệt lóa ánh sáng (Lens Flare) ở mép trước vành kim loại
  const frontFlareMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const frontFlare = new THREE.Sprite(frontFlareMat);
  frontFlare.position.set(0, 0.035, 0.88);
  frontFlare.scale.set(0.95, 0.26, 1);
  emitterGroup.add(frontFlare);

  // Bóng phản chiếu ánh sáng trên bề mặt mâm thép
  const reflPoolGeo = new THREE.PlaneGeometry(2.5, 1.1);
  const reflPoolMat = new THREE.MeshBasicMaterial({
    color: palette.idleAccent,
    map: glowTexture,
    transparent: true,
    opacity: palette.reflectionOpacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const reflPool = new THREE.Mesh(reflPoolGeo, reflPoolMat);
  reflPool.rotation.x = -Math.PI / 2;
  reflPool.position.set(0, 0.112, 0.25);
  pedestalGroup.add(reflPool);

  const currentAccent = new THREE.Color(palette.idleAccent);
  const targetAccent = new THREE.Color(palette.idleAccent);
  let currentGlowBoost = 1;

  onModeChanged = (mode: string) => {
    const next = getPedestalPalette(mode);
    baseMat.color.setHex(next.chassisColor);
    upperMat.color.setHex(next.plateColor);
    clampMat.color.setHex(next.clampColor);
    keyLight.color.setHex(next.keyLight);
    rimLight.color.setHex(next.rimLight);
    ambientLight.intensity = next.ambientIntensity;

    const nextEnvRT = buildStudioEnvironment(THREE, renderer, mode);
    scene.environment = nextEnvRT.texture;
    envRT.dispose();
    envRT = nextEnvRT;
  };

  return {
    update(elapsedSec: number, deltaSec: number) {
      const nextPalette = getPedestalPalette(liveState.mode);

      let targetGlowBoost = 1.0;
      let speedMultiplier = 1.0;

      if (liveState.status === 'error') {
        targetAccent.setHex(liveState.mode === 'dark' ? 0xf87171 : 0xef4444);
        targetGlowBoost = 1.9;
        speedMultiplier = 1.5;
      } else if (liveState.status === 'success') {
        targetAccent.setHex(0x34d399); // Xanh ngọc lục bảo khi xác thực thành công
        targetGlowBoost = 2.3;
        speedMultiplier = 2.2;
      } else if (liveState.status === 'submitting') {
        targetAccent.setHex(0x38bdf8);
        targetGlowBoost = 1.45;
        speedMultiplier = 2.0;
      } else {
        targetAccent.setHex(nextPalette.idleAccent);
        targetGlowBoost = 1.0;
        speedMultiplier = 1.0;
      }

      const colorLerp = Math.min(1, deltaSec * 8.5);
      currentAccent.lerp(targetAccent, colorLerp);
      currentGlowBoost += (targetGlowBoost - currentGlowBoost) * colorLerp;

      neonTubeMat.color.copy(currentAccent);
      innerCoreRingMat.color.copy(currentAccent);
      underLight.color.copy(currentAccent);
      underLight.intensity = 2.6 * currentGlowBoost;

      const pulse = Math.sin(elapsedSec * 2.2) * 0.08;
      const isDarkMode = liveState.mode === 'dark';
      const darkBoost = isDarkMode ? 1.65 : 0.75;

      emitterDiscMat.color.copy(currentAccent);
      emitterDiscMat.opacity = Math.min(0.95, (0.58 + pulse) * currentGlowBoost);

      coreHotspotMat.color.copy(currentAccent).lerp(new THREE.Color(0xf0f9ff), 0.58);
      coreHotspotMat.opacity = Math.min(1, (0.72 + pulse * 0.5) * darkBoost * currentGlowBoost);
      coreHotspotSprite.scale.setScalar((0.58 + pulse * 0.35) * (isDarkMode ? 1.18 : 0.85));

      beamUniforms.uColor.value.copy(currentAccent);
      beamUniforms.uIntensity.value = isDarkMode ? 0.58 * currentGlowBoost : 0.0;
      beamUniforms.uTime.value = elapsedSec;

      reflPoolMat.color.copy(currentAccent);
      reflPoolMat.opacity = Math.min(0.75, nextPalette.reflectionOpacity * currentGlowBoost);

      // Hiệu ứng nhịp thở nâng hạ nhẹ cho các vòng chiếu hologram
      for (let i = 0; i < emitterRings.length; i++) {
        const ring = emitterRings[i]!;
        ring.mesh.rotation.z += deltaSec * ring.speed * speedMultiplier;
        ring.mesh.position.y = ring.baseY + Math.sin(elapsedSec * 2.5 + i * 0.9) * 0.008 * currentGlowBoost;
        ring.mat.color.copy(currentAccent);
        ring.mat.opacity = Math.min(1, ring.baseOpacity * (0.85 + 0.15 * currentGlowBoost));
      }

      const targetYaw = liveState.pointerX * 0.12;
      const targetPitch = -liveState.pointerY * 0.04;
      const parallaxLerp = Math.min(1, deltaSec * 5.5);

      pedestalGroup.rotation.y += (targetYaw - pedestalGroup.rotation.y) * parallaxLerp;
      pedestalGroup.rotation.x += (targetPitch - pedestalGroup.rotation.x) * parallaxLerp;
    },
    dispose() {
      onModeChanged = null;
      scene.environment = null;
      envRT.dispose();
      brushedTexture.dispose();
      glowTexture.dispose();
    },
  };
}
</script>

<template>
  <div class="pointer-events-none relative w-full overflow-hidden">
    <ThreeCosmicCanvas
      :setup="setupMetallicPedestal"
      :aspect-class="aspectClass"
      aria-label="Multi-tier chamfered titanium and brushed steel holographic emitter pedestal"
    />
  </div>
</template>