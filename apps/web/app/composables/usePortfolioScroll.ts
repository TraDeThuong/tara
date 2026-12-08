import type gsapDefault from 'gsap';
import type { ScrollTrigger as ScrollTriggerInstance } from 'gsap/ScrollTrigger';
import type { Ref } from 'vue';

const MOTION_QUERY = '(prefers-reduced-motion: no-preference)';
const SNAP_QUERY = '(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
/** Fraction of the gap between two sections the user must scroll before the snap commits forward. */
const SNAP_COMMIT = 0.12;

function clamp(min: number, max: number, value: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Document offset that ignores CSS transforms (sections are scaled/translated while they exit). */
function documentTop(el: HTMLElement): number {
  let top = 0;
  let node: HTMLElement | null = el;
  while (node) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return top;
}

/**
 * Scroll choreography for the public one-page portfolio:
 * - keeps `--site-header-h` / `--site-footer-h` in sync with the real layout,
 * - turns in-page `#anchor` links into GSAP-driven scrolls that respect the sticky header,
 * - reveals section headers and items once on scroll without fading sections when scrolling up.
 */
export function usePortfolioScroll(stageRef: Ref<HTMLElement | null>): void {
  const cleanups: Array<() => void> = [];
  let matchMedia: ReturnType<typeof gsapDefault.matchMedia> | null = null;
  let unmounted = false;

  onMounted(async () => {
    const [{ default: gsap }, { ScrollTrigger }, { ScrollToPlugin }, { SplitText }] = await Promise.all([
      import('gsap'),
      import('gsap/ScrollTrigger'),
      import('gsap/ScrollToPlugin'),
      import('gsap/SplitText'),
    ]);

    const stage = stageRef.value;
    if (unmounted || !stage) {
      return;
    }

    gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, SplitText);

    const rootStyle = document.documentElement.style;
    const header = document.querySelector<HTMLElement>('[data-site-header]');
    const footer = document.querySelector<HTMLElement>('[data-site-footer]');
    const getSections = () => Array.from(stage.querySelectorAll<HTMLElement>('[data-snap-section]'));

    // --- 1. Layout metrics -------------------------------------------------
    let headerOffset = 0;

    const syncMetrics = () => {
      const position = header ? getComputedStyle(header).position : 'static';
      const pinned = position === 'sticky' || position === 'fixed';
      headerOffset = pinned && header ? header.offsetHeight : 0;
      rootStyle.setProperty('--site-header-h', `${headerOffset}px`);
      if (footer) {
        rootStyle.setProperty('--site-footer-h', `${footer.offsetHeight}px`);
      }
    };

    syncMetrics();
    window.addEventListener('resize', syncMetrics);
    cleanups.push(() => {
      window.removeEventListener('resize', syncMetrics);
      rootStyle.removeProperty('--site-header-h');
      rootStyle.removeProperty('--site-footer-h');
    });

    // Document height changes shift every trigger below them: content changes (skill filter,
    // images, fonts) and, after client-side navigation from /admin, the admin layout's
    // `h-dvh overflow-hidden` lock on <html>/<body> being removed only after this page mounted.
    // Watching <body> (not just the stage) catches both, so scroll limits and snap stay correct.
    let lastHeight = document.body.offsetHeight;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const resizeObserver = new ResizeObserver(() => {
      const currentHeight = document.body.offsetHeight;
      if (Math.abs(currentHeight - lastHeight) <= 8) {
        return;
      }
      lastHeight = currentHeight;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 120);
    });
    resizeObserver.observe(document.body);
    cleanups.push(() => {
      clearTimeout(refreshTimer);
      resizeObserver.disconnect();
    });

    // --- 2. GSAP scroll helper ---------------------------------------------
    let scrollTween: ReturnType<typeof gsap.to> | null = null;

    const scrollToY = (target: number) => {
      const distance = Math.abs(target - window.scrollY);
      if (distance < 2) {
        return;
      }
      scrollTween?.kill();
      scrollTween = gsap.to(window, {
        // autoKill hands control back as soon as the user scrolls during the tween.
        scrollTo: { y: target, autoKill: true },
        duration: clamp(0.4, 0.8, distance / 2400),
        ease: 'power3.inOut',
      });
    };

    const sectionTop = (el: HTMLElement) =>
      clamp(0, ScrollTrigger.maxScroll(window), documentTop(el) - headerOffset);

    cleanups.push(() => scrollTween?.kill());

    // --- 3. Anchor links -> GSAP scroll -------------------------------------
    const onAnchorClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as Element | null)?.closest?.('a[href]');
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === '_blank') {
        return;
      }
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || !url.hash) {
        return;
      }
      const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!target || !stage.contains(target)) {
        return;
      }
      // Capture phase: runs before NuxtLink, which skips navigation once the event is prevented.
      event.preventDefault();
      scrollToY(sectionTop(target));
    };

    // --- 4. Responsive animation contexts ------------------------------------
    matchMedia = gsap.matchMedia();

    matchMedia.add(MOTION_QUERY, () => {
      document.addEventListener('click', onAnchorClick, true);

      const sections = getSections();

      sections.forEach((section) => {
        // Section reveal (the hero owns its own intro timeline, so only sections with a HUD header).
        const title = section.querySelector<HTMLElement>('[data-reveal-title]');
        if (title) {
          const split = SplitText.create(title, { type: 'words', mask: 'words' });
          const eyebrow = section.querySelector('[data-reveal-eyebrow]');
          const beam = section.querySelector('[data-reveal-beam]');
          const subtitle = section.querySelector('[data-reveal-subtitle]');
          const items = section.querySelectorAll('[data-reveal]');
          const lines = section.querySelectorAll('[data-reveal-line]');

          const tl = gsap.timeline({
            defaults: { ease: 'expo.out' },
            scrollTrigger: {
              trigger: section,
              start: 'top 78%',
              once: true,
            },
          });

          if (eyebrow) {
            tl.from(eyebrow, { xPercent: -30, opacity: 0, duration: 0.55, clearProps: 'transform,opacity' });
          }
          if (beam) {
            tl.from(beam, { scaleX: 0, transformOrigin: 'left center', duration: 0.9, clearProps: 'transform' }, '<0.1');
          }
          tl.from(split.words, { yPercent: 115, rotate: 4, duration: 0.8, stagger: 0.05, clearProps: 'transform' }, '<0.05');
          if (subtitle) {
            tl.from(subtitle, { y: 14, opacity: 0, duration: 0.6, clearProps: 'transform,opacity' }, '<0.2');
          }
          if (items.length > 0) {
            tl.from(
              items,
              {
                y: 28,
                opacity: 0,
                duration: 0.75,
                stagger: 0.07,
                clearProps: 'transform,opacity',
              },
              '<0.08',
            );
          }
          if (lines.length > 0) {
            tl.from(lines, { x: -20, opacity: 0, duration: 0.6, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity' }, '<0.25');
          }
        }
      });

      return () => {
        document.removeEventListener('click', onAnchorClick, true);
      };
    });

    // --- 5. Desktop section snap ---------------------------------------------
    // ScrollTrigger's own snap waits for the scroll velocity to settle and carries the
    // user's momentum into the snap tween, so the hand-off feels continuous.
    matchMedia.add(SNAP_QUERY, () => {
      const snapTrigger = ScrollTrigger.create({
        start: 0,
        end: 'max',
        snap: {
          snapTo: (progress: number, self?: ScrollTriggerInstance) => {
            if (!self || scrollTween?.isActive()) {
              return progress;
            }
            const max = ScrollTrigger.maxScroll(window);
            if (max <= 0) {
              return progress;
            }
            const y = progress * max;
            const tops = getSections().map(sectionTop);
            const viewport = window.innerHeight - headerOffset;

            for (let i = 0; i < tops.length - 1; i += 1) {
              const top = tops[i]!;
              const nextTop = tops[i + 1]!;
              if (y < top || y >= nextTop) {
                continue;
              }
              // Long sections scroll freely until their bottom edge reaches the viewport bottom.
              const gapStart = Math.max(top, nextTop - viewport);
              if (y <= gapStart + 2) {
                return progress;
              }
              const ratio = (y - gapStart) / (nextTop - gapStart);
              const forward = self.direction === 1 ? ratio > SNAP_COMMIT : ratio > 1 - SNAP_COMMIT;
              return (forward ? nextTop : gapStart) / max;
            }
            // Past the last section top (footer zone): never snap.
            return progress;
          },
          inertia: false,
          delay: 0.02,
          duration: { min: 0.2, max: 0.45 },
          ease: 'power2.out',
        },
      });

      return () => snapTrigger.kill();
    });
  });

  onUnmounted(() => {
    unmounted = true;
    matchMedia?.revert();
    matchMedia = null;
    cleanups.splice(0).forEach((cleanup) => cleanup());
  });
}
