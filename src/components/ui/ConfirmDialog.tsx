"use client";

import { useEffect, useRef, useState } from "react";

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

type Listener = (options: ConfirmOptions | null) => void;

let openOptions: ConfirmOptions | null = null;
let resolveCurrent: ((ok: boolean) => void) | null = null;
const listeners = new Set<Listener>();

const emit = () => listeners.forEach((listener) => listener(openOptions));

function close(ok: boolean) {
  const resolve = resolveCurrent;
  resolveCurrent = null;
  openOptions = null;
  emit();
  resolve?.(ok);
}

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  if (resolveCurrent) close(false);
  return new Promise((resolve) => {
    resolveCurrent = resolve;
    openOptions = options;
    emit();
  });
}

export function ConfirmHost() {
  const [options, setOptions] = useState<ConfirmOptions | null>(openOptions);
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    listeners.add(setOptions);
    return () => {
      listeners.delete(setOptions);
    };
  }, []);

  useEffect(() => {
    if (!options) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close(false);
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = panel.querySelectorAll<HTMLElement>(
        "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !panel.contains(active)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previousFocus.current?.focus();
    };
  }, [options]);

  if (!options) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={options.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) close(false);
      }}
    >
      <div ref={panelRef} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <h2 className="text-base font-semibold text-blue-950">
          {options.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-blue-950/80">
          {options.message}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => close(false)}
            className="rounded-2xl border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
          >
            {options.cancelLabel ?? "Hủy"}
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => close(true)}
            className={`rounded-2xl px-4 py-2 text-sm font-semibold text-white ${
              options.danger
                ? "bg-red-600 hover:bg-red-700"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {options.confirmLabel ?? "Xác nhận"}
          </button>
        </div>
      </div>
    </div>
  );
}
