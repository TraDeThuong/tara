<script setup lang="ts">
import type { ThreeModule, ThreeSceneContext, ThreeSceneHandle } from './types';

withDefaults(
  defineProps<{
    aspectClass?: string;
  }>(),
  {
    aspectClass: 'h-[300px] sm:h-[340px]',
  },
);

const colorMode = useColorMode();

interface NebulaPalette {
  coreColor: number;
  coreEmissive: number;
  rimColor: number;
  ringPrimary: number;
  ringSecondary: number;
  pedestalColor: number;
  pedestalEdge: number;
  gridColor: number;
  emitterColor: number;
  keyLightColor: number;
  rimLightColor: number;
  ambientIntensity: number;
}

function getPalette(mode: string): NebulaPalette {
  if (mode === 'dark') {
    return {
      coreColor: 0x3b4d82,
      coreEmissive: 0x2e1f5e,
      rimColor: 0x67e8f9,
      ringPrimary: 0xc4b5fd,
      ringSecondary: 0x67e8f9,
      pedestalColor: 0x0f1932,
      pedestalEdge: 0x67e8f9,
      gridColor: 0x38bdf8,
      emitterColor: 0x67e8f9,
      keyLightColor: 0xe0f2fe,
      rimLightColor: 0xa78bfa,
      ambientIntensity: 1.05,
    };
  }

  return {
    coreColor: 0xd8e6fb,
    coreEmissive: 0x8b84d7,
    rimColor: 0x38bdf8,
    ringPrimary: 0x818cf8,
    ringSecondary: 0x38bdf8,
    pedestalColor: 0xe2eefb,
    pedestalEdge: 0x0284c7,
    gridColor: 0x7dd3fc,
    emitterColor: 0x38bdf8,
    keyLightColor: 0xffffff,
    rimLightColor: 0x818cf8,
    ambientIntensity: 1.35,
  };
}

function createGlowSpriteTexture(THREE: ThreeModule): InstanceType<ThreeModule['CanvasTexture']> {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const half = size / 2;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.28, 'rgba(255, 255, 255, 0.85)');
    gradient.addColorStop(0.65, 'rgba(186, 230, 253, 0.28)');
    gradient.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

let applyPaletteFn: ((mode: string) => void) | null = null;

watch(
  () => colorMode.value,
  (nextMode) => {
    applyPaletteFn?.(nextMode);
  },
);

