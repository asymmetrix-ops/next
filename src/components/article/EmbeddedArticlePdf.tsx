"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** PDF user-space scale used for rendering canvases (higher = sharper). */
const PDF_RENDER_SCALE = 1.5;

type EmbeddedArticlePdfProps = {
  url: string;
  title?: string;
  /** When set, shows a "Download PDF" button overlaid inside the viewer. */
  downloadHref?: string;
  downloadName?: string;
};

export function EmbeddedArticlePdf({
  url,
  title,
  downloadHref,
  downloadName,
}: EmbeddedArticlePdfProps) {
  const pagesRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<HTMLDivElement[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [errorMessage, setErrorMessage] = useState("");
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  /** 1 = a whole page fits the viewer (the default view). */
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;

  /** Canvas width (px) at zoom 1, i.e. fit-page, and at fit-to-width. */
  const measure = useCallback(() => {
    const mount = pagesRef.current;
    const canvas = mount?.querySelector("canvas");
    if (!mount || !canvas || !canvas.width || !canvas.height) return null;
    const aspect = canvas.width / canvas.height;
    const availW = Math.max(100, mount.clientWidth - 32);
    const availH = Math.max(100, mount.clientHeight - 32);
    const fitPageW = Math.min(availW, availH * aspect);
    return { fitPageW, fitWidthZoom: availW / fitPageW };
  }, []);

  const applyZoom = useCallback(
    (next: number) => {
      const mount = pagesRef.current;
      const m = measure();
      if (!mount || !m) return;
      const z = Math.min(5, Math.max(0.5, next));
      const prevHeight = mount.scrollHeight || 1;
      const ratio = mount.scrollTop / prevHeight;
      setZoom(z);
      requestAnimationFrame(() => {
        mount.scrollTop = ratio * mount.scrollHeight;
      });
    },
    [measure]
  );
  const applyZoomRef = useRef(applyZoom);
  applyZoomRef.current = applyZoom;

  const fitToWidth = useCallback(() => {
    const m = measure();
    if (m) applyZoom(m.fitWidthZoom);
  }, [measure, applyZoom]);

  // Ctrl/Cmd + wheel and two-finger pinch zoom the document only. Both
  // listeners are non-passive so the browser never zooms the whole page.
  useEffect(() => {
    const mount = pagesRef.current;
    if (!mount) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      applyZoomRef.current(zoomRef.current * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    };
    let pinch: { dist: number; zoom: number } | null = null;
    const dist = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinch = { dist: dist(e.touches), zoom: zoomRef.current };
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinch) {
        e.preventDefault();
        applyZoomRef.current((pinch.zoom * dist(e.touches)) / pinch.dist);
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
    };
    mount.addEventListener("wheel", onWheel, { passive: false });
    mount.addEventListener("touchstart", onTouchStart, { passive: true });
    mount.addEventListener("touchmove", onTouchMove, { passive: false });
    mount.addEventListener("touchend", onTouchEnd);
    return () => {
      mount.removeEventListener("wheel", onWheel);
      mount.removeEventListener("touchstart", onTouchStart);
      mount.removeEventListener("touchmove", onTouchMove);
      mount.removeEventListener("touchend", onTouchEnd);
    };
  }, []);

  // Apply the zoom to every rendered page (pages are appended over time).
  useEffect(() => {
    const mount = pagesRef.current;
    const m = measure();
    if (!mount || !m) return;
    const zoomed = Math.abs(zoom - 1) > 0.001;
    mount.classList.toggle("article-pdf-zoomed", zoomed);
    mount.querySelectorAll<HTMLCanvasElement>("canvas").forEach((c) => {
      c.style.width = zoomed ? `${m.fitPageW * zoom}px` : "";
    });
  }, [zoom, status, pageCount, measure]);

  useEffect(() => {
    const mount = pagesRef.current;
    if (!mount || !url) return;

    let cancelled = false;
    slideRefs.current = [];

    const renderPdf = async () => {
      setStatus("loading");
      setErrorMessage("");
      setPageCount(0);
      setCurrentPage(1);
      mount.replaceChildren();

      try {
        const pdfjs = await import("pdfjs-dist");
        // Self-hosted, same-origin worker (copied to /public by
        // scripts/copy-pdf-worker.js) instead of pulling it from a CDN —
        // avoids an unnecessary cross-origin blob-URL wrapper.
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        // Route the actual document fetch through our own origin instead of
        // hitting the Xano vault / GCS URL directly from the browser. pdf.js
        // issues cross-origin Range-request fetches, and the vault URL
        // 302-redirects to storage.googleapis.com — WebKit reports that
        // redirected request's Origin as "null" in Safari, which GCS's CORS
        // config rejects. Proxying server-side makes it a same-origin
        // request and sidesteps the issue entirely.
        const token = localStorage.getItem("asymmetrix_auth_token");
        const proxiedUrl = `/api/article/pdf-proxy?url=${encodeURIComponent(url)}`;
        const loadingTask = pdfjs.getDocument({
          url: proxiedUrl,
          httpHeaders: token
            ? { Authorization: `Bearer ${token}` }
            : undefined,
          withCredentials: false,
        });
        const doc = await loadingTask.promise;

        if (cancelled) return;
        setPageCount(doc.numPages);

        for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
          if (cancelled) return;

          const page = await doc.getPage(pageNum);
          const viewport = page.getViewport({ scale: PDF_RENDER_SCALE });
          const canvas = document.createElement("canvas");
          canvas.setAttribute("role", "img");
          canvas.setAttribute(
            "aria-label",
            `${title || "Document"} — page ${pageNum} of ${doc.numPages}`
          );

          const context = canvas.getContext("2d");
          if (!context) continue;

          const outputScale = window.devicePixelRatio || 1;
          canvas.width = Math.floor(viewport.width * outputScale);
          canvas.height = Math.floor(viewport.height * outputScale);
          canvas.className = "article-pdf-embed-canvas";

          const transform =
            outputScale !== 1
              ? [outputScale, 0, 0, outputScale, 0, 0]
              : undefined;

          await page.render({
            canvasContext: context,
            viewport,
            transform,
          }).promise;

          const slide = document.createElement("div");
          slide.className = "article-pdf-embed-slide";
          slide.appendChild(canvas);
          mount.appendChild(slide);
          slideRefs.current.push(slide);
        }

        if (!cancelled) setStatus("ready");
      } catch (err) {
        if (!cancelled) {
          setStatus("error");
          setErrorMessage(
            err instanceof Error ? err.message : "Failed to load document"
          );
        }
      }
    };

    void renderPdf();

    return () => {
      cancelled = true;
    };
  }, [url, title]);

  // Track which slide is centered in the viewport to update the page counter.
  useEffect(() => {
    const mount = pagesRef.current;
    if (!mount || status !== "ready") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const idx = slideRefs.current.indexOf(visible.target as HTMLDivElement);
        if (idx !== -1) setCurrentPage(idx + 1);
      },
      { root: mount, threshold: [0.5, 0.75, 1] }
    );

    slideRefs.current.forEach((slide) => observer.observe(slide));
    return () => observer.disconnect();
  }, [status, pageCount]);

  const goToPage = useCallback((pageNum: number) => {
    const slide = slideRefs.current[pageNum - 1];
    slide?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const goPrev = useCallback(() => {
    goToPage(Math.max(1, currentPage - 1));
  }, [currentPage, goToPage]);

  const goNext = useCallback(() => {
    goToPage(Math.min(pageCount, currentPage + 1));
  }, [currentPage, pageCount, goToPage]);

  return (
    <div
      className="article-pdf-embed"
      aria-label={title || "Document"}
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
    >
      {status === "loading" ? (
        <p className="article-pdf-embed-status">Loading document…</p>
      ) : null}
      {status === "error" ? (
        <p className="article-pdf-embed-error">{errorMessage}</p>
      ) : null}

      <div className="article-pdf-embed-viewport">
        {downloadHref ? (
          <a
            href={downloadHref}
            download={downloadName || true}
            className="article-pdf-embed-download"
            aria-label="Download PDF"
            title="Download PDF"
            onClick={(event) => event.stopPropagation()}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v12" />
              <path d="m7 10 5 5 5-5" />
              <path d="M5 21h14" />
            </svg>
            Download PDF
          </a>
        ) : null}
        {status === "ready" ? (
          <div className="article-pdf-zoombar" role="group" aria-label="Zoom">
            <button type="button" onClick={() => applyZoom(zoom / 1.25)} aria-label="Zoom out" disabled={zoom <= 0.5}>−</button>
            <span className="article-pdf-zoomlevel">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => applyZoom(zoom * 1.25)} aria-label="Zoom in" disabled={zoom >= 5}>+</button>
            <button type="button" onClick={fitToWidth} className="article-pdf-zoomfit">Fit to width</button>
          </div>
        ) : null}
        <div ref={pagesRef} className="article-pdf-embed-pages" />

        {status === "ready" && pageCount > 1 ? (
          <>
            <button
              type="button"
              className="article-pdf-embed-nav article-pdf-embed-nav-up"
              onClick={goPrev}
              disabled={currentPage <= 1}
              aria-label="Previous page"
            >
              ▲
            </button>
            <button
              type="button"
              className="article-pdf-embed-nav article-pdf-embed-nav-down"
              onClick={goNext}
              disabled={currentPage >= pageCount}
              aria-label="Next page"
            >
              ▼
            </button>
            <div className="article-pdf-embed-counter">
              {currentPage} / {pageCount}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
