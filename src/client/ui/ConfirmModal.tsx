import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Info } from "lucide-react";
import { Button } from "./Button.js";
import { cn } from "../../shared/cn.js";
import { lockBodyScroll } from "../lib/scrollLock.js";

export interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  showCancel?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  variant?: "danger" | "warning" | "info";
  className?: string;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  showCancel = true,
  onConfirm,
  onCancel,
  variant = "danger",
  className,
}: ConfirmModalProps): React.ReactElement | null {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCancelRef = useRef(onCancel);

  // Sync latest onCancel callback in effect to avoid mutating refs during render
  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  // Handle Escape dismissal, complete Tab focus trap, focus restoration, and ref-counted scroll lock
  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const unlockScroll = lockBodyScroll();

    // Move initial focus inside dialog for keyboard/screen-reader accessibility
    const initialFocusable = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    initialFocusable?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancelRef.current();
        return;
      }
      // Keep Tab cycling inside the modal even when focus is on panel or escapes to body
      if (e.key === "Tab" && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        const insidePanel = active ? panelRef.current.contains(active) : false;

        if (!active || !insidePanel || !focusables.includes(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first)?.focus();
          return;
        }
        if (e.shiftKey && active === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      unlockScroll();
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const variantStyles = {
    danger: "text-destructive bg-destructive/10",
    warning: "text-amber-600 dark:text-amber-400 bg-amber-500/10",
    info: "text-blue-600 dark:text-blue-400 bg-blue-500/10",
  };

  const buttonVariants = {
    danger: "destructive" as const,
    warning: "default" as const,
    info: "default" as const,
  };

  const VariantIcon = variant === "info" ? Info : AlertTriangle;

  const content = (
    <div
      data-testid="confirm-modal-backdrop"
      className="bg-background/80 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className={cn(
          "bg-card text-card-foreground border-border w-full max-w-sm overflow-hidden rounded-xl border shadow-lg",
          className,
        )}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <div className="p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className={cn("rounded-full p-2", variantStyles[variant])}>
              <VariantIcon className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 id={titleId} className="text-lg font-semibold tracking-tight">
              {title}
            </h3>
          </div>
          <div id={descriptionId} className="text-muted-foreground mb-6 text-sm leading-relaxed">
            {message}
          </div>
          <div className="flex justify-end gap-3">
            {showCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                {cancelLabel}
              </Button>
            )}
            <Button
              type="button"
              variant={buttonVariants[variant]}
              className={showCancel ? "" : "w-full"}
              // Only invoke onConfirm (do not spuriously fire onCancel on confirmation)
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  // Render via portal in browser to avoid clipping inside transformed/overflow-hidden ancestors
  if (typeof document !== "undefined") {
    return createPortal(content, document.body);
  }
  return content;
}
