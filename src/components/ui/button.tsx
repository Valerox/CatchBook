import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-[10px] font-bold transition " +
  "disabled:cursor-not-allowed disabled:opacity-60 active:translate-y-px whitespace-nowrap";

const variants: Record<Variant, string> = {
  // The lifted navy shadow is the mockups' signature for the primary action.
  primary:
    "bg-navy-600 text-white shadow-[var(--shadow-action)] hover:bg-navy-700",
  secondary:
    "bg-white text-navy-600 border border-line hover:border-line-strong hover:bg-surface-tint",
  ghost: "text-slate-800 hover:bg-surface-tint hover:text-navy-600",
  danger: "bg-[var(--color-danger)] text-white hover:bg-[#8f1e18]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[0.8125rem]",
  md: "h-11 px-4 text-[0.875rem]",
  lg: "h-12 px-6 text-[0.9375rem]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md"): string {
  return `${base} ${variants[variant]} ${sizes[size]}`;
}

interface ButtonProps extends ComponentProps<"button"> {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button {...props} className={`${buttonClass(variant, size)} ${className}`}>
      {children}
    </button>
  );
}

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link {...props} className={`${buttonClass(variant, size)} ${className}`}>
      {children}
    </Link>
  );
}
