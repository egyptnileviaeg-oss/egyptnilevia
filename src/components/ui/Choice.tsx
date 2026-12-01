"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import {
  Checkbox as AriaCheckbox,
  CheckboxGroup as AriaCheckboxGroup,
  FieldError,
  Label,
  Radio as AriaRadio,
  RadioGroup as AriaRadioGroup,
  Switch as AriaSwitch,
  Text,
  type CheckboxGroupProps,
  type CheckboxProps,
  type RadioGroupProps,
  type SwitchProps,
} from "react-aria-components";
import { cn } from "@/lib/cn";
import { descriptionClass, errorClass, labelClass } from "./Field";

export function Checkbox({
  children,
  className,
  ...props
}: Omit<CheckboxProps, "children" | "className"> & { children: ReactNode; className?: string }) {
  return (
    <AriaCheckbox
      {...props}
      className={cn(
        "group flex cursor-pointer items-start gap-3 py-1 text-[0.95rem] data-[disabled]:opacity-50",
        className,
      )}
    >
      {({ isSelected, isIndeterminate }) => (
        <>
          <span
            aria-hidden
            className={cn(
              "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[3px] border transition-colors",
              "group-data-[focus-visible]:ring-2 group-data-[focus-visible]:ring-blue-500 group-data-[focus-visible]:ring-offset-2",
              isSelected || isIndeterminate
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-grey-500 bg-white",
              "group-data-[invalid]:border-danger-600",
            )}
          >
            {isSelected && <Check className="size-3.5" strokeWidth={3} />}
            {isIndeterminate && <span className="h-0.5 w-2.5 bg-white" />}
          </span>
          <span>{children}</span>
        </>
      )}
    </AriaCheckbox>
  );
}

export function CheckboxGroup({
  label,
  description,
  errorMessage,
  children,
  className,
  ...props
}: Omit<CheckboxGroupProps, "children" | "className"> & {
  label: string;
  description?: string;
  errorMessage?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <AriaCheckboxGroup {...props} className={cn("flex flex-col", className)}>
      <Label className={labelClass}>{label}</Label>
      <div className="flex flex-col gap-1">{children}</div>
      {description && (
        <Text slot="description" className={descriptionClass}>
          {description}
        </Text>
      )}
      <FieldError className={errorClass}>{errorMessage}</FieldError>
    </AriaCheckboxGroup>
  );
}

export function RadioGroup({
  label,
  description,
  errorMessage,
  options,
  className,
  ...props
}: Omit<RadioGroupProps, "children" | "className"> & {
  label: string;
  description?: string;
  errorMessage?: string;
  options: { id: string; label: string }[];
  className?: string;
}) {
  return (
    <AriaRadioGroup {...props} className={cn("flex flex-col", className)}>
      <Label className={labelClass}>{label}</Label>
      <div className="flex flex-col gap-1">
        {options.map((o) => (
          <AriaRadio
            key={o.id}
            value={o.id}
            className="group flex cursor-pointer items-center gap-3 py-1 text-[0.95rem] data-[disabled]:opacity-50"
          >
            <span
              aria-hidden
              className={cn(
                "flex size-5 items-center justify-center rounded-full border border-grey-500 bg-white transition-colors",
                "group-data-[focus-visible]:ring-2 group-data-[focus-visible]:ring-blue-500 group-data-[focus-visible]:ring-offset-2 group-data-[selected]:border-navy-900",
              )}
            >
              <span className="size-2.5 scale-0 rounded-full bg-navy-900 transition-transform group-data-[selected]:scale-100" />
            </span>
            {o.label}
          </AriaRadio>
        ))}
      </div>
      {description && (
        <Text slot="description" className={descriptionClass}>
          {description}
        </Text>
      )}
      <FieldError className={errorClass}>{errorMessage}</FieldError>
    </AriaRadioGroup>
  );
}

export function Switch({
  children,
  className,
  ...props
}: Omit<SwitchProps, "children" | "className"> & { children: ReactNode; className?: string }) {
  return (
    <AriaSwitch
      {...props}
      className={cn(
        "group flex cursor-pointer items-center gap-3 text-[0.95rem] data-[disabled]:opacity-50",
        className,
      )}
    >
      <span
        aria-hidden
        className="flex h-6 w-11 shrink-0 items-center rounded-full bg-grey-300 px-0.5 transition-colors group-data-[focus-visible]:ring-2 group-data-[focus-visible]:ring-blue-500 group-data-[focus-visible]:ring-offset-2 group-data-[selected]:bg-navy-900"
      >
        <span className="size-5 rounded-full bg-white shadow-sm transition-transform group-data-[selected]:translate-x-5 rtl:group-data-[selected]:-translate-x-5" />
      </span>
      {children}
    </AriaSwitch>
  );
}
