"use client";

import { Check, ChevronDown } from "lucide-react";
import type { Key } from "react-aria-components";
import {
  Button,
  ComboBox as AriaComboBox,
  FieldError,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectValue,
  Text,
} from "react-aria-components";
import { cn } from "@/lib/cn";
import { controlClass, descriptionClass, errorClass, labelClass } from "./Field";

export type Option = { id: string; label: string; disabled?: boolean };

const popoverClass =
  "min-w-[var(--trigger-width)] max-h-72 overflow-auto rounded-[var(--radius-control)] border border-grey-200 bg-white p-1 shadow-lg";
const itemClass =
  "flex cursor-default items-center justify-between gap-3 rounded-[4px] px-3 py-2 text-[0.95rem] text-charcoal-900 outline-none " +
  "data-[focused]:bg-blue-100 data-[selected]:font-medium data-[disabled]:text-grey-500";

function Items({ options }: { options: Option[] }) {
  return (
    <ListBox items={options} className="outline-none">
      {(o) => (
        <ListBoxItem id={o.id} textValue={o.label} isDisabled={o.disabled} className={itemClass}>
          {({ isSelected }) => (
            <>
              <span>{o.label}</span>
              {isSelected && <Check aria-hidden className="size-4 text-navy-900" />}
            </>
          )}
        </ListBoxItem>
      )}
    </ListBox>
  );
}

type CommonProps = {
  label: string;
  options: Option[];
  description?: string;
  errorMessage?: string;
  placeholder?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  isInvalid?: boolean;
  name?: string;
  className?: string;
};

export function Select({
  label,
  options,
  description,
  errorMessage,
  placeholder,
  className,
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  ...rest
}: CommonProps & {
  selectedKey?: Key | null;
  defaultSelectedKey?: Key;
  onSelectionChange?: (key: Key | null) => void;
}) {
  return (
    <AriaSelect
      {...rest}
      placeholder={placeholder}
      selectedKey={selectedKey}
      defaultSelectedKey={defaultSelectedKey}
      onSelectionChange={onSelectionChange}
      className={cn("flex flex-col", className)}
    >
      <Label className={labelClass}>{label}</Label>
      <Button className={cn(controlClass, "flex items-center justify-between text-start")}>
        <SelectValue className="truncate data-[placeholder]:text-grey-500" />
        <ChevronDown aria-hidden className="size-4 shrink-0 text-grey-500" />
      </Button>
      {description && (
        <Text slot="description" className={descriptionClass}>
          {description}
        </Text>
      )}
      <FieldError className={errorClass}>{errorMessage}</FieldError>
      <Popover className={popoverClass}>
        <Items options={options} />
      </Popover>
    </AriaSelect>
  );
}

/** Searchable select (type-ahead filtering). */
export function ComboBox({
  label,
  options,
  description,
  errorMessage,
  placeholder,
  className,
  selectedKey,
  onSelectionChange,
  ...rest
}: CommonProps & { selectedKey?: Key | null; onSelectionChange?: (key: Key | null) => void }) {
  return (
    <AriaComboBox
      {...rest}
      selectedKey={selectedKey}
      onSelectionChange={onSelectionChange}
      className={cn("flex flex-col", className)}
      menuTrigger="focus"
    >
      <Label className={labelClass}>{label}</Label>
      <div className="relative">
        <Input placeholder={placeholder} className={cn(controlClass, "pe-10")} />
        <Button className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-grey-500 outline-none">
          <ChevronDown aria-hidden className="size-4" />
        </Button>
      </div>
      {description && (
        <Text slot="description" className={descriptionClass}>
          {description}
        </Text>
      )}
      <FieldError className={errorClass}>{errorMessage}</FieldError>
      <Popover className={popoverClass}>
        <Items options={options} />
      </Popover>
    </AriaComboBox>
  );
}
