import { gsap } from "gsap";

interface MotionEntry {
  doc: Document;
  timeline: gsap.core.Timeline;
  idle: gsap.core.Animation | null;
}

const entries = new WeakMap<HTMLIFrameElement, MotionEntry>();

function select(doc: Document, selector: string): Element[] {
  return Array.from(doc.querySelectorAll(selector));
}

function unique(elements: Element[]): Element[] {
  return [...new Set(elements)];
}

interface CountSpec {
  prefix: string;
  suffix: string;
  target: number;
  decimals: number;
  grouped: boolean;
}

function countSpec(text: string): CountSpec | null {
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
  };
}

function formatCount(spec: CountSpec, value: number): string {
  const numeric = spec.grouped
    ? value.toLocaleString("en-US", {
        minimumFractionDigits: spec.decimals,
        maximumFractionDigits: spec.decimals,
      })
    : value.toFixed(spec.decimals);
  return `${spec.prefix}${numeric}${spec.suffix}`;
}

function countUp(element: Element, timeline: gsap.core.Timeline, at: number): void {
  const spec = countSpec(element.textContent ?? "");
  if (spec === null) {
    return;
  }
  const state = { value: 0 };
  element.textContent = formatCount(spec, 0);
  timeline.to(
    state,
    {
      value: spec.target,
      duration: 0.7,
      ease: "power2.out",
      onUpdate: () => {
        element.textContent = formatCount(spec, state.value);
      },
    },
    at,
  );
}

function finishCard(doc: Document): void {
  const surface = select(doc, ".checker, .surface, .paper, .grid, .fieldWrap, .field")[0];
  const flow = select(doc, ".flow")[0];
  const line = select(doc, ".spine, .seam, .margin, .rail, .axis")[0];
  const reg = select(doc, ".reg")[0];
  const everything = unique([
    ...select(doc, ".rise, .rise2, .rise3, .b"),
    ...select(doc, ".lrow, .arow, .lcell, .fact, .stat, .key span, .top2 > div"),
    ...select(doc, ".row, .srow, .rrow, .rk, .pan, .cell, .flap, .title, .body"),
    ...select(doc, ".personaName, .personaLine, .headline, .shareRow, .rankList"),
    ...select(doc, ".cost, .costLabel, .label, .micro, .period, .bandPeriod, .qual"),
    ...select(doc, ".bandLabel, .foot, .foot2, .display, .unit, .meta, .byline"),
    ...select(doc, ".field i, .pool i, .cache i, .cal .day b"),
    ...select(doc, ".vstamps i, .weekgrid i, .cells i"),
    ...select(doc, ".mark-in .shape, .shape, .markstrip .shape, .markstrip svg, .mark svg"),
    ...select(doc, ".footer, .key, .note, .lnote"),
    ...select(doc, ".stamp, .seal, .stamp26"),
  ]);
  gsap.set(everything, {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    scaleX: 1,
    rotateX: 0,
    clipPath: "none",
    clearProps: "filter,transformOrigin",
  });
  if (surface !== undefined) {
    gsap.set(surface, { opacity: 1, scale: 1, x: 0, y: 0, clipPath: "inset(0 0% 0 0)" });
  }
  if (flow !== undefined) {
    gsap.set(flow, { clipPath: "inset(0 0% 0 0)" });
  }
  if (line !== undefined) {
    gsap.set(line, { scaleY: 1, x: 0, y: 0 });
  }
  if (reg !== undefined) {
    gsap.set(reg, { scale: 1 });
  }
  for (const element of select(
    doc,
    ".display, .stats4 .val, .stat .val, .stat .v, .top2 .val, .tv, .sv, .cell span",
  )) {
    const spec = countSpec(element.textContent ?? "");
    if (spec !== null) {
      element.textContent = formatCount(spec, spec.target);
    }
  }
}

