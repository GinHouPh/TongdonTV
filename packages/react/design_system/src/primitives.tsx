"use client";

import {
  Fragment,
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type JSX,
  type ReactNode,
} from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  hint?: string | undefined;
}

export function Button({
  variant = "primary",
  loading = false,
  hint,
  disabled,
  title,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps): JSX.Element {
  const resolvedHint = hint ?? title;
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      title={title ?? hint}
      data-hint={resolvedHint}
      className={`td-btn td-btn--${variant}${className ? ` ${className}` : ""}`}
      {...rest}
    >
      {loading ? "Working..." : children}
    </button>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | undefined;
}

export function Input({
  label,
  error,
  id,
  className,
  ...rest
}: InputProps): JSX.Element {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className="td-field">
      <label className="td-label" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : undefined}
        className={`td-input${className ? ` ${className}` : ""}`}
        {...rest}
      />
      {error ? (
        <p id={errorId} role="alert" className="td-field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export type CardVariant = "key" | "edge";

export interface CardProps {
  title?: string;
  variant?: CardVariant;
  children: ReactNode;
  className?: string;
}

export function Card({ title, variant = "key", children, className }: CardProps): JSX.Element {
  const variantClass = variant === "edge" ? " td-card--edge" : "";
  return (
    <section className={`td-card${variantClass}${className ? ` ${className}` : ""}`}>
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  );
}

export type BadgeTone = "neutral" | "coral" | "info" | "success";

export interface BadgeTagProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function BadgeTag({ tone = "neutral", children, className }: BadgeTagProps): JSX.Element {
  const toneClass = tone === "neutral" ? "" : ` td-badge--${tone}`;
  return <span className={`td-badge${toneClass}${className ? ` ${className}` : ""}`}>{children}</span>;
}

export interface CircularIconContainerProps {
  label?: string;
  children: ReactNode;
  className?: string;
}

export function CircularIconContainer({
  label,
  children,
  className,
}: CircularIconContainerProps): JSX.Element {
  return (
    <span
      className={`td-icon-circle${className ? ` ${className}` : ""}`}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      {children}
    </span>
  );
}

export interface FooterMetaStripProps {
  items: string[];
  className?: string;
}

export function FooterMetaStrip({ items, className }: FooterMetaStripProps): JSX.Element {
  return (
    <div className={`td-meta-strip${className ? ` ${className}` : ""}`}>
      {items.map((item, idx) => (
        <Fragment key={`${item}-${idx}`}>
          {idx > 0 ? (
            <span className="td-meta-strip__sep" aria-hidden="true">
              |
            </span>
          ) : null}
          <span>{item}</span>
        </Fragment>
      ))}
    </div>
  );
}

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ open, title, onClose, children }: ModalProps): JSX.Element | null {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="td-modal-backdrop" role="presentation">
      <div className="td-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 id={titleId}>{title}</h2>
          <Button variant="ghost" onClick={onClose} aria-label={`Close ${title}`}>
            Close
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export interface SkeletonProps {
  height?: number;
  width?: string | number;
  label?: string;
}

export function Skeleton({
  height = 20,
  width = "100%",
  label = "Loading content",
}: SkeletonProps): JSX.Element {
  return (
    <div
      className="td-skeleton"
      role="status"
      aria-label={label}
      style={{ height, width }}
    />
  );
}

export interface ToastProps {
  tone: "info" | "success" | "warning" | "danger";
  message: string;
}

export function Toast({ tone, message }: ToastProps): JSX.Element {
  const role = tone === "danger" || tone === "warning" ? "alert" : "status";
  return (
    <div role={role} data-tone={tone} className={`td-toast td-toast--${tone}`}>
      {message}
    </div>
  );
}
