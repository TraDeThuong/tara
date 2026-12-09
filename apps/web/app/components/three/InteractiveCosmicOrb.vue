<script setup lang="ts">
import type { ThreeModule, ThreeSceneContext, ThreeSceneHandle } from './types';

export type HolographicAuthStatus = 'idle' | 'submitting' | 'error' | 'success';

const props = withDefaults(
  defineProps<{
    status?: HolographicAuthStatus;
    aspectClass?: string;
  }>(),
  {
    status: 'idle',
    aspectClass: 'h-full w-full',
  },
);

const emit = defineEmits<{
  'drag-change': [dragging: boolean];
}>();

const colorMode = useColorMode();

const liveState = {
  status: props.status as HolographicAuthStatus,
  mode: colorMode.value,
  errorTimer: 0,
};

watch(
  () => props.status,
  (next, prev) => {
    liveState.status = next;
    if (next === 'error' && prev !== 'error') {
      liveState.errorTimer = 0.001;
    } else if (next !== 'error') {
      liveState.errorTimer = 0;
    }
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

interface OrbPalette {
  baseOrb: number;
  orbEmissive: number;
  idleAccent: number;
  keyLight: number;
  rimLight: number;
  ambientIntensity: number;
}

// Preserve the original color palette 100%
function getOrbPalette(mode: string): OrbPalette {
  if (mode === 'dark') {
    return {
      baseOrb: 0xc8c2e8,
      orbEmissive: 0x38285c,
      idleAccent: 0x67e8f9,
      keyLight: 0xe0f2fe,
      rimLight: 0xa78bfa,
      ambientIntensity: 1.0,
    };
  }

  return {
    baseOrb: 0xede7f6,
    orbEmissive: 0x745f8c,
    idleAccent: 0x38bdf8,
    keyLight: 0xffffff,
    rimLight: 0xc4b5fd,
    ambientIntensity: 1.32,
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
    gradient.addColorStop(0.24, 'rgba(255, 255, 255, 0.88)');
    gradient.addColorStop(0.58, 'rgba(186, 230, 253, 0.34)');
    gradient.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function setupInteractiveOrb({
  THREE,
  container,
  renderer,
  scene,
  camera,
  isCompact,
}: ThreeSceneContext): ThreeSceneHandle {
  const palette = getOrbPalette(liveState.mode);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  camera.fov = 36;
  camera.updateProjectionMatrix();
  camera.position.set(0, 0, 5.9);
  camera.lookAt(0, 0, 0);

  const glowTexture = createGlowSpriteTexture(THREE);

  // Lighting (original values preserved)
  const ambientLight = new THREE.AmbientLight(0xffffff, palette.ambientIntensity);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(palette.keyLight, 1.9);
  keyLight.position.set(3.2, 3.8, 4.6);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(palette.rimLight, 2.8, 14);
  rimLight.position.set(-3.2, 1.4, 2.4);
  scene.add(rimLight);

  const accentLight = new THREE.PointLight(palette.idleAccent, 2.2, 12);
  accentLight.position.set(0.4, -2.4, 2.2);
  scene.add(accentLight);

  // Subtle background crescent shimmer arc behind the orb
  const archCount = isCompact ? 70 : 140;
  const archPos = new Float32Array(archCount * 3);
  for (let i = 0; i < archCount; i++) {
    const t = Math.random();
    const angle = Math.PI * (0.08 + t * 0.84);
    const radius = 1.56 + (Math.random() - 0.5) * 0.18;
    archPos[i * 3] = Math.cos(angle) * radius;
    archPos[i * 3 + 1] = Math.sin(angle) * radius * 0.9 - 0.14;
    archPos[i * 3 + 2] = -0.65 + (Math.random() - 0.5) * 0.15;
  }
  const archGeo = new THREE.BufferGeometry();
  archGeo.setAttribute('position', new THREE.BufferAttribute(archPos, 3));
  const archMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.058,
    map: glowTexture,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const archPoints = new THREE.Points(archGeo, archMat);
  scene.add(archPoints);

  // ==========================================================================
  // Main 360° Draggable Cosmic Orb Group
  // ==========================================================================
  const orbGroup = new THREE.Group();
  const restQuaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.14, -0.22, 0.06));
  orbGroup.quaternion.copy(restQuaternion);
  scene.add(orbGroup);

  // Orb core using the original pastel nebula palette computed in 3D object space to avoid a UV seam
  const orbUniforms = {
    uBaseOrb: { value: new THREE.Color(palette.baseOrb) },
    uEmissive: { value: new THREE.Color(palette.orbEmissive) },
    uRimAccent: { value: new THREE.Color(palette.idleAccent) },
    uAmbient: { value: palette.ambientIntensity },
    uGlowBoost: { value: 1.0 },
  };

  const orbGeo = new THREE.SphereGeometry(1.02, 64, 64);
  const orbMat = new THREE.ShaderMaterial({
    uniforms: orbUniforms,
    vertexShader: `
      varying vec3 vObjPos;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vObjPos = position;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uBaseOrb;
      uniform vec3 uEmissive;
      uniform vec3 uRimAccent;
      uniform float uAmbient;
      uniform float uGlowBoost;

      varying vec3 vObjPos;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      float gyroid(vec3 p) {
        return dot(sin(p), cos(p.yzx));
      }

      float fbm(vec3 p) {
        float sum = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          sum += amp * gyroid(p);
          p = p * 2.02 + vec3(0.31, -0.47, 0.23);
          amp *= 0.5;
        }
        return sum;
      }

      void main() {
        vec3 p = normalize(vObjPos) * 2.3;
        float warp = fbm(p);
        float n = fbm(p + warp * 0.9);

        // Original pastel tones matching createNebulaTexture:
        vec3 colLavender = vec3(0.784, 0.769, 0.863); // #c8c4dc
        vec3 colPlum     = vec3(0.549, 0.490, 0.639); // #8c7da3
        vec3 colPink     = vec3(1.000, 0.878, 0.910); // #ffe0e8
        vec3 colSky      = vec3(0.729, 0.902, 0.992); // #bae6fd
        vec3 colDeep     = vec3(0.263, 0.220, 0.384); // #433862

        vec3 texCol = mix(colPlum, colLavender, smoothstep(-0.6, 0.6, n));
        texCol = mix(texCol, colPink, smoothstep(0.15, 0.75, warp) * 0.68);
        texCol = mix(texCol, colSky, smoothstep(0.2, 0.8, -n) * 0.55);
        texCol = mix(texCol, colDeep, smoothstep(0.35, 0.9, -warp) * 0.42);

        // Multiply with baseOrb & add emissive matching the previous MeshPhysicalMaterial
        vec3 albedo = texCol * uBaseOrb;

        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        vec3 L = normalize(vec3(3.2, 3.8, 4.6));
        float diff = max(dot(N, L), 0.0) * 0.48 + (0.52 * uAmbient);

        // Subtle specular clearcoat matching previous clearcoat: 0.58
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 32.0) * 0.28;

        // Inner fresnel hugging the sphere surface
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);

        vec3 finalCol = albedo * diff + uEmissive * 0.36 + vec3(spec);
        finalCol += uRimAccent * fresnel * (0.52 * uGlowBoost);

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
    transparent: false,
    depthWrite: true,
  });
  const orbMesh = new THREE.Mesh(orbGeo, orbMat);
  orbGroup.add(orbMesh);

  // Outer Fresnel rim glow (fades smoothly to 0 at outer edge to prevent hard clipping)
  const fresnelUniforms = {
    uRimColor: { value: new THREE.Color(palette.idleAccent) },
    uIntensity: { value: 0.85 },
  };
  const fresnelGeo = new THREE.SphereGeometry(1.12, 48, 48);
  const fresnelMat = new THREE.ShaderMaterial({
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
      uniform float uIntensity;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        vec3 viewDir = normalize(vViewPosition);
        float ndotv = max(dot(normalize(vNormal), viewDir), 0.0);
        float fresnel = pow(1.0 - ndotv, 2.6) * smoothstep(0.0, 0.32, ndotv);
        gl_FragColor = vec4(uRimColor, fresnel * uIntensity * 1.35);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const fresnelMesh = new THREE.Mesh(fresnelGeo, fresnelMat);
  orbGroup.add(fresnelMesh);

  // 10 hotspot flares (normalized to radius 1.035 so they sit cleanly above the orb surface)
  const hotspotSprites: Array<{
    sprite: InstanceType<ThreeModule['Sprite']>;
    baseScale: number;
    phase: number;
  }> = [];
  const hotspotCoords: Array<[number, number, number, number, number]> = [
    [-0.45, 0.35, 0.88, 0.4, 0xffe4e6],
    [0.52, -0.18, 0.84, 0.52, 0xffd6e0],
    [0.12, 0.58, 0.8, 0.34, 0xffffff],
    [-0.68, -0.22, 0.68, 0.3, 0xe0f2fe],
    [0.64, 0.34, -0.68, 0.36, 0xfbcfe8],
    [-0.24, -0.58, -0.78, 0.38, 0xbae6fd],
    [-0.58, 0.2, -0.78, 0.34, 0xffe4e6],
    [0.24, -0.45, 0.86, 0.32, 0xfde68a],
    [-0.32, 0.7, -0.6, 0.28, 0xe0f2fe],
    [0.36, 0.14, 0.94, 0.42, 0xfff1f2],
  ];

  const posVec = new THREE.Vector3();
  for (let i = 0; i < hotspotCoords.length; i++) {
    const [hx, hy, hz, scale, tint] = hotspotCoords[i]!;
    posVec.set(hx, hy, hz).normalize().multiplyScalar(1.035);
    const mat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: tint,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(posVec);
    sprite.scale.setScalar(scale);
    orbGroup.add(sprite);
    hotspotSprites.push({ sprite, baseScale: scale, phase: i * 0.75 });
  }

  // Surface stardust particle shell (original swatch colors preserved)
  const dustCount = isCompact ? 130 : 260;
  const dustPos = new Float32Array(dustCount * 3);
  const dustColors = new Float32Array(dustCount * 3);
  const swatches = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xfbcfe8),
    new THREE.Color(0xbae6fd),
    new THREE.Color(0xc4b5fd),
  ];

  for (let i = 0; i < dustCount; i++) {
    const r = 1.04 + Math.random() * 0.12;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    dustPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    dustPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    dustPos[i * 3 + 2] = r * Math.cos(phi);
    const c = swatches[i % swatches.length]!;
    dustColors[i * 3] = c.r;
    dustColors[i * 3 + 1] = c.g;
    dustColors[i * 3 + 2] = c.b;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));
  const dustMat = new THREE.PointsMaterial({
    size: isCompact ? 0.075 : 0.09,
    map: glowTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  orbGroup.add(dustPoints);

  // Tilted luminous ring (white + idleAccent with softened disc edges instead of a solid torus)
  const ringGroup = new THREE.Group();
  ringGroup.rotation.x = Math.PI * 0.41;
  ringGroup.rotation.y = -0.24;
  orbGroup.add(ringGroup);

  const ringUniforms = {
    uCoreColor: { value: new THREE.Color(0xffffff) },
    uHaloColor: { value: new THREE.Color(palette.idleAccent) },
    uHaloOpacity: { value: 0.38 },
  };

  const ringGeo = new THREE.RingGeometry(1.32, 1.62, isCompact ? 64 : 112, 1);
  const ringMat = new THREE.ShaderMaterial({
    uniforms: ringUniforms,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uCoreColor;
      uniform vec3 uHaloColor;
      uniform float uHaloOpacity;
      varying vec3 vPos;

      void main() {
        float r = length(vPos.xy);
        float t = clamp((r - 1.32) / (1.62 - 1.32), 0.0, 1.0);
        // Crisp bright core line in the middle (t = 0.4) + soft fading halo on both sides
        float coreLine = exp(-pow((t - 0.4) * 14.0, 2.0));
        float softHalo = smoothstep(0.0, 0.35, t) * (1.0 - smoothstep(0.55, 1.0, t));

        vec3 col = mix(uHaloColor, uCoreColor, coreLine);
        float alpha = coreLine * 0.88 + softHalo * uHaloOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringGroup.add(ringMesh);

  const ringDustCount = isCompact ? 60 : 120;
  const ringDustPos = new Float32Array(ringDustCount * 3);
  for (let i = 0; i < ringDustCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.36 + Math.random() * 0.24;
    ringDustPos[i * 3] = Math.cos(a) * r;
    ringDustPos[i * 3 + 1] = Math.sin(a) * r;
    ringDustPos[i * 3 + 2] = (Math.random() - 0.5) * 0.04;
  }
  const ringDustGeo = new THREE.BufferGeometry();
  ringDustGeo.setAttribute('position', new THREE.BufferAttribute(ringDustPos, 3));
  const ringDustMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.065,
    map: glowTexture,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ringDust = new THREE.Points(ringDustGeo, ringDustMat);
  ringGroup.add(ringDust);

  // ==========================================================================
  // True 360° Free Quaternion Drag Rotation + Inertia + Double-Click Reset
  // ==========================================================================
  const upAxis = new THREE.Vector3(0, 1, 0);
  const rightAxis = new THREE.Vector3(1, 0, 0);
  const qYaw = new THREE.Quaternion();
  const qPitch = new THREE.Quaternion();

  let isDragging = false;
  let isResetting = false;
  let activePointerId: number | null = null;
  let lastX = 0;
  let lastY = 0;
  let velYaw = 0;
  let velPitch = 0;

  const applyRotationDelta = (yawDelta: number, pitchDelta: number) => {
    qYaw.setFromAxisAngle(upAxis, yawDelta);
    qPitch.setFromAxisAngle(rightAxis, pitchDelta);
    orbGroup.quaternion.premultiply(qYaw);
    orbGroup.quaternion.premultiply(qPitch);
    orbGroup.quaternion.normalize();
  };

  const handlePointerDown = (event: PointerEvent) => {
    event.stopPropagation();
    isDragging = true;
    isResetting = false;
    activePointerId = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    velYaw = 0;
    velPitch = 0;
    emit('drag-change', true);
    try {
      container.setPointerCapture(event.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!isDragging) return;
    event.stopPropagation();
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;

    const yawDelta = dx * 0.011;
    const pitchDelta = dy * 0.011;
    applyRotationDelta(yawDelta, pitchDelta);

    velYaw = yawDelta;
    velPitch = pitchDelta;
  };

  const endDrag = () => {
    if (!isDragging) return;
    isDragging = false;
    emit('drag-change', false);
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

  const handleDoubleClick = (event: MouseEvent) => {
    event.stopPropagation();
    velYaw = 0;
    velPitch = 0;
    isResetting = true;
  };

  container.addEventListener('pointerdown', handlePointerDown);
  container.addEventListener('pointermove', handlePointerMove);
  container.addEventListener('pointerup', endDrag);
  container.addEventListener('pointercancel', endDrag);
  container.addEventListener('dblclick', handleDoubleClick);

  const currentAccent = new THREE.Color(palette.idleAccent);
  const targetAccent = new THREE.Color(palette.idleAccent);
  const currentRim = new THREE.Color(palette.idleAccent);
  const targetRim = new THREE.Color(palette.idleAccent);
  let currentGlowBoost = 1;

  onModeChanged = (mode: string) => {
    const next = getOrbPalette(mode);
    orbUniforms.uBaseOrb.value.setHex(next.baseOrb);
    orbUniforms.uEmissive.value.setHex(next.orbEmissive);
    orbUniforms.uAmbient.value = next.ambientIntensity;
    ambientLight.intensity = next.ambientIntensity;
    keyLight.color.setHex(next.keyLight);
    rimLight.color.setHex(next.rimLight);
  };

  return {
    update(elapsedSec: number, deltaSec: number) {
      const nextPalette = getOrbPalette(liveState.mode);

      let targetGlowBoost = 1.0;
      let speedMultiplier = 1.0;

      // Status color state machine (error / success / submitting / idle)
      if (liveState.status === 'error') {
        targetAccent.setHex(liveState.mode === 'dark' ? 0xf87171 : 0xef4444);
        targetRim.setHex(0xfca5a5);
        targetGlowBoost = 1.85;
        speedMultiplier = 1.4;
      } else if (liveState.status === 'success') {
        targetAccent.setHex(0xe0f2fe);
        targetRim.setHex(0xffffff);
        targetGlowBoost = 2.4;
        speedMultiplier = 2.4;
      } else if (liveState.status === 'submitting') {
        targetAccent.setHex(0x38bdf8);
        targetRim.setHex(0xbae6fd);
        targetGlowBoost = 1.35;
        speedMultiplier = 1.8;
      } else {
        targetAccent.setHex(nextPalette.idleAccent);
        targetRim.setHex(nextPalette.idleAccent);
        targetGlowBoost = 1.0;
        speedMultiplier = 1.0;
      }

      const colorLerp = Math.min(1, deltaSec * 8.5);
      currentAccent.lerp(targetAccent, colorLerp);
      currentRim.lerp(targetRim, colorLerp);
      currentGlowBoost += (targetGlowBoost - currentGlowBoost) * colorLerp;

      orbUniforms.uRimAccent.value.copy(currentRim);
      orbUniforms.uGlowBoost.value = currentGlowBoost;

      fresnelUniforms.uRimColor.value.copy(currentRim);
      fresnelUniforms.uIntensity.value = 0.72 * currentGlowBoost;

      ringUniforms.uHaloColor.value.copy(currentAccent);
      ringUniforms.uHaloOpacity.value = Math.min(0.85, 0.36 * currentGlowBoost);

      accentLight.color.copy(currentAccent);
      accentLight.intensity = 2.2 * currentGlowBoost;

      // Damped horizontal micro-shake on error
      let errorOffsetX = 0;
      if (liveState.status === 'error' && liveState.errorTimer > 0) {
        liveState.errorTimer += deltaSec;
        if (liveState.errorTimer < 0.6) {
          errorOffsetX = Math.sin(liveState.errorTimer * 44) * Math.exp(-liveState.errorTimer * 6.5) * 0.08;
        }
      }
      orbGroup.position.x = errorOffsetX;
      orbGroup.position.y = Math.sin(elapsedSec * 1.15) * 0.04;

      // Rotation: inertia coast, smooth reset, or gentle idle spin
      if (isResetting) {
        orbGroup.quaternion.slerp(restQuaternion, Math.min(1, deltaSec * 7.5));
        if (orbGroup.quaternion.angleTo(restQuaternion) < 0.01) {
          orbGroup.quaternion.copy(restQuaternion);
          isResetting = false;
        }
      } else if (!isDragging) {
        const frameScale = deltaSec * 60;
        const speedSq = velYaw * velYaw + velPitch * velPitch;
        if (speedSq > 1e-7) {
          applyRotationDelta(velYaw * frameScale * 0.55, velPitch * frameScale * 0.55);
          const damping = Math.pow(0.93, frameScale);
          velYaw *= damping;
          velPitch *= damping;
        } else {
          velYaw = 0;
          velPitch = 0;
          applyRotationDelta(deltaSec * 0.16 * speedMultiplier, 0);
        }
      }

      dustPoints.rotation.y += deltaSec * 0.08;
      ringDust.rotation.z += deltaSec * 0.24 * speedMultiplier;

      for (const hs of hotspotSprites) {
        const pulse = 0.88 + Math.sin(elapsedSec * 2.1 + hs.phase) * 0.14;
        hs.sprite.scale.setScalar(hs.baseScale * pulse);
      }
    },
    dispose() {
      onModeChanged = null;
      emit('drag-change', false);
      glowTexture.dispose();
      orbGeo.dispose();
      orbMat.dispose();
      fresnelGeo.dispose();
      fresnelMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      archGeo.dispose();
      archMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      ringDustGeo.dispose();
      ringDustMat.dispose();
      container.removeEventListener('pointerdown', handlePointerDown);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerup', endDrag);
      container.removeEventListener('pointercancel', endDrag);
      container.removeEventListener('dblclick', handleDoubleClick);
    },
  };
}
</script>

<template>
  <div class="pointer-events-auto relative h-full w-full cursor-grab active:cursor-grabbing touch-none select-none">
    <ThreeCosmicCanvas
      :setup="setupInteractiveOrb"
      :aspect-class="aspectClass"
      aria-label="Interactive 360-degree rotatable 3D cosmic orb"
    />
  </div>
</template>