"use client";

import {
  Archive,
  ArchiveRestore,
  BadgeCheck,
  CreditCard,
  Edit,
  Eye,
  MoreHorizontal,
} from "lucide-react";
import { DELETE, GET, HTTP_CALL, POST, PUT } from "@/lib/api";
import DataTable, { TableFilterProps } from "@/components/ui/DataTable";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatCurrency, formatDate, getErrorMessage, isCustomerRoute } from "@/lib/utils";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import MainLayout from "@/components/layouts/MainLayout";
import RecordPaymentModal from "@/components/invoice/RecordPaymentModal";
import StatusBadge from "@/components/ui/StatusBadge";
import dayjs from "dayjs";
import { exportToCSV } from "@/services/commonService";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useDashboardEmbedOptions } from "@/components/dashboard/DashboardEmbedContext";
import { getSearchParam, safePathname } from "@/lib/nextNavigation";
import FullScreenLoader from "@/components/ui/FullScreenLoader";

type InvoiceRow = {
  id: number;
  invoice_number?: string | number;
  title?: string;
  customer_name?: string;
  status?: string;
  payment_status?: string;
  is_archived?: boolean;
  is_overdue?: boolean;
  due_date?: string;
  updated_at?: string;
  issue_date?: string;
  total?: number;
  paid_amount?: number;
  balance_due?: number;
  currency_symbol?: string;
};

