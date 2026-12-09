import gsap from 'gsap';
import type { AppToastTone } from '~/composables/useAppToast';

/**
 * GSAP motion for the toast stack: TransitionGroup enter/leave hooks, hover pause + 3D tilt,
 * and swipe-to-dismiss. Cards are found through `data-toast-id` / `data-duration` / `data-tone`
 * and the `.toast-*` hook classes rendered by ToastCard.vue.
 */
export function useToastMotion({
  dismiss,
  pause,
  resume,
}: {
  dismiss: (id: string) => void;
  pause: (id: string) => void;
  resume: (id: string) => void;
}) {
  // Store progress bar timeline per toast ID for accurate pause/resume
  const progressTweens = new Map<string | number, gsap.core.Tween>();

  // Swipe-to-dismiss drag state
  const dragState = new Map<
    string | number,
    { startX: number; currentX: number; isDragging: boolean }
  >();

  // ==========================================
  // GSAP TRANSITION HOOKS
  // ==========================================

  function onBeforeEnter(el: Element) {
    const card = el as HTMLElement;
    gsap.set(card, {
      opacity: 0,
      x: 60,
      y: -12,
      scale: 0.88,
      rotateZ: 2,
      filter: 'blur(8px)',
    });
  }

  function onEnter(el: Element, done: () => void) {
    const card = el as HTMLElement;
    const id = card.dataset.toastId!;
    const duration = Number(card.dataset.duration || 0);
    const tone = card.dataset.tone as AppToastTone;

    const iconBox = card.querySelector('.toast-icon-box');
    const paths = card.querySelectorAll('.toast-svg-path');
    const shimmer = card.querySelector('.toast-shimmer');
    const progressBar = card.querySelector('.toast-progress-bar');
    const textItems = card.querySelectorAll('.toast-text-stagger');

    const tl = gsap.timeline({
      onComplete: done,
    });

    // 1. Card flies in with spring bounce physics
    tl.to(card, {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      rotateZ: 0,
      filter: 'blur(0px)',
      duration: 0.55,
      ease: 'back.out(1.45)',
    });

    // 2. Icon pop-in + subtle shake for error/warning tones
    if (iconBox) {
      tl.fromTo(
        iconBox,
        { scale: 0.4, rotate: -25 },
        { scale: 1, rotate: 0, duration: 0.45, ease: 'elastic.out(1, 0.5)' },
        '-=0.4'
      );

      if (tone === 'error' || tone === 'warning') {
        tl.to(
          iconBox,
          {
            x: 3,
            duration: 0.06,
            repeat: 5,
            yoyo: true,
            ease: 'sine.inOut',
          },
          '-=0.2'
        );
      }
    }

    // 3. SVG stroke-drawing effect
    if (paths.length) {
      paths.forEach((p) => {
        const pathEl = p as SVGGeometryElement;
        const length = pathEl.getTotalLength ? pathEl.getTotalLength() : 30;
        gsap.set(pathEl, {
          strokeDasharray: length,
          strokeDashoffset: length,
        });
      });

      tl.to(
        paths,
        {
          strokeDashoffset: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: 'power2.out',
        },
        '-=0.35'
      );
    }

    // 4. Staggered text slide-in
    if (textItems.length) {
      tl.fromTo(
        textItems,
        { opacity: 0, y: 6 },
        { opacity: 1, y: 0, duration: 0.3, stagger: 0.06, ease: 'power2.out' },
        '-=0.4'
      );
    }

    // 5. Shimmer beam sweeping across the glass surface
    if (shimmer) {
      tl.fromTo(
        shimmer,
        { xPercent: -120 },
        { xPercent: 220, duration: 0.85, ease: 'power2.inOut' },
        '-=0.45'
      );
    }

    // 6. Start GSAP progress bar synced 100% with hover pause/resume
    if (progressBar && duration > 0) {
      const pTween = gsap.fromTo(
        progressBar,
        { scaleX: 1 },
        {
          scaleX: 0,
          duration: duration / 1000,
          ease: 'none',
        }
      );
      progressTweens.set(id, pTween);
    }
  }

  function onLeave(el: Element, done: () => void) {
    const card = el as HTMLElement;
    const id = card.dataset.toastId!;

    // Clean up progress tween
    progressTweens.get(id)?.kill();
    progressTweens.delete(id);
    dragState.delete(id);

    // Lock height so below toasts slide up smoothly
    gsap.set(card, { height: card.offsetHeight });

    const tl = gsap.timeline({ onComplete: done });

    tl.to(card, {
      opacity: 0,
      x: 70,
      scale: 0.9,
      filter: 'blur(6px)',
      duration: 0.3,
      ease: 'power3.in',
    }).to(
      card,
      {
        height: 0,
        marginTop: 0,
        marginBottom: 0,
        paddingTop: 0,
        paddingBottom: 0,
        duration: 0.22,
        ease: 'power2.inOut',
      },
      '-=0.12'
    );
  }

  // ==========================================
  // HOVER PAUSE / RESUME & MAGNETIC TILT
  // ==========================================

  function handleMouseEnter(id: string) {
    pause(id);
    progressTweens.get(String(id))?.pause();
  }

  function handleMouseLeave(id: string, e: MouseEvent) {
    resume(id);
    progressTweens.get(String(id))?.resume();

    // Reset 3D tilt back to neutral position
    const card = e.currentTarget as HTMLElement;
    gsap.to(card, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.4,
      ease: 'power2.out',
    });
  }

  function handleMouseMove(id: string, e: MouseEvent) {
    // Skip 3D tilt while actively swiping
    if (dragState.get(id)?.isDragging) return;

    const card = e.currentTarget as HTMLElement;
    const rect = card.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;

    gsap.to(card, {
      rotateY: relX * 6,
      rotateX: -relY * 6,
      transformPerspective: 600,
      duration: 0.25,
      ease: 'power1.out',
    });
  }

  // ==========================================
  // SWIPE TO DISMISS (MOUSE & TOUCH)
  // ==========================================

  function onPointerDown(id: string, e: PointerEvent) {
    // Do not start swipe when clicking the close button
    if ((e.target as HTMLElement).closest('button')) return;

    const card = e.currentTarget as HTMLElement;
    card.setPointerCapture(e.pointerId);
    dragState.set(id, { startX: e.clientX, currentX: 0, isDragging: true });
  }

  function onPointerMove(id: string, e: PointerEvent) {
    const state = dragState.get(id);
    if (!state || !state.isDragging) return;

    const deltaX = e.clientX - state.startX;
    // Allow smooth rightward drag (apply slight resistance when dragging left)
    const dampedX = deltaX > 0 ? deltaX : deltaX * 0.25;
    state.currentX = dampedX;

    const card = e.currentTarget as HTMLElement;
    const opacity = Math.max(0.25, 1 - Math.abs(dampedX) / 220);

    gsap.set(card, {
      x: dampedX,
      rotateZ: dampedX * 0.03,
      opacity,
    });
  }

  function onPointerUp(id: string, e: PointerEvent) {
    const state = dragState.get(id);
    if (!state || !state.isDragging) return;

    const card = e.currentTarget as HTMLElement;
    card.releasePointerCapture(e.pointerId);
    state.isDragging = false;

    // Dismiss if dragged past 95px to the right
    if (state.currentX > 95) {
      dismiss(id);
    } else {
      // Snap back to initial position
      gsap.to(card, {
        x: 0,
        rotateZ: 0,
        opacity: 1,
        duration: 0.45,
        ease: 'elastic.out(1, 0.6)',
      });
    }
  }

  onBeforeUnmount(() => {
    progressTweens.forEach((tween) => tween.kill());
    progressTweens.clear();
  });

  return {
    onBeforeEnter,
    onEnter,
    onLeave,
    handleMouseEnter,
    handleMouseLeave,
    handleMouseMove,
    onPointerDown,
    onPointerMove,
    onPointerUp,
  };
}
