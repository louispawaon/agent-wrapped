export function sizeStage(): { update: () => void; cleanup: () => void } {
  const stage = document.querySelector<HTMLElement>(".stage");
  const cards = document.querySelector<HTMLElement>(".cards");
  if (stage === null || cards === null) {
    return { update: () => {}, cleanup: () => {} };
  }

  const update = (): void => {
    if (window.matchMedia("(max-width: 640px)").matches) {
      const width = stage.clientWidth;
      if (width === 0) {
        return;
      }
      const scale = width / 420;
      cards.style.transform = `scale(${scale})`;
      stage.style.height = `${746 * scale + 10}px`;
      return;
    }
    cards.style.removeProperty("transform");
    stage.style.removeProperty("height");
  };

  update();
  window.addEventListener("resize", update);
  return {
    update,
    cleanup: () => {
      window.removeEventListener("resize", update);
      cards.style.removeProperty("transform");
      stage.style.removeProperty("height");
    },
  };
}
