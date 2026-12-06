import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import { validateSnapshot, type Snapshot } from "@core/snapshot.js";
import { gsap } from "gsap";

import { buildScreens, THEME_COLORS, type Screen } from "./deck";
import { exportCard, prepareShareFile, shareCard, type ShareResult } from "./export";
import { pauseCard, playCard } from "./motion";

type ViewState =
  | { kind: "loading" }
  | { kind: "import" }
  | { kind: "error"; message: string }
  | { kind: "ready"; snapshot: Snapshot; screens: Screen[] };

function describe(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function computeScale(reserveActions = false): number {
  if (typeof window === "undefined") {
    return 1;
  }
  const width = (window.innerWidth - 48) / 360;
  const height = (window.innerHeight - (reserveActions ? 134 : 96)) / 640;
  return Math.max(0.5, Math.min(1.25, width, height));
}

export function App() {
  const [state, setState] = useState<ViewState>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/snapshot")
      .then(async (response) => {
        if (response.status === 404) {
          return { kind: "import" as const };
        }
        if (!response.ok) {
          throw new Error(`The snapshot did not load (${response.status}).`);
        }
        const snapshot = validateSnapshot(await response.json());
        return { kind: "ready" as const, snapshot, screens: buildScreens(snapshot) };
      })
      .then((next) => {
        if (!cancelled) {
          setState(next);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({ kind: "error", message: describe(error) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openFile = async (file: File) => {
    try {
      const snapshot = validateSnapshot(JSON.parse(await file.text()));
      setState({ kind: "ready", snapshot, screens: buildScreens(snapshot) });
    } catch (error) {
      setState({ kind: "error", message: describe(error) });
    }
  };

  if (state.kind === "loading") {
    return (
      <main className="landing">
        <div className="landing-card">
          <p className="kicker">Agent Wrapped · 2026</p>
          <h1>Reading your year…</h1>
        </div>
      </main>
    );
  }

  if (state.kind === "import") {
    return <ImportScreen onFile={openFile} />;
  }

  if (state.kind === "error") {
    return (
      <main className="landing">
        <div className="landing-card">
          <p className="kicker">Agent Wrapped · 2026</p>
          <h1>That snapshot didn’t open.</h1>
          <p className="lede error">{state.message}</p>
          <button className="save inline" onClick={() => setState({ kind: "import" })}>
            Choose another file
          </button>
        </div>
      </main>
    );
  }

  return <Deck snapshot={state.snapshot} screens={state.screens} />;
}

function ImportScreen({ onFile }: { onFile: (file: File) => Promise<void> }) {
  return (
    <main className="landing">
      <div className="landing-card">
        <p className="kicker">Agent Wrapped · 2026</p>
        <h1>Your year, one card at a time.</h1>
        <p className="lede">
          Open the snapshot the CLI wrote. It stays in this browser; nothing is uploaded.
        </p>
        <label className="drop">
          <input
            type="file"
            accept=".json,application/json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file !== undefined) {
                void onFile(file);
              }
            }}
          />
          Choose wrapped-2026.json
        </label>
        <p className="fine">
          Or run <code>agent-wrapped --view</code> to open this automatically.
        </p>
      </div>
    </main>
  );
}

function Deck({ snapshot, screens }: { snapshot: Snapshot; screens: Screen[] }) {
  const [active, setActive] = useState(0);
  const [runId, setRunId] = useState(0);
  const [scale, setScale] = useState(computeScale);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareStatus, setShareStatus] = useState<ShareResult | "idle">("idle");
  const [flood, setFlood] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [musicAvailable, setMusicAvailable] = useState(true);
  const slideRefs = useRef<Array<HTMLElement | null>>([]);
  const iframeRefs = useRef<Array<HTMLIFrameElement | null>>([]);
  const activeRef = useRef(0);
  const runIdRef = useRef(0);
  const busy = useRef(false);
  const deck = useRef<HTMLDivElement | null>(null);
  const floodRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const musicOnRef = useRef(true);
  const shareFileRef = useRef<File | null>(null);
  const reduced = useRef(
    typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  ).current;

  useLayoutEffect(() => {
    for (const [index, slide] of slideRefs.current.entries()) {
      if (slide === null) {
        continue;
      }
      gsap.set(slide, {
        autoAlpha: index === 0 ? 1 : 0,
        scale: index === 0 ? 1 : 1.02,
        zIndex: index === 0 ? 1 : 0,
      });
    }
  }, [screens.length]);

  useLayoutEffect(() => {
    setScale(computeScale(active === screens.length - 1));
  }, [active, screens.length]);

  useEffect(() => {
    const onResize = () => setScale(computeScale(activeRef.current === screens.length - 1));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [screens.length]);

  useEffect(() => {
    const start = (event: Event) => {
      if (event.target instanceof Element && event.target.closest("[data-music-toggle]") !== null) {
        return;
      }
      const audio = audioRef.current;
      if (audio === null || !musicOnRef.current || !audio.paused) {
        return;
      }
      void audio.play().catch(() => {});
    };
    window.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);
    window.addEventListener("touchstart", start, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
      window.removeEventListener("touchstart", start);
    };
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      const audio = audioRef.current;
      if (audio === null) {
        return;
      }
      if (document.hidden) {
        audio.pause();
      } else if (musicOnRef.current) {
        void audio.play().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    runIdRef.current = runId;
  }, [runId]);

  useEffect(() => {
    setSaved(false);
    setShareStatus("idle");
  }, [active]);

  useEffect(() => {
    shareFileRef.current = null;
    if (active !== screens.length - 1) {
      return;
    }
    const iframe = iframeRefs.current[active];
    if (iframe === null || iframe === undefined) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void prepareShareFile(iframe, "agent-wrapped-2026.png")
        .then((file) => {
          if (!cancelled) {
            shareFileRef.current = file;
          }
        })
        .catch(() => {});
    }, reduced ? 250 : 2400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [active, reduced, runId, screens.length]);

  useEffect(() => {
    const iframe = iframeRefs.current[active];
    if (iframe === null || iframe === undefined) {
      return;
    }
    const timer = window.setTimeout(() => {
      playCard(iframe, snapshot.persona.id, active === 0, runId, active);
    }, 20);
    return () => window.clearTimeout(timer);
  }, [active, runId, snapshot.persona.id]);

  const go = useCallback(
    (target: number) => {
      if (busy.current) {
        return;
      }
      const from = activeRef.current;
      const next = Math.max(0, Math.min(screens.length - 1, target));
      if (next === from) {
        return;
      }
      const outgoing = slideRefs.current[from];
      const incoming = slideRefs.current[next];
      if (outgoing === null || outgoing === undefined || incoming === null || incoming === undefined) {
        return;
      }

      busy.current = true;
      const previousIframe = iframeRefs.current[from];
      activeRef.current = next;
      setActive(next);
      setRunId((value) => value + 1);

      if (reduced) {
        gsap.set(outgoing, { autoAlpha: 0, scale: 1, clearProps: "filter" });
        gsap.set(incoming, { autoAlpha: 1, scale: 1, zIndex: 2, clearProps: "filter" });
        if (previousIframe !== null && previousIframe !== undefined) {
          pauseCard(previousIframe);
        }
        busy.current = false;
        return;
      }

      gsap.killTweensOf([outgoing, incoming]);
      gsap.set(outgoing, { zIndex: 1 });
      gsap.set(incoming, { zIndex: 2, autoAlpha: 0, scale: 1.03, filter: "blur(3px)" });

      gsap.to(outgoing, {
        autoAlpha: 0,
        scale: 0.97,
        filter: "blur(3px)",
        duration: 0.22,
        ease: "power2.in",
        onComplete: () => {
          gsap.set(outgoing, { clearProps: "filter" });
          if (previousIframe !== null && previousIframe !== undefined) {
            pauseCard(previousIframe);
          }
        },
      });

      gsap.to(incoming, {
        autoAlpha: 1,
        scale: 1,
        filter: "blur(0px)",
        duration: 0.4,
        delay: 0.1,
        ease: "power3.out",
        onComplete: () => {
          gsap.set(incoming, { clearProps: "filter" });
          busy.current = false;
        },
      });

      if (from === 0 && next === 1 && !reduced) {
        setFlood(true);
        window.requestAnimationFrame(() => {
          const node = floodRef.current;
          if (node === null) {
            return;
          }
          gsap.killTweensOf(node);
          gsap.fromTo(
            node,
            { opacity: 0 },
            {
              opacity: 0.6,
              duration: 0.2,
              ease: "power2.out",
              onComplete: () => {
                gsap.to(node, {
                  opacity: 0,
                  duration: 0.45,
                  ease: "power2.in",
                  onComplete: () => setFlood(false),
                });
              },
            },
          );
        });
      }
    },
    [reduced, screens.length],
  );

  useEffect(() => {
    const node = deck.current;
    if (node === null) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 10) {
        return;
      }
      event.preventDefault();
      go(activeRef.current + (event.deltaY > 0 ? 1 : -1));
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [go]);

  useEffect(() => {
    const node = deck.current;
    if (node === null) {
      return;
    }
    let startY = 0;
    let startX = 0;
    let tracking = false;
    const onStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        return;
      }
      const touch = event.touches[0];
      if (touch === undefined) {
        return;
      }
      startY = touch.clientY;
      startX = touch.clientX;
      tracking = true;
    };
    const onEnd = (event: TouchEvent) => {
      if (!tracking) {
        return;
      }
      tracking = false;
      const touch = event.changedTouches[0];
      if (touch === undefined) {
        return;
      }
      const dy = touch.clientY - startY;
      const dx = touch.clientX - startX;
      if (Math.abs(dy) < 48 || Math.abs(dy) < Math.abs(dx)) {
        return;
      }
      go(activeRef.current + (dy < 0 ? 1 : -1));
    };
    node.addEventListener("touchstart", onStart, { passive: true });
    node.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      node.removeEventListener("touchstart", onStart);
      node.removeEventListener("touchend", onEnd);
    };
  }, [go]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest("button, a, input, textarea, select, [contenteditable='true']") !==
          null
      ) {
        return;
      }
      if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(event.key)) {
        event.preventDefault();
        go(activeRef.current + 1);
      } else if (["ArrowUp", "ArrowLeft", "PageUp"].includes(event.key)) {
        event.preventDefault();
        go(activeRef.current - 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        go(0);
      } else if (event.key === "End") {
        event.preventDefault();
        go(screens.length - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, screens.length]);

  const toggleMusic = () => {
    const next = !musicOnRef.current;
    musicOnRef.current = next;
    setMusicOn(next);
    const audio = audioRef.current;
    if (audio === null) {
      return;
    }
    audio.volume = 0.3;
    if (next) {
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const save = async () => {
    const iframe = iframeRefs.current[active];
    if (iframe === null || iframe === undefined) {
      return;
    }
    setSaving(true);
    try {
      await exportCard(iframe, "agent-wrapped-2026.png");
      setSaved(true);
    } catch (error) {
      window.alert(describe(error));
    } finally {
      setSaving(false);
    }
  };

  const share = async () => {
    const iframe = iframeRefs.current[active];
    if (iframe === null || iframe === undefined) {
      return;
    }
    setSharing(true);
    setShareStatus("idle");
    try {
      const result = await shareCard(
        iframe,
        "agent-wrapped-2026.png",
        "Agent Wrapped 2026",
        shareFileRef.current ?? undefined,
      );
      setShareStatus(result);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        window.alert(describe(error));
      }
    } finally {
      setSharing(false);
    }
  };

  const shareLabel =
    sharing
      ? "Sharing…"
      : shareStatus === "shared"
        ? "Shared"
        : shareStatus === "copied"
          ? "Copied"
          : shareStatus === "downloaded"
            ? "Downloaded"
            : "Share card";

  const color = THEME_COLORS[snapshot.persona.id] ?? "#08080C";

  return (
    <div className="viewer">
      <audio
        ref={(node) => {
          audioRef.current = node;
          if (node !== null) {
            node.volume = 0.3;
          }
        }}
        src="/music/agent-wrapped-2026.mp3"
        loop
        preload="auto"
        onError={() => setMusicAvailable(false)}
      />
      <div className="deck" ref={deck}>
        {screens.map((screen, index) => (
          <section
            className="slide"
            key={screen.id}
            data-index={index}
            aria-hidden={index !== active}
            ref={(node) => {
              slideRefs.current[index] = node;
            }}
          >
            <div
              className="phone"
              style={{ "--scale": scale, "--ground": color } as CSSProperties}
            >
              <iframe
                ref={(node) => {
                  iframeRefs.current[index] = node;
                }}
                title={screen.label}
                srcDoc={screen.html}
                sandbox="allow-same-origin"
                scrolling="no"
                onLoad={(event) => {
                  if (index === activeRef.current) {
                    playCard(
                      event.currentTarget,
                      snapshot.persona.id,
                      index === 0,
                      runIdRef.current,
                      index,
                    );
                  }
                }}
              />
            </div>
          </section>
        ))}
      </div>
      <div className="flood" ref={floodRef} style={{ background: color }} aria-hidden="true" />
      {active === 0 ? <div className="hint">Scroll or swipe</div> : null}
      {active === screens.length - 1 ? (
        <div className="actions">
          <button
            type="button"
            className="save"
            onClick={save}
            disabled={saving || sharing}
          >
            {saving ? "Rendering…" : saved ? "Saved" : "Save card"}
          </button>
          <button
            type="button"
            className="save secondary"
            onClick={share}
            disabled={saving || sharing}
          >
            {shareLabel}
          </button>
        </div>
      ) : null}
      {musicAvailable ? (
        <button
          type="button"
          className="music"
          data-music-toggle
          aria-label="Music"
          aria-pressed={musicOn}
          title={musicOn ? "Mute music" : "Play music"}
          onClick={toggleMusic}
        >
          <span className={`music-dot${musicOn ? " on" : ""}`} aria-hidden="true" />
          Music {musicOn ? "on" : "off"}
        </button>
      ) : null}
      {flood ? <span className="sr-only">Picking your color</span> : null}
    </div>
  );
}
