"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import type { ReactNode } from "react";
import { Cell, Column, Row, Table, TableBody, TableHeader, type SortDescriptor } from "react-aria-components";
import { cn } from "@/lib/cn";

export type DataColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortable?: boolean;
  isRowHeader?: boolean;
  align?: "start" | "end";
};

/**
 * Accessible data table (keyboard grid navigation, sortable headers, optional row selection).
 * Sorting is controlled by the caller so it can run on the server for large datasets.
 */
export function DataTable<T extends { id: string }>({
  label,
  columns,
  rows,
  sortDescriptor,
  onSortChange,
  emptyState,
  selectionMode = "none",
  onRowAction,
}: {
  label: string;
  columns: DataColumn<T>[];
  rows: T[];
  sortDescriptor?: SortDescriptor;
  onSortChange?: (d: SortDescriptor) => void;
  emptyState: ReactNode;
  selectionMode?: "none" | "single" | "multiple";
  onRowAction?: (id: string) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-[6px] border border-grey-200 bg-white">
      <Table
        aria-label={label}
        sortDescriptor={sortDescriptor}
        onSortChange={onSortChange}
        selectionMode={selectionMode}
        onRowAction={onRowAction ? (key) => onRowAction(String(key)) : undefined}
        className="w-full border-collapse text-sm"
      >
        <TableHeader className="sticky top-0 z-10 bg-grey-50">
          {columns.map((c) => (
            <Column
              key={c.id}
              id={c.id}
              isRowHeader={c.isRowHeader}
              allowsSorting={c.sortable}
              className={cn(
                "border-b border-grey-200 px-4 py-3 text-xs font-semibold tracking-wide text-grey-500 uppercase outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[focus-visible]:ring-inset",
                c.align === "end" ? "text-end" : "text-start",
                c.sortable && "cursor-pointer data-[hovered]:text-navy-900",
              )}
            >
              {({ sortDirection }) => (
                <span
                  className={cn("inline-flex items-center gap-1", c.align === "end" && "flex-row-reverse")}
                >
                  {c.header}
                  {sortDirection === "ascending" && <ArrowUp aria-hidden className="size-3.5" />}
                  {sortDirection === "descending" && <ArrowDown aria-hidden className="size-3.5" />}
                </span>
              )}
            </Column>
          ))}
        </TableHeader>
        <TableBody items={rows} renderEmptyState={() => emptyState}>
          {(row) => (
            <Row
              id={row.id}
              className="border-b border-grey-200 outline-none last:border-0 data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[focus-visible]:ring-inset data-[hovered]:bg-grey-50 data-[selected]:bg-blue-100"
            >
              {columns.map((c) => (
                <Cell
                  key={c.id}
                  className={cn(
                    "px-4 py-3 text-charcoal-900 outline-none",
                    c.align === "end" ? "text-end tabular-nums" : "text-start",
                  )}
                >
                  {c.cell(row)}
                </Cell>
              ))}
            </Row>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