export function InvoicesPageContent(
  props: { customerId?: string | number | null; hideHeader?: boolean; hideDelete?: boolean } = {}
) {
  const dashEmbed = useDashboardEmbedOptions();
  const customerId = props.customerId ?? null;
  const hideHeader = props.hideHeader ?? dashEmbed?.hideHeader ?? false;
  const hideDelete = props.hideDelete ?? dashEmbed?.hideDelete ?? false;
  const pathname = safePathname(usePathname());
  const router = useRouter();
  const searchParams = useSearchParams();
  const showMainLayout = hideHeader || isCustomerRoute(pathname);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<number | string>("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<number | string>("all");
  const [invoiceDateFilter, setInvoiceDateFilter] = useState<Date | undefined>();
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [invoiceStatus, setInvoiceStatus] = useState<Array<{ value: string; label: string }>>([]);
  const [isListLoading, setIsListLoading] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [totalResults, setTotalResults] = useState<number | string>(0);
  const [isExport, setIsExport] = useState<boolean>(false);

  const { logout } = useAuth();

  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmObj, setConfirmObj] = useState({ id: 0, type: "", title: "" });
  const [showRecordPayment, setShowRecordPayment] = useState(false);
  const [autoFillRemaining, setAutoFillRemaining] = useState(false);
  const [modalInvoice, setModalInvoice] = useState<InvoiceRow | null>(null);
  const [refreshKey, setRefreshKey] = useState<string | null>(null);
  const invoicePermission = useModulePermissions("invoices");
  const [paramFilter, setParamFilter] = useState<boolean>(true);
  const [sortConfig, setSortConfig] = useState<{
    key: string | null;
    direction: "asc" | "desc" | null;
  }>({
    key: null,
    direction: null,
  });

  const paymentStatusParam = getSearchParam(searchParams, "status");
  const skipNext = useRef(false);

  useEffect(() => {
    const refreshParam = getSearchParam(searchParams, "refresh");
    setRefreshKey(refreshParam);
  }, [searchParams]);

  useEffect(() => {
    if (paymentStatusParam) {
      setParamFilter(true);
      setPaymentStatusFilter(paymentStatusParam);
    } else {
      setParamFilter(false);
      setPaymentStatusFilter("all");
    }
  }, [paymentStatusParam]);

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

  const fetchInvoiceStatus = useCallback(async () => {
    try {
      const res = await HTTP_CALL({ url: "quotes/statuses", method: GET });
      setInvoiceStatus(res?.data || []);
    } catch (error) {
      showError(error);
    }
  }, [showError]);

  const fetchInvoices = useCallback(async () => {
    setIsListLoading(true);
    try {
      const params: Record<string, unknown> = {
        page: currentPage,
        pageSize: pageSize,
        ...(debouncedSearchQuery && { search: debouncedSearchQuery }),
        ...(paramFilter && paymentStatusParam && paymentStatusParam !== "all"
          ? { payment_status: paymentStatusParam }
          : paymentStatusFilter && paymentStatusFilter !== "all"
            ? { payment_status: paymentStatusFilter }
            : {}),
        ...(statusFilter !== "all" && statusFilter !== "archived" && statusFilter !== ""
          ? { status: statusFilter }
          : {}),
        ...(statusFilter === "archived" && { is_archived: true }),
        ...(paymentStatusFilter && paymentStatusFilter !== "all"
          ? { payment_status: paymentStatusFilter }
          : {}),
        ...(invoiceDateFilter && { due_date: dayjs(invoiceDateFilter).format("YYYY/MM/DD") }),
        ...(customerId && { customer_id: customerId }),
        ...(sortConfig.key && { sortBy: sortConfig.key }),
        ...(sortConfig.direction && { sortOrder: sortConfig.direction }),
      };

      if (isExport) {
        delete params.page;
        delete params.pageSize;
        params.action = "export";
        await exportToCSV(params, "invoices", "invoices");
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

      const res = await HTTP_CALL({
        method: GET,
        url: `invoices${query}`,
      });

      setInvoices(Array.isArray(res?.data) ? (res.data as InvoiceRow[]) : []);
      setTotalPages(res?.meta?.total_pages || 1);
      setCurrentPage(res?.meta?.current_page || 1);
      setTotalResults(res?.meta?.total ?? res?.meta?.total_records ?? 0);
    } catch (error) {
      showError(error);
    } finally {
      setIsListLoading(false);
    }
  }, [
    currentPage,
    pageSize,
    debouncedSearchQuery,
    paramFilter,
    paymentStatusParam,
    paymentStatusFilter,
    statusFilter,
    invoiceDateFilter,
    customerId,
    sortConfig,
    isExport,
    showError,
  ]);

  const handleConfirm = async () => {
    await invoiceOperations(confirmObj.id, confirmObj.type, confirmObj.title);
    handleClose();
  };

  const handleClose = () => {
    setConfirmObj({ id: 0, type: "", title: "" });
    setShowConfirm(false);
  };

  const invoiceOperations = async (id: number, type: string, title: string, body?: unknown) => {
    if (type === "delete" && !invoicePermission.canDelete) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to delete invoices.",
        variant: "destructive",
      });
      return;
    }

    if (["lock", "unlock"].includes(type) && !invoicePermission.canLockUnlock) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to lock or unlock invoices.",
        variant: "destructive",
      });
      return;
    }

    if (type === "pdf" && !invoicePermission.canView) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to download invoices.",
        variant: "destructive",
      });
      return;
    }

    setIsActionLoading(true);
    try {
      const configUrl =
        type === "pdf"
          ? `invoices/general/${id}/${type}`
          : type === "delete"
            ? `invoices/${id}`
            : type === "unarchive"
              ? `invoices/${id}/unarchive`
              : `invoices/${id}/${type}`;
      const configMethod =
        type === "pdf"
          ? GET
          : type === "delete"
            ? DELETE
            : ["lock", "unlock"].includes(type)
              ? PUT
              : POST;

      const config: import("@/lib/api").HTTPProps = { url: configUrl, method: configMethod };
      if (body) config.body = body;
      if (type === "pdf") config.headers = { Accept: "application/pdf" };

      const response = await HTTP_CALL(config);

      if (type === "pdf") {
        const blob = await response;
        const disposition = response?.headers?.get("Content-Disposition");
        let filename = "invoice.pdf";
        if (disposition && disposition.includes("filename=")) {
          const match = disposition.match(/filename="?([^"]+)"?/);
          if (match?.[1]) filename = match[1];
        }

        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      } else {
        fetchInvoices();
        toast({ title, description: `${response?.message}` });
      }
    } catch (error) {
      showError(error);
    } finally {
      setIsActionLoading(false);
    }
  };

  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }

    if (isExport) {
      fetchInvoices().finally(() => {
        skipNext.current = true;
        setIsExport(false);
      });
      return;
    }
    fetchInvoices();
  }, [fetchInvoices, isExport, refreshKey]);

  useEffect(() => {
    setCurrentPage(1);
  }, [pageSize]);

  useEffect(() => {
    fetchInvoiceStatus();
  }, [fetchInvoiceStatus]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const resetFilters = () => {
    setSearchQuery("");
    setDebouncedSearchQuery("");
    setStatusFilter("all");
    setPaymentStatusFilter("all");
    setParamFilter(false);
    setInvoiceDateFilter(undefined);
    setCurrentPage(1);
  };

  const tableFilterProps: TableFilterProps = {
    pageTitleobj: hideHeader
      ? null
      : {
          title: "Invoices",
          subtitle: "Manage invoices",
          actionLabel: invoicePermission.canCreate ? "Add Invoice" : undefined,
          onAction: invoicePermission.canCreate
            ? () => router.push("/admin/invoices/add")
            : undefined,
          onResetFilters: resetFilters,
        },
    onResetFilters: hideHeader ? resetFilters : undefined,
    searchProps: {
      placeholder: "Search invoices...",
      value: searchQuery,
      onChange: e => {
        setCurrentPage(1);
        setSearchQuery(e);
      },
    },
    filterProps: [
      {
        type: "select",
        placeholder: "All Delivery Status",
        label: "Delivery Status",
        value: statusFilter,
        onChange: (e: string | number) => {
          setCurrentPage(1);
          setStatusFilter(e);
        },
        options: invoiceStatus?.length
          ? [
              { value: "all", label: "All Delivery Status" },
              ...invoiceStatus
                .filter(
                  ({ value }) => !["approved", "rejected", "invoiced"].includes(value.toLowerCase())
                )
                .map(({ value, label }) => ({ value, label })),
              { label: "Archived", value: "archived" },
            ]
          : [],
      },
      {
        type: "select",
        placeholder: "All Payment Status",
        label: "Payment Status",
        value: paymentStatusFilter,
        onChange: (e: string | number) => {
          setParamFilter(false);
          setCurrentPage(1);
          setPaymentStatusFilter(e);
        },
        options: [
          { value: "all", label: "All Payment Status" },
          { value: "unpaid", label: "Unpaid" },
          { value: "overdue", label: "Overdue" },
          { value: "paid", label: "Paid" },
        ],
      },
      {
        type: "date",
        placeholder: "dd/mm/yyyy",
        label: "Due Date",
        value: invoiceDateFilter,
        onChange: (e: Date | undefined) => {
          setCurrentPage(1);
          setInvoiceDateFilter(e);
        },
      },
    ],
    paginationProps: {
      currentPage,
      totalPages,
      setCurrentPage,
      pageSize,
      setPageSize,
      pageSizeOptions: [10, 25, 50, 100],
      totalResults,
    },
    onExport: () => setIsExport(true),
  };

  const invoiceColumns = [
    {
      header: "Invoice",
      accessorKey: "title",
      sortable: true,
      cell: (invoice: InvoiceRow) => (
        <div className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 truncate max-w-[200px]">
          <span className="block truncate">{invoice.title ?? ""}</span>
        </div>
      ),
    },
    ...(!customerId
      ? [
          {
            header: "Customer Name",
            accessorKey: "customer_name",
            sortable: true,
            cell: (invoice: InvoiceRow) => <div>{invoice.customer_name ?? ""}</div>,
          },
        ]
      : []),
    {
      header: "Payment Status",
      accessorKey: "payment_status",
      sortable: true,
      cell: (invoice: InvoiceRow) => <StatusBadge status={invoice.payment_status ?? ""} />,
    },
    {
      header: "ID",
      accessorKey: "invoice_number",
      sortable: true,
      cell: (invoice: InvoiceRow) => <div>{invoice.invoice_number}</div>,
    },
    {
      header: "Delivery status",
      accessorKey: "status",
      sortable: true,
      cell: (invoice: InvoiceRow) => <StatusBadge status={invoice.status ?? ""} />,
    },
    {
      header: "Due Date",
      accessorKey: "due_date",
      sortable: true,
      cell: (invoice: InvoiceRow & { is_overdue?: boolean }) => (
        <div
          className={`text-sm ${invoice.is_overdue ? "text-red-600 font-medium" : "text-gray-600"}`}
        >
          {formatDate(invoice.due_date ?? "")}
          {invoice.is_overdue && <span className="block text-xs">OVERDUE</span>}
        </div>
      ),
    },
    {
      header: "Total",
      accessorKey: "total",
      sortable: true,
      cell: (invoice: InvoiceRow) => (
        <div className="font-medium">
          {formatCurrency(Number(invoice.total ?? 0), String(invoice.currency_symbol ?? ""))}
        </div>
      ),
    },
    {
      header: "Paid",
      accessorKey: "paid_amount",
      sortable: true,
      cell: (invoice: InvoiceRow & { paid_amount?: number }) => (
        <div className="font-medium">
          {formatCurrency(Number(invoice.paid_amount ?? 0), String(invoice.currency_symbol ?? ""))}
        </div>
      ),
    },
    {
      header: "Remaining",
      accessorKey: "balance_due",
      sortable: true,
      cell: (invoice: InvoiceRow & { balance_due?: number }) => (
        <div className="font-medium">
          {formatCurrency(Number(invoice.balance_due ?? 0), String(invoice.currency_symbol ?? ""))}
        </div>
      ),
    },
    {
      header: "Actions",
      accessorKey: "actions",
      cell: (
        invoice: InvoiceRow & { payment_status?: string; status?: string; is_archived?: boolean }
      ) => {
        const status = invoice?.status?.toString()?.toLowerCase();
        const paymentStatus = invoice?.payment_status?.toString()?.toLowerCase();

        const isLocked = status === "locked";
        const isSent = status === "sent";
        const isPaid = paymentStatus === "paid";

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end">
              {invoicePermission.canView ? (
                <DropdownMenuItem onClick={() => router.push(`/admin/invoices/${invoice.id}`)}>
                  <Eye className="mr-2 h-4 w-4" />
                  View Details
                </DropdownMenuItem>
              ) : null}

              {(isLocked || isSent) &&
              invoicePermission.canTrackDeposits &&
              !invoice.is_archived &&
              invoice.balance_due ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      setModalInvoice(invoice);
                      setAutoFillRemaining(false);
                      setShowRecordPayment(true);
                    }}
                  >
                    <CreditCard className="mr-2 h-4 w-4" />
                    Record Payment
                  </DropdownMenuItem>
                </>
              ) : null}

              {(isLocked || isSent) &&
              !isPaid &&
              invoicePermission.canEdit &&
              !invoice.is_archived ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      setModalInvoice(invoice);
                      setAutoFillRemaining(true);
                      setShowRecordPayment(true);
                    }}
                  >
                    <BadgeCheck className="mr-2 h-4 w-4" />
                    Mark as Paid
                  </DropdownMenuItem>
                </>
              ) : null}

              {!isLocked &&
              !isSent &&
              !isPaid &&
              invoicePermission.canEdit &&
              !invoice.is_archived ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => router.push(`/admin/invoices/${invoice.id}/edit`)}
                  >
                    <Edit className="mr-2 h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                </>
              ) : null}

              {!hideDelete && invoicePermission.canDelete && !invoice.is_archived && !isPaid ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-red-600"
                    onClick={() => {
                      setShowConfirm(true);
                      setConfirmObj({
                        id: invoice?.id,
                        type: "delete",
                        title: "Archive Invoice",
                      });
                    }}
                  >
                    <Archive className="mr-2 h-4 w-4" />
                    Archive
                  </DropdownMenuItem>
                </>
              ) : null}

              {invoicePermission.canDelete && invoice.is_archived && !isPaid ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      setShowConfirm(true);
                      setConfirmObj({
                        id: invoice?.id,
                        type: "unarchive",
                        title: "Unarchive Invoice",
                      });
                    }}
                  >
                    <ArchiveRestore className="mr-2 h-4 w-4" />
                    Unarchive
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  const invoiceColumnsMobile = [
    {
      header: "Invoice",
      accessorKey: "invoice",
      cell: (
        invoice: InvoiceRow & { is_overdue?: boolean; paid_amount?: number; balance_due?: number }
      ) => {
        const status = invoice?.status?.toString()?.toLowerCase();
        const paymentStatus = invoice?.payment_status?.toString()?.toLowerCase();

        const isLocked = status === "locked";
        const isSent = status === "sent";
        const isPaid = paymentStatus === "paid";

        return (
          <div className="flex justify-between items-center  gap-2">
            <div className="text-sm flex gap-2 items-center font-medium text-slate-700">
              #{invoice.invoice_number || "N/A"}
              <StatusBadge status={invoice.status ?? ""} />
            </div>

            <div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <span className="sr-only">Open menu</span>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  {invoicePermission.canView ? (
                    <DropdownMenuItem onClick={() => router.push(`/admin/invoices/${invoice.id}`)}>
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                  ) : null}

                  {(isLocked || isSent) &&
                  invoicePermission.canTrackDeposits &&
                  !invoice.is_archived &&
                  invoice.balance_due ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => {
                          setModalInvoice(invoice);
                          setAutoFillRemaining(false);
                          setShowRecordPayment(true);
                        }}
                      >
                        <CreditCard className="mr-2 h-4 w-4" />
                        Record Payment
                      </DropdownMenuItem>
                    </>
                  ) : null}

                  {(isLocked || isSent) &&
                  !isPaid &&
                  invoicePermission.canEdit &&
                  !invoice.is_archived ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => {
                          setModalInvoice(invoice);
                          setAutoFillRemaining(true);
                          setShowRecordPayment(true);
                        }}
                      >
                        <BadgeCheck className="mr-2 h-4 w-4" />
                        Mark as Paid
                      </DropdownMenuItem>
                    </>
                  ) : null}

                  {!isLocked &&
                  !isSent &&
                  !isPaid &&
                  invoicePermission.canEdit &&
                  !invoice.is_archived ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => router.push(`/admin/invoices/${invoice.id}/edit`)}
                      >
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                    </>
                  ) : null}

                  {!hideDelete && invoicePermission.canDelete && !invoice.is_archived && !isPaid ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-red-600"
                        onClick={() => {
                          setShowConfirm(true);
                          setConfirmObj({
                            id: invoice.id,
                            type: "delete",
                            title: "Archive Invoice",
                          });
                        }}
                      >
                        <Archive className="mr-2 h-4 w-4" />
                        Archive
                      </DropdownMenuItem>
                    </>
                  ) : null}

                  {invoicePermission.canDelete && invoice.is_archived && !isPaid ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => {
                          setShowConfirm(true);
                          setConfirmObj({
                            id: invoice.id,
                            type: "unarchive",
                            title: "Unarchive Invoice",
                          });
                        }}
                      >
                        <ArchiveRestore className="mr-2 h-4 w-4" />
                        Unarchive
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        );
      },
    },
    {
      header: "Invoice / Customer",
      accessorKey: "invoice_customer",
      sortable: true,
      cell: (invoice: InvoiceRow) => (
        <div className="flex flex-col">
          <div className="font-medium text-slate-1000 dark:text-slate-200 text-base truncate">
            {invoice.title || "N/A"}
          </div>

          {!customerId && (
            <div className="text-sm text-slate-800 truncate">{invoice.customer_name || "N/A"}</div>
          )}
        </div>
      ),
    },
    {
      header: "Due Date / Payment",
      accessorKey: "due_payment",
      sortable: false,
      cell: (invoice: InvoiceRow & { is_overdue?: boolean }) => (
        <div className="flex gap-2 justify-between ">
          <div>
            <span className="block text-xs text-slate-700 mb-0.5">Due Date</span>

            <div className="text-sm text-slate-1000">
              {invoice.due_date ? formatDate(invoice.due_date) : "N/A"}
              {invoice.is_overdue && <span className="block text-xs uppercase">Overdue</span>}
            </div>
          </div>

          <div>
            <span className="block text-xs text-slate-700 mb-0.5">Payment Status</span>
            <StatusBadge status={invoice.payment_status ?? ""} />
          </div>
        </div>
      ),
    },
    {
      header: "Amount Summary",
      accessorKey: "amount_summary",
      sortable: false,
      cell: (invoice: InvoiceRow & { paid_amount?: number; balance_due?: number }) => (
        <div className="flex justify-between gap-2">
          <div>
            <span className="block text-xs text-slate-700 mb-0.5">Total</span>
            <div className="font-medium text-base text-slate-1000">
              {formatCurrency(Number(invoice.total ?? 0), String(invoice.currency_symbol ?? ""))}
            </div>
          </div>

          <div>
            <span className="block text-xs text-slate-700 mb-0.5">Paid</span>
            <div className="font-medium text-base text-slate-1000">
              {formatCurrency(
                Number(invoice.paid_amount ?? 0),
                String(invoice.currency_symbol ?? "")
              )}
            </div>
          </div>

          <div>
            <span className="block text-xs text-slate-700 mb-0.5 min-w-[85px]">Remaining</span>
            <div className="font-medium text-base text-slate-1000">
              {formatCurrency(
                Number(invoice.balance_due ?? 0),
                String(invoice.currency_symbol ?? "")
              )}
            </div>
          </div>
        </div>
      ),
    },
  ];

  const invoiceContent = (
    <>
      <FullScreenLoader isLoading={isActionLoading} />
      <div className="hidden lg:block">
        <DataTable
          columns={invoiceColumns}
          data={invoices}
          emptyMessage="No invoices found"
          isLoading={isListLoading}
          isSearch={true}
          tableFilterProps={tableFilterProps}
          onRowClick={
            invoicePermission.canView
              ? item => router.push(`/admin/invoices/${item.id}`)
              : undefined
          }
          sortConfig={sortConfig}
          onSort={handleSort}
        />
      </div>
      <div className="block lg:hidden">
        <DataTable
          columns={invoiceColumnsMobile}
          data={invoices}
          emptyMessage="No invoices found"
          isLoading={isListLoading}
          isSearch={true}
          tableFilterProps={tableFilterProps}
          onRowClick={
            invoicePermission.canView
              ? item => router.push(`/admin/invoices/${item.id}`)
              : undefined
          }
        />
      </div>

      {modalInvoice && (
        <RecordPaymentModal
          isOpen={showRecordPayment}
          onClose={() => {
            setShowRecordPayment(false);
            setAutoFillRemaining(false);
            setModalInvoice(null);
          }}
          invoiceId={modalInvoice.id}
          invoiceTotal={Number(modalInvoice.total) || 0}
          paidAmount={modalInvoice.paid_amount || 0}
          onSuccess={() => {
            fetchInvoices();
            setShowRecordPayment(false);
            setModalInvoice(null);
          }}
          payment={null}
          autoFillRemaining={autoFillRemaining}
          currencySymbol={modalInvoice.currency_symbol}
        />
      )}

      {showConfirm && (
        <ConfirmationModal
          isOpen={showConfirm}
          onClose={handleClose}
          onConfirm={handleConfirm}
          title={
            confirmObj?.title || (confirmObj?.type === "delete" ? "Delete Invoice" : "Lock Invoice")
          }
          message={`Are you sure you want to ${confirmObj?.type === "delete" ? "archive" : confirmObj?.type} this invoice?`}
          confirmText={
            confirmObj?.type === "delete"
              ? "Archive"
              : confirmObj?.type?.charAt(0).toUpperCase() + confirmObj?.type.slice(1).toLowerCase()
          }
          cancelText="Cancel"
          isLoading={isActionLoading}
        />
      )}
    </>
  );

  return !showMainLayout ? <MainLayout>{invoiceContent}</MainLayout> : invoiceContent;
}
