import { gsap } from "gsap";

export function playHeroEntrance(onComplete?: () => void): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    onComplete?.();
    return () => {};
  }

  const context = gsap.context(() => {
    const timeline = gsap.timeline({
      defaults: { ease: "power3.out" },
      onComplete,
    });

    timeline
      .from(".nav", { y: -8, autoAlpha: 0, duration: 0.35 }, 0)
      .from(".hero-copy h1", { y: 24, autoAlpha: 0, duration: 0.55 }, 0.05)
      .from(
        ".hero-copy h1 .dot",
        { scale: 0.85, autoAlpha: 0, duration: 0.3, ease: "power2.out", transformOrigin: "center" },
        0.32,
      )
      .from(
        ".hero-sub, .install-wrap, .demo-controls",
        { y: 12, autoAlpha: 0, duration: 0.4, stagger: 0.06 },
        0.18,
      )
      .from(".stage", { y: 18, scale: 0.985, autoAlpha: 0, duration: 0.6 }, 0.1)
      .from(
        ".stage > .sticker, .sticker-rail .rail-sticker",
        { y: 18, autoAlpha: 0, duration: 0.4, stagger: 0.05 },
        0.25,
      );
  }, document.body);

  return () => context.revert();
}
