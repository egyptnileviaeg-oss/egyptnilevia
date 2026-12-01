"use client";

import { ChevronLeft, ChevronRight, CalendarDays, Minus, Plus } from "lucide-react";
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DatePicker as AriaDatePicker,
  DateSegment,
  Dialog,
  FieldError,
  Group,
  Heading,
  Input,
  Label,
  NumberField as AriaNumberField,
  Popover,
  Text,
  type DatePickerProps,
  type DateValue,
  type NumberFieldProps,
} from "react-aria-components";
import { Suspense } from "react";
import { cn } from "@/lib/cn";
import { descriptionClass, errorClass, labelClass } from "./Field";

const groupClass =
  "flex min-h-11 w-full items-center rounded-[var(--radius-control)] border border-grey-300 bg-white text-[0.95rem] " +
  "data-[hovered]:border-grey-500 data-[focus-within]:border-blue-500 data-[focus-within]:ring-2 data-[focus-within]:ring-blue-100 data-[invalid]:border-danger-600";

/**
 * Locale-aware date picker (calendar systems, first day of week and RTL follow the I18nProvider locale).
 * Values are calendar dates (no time zone); times are always interpreted in Africa/Cairo by the server.
 */
type DatePickerFieldProps<T extends DateValue> = Omit<DatePickerProps<T>, "className"> & {
  label: string;
  description?: string;
  errorMessage?: string;
  className?: string;
};

export function DatePicker<T extends DateValue>(props: DatePickerFieldProps<T>) {
  // The calendar reads "today" while rendering; the Suspense boundary lets Next.js defer that to request
  // time instead of freezing a build-time date into the prerendered HTML.
  return (
    <Suspense fallback={<div aria-hidden className={cn("h-[4.5rem]", props.className)} />}>
      <DatePickerInner {...props} />
    </Suspense>
  );
}

function DatePickerInner<T extends DateValue>({
  label,
  description,
  errorMessage,
  className,
  ...props
}: DatePickerFieldProps<T>) {
  return (
    <AriaDatePicker {...props} className={cn("flex flex-col", className)}>
      <Label className={labelClass}>{label}</Label>
      <Group className={groupClass}>
        <DateInput className="flex flex-1 px-3.5 py-2.5">
          {(segment) => (
            <DateSegment
              segment={segment}
              className="rounded-[2px] px-0.5 tabular-nums outline-none data-[focused]:bg-navy-900 data-[focused]:text-white data-[placeholder]:text-grey-500"
            />
          )}
        </DateInput>
        <Button className="flex h-11 w-11 items-center justify-center border-s border-grey-200 text-navy-900 outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500">
          <CalendarDays aria-hidden className="size-4" />
        </Button>
      </Group>
      {description && (
        <Text slot="description" className={descriptionClass}>
          {description}
        </Text>
      )}
      <FieldError className={errorClass}>{errorMessage}</FieldError>
      <Popover className="rounded-[var(--radius-control)] border border-grey-200 bg-white p-4 shadow-lg">
        <Dialog className="outline-none">
          <Calendar>
            <header className="mb-3 flex items-center justify-between">
              <Button
                slot="previous"
                className="flex size-9 items-center justify-center rounded-full outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[hovered]:bg-grey-100"
              >
                <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
              </Button>
              <Heading className="font-medium text-navy-900" />
              <Button
                slot="next"
                className="flex size-9 items-center justify-center rounded-full outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[hovered]:bg-grey-100"
              >
                <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
              </Button>
            </header>
            <CalendarGrid className="border-separate border-spacing-1 text-sm">
              {(date) => (
                <CalendarCell
                  date={date}
                  className="flex size-9 cursor-default items-center justify-center rounded-full tabular-nums outline-none data-[disabled]:text-grey-300 data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[hovered]:bg-grey-100 data-[outside-month]:hidden data-[selected]:bg-navy-900 data-[selected]:text-white data-[unavailable]:text-grey-300 data-[unavailable]:line-through"
                />
              )}
            </CalendarGrid>
          </Calendar>
        </Dialog>
      </Popover>
    </AriaDatePicker>
  );
}

/** Number stepper (e.g. participants). Enforces min/max and formats numbers per locale. */
export function NumberField({
  label,
  description,
  errorMessage,
  className,
  ...props
}: Omit<NumberFieldProps, "className"> & {
  label: string;
  description?: string;
  errorMessage?: string;
  className?: string;
}) {
  const stepBtn =
    "flex h-11 w-11 items-center justify-center text-navy-900 outline-none data-[disabled]:text-grey-300 data-[hovered]:bg-grey-100 data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500";
  return (
    <AriaNumberField {...props} className={cn("flex flex-col", className)}>
      <Label className={labelClass}>{label}</Label>
      <Group className={cn(groupClass, "w-auto max-w-44 overflow-hidden")}>
        <Button slot="decrement" className={cn(stepBtn, "border-e border-grey-200")}>
          <Minus aria-hidden className="size-4" />
        </Button>
        <Input className="w-full min-w-0 bg-transparent px-2 text-center tabular-nums outline-none" />
        <Button slot="increment" className={cn(stepBtn, "border-s border-grey-200")}>
          <Plus aria-hidden className="size-4" />
        </Button>
      </Group>
      {description && (
        <Text slot="description" className={descriptionClass}>
          {description}
        </Text>
      )}
      <FieldError className={errorClass}>{errorMessage}</FieldError>
    </AriaNumberField>
  );
}