function setupNebulaPedestal({
  THREE,
  container,
  scene,
  camera,
  isCompact,
}: ThreeSceneContext): ThreeSceneHandle {
  const palette = getPalette(colorMode.value);
  const glowTexture = createGlowSpriteTexture(THREE);

  camera.position.set(0, 0.45, 6.4);
  camera.lookAt(0, -0.1, 0);

  const stageGroup = new THREE.Group();
  stageGroup.rotation.x = 0.08;
  scene.add(stageGroup);

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, palette.ambientIntensity);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(palette.keyLightColor, 1.9);
  keyLight.position.set(3.8, 4.5, 5.2);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(palette.rimLightColor, 2.8, 16);
  rimLight.position.set(-3.4, 1.2, 2.6);
  scene.add(rimLight);

  const underLight = new THREE.PointLight(palette.emitterColor, 2.4, 10);
  underLight.position.set(0, -0.7, 0.8);
  stageGroup.add(underLight);

  // ==========================================================================
  // 1. Floating Nebula Planet (centered at y = 0.48)
  // ==========================================================================
  const planetGroup = new THREE.Group();
  planetGroup.position.set(0, 0.48, 0);
  stageGroup.add(planetGroup);

  const coreGeometry = new THREE.SphereGeometry(0.95, 48, 48);
  const coreMaterial = new THREE.MeshPhysicalMaterial({
    color: palette.coreColor,
    emissive: palette.coreEmissive,
    emissiveIntensity: 0.35,
    metalness: 0.12,
    roughness: 0.36,
    clearcoat: 0.65,
    clearcoatRoughness: 0.25,
    transparent: true,
    opacity: 0.94,
  });
  const coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
  planetGroup.add(coreMesh);

  // Fresnel rim-glow halo
  const fresnelUniforms = {
    uRimColor: { value: new THREE.Color(palette.rimColor) },
  };
  const fresnelGeometry = new THREE.SphereGeometry(1.04, 48, 48);
  const fresnelMaterial = new THREE.ShaderMaterial({
    uniforms: fresnelUniforms,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPosition = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uRimColor;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        vec3 viewDir = normalize(vViewPosition);
        float fresnel = pow(1.0 - max(dot(normalize(vNormal), viewDir), 0.0), 2.6);
        gl_FragColor = vec4(uRimColor, fresnel * 0.72);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const fresnelMesh = new THREE.Mesh(fresnelGeometry, fresnelMaterial);
  planetGroup.add(fresnelMesh);

  // Surface stardust particle shell
  const dustCount = isCompact ? 150 : 320;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustColors = new Float32Array(dustCount * 3);
  const swatchColors = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xc4b5fd),
    new THREE.Color(0x67e8f9),
    new THREE.Color(0xfbcfe8),
  ];

  for (let i = 0; i < dustCount; i++) {
    const r = 0.97 + Math.random() * 0.11;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    dustPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    dustPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    dustPositions[i * 3 + 2] = r * Math.cos(phi);

    const picked = swatchColors[i % swatchColors.length]!;
    dustColors[i * 3] = picked.r;
    dustColors[i * 3 + 1] = picked.g;
    dustColors[i * 3 + 2] = picked.b;
  }

  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeometry.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));
  const dustMaterial = new THREE.PointsMaterial({
    size: isCompact ? 0.09 : 0.105,
    map: glowTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeometry, dustMaterial);
  planetGroup.add(dustPoints);

  // 8 bright emissive hotspot nodes
  const hotspotGeometry = new THREE.SphereGeometry(0.036, 12, 12);
  const hotspotMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
  });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + 0.35;
    const elev = ((i % 3) - 1) * 0.42;
    const r = 0.96;
    const node = new THREE.Mesh(hotspotGeometry, hotspotMaterial);
    node.position.set(
      r * Math.cos(elev) * Math.cos(angle),
      r * Math.sin(elev),
      r * Math.cos(elev) * Math.sin(angle),
    );
    planetGroup.add(node);
  }

  // Tilted equatorial Saturn-like luminous ring + ring dust
  const planetRingGroup = new THREE.Group();
  planetRingGroup.rotation.x = Math.PI * 0.42;
  planetRingGroup.rotation.y = -0.34;
  planetGroup.add(planetRingGroup);

  const mainRingGeo = new THREE.TorusGeometry(1.36, 0.016, 12, isCompact ? 64 : 96);
  const mainRingMat = new THREE.MeshBasicMaterial({
    color: palette.ringPrimary,
    transparent: true,
    opacity: 0.85,
  });
  const mainRing = new THREE.Mesh(mainRingGeo, mainRingMat);
  planetRingGroup.add(mainRing);

  const haloRingGeo = new THREE.TorusGeometry(1.42, 0.032, 12, isCompact ? 64 : 96);
  const haloRingMat = new THREE.MeshBasicMaterial({
    color: palette.ringSecondary,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloRing = new THREE.Mesh(haloRingGeo, haloRingMat);
  planetRingGroup.add(haloRing);

  const ringDustCount = isCompact ? 60 : 120;
  const ringDustPos = new Float32Array(ringDustCount * 3);
  for (let i = 0; i < ringDustCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.28 + Math.random() * 0.24;
    ringDustPos[i * 3] = Math.cos(a) * r;
    ringDustPos[i * 3 + 1] = Math.sin(a) * r;
    ringDustPos[i * 3 + 2] = (Math.random() - 0.5) * 0.05;
  }
  const ringDustGeo = new THREE.BufferGeometry();
  ringDustGeo.setAttribute('position', new THREE.BufferAttribute(ringDustPos, 3));
  const ringDustMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.065,
    map: glowTexture,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ringDust = new THREE.Points(ringDustGeo, ringDustMat);
  planetRingGroup.add(ringDust);

  // ==========================================================================
  // 2. Upper Cosmic Arch (shimmering crescent behind the planet)
  // ==========================================================================
  const archCount = isCompact ? 110 : 240;
  const archPositions = new Float32Array(archCount * 3);
  for (let i = 0; i < archCount; i++) {
    const t = Math.random();
    const angle = Math.PI * (0.12 + t * 0.76);
    const radius = 2.2 + (Math.random() - 0.5) * 0.28;
    archPositions[i * 3] = Math.cos(angle) * radius;
    archPositions[i * 3 + 1] = Math.sin(angle) * radius * 0.88 - 0.12;
    archPositions[i * 3 + 2] = -0.65 + (Math.random() - 0.5) * 0.22;
  }
  const archGeo = new THREE.BufferGeometry();
  archGeo.setAttribute('position', new THREE.BufferAttribute(archPositions, 3));
  const archMat = new THREE.PointsMaterial({
    color: palette.ringSecondary,
    size: isCompact ? 0.06 : 0.075,
    map: glowTexture,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const archPoints = new THREE.Points(archGeo, archMat);
  stageGroup.add(archPoints);

  // ==========================================================================
  // 3. Holographic Emitter Pedestal (positioned at y = -1.18)
  // ==========================================================================
  const pedestalGroup = new THREE.Group();
  pedestalGroup.position.set(0, -1.18, 0);
  stageGroup.add(pedestalGroup);

  const slabGeo = new THREE.BoxGeometry(3.2, 0.14, 2.3);
  const slabMat = new THREE.MeshPhysicalMaterial({
    color: palette.pedestalColor,
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.86,
  });
  const slabMesh = new THREE.Mesh(slabGeo, slabMat);
  pedestalGroup.add(slabMesh);

  const edgeGeo = new THREE.EdgesGeometry(slabGeo);
  const edgeMat = new THREE.LineBasicMaterial({
    color: palette.pedestalEdge,
    transparent: true,
    opacity: 0.58,
  });
  const slabEdges = new THREE.LineSegments(edgeGeo, edgeMat);
  pedestalGroup.add(slabEdges);

  // Subtle holographic surface grid lines
  const gridSegments: number[] = [];
  const halfW = 1.48;
  const halfD = 1.04;
  for (let x = -1.2; x <= 1.21; x += 0.4) {
    gridSegments.push(x, 0.074, -halfD, x, 0.074, halfD);
  }
  for (let z = -0.8; z <= 0.81; z += 0.4) {
    gridSegments.push(-halfW, 0.074, z, halfW, 0.074, z);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridSegments, 3));
  const gridMat = new THREE.LineBasicMaterial({
    color: palette.gridColor,
    transparent: true,
    opacity: 0.26,
  });
  const gridLines = new THREE.LineSegments(gridGeo, gridMat);
  pedestalGroup.add(gridLines);

  // 3 concentric rotating emitter rings
  const emitterRingConfigs = [
    { radius: 0.62, tube: 0.015, opacity: 0.72, arc: Math.PI * 1.6 },
    { radius: 0.92, tube: 0.012, opacity: 0.56, arc: Math.PI * 1.35 },
    { radius: 1.22, tube: 0.014, opacity: 0.64, arc: Math.PI * 1.8 },
  ];
  const emitterRings: Array<InstanceType<ThreeModule['Mesh']>> = [];
  const emitterMaterials: Array<InstanceType<ThreeModule['MeshBasicMaterial']>> = [];

  for (let i = 0; i < emitterRingConfigs.length; i++) {
    const cfg = emitterRingConfigs[i]!;
    const geo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 10, 72, cfg.arc);
    const mat = new THREE.MeshBasicMaterial({
      color: palette.emitterColor,
      transparent: true,
      opacity: cfg.opacity,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.095 + i * 0.012;
    ring.rotation.z = i * 1.1;
    pedestalGroup.add(ring);
    emitterRings.push(ring);
    emitterMaterials.push(mat);
  }

  // Upward emitter glow disc on the pedestal top
  const glowDiscGeo = new THREE.CircleGeometry(1.05, 48);
  const glowDiscMat = new THREE.MeshBasicMaterial({
    color: palette.emitterColor,
    map: glowTexture,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glowDisc = new THREE.Mesh(glowDiscGeo, glowDiscMat);
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.y = 0.08;
  pedestalGroup.add(glowDisc);

  // ==========================================================================
  // 4. Interactive Mouse / Touch Drag-to-Rotate + Inertia + Hover Parallax
  // ==========================================================================
  let isDragging = false;
  let activePointerId: number | null = null;
  let lastX = 0;
  let lastY = 0;
  let dragDistance = 0;

  let targetYaw = 0;
  let targetPitch = 0.08;
  let velYaw = 0;
  let velPitch = 0;
  let hoverYaw = 0;
  let hoverPitch = 0;

  const clampPitch = (val: number) => Math.max(-0.42, Math.min(0.62, val));

  const handlePointerDown = (event: PointerEvent) => {
    isDragging = true;
    activePointerId = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    dragDistance = 0;
    velYaw = 0;
    velPitch = 0;
    try {
      container.setPointerCapture(event.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (isDragging) {
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      dragDistance += Math.hypot(dx, dy);

      const deltaYaw = dx * 0.009;
      const deltaPitch = dy * 0.006;

      targetYaw += deltaYaw;
      targetPitch = clampPitch(targetPitch + deltaPitch);
      velYaw = deltaYaw;
      velPitch = deltaPitch;
      return;
    }

    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    hoverYaw = nx * 0.14;
    hoverPitch = -ny * 0.09;
  };

  const endDrag = () => {
    if (!isDragging) {
      return;
    }
    isDragging = false;
    if (activePointerId !== null) {
      try {
        if (container.hasPointerCapture(activePointerId)) {
          container.releasePointerCapture(activePointerId);
        }
      } catch {
        // Ignore release errors
      }
      activePointerId = null;
    }
  };

  const handlePointerLeave = () => {
    hoverYaw = 0;
    hoverPitch = 0;
  };

  const handleDoubleClick = (event: MouseEvent) => {
    event.stopPropagation();
    targetYaw = 0;
    targetPitch = 0.08;
    velYaw = 0;
    velPitch = 0;
  };

  const handleClick = (event: MouseEvent) => {
    if (dragDistance > 5) {
      event.stopPropagation();
    }
  };

  container.addEventListener('pointerdown', handlePointerDown);
  container.addEventListener('pointermove', handlePointerMove);
  container.addEventListener('pointerup', endDrag);
  container.addEventListener('pointercancel', endDrag);
  container.addEventListener('pointerleave', handlePointerLeave);
  container.addEventListener('dblclick', handleDoubleClick);
  container.addEventListener('click', handleClick);

  applyPaletteFn = (mode: string) => {
    const next = getPalette(mode);
    coreMaterial.color.setHex(next.coreColor);
    coreMaterial.emissive.setHex(next.coreEmissive);
    fresnelUniforms.uRimColor.value.setHex(next.rimColor);
    mainRingMat.color.setHex(next.ringPrimary);
    haloRingMat.color.setHex(next.ringSecondary);
    archMat.color.setHex(next.ringSecondary);
    slabMat.color.setHex(next.pedestalColor);
    edgeMat.color.setHex(next.pedestalEdge);
    gridMat.color.setHex(next.gridColor);
    glowDiscMat.color.setHex(next.emitterColor);
    underLight.color.setHex(next.emitterColor);
    for (const mat of emitterMaterials) {
      mat.color.setHex(next.emitterColor);
    }
    ambientLight.intensity = next.ambientIntensity;
    keyLight.color.setHex(next.keyLightColor);
    rimLight.color.setHex(next.rimLightColor);
  };

  return {
    update(elapsedSec: number, deltaSec: number) {
      // Gentle idle animation on the floating planet & stardust
      planetGroup.position.y = 0.48 + Math.sin(elapsedSec * 1.15) * 0.065;
      coreMesh.rotation.y += deltaSec * 0.16;
      dustPoints.rotation.y += deltaSec * 0.12;
      dustPoints.rotation.x = Math.sin(elapsedSec * 0.4) * 0.06;
      ringDust.rotation.z += deltaSec * 0.22;

      // Concentric emitter rings rotate in alternating directions
      if (emitterRings[0]) emitterRings[0].rotation.z += deltaSec * 0.42;
      if (emitterRings[1]) emitterRings[1].rotation.z -= deltaSec * 0.3;
      if (emitterRings[2]) emitterRings[2].rotation.z += deltaSec * 0.22;

      // Subtle breathing pulse on emitter glow
      glowDiscMat.opacity = 0.48 + Math.sin(elapsedSec * 1.8) * 0.1;

      // Inertia damping after pointer release
      if (!isDragging) {
        const damping = Math.pow(0.92, deltaSec * 60);
        targetYaw += velYaw * (deltaSec * 60) * 0.45;
        targetPitch = clampPitch(targetPitch + velPitch * (deltaSec * 60) * 0.45);
        velYaw *= damping;
        velPitch *= damping;
      }

      const idleSway = Math.sin(elapsedSec * 0.5) * 0.04;
      const desiredYaw = targetYaw + hoverYaw + idleSway;
      const desiredPitch = clampPitch(targetPitch + hoverPitch);

      const lerpFactor = Math.min(1, deltaSec * 7.5);
      stageGroup.rotation.y += (desiredYaw - stageGroup.rotation.y) * lerpFactor;
      stageGroup.rotation.x += (desiredPitch - stageGroup.rotation.x) * lerpFactor;
    },
    dispose() {
      applyPaletteFn = null;
      glowTexture.dispose();
      container.removeEventListener('pointerdown', handlePointerDown);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerup', endDrag);
      container.removeEventListener('pointercancel', endDrag);
      container.removeEventListener('pointerleave', handlePointerLeave);
      container.removeEventListener('dblclick', handleDoubleClick);
      container.removeEventListener('click', handleClick);
    },
  };
}
</script>

<template>
  <div class="group relative">
    <ThreeCosmicCanvas
      :setup="setupNebulaPedestal"
      :aspect-class="aspectClass"
      class="cursor-grab active:cursor-grabbing touch-none"
      aria-label="Interactive 3D holographic nebula planet and emitter pedestal"
    />
    <span
      class="pointer-events-none absolute bottom-2 right-2 rounded-full border border-(--glass-border) bg-(--glass-bg-strong) px-2.5 py-0.5 font-mono text-[10px] text-(--ink-muted) opacity-85 backdrop-blur-md transition-opacity group-hover:opacity-100"
    >
      Drag to rotate · Double-click reset
    </span>
  </div>
</template>
