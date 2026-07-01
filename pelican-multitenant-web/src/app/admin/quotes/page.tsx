"use client";

import { Archive, ArchiveRestore, Bookmark, Edit, Eye, Lock, MoreHorizontal } from "lucide-react";
import { DELETE, GET, HTTP_CALL, POST, PUT } from "@/lib/api";
import DataTable, { TableFilterProps } from "@/components/ui/DataTable";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  formatCurrency,
  formatDate,
  getErrorMessage,
  isCustomerRoute,
  mapSortKeyToApiKey,
} from "@/lib/utils";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import StatusBadge from "@/components/ui/StatusBadge";
import dayjs from "dayjs";
import { exportToCSV } from "@/services/commonService";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useQuotesEmbedContext } from "./QuotesEmbedContext";
import { useDashboardEmbedOptions } from "@/components/dashboard/DashboardEmbedContext";
import { getSearchParam, safePathname } from "@/lib/nextNavigation";
import FullScreenLoader from "@/components/ui/FullScreenLoader";

function QuotesContent(
  props: { customerId?: string | number | null; hideHeader?: boolean; hideDelete?: boolean } = {}
) {
  type QuoteRow = {
    id: number;
    title: string;
    customer_name?: string;
    status?: string;
    status_code?: string;
    quote_number?: string | number;
    is_locked?: boolean;
    issue_date?: string;
    updated_at?: string;
    expiration_date?: string;
    is_expired?: boolean;
    total?: number;
    currency_symbol?: string;
    deposit_required?: boolean;
    deposit_type?: string;
    deposit_value?: number;
    is_archived?: boolean;
  };
  const dashEmbed = useDashboardEmbedOptions();
  const embed = useQuotesEmbedContext();
  const customerId = embed?.customerId ?? props.customerId ?? null;
  const hideHeader = embed?.hideHeader ?? props.hideHeader ?? dashEmbed?.hideHeader ?? false;
  const hideDelete = props.hideDelete ?? dashEmbed?.hideDelete ?? false;
  const pathname = safePathname(usePathname());
  const searchParams = useSearchParams();

  // Don't show MainLayout when hideHeader is true or when used in customer detail page
  const showMainLayout = hideHeader || isCustomerRoute(pathname);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [totalResults, setTotalResults] = useState<number | string>(0);
  const [isListLoading, setIsListLoading] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<number | string>("all");
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [quoteStatus, setQuoteStatus] = useState([]);
  const [_selectedQuote, setSelectedQuote] = useState<QuoteRow | null>(null);
  const { logout } = useAuth();
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmObj, setConfirmObj] = useState({ id: 0, type: "", title: "" });
  const quotePermission = useModulePermissions("quotes");
  const [paramFilter, setParamFilter] = useState<boolean>(true);
  const [isExport, setIsExport] = useState<boolean>(false);
  const [sortConfig, setSortConfig] = useState<{
    key: string | null;
    direction: "asc" | "desc" | null;
  }>({
    key: null,
    direction: null,
  });
  const [quoteDateRange, setquoteDateRange] = useState<[Date | null, Date | null]>([null, null]);

  // Format dates for API - only send when both dates are selected
  const formattedStartDate = quoteDateRange[0]
    ? dayjs(quoteDateRange[0]).format("YYYY-MM-DD")
    : undefined;
  const formattedEndDate = quoteDateRange[1]
    ? dayjs(quoteDateRange[1]).format("YYYY-MM-DD")
    : undefined;

  const statusParam = getSearchParam(searchParams, "status");
  const skipNext = useRef(false);
  const handleSort = (key: string) => {
    setSortConfig(prev => {
      if (prev.key === key) {
        return {
          key,
          direction: prev.direction === "asc" ? "desc" : "asc",
        };
      }
      return {
        key,
        direction: "asc",
      };
    });
    setCurrentPage(1);
  };

  const ensurePermission = (allowed: boolean, message: string) => {
    if (allowed) return true;
    toast({
      title: "Insufficient permissions",
      description: message,
      variant: "destructive",
    });
    return false;
  };

  const showError = useCallback(
    (error: unknown) => {
      const message = String((error as { message?: unknown } | null)?.message ?? "");
      if (message.includes("Unauthorized") || message.includes("Token expired")) {
        logout();
      } else {
        toast({
          title: "Error",
          description: getErrorMessage(error, "An error occurred. Please try again."),
          variant: "destructive",
        });
      }
    },
    [logout]
  );

  const fetchQuoteStatus = useCallback(() => {
    try {
      HTTP_CALL({ url: "quotes/statuses", method: GET })
        .then(res => {
          setQuoteStatus(res?.data);
        })
        .catch((error: unknown) => {
          showError(error);
        });
    } catch (error) {
      setIsListLoading(false);
    } finally {
    }
  }, [showError]);

  const fetchQuotes = useCallback(async () => {
    setIsListLoading(true);
    try {
      // Build date filter params - only include if both dates are selected
      const dateFilterParams: Record<string, string> = {};
      if (formattedStartDate && formattedEndDate) {
        dateFilterParams.start_date = formattedStartDate;
        dateFilterParams.end_date = formattedEndDate;
      }
      const params: Record<string, unknown> = {
        page: currentPage,
        pageSize: pageSize,
        ...(debouncedSearchQuery && { search: debouncedSearchQuery }),
        ...(paramFilter && statusParam && statusParam !== "all"
          ? { status: statusParam }
          : statusFilter !== "all" && statusFilter !== "archived" && statusFilter !== ""
            ? { status: statusFilter }
            : {}),
        ...(statusFilter === "archived" && { is_archived: true }),
        ...dateFilterParams,
        ...(customerId && { customer_id: customerId }),
        ...(sortConfig.key && { sortBy: mapSortKeyToApiKey(sortConfig.key, "quotes") }),
        ...(sortConfig.direction && { sortOrder: sortConfig.direction }),
      };
      // If export — remove pagination + add extra param
      if (isExport) {
        delete params.page;
        delete params.pageSize;
        params.action = "export";
        await exportToCSV(params, "quotes", "quotes");
        return;
      }

      const filteredParams = Object.fromEntries(
        Object.entries(params).filter(
          ([_, value]) => value !== undefined && value !== null && value !== ""
        )
      );

      const query =
        Object.keys(filteredParams).length > 0
          ? "?" +
            new URLSearchParams(
              Object.entries(filteredParams).map(([k, v]) => [k, String(v)])
            ).toString()
          : "";

      await HTTP_CALL({
        method: GET,
        url: `quotes${query}`,
      })
        .then(res => {
          setQuotes(Array.isArray(res.data) ? (res.data as QuoteRow[]) : []);
          setTotalPages(res?.meta?.total_pages);
          setCurrentPage(res?.meta?.current_page);
          setTotalResults(res?.meta?.total ?? res?.meta?.total_records ?? 0);
        })
        .catch((error: unknown) => {
          showError(error);
        });
    } catch (error) {
    } finally {
      setIsListLoading(false);
    }
  }, [
    currentPage,
    pageSize,
    debouncedSearchQuery,
    paramFilter,
    statusParam,
    statusFilter,
    customerId,
    sortConfig,
    isExport,
    formattedStartDate,
    formattedEndDate,
    showError,
  ]);

  const getQuoteById = useCallback(
    async (id: number, type?: string) => {
      setIsActionLoading(true);
      try {
        await HTTP_CALL({
          url: type === "revert" ? `quotes/${id}/snapshots/latest` : `quotes/${id}`,
          method: GET,
        })
          .then(res => {
            const quoteData = res as Record<string, unknown>;
            const lineItems = (quoteData as { line_items?: unknown }).line_items;
            if (type === "revert") {
              (quoteData as Record<string, unknown>).isRevert = true;
            }
            // Convert quantity to string for form compatibility
            if (Array.isArray(lineItems)) {
              (quoteData as Record<string, unknown>).line_items = lineItems.map(item => {
                const rec = item as Record<string, unknown>;
                const qty = rec.quantity;
                return { ...rec, quantity: qty == null ? "" : String(qty) };
              });
            }
            if (type === "copy") delete quoteData?.id;
            const rawId = (quoteData as { id?: unknown }).id;
            const rawTitle = (quoteData as { title?: unknown }).title;
            setSelectedQuote({
              ...(quoteData as Record<string, unknown>),
              id: typeof rawId === "number" ? rawId : Number(rawId ?? 0),
              title: typeof rawTitle === "string" ? rawTitle : String(rawTitle ?? ""),
            } as unknown as QuoteRow);
          })
          .catch(error => {
            showError(error);
          });
      } catch (error) {
        setIsActionLoading(false);
      } finally {
        setIsActionLoading(false);
      }
    },
    [showError]
  );

  const handleSaveAsTemplate = async (quote: QuoteRow) => {
    await quoteOperations(quote.id, "save-as-template", "Save as Template");
  };

  const handleConfirm = async () => {
    await quoteOperations(confirmObj?.id, confirmObj?.type, confirmObj?.title);
    handleClose();
  };

  const handleClose = () => {
    setConfirmObj({ id: 0, type: "", title: "" });
    setShowConfirm(false);
  };

  const quoteOperations = async (id: number, type: string, title: string, body?: unknown) => {
    if (
      type === "delete" &&
      !ensurePermission(quotePermission.canDelete, "You cannot delete quotes.")
    ) {
      return;
    }
    if (
      ["lock", "unlock"].includes(type) &&
      !ensurePermission(quotePermission.canLockUnlock, "You cannot lock or unlock quotes.")
    ) {
      return;
    }
    if (
      type === "pdf" &&
      !ensurePermission(quotePermission.canView, "You cannot download quote PDFs.")
    ) {
      return;
    }
    setIsActionLoading(true);
    if (type === "unlock") type = "lock";
    try {
      const configUrl =
        type === "pdf"
          ? `quotes/general/${id}/${type}`
          : type === "delete"
            ? `quotes/${id}`
            : type === "unarchive"
              ? `quotes/${id}/unarchive`
              : `quotes/${id}/${type}`;
      const configMethod =
        type === "pdf"
          ? GET
          : type === "delete"
            ? DELETE
            : ["lock", "unlock"].includes(type)
              ? PUT
              : POST;
      const config = { url: configUrl, method: configMethod } as const;
      const configWithOptional: import("@/lib/api").HTTPProps = { ...config };

      if (body) {
        configWithOptional.body = body;
      }
      if (type === "pdf") {
        configWithOptional.headers = {
          Accept: "application/pdf",
        };
      }

      await HTTP_CALL(configWithOptional)
        .then(async response => {
          if (type === "pdf") {
            const blob = await response;
            const disposition = response?.headers?.get("Content-Disposition");
            let filename = "quote.pdf";
            if (disposition && disposition?.includes("filename=")) {
              const match = disposition.match(/filename="?([^"]+)"?/);
              if (match?.[1]) filename = match[1];
            }

            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = filename;

            // Append, click, and remove
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);

            // Release memory
            window.URL.revokeObjectURL(url);
          } else {
            fetchQuotes();
          }
          if (type !== "pdf") {
            toast({
              title: title,
              description: `${response?.message}`,
            });
          }
        })
        .catch(error => {
          showError(error);
        });
    } catch (error) {
      setIsActionLoading(false);
    } finally {
      setIsActionLoading(false);
    }
  };

  useEffect(() => {
    // Skip getQuoteById when used in customer details page (customerId prop is provided)
    if (customerId) {
      return;
    }

    const pathParts = pathname.split("/");
    const quoteId = pathParts[pathParts.length - 1];

    if (quoteId && !isNaN(Number(quoteId))) {
      getQuoteById(Number(quoteId));
    }
  }, [pathname, customerId, getQuoteById]);

  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    const isDateRangeIncomplete = quoteDateRange[0] !== null && quoteDateRange[1] === null;
    if (isDateRangeIncomplete && !isExport) {
      return;
    }

    if (isExport) {
      fetchQuotes().finally(() => {
        skipNext.current = true; // 👈 avoid re-fetch
        setIsExport(false);
      });
      return;
    }
    fetchQuotes();
  }, [fetchQuotes, isExport, quoteDateRange]);

  // Reset to page 1 when pageSize changes
  useEffect(() => {
    setCurrentPage(1);
  }, [pageSize]);

  useEffect(() => {
    const load = async () => {
      // Always fetch master data (with the selected or default status)
      await fetchQuoteStatus();

      // AFTER master data loads → update filter
      // read from URL only once
      if (statusParam) {
        setParamFilter(true);
        setStatusFilter(statusParam);
      } else {
        setStatusFilter("all");
      }
    };
    void load();
  }, [fetchQuoteStatus, statusParam]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);

    return () => {
      clearTimeout(timer);
    };
  }, [searchQuery]);

  // Quote columns for the data table
  const quoteColumns = [
    {
      header: "Quote",
      accessorKey: "title",
      sortable: true,
      cell: (quote: QuoteRow) => (
        <div className="max-w-[100px] truncate text-ellipsis whitespace-nowrap">{quote.title}</div>
      ),
    },
    ...(!customerId
      ? [
          {
            header: "Customer Name",
            accessorKey: "customer_name",
            sortable: true,
            cell: (quote: QuoteRow) => <div>{quote.customer_name ?? ""}</div>,
          },
        ]
      : []),
    {
      header: "Status",
      accessorKey: "status",
      sortable: true,
      cell: (quote: QuoteRow) => <StatusBadge status={quote.status ?? ""} />,
    },
    {
      header: "ID",
      accessorKey: "quote_number",
      sortable: true,
      cell: (quote: QuoteRow) => (
        <div className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 truncate max-w-[200px]">
          {quote.quote_number}
          {quote.is_locked && <Lock className="w-4 h-4 text-amber-500" />}
        </div>
      ),
    },
    {
      header: "Created Date",
      accessorKey: "issue_date",
      sortable: true,
      cell: (quote: QuoteRow) => formatDate(quote.issue_date ?? ""),
    },
    {
      header: "Modified Date",
      accessorKey: "updated_at",
      sortable: true,
      cell: (quote: QuoteRow) => formatDate(quote.updated_at ?? ""),
    },
    {
      header: "Expiry Date",
      accessorKey: "expiration_date",
      sortable: true,
      cell: (quote: QuoteRow) => {
        return (
          <div
            className={`text-sm ${quote.is_expired ? "text-red-600 font-medium" : "text-gray-600"}`}
          >
            {formatDate(quote.expiration_date ?? "")}
            {quote.is_expired && <span className="block text-xs">EXPIRED</span>}
          </div>
        );
      },
    },
    {
      header: "Total",
      accessorKey: "total",
      sortable: true,
      cell: (quote: QuoteRow) => (
        <div className="font-medium">
          {formatCurrency(Number(quote.total ?? 0), String(quote.currency_symbol ?? ""))}
          {Boolean(quote.deposit_required) && quote.status_code === "accepted" && (
            <div className="text-xs text-gray-500">
              Deposit: {quote.deposit_type}
              {quote.deposit_type === "percent" ? "%" : ""} (
              {formatCurrency(
                Number(quote.deposit_value ?? 0),
                String(quote.currency_symbol ?? "")
              )}
              )
            </div>
          )}
        </div>
      ),
    },

    {
      header: "Actions",
      accessorKey: "actions",
      cell: (quote: QuoteRow) => {
        const canView = quotePermission.canView;
        const status = quote.status ?? "";
        const statusCode = quote.status_code ?? "";
        const canEdit = quotePermission.canEdit && !["locked", "invoiced"].includes(status);
        const canDelete =
          quotePermission.canDelete &&
          !hideDelete &&
          status !== "locked" &&
          !["locked"].includes(statusCode);

        if (!canView && !canEdit && !canDelete) {
          return null;
        }

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {/* <DropdownMenuLabel>Actions</DropdownMenuLabel> */}
              {canView && (
                <>
                  <DropdownMenuItem onClick={() => handleQuote(quote, "detail")}>
                    <Eye className="mr-2 h-4 w-4" />
                    View Details
                  </DropdownMenuItem>
                  {(canEdit || canDelete) && <DropdownMenuSeparator />}
                </>
              )}
              {canEdit && !quote.is_archived && (
                <>
                  <DropdownMenuItem onClick={() => handleQuote(quote, "edit")}>
                    <Edit className="mr-2 h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                  {canDelete && <DropdownMenuSeparator />}
                </>
              )}
              {canDelete && !quote.is_archived && (
                <DropdownMenuItem
                  className="text-red-600"
                  onClick={() => {
                    setShowConfirm(true);
                    setConfirmObj({
                      id: quote.id,
                      type: "delete",
                      title: "Archive Quote",
                    });
                  }}
                >
                  <Archive className="mr-2 h-4 w-4" />
                  Archive
                </DropdownMenuItem>
              )}
              {canView && (
                <DropdownMenuItem onClick={() => handleSaveAsTemplate(quote)}>
                  <Bookmark className="mr-2 h-4 w-4" />
                  Save as Template
                </DropdownMenuItem>
              )}
              {canDelete && quote.is_archived && (
                <DropdownMenuItem
                  onClick={() => {
                    setShowConfirm(true);
                    setConfirmObj({
                      id: quote.id,
                      type: "unarchive",
                      title: "Unarchive Quote",
                    });
                  }}
                >
                  <ArchiveRestore className="mr-2 h-4 w-4" />
                  Unarchive
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];
  const quoteColumnsMobile = [
    {
      header: "Quote",
      accessorKey: "quote_actions",
      sortable: false,
      cell: (quote: QuoteRow) => {
        const canView = quotePermission.canView;
        const status = quote.status ?? "";
        const statusCode = quote.status_code ?? "";
        const canEdit = quotePermission.canEdit && !["locked", "invoiced"].includes(status);
        const canDelete =
          quotePermission.canDelete &&
          !hideDelete &&
          status !== "locked" &&
          !["locked"].includes(statusCode);

        const hasActions = canView || canEdit || canDelete;

        return (
          <div className="flex items-center justify-between gap-2">
            {/* LEFT: Quote ID */}
            <div className="flex items-center gap-2 truncate">
              <span className="text-sm text-slate-1000 dark:text-slate-200 truncate">
                {quote.quote_number || "N/A"}
              </span>

              {quote.is_locked && <Lock className="w-4 h-4 text-amber-500 shrink-0" />}
            </div>

            {/* RIGHT: Actions */}
            {hasActions && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0 shrink-0">
                    <span className="sr-only">Open menu</span>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  {/* <DropdownMenuLabel>Actions</DropdownMenuLabel> */}

                  {canView && (
                    <>
                      <DropdownMenuItem onClick={() => handleQuote(quote, "detail")}>
                        <Eye className="mr-2 h-4 w-4" />
                        View Details
                      </DropdownMenuItem>
                      {(canEdit || canDelete) && <DropdownMenuSeparator />}
                    </>
                  )}

                  {canEdit && !quote.is_archived && (
                    <>
                      <DropdownMenuItem onClick={() => handleQuote(quote, "edit")}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                      {canDelete && <DropdownMenuSeparator />}
                    </>
                  )}

                  {canDelete && !quote.is_archived && (
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => {
                        setShowConfirm(true);
                        setConfirmObj({
                          id: quote.id,
                          type: "delete",
                          title: "Archive Quote",
                        });
                      }}
                    >
                      <Archive className="mr-2 h-4 w-4" />
                      Archive
                    </DropdownMenuItem>
                  )}
                  {canView && (
                    <DropdownMenuItem onClick={() => handleSaveAsTemplate(quote)}>
                      <Bookmark className="mr-2 h-4 w-4" />
                      Save as Template
                    </DropdownMenuItem>
                  )}

                  {canDelete && quote.is_archived && (
                    <DropdownMenuItem
                      onClick={() => {
                        setShowConfirm(true);
                        setConfirmObj({
                          id: quote.id,
                          type: "unarchive",
                          title: "Unarchive Quote",
                        });
                      }}
                    >
                      <ArchiveRestore className="mr-2 h-4 w-4" />
                      Unarchive
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        );
      },
    },
    {
      header: "Quote / Customer",
      accessorKey: "quote_customer",
      sortable: false,
      cell: (quote: QuoteRow) => (
        <div className="flex flex-col">
          {/* Quote Title */}
          <div className="text-base font-medium text-slate-1000 max-w-[200px] dark:text-slate-200 truncate">
            {quote.title || "N/A"}
          </div>

          {/* Customer Name */}
          {!customerId && (
            <div className="text-sm text-slate-800 truncate">{quote.customer_name || "N/A"}</div>
          )}
        </div>
      ),
    },
    {
      header: "Dates",
      accessorKey: "quote_dates",
      sortable: false,
      cell: (quote: QuoteRow) => (
        <div className="flex md:grid md:grid-cols-2 gap-2 justify-between md:justify-end ">
          {/* Created Date */}
          <div className="flex flex-col">
            <span className="text-xs text-slate-700">Created</span>
            <span className="text-sm text-slate-1000 dark:text-slate-200">
              {quote.issue_date ? formatDate(quote.issue_date) : "N/A"}
            </span>
          </div>
          {/* Expiry Date */}
          <div className="flex flex-col">
            <span className="text-xs text-slate-700">Expiry</span>
            <span className="text-sm text-slate-1000 dark:text-slate-200">
              {quote.expiration_date ? formatDate(quote.expiration_date) : "N/A"}
            </span>

            {quote.is_expired && (
              <span className="text-[10px] uppercase text-red-600 font-medium">Expired</span>
            )}
          </div>
          {/* Modified Date */}
          <div className="flex flex-col">
            <span className="text-xs text-slate-700">Last updated at</span>
            <span className="text-sm text-slate-1000 dark:text-slate-200">
              {quote.updated_at ? formatDate(quote.updated_at) : "N/A"}
            </span>
          </div>
        </div>
      ),
    },
    {
      header: "Status / Total",
      accessorKey: "status_total",
      sortable: false,
      cell: (quote: QuoteRow) => (
        <div className="flex gap-2 justify-between items-center">
          {/* Total */}
          <div className="flex flex-col">
            <span className="text-xs text-slate-700">Total</span>
            <div className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
              {formatCurrency(Number(quote.total ?? 0), String(quote.currency_symbol ?? ""))}
            </div>

            {/* Deposit info */}
            {quote.deposit_required && quote.status_code === "accepted" && (
              <div className="text-xs text-gray-500 mt-0.5">
                Deposit: {quote.deposit_type}
                {quote.deposit_type === "percent" ? "%" : ""} (
                {formatCurrency(
                  Number(quote.deposit_value ?? 0),
                  String(quote.currency_symbol ?? "")
                )}
                )
              </div>
            )}
          </div>

          {/* Status */}
          <div className="flex flex-col">
            <div className="mt-0.5">
              <StatusBadge status={String(quote.status ?? "")} />
            </div>
          </div>
        </div>
      ),
    },
  ];

  // View quote details
  const router = useRouter();

  const handleQuote = async (quote?: QuoteRow, type?: string) => {
    if (!quote) return;
    if (type === "detail") {
      if (!ensurePermission(quotePermission.canView, "You cannot view quotes.")) {
        return;
      }
      router.push(`/admin/quotes/${quote.id}`);
      return;
    }

    if (type === "edit") {
      if (!ensurePermission(quotePermission.canEdit, "You cannot edit quotes.")) {
        return;
      }
      router.push(`/admin/quotes/${quote.id}/edit`);
      return;
    }

    if (type === "copy") {
      if (!ensurePermission(quotePermission.canCreate, "You cannot duplicate quotes.")) {
        return;
      }
      router.push(`/admin/quotes/create?copy=${quote.id}`);
      return;
    }

    if (type === "preview" || type === "revert") {
      if (!ensurePermission(quotePermission.canView, "You cannot view quotes.")) {
        return;
      }
      router.push(`/admin/quotes/preview/${quote.id}`);
      return;
    }

    // fallback for modal or internal transitions
    await getQuoteById(quote.id, type);
  };

  const resetFilters = () => {
    setSearchQuery(""); // reset search
    setStatusFilter("all"); // reset status
    setquoteDateRange([null, null]); // reset date
  };
  const tableFilterProps: TableFilterProps = {
    pageTitleobj: hideHeader
      ? null
      : {
          title: "Quotes",
          subtitle: "Manage customer quotes",
          actionLabel: quotePermission.canCreate ? "Add Quote" : undefined,
          onAction: quotePermission.canCreate
            ? () => {
                router.push("/admin/quotes/add");
              }
            : undefined,
          onResetFilters: resetFilters,
        },
    onResetFilters: hideHeader ? resetFilters : undefined,
    searchProps: {
      placeholder: "Search quotes...",
      value: searchQuery,
      onChange: e => {
        setCurrentPage(1);
        setSearchQuery(e);
      },
    },
    filterProps: [
      {
        type: "select",
        placeholder: "All Status",
        label: "Status",
        value: statusFilter,
        onChange: (e: string | number) => {
          setParamFilter(false);
          setCurrentPage(1);
          setStatusFilter(e);
        },
        options: [
          { value: "all", label: "All Status" },
          ...(quoteStatus?.length ? quoteStatus.map(({ value, label }) => ({ value, label })) : []),
          { value: "archived", label: "Archived" },
        ],
      },
      {
        type: "dateRange",
        placeholder: "Select date range",
        label: "Date",
        startDate: quoteDateRange[0],
        endDate: quoteDateRange[1],
        onChange: setquoteDateRange,
      },
    ],
    paginationProps: {
      currentPage: currentPage,
      totalPages: totalPages,
      setCurrentPage: setCurrentPage,
      pageSize,
      setPageSize,
      pageSizeOptions: [10, 25, 50, 100],
      totalResults,
    },
    onExport: () => setIsExport(true),
  };
  const quoteContent = (
    <>
      <FullScreenLoader isLoading={isActionLoading} />
      <div className="hidden lg:block">
        <DataTable
          columns={quoteColumns}
          data={quotes?.length ? quotes : []}
          emptyMessage="No quotes found"
          isLoading={isListLoading}
          isSearch={true}
          tableFilterProps={tableFilterProps}
          onRowClick={
            quotePermission.canView ? item => router.push(`/admin/quotes/${item.id}`) : undefined
          }
          onSort={handleSort}
          sortConfig={sortConfig}
        />
      </div>
      <div className="block lg:hidden">
        <DataTable
          columns={quoteColumnsMobile}
          data={quotes?.length ? quotes : []}
          emptyMessage="No quotes found"
          isLoading={isListLoading}
          isSearch={true}
          tableFilterProps={tableFilterProps}
          onRowClick={
            quotePermission.canView ? item => router.push(`/admin/quotes/${item.id}`) : undefined
          }
          onSort={handleSort}
          sortConfig={sortConfig}
        />
      </div>
      {/* Confirmation Modal */}
      {showConfirm && (
        <ConfirmationModal
          isOpen={showConfirm}
          onClose={handleClose}
          onConfirm={handleConfirm}
          title={
            confirmObj?.title || (confirmObj?.type === "delete" ? "Delete Quote" : "Lock Quote")
          }
          message={`Are you sure you want to ${
            confirmObj?.type === "delete" ? "archive" : confirmObj?.type
          } this quote?`}
          confirmText={
            confirmObj?.type === "delete"
              ? "Archive"
              : confirmObj?.type?.charAt(0).toUpperCase() + confirmObj?.type.slice(1).toLowerCase()
          }
          cancelText="Cancel"
          isLoading={isActionLoading}
        />
      )}
      <div />
    </>
  );

  return !showMainLayout ? <MainLayout>{quoteContent}</MainLayout> : quoteContent;
}

export default function Quotes() {
  return (
    <PermissionGuardWrapper module="quotes" action="view">
      <Suspense fallback={<div>Loading...</div>}>
        <QuotesContent />
      </Suspense>
    </PermissionGuardWrapper>
  );
}
