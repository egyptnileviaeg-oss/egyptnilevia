"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from "react-aria-components";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "inverse" | "light" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 font-medium tracking-wide transition-colors duration-150 " +
  "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] " +
  "disabled:cursor-not-allowed data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 select-none whitespace-nowrap";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-navy-900 text-ivory-50 hover:bg-navy-700 data-[hovered]:bg-navy-700 data-[pressed]:bg-navy-950",
  secondary:
    "border border-navy-900 text-navy-900 bg-transparent hover:bg-navy-900 hover:text-ivory-50 data-[hovered]:bg-navy-900 data-[hovered]:text-ivory-50",
  ghost: "text-navy-900 hover:bg-grey-100 data-[hovered]:bg-grey-100",
  inverse:
    "border border-ivory-50/80 text-ivory-50 bg-transparent hover:bg-ivory-50 hover:text-navy-900 data-[hovered]:bg-ivory-50 data-[hovered]:text-navy-900",
  light: "bg-ivory-50 text-navy-900 hover:bg-white data-[hovered]:bg-white data-[pressed]:bg-ivory-100",
  danger: "bg-danger-600 text-white hover:bg-[#93201a] data-[hovered]:bg-[#93201a]",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-sm rounded-[2px]",
  md: "h-11 px-5 text-sm rounded-[2px]",
  lg: "h-13 px-7 text-[0.95rem] rounded-[2px]",
};

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
) {
  return cn(base, variants[variant], sizes[size], className);
}

type ButtonProps = Omit<AriaButtonProps, "className"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
};

/** Action button (React Aria: press events, keyboard, disabled and pending states). */
export function Button({ variant = "primary", size = "md", className, ...props }: ButtonProps) {
  return <AriaButton {...props} className={buttonClasses(variant, size, className)} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize };

/** Navigation styled as a button. Use for CTAs that change page; use Button for actions. */
export function ButtonLink({ variant = "primary", size = "md", className, ...props }: ButtonLinkProps) {
  return <Link {...props} className={buttonClasses(variant, size, className)} />;
}
