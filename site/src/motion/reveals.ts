import { gsap } from "gsap";

interface RevealGroup {
  trigger: string;
  targets: string;
  stagger: number;
  duration: number;
}

const GROUPS: RevealGroup[] = [
  { trigger: ".privacy", targets: ".privacy-top h2, .privacy-lede", stagger: 0.06, duration: 0.4 },
  { trigger: ".privacy-proof", targets: ".proof-item", stagger: 0.06, duration: 0.4 },
  {
    trigger: ".end",
    targets: ".end-inner h2, .end-sub, .end-install, .end-meta",
    stagger: 0.06,
    duration: 0.4,
  },
];

export function initReveals(): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return () => {};
  }
  if (typeof IntersectionObserver === "undefined") {
    return () => {};
  }

  const animated: Element[] = [];
  const prepared = new Map<
    Element,
    { targets: Element[]; stagger: number; duration: number }
  >();

  for (const group of GROUPS) {
    const trigger = document.querySelector(group.trigger);
    if (trigger === null) {
      continue;
    }
    const targets = Array.from(document.querySelectorAll(group.targets));
    if (targets.length === 0) {
      continue;
    }
    gsap.set(targets, { opacity: 0, y: 10 });
    prepared.set(trigger, { targets, stagger: group.stagger, duration: group.duration });
    animated.push(...targets);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          continue;
        }
        const group = prepared.get(entry.target);
        if (group === undefined) {
          continue;
        }
        gsap.to(group.targets, {
          opacity: 1,
          y: 0,
          duration: group.duration,
          stagger: group.stagger,
          ease: "power2.out",
          clearProps: "opacity,transform",
        });
        prepared.delete(entry.target);
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -15% 0px", threshold: 0.1 },
  );

  for (const trigger of prepared.keys()) {
    observer.observe(trigger);
  }

  return () => {
    observer.disconnect();
    gsap.killTweensOf(animated);
  };
}
