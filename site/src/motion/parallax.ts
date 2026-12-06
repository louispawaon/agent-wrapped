import { gsap } from "gsap";

export function initParallax(): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return () => {};
  }
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    return () => {};
  }

  const stage = document.querySelector<HTMLElement>(".stage");
  if (stage === null) {
    return () => {};
  }
  const stickers = Array.from(stage.querySelectorAll<HTMLElement>(":scope > .sticker"));
  if (stickers.length === 0) {
    return () => {};
  }

  const setters = stickers.map((sticker, index) => ({
    x: gsap.quickTo(sticker, "x", { duration: 0.6, ease: "power3.out" }),
    y: gsap.quickTo(sticker, "y", { duration: 0.6, ease: "power3.out" }),
    strength: 0.5 + (index / Math.max(1, stickers.length - 1)) * 0.5,
  }));
  let frame = 0;

  const onMove = (event: PointerEvent): void => {
    const rect = stage.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return;
    }
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    window.cancelAnimationFrame(frame);
    frame = window.requestAnimationFrame(() => {
      for (const setter of setters) {
        setter.x(nx * 16 * setter.strength);
        setter.y(ny * 16 * setter.strength);
      }
    });
  };

  const reset = (): void => {
    window.cancelAnimationFrame(frame);
    gsap.to(stickers, { x: 0, y: 0, duration: 0.4, ease: "power2.out", overwrite: true });
  };

  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerleave", reset);

  return () => {
    window.cancelAnimationFrame(frame);
    stage.removeEventListener("pointermove", onMove);
    stage.removeEventListener("pointerleave", reset);
    gsap.killTweensOf(stickers);
    gsap.set(stickers, { clearProps: "x,y" });
  };
}
