"use client";
import Image from "next/image";
import { useEffect, useRef } from "react";
import type { BagId, mountBagStudio } from "./studio";

type Studio = Awaited<ReturnType<typeof mountBagStudio>>;

// Hidden for now: the site shows the product photos. Add ids back to re-enable
// the 3D models: "la-peau", "la-douce", "la-lune".
export const modelledBags: readonly string[] = [];

// Shows the rendered cover, then swaps in the live model once it has drawn a
// fully textured frame. Pointer position turns the bag, as on L'Arc.
export default function BagHover({
  id,
  alt,
  preload = false,
}: {
  id: BagId;
  alt: string;
  preload?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const position = useRef<[number, number] | null>(null);
  const studio = useRef<Studio | null>(null);
  useEffect(() => {
    const container = root.current!;
    const cover = image.current!;
    const media = matchMedia(
      "(any-hover:hover) and (prefers-reduced-motion:no-preference)",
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
        .then(({ mountBagStudio }) =>
          mountBagStudio(id, surface, () => {
            surface.style.visibility = "visible";
            cover.style.opacity = "0";
          }),
        )
        .then((view) => {
          if (canvas !== surface) {
            view.dispose();
            return;
          }
          studio.current = view;
          if (position.current) view.move(...position.current);
        })
        .catch((error) => {
          if (process.env.NODE_ENV === "development") console.error(error);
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
  }, [id]);
  function track(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    position.current = [
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    ];
    studio.current?.move(...position.current);
  }
  function reset() {
    position.current = null;
    studio.current?.reset();
  }
  return (
    <div
      ref={root}
      onPointerEnter={track}
      onPointerMove={track}
      onPointerLeave={reset}
      onPointerCancel={reset}
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        background:
          "radial-gradient(ellipse var(--ground-width,27%) 1.8% at 50% 93%, #42352969, transparent), radial-gradient(ellipse 36% 3.2% at 50% 93.1%, #59433425, transparent), radial-gradient(ellipse at 50% 51%, #fffdf5, transparent 69%), linear-gradient(#d3cbbd, #e3dbcd 80%, #f1ecdf 84%)",
      }}
    >
      <Image
        ref={image}
        src={`/models/${id}/cover.webp`}
        alt={alt}
        fill
        unoptimized
        preload={preload}
        style={{ objectFit: "contain" }}
      />
    </div>
  );
}
