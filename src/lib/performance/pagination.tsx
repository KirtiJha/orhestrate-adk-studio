/**
 * Pagination Component and Hook
 * 
 * Handles paginated data fetching and display.
 */

'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PaginationState {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

interface UsePaginationOptions {
  initialPage?: number;
  initialPageSize?: number;
  totalItems: number;
}

/**
 * Hook for pagination logic
 */
export function usePagination(options: UsePaginationOptions) {
  const { initialPage = 1, initialPageSize = 10, totalItems } = options;
  
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Ensure page is within bounds
  const currentPage = Math.min(Math.max(1, page), totalPages);

  const goToPage = useCallback((newPage: number) => {
    setPage(Math.min(Math.max(1, newPage), totalPages));
  }, [totalPages]);

  const nextPage = useCallback(() => {
    goToPage(currentPage + 1);
  }, [currentPage, goToPage]);

  const prevPage = useCallback(() => {
    goToPage(currentPage - 1);
  }, [currentPage, goToPage]);

  const firstPage = useCallback(() => {
    goToPage(1);
  }, [goToPage]);

  const lastPage = useCallback(() => {
    goToPage(totalPages);
  }, [goToPage, totalPages]);

  const changePageSize = useCallback((newSize: number) => {
    setPageSize(newSize);
    // Reset to first page when changing page size
    setPage(1);
  }, []);

  // Calculate slice indices for array pagination
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);

  // Paginate an array
  const paginate = useCallback(<T,>(items: T[]): T[] => {
    return items.slice(startIndex, endIndex);
  }, [startIndex, endIndex]);

  return {
    // State
    page: currentPage,
    pageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    
    // Computed
    hasNextPage: currentPage < totalPages,
    hasPrevPage: currentPage > 1,
    isFirstPage: currentPage === 1,
    isLastPage: currentPage === totalPages,
    
    // Actions
    goToPage,
    nextPage,
    prevPage,
    firstPage,
    lastPage,
    setPageSize: changePageSize,
    paginate,
  };
}

/**
 * Paginate an array locally
 */
export function paginateArray<T>(
  items: T[],
  page: number,
  pageSize: number
): { items: T[]; totalPages: number; startIndex: number; endIndex: number } {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, items.length);
  
  return {
    items: items.slice(startIndex, endIndex),
    totalPages,
    startIndex,
    endIndex,
  };
}

interface PaginationControlsProps {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  showPageSize?: boolean;
  showPageInfo?: boolean;
  showFirstLast?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Pagination controls component
 */
export function PaginationControls({
  page,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  showPageSize = true,
  showPageInfo = true,
  showFirstLast = true,
  className,
  size = 'md',
}: PaginationControlsProps) {
  const hasNext = page < totalPages;
  const hasPrev = page > 1;

  const startItem = Math.min((page - 1) * pageSize + 1, totalItems);
  const endItem = Math.min(page * pageSize, totalItems);

  const buttonSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const iconSize = size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';

  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      {/* Page size selector */}
      {showPageSize && onPageSizeChange && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Rows per page</span>
          <Select
            value={pageSize.toString()}
            onValueChange={(value) => onPageSizeChange(parseInt(value))}
          >
            <SelectTrigger className="h-8 w-[70px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pageSizeOptions.map((size) => (
                <SelectItem key={size} value={size.toString()}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Page info */}
      {showPageInfo && (
        <span className="text-sm text-muted-foreground">
          {totalItems > 0
            ? `${startItem}-${endItem} of ${totalItems}`
            : 'No items'}
        </span>
      )}

      {/* Navigation buttons */}
      <div className="flex items-center gap-1">
        {showFirstLast && (
          <Button
            variant="outline"
            size="icon"
            className={buttonSize}
            onClick={() => onPageChange(1)}
            disabled={!hasPrev}
          >
            <ChevronsLeft className={iconSize} />
          </Button>
        )}
        
        <Button
          variant="outline"
          size="icon"
          className={buttonSize}
          onClick={() => onPageChange(page - 1)}
          disabled={!hasPrev}
        >
          <ChevronLeft className={iconSize} />
        </Button>

        {/* Page numbers */}
        <div className="flex items-center gap-1 mx-2">
          <PageNumbers
            currentPage={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
            size={size}
          />
        </div>

        <Button
          variant="outline"
          size="icon"
          className={buttonSize}
          onClick={() => onPageChange(page + 1)}
          disabled={!hasNext}
        >
          <ChevronRight className={iconSize} />
        </Button>

        {showFirstLast && (
          <Button
            variant="outline"
            size="icon"
            className={buttonSize}
            onClick={() => onPageChange(totalPages)}
            disabled={!hasNext}
          >
            <ChevronsRight className={iconSize} />
          </Button>
        )}
      </div>
    </div>
  );
}

interface PageNumbersProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  size?: 'sm' | 'md' | 'lg';
  maxVisible?: number;
}

/**
 * Page number buttons with ellipsis for large page counts
 */
function PageNumbers({
  currentPage,
  totalPages,
  onPageChange,
  size = 'md',
  maxVisible = 5,
}: PageNumbersProps) {
  const buttonSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';

  // Calculate visible page range
  const pages = useMemo(() => {
    if (totalPages <= maxVisible) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const half = Math.floor(maxVisible / 2);
    let start = currentPage - half;
    let end = currentPage + half;

    if (start < 1) {
      start = 1;
      end = maxVisible;
    }

    if (end > totalPages) {
      end = totalPages;
      start = totalPages - maxVisible + 1;
    }

    const result: (number | 'ellipsis')[] = [];
    
    if (start > 1) {
      result.push(1);
      if (start > 2) {
        result.push('ellipsis');
      }
    }

    for (let i = start; i <= end; i++) {
      result.push(i);
    }

    if (end < totalPages) {
      if (end < totalPages - 1) {
        result.push('ellipsis');
      }
      result.push(totalPages);
    }

    return result;
  }, [currentPage, totalPages, maxVisible]);

  return (
    <>
      {pages.map((page, index) => {
        if (page === 'ellipsis') {
          return (
            <span 
              key={`ellipsis-${index}`} 
              className="px-2 text-muted-foreground"
            >
              ...
            </span>
          );
        }

        return (
          <Button
            key={page}
            variant={page === currentPage ? 'default' : 'outline'}
            size="icon"
            className={buttonSize}
            onClick={() => onPageChange(page)}
          >
            {page}
          </Button>
        );
      })}
    </>
  );
}

/**
 * Simple pagination for infinite scroll or load more patterns
 */
export function LoadMoreButton({
  onClick,
  isLoading,
  hasMore,
  loadedCount,
  totalCount,
  className,
}: {
  onClick: () => void;
  isLoading: boolean;
  hasMore: boolean;
  loadedCount?: number;
  totalCount?: number;
  className?: string;
}) {
  if (!hasMore) {
    return null;
  }

  return (
    <div className={cn('flex flex-col items-center gap-2 py-4', className)}>
      <Button
        variant="outline"
        onClick={onClick}
        disabled={isLoading}
        className="min-w-[200px]"
      >
        {isLoading ? 'Loading...' : 'Load More'}
      </Button>
      {loadedCount !== undefined && totalCount !== undefined && (
        <span className="text-sm text-muted-foreground">
          Showing {loadedCount} of {totalCount}
        </span>
      )}
    </div>
  );
}
