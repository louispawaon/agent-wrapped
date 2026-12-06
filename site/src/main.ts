import type { Snapshot } from "@core/snapshot.js";

import fixture from "./data/public-demo.json";
import { applyDemoData, buildDemoData, type PublicSnapshot } from "./demo-data";
import { buildEngineDeck } from "./engine-deck";
import { initInstall } from "./install";
import { initDeck } from "./motion/deck";
import { playHeroEntrance } from "./motion/hero";
import { initParallax } from "./motion/parallax";
import { initReveals } from "./motion/reveals";
import { sizeStage } from "./stage-size";
import { createStickerRail } from "./sticker-rail";

const snapshot = fixture as unknown as PublicSnapshot;
const data = buildDemoData(snapshot);

applyDemoData(document, snapshot, data);
for (const card of buildEngineDeck(snapshot as unknown as Snapshot)) {
  const article = document.querySelector<HTMLElement>(`[data-engine-id="${card.id}"]`);
  const frame = article?.querySelector<HTMLIFrameElement>(".engine-frame");
  if (frame !== null && frame !== undefined) {
    frame.srcdoc = card.html;
  }
}
createStickerRail();
const stageSizing = sizeStage();
initInstall();
const cleanupDeck = initDeck();
const cleanupReveals = initReveals();

let cleanupParallax: () => void = () => {};
const cleanupHero = playHeroEntrance(() => {
  cleanupParallax = initParallax();
});

const onPageHide = (event: PageTransitionEvent): void => {
  if (event.persisted) {
    return;
  }
  cleanupHero();
  cleanupParallax();
  cleanupDeck();
  cleanupReveals();
  stageSizing.cleanup();
};

window.addEventListener("pagehide", onPageHide);
window.addEventListener("pageshow", (event: PageTransitionEvent) => {
  if (event.persisted) {
    stageSizing.update();
  }
});