function playPersonaCard(
  iframe: HTMLIFrameElement,
  persona: string,
  reveal: boolean,
  doc: Document,
): void {
  const surface = select(
    doc,
    persona === "loyalist" ? ".fieldWrap" : persona === "sprinter" ? ".field" : ".surface",
  )[0];
  const flow = select(doc, ".flow")[0];
  const contours =
    persona === "switcher" ? select(doc, ".surface > g")[0] : undefined;
  const contourFlowGroup =
    persona === "switcher" ? select(doc, ".contour-flow")[0] : undefined;
  const contourFlow =
    persona === "switcher" ? select(doc, ".contour-flow path") : [];
  const contourLevel = Number.parseFloat(contours?.getAttribute("opacity") ?? "0.24") || 0.24;
  const flowLevel = contourLevel < 0.2 ? 0.36 : 0.56;
  const flowPeak = contourLevel < 0.2 ? 0.5 : 0.8;
  const strands =
    persona === "switcher" && reveal ? select(doc, ".flow path[stroke]") : [];
  const sealParts =
    persona === "switcher" && reveal
      ? select(doc, ".flow circle, .flow text")
      : [];
  const seam = select(doc, ".seam, .margin")[0];
  const seamFill = select(doc, ".seamFill")[0];
  const stamp = select(doc, ".stamp, .seal, .stamp26")[0];
  const signature = select(doc, ".sig")[0];
  const contentSelectors: Record<string, string> = {
    switcher: ".b, .lake",
    regular: ".rise, .b",
    "your-year": ".rise, .b",
    loyalist: ".label, .seamName, .personaName, .personaLine, .fact, .bandPeriod",
    sprinter: ".title, .body, .label, .micro, .stat",
  };
  const content = select(doc, contentSelectors[persona] ?? ".rise").filter(
    (element) =>
      !element.classList.contains("rows") &&
      !element.classList.contains("facts") &&
      !element.classList.contains("fact-text"),
  );
  const pans = persona === "sprinter" ? select(doc, ".pan") : [];
  const rows = select(
    doc,
    persona === "switcher"
      ? ".row, .lrow, .fact, .cell"
      : persona === "regular" || persona === "your-year"
        ? ".srow, .lrow, .fact, .stat"
        : persona === "loyalist"
          ? ".rrow, .row, .fact, .stats > div"
          : ".rk, .stat",
  );
  const extras = select(
    doc,
    persona === "switcher"
      ? ".meta, .note, .footer, .unit"
      : persona === "regular" || persona === "your-year"
        ? ".meta, .note, .qual, .lnote, .footer, .unit, .fact"
        : persona === "loyalist"
          ? ".period, .qual, .bandPeriod, .bandLabel, .foot, .foot2, .s, .k"
          : ".micro, .qual, .body, .foot, .fact-text",
  );
  const cells = select(
    doc,
    persona === "regular" || persona === "your-year"
      ? ".vstamps i, .weekgrid i, .cells i"
      : persona === "sprinter"
        ? ".cell.flap"
        : ".wrapped-no-cells",
  );
  const rail = select(doc, ".rail i");

  if (surface !== undefined) {
    gsap.set(surface, {
      opacity: 0,
      scale: persona === "loyalist" ? 1 : 1.05,
      clipPath: persona === "loyalist" ? "inset(0 100% 0 0)" : "inset(0 0% 0 0)",
    });
  }
  if (flow !== undefined) {
    gsap.set(flow, {
      clipPath: strands.length > 0 ? "inset(0 0% 0 0)" : "inset(0 100% 0 0)",
    });
  }
  if (contours !== undefined) {
    gsap.set(contours, { x: 0, y: 0, opacity: 0 });
  }
  if (contourFlowGroup !== undefined) {
    gsap.set(contourFlowGroup, { opacity: 0 });
  }
  for (const [index, path] of contourFlow.entries()) {
    const svgPath = path as SVGPathElement;
    const length = svgPath.getTotalLength();
    gsap.set(svgPath, {
      strokeDasharray: `${length * 0.12} ${length * 0.88}`,
      strokeDashoffset: -length * (0.15 + index * 0.18),
    });
  }
  for (const strand of strands) {
    const path = strand as SVGPathElement;
    const length = path.getTotalLength();
    gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
  }
  if (sealParts.length > 0) {
    gsap.set(sealParts, { opacity: 0, scale: 0.8, transformOrigin: "50% 50%" });
  }
  if (seam !== undefined) {
    if (seamFill !== undefined) {
      gsap.set(seam, { scaleY: 1 });
      gsap.set(seamFill, { scaleY: 0, transformOrigin: "bottom center" });
    } else {
      gsap.set(seam, { scaleY: 0, transformOrigin: "top center" });
    }
  }
  if (stamp !== undefined) {
    gsap.set(stamp, { opacity: 0, scale: 1.3, transformOrigin: "50% 50%" });
  }
  if (signature !== undefined) {
    gsap.set(signature, { opacity: 0, y: -4 });
  }
  gsap.set(content, { opacity: 0, y: 12 });
  gsap.set(rows, { opacity: 0, x: -8 });
  gsap.set(extras, { opacity: 0, y: 8 });
  gsap.set(cells, {
    opacity: 0,
    scale: 0.9,
    rotateX: -90,
    y: -6,
    transformOrigin: "top center",
  });
  gsap.set(pans, {
    opacity: 0,
    y: 14,
    rotateX: -70,
    transformOrigin: "top center",
  });
  gsap.set(rail, { scaleY: 0, transformOrigin: "bottom center" });

  const timeline = gsap.timeline({ paused: true, defaults: { ease: "power4.out" } });

  if (surface !== undefined) {
    timeline.to(
      surface,
      { opacity: 1, scale: 1, duration: 1.15, ease: "power2.out" },
      0,
    );
    if (persona === "loyalist") {
      timeline.to(
        surface,
        { clipPath: "inset(0 0% 0 0)", duration: 0.95, ease: "power3.inOut" },
        0,
      );
    }
  }
  if (contours !== undefined) {
    timeline.to(
      contours,
      { opacity: contourLevel + 0.04, duration: 0.9, ease: "power2.out" },
      0.1,
    );
  }
  if (contourFlowGroup !== undefined) {
    timeline.to(
      contourFlowGroup,
      { opacity: flowLevel, duration: 1.1, ease: "power2.out" },
      0.35,
    );
  }
  if (strands.length > 0) {
    timeline.to(
      strands,
      {
        strokeDashoffset: 0,
        duration: 1.1,
        stagger: 0.14,
        ease: "power2.inOut",
      },
      0.2,
    );
    if (sealParts.length > 0) {
      timeline.to(
        sealParts,
        { opacity: 1, scale: 1, duration: 0.4, stagger: 0.05, ease: "back.out(2)" },
        1.12,
      );
    }
  } else if (flow !== undefined) {
    timeline.to(
      flow,
      { clipPath: "inset(0 0% 0 0)", duration: 0.9, ease: "power3.inOut" },
      reveal ? 0.35 : 0.08,
    );
  }
  if (seamFill !== undefined) {
    timeline.to(
      seamFill,
      { scaleY: 1, duration: 1.05, ease: "power3.inOut" },
      0.12,
    );
  } else if (seam !== undefined) {
    timeline.to(seam, { scaleY: 1, duration: 0.75, ease: "power3.out" }, 0.08);
  }
  if (rail.length > 0) {
    timeline.to(
      rail,
      {
        scaleY: 1,
        duration: 0.55,
        stagger: { each: 0.012, from: "center" },
        ease: "back.out(2)",
      },
      0.3,
    );
  }
  if (cells.length > 0) {
    timeline.to(
      cells,
      {
        opacity: 1,
        scale: 1,
        rotateX: 0,
        y: 0,
        duration: 0.58,
        stagger: 0.045,
        ease: "back.out(1.5)",
      },
      reveal ? 0.5 : 0.24,
    );
  }
  const revealTimes =
    persona === "loyalist"
      ? { content: 0.55, rows: 0.95, extras: 1.05, stamp: 1.15 }
      : persona === "switcher"
        ? { content: 0.55, rows: 1.25, extras: 1.25, stamp: 1.12 }
        : persona === "sprinter"
          ? { content: 0.3, rows: 0.95, extras: 0.95, stamp: 1.05 }
          : { content: 0.34, rows: 0.72, extras: 0.88, stamp: 1.05 };
  if (pans.length > 0) {
    timeline.to(
      pans,
      {
        opacity: 1,
        y: 0,
        rotateX: 0,
        duration: 0.62,
        stagger: 0.06,
        ease: "back.out(1.4)",
      },
      reveal ? 0.3 : 0.3,
    );
  }
  timeline.to(
    content,
    { opacity: 1, y: 0, duration: 0.5, stagger: 0.035 },
    reveal ? revealTimes.content : 0.14,
  );
  if (rows.length > 0) {
    timeline.to(
      rows,
      { opacity: 1, x: 0, duration: 0.42, stagger: 0.04 },
      reveal ? revealTimes.rows : 0.4,
    );
  }
  if (extras.length > 0) {
    timeline.to(
      extras,
      { opacity: 1, y: 0, duration: 0.35, stagger: 0.025 },
      reveal ? revealTimes.extras : 0.58,
    );
  }
  if (stamp !== undefined) {
    timeline.to(
      stamp,
      { opacity: 1, scale: 1, duration: 0.42, ease: "back.out(2.2)" },
      reveal ? revealTimes.stamp : 0.5,
    );
  }
  if (signature !== undefined) {
    timeline.to(signature, { opacity: 1, y: 0, duration: 0.3 }, 0.45);
  }

  const numbers = select(
    doc,
    ".display, .cell span, .stat .val, .stat .v, .rk .v, .sv, .tv, .lake .v, .cost, .v",
  );
  for (const [index, element] of unique(numbers).entries()) {
    countUp(
      element,
      timeline,
      (reveal
        ? persona === "switcher"
          ? 1.3
          : 1.0
        : persona === "sprinter"
          ? 0.5
          : 0.3) + index * 0.02,
    );
  }

  let idle: gsap.core.Animation | null = null;
  if (surface !== undefined) {
    if (persona === "switcher") {
      const motion = gsap.timeline({ paused: true, repeat: -1, yoyo: true });
      motion.to(
        surface,
        { x: 6, y: -4, duration: 9, ease: "sine.inOut" },
        0,
      );
      if (contourFlowGroup !== undefined) {
        motion.to(
          contourFlowGroup,
          {
            opacity: flowPeak,
            duration: 4.5,
            ease: "sine.inOut",
            repeat: -1,
            yoyo: true,
          },
          0,
        );
      }
      for (const [index, path] of contourFlow.entries()) {
        const length = (path as SVGPathElement).getTotalLength();
        motion.to(
          path,
          {
            strokeDashoffset: -length * (1.15 + index * 0.18),
            duration: 8 + index * 1.3,
            ease: "none",
            repeat: -1,
          },
          0,
        );
      }
      idle = motion;
    } else if (persona === "sprinter") {
      const motion = gsap.timeline({ paused: true });
      motion.to(
        surface,
        {
          x: 6,
          y: -4,
          scale: 1.03,
          backgroundPosition: "12px 8px",
          duration: 9,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        },
        0,
      );
      const duo = select(doc, ".duo")[0];
      if (duo !== undefined) {
        motion.to(
          duo,
          {
            opacity: 0.9,
            scale: 1.03,
            duration: 11,
            ease: "sine.inOut",
            repeat: -1,
            yoyo: true,
          },
          0,
        );
      }
      if (rail.length > 0) {
        motion.to(
          rail,
          {
            opacity: 0.7,
            duration: 0.8,
            stagger: { each: 0.05, from: "start" },
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
          },
          0,
        );
      }
      idle = motion;
    } else {
      idle = gsap.to(surface, {
        x: persona === "loyalist" ? 4 : 6,
        y: -4,
        scale: persona === "loyalist" ? 1.02 : 1.03,
        duration: 10,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        paused: true,
      });
    }
    timeline.call(() => idle?.play(), undefined, 1.1);
  }

  entries.set(iframe, { doc, timeline, idle });
  timeline.play(0);
}

