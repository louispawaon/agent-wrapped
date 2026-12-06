export function createStickerRail(): void {
  const stage = document.querySelector<HTMLElement>(".stage");
  if (stage === null || document.querySelector(".sticker-rail") !== null) {
    return;
  }

  const rail = document.createElement("div");
  rail.className = "sticker-rail";
  rail.setAttribute("aria-hidden", "true");

  const stickers = Array.from(stage.querySelectorAll<HTMLElement>(":scope > .sticker"));
  for (const sticker of stickers) {
    const item = document.createElement("div");
    item.className = "rail-sticker";
    if (sticker.classList.contains("field-sticker")) {
      item.classList.add("rail-field");
    }
    if (sticker.classList.contains("board-sticker")) {
      item.classList.add("rail-board");
    }
    const theme = sticker.getAttribute("data-doop-theme");
    if (theme !== null) {
      item.setAttribute("data-doop-theme", theme);
    }
    item.innerHTML = sticker.innerHTML;
    rail.append(item);
  }

  stage.insertAdjacentElement("afterend", rail);
}
