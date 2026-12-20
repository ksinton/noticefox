"use client";
// Full-size letter/notice preview. Auto-opened by the wizard the moment the PDF
// finishes rendering; Esc, the Close button and a backdrop click all dismiss it.
// The PDF is unwatermarked, so Download is a first-class action here.
import { useEffect, useRef } from "react";

export interface PreviewModalProps {
  /** Blob URL of the rendered PDF. Falsy = nothing to show. */
  url: string | null;
  open: boolean;
  onClose: () => void;
  /** Shown in the modal header, e.g. "Your demand letter". */
  title: string;
  /** Suggested filename for the download. */
  filename: string;
}

export default function PreviewModal({ url, open, onClose, title, filename }: PreviewModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";       // don't scroll the page behind
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open || !url) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="preview-modal"
      // mousedown (not click) so a drag that ends on the backdrop doesn't close it
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex bg-ink/70 p-2 backdrop-blur-sm sm:p-6"
    >
      <div className="mx-auto flex h-full w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <p className="truncate text-sm font-bold text-ink">{title}</p>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={url}
              download={filename}
              data-testid="preview-download"
              className="rounded-lg bg-fox px-3 py-1.5 text-sm font-semibold text-white hover:bg-fox-dark"
            >
              Download PDF
            </a>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              data-testid="preview-close"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:border-fox"
            >
              Close
            </button>
          </div>
        </div>
        <iframe src={url} title={`${title} — full size`} className="w-full min-h-0 flex-1 bg-slate-100" />
      </div>
    </div>
  );
}
