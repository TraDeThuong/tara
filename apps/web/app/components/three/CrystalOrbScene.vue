<script setup lang="ts">
import type { ThreeSceneContext, ThreeSceneHandle } from './types';

withDefaults(
  defineProps<{
    aspectClass?: string;
  }>(),
  {
    aspectClass: 'h-[320px] sm:h-[380px] lg:h-[420px]',
  },
);

const colorMode = useColorMode();

interface ThemePalette {
  coreColor: number;
  wireColor: number;
  ringPrimary: number;
  ringSecondary: number;
  particleColor: number;
  ambientIntensity: number;
  keyLightColor: number;
  rimLightColor: number;
}

function getPalette(mode: string): ThemePalette {
  if (mode === 'dark') {
    return {
      coreColor: 0x38bdf8,
      wireColor: 0x67e8f9,
      ringPrimary: 0x38bdf8,
      ringSecondary: 0xa78bfa,
      particleColor: 0xbae6fd,
      ambientIntensity: 0.9,
      keyLightColor: 0x67e8f9,
      rimLightColor: 0xa78bfa,
    };
  }

  return {
    coreColor: 0xe0f2fe,
    wireColor: 0x0284c7,
    ringPrimary: 0x0284c7,
    ringSecondary: 0x6366f1,
    particleColor: 0x38bdf8,
    ambientIntensity: 1.35,
    keyLightColor: 0xffffff,
    rimLightColor: 0x818cf8,
  };
}

let applyPaletteFn: ((mode: string) => void) | null = null;

watch(
  () => colorMode.value,
  (nextMode) => {
    applyPaletteFn?.(nextMode);
  },
);

function setupCrystalOrb({ THREE, container, scene, isCompact }: ThreeSceneContext): ThreeSceneHandle {
  const initialPalette = getPalette(colorMode.value);

  const root = new THREE.Group();
  scene.add(root);

  const ambientLight = new THREE.AmbientLight(0xffffff, initialPalette.ambientIntensity);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(initialPalette.keyLightColor, 2.0);
  keyLight.position.set(3.5, 4, 5);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(initialPalette.rimLightColor, 2.4, 14);
  rimLight.position.set(-3.2, -2.0, 2.5);
  scene.add(rimLight);

  // Inner faceted crystal core
  const coreGeometry = new THREE.IcosahedronGeometry(1.12, 1);
  const coreMaterial = new THREE.MeshPhysicalMaterial({
    color: initialPalette.coreColor,
    metalness: 0.08,
    roughness: 0.14,
    transmission: 0.55,
    transparent: true,
    opacity: 0.88,
    ior: 1.45,
    reflectivity: 0.85,
  });
  const coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
  root.add(coreMesh);

  // Crisp angular wireframe shell
  const wireGeometry = new THREE.IcosahedronGeometry(1.28, 1);
  const wireMaterial = new THREE.MeshBasicMaterial({
    color: initialPalette.wireColor,
    wireframe: true,
    transparent: true,
    opacity: 0.34,
  });
  const wireMesh = new THREE.Mesh(wireGeometry, wireMaterial);
  root.add(wireMesh);

  // Dual orbital HUD rings
  const ring1Geometry = new THREE.TorusGeometry(1.78, 0.014, 12, isCompact ? 64 : 96);
  const ring1Material = new THREE.MeshBasicMaterial({
    color: initialPalette.ringPrimary,
    transparent: true,
    opacity: 0.55,
  });
  const ring1 = new THREE.Mesh(ring1Geometry, ring1Material);
  ring1.rotation.x = Math.PI * 0.36;
  ring1.rotation.y = Math.PI * 0.12;
  root.add(ring1);

  const ring2Geometry = new THREE.TorusGeometry(2.08, 0.01, 12, isCompact ? 64 : 96);
  const ring2Material = new THREE.MeshBasicMaterial({
    color: initialPalette.ringSecondary,
    transparent: true,
    opacity: 0.4,
  });
  const ring2 = new THREE.Mesh(ring2Geometry, ring2Material);
  ring2.rotation.x = -Math.PI * 0.28;
  ring2.rotation.y = -Math.PI * 0.22;
  root.add(ring2);

  // Orbital crystal dust particles
  const particleCount = isCompact ? 70 : 140;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const radius = 1.9 + Math.random() * 1.4;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = radius * Math.cos(phi);
  }
  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particleMaterial = new THREE.PointsMaterial({
    color: initialPalette.particleColor,
    size: isCompact ? 0.032 : 0.038,
    transparent: true,
    opacity: 0.72,
  });
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  root.add(particles);

  let targetRotX = 0;
  let targetRotY = 0;

  const handlePointerMove = (event: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    targetRotY = nx * 0.35;
    targetRotX = -ny * 0.25;
  };

  const handlePointerLeave = () => {
    targetRotX = 0;
    targetRotY = 0;
  };

  container.addEventListener('pointermove', handlePointerMove);
  container.addEventListener('pointerleave', handlePointerLeave);

  applyPaletteFn = (mode: string) => {
    const palette = getPalette(mode);
    coreMaterial.color.setHex(palette.coreColor);
    wireMaterial.color.setHex(palette.wireColor);
    ring1Material.color.setHex(palette.ringPrimary);
    ring2Material.color.setHex(palette.ringSecondary);
    particleMaterial.color.setHex(palette.particleColor);
    ambientLight.intensity = palette.ambientIntensity;
    keyLight.color.setHex(palette.keyLightColor);
    rimLight.color.setHex(palette.rimLightColor);
  };

  return {
    update(elapsedSec: number, deltaSec: number) {
      coreMesh.rotation.y += deltaSec * 0.28;
      coreMesh.rotation.x = Math.sin(elapsedSec * 0.45) * 0.16;

      wireMesh.rotation.y -= deltaSec * 0.18;
      wireMesh.rotation.z += deltaSec * 0.1;

      ring1.rotation.z += deltaSec * 0.24;
      ring2.rotation.z -= deltaSec * 0.18;

      particles.rotation.y += deltaSec * 0.06;

      root.rotation.x += (targetRotX - root.rotation.x) * Math.min(1, deltaSec * 4.5);
      root.rotation.y += (targetRotY - root.rotation.y) * Math.min(1, deltaSec * 4.5);
      root.position.y = Math.sin(elapsedSec * 1.1) * 0.08;
    },
    dispose() {
      applyPaletteFn = null;
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
    },
  };
}
</script>

<template>
  <ThreeCosmicCanvas
    :setup="setupCrystalOrb"
    :aspect-class="aspectClass"
    aria-label="Interactive 3D holographic crystal orb"
  />
</template>
