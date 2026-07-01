"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DELETE, GET, HTTP_CALL } from "@/lib/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FileText, MoreVertical } from "lucide-react";
import {
  calculateLineItemTotals,
  formatCurrency,
  formatDate,
  getErrorMessage,
  sanitizeUrl,
} from "@/lib/utils";
import { use, useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import ConfirmationModal from "@/components/common/ConfirmationModal";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import { InvoicePreviewContent } from "../preview/InvoicePreviewContent";
import { InvoiceTopBar } from "@/components/invoice/InvoiceTopBar";
import LineItemsTable from "@/components/quotes/LineItemsTable";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import RecordPaymentModal from "@/components/invoice/RecordPaymentModal";
import StatusBadge from "@/components/ui/StatusBadge";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";

function InvoiceDetailPageContent({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  type Payment = {
    id: number;
    amount?: number;
    payment_method?: string;
    payment_date?: string;
    payment_note?: string;
  };
  type InvoiceDetail = {
    id: number;
    status?: string;
    payment_status?: string;
    currency_symbol?: string;
    total?: number;
    paid_amount?: number;
    balance_due?: number;
    project_title?: string;
    description?: string;
    title?: string;
    customer_name?: string;
    customer?: { name?: string };
    deposit_required?: boolean;
    deposit_value?: number;
    deposit_type?: string;
    due_date?: string;
    payment_link?: string;
    line_items?: unknown[];
    payments?: Payment[];
  } & Record<string, unknown>;

  type InvoiceLineItem = {
    id: number;
    item_name: string;
    quantity: number;
    unit_cost: number;
    vat_percentage?: number;
    vat_amount?: number;
    markup?: number;
    uniqueVAT?: boolean;
    uniqueMarkup?: boolean;
    comments?: unknown[];
    line_item_logs?: unknown[];
    isDeleted?: boolean;
  };

  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [totals, setTotals] = useState<Record<string, unknown>>({});
  const [showRecordPayment, setShowRecordPayment] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [autoFillRemaining, setAutoFillRemaining] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [expandedNotes, setExpandedNotes] = useState<{ [key: string]: boolean }>({});
  const [openPreview, setOpenPreview] = useState(false);
  const invoicePermission = useModulePermissions("invoices");
  const { canTrackDeposits } = invoicePermission;

  const openRecordPayment = (payment: Payment | null = null, autoFill = false) => {
    if (!canTrackDeposits) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to record payments.",
        variant: "destructive",
      });
      return;
    }
    setSelectedPayment(payment);
    setAutoFillRemaining(autoFill);
    setShowRecordPayment(true);
  };

  const invoiceId = unwrappedParams?.id;

  const fetchInvoice = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await HTTP_CALL({
        url: `invoices/${unwrappedParams.id}`,
        method: GET,
      });

      const responseRec = response as InvoiceDetail;
      const lineItems = (responseRec as { line_items?: unknown }).line_items;
      if (Array.isArray(lineItems)) {
        lineItems.forEach(item => {
          const itemRec = item as Record<string, unknown>;
          const logs = itemRec.line_item_logs;
          const latestLog = Array.isArray(logs)
            ? (logs[0] as Record<string, unknown> | undefined)
            : undefined;
          itemRec.isDeleted = String(latestLog?.log_type ?? "").toLowerCase() === "deleted";
        });
      }

      const totalsRec = (responseRec as { totals?: Record<string, unknown> | null }).totals ?? null;
      if (totalsRec) {
        setTotals({
          subtotal: Number(totalsRec.subtotal ?? 0) || 0,
          total_markup: Number(totalsRec.total_markup ?? 0) || 0,
          discount: Number(totalsRec.discount ?? 0) || 0,
          grant: Number(totalsRec.grant ?? 0) || 0,
          vat_totals: (Array.isArray(totalsRec.vat_totals)
            ? totalsRec.vat_totals
            : []) as unknown[],
          total: Number(totalsRec.total ?? 0) || 0,
        });
      } else {
        const calculatedTotals = calculateLineItemTotals(response);
        setTotals(calculatedTotals);
      }

      setInvoice(responseRec);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to load invoice details"),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [unwrappedParams.id]);

  const safeInvoice = useMemo<InvoiceDetail | null>(() => {
    if (!invoice) return null;
    const id = typeof invoice.id === "number" ? invoice.id : Number(invoice.id ?? 0);
    return { ...invoice, id };
  }, [invoice]);

  useEffect(() => {
    if (!invoicePermission.canView) return;
    if (invoiceId) {
      fetchInvoice();
    }
  }, [invoiceId, fetchInvoice, invoicePermission.canView]);

  const handleDeletePayment = (payment: Payment) => {
    setPaymentToDelete(payment);
    setShowDeleteConfirm(true);
  };

  const confirmDeletePayment = async () => {
    if (!paymentToDelete) return;
    setIsDeleting(true);
    try {
      await HTTP_CALL({
        url: `invoices/${unwrappedParams?.id}/payment/${paymentToDelete?.id}`,
        method: DELETE,
      });
      toast({
        title: "Success",
        description: "Payment deleted successfully",
      });
      setShowDeleteConfirm(false);
      setPaymentToDelete(null);
      fetchInvoice();
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, "Failed to delete payment. Please try again.");
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <MainLayout>
      <FullScreenLoader isLoading={isLoading} />
      {!openPreview ? (
        <div className="flex flex-col gap-6">
          {/* === Top Bar === */}
          <InvoiceTopBar
            invoice={invoice}
            onRecordPayment={() => openRecordPayment(null, false)}
            onMarkAsPaid={() => openRecordPayment(null, true)}
            onStatusUpdate={() => fetchInvoice()}
            onPreview={() => setOpenPreview(true)}
          />

          <div className="flex flex-col lg:flex-row gap-4">
            {/* === Left Column === */}
            <div className="flex-1 flex flex-col gap-4">
              {/* === Invoice Details === */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2 justify-between">
                    <CardTitle className="font-semibold text-lg text-slate-1000">
                      Invoice Details
                    </CardTitle>
                    <StatusBadge status={safeInvoice?.status || "draft"} />
                  </div>
                </CardHeader>

                <CardContent className="space-y-6 p-4 pt-0">
                  {/* === Totals === */}
                  <div>
                    <div className="mb-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-600">Total Value</p>
                        {safeInvoice?.payment_status && (
                          <StatusBadge status={safeInvoice.payment_status} />
                        )}
                      </div>
                      <p className="text-2xl font-bold text-slate-900">
                        {safeInvoice?.total
                          ? formatCurrency(safeInvoice.total, safeInvoice.currency_symbol)
                          : formatCurrency(0, safeInvoice?.currency_symbol)}
                      </p>
                    </div>

                    {/* Paid + Remaining */}
                    <div className="flex justify-between items-center mb-2">
                      <div className="flex flex-col">
                        <span className="text-sm text-slate-600">Paid</span>
                        <span className="font-medium text-[#5F7FDD] text-base">
                          {safeInvoice?.paid_amount
                            ? formatCurrency(safeInvoice.paid_amount, safeInvoice.currency_symbol)
                            : formatCurrency(0, safeInvoice?.currency_symbol)}
                        </span>
                      </div>

                      <div className="flex flex-col">
                        <span className="text-sm text-slate-600">Remaining</span>
                        <span className="font-medium text-[#5F7FDD] text-base">
                          {safeInvoice?.balance_due
                            ? formatCurrency(safeInvoice.balance_due, safeInvoice.currency_symbol)
                            : formatCurrency(0, safeInvoice?.currency_symbol)}
                        </span>
                      </div>
                    </div>

                    {/* Progress bar */}

                    {(() => {
                      const total = Number(safeInvoice?.total) || 0;
                      const paidAmount = Number(safeInvoice?.paid_amount) || 0;

                      let paymentPercentage = 0;

                      if (total > 0) {
                        paymentPercentage = (paidAmount / total) * 100;
                      }

                      paymentPercentage = Math.max(0, Math.min(100, paymentPercentage));

                      const formattedPercentage = paymentPercentage.toFixed(1);

                      return (
                        <>
                          <div className="flex gap-2 items-center">
                            <p className="text-xs text-slate-600 mb-2 w-[100px]">
                              {formattedPercentage}% Paid
                            </p>
                            <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                              <div
                                className="bg-orange-500 h-2 rounded-full transition-all"
                                style={{ width: `${paymentPercentage}%` }}
                              />
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* Project & Customer Info */}
                  <div className="border-t pt-4">
                    <div className="mb-4">
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                        Project
                      </p>
                      <p className="text-base font-semibold text-slate-1000 dark:text-slate-100">
                        {safeInvoice?.project_title || "N/A"}
                      </p>
                    </div>
                    <div className="mb-4">
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mt-2">
                        Description
                      </p>
                      <p className="text-sm font-semibold text-slate-1000 dark:text-slate-100 break-words mb-2">
                        {safeInvoice?.description
                          ? String(safeInvoice.description).length > 200
                            ? `${String(safeInvoice.description).slice(0, 200)}...`
                            : String(safeInvoice.description)
                          : "N/A"}
                      </p>
                    </div>
                    <div className="mb-4">
                      <div>
                        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                          Title
                        </p>
                        <p className="text-sm font-semibold text-slate-1000 dark:text-slate-100">
                          {safeInvoice?.title || "N/A"}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      {/* Left */}
                      <div className="space-y-3">
                        <div>
                          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                            Customer
                          </p>
                          <p className="text-sm font-semibold text-slate-1000 dark:text-slate-100">
                            {safeInvoice?.customer_name ||
                              (safeInvoice?.customer as { name?: string } | undefined)?.name ||
                              "N/A"}
                          </p>
                        </div>

                        <div>
                          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                            Deposit Percentage
                          </p>
                          <p className="text-sm font-semibold text-slate-1000 dark:text-slate-100">
                            {safeInvoice?.deposit_required
                              ? `${safeInvoice?.deposit_value || 0}${
                                  safeInvoice?.deposit_type === "percentage" ? "%" : ""
                                }`
                              : "No"}
                          </p>
                        </div>
                      </div>

                      {/* Right */}
                      <div className="space-y-3">
                        <div>
                          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                            Due Date
                          </p>
                          <p className="text-sm font-semibold text-slate-1000 dark:text-slate-100">
                            {safeInvoice?.due_date ? formatDate(safeInvoice.due_date) : "N/A"}
                          </p>
                        </div>

                        <div>
                          <p className="text-sm font-medium text-[#4A4950] dark:text-slate-400">
                            Payment Link
                          </p>
                          {sanitizeUrl(safeInvoice?.payment_link, "") ? (
                            <a
                              href={sanitizeUrl(safeInvoice?.payment_link, "")}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-semibold text-[#1E40AF] underline break-all"
                            >
                              {String(safeInvoice?.payment_link).length > 50
                                ? `${String(safeInvoice?.payment_link).slice(0, 50)}...`
                                : String(safeInvoice?.payment_link)}
                            </a>
                          ) : (
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              <a
                                href="#"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm font-semibold text-[#1E40AF] underline break-all"
                              >
                                N/A
                              </a>
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* === Record Payment button === */}
                  {(safeInvoice?.status?.toString()?.toLowerCase() === "locked" ||
                    safeInvoice?.status?.toString()?.toLowerCase() === "sent") &&
                  safeInvoice?.balance_due &&
                  canTrackDeposits ? (
                    <Button
                      variant="default"
                      className="w-full"
                      onClick={() => openRecordPayment(null, false)}
                    >
                      Record Payment
                    </Button>
                  ) : null}
                </CardContent>
              </Card>

              {/* === Payment History === */}
              <Card>
                <CardHeader>
                  <CardTitle className="font-semibold text-lg">Payment History</CardTitle>
                </CardHeader>

                <CardContent>
                  {safeInvoice?.payments?.length ? (
                    <div className="space-y-4">
                      {safeInvoice?.payments?.map(payment => {
                        const isExpanded = expandedNotes[payment.id] || false;
                        const maxLength = 50;
                        const isLong = (payment.payment_note?.length ?? 0) > maxLength;
                        const displayText = isExpanded
                          ? payment.payment_note
                          : payment.payment_note?.slice(0, maxLength) + (isLong ? "..." : "");

                        return (
                          <div
                            key={payment?.id}
                            className="border border-[#ECF1FA] rounded-lg bg-[#F7F9FD] p-4 hover:bg-gray-50 transition-colors"
                          >
                            <div className="flex justify-between items-start mb-2">
                              <span className="font-semibold text-gray-900">
                                {formatCurrency(payment?.amount ?? 0, safeInvoice?.currency_symbol)}
                              </span>

                              {/* {invoice?.status !== "locked" && ( */}
                              {!safeInvoice?.is_archived && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-6 w-6">
                                      <MoreVertical className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem
                                      onClick={() => openRecordPayment(payment, false)}
                                    >
                                      Edit
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => handleDeletePayment(payment)}
                                      className="focus:text-red-600"
                                    >
                                      Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                              {/* )} */}
                            </div>

                            <div className="text-sm text-gray-800">
                              {payment?.payment_method} • {formatDate(payment?.payment_date ?? "")}
                            </div>

                            {payment?.payment_note && (
                              <div className="flex items-start gap-2 mt-2 ml-4 min-w-0">
                                <FileText strokeWidth={4} className="h-4 w-4 flex-shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-semibold text-slate-900 mb-1">
                                    Customer Note:
                                  </p>
                                  <p
                                    className="text-xs text-gray-500 break-words whitespace-pre-wrap"
                                    style={{ wordBreak: "break-word", overflowWrap: "anywhere" }}
                                  >
                                    {displayText}
                                    {isLong && (
                                      <button
                                        onClick={() =>
                                          setExpandedNotes(prev => ({
                                            ...prev,
                                            [payment.id]: !isExpanded,
                                          }))
                                        }
                                        className="text-[#433DD6] ml-1 hover:underline"
                                      >
                                        {isExpanded ? "Show less" : "Show more"}
                                      </button>
                                    )}
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 text-center py-4">No payments recorded</p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* === Right Column - Line Items === */}
            {/* <div className="flex-1 md:max-w-full max-w-[396px] tab-mobile-width"> */}
            <div className="flex-1 tab-mobile-width line-item-section-table">
              <Card>
                <CardHeader>
                  <CardTitle className="font-semibold text-lg">Line Items</CardTitle>
                </CardHeader>
                <CardContent>
                  {Array.isArray(safeInvoice?.line_items) && safeInvoice.line_items.length > 0 ? (
                    <LineItemsTable
                      editable={false}
                      showActions={false}
                      items={safeInvoice.line_items
                        .map((item): InvoiceLineItem | null => {
                          const rec = item as Record<string, unknown>;
                          const id = Number(rec.id ?? 0);
                          const item_name = String(rec.item_name ?? "");
                          const quantity = Number(rec.quantity ?? 0);
                          const unit_cost = Number(rec.unit_cost ?? 0);
                          if (!id || !item_name) return null;

                          return {
                            id,
                            item_name,
                            quantity,
                            unit_cost,
                            ...(rec.vat_percentage == null
                              ? {}
                              : { vat_percentage: Number(rec.vat_percentage) }),
                            ...(rec.vat_amount == null
                              ? {}
                              : { vat_amount: Number(rec.vat_amount) }),
                            ...(rec.markup == null ? {} : { markup: Number(rec.markup) }),
                            ...(rec.uniqueVAT == null ? {} : { uniqueVAT: Boolean(rec.uniqueVAT) }),
                            ...(rec.uniqueMarkup == null
                              ? {}
                              : { uniqueMarkup: Boolean(rec.uniqueMarkup) }),
                            ...(Array.isArray(rec.comments)
                              ? { comments: rec.comments as unknown[] }
                              : {}),
                            ...(Array.isArray(rec.line_item_logs)
                              ? { line_item_logs: rec.line_item_logs as unknown[] }
                              : {}),
                            ...(rec.isDeleted == null ? {} : { isDeleted: Boolean(rec.isDeleted) }),
                          };
                        })
                        .filter((x): x is InvoiceLineItem => x != null)}
                      quoteData={safeInvoice}
                      totals={totals}
                    />
                  ) : (
                    <p className="text-sm text-slate-500 text-center py-8">No line items</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      ) : (
        <InvoicePreviewContent onClose={() => setOpenPreview(false)} />
      )}

      {/* === Modals === */}
      {showRecordPayment && (
        <RecordPaymentModal
          isOpen={showRecordPayment}
          onClose={() => {
            setAutoFillRemaining(false);
            setShowRecordPayment(false);
          }}
          invoiceId={safeInvoice?.id ?? 0}
          invoiceTotal={Number(safeInvoice?.total) || 0}
          paidAmount={safeInvoice?.paid_amount || 0}
          onSuccess={() => fetchInvoice()}
          payment={selectedPayment}
          autoFillRemaining={autoFillRemaining}
          currencySymbol={safeInvoice?.currency_symbol}
        />
      )}

      {showDeleteConfirm && (
        <ConfirmationModal
          isOpen={showDeleteConfirm}
          onClose={() => {
            setShowDeleteConfirm(false);
            setPaymentToDelete(null);
          }}
          onConfirm={confirmDeletePayment}
          title="Delete Payment"
          message="Are you sure you want to delete this payment? This action cannot be undone."
          confirmText="Delete"
          cancelText="Cancel"
          isLoading={isDeleting}
        />
      )}
    </MainLayout>
  );
}

export default function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PermissionGuardWrapper module="invoices" action="view">
      <InvoiceDetailPageContent params={params} />
    </PermissionGuardWrapper>
  );
}
