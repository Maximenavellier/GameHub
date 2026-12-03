"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "success" | "danger";
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}

export function TactileButton({
  variant = "primary",
  size = "md",
  className = "",
  disabled,
  children,
  ...props
}: TactileButtonProps) {
  const sizeClass =
    size === "sm"
      ? "px-3 py-1.5 text-sm min-h-[36px]"
      : size === "lg"
        ? "px-6 py-3 text-base min-h-[48px]"
        : "px-4 py-2 text-sm min-h-[42px]";

  const variantClass =
    variant === "primary"
      ? "bg-[var(--accent-primary)] text-white border-2 border-[var(--border-strong)] shadow-[0_3px_0_0_var(--accent-primary-shadow)] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--accent-primary-shadow)]"
      : variant === "secondary"
        ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border-2 border-[var(--border-strong)] shadow-[0_3px_0_0_var(--border-strong)] hover:bg-[var(--bg-subtle)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-strong)]"
        : variant === "success"
          ? "bg-[var(--state-success)] text-white border-2 border-[var(--border-strong)] shadow-[0_3px_0_0_var(--state-success-shadow)] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--state-success-shadow)]"
          : variant === "danger"
            ? "bg-[var(--state-error)] text-white border-2 border-[var(--border-strong)] shadow-[0_3px_0_0_#7F1D1D] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_1px_0_0_#7F1D1D]"
            : "bg-transparent text-[var(--ink-secondary)] border border-transparent hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]";

  return (
    <button
      type="button"
      disabled={disabled}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-display font-semibold transition-all duration-100 select-none disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0 ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
