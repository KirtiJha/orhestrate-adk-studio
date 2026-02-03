"use client";

import { useState, useMemo } from "react";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type SortDirection = "asc" | "desc" | null;

export interface SortConfig<T extends string = string> {
  column: T | null;
  direction: SortDirection;
}

interface SortableHeaderProps<T extends string = string> {
  column: T;
  label: string;
  sortConfig: SortConfig<T>;
  onSort: (column: T) => void;
  className?: string;
}

export function SortableHeader<T extends string = string>({
  column,
  label,
  sortConfig,
  onSort,
  className,
}: SortableHeaderProps<T>) {
  const isActive = sortConfig.column === column;
  const direction = isActive ? sortConfig.direction : null;

  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn(
        "-ml-3 h-8 data-[state=open]:bg-accent font-medium",
        isActive && "text-primary",
        className
      )}
      onClick={() => onSort(column)}
    >
      {label}
      {direction === "asc" ? (
        <ArrowUp className="ml-2 h-3.5 w-3.5" />
      ) : direction === "desc" ? (
        <ArrowDown className="ml-2 h-3.5 w-3.5" />
      ) : (
        <ArrowUpDown className="ml-2 h-3.5 w-3.5 opacity-50" />
      )}
    </Button>
  );
}

// Hook for managing sort state
export function useSortableData<T, K extends string = string>(
  data: T[],
  getValueFn: (item: T, column: K) => string | number | boolean | null | undefined
) {
  const [sortConfig, setSortConfig] = useState<SortConfig<K>>({
    column: null,
    direction: null,
  });

  const handleSort = (column: K) => {
    setSortConfig((current) => {
      if (current.column !== column) {
        return { column, direction: "asc" };
      }
      if (current.direction === "asc") {
        return { column, direction: "desc" };
      }
      return { column: null, direction: null };
    });
  };

  const sortedData = useMemo(() => {
    if (!sortConfig.column || !sortConfig.direction) {
      return data;
    }

    return [...data].sort((a, b) => {
      const aValue = getValueFn(a, sortConfig.column!);
      const bValue = getValueFn(b, sortConfig.column!);

      // Handle null/undefined values
      if (aValue == null && bValue == null) return 0;
      if (aValue == null) return sortConfig.direction === "asc" ? 1 : -1;
      if (bValue == null) return sortConfig.direction === "asc" ? -1 : 1;

      // Compare values
      let comparison = 0;
      if (typeof aValue === "string" && typeof bValue === "string") {
        comparison = aValue.localeCompare(bValue, undefined, {
          sensitivity: "base",
        });
      } else if (typeof aValue === "number" && typeof bValue === "number") {
        comparison = aValue - bValue;
      } else if (typeof aValue === "boolean" && typeof bValue === "boolean") {
        comparison = aValue === bValue ? 0 : aValue ? -1 : 1;
      } else {
        comparison = String(aValue).localeCompare(String(bValue));
      }

      return sortConfig.direction === "desc" ? -comparison : comparison;
    });
  }, [data, sortConfig, getValueFn]);

  return { sortedData, sortConfig, handleSort };
}