export function playCard(
  iframe: HTMLIFrameElement,
  persona: string,
  opener: boolean,
  runId: number,
  index: number,
): void {
  const doc = iframe.contentDocument;
  if (doc?.body === null || doc?.body === undefined) {
    return;
  }
  if (iframe.dataset.motionRun === String(runId)) {
    return;
  }
  iframe.dataset.motionRun = String(runId);

  const previous = entries.get(iframe);
  previous?.timeline.kill();
  previous?.idle?.kill();
  entries.delete(iframe);

  if (doc.querySelector("style[data-wrapped-motion]") === null) {
    const style = doc.createElement("style");
    style.setAttribute("data-wrapped-motion", "");
    style.textContent = "*,*::before,*::after{animation:none!important;transition:none!important}";
    doc.head.appendChild(style);
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    finishCard(doc);
    return;
  }

  if (!opener && persona !== "mixer") {
    playPersonaCard(iframe, persona, index === 6, doc);
    return;
  }

  const surface = select(doc, ".checker, .surface, .paper, .grid")[0];
  const flow = select(doc, ".flow")[0];
  const line = select(doc, ".spine, .seam, .rail, .axis")[0];
  const reg = select(doc, ".reg")[0];
  const stamp = select(doc, ".stamp26")[0];
  const signature = select(doc, ".sig")[0];
  const isReveal = select(doc, ".mark").length > 0 && select(doc, ".fact").length > 0;
  const revealTitle = isReveal ? select(doc, ".rise2")[0] : undefined;
  const revealPanel = isReveal
    ? (select(doc, ".fact")[0]?.parentElement ?? undefined)
    : undefined;
  const markSvg = isReveal ? select(doc, ".mark svg")[0] : undefined;
  const markShapes = isReveal ? select(doc, ".mark svg > path, .mark svg > rect") : [];
  const blocks = select(doc, ".rise, .rise2, .rise3").filter(
    (element) =>
      element !== revealTitle &&
      element.querySelector(".lrow, .arow, .lcell, .fact, .stat, .shape, .markstrip") === null,
  );
  const rows = select(doc, ".lrow, .arow, .lcell, .fact, .stat, .key span, .top2 > div").filter(
    (element) => !isReveal || !element.classList.contains("fact"),
  );
  const field = select(doc, ".field i");
  const pool = select(doc, ".pool i");
  const cache = select(doc, ".cache i");
  const calendar = select(doc, ".cal .day b");
  const shapes = select(
    doc,
    ".mark-in .shape, .shape, .markstrip .shape, .markstrip svg, .mark svg",
  ).filter((element) => !isReveal || element !== markSvg);
  const extras = select(doc, ".footer, .key, .note, .lnote, .meta, .byline, .pill").filter(
    (element) => !isReveal || !element.classList.contains("pill"),
  );
  const display = select(
    doc,
    ".display, .stats4 .val, .stats3 b, .bigstats b, .stat .val, .top2 .val, .lcell b, .arow em",
  );

  if (surface !== undefined) {
    gsap.set(surface, { opacity: 0, scale: opener ? 1.1 : 1.06, x: 0, y: 0 });
  }
  if (flow !== undefined) {
    gsap.set(flow, { clipPath: "inset(0 100% 0 0)" });
  }
  if (line !== undefined) {
    gsap.set(line, { scaleY: 0, transformOrigin: "top center" });
  }
  if (reg !== undefined) {
    gsap.set(reg, { scale: 0, transformOrigin: "50% 50%" });
  }
  if (stamp !== undefined) {
    gsap.set(stamp, { opacity: 0, scale: 1.35, transformOrigin: "50% 50%" });
  }
  if (signature !== undefined) {
    gsap.set(signature, { opacity: 0, y: -4 });
  }
  gsap.set(blocks, { opacity: 0, y: 14 });
  gsap.set(rows, { opacity: 0, y: 10 });
  gsap.set(extras, { opacity: 0, y: 8 });
  gsap.set(field, { opacity: 0, scale: 0.35, transformOrigin: "50% 50%" });
  gsap.set(pool, { opacity: 0, scale: 0.35, transformOrigin: "50% 50%" });
  gsap.set(cache, { opacity: 0, scaleX: 0, transformOrigin: "left center" });
  gsap.set(calendar, { opacity: 0, scale: 0, transformOrigin: "50% 50%" });
  gsap.set(shapes, { opacity: 0, scale: 0.5, transformOrigin: "50% 50%" });

  if (isReveal) {
    if (revealTitle !== undefined) {
      gsap.set(revealTitle, { opacity: 1, y: 0, clipPath: "inset(0 100% 0 0)" });
    }
    if (markSvg !== undefined) {
      gsap.set(markSvg, { opacity: 1, scale: 1 });
    }
    gsap.set(markShapes, { opacity: 0, scale: 0.65, transformOrigin: "50% 50%" });
    if (revealPanel !== undefined) {
      gsap.set(revealPanel, { opacity: 0, y: 14 });
    }
  }

  const timeline = gsap.timeline({ paused: true, defaults: { ease: "power4.out" } });

  if (surface !== undefined) {
    timeline.to(surface, { opacity: 1, scale: 1, duration: 1.15, ease: "power2.out" }, 0);
  }
  if (flow !== undefined) {
    timeline.to(flow, { clipPath: "inset(0 0% 0 0)", duration: 0.85, ease: "power3.inOut" }, 0.1);
  }
  if (line !== undefined) {
    timeline.to(line, { scaleY: 1, duration: 0.75, ease: "power3.out" }, 0.05);
  }
  if (reg !== undefined) {
    timeline.to(reg, { scale: 1, duration: 0.4, ease: "back.out(2.2)" }, 0.45);
  }

  if (opener) {
    const glows = select(doc, ".glow");
    gsap.killTweensOf(glows);
    for (const [index, glow] of glows.entries()) {
      const style = doc.defaultView?.getComputedStyle(glow);
      const dx = Number.parseFloat(style?.getPropertyValue("--dx") ?? "18") || 18;
      const dy = Number.parseFloat(style?.getPropertyValue("--dy") ?? "-14") || -14;
      const scale = Number.parseFloat(style?.getPropertyValue("--sc") ?? "1.06") || 1.06;
      const duration = Math.max(
        8.5,
        (Number.parseFloat(style?.getPropertyValue("--dur") ?? "30") || 30) * 0.38,
      );
      const baseOpacity = Number.parseFloat(style?.opacity ?? "0.4") || 0.4;
      gsap.set(glow, { x: 0, y: 0, scale: 1, opacity: baseOpacity * 0.8 });
      gsap.to(glow, {
        x: dx * 3.4,
        y: dy * 3.2,
        scale: 1 + (scale - 1) * 2.4,
        opacity: Math.min(1, baseOpacity * 1.3),
        duration,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        delay: -index * 1.3,
      });
    }

    const background = select(doc, ".bg")[0];
    if (background !== undefined) {
      gsap.killTweensOf(background);
      gsap.fromTo(background, { scale: 1.08 }, { scale: 1, duration: 2.2, ease: "power2.out" });
      gsap.to(background, {
        scale: 1.06,
        duration: 12,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        delay: 2.2,
      });
    }

    const name = select(doc, ".nameBlock span");
    gsap.set(name, { opacity: 0, y: 24, clipPath: "inset(0 0 100% 0)" });
    timeline.to(
      name,
      {
        opacity: 1,
        y: 0,
        clipPath: "inset(0 0 0% 0)",
        duration: 0.9,
        stagger: 0.12,
        ease: "power4.out",
      },
      0.2,
    );
    if (stamp !== undefined) {
      timeline.to(stamp, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2)" }, 0.55);
    }
    if (signature !== undefined) {
      timeline.to(signature, { opacity: 1, y: 0, duration: 0.4 }, 0.65);
    }
  } else if (isReveal) {
    timeline.to(blocks, { opacity: 1, y: 0, duration: 0.4, stagger: 0.06 }, 0.12);
    if (markShapes.length > 0) {
      timeline.to(
        markShapes,
        {
          opacity: 1,
          scale: 1,
          duration: 0.55,
          stagger: 0.12,
          ease: "back.out(1.8)",
        },
        0.2,
      );
    }
    if (revealTitle !== undefined) {
      timeline.to(
        revealTitle,
        { clipPath: "inset(0 0% 0 0)", duration: 0.8, ease: "power4.out" },
        0.42,
      );
    }
    if (markSvg !== undefined) {
      timeline.to(
        markSvg,
        { scale: 1.02, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.inOut" },
        0.95,
      );
    }
    if (revealPanel !== undefined) {
      timeline.to(
        revealPanel,
        { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" },
        1,
      );
    }
    if (signature !== undefined) {
      timeline.to(signature, { opacity: 1, y: 0, duration: 0.3 }, 0.55);
    }
    if (stamp !== undefined) {
      timeline.to(
        stamp,
        { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2.2)" },
        1.15,
      );
    }
  } else {
    timeline.to(blocks, { opacity: 1, y: 0, duration: 0.45, stagger: 0.06 }, 0.18);

    if (field.length > 0) {
      timeline.to(
        field,
        {
          opacity: 1,
          scale: 1,
          duration: 0.45,
          stagger: { each: 0.006, from: "start" },
          ease: "back.out(2)",
        },
        0.22,
      );
    }
    if (calendar.length > 0) {
      timeline.to(
        calendar,
        {
          opacity: 1,
          scale: 1,
          duration: 0.35,
          stagger: { each: 0.004, from: "start" },
          ease: "back.out(2)",
        },
        0.22,
      );
    }
    if (pool.length > 0) {
      timeline.to(
        pool,
        {
          opacity: 1,
          scale: 1,
          duration: 0.4,
          stagger: { each: 0.005, from: "center" },
          ease: "back.out(2)",
        },
        0.22,
      );
    }
    if (cache.length > 0) {
      timeline.to(
        cache,
        { opacity: 1, scaleX: 1, duration: 0.35, stagger: 0.004, ease: "power2.out" },
        0.3,
      );
    }
    if (shapes.length > 0) {
      timeline.to(
        shapes,
        {
          opacity: 1,
          scale: 1,
          duration: 0.45,
          stagger: 0.045,
          ease: "back.out(2)",
        },
        0.3,
      );
    }
    if (rows.length > 0) {
      timeline.to(rows, { opacity: 1, y: 0, duration: 0.4, stagger: 0.045 }, 0.35);
    }
    if (extras.length > 0) {
      timeline.to(extras, { opacity: 1, y: 0, duration: 0.35, stagger: 0.04 }, 0.55);
    }
    if (stamp !== undefined) {
      timeline.to(stamp, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(2)" }, 0.38);
    }
    if (signature !== undefined) {
      timeline.to(signature, { opacity: 1, y: 0, duration: 0.3 }, 0.45);
    }

    for (const [index, element] of unique(display).entries()) {
      countUp(element, timeline, 0.3 + index * 0.03);
    }
  }

  let idle: gsap.core.Tween | null = null;
  if (surface !== undefined) {
    idle = gsap.to(surface, {
      x: 7,
      y: -5,
      scale: 1.04,
      backgroundPosition: "26px 26px",
      duration: 8,
      ease: "sine.inOut",
      repeat: -1,
      yoyo: true,
      paused: true,
    });
    timeline.call(() => idle?.play(), undefined, 1);
  }

  entries.set(iframe, { doc, timeline, idle });
  timeline.play(0);
}

export function pauseCard(iframe: HTMLIFrameElement): void {
  const entry = entries.get(iframe);
  entry?.timeline.pause();
  entry?.idle?.pause();
  if (entry !== undefined) {
    gsap.killTweensOf(select(entry.doc, ".glow, .bg"));
  }
}

export function prepareExport(iframe: HTMLIFrameElement): () => void {
  const entry = entries.get(iframe);
  if (entry === undefined) {
    return () => {};
  }
  const idlePaused = entry.idle?.paused() ?? true;
  const idleTime = entry.idle?.time() ?? 0;
  entry.timeline.progress(1).pause();
  entry.idle?.pause(0);
  const surface = select(entry.doc, ".checker, .surface, .paper, .grid")[0];
  if (surface !== undefined) {
    gsap.set(surface, { x: 0, y: 0, scale: 1, opacity: 1, backgroundPosition: "0px 0px" });
  }
  return () => {
    if (!idlePaused) {
      entry.idle?.play(idleTime);
    }
  };
}
