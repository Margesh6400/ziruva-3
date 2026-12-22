"use client";
import Image from "next/image";
import { useEffect, useRef } from "react";
import type { mountStudio } from "./studio";

// Pointer position that maps to the cover pose (yaw 0.54, pitch 0.072).
const restX = 0.36,
  restY = 0.49;

export default function ArcHover({
  alt,
  preload = false,
}: {
  alt: string;
  preload?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const position = useRef<[number, number] | null>(null);
  const studio = useRef<ReturnType<typeof mountStudio> | null>(null);
  // Touch turns the bag by dragging sideways; the pose is kept as a virtual
  // pointer position, starting at the cover pose.
  const drag = useRef<{ id: number; x: number; from: number } | null>(null);
  const turn = useRef(restX);
  useEffect(() => {
    const container = root.current!;
    const cover = image.current!;
    const media = matchMedia(
      "(prefers-reduced-motion:no-preference)",
    );
    let visible = false;
    let canvas: HTMLCanvasElement | null = null;
    function stop() {
      studio.current?.dispose();
      studio.current = null;
      canvas?.remove();
      cover.style.opacity = "1";
      canvas = null;
      position.current = null;
      container.style.removeProperty("--ground-width");
    }
    function sync() {
      if (!visible || !media.matches) {
        stop();
        return;
      }
      if (canvas) return;
      const surface = document.createElement("canvas");
      canvas = surface;
      surface.setAttribute("aria-hidden", "true");
      surface.style.cssText =
        "display:block;position:absolute;inset:0;width:100%;height:100%;visibility:hidden";
      container.append(surface);
      import("./studio")
        .then(({ mountStudio }) => {
          if (canvas !== surface) return;
          const view = mountStudio(surface, () => {
            // Keep the cover in place until the first fully textured frame.
            surface.style.visibility = "visible";
            cover.style.opacity = "0";
          });
          studio.current = view;
          if (position.current) view.move(...position.current);
        })
        .catch(() => {
          if (canvas === surface) stop();
        });
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { rootMargin: "200px" },
    );
    observer.observe(container);
    media.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", sync);
      stop();
    };
  }, []);
  function press(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse") return;
    drag.current = { id: e.pointerId, x: e.clientX, from: turn.current };
  }
  function track(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const width = e.currentTarget.getBoundingClientRect().width;
      turn.current = Math.min(1, Math.max(0, d.from - (1.2 * (e.clientX - d.x)) / width));
      position.current = [turn.current, restY];
      studio.current?.move(...position.current);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    position.current = [
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    ];
    studio.current?.move(...position.current);
  }
  function release(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse") reset();
    else if (drag.current?.id === e.pointerId) drag.current = null;
  }
  function reset() {
    drag.current = null;
    turn.current = restX;
    position.current = null;
    studio.current?.reset();
  }
  return (
    <div
      ref={root}
      onPointerEnter={track}
      onPointerDown={press}
      onPointerMove={track}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={reset}
      style={{
        position: "absolute",
        // Vertical swipes still scroll the page; sideways drags turn the bag.
        touchAction: "pan-y",
        inset: 0,
        overflow: "hidden",
        background:
          "radial-gradient(ellipse var(--ground-width,21.9%) 1.6% at 50% 94.3%, #42352969, transparent), radial-gradient(ellipse 31% 3% at 50% 94.4%, #59433425, transparent), radial-gradient(ellipse at 50% 51%, #fffdf5, transparent 69%), linear-gradient(#d3cbbd, #e3dbcd 80%, #f1ecdf 84%)",
      }}
    >
      <Image
        ref={image}
        src="/models/l-arc/cover.webp"
        alt={alt}
        fill
        unoptimized
        preload={preload}
        style={{ objectFit: "contain" }}
      />
    </div>
  );
}
