/**
 * Performance Utilities Module
 * 
 * Centralized exports for all performance optimization utilities.
 */

// Request caching and deduplication
export { 
  requestCache, 
  cachedFetch, 
  cacheKeys,
} from './request-cache';

// Debounce and throttle utilities
export {
  useDebouncedValue,
  useDebouncedCallback,
  useThrottledCallback,
  debounce,
  throttle,
} from './debounce';

// Virtual scrolling for large lists
export {
  VirtualList,
  VirtualGrid,
  useVirtualScroll,
} from './virtual-scroll';

// Optimistic updates
export {
  useOptimistic,
  useOptimisticList,
  useOptimisticToggle,
} from './optimistic';

// Pagination
export {
  usePagination,
  paginateArray,
  PaginationControls,
  LoadMoreButton,
  type PaginationState,
} from './pagination';

// Skeleton loading components
export {
  Skeleton,
  CardSkeleton,
  TableRowSkeleton,
  TableSkeleton,
  ListItemSkeleton,
  ListSkeleton,
  GridSkeleton,
  StatsCardSkeleton,
  DashboardStatsSkeleton,
  AgentCardSkeleton,
  ToolCardSkeleton,
  SidebarSkeleton,
  PageHeaderSkeleton,
  FormSkeleton,
  DetailPanelSkeleton,
} from './skeletons';
