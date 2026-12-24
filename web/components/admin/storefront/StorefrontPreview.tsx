"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  // The store page with the unsaved values: /?draft=..., or /about?draft=...
  src: string;
  device: "desktop" | "phone";
};

const widths = { desktop: 1440, phone: 390 };

type Frame = { id: number; src: string; ready: boolean };

// The real storefront in a frame that fills its place, at a desktop or phone width, shrunk to fit. A changed address
// loads in a second frame behind the first and takes its place once it has painted, at the same scroll position, so
// the preview never flashes white while the admin types.
export function StorefrontPreview({ src, device }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [frames, setFrames] = useState<Frame[]>([{ id: 0, src, ready: false }]);
  const refs = useRef(new Map<number, HTMLIFrameElement>());
  const nextId = useRef(1);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([{ contentRect }]) => setRoom({ width: contentRect.width, height: contentRect.height }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setFrames((current) => (current.at(-1)?.src === src ? current : [...current, { id: nextId.current++, src, ready: false }]));
  }, [src]);

  const loaded = (id: number) => {
    const shown = frames.findLast((f) => f.ready);
    const scroll = shown ? (refs.current.get(shown.id)?.contentWindow?.scrollY ?? 0) : 0;
    refs.current.get(id)?.contentWindow?.scrollTo({ top: scroll, behavior: "instant" });
    setFrames((current) => {
      const index = current.findIndex((f) => f.id === id);
      if (index < 0) return current;
      // This frame and anything newer stay; older ones are done
      return current.slice(index).map((f) => (f.id === id ? { ...f, ready: true } : f));
    });
  };

  const width = widths[device];
  const scale = room.width ? Math.min(1, room.width / width) : 1;
  const showing = frames.findLast((f) => f.ready)?.id ?? frames[0].id;

  return (
    <div
      ref={box}
      className={cn(
        "relative min-h-0 w-full flex-1 overflow-hidden bg-card shadow-[0_0_0_1px_var(--border),0_20px_60px_rgb(0_0_0/0.12)]",
        device === "phone" ? "mx-auto max-w-97.5 rounded-t-[26px]" : "rounded-t-xl"
      )}
    >
      {frames.map((frame) => {
        const visible = frame.id === showing;
        return (
          <iframe
            key={frame.id}
            ref={(element) => {
              if (element) refs.current.set(frame.id, element);
              else refs.current.delete(frame.id);
            }}
            src={frame.src}
            title={visible ? "Preview of the store with your changes" : "Loading the next preview"}
            onLoad={() => loaded(frame.id)}
            aria-hidden={!visible}
            tabIndex={visible ? 0 : -1}
            className={cn("absolute left-0 top-0 origin-top-left border-0 bg-background", !visible && "invisible")}
            style={{ width, height: room.height / scale, transform: `scale(${scale})` }}
          />
        );
      })}
    </div>
  );
}
