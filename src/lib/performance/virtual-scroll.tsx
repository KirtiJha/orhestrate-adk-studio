/**
 * Virtual Scrolling Component
 * 
 * Efficiently renders large lists by only rendering visible items.
 * Significantly improves performance for lists with 100+ items.
 */

'use client';

import React, { useRef, useState, useCallback, useMemo } from 'react';
import { cn } from '@/lib/utils';

interface VirtualListProps<T> {
  /** Array of items to render */
  items: T[];
  /** Height of each item in pixels */
  itemHeight: number;
  /** Total height of the container */
  containerHeight: number;
  /** Number of items to render above/below visible area (default: 3) */
  overscan?: number;
  /** Render function for each item */
  renderItem: (item: T, index: number) => React.ReactNode;
  /** Key extractor for each item */
  getKey: (item: T, index: number) => string | number;
  /** Optional className for the container */
  className?: string;
  /** Optional className for the inner wrapper */
  innerClassName?: string;
  /** Callback when scroll position changes */
  onScroll?: (scrollTop: number) => void;
  /** Optional loading state */
  isLoading?: boolean;
  /** Optional empty state renderer */
  renderEmpty?: () => React.ReactNode;
  /** Optional loading state renderer */
  renderLoading?: () => React.ReactNode;
}

interface VirtualGridProps<T> {
  /** Array of items to render */
  items: T[];
  /** Number of columns */
  columns: number;
  /** Height of each row in pixels */
  rowHeight: number;
  /** Gap between items in pixels */
  gap?: number;
  /** Total height of the container */
  containerHeight: number;
  /** Number of rows to render above/below visible area (default: 2) */
  overscan?: number;
  /** Render function for each item */
  renderItem: (item: T, index: number) => React.ReactNode;
  /** Key extractor for each item */
  getKey: (item: T, index: number) => string | number;
  /** Optional className for the container */
  className?: string;
  /** Optional empty state renderer */
  renderEmpty?: () => React.ReactNode;
}

/**
 * Virtual List Component
 */
export function VirtualList<T>({
  items,
  itemHeight,
  containerHeight,
  overscan = 3,
  renderItem,
  getKey,
  className,
  innerClassName,
  onScroll,
  isLoading,
  renderEmpty,
  renderLoading,
}: VirtualListProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);

  // Calculate visible range
  const { startIndex, endIndex, offsetY } = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
    const visibleCount = Math.ceil(containerHeight / itemHeight);
    const end = Math.min(items.length, start + visibleCount + overscan * 2);
    
    return {
      startIndex: start,
      endIndex: end,
      offsetY: start * itemHeight,
    };
  }, [scrollTop, itemHeight, containerHeight, overscan, items.length]);

  // Total height for scroll area
  const totalHeight = items.length * itemHeight;

  // Visible items
  const visibleItems = useMemo(() => {
    return items.slice(startIndex, endIndex);
  }, [items, startIndex, endIndex]);

  // Handle scroll
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const newScrollTop = e.currentTarget.scrollTop;
    setScrollTop(newScrollTop);
    onScroll?.(newScrollTop);
  }, [onScroll]);

  // Handle loading state
  if (isLoading && renderLoading) {
    return renderLoading();
  }

  // Handle empty state
  if (items.length === 0 && renderEmpty) {
    return renderEmpty();
  }

  return (
    <div
      ref={containerRef}
      className={cn('overflow-auto', className)}
      style={{ height: containerHeight }}
      onScroll={handleScroll}
    >
      <div
        className={innerClassName}
        style={{
          height: totalHeight,
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: offsetY,
            left: 0,
            right: 0,
          }}
        >
          {visibleItems.map((item, i) => {
            const actualIndex = startIndex + i;
            return (
              <div
                key={getKey(item, actualIndex)}
                style={{ height: itemHeight }}
              >
                {renderItem(item, actualIndex)}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Virtual Grid Component
 */
export function VirtualGrid<T>({
  items,
  columns,
  rowHeight,
  gap = 16,
  containerHeight,
  overscan = 2,
  renderItem,
  getKey,
  className,
  renderEmpty,
}: VirtualGridProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);

  // Calculate grid dimensions
  const rowCount = Math.ceil(items.length / columns);
  const effectiveRowHeight = rowHeight + gap;
  const totalHeight = rowCount * effectiveRowHeight - gap;

  // Calculate visible range
  const { startRow, endRow, offsetY } = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / effectiveRowHeight) - overscan);
    const visibleRows = Math.ceil(containerHeight / effectiveRowHeight);
    const end = Math.min(rowCount, start + visibleRows + overscan * 2);
    
    return {
      startRow: start,
      endRow: end,
      offsetY: start * effectiveRowHeight,
    };
  }, [scrollTop, effectiveRowHeight, containerHeight, overscan, rowCount]);

  // Get visible items
  const visibleRows = useMemo(() => {
    const rows: T[][] = [];
    for (let row = startRow; row < endRow; row++) {
      const startIdx = row * columns;
      const endIdx = Math.min(startIdx + columns, items.length);
      rows.push(items.slice(startIdx, endIdx));
    }
    return rows;
  }, [items, startRow, endRow, columns]);

  // Handle scroll
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  // Handle empty state
  if (items.length === 0 && renderEmpty) {
    return renderEmpty();
  }

  return (
    <div
      ref={containerRef}
      className={cn('overflow-auto', className)}
      style={{ height: containerHeight }}
      onScroll={handleScroll}
    >
      <div
        style={{
          height: totalHeight,
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: offsetY,
            left: 0,
            right: 0,
            display: 'flex',
            flexDirection: 'column',
            gap,
          }}
        >
          {visibleRows.map((row, rowIndex) => {
            const actualRowIndex = startRow + rowIndex;
            return (
              <div
                key={`row-${actualRowIndex}`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${columns}, 1fr)`,
                  gap,
                  height: rowHeight,
                }}
              >
                {row.map((item, colIndex) => {
                  const actualIndex = actualRowIndex * columns + colIndex;
                  return (
                    <div key={getKey(item, actualIndex)}>
                      {renderItem(item, actualIndex)}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Hook for virtual scrolling logic without UI
 */
export function useVirtualScroll<T>({
  items,
  itemHeight,
  containerHeight,
  overscan = 3,
}: {
  items: T[];
  itemHeight: number;
  containerHeight: number;
  overscan?: number;
}) {
  const [scrollTop, setScrollTop] = useState(0);

  const { startIndex, endIndex, visibleItems, offsetY, totalHeight } = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
    const visibleCount = Math.ceil(containerHeight / itemHeight);
    const end = Math.min(items.length, start + visibleCount + overscan * 2);
    
    return {
      startIndex: start,
      endIndex: end,
      visibleItems: items.slice(start, end),
      offsetY: start * itemHeight,
      totalHeight: items.length * itemHeight,
    };
  }, [scrollTop, itemHeight, containerHeight, overscan, items]);

  const onScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  return {
    startIndex,
    endIndex,
    visibleItems,
    offsetY,
    totalHeight,
    onScroll,
    scrollTop,
    setScrollTop,
  };
}
