"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { trackKeyAction } from "@/lib/tracking";

type Props = {
  articleId: string;
  /** Used for the download file name, e.g. "ia-uk-market-data". */
  headline: string;
};

type Item = { src: string; caption: string };

const MIN_ZOOM = 1;
const MAX_ZOOM = 8;
const IMG_SELECTOR =
  ".article-body img, .article-ia-images img";

function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "article"
  );
}

function clamp(n: number, a: number, b: number) {
  return Math.min(b, Math.max(a, n));
}

/**
 * Full-screen viewer for every chart/image inside an I&A piece. Works by
 * delegation over the rendered article DOM (the body is injected HTML), so no
 * markup changes are needed. Renders only where the article content itself is
 * rendered, so users without access never get anything to open or download.
 */
export function ArticleImageLightbox({ articleId, headline }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [index, setIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const open = index !== null;

  const collect = useCallback((): Item[] => {
    const imgs = Array.from(
      document.querySelectorAll<HTMLImageElement>(IMG_SELECTOR)
    ).filter((i) => i.currentSrc || i.src);
    return imgs.map((img) => {
      const fig = img.closest("figure");
      const cap =
        fig?.querySelector("figcaption")?.textContent?.trim() ||
        img.alt?.trim() ||
        "";
      return { src: img.currentSrc || img.src, caption: cap };
    });
  }, []);

  // Mark images zoomable and wrap them so a hover "Expand" icon can sit top right.
  useEffect(() => {
    const decorate = () => {
      document.querySelectorAll<HTMLImageElement>(IMG_SELECTOR).forEach((img) => {
        if (img.closest("a")) return;
        if (img.parentElement?.classList.contains("ia-zoomable")) return;
        const wrap = document.createElement("span");
        wrap.className = "ia-zoomable";
        wrap.setAttribute("data-ia-zoomable", "1");
        img.parentNode?.insertBefore(wrap, img);
        wrap.appendChild(img);
        const icon = document.createElement("span");
        icon.className = "ia-zoomable-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.innerHTML =
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></svg>';
        wrap.appendChild(icon);
      });
    };
    decorate();
    const mo = new MutationObserver(decorate);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const openAt = useCallback(
    (i: number, list: Item[]) => {
      lastFocus.current = document.activeElement as HTMLElement | null;
      setItems(list);
      setIndex(i);
      resetView();
      trackKeyAction({
        section: "content",
        action: "chart_opened",
        actionDetail: `chart_${i + 1}`,
        targetType: "article",
        targetId: articleId,
      });
    },
    [articleId, resetView]
  );

  // Click delegation on article images.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const img =
        target.tagName === "IMG"
          ? (target as HTMLImageElement)
          : target.closest(".ia-zoomable")?.querySelector("img");
      if (!img || !img.matches(IMG_SELECTOR) || img.closest("a")) return;
      e.preventDefault();
      const list = collect();
      const src = img.currentSrc || img.src;
      const i = Math.max(0, list.findIndex((x) => x.src === src));
      openAt(i, list);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [collect, openAt]);

  const close = useCallback(() => {
    setIndex(null);
    lastFocus.current?.focus?.();
  }, []);

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => {
        if (i === null) return i;
        const n = i + delta;
        return n < 0 || n >= items.length ? i : n;
      });
      resetView();
    },
    [items.length, resetView]
  );

  const setZoomAround = useCallback((next: number) => {
    const z = clamp(next, MIN_ZOOM, MAX_ZOOM);
    setZoom(z);
    if (z === 1) setPan({ x: 0, y: 0 });
  }, []);

  // Keyboard + scroll lock.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "+" || e.key === "=") setZoomAround(zoom * 1.25);
      else if (e.key === "-") setZoomAround(zoom / 1.25);
      else if (e.key === "0") resetView();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close, go, zoom, setZoomAround, resetView]);

  // Wheel zoom (non-passive so the page behind never scrolls).
  useEffect(() => {
    const el = stageRef.current;
    if (!open || !el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom((z) => {
        const n = clamp(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), MIN_ZOOM, MAX_ZOOM);
        if (n === 1) setPan({ x: 0, y: 0 });
        return n;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [open]);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values());
      pinchRef.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
      dragRef.current = null;
    } else {
      dragRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinchRef.current) {
      const [a, b] = Array.from(pointers.current.values());
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      setZoomAround((pinchRef.current.zoom * d) / pinchRef.current.dist);
    } else if (dragRef.current && zoom > 1) {
      const d = dragRef.current;
      setPan({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y });
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchRef.current = null;
    if (pointers.current.size === 0) dragRef.current = null;
  };

  const item = index !== null ? items[index] : null;

  const download = async () => {
    if (!item || busy || index === null) return;
    setBusy(true);
    const name = `ia-${slugify(headline)}-chart-${index + 1}.png`;
    const save = (blob: Blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    };
    try {
      // Re-encode at the image's natural (full) resolution as PNG.
      const res = await fetch(item.src, { mode: "cors" });
      const src = await res.blob();
      const bmp = await createImageBitmap(src);
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      canvas.getContext("2d")?.drawImage(bmp, 0, 0);
      const png = await new Promise<Blob | null>((r) =>
        canvas.toBlob(r, "image/png")
      );
      if (!png) throw new Error("encode failed");
      save(png);
    } catch {
      // Storage without CORS: fall back to the original file.
      const a = document.createElement("a");
      a.href = item.src;
      a.download = name;
      a.target = "_blank";
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      trackKeyAction({
        section: "content",
        action: "chart_downloaded",
        actionDetail: `chart_${index + 1}`,
        targetType: "article",
        targetId: articleId,
      });
      setBusy(false);
    }
  };

  const dialog =
    !open || !item || index === null ? null : (
    <div
      className="ia-lb"
      role="dialog"
      aria-modal="true"
      aria-label="Chart viewer"
    >
      <div className="ia-lb-bar">
        <span className="ia-lb-count">
          {index + 1} of {items.length}
        </span>
        <div className="ia-lb-tools">
          <button type="button" onClick={() => setZoomAround(zoom / 1.25)} aria-label="Zoom out" disabled={zoom <= MIN_ZOOM}>−</button>
          <span className="ia-lb-zoom">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoomAround(zoom * 1.25)} aria-label="Zoom in" disabled={zoom >= MAX_ZOOM}>+</button>
          <button type="button" onClick={resetView} className="ia-lb-text">Reset</button>
          <button type="button" onClick={download} disabled={busy} className="ia-lb-text">
            {busy ? "Preparing…" : "Download PNG"}
          </button>
          <button type="button" onClick={close} aria-label="Close" className="ia-lb-close">✕</button>
        </div>
      </div>

      <div
        ref={stageRef}
        className="ia-lb-stage"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => (zoom > 1 ? resetView() : setZoomAround(2.5))}
        style={{ cursor: zoom > 1 ? "grab" : "default" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.src}
          alt={item.caption}
          draggable={false}
          className="ia-lb-img"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        />
        {index > 0 ? (
          <button type="button" className="ia-lb-nav ia-lb-prev" onClick={() => go(-1)} aria-label="Previous chart">‹</button>
        ) : null}
        {index < items.length - 1 ? (
          <button type="button" className="ia-lb-nav ia-lb-next" onClick={() => go(1)} aria-label="Next chart">›</button>
        ) : null}
      </div>

      {item.caption ? <div className="ia-lb-caption">{item.caption}</div> : null}
    </div>
    );

  return (
    <>
      {dialog}
      <style jsx global>{`
        .ia-lb { position: fixed; inset: 0; z-index: 10000; background: rgba(8,10,18,0.94); display: flex; flex-direction: column; color: #fff; }
        .ia-lb-bar { display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; gap: 12px; }
        .ia-lb-count { font-size: 12px; opacity: 0.8; }
        .ia-lb-tools { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
        .ia-lb-tools button, .ia-lb-nav { background: rgba(255,255,255,0.12); color: #fff; border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; min-width: 30px; height: 30px; font-size: 15px; cursor: pointer; padding: 0 10px; }
        .ia-lb-tools button:hover:not(:disabled), .ia-lb-nav:hover { background: rgba(255,255,255,0.22); }
        .ia-lb-tools button:disabled { opacity: 0.4; cursor: default; }
        .ia-lb-tools .ia-lb-text { font-size: 12px; font-weight: 600; }
        .ia-lb-zoom { font-size: 12px; min-width: 44px; text-align: center; }
        .ia-lb-stage { position: relative; flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; touch-action: none; user-select: none; }
        .ia-lb-img { max-width: min(72vw, 1100px); max-height: 72%; object-fit: contain; transform-origin: center; will-change: transform; background: #fff; border-radius: 4px; }
        .ia-lb-nav { position: absolute; top: 50%; transform: translateY(-50%); width: 36px; height: 46px; font-size: 24px; line-height: 1; }
        .ia-lb-prev { left: 12px; } .ia-lb-next { right: 12px; }
        .ia-lb-caption { text-align: center; padding: 8px 16px 14px; font-size: 12px; opacity: 0.9; }
        .ia-zoomable { position: relative; display: block; width: fit-content; max-width: 100%; margin: 0 auto; cursor: zoom-in; }
        .ia-zoomable > img { margin: 0 auto !important; }
        .ia-zoomable-icon { position: absolute; top: 8px; right: 8px; width: 28px; height: 28px; border-radius: 6px; background: rgba(10,14,26,0.72); color: #fff; display: flex; align-items: center; justify-content: center; opacity: 0; transition: opacity 0.15s; pointer-events: none; }
        .ia-zoomable:hover .ia-zoomable-icon, .ia-zoomable:focus-within .ia-zoomable-icon { opacity: 1; }
        @media (hover: none) { .ia-zoomable-icon { opacity: 1; } }
      `}</style>
    </>
  );
}
