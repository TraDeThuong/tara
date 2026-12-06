export type ThreeModule = typeof import('three');

export interface ThreeSceneContext {
  THREE: ThreeModule;
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  renderer: InstanceType<ThreeModule['WebGLRenderer']>;
  scene: InstanceType<ThreeModule['Scene']>;
  camera: InstanceType<ThreeModule['PerspectiveCamera']>;
  isCompact: boolean;
}

export interface ThreeSceneHandle {
  update: (elapsedSec: number, deltaSec: number) => void;
  resize?: (width: number, height: number) => void;
  dispose?: () => void;
}
