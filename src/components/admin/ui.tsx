"use client";
/**
 * Small, shared admin building blocks: field styles, the confirm dialog that
 * stands between a parent and "Delete", a status toast, and the white editor
 * panels. Kept together because every admin screen uses all of them.
 */
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PlasticButton } from "@/components/ui/plastic";

export const fieldClass =
  "w-full min-h-12 rounded-[14px] border-2 border-line bg-white px-3.5 text-[17px] font-bold text-ink transition-colors placeholder:font-semibold placeholder:text-soft-ink hover:border-[#AEB3D8] focus:border-select focus:outline-none disabled:cursor-not-allowed disabled:bg-well disabled:text-soft-ink";
export const labelClass = "text-[13px] font-extrabold text-soft-ink";
export const wellClass = "flex flex-col gap-3 rounded-[18px] bg-well p-3.5";

/** A labelled control. `children` receives the id to put on the input. */
export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  className?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className ?? ""}`}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children(id)}
      {hint && (
        <p className="m-0 text-[13px] font-semibold text-soft-ink">{hint}</p>
      )}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rise m-0 rounded-xl bg-[#FDF1EF] px-3.5 py-2.5 text-[15px] font-bold text-danger"
    >
      {message}
    </p>
  );
}

export function EditorPanel({
  children,
  className,
  ...rest
}: React.ComponentProps<"section">) {
  return (
    <section
      className={`flex min-w-0 flex-col gap-4 rounded-[24px] bg-white p-5 shadow-[0_2px_0_rgba(27,31,75,0.04)] md:p-6 ${className ?? ""}`}
      {...rest}
    >
      {children}
    </section>
  );
}

export function PanelTitle({
  children,
  id,
}: {
  children: ReactNode;
  id?: string;
}) {
  return (
    <h2
      id={id}
      className="m-0 font-display text-[26px] leading-tight font-extrabold"
    >
      {children}
    </h2>
  );
}

/**
 * Modals render into <body>: an animated ancestor keeps a CSS transform,
 * and a transformed ancestor would trap `position: fixed` inside itself.
 * Only ever opened by a tap, so `document` always exists here.
 */
export function Modal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}

type ConfirmProps = {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** A modal "are you sure?". Escape or the backdrop cancels; focus starts on the safe choice. */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  pending = false,
  onConfirm,
  onCancel,
}: ConfirmProps) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <Modal>
      <div className="fixed inset-0 z-50 grid place-items-center p-4 pt-[calc(16px+var(--safe-top))] pb-[calc(16px+var(--safe-bottom))]">
        <button
          type="button"
          aria-label="Cancel"
          tabIndex={-1}
          onClick={onCancel}
          className="absolute inset-0 bg-ink/45"
        />
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="rise relative flex w-[min(100%,440px)] flex-col gap-3 rounded-[24px] bg-white p-6 shadow-[0_20px_50px_rgba(27,31,75,0.35)]"
        >
          <h2
            id={titleId}
            className="m-0 font-display text-[24px] leading-tight font-extrabold"
          >
            {title}
          </h2>
          <div className="text-[16px] font-semibold text-soft-ink">{body}</div>
          <div className="mt-2 flex flex-wrap justify-end gap-2.5">
            <PlasticButton
              ref={cancelRef}
              tone="ghost"
              size="sm"
              onClick={onCancel}
              disabled={pending}
            >
              Keep it
            </PlasticButton>
            <PlasticButton
              tone="danger"
              size="sm"
              onClick={onConfirm}
              disabled={pending}
            >
              {confirmLabel}
            </PlasticButton>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export type ToastMessage = { tone: "done" | "error"; text: string };

export function AdminToast({
  toast,
  onDismiss,
}: {
  toast: ToastMessage;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, 4000);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);
  return (
    <div
      role="status"
      className={`toast-in fixed bottom-6 left-1/2 z-40 flex w-[min(92vw,440px)] -translate-x-1/2 items-center gap-4 rounded-2xl px-5 py-3.5 text-[16px] font-extrabold text-white shadow-[0_12px_30px_rgba(27,31,75,0.3)] ${
        toast.tone === "error" ? "bg-danger" : "bg-ink"
      }`}
    >
      <span className="grow">{toast.text}</span>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="rounded-lg px-2 py-1 text-white/70 hover:text-white"
      >
        ✕
      </button>
    </div>
  );
}
