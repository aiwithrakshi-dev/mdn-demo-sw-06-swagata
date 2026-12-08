/*
 * Design and developed by "https://www.mydesignnexus.in/"
 * Watermark: "mydesignnexus"
 */
import React from "react";

export function Watermark() {
  return (
    <>
      {/* Subtle non-intrusive page watermark */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-30 pointer-events-none select-none overflow-hidden flex items-center justify-center"
      >
        <span className="text-[4.5rem] sm:text-[6.5rem] font-bold tracking-[0.22em] uppercase -rotate-24 text-[var(--ink)] opacity-[0.028] whitespace-nowrap">
          mydesignnexus
        </span>
      </div>

      {/* Clickable bottom-right attribution badge */}
      <div
        aria-label="Design and developed by https://www.mydesignnexus.in/"
        className="fixed bottom-3 right-3 z-40 select-none pointer-events-auto flex items-center gap-1.5"
      >
        <a
          href="https://wa.me/918861241984"
          target="_blank"
          rel="noopener noreferrer"
          title="Contact us on WhatsApp: +91 8861 241984"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--primary)]/30 bg-[var(--primary)] text-[var(--primary-fg)] text-[11px] font-medium shadow-sm hover:opacity-95 transition-opacity"
        >
          <span>WhatsApp: +91 8861 241984</span>
        </a>
        <a
          href="https://www.mydesignnexus.in/"
          target="_blank"
          rel="noopener noreferrer"
          title='Design and developed by "https://www.mydesignnexus.in/"'
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur-sm text-[11px] text-[var(--ink-2)] hover:text-[var(--primary)] hover:border-[var(--primary)]/40 shadow-sm transition-colors"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)]" />
          <span className="font-semibold tracking-tight text-[var(--ink)]">mydesignnexus</span>
          <span className="hidden sm:inline opacity-80">
            · Design and developed by https://www.mydesignnexus.in/
          </span>
        </a>
      </div>
    </>
  );
}
