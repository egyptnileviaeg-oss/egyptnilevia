"use client";

import type { ReactNode } from "react";
import {
  FieldError,
  Input,
  Label,
  Text,
  TextArea,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from "react-aria-components";
import { cn } from "@/lib/cn";

export const labelClass = "block text-sm font-medium text-charcoal-900 mb-1.5";
export const descriptionClass = "mt-1.5 text-sm text-grey-500";
export const errorClass = "mt-1.5 text-sm text-danger-600";
export const controlClass =
  "w-full min-h-11 rounded-[var(--radius-control)] border border-grey-300 bg-white px-3.5 py-2.5 text-[0.95rem] text-charcoal-900 " +
  "placeholder:text-grey-500 outline-none transition-colors " +
  "data-[hovered]:border-grey-500 data-[focused]:border-blue-500 data-[focused]:ring-2 data-[focused]:ring-blue-100 " +
  "data-[invalid]:border-danger-600 data-[disabled]:bg-grey-100 data-[disabled]:text-grey-500";

type TextFieldProps = Omit<AriaTextFieldProps, "className"> & {
  label: string;
  description?: ReactNode;
  errorMessage?: string;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  className?: string;
};

/** Labelled text input / textarea with description and validation message wired for screen readers. */
export function TextField({
  label,
  description,
  errorMessage,
  placeholder,
  multiline,
  rows = 4,
  className,
  ...props
}: TextFieldProps) {
  return (
    <AriaTextField {...props} className={cn("flex flex-col", className)}>
      <Label className={labelClass}>{label}</Label>
      {multiline ? (
        <TextArea rows={rows} placeholder={placeholder} className={cn(controlClass, "resize-y")} />
      ) : (
        <Input placeholder={placeholder} className={controlClass} />
      )}
      {description && (
        <Text slot="description" className={descriptionClass}>
          {description}
        </Text>
      )}
      <FieldError className={errorClass}>{errorMessage}</FieldError>
    </AriaTextField>
  );
}
