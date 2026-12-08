import type gsapDefault from 'gsap';
import type { ScrollTrigger as ScrollTriggerClass } from 'gsap/ScrollTrigger';
import type { ComponentPublicInstance, Ref } from 'vue';

export interface GsapHookContext {
  gsap: typeof gsapDefault;
  ScrollTrigger: typeof ScrollTriggerClass;
  reducedMotion: boolean;
}

export type GsapScopeTarget = Ref<HTMLElement | ComponentPublicInstance | null>;
export type GsapSetupCallback = (context: GsapHookContext) => void;

let scrollTriggerRegistered = false;

/**
 * Check whether the user has requested reduced motion at the OS/browser level.
 */
export function prefersReducedMotion(): boolean {
  if (!import.meta.client || typeof window === 'undefined') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function resolveScopeElement(target: GsapScopeTarget | undefined): HTMLElement | undefined {
  const value = target?.value;
  if (!value) {
    return undefined;
  }
  if (value instanceof HTMLElement) {
    return value;
  }
  if ('$el' in value && value.$el instanceof HTMLElement) {
    return value.$el;
  }
  return undefined;
}

/**
 * Pauses the infinite (`repeat: -1`) tweens of a GSAP context while `el` is outside the
 * viewport and resumes them where they left off when it comes back. Finite tweens
 * (intros, hovers) are never touched. Returns a cleanup function.
 */
export function pauseLoopsWhenOffscreen(
  el: Element,
  ctx: ReturnType<typeof gsapDefault.context>,
): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    return () => {};
  }
  const observer = new IntersectionObserver((entries) => {
    const visible = entries.some((entry) => entry.isIntersecting);
    for (const tween of ctx.getTweens()) {
      if (tween.repeat() === -1) {
        tween.paused(!visible);
      }
    }
  });
  observer.observe(el);
  return () => observer.disconnect();
}

export interface UseGsapOptions {
  /** Pause infinite loops created in `setup` while the scope element is offscreen. */
  pauseOffscreen?: boolean;
}

/**
 * SSR-safe GSAP lifecycle composable that dynamically loads `gsap` + `ScrollTrigger`
 * on the client, scopes animations with `gsap.context()`, and reverts them on unmount.
 */
export function useGsap(
  scopeRef: GsapScopeTarget | undefined,
  setup: GsapSetupCallback,
  options: UseGsapOptions = {},
): void {
  let ctx: ReturnType<typeof gsapDefault.context> | null = null;
  let unmounted = false;
  let stopOffscreenPause: (() => void) | null = null;

  onMounted(async () => {
    if (!import.meta.client) {
      return;
    }

    const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
      import('gsap'),
      import('gsap/ScrollTrigger'),
    ]);

    if (unmounted) {
      return;
    }

    if (!scrollTriggerRegistered) {
      gsap.registerPlugin(ScrollTrigger);
      scrollTriggerRegistered = true;
    }

    const reducedMotion = prefersReducedMotion();
    const scopeEl = resolveScopeElement(scopeRef);

    ctx = gsap.context(() => {
      setup({ gsap, ScrollTrigger, reducedMotion });
    }, scopeEl);

    if (options.pauseOffscreen && scopeEl) {
      stopOffscreenPause = pauseLoopsWhenOffscreen(scopeEl, ctx);
    }
  });

  onUnmounted(() => {
    unmounted = true;
    stopOffscreenPause?.();
    stopOffscreenPause = null;
    ctx?.revert();
    ctx = null;
  });
}
