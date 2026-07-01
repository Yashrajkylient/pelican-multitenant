"use client";

import "react-datepicker/dist/react-datepicker.css";

import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsLeft,
  ChevronsRight,
  Download,
  MoreHorizontal,
  Search,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
} from "./pagination";
import { ReactNode, useEffect, useRef, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import DatePicker from "react-datepicker";
import { Input } from "./input";
import { MultiSelect } from "./multi-select";
import PageTitle from "./PageTitle";
import { Skeleton } from "./skeleton";
import { convertToDatePickerFormat } from "@/lib/utils";
import { getPaginationRange as getDefaultPaginationRange } from "@/lib/pagination";
import { useSettingsStore } from "@/store/useSettingsStore";

interface Column<T> {
  header: string;
  accessorKey: keyof T | string | ((item: T) => ReactNode);
  cell?: (item: T) => ReactNode;
  sortable?: boolean;
  hidden?: boolean;
}

type PageTitleExtraAction = {
  label?: string;
  onClick?: () => void;
  icon?: ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  className?: string;
  ariaLabel?: string;
};

interface PageTitleProps {
  title?: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  onResetFilters?: () => void;
  extraActions?: PageTitleExtraAction[];
}

interface SearchProps {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

type SelectFilter = {
  type: "select";
  placeholder: string;
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  options: FilterOption[];
};

type DateFilter = {
  type: "date";
  placeholder: string;
  label: string;
  value: Date | undefined;
  onChange: (value: Date | undefined) => void;
};

type DateRangeFilter = {
  type: "dateRange";
  placeholder: string;
  label: string;
  startDate: Date | null;
  endDate: Date | null;
  onChange: (dates: [Date | null, Date | null]) => void;
};

type MultiSelectFilter = {
  type: "multiSelect";
  placeholder: string;
  label: string;
  value: (string | number)[];
  onChange: (values: (string | number)[]) => void;
  options: FilterOption[];
};

export type FilterType = SelectFilter | DateFilter | DateRangeFilter | MultiSelectFilter;

interface FilterOption {
  label: string;
  value: string | number;
}

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  setCurrentPage: (page: number) => void;
  getPaginationRange?: (totalPages: number, currentPage: number) => (number | string)[];
  pageSize?: number;
  setPageSize?: (size: number) => void;
  pageSizeOptions?: number[];
  totalResults?: number | string;
}

export interface TableFilterProps {
  pageTitleobj?: PageTitleProps | null;
  searchProps?: SearchProps | null;
  filterProps?: FilterType[] | null;
  paginationProps?: PaginationProps | null;
  isDateFilter?: boolean;
  onResetFilters?: () => void;
  onExport?: () => void;
}

interface SortConfig {
  key: string | null;
  direction: "asc" | "desc" | null;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  actions?: {
    label: string | ((item: T) => string);
    onClick: (item: T) => void;
    icon?: ReactNode | ((item: T) => ReactNode);
    condition?: (item: T) => boolean;
  }[];
  isLoading?: boolean;
  emptyMessage?: string;
  tableFilterProps?: TableFilterProps;
  isSearch?: boolean;
  sortConfig?: SortConfig;
  onSort?: (key: string) => void;
  selectable?: boolean;
  onBulkAction?: (selectedRows: (string | number)[]) => void;
  onCancelBulk?: () => void;
  onRowClick?: (item: T) => void;
}

// Date Range Filter Component
function DateRangeFilterComponent({ filter }: { filter: DateRangeFilter }) {
  const datePickerRef = useRef<DatePicker | null>(null);
  const dateFormat = useSettingsStore(state => state.dateFormat);
  const datePickerFormat = convertToDatePickerFormat(dateFormat);

  // Ensure startDate and endDate are always null or Date, never undefined
  const startDate = filter.startDate ?? null;
  const endDate = filter.endDate ?? null;

  return (
    <div className=" relative w-[48%] md:w-[12rem] lg:w-[13.4rem] overlay-block  date-pikar">
      <label className="block text-sm font-medium mb-1 overlay-label">{filter.label}</label>
      <div className="relative rounded-md border">
        <DatePicker
          ref={datePickerRef}
          selected={startDate}
          onChange={dates => {
            if (dates === null) {
              filter.onChange([null, null]);
            } else {
              filter.onChange(dates);
            }
          }}
          startDate={startDate}
          endDate={endDate}
          selectsRange
          dateFormat={datePickerFormat}
          placeholderText={filter.placeholder || "Select range"}
          className="w-full px-3 py-2 text-sm outline-none"
          /* ✅ FORCE BOTTOM */
          popperPlacement="bottom-start"
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 flex items-center pr-3"
          onClick={() => datePickerRef.current?.setOpen(true)}
        >
          <Calendar className="h-4 w-4 text-gray-400" />
        </button>
      </div>
    </div>
  );
}

export default function DataTable<T extends { id?: string | number; status?: string }>({
  columns,
  data,
  actions,
  isLoading = false,
  emptyMessage = "No data found",
  isSearch = true,
  tableFilterProps,
  selectable = false,
  onBulkAction,
  onCancelBulk,
  onRowClick,
  onSort,
  sortConfig,
}: DataTableProps<T>) {
  const {
    pageTitleobj = null,
    searchProps = null,
    filterProps = null,
    paginationProps = null,
  } = tableFilterProps || {};

  const datePickerRef = useRef<DatePicker | null>(null);
  const paginationRef = useRef<HTMLDivElement | null>(null);
  const isInitialMount = useRef<boolean>(true);

  const {
    currentPage = 1,
    totalPages = 1,
    setCurrentPage,
    getPaginationRange: customGetPaginationRange,
    pageSize,
    setPageSize,
    pageSizeOptions = [10, 25, 50],
    totalResults,
  } = paginationProps || {};

  const getPaginationRange = customGetPaginationRange || getDefaultPaginationRange;

  const [displayPage, setDisplayPage] = useState<number>(currentPage);

  useEffect(() => {
    setDisplayPage(currentPage);
  }, [currentPage]);

  // Scroll to pagination when page changes (but not on initial load)
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    if (paginationRef.current) {
      // Use setTimeout to ensure DOM has updated after page change
      setTimeout(() => {
        paginationRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 100);
    }
  }, [currentPage]);

  const [selectedRows, setSelectedRows] = useState<(string | number)[]>([]);

  useEffect(() => {
    if (!selectable) {
      setSelectedRows([]);
    }
  }, [selectable]);

  useEffect(() => {
    const validIds = data
      ?.map(item => item.id)
      ?.filter((id): id is string | number => id !== undefined);

    setSelectedRows(prev => prev.filter(id => validIds.includes(id)));
  }, [data]);

  const toggleRow = (id: string | number) => {
    setSelectedRows(prev =>
      prev.includes(id) ? prev.filter(rowId => rowId !== id) : [...prev, id]
    );
  };

  const isRowSelected = (id: string | number) => selectedRows.includes(id);

  const allIds = data?.map(item => item.id).filter((id): id is string | number => id !== undefined);

  const allSelected = allIds?.length > 0 && selectedRows.length === allIds.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedRows([]);
    } else {
      setSelectedRows(allIds);
    }
  };

  useEffect(() => {
    setSelectedRows([]);
  }, [currentPage]);

  const renderCell = (item: T, column: Column<T>) => {
    if (column.cell) return column.cell(item);
    if (typeof column.accessorKey === "function") return column.accessorKey(item);
    return item[column.accessorKey as keyof T] as ReactNode;
  };

  const hasAvailableActions = (item: T) => {
    return actions?.some(action => !action.condition || action.condition(item));
  };

  return (
    <>
      {pageTitleobj?.title && (
        <PageTitle
          title={pageTitleobj.title}
          subtitle={pageTitleobj.subtitle}
          actionLabel={pageTitleobj.actionLabel}
          onAction={pageTitleobj.onAction}
          extraActions={pageTitleobj.extraActions}
        />
      )}

      <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 data-table-filters">
        <div className="flex flex-wrap items-end gap-2 w-full  labeloverlay-form-top justify-between md:justify-start">
          {isSearch && (
            <div className="relative w-full md:w-[12rem] lg:w-[13.4rem] overlay-block">
              <label className="block text-sm font-medium mb-1  overlay-label">Search</label>
              <div className="relative">
                <Input
                  type="text"
                  placeholder={searchProps?.placeholder || "Search"}
                  value={searchProps?.value}
                  onChange={e => searchProps?.onChange(e.target.value)}
                  className="pr-10"
                />
                <div className="absolute inset-y-0 right-2 flex items-center pointer-events-none text-gray-400">
                  <Search size={16} />
                </div>
              </div>
            </div>
          )}

          {filterProps?.map((filter: FilterType, index: number) => {
            if (filter.type === "select") {
              return (
                <div
                  key={`${filter.label}-${index}`}
                  className="relative w-[48%] md:w-[12rem] lg:w-[13.4rem] overlay-block"
                >
                  <label className="block text-sm font-medium mb-1  overlay-label">
                    {filter.label}
                  </label>
                  <Select value={filter.value as string} onValueChange={filter.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder={filter.placeholder} />
                    </SelectTrigger>
                    <SelectContent>
                      {filter.options.map(option => (
                        <SelectItem key={option.value} value={String(option.value)}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              );
            }

            if (filter.type === "date") {
              const dateFormat = useSettingsStore.getState().dateFormat;
              const datePickerFormat = convertToDatePickerFormat(dateFormat);
              // Ensure value is always null or Date, never undefined (for controlled component)
              const selectedDate = filter.value ?? null;
              return (
                <div
                  key={filter.label}
                  className="relative w-[48%] md:w-[12rem] lg:w-[13.4rem] date-pikar overlay-block"
                >
                  <label className="block text-sm font-medium mb-1  overlay-label">
                    {filter.label}
                  </label>
                  <div className="relative">
                    <DatePicker
                      ref={datePickerRef}
                      selected={selectedDate}
                      onChange={date => {
                        // Convert null to undefined to match the filter type signature
                        filter.onChange(date ?? undefined);
                      }}
                      dateFormat={datePickerFormat}
                      placeholderText={datePickerFormat.toLowerCase()}
                      className="w-full rounded-md border px-3 py-2 text-sm outline-none"
                      popperPlacement="bottom-start"
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 flex items-center pr-3"
                      onClick={() => datePickerRef.current?.setOpen(true)}
                    >
                      <Calendar className="h-4 w-4 text-gray-400" />
                    </button>
                  </div>
                </div>
              );
            }

            if (filter.type === "dateRange") {
              return <DateRangeFilterComponent key={filter.label} filter={filter} />;
            }

            if (filter.type === "multiSelect") {
              return (
                <div
                  key={`${filter.label}-${index}`}
                  className="relative w-[48%] md:w-[12rem] lg:w-[13.4rem] overlay-block"
                >
                  <label className="block text-sm font-medium mb-1  overlay-label">
                    {filter.label}
                  </label>
                  <MultiSelect
                    options={filter.options}
                    value={filter.value}
                    onChange={filter.onChange}
                    placeholder={filter.placeholder}
                  />
                </div>
              );
            }

            return null;
          })}

          {(tableFilterProps?.pageTitleobj?.onResetFilters || tableFilterProps?.onResetFilters) && (
            <div className="flex items-end m-2">
              <Button
                variant="default"
                onClick={
                  tableFilterProps.pageTitleobj?.onResetFilters || tableFilterProps.onResetFilters
                }
              >
                Clear All
              </Button>
            </div>
          )}
          {/* Export Leads button */}
          {data?.length ? (
            <Button
              aria-label="Export"
              title="Export as csv"
              size="icon"
              variant="outline"
              className="rounded-full border-[#D8D6FF] bg-white text-[#131341] shadow-sm hover:bg-[#f4f2ff] mb-3"
              onClick={tableFilterProps?.onExport}
            >
              <Download className="h-4 w-4" />
            </Button>
          ) : null}
        </div>
      </div>

      {selectable && selectedRows.length > 0 && (
        <div className="flex justify-between items-center bg-[#E2E1F4] p-2 rounded-md mb-2">
          <div className="text-sm font-bold ml-4">
            {selectedRows.length} row{selectedRows.length > 1 ? "s" : ""} selected
          </div>
          <div className="flex gap-2">
            <Button variant="default" size="sm" onClick={() => onBulkAction?.(selectedRows)}>
              Bulk Action
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedRows([]);
                onCancelBulk?.();
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      <div className="hidden lg:block border rounded-xl overflow-hidden bg-white dark:bg-slate-900 p-2">
        <div className="overflow-x-auto table-parent">
          <Table>
            <TableHeader>
              <TableRow className="data-table-head">
                {/* Checkbox column */}
                {selectable && (
                  <TableHead
                    className="w-10 bg-[#E2E1F4] text-slate-800 rounded-tl-lg rounded-bl-lg cursor-pointer"
                    onClick={e => {
                      if (!(e.target as HTMLElement).closest('[role="checkbox"]')) {
                        toggleAll();
                      }
                    }}
                  >
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={toggleAll}
                      disabled={data.length === 0}
                    />
                  </TableHead>
                )}

                {(() => {
                  const visibleColumns = columns?.filter(col => col && !col.hidden);

                  return visibleColumns?.map((column, index: number) => {
                    const isFirst = index === 0;
                    const isLast = index === visibleColumns.length - 1;

                    return (
                      <TableHead
                        key={index}
                        className={`whitespace-nowrap bg-[#E2E1F4] text-slate-800
                              ${isFirst && !selectable ? "rounded-tl-lg rounded-bl-lg" : ""}
                              ${isLast ? "rounded-tr-lg rounded-br-lg" : ""}`}
                      >
                        {column.sortable ? (
                          <div
                            className="flex items-center gap-1 cursor-pointer select-none"
                            onClick={() => {
                              if (typeof column.accessorKey === "string") {
                                onSort?.(column.accessorKey);
                              }
                            }}
                          >
                            <div className="flex flex-col leading-none">
                              <div className="flex flex-col leading-none -space-y-1.5">
                                <ChevronUp
                                  strokeWidth={3}
                                  className={`w-3 h-3 fill-current ${
                                    sortConfig?.key === column.accessorKey &&
                                    sortConfig?.direction === "asc"
                                      ? "text-slate-900"
                                      : "text-slate-400"
                                  }`}
                                />
                                <ChevronDown
                                  strokeWidth={3}
                                  className={`w-3 h-3 fill-current ${
                                    sortConfig?.key === column.accessorKey &&
                                    sortConfig?.direction === "desc"
                                      ? "text-slate-900"
                                      : "text-slate-400"
                                  }`}
                                />
                              </div>
                            </div>
                            <span>{column.header}</span>
                          </div>
                        ) : (
                          <span>{column.header}</span>
                        )}
                      </TableHead>
                    );
                  });
                })()}

                {actions?.length ? (
                  <TableHead className="text-right bg-[#E2E1F4] text-slate-800 rounded-lg">
                    Actions
                  </TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`}>
                    <TableCell
                      colSpan={columns.length + (actions?.length ? 2 : 1)}
                      className="py-3"
                    >
                      <div className="flex items-center gap-3">
                        {selectable && <Skeleton className="h-4 w-4 rounded" />}
                        <Skeleton className="h-4 w-full" />
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : data?.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={columns.length + (actions?.length ? 2 : 1)}
                    className="h-24 text-center"
                  >
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              ) : (
                data?.map((item, rowIndex) => (
                  <TableRow
                    key={rowIndex}
                    onClick={e => {
                      const target = e.target as HTMLElement;

                      // Check if click is directly on interactive elements or their immediate children
                      const isInteractiveElement =
                        target.closest("button") ||
                        target.closest("[role='menu']") ||
                        target.closest("[role='menuitem']") ||
                        target.closest("[data-dropdown-menu]") ||
                        target.closest(".action-column") ||
                        target.closest("[data-radix-popper-content-wrapper]") ||
                        // Only prevent if data-state indicates an open dropdown menu
                        (target.closest("[data-state='open']") &&
                          target.closest("[role='menu']")) ||
                        // Check if click is on SVG that's inside a button
                        (target.tagName === "svg" && target.closest("button")) ||
                        // Check if click is on SVG that's inside action column
                        (target.tagName === "svg" && target.closest(".action-column"));

                      if (isInteractiveElement) {
                        e.stopPropagation();
                        return;
                      }
                      onRowClick?.(item);
                    }}
                    className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    {selectable && (
                      <TableCell
                        className="w-10 cursor-pointer relative"
                        onClick={e => {
                          e.stopPropagation();
                          // Prevent double toggle if clicked directly on checkbox (handled by onCheckedChange)
                          if (!(e.target as HTMLElement).closest('[role="checkbox"]')) {
                            toggleRow(item.id as string | number);
                          }
                        }}
                      >
                        <Checkbox
                          checked={isRowSelected(item.id as string | number)}
                          onCheckedChange={() => toggleRow(item.id as string | number)}
                        />
                      </TableCell>
                    )}

                    {columns?.map((column, colIndex: number) => (
                      <TableCell key={colIndex} className="whitespace-nowrap table-cell-design">
                        {renderCell(item, column)}
                      </TableCell>
                    ))}

                    {actions?.length && (
                      <TableCell
                        className="text-right whitespace-nowrap action-column"
                        onClick={e => {
                          e.stopPropagation();
                        }}
                      >
                        <DropdownMenu>
                          {actions?.length && (
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={!hasAvailableActions(item)}
                                className={
                                  !hasAvailableActions(item) ? "opacity-50 cursor-not-allowed" : ""
                                }
                                onClick={e => {
                                  e.stopPropagation();
                                }}
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                          )}

                          {hasAvailableActions(item) && (
                            <DropdownMenuContent
                              align="end"
                              onClick={e => {
                                e.stopPropagation();
                              }}
                            >
                              <DropdownMenuLabel className="font-medium text-sm text-slate-700 dark:text-slate-300">
                                Actions
                              </DropdownMenuLabel>
                              {actions?.map((action, index) => {
                                if (action.condition && !action.condition(item)) return null;
                                return (
                                  <DropdownMenuItem
                                    key={index}
                                    onClick={e => {
                                      e.stopPropagation();
                                      action.onClick(item);
                                    }}
                                    className="flex items-center"
                                  >
                                    {action.icon && (
                                      <span className="mr-2">
                                        {typeof action.icon === "function"
                                          ? action.icon(item)
                                          : action.icon}
                                      </span>
                                    )}
                                    {typeof action.label === "function"
                                      ? action.label(item)
                                      : action.label}
                                  </DropdownMenuItem>
                                );
                              })}
                            </DropdownMenuContent>
                          )}
                        </DropdownMenu>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="lg:hidden space-y-3 grid-data-blocks relative mt-4 ">
        {isLoading ? (
          <>
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={`mobile-skel-${i}`}
                className="bg-white grid-data-blocks-inner dark:bg-slate-900 border rounded-lg p-4 space-y-3"
              >
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/3" />
              </div>
            ))}
          </>
        ) : data?.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">{emptyMessage}</div>
        ) : (
          <>
            {selectable && (
              <div className="all-task-table">
                <div className="select-all">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      Select All
                    </span>
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={() => toggleAll()}
                      onClick={e => {
                        e.stopPropagation();
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
            {data?.map((item, index) => (
              <div
                key={index}
                onClick={e => {
                  const target = e.target as HTMLElement;
                  if (
                    target.closest("button") ||
                    target.closest("[role='menu']") ||
                    target.closest("[role='menuitem']") ||
                    target.closest("input[type='checkbox']")
                  ) {
                    e.stopPropagation();
                    return;
                  }
                  onRowClick?.(item);
                }}
                className="bg-white grid-data-blocks-inner dark:bg-slate-900 border rounded-lg p-4 space-y-3 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                {selectable && (
                  <div className="flex justify-between items-start">
                    <span className="text-sm text-slate-700 dark:text-slate-300">Select</span>
                    <Checkbox
                      checked={isRowSelected(item.id as string | number)}
                      onCheckedChange={() => toggleRow(item.id as string | number)}
                      onClick={e => {
                        e.stopPropagation();
                      }}
                    />
                  </div>
                )}

                {columns.map((column, colIndex: number) => (
                  <div key={colIndex} className="flex justify-between items-start">
                    {/* <span className="text-sm font-medium text-slate-600 dark:text-slate-400 min-w-0">
                    {column.header}:
                  </span> */}
                    <div className="min-w-0 flex-1  text-[#111827] text-base total-price-box">
                      {renderCell(item, column)}
                    </div>
                  </div>
                ))}

                {hasAvailableActions(item) && (
                  <div
                    className="pt-3 border-t flex flex-wrap gap-2"
                    onClick={e => {
                      e.stopPropagation();
                    }}
                  >
                    {actions?.map((action, actionIndex) => {
                      if (action.condition && !action.condition(item)) return null;
                      return (
                        <Button
                          key={actionIndex}
                          variant="outline"
                          size="sm"
                          onClick={e => {
                            e.stopPropagation();
                            action.onClick(item);
                          }}
                          className="flex-1 min-w-0 buttons"
                        >
                          {action.icon && (
                            <span>
                              {typeof action.icon === "function" ? action.icon(item) : action.icon}
                            </span>
                          )}
                          <span className="truncate">
                            {typeof action.label === "function" ? action.label(item) : action.label}
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </>
        )}
      </div>

      {paginationProps && data?.length > 0 && !isLoading && (
        <div
          ref={paginationRef}
          className="flex-wrap mt-4 w-full relative flex items-center justify-end"
        >
          <div className="w-[30%] lg:block hidden"></div>
          <div className="flex flex-wrap justify-between  w-full lg:w-[70%] items-center gap-2 bottom-pagination">
            <div className="sm:flex block justify-center">
              <Pagination>
                <PaginationContent>
                  {/* First Page Button */}
                  <PaginationItem>
                    <PaginationLink
                      href="#"
                      onClick={e => {
                        e.preventDefault();
                        if (currentPage > 1 && setCurrentPage) {
                          setDisplayPage(1);
                          setCurrentPage(1);
                        }
                      }}
                      aria-disabled={currentPage === 1}
                      className={currentPage === 1 ? "pointer-events-none opacity-50" : ""}
                      aria-label="First page"
                    >
                      <ChevronsLeft className="h-4 w-4" />
                    </PaginationLink>
                  </PaginationItem>

                  {/* Previous Page Button */}
                  <PaginationItem>
                    <PaginationLink
                      href="#"
                      onClick={e => {
                        e.preventDefault();
                        if (currentPage > 1 && setCurrentPage) {
                          setDisplayPage(currentPage - 1);
                          setCurrentPage(currentPage - 1);
                        }
                      }}
                      aria-disabled={currentPage === 1}
                      className={currentPage === 1 ? "pointer-events-none opacity-50" : ""}
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </PaginationLink>
                  </PaginationItem>

                  {getPaginationRange?.(totalPages, displayPage).map((page, index, array) => {
                    const isLeftEllipsis = page === "..." && index === 1;
                    const isRightEllipsis = page === "..." && index === array.length - 2;
                    if (page === "...") {
                      let targetPage = displayPage;

                      if (isLeftEllipsis) {
                        targetPage = Math.max(1, displayPage - 3);
                      } else if (isRightEllipsis) {
                        targetPage = Math.min(totalPages, displayPage + 3);
                      }

                      return (
                        <PaginationItem key={`ellipsis-${index}`}>
                          <PaginationLink
                            href="#"
                            onClick={e => {
                              e.preventDefault();
                              setDisplayPage(targetPage);
                            }}
                            className="px-3 py-2 rounded-md transition-colors bg-transparent text-foreground cursor-pointer"
                          >
                            <PaginationEllipsis />
                          </PaginationLink>
                        </PaginationItem>
                      );
                    }

                    return (
                      <PaginationItem key={index}>
                        <PaginationLink
                          href="#"
                          onClick={e => {
                            e.preventDefault();
                            setDisplayPage(page as number);
                            if (setCurrentPage) setCurrentPage(page as number);
                          }}
                          className={`px-3 py-2 rounded-md transition-colors ${
                            currentPage === page
                              ? "bg-[#131341] text-white hover:bg-[#0A0828] hover:text-white"
                              : "bg-[#ffffff] text-foreground hover:bg-[#131341] hover:text-white"
                          }`}
                        >
                          {String(page).padStart(2, "0")}
                        </PaginationLink>
                      </PaginationItem>
                    );
                  })}

                  {/* Next Page Button */}
                  <PaginationItem>
                    <PaginationLink
                      href="#"
                      onClick={e => {
                        e.preventDefault();
                        if (currentPage < totalPages && setCurrentPage) {
                          setDisplayPage(currentPage + 1);
                          setCurrentPage(currentPage + 1);
                        }
                      }}
                      aria-disabled={currentPage === totalPages}
                      className={currentPage === totalPages ? "pointer-events-none opacity-50" : ""}
                      aria-label="Next page"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </PaginationLink>
                  </PaginationItem>

                  {/* Last Page Button */}
                  <PaginationItem>
                    <PaginationLink
                      href="#"
                      onClick={e => {
                        e.preventDefault();
                        if (currentPage < totalPages && setCurrentPage) {
                          setDisplayPage(totalPages);
                          setCurrentPage(totalPages);
                        }
                      }}
                      aria-disabled={currentPage === totalPages}
                      className={currentPage === totalPages ? "pointer-events-none opacity-50" : ""}
                      aria-label="Last page"
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </PaginationLink>
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>

            {typeof pageSize === "number" && setPageSize && pageSizeOptions?.length > 0 && (
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <span>Showing</span>
                <Select
                  value={String(pageSize)}
                  onValueChange={value => setPageSize(Number(value))}
                >
                  <SelectTrigger className="w-[80px] h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {pageSizeOptions.map(size => (
                      <SelectItem key={size} value={String(size)}>
                        {size}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {totalResults && Number(totalResults) > 0 && (
                  <span>of {Number(totalResults).toLocaleString()} Results</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
