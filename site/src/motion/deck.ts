import { gsap } from "gsap";

import { pauseCard, playCard } from "../../../web/src/motion";
import { countUpFigures } from "./count-up";

const DURATIONS = [2400, 3600, 3400, 3400, 3600, 4200];

export function initDeck(): () => void {
  const cards = Array.from(document.querySelectorAll<HTMLElement>(".wcard"));
  const halos = Array.from(document.querySelectorAll<HTMLElement>(".halo"));
  const dots = Array.from(document.querySelectorAll<HTMLElement>(".dots .dot"));
  if (cards.length === 0) {
    return () => {};
  }

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const counts = new Map<HTMLElement, gsap.core.Tween[]>();
  let current = 0;
  let playing = !reduced;
  let timer: number | null = null;
  let runCounter = 0;

  const stopCounts = (card: HTMLElement): void => {
    for (const tween of counts.get(card) ?? []) {
      tween.kill();
    }
    counts.delete(card);
  };

  const pauseEngine = (card: HTMLElement): void => {
    const frame = card.querySelector<HTMLIFrameElement>(".engine-frame");
    if (frame !== null) {
      pauseCard(frame);
    }
  };

  const playEngine = (card: HTMLElement): void => {
    const frame = card.querySelector<HTMLIFrameElement>(".engine-frame");
    if (frame === null) {
      return;
    }
    const theme = card.dataset.engineTheme ?? "mixer";
    const motionIndex = Number(card.dataset.engineIndex ?? "0");
    const run = ++runCounter;
    const start = (): void => {
      playCard(frame, theme, false, run, motionIndex);
    };
    if (frame.contentDocument?.readyState === "complete") {
      start();
    } else {
      frame.addEventListener("load", start, { once: true });
    }
  };

  const animateContent = (card: HTMLElement): void => {
    const rises = card.querySelectorAll<HTMLElement>(".rise");
    if (rises.length === 0) {
      return;
    }
    gsap.fromTo(
      rises,
      { autoAlpha: 0, y: 10 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.35,
        stagger: 0.045,
        delay: 0.05,
        ease: "power3.out",
        clearProps: "opacity,visibility,transform",
      },
    );
    stopCounts(card);
    counts.set(card, countUpFigures(card));
  };

  const setChrome = (index: number): void => {
    halos.forEach((halo, haloIndex) => {
      halo.classList.toggle("is-active", haloIndex === index);
    });
    dots.forEach((dot, dotIndex) => {
      dot.classList.toggle("is-active", dotIndex === index);
    });
  };

  const show = (index: number, animate: boolean): void => {
    const next = cards[index];
    if (next === undefined) {
      return;
    }
    const previousIndex = current;
    const previous = cards[previousIndex];
    current = index;
    gsap.killTweensOf(cards);

    cards.forEach((card, cardIndex) => {
      if (cardIndex !== index && cardIndex !== previousIndex) {
        card.classList.remove("is-active");
        card.setAttribute("aria-hidden", "true");
        gsap.set(card, { autoAlpha: 0, y: 14, scale: 0.985, zIndex: 1 });
      }
    });
    setChrome(index);
    next.classList.add("is-active");
    next.setAttribute("aria-hidden", "false");
    next.style.zIndex = "2";

    if (previous === undefined || previous === next) {
      gsap.set(next, { autoAlpha: 1, y: 0, scale: 1, zIndex: 2 });
      return;
    }

    if (!animate) {
      previous.classList.remove("is-active");
      previous.setAttribute("aria-hidden", "true");
      pauseEngine(previous);
      gsap.set(previous, { autoAlpha: 0, y: 14, scale: 0.985, zIndex: 1 });
      gsap.set(next, { autoAlpha: 1, y: 0, scale: 1, zIndex: 2, clearProps: "transform" });
      if (next.dataset.engineId !== undefined) {
        playEngine(next);
      } else {
        animateContent(next);
      }
      return;
    }

    previous.classList.remove("is-active");
    previous.setAttribute("aria-hidden", "true");
    gsap.set(previous, { autoAlpha: 1, zIndex: 1 });
    gsap.to(previous, {
      autoAlpha: 0,
      y: -6,
      duration: 0.18,
      ease: "power2.in",
      onComplete: () => {
        pauseEngine(previous);
        gsap.set(previous, {
          autoAlpha: 0,
          y: 14,
          scale: 0.985,
          zIndex: 1,
          clearProps: "transform",
        });
      },
    });
    gsap.fromTo(
      next,
      { autoAlpha: 0, y: 10, scale: 0.985 },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.3,
        ease: "power3.out",
        clearProps: "transform",
      },
    );
    if (next.dataset.engineId !== undefined) {
      playEngine(next);
    } else {
      animateContent(next);
    }
  };

  const clearTimer = (): void => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };

  const schedule = (): void => {
    if (!playing) {
      return;
    }
    clearTimer();
    timer = window.setTimeout(() => {
      timer = null;
      if (!playing) {
        return;
      }
      const next = current >= cards.length - 1 ? 0 : current + 1;
      show(next, true);
      schedule();
    }, DURATIONS[current] ?? 3000);
  };

  const onVisibility = (): void => {
    if (document.hidden) {
      clearTimer();
    } else if (playing) {
      schedule();
    }
  };

  if (reduced) {
    playing = false;
    show(cards.length - 1, false);
  } else {
    show(0, false);
    schedule();
  }
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    clearTimer();
    document.removeEventListener("visibilitychange", onVisibility);
    gsap.killTweensOf(cards);
    for (const card of cards) {
      stopCounts(card);
      pauseEngine(card);
    }
  };
}
