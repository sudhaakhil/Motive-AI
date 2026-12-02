"use client";

import { useFormStatus } from "react-dom";
import { useState, type ReactNode } from "react";
import { Button, Spinner } from "@/components/ui";

/** Submit button that shows a spinner while its parent <form> action is pending. */
export function SubmitButton({
  children,
  pendingText = "Saving…",
  variant = "primary",
  className,
  disabled,
}: {
  children: ReactNode;
  pendingText?: string;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} disabled={pending || disabled} className={className} aria-busy={pending}>
      {pending ? (
        <>
          <Spinner /> {pendingText}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

/** Button that asks for confirmation (accessible dialog) before submitting its form. */
export function ConfirmSubmit({
  label,
  title,
  description,
  confirmLabel = "Delete",
}: {
  label: ReactNode;
  title: string;
  description: string;
  confirmLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const { pending } = useFormStatus();
  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {label}
      </Button>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-4 backdrop-blur-sm sm:items-center"
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        >
          <div className="w-full max-w-md rounded-2xl border border-white/20 bg-black p-6">
            <h2 id="confirm-title" className="text-lg font-semibold">
              {title}
            </h2>
            <p className="mt-2 text-sm text-white/60">{description}</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} autoFocus>
                Cancel
              </Button>
              <Button type="submit" variant="danger" disabled={pending}>
                {pending ? <Spinner /> : null} {confirmLabel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
