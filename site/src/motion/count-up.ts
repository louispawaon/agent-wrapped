import { gsap } from "gsap";

interface CountSpec {
  prefix: string;
  suffix: string;
  target: number;
  decimals: number;
  grouped: boolean;
  finalText: string;
}

function parseCount(text: string): CountSpec | null {
  const match = /^([^\d]*)([\d,.]+)(.*)$/u.exec(text.trim());
  if (match === null) {
    return null;
  }
  const numeric = match[2] ?? "";
  const target = Number.parseFloat(numeric.replace(/,/gu, ""));
  if (!Number.isFinite(target)) {
    return null;
  }
  return {
    prefix: match[1] ?? "",
    suffix: match[3] ?? "",
    target,
    decimals: numeric.includes(".") ? (numeric.split(".")[1]?.length ?? 0) : 0,
    grouped: numeric.includes(","),
    finalText: text,
  };
}

function format(spec: CountSpec, value: number): string {
  const numeric = spec.grouped
    ? value.toLocaleString("en-US", {
        minimumFractionDigits: spec.decimals,
        maximumFractionDigits: spec.decimals,
      })
    : value.toFixed(spec.decimals);
  return `${spec.prefix}${numeric}${spec.suffix}`;
}

export function countUpFigures(root: HTMLElement): gsap.core.Tween[] {
  const tweens: gsap.core.Tween[] = [];
  for (const figure of root.querySelectorAll<HTMLElement>(".count-figure")) {
    const finalText = figure.dataset.countValue ?? figure.textContent ?? "";
    figure.dataset.countValue = finalText;
    const spec = parseCount(finalText);
    if (spec === null) {
      continue;
    }
    const width = figure.getBoundingClientRect().width;
    if (width > 0) {
      figure.style.minWidth = `${width}px`;
    }
    const state = { value: 0 };
    figure.textContent = format(spec, 0);
    const tween = gsap.to(state, {
      value: spec.target,
      duration: 0.6,
      delay: 0.08,
      ease: "power2.out",
      onUpdate: () => {
        figure.textContent = format(spec, state.value);
      },
      onComplete: () => {
        figure.textContent = spec.finalText;
        figure.style.minWidth = "";
      },
    });
    tweens.push(tween);
  }
  return tweens;
}
