"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";
import { DELETE, GET, HTTP_CALL, PATCH, POST, PUT } from "@/lib/api";
import { usePreviewStore } from "@/store/usePreviewStore";
import {
  MoreVertical,
  MessageSquare,
  Pencil,
  Lock,
  Unlock,
  CheckCircle,
  Download,
  Archive,
  ArchiveRestore,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "../ui/confirm-modal";
import FullScreenLoader from "../ui/FullScreenLoader";
import { ItemCommentsDrawer } from "../quotes/QuoteItemsComments";
import Review from "../quotes/Review";
import { ShareWithCustomerPopup } from "../quotes/ShareWithCustomerModal";

type InvoiceLineItem = Record<string, unknown> & { quantity?: string | number };
type InvoiceSnapshot = Record<string, unknown> & { line_items?: InvoiceLineItem[] };
type InvoiceTopBarInvoice = {
  id?: number;
  uuid?: string;
  customer_email?: string;
  customer_phone_number?: string;
  status?: string;
  payment_status?: string;
  is_archived?: boolean;
  invoice_number?: string | number;
  comments?: unknown[];
};

interface InvoiceTopBarProps {
  invoice?: InvoiceTopBarInvoice | null;
  onRecordPayment?: () => void;
  onMarkAsPaid?: () => void;
  onStatusUpdate?: () => void;
  onPreview: (value: boolean) => void;
}

export function InvoiceTopBar({
  invoice,
  onRecordPayment: _onRecordPayment,
  onMarkAsPaid,
  onStatusUpdate,
  onPreview,
}: InvoiceTopBarProps) {
  const router = useRouter();
  const [isUpdating, setIsUpdating] = useState(false);
  const { setPreviewData } = usePreviewStore();
  const { canDelete, canEdit, canLockUnlock, canTrackDeposits } = useModulePermissions("invoices");
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    status?: string | null;
    action?: "payment" | "lock" | "delete" | "unarchive" | null;
  }>({ open: false, status: null, action: null });
  const [showCommentPanel, setShowCommentPanel] = useState(false);
  const [commentsLog, setCommentsLog] = useState<unknown[]>(invoice?.comments || []);
  const [shareWithCustomer, setShareWithCustomer] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const invoiceId = invoice?.id;
  const isLocked = invoice?.status === "locked";
  const isSent = invoice?.status?.toString()?.toLowerCase() === "sent";
  const isPaid = invoice?.payment_status?.toString()?.toLowerCase() === "paid";
  const hideReviewAndRevert = !invoice?.status
    ? true // Hide buttons until status is known
    : ["locked", "reviewed"].includes(invoice.status.toLowerCase());

  // === Update Payment Status ===
  const handlePaymentStatusChange = async (status: string) => {
    if (!invoiceId) return;
    setIsUpdating(true);

    try {
      if (status.toLowerCase() === "paid") {
        await HTTP_CALL({
          url: `invoices/${invoiceId}/mark-paid`,
          method: POST,
        });
        toast({
          title: "Success",
          description: "Invoice marked as paid successfully.",
        });
      } else {
        await HTTP_CALL({
          url: `invoices/${invoiceId}/payment-status`,
          method: PATCH,
          body: { payment_status: status.toLowerCase() },
        });
        toast({
          title: "Success",
          description: `Payment status updated to ${status}.`,
        });
      }

      onStatusUpdate?.();
    } catch (error: unknown) {
      const e = error as {
        error?: string;
        message?: string;
        response?: { data?: { error?: string; message?: string } };
      };
      const errorMessage =
        e?.error ||
        e?.response?.data?.error ||
        e?.response?.data?.message ||
        e?.message ||
        "Failed to update payment status. Please try again.";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  // === Lock / Unlock Invoice ===
  const handleLockToggle = async () => {
    if (!invoiceId) return;
    setIsUpdating(true);

    try {
      const { data } = await HTTP_CALL({
        url: `invoices/${invoiceId}/lock`,
        method: PUT,
        body: {
          action: isLocked ? "unlock" : "lock",
          reason: "Ready for payment processing",
        },
      });

      const newStatus = data?.status || (isLocked ? "unlocked" : "locked");

      toast({
        title: "Success",
        description: `Invoice is now ${newStatus}.`,
      });

      onStatusUpdate?.();
    } catch (error: unknown) {
      const e = error as {
        error?: string;
        message?: string;
        response?: { data?: { error?: string; message?: string } };
      };
      const errorMessage =
        e?.error ||
        e?.response?.data?.error ||
        e?.response?.data?.message ||
        e?.message ||
        "Failed to toggle lock status. Please try again.";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  // === Confirm modal handler ===
  const handleConfirm = async () => {
    if (confirmModal.action === "payment" && confirmModal.status) {
      await handlePaymentStatusChange(confirmModal.status);
    } else if (confirmModal.action === "lock") {
      await handleLockToggle();
    } else if (confirmModal.action === "delete") {
      if (!invoiceId) return;
      setIsUpdating(true);
      try {
        await HTTP_CALL({ url: `invoices/${invoiceId}`, method: DELETE });
        toast({ title: "Archived", description: "Invoice archived successfully." });
        router.push("/admin/invoices");
      } catch (error: unknown) {
        const e = error as {
          error?: string;
          message?: string;
          response?: { data?: { error?: string; message?: string } };
        };
        const errorMessage =
          e?.error ||
          e?.response?.data?.error ||
          e?.response?.data?.message ||
          e?.message ||
          "Failed to archive invoice. Please try again.";
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setIsUpdating(false);
      }
    } else if (confirmModal.action === "unarchive") {
      if (!invoiceId) return;
      setIsUpdating(true);
      try {
        await HTTP_CALL({ url: `invoices/${invoiceId}/unarchive`, method: POST }); // Assuming POST for unarchive based on listing logic
        toast({ title: "Unarchived", description: "Invoice unarchived successfully." });
        onStatusUpdate?.(); // Refresh data
      } catch (error: unknown) {
        const e = error as {
          error?: string;
          message?: string;
          response?: { data?: { error?: string; message?: string } };
        };
        const errorMessage =
          e?.error ||
          e?.response?.data?.error ||
          e?.response?.data?.message ||
          e?.message ||
          "Failed to unarchive invoice. Please try again.";
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setIsUpdating(false);
      }
    }
    setConfirmModal({ open: false, status: null, action: null });
  };

  // Keep comment count in sync when invoice prop changes
  useEffect(() => {
    setCommentsLog(invoice?.comments || []);
  }, [invoice?.comments]);

  // === Mark as Reviewed ===
  const handleMarkAsReviewed = async (comment: string) => {
    if (!invoiceId) return;
    try {
      await HTTP_CALL({
        url: `invoices/${invoiceId}/mark-reviewed`,
        method: PUT,
        body: {
          action: "review",
          notes: comment,
        },
      });
      toast({
        title: "Reviewed",
        description: "Invoice marked as reviewed successfully.",
      });
      onStatusUpdate?.();
      setShowReview(false);
    } catch (error: unknown) {
      const e = error as { response?: { data?: { message?: string } } };
      toast({
        title: "Error",
        description: e?.response?.data?.message || "Failed to mark as reviewed. Please try again.",
        variant: "destructive",
      });
    }
  };

  // === Revert Changes ===
  const handleRevert = async () => {
    if (!invoiceId) return;
    setIsUpdating(true);
    try {
      const snapshot = (await HTTP_CALL({
        url: `invoices/${invoiceId}/snapshots/latest`,
        method: GET,
      })) as InvoiceSnapshot;

      const snapshotData = {
        ...snapshot,
        isRevert: true,
        line_items: snapshot?.line_items?.map((item: InvoiceLineItem) => ({
          ...item,
          quantity: String(item.quantity ?? ""),
        })),
      };

      setPreviewData(snapshotData);
      router.push(`/admin/invoices/preview`);
    } catch (error: unknown) {
      const e = error as {
        error?: string;
        message?: string;
        response?: { data?: { error?: string; message?: string } };
      };
      toast({
        title: "Error",
        description:
          e?.response?.data?.message ||
          e?.response?.data?.error ||
          e?.message ||
          e?.error ||
          "Failed to load snapshot. Please try again.",
        variant: "destructive",
      });

      setIsUpdating(false);
    }
  };

  // === Download PDF ===
  const handleDownload = async () => {
    if (!invoiceId) return;

    try {
      setIsDownloading(true);
      const blob = await HTTP_CALL({
        method: "GET",
        url: `/invoices/${invoiceId}/pdf`,
        checkAuth: true,
        headers: { Accept: "application/pdf" },
      });

      // Create a download link from the blob
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoice-${invoice?.invoice_number || invoiceId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error: unknown) {
      const e = error as { message?: string };
      toast({
        title: "Error",
        description: e?.message || "Failed to download PDF.",
        variant: "destructive",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePreview = () => {
    setPreviewData(invoice);
    onPreview(true);
  };

  return (
    <>
      <div className="flex-wrap flex justify-between items-center">
        <div className="text-sm pb-2">Invoice {invoice?.invoice_number || "N/A"}</div>

        {/* Right Side: Action Buttons */}
        {canEdit ? (
          <div className="flex-wrap flex items-center gap-3">
            {/* Comment icon */}
            {!invoice?.is_archived && (
              <Button
                variant="ghost"
                onClick={() => {
                  setShowCommentPanel(true);
                }}
                className="relative bg-indigo-50 hover:bg-indigo-100 rounded-lg"
              >
                <MessageSquare className="h-4 w-4" />
                {commentsLog &&
                  Array.isArray(commentsLog) &&
                  commentsLog.filter((e: unknown) => e != null).length > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-white">
                      {commentsLog.filter((e: unknown) => e != null).length}
                    </span>
                  )}
              </Button>
            )}
            <Button onClick={handleDownload} variant="outline" className="text-sm font-medium">
              <Download className="h-4 w-4" />
              Download
            </Button>

            {/* Preview Button */}
            <Button variant="outline" className="text-sm font-medium" onClick={handlePreview}>
              Preview
            </Button>

            {/* Share Invoice Button */}
            {!invoice?.is_archived && (
              <Button
                variant="default"
                className="text-sm font-medium"
                onClick={() => setShareWithCustomer(true)}
              >
                Share Invoice
              </Button>
            )}

            {/* Revert Changes Button */}
            {invoice?.status &&
              ["draft"].includes(invoice.status.toLowerCase()) &&
              !invoice?.is_archived && (
                <Button
                  variant="outline"
                  className="text-sm font-medium"
                  onClick={handleRevert}
                  loading={isUpdating}
                >
                  Revert Changes
                </Button>
              )}

            {/* Mark as Reviewed Button */}
            {!hideReviewAndRevert && !invoice?.is_archived && (
              <Button
                variant="default"
                className="text-sm font-medium"
                onClick={() => setShowReview(true)}
              >
                Mark as Reviewed
              </Button>
            )}

            {/* More Options Dropdown */}
            {((!isLocked && !isSent && !isPaid && !invoice?.is_archived && canEdit) ||
              (!invoice?.is_archived && canLockUnlock) ||
              ((isLocked || isSent) && !isPaid && !invoice?.is_archived && canEdit) ||
              (canDelete && !isPaid)) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="p-2 rounded-full hover:bg-gray-200 transition">
                    <MoreVertical className="h-5 w-5 text-gray-600" />
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="w-48">
                  {!isLocked && !isSent && !isPaid && !invoice?.is_archived && canEdit && (
                    <DropdownMenuItem
                      className="flex items-center gap-2 cursor-pointer"
                      onClick={() => router.push(`/admin/invoices/${invoiceId}/edit`)}
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                  )}
                  {/* <DropdownMenuItem onClick={() => setShareWithCustomer(true)}>
                  Share
                </DropdownMenuItem> */}
                  {!isLocked && !isSent && !isPaid && !invoice?.is_archived && canEdit && (
                    <DropdownMenuSeparator />
                  )}

                  {/* Lock / Unlock */}
                  {!invoice?.is_archived && canLockUnlock && (
                    <DropdownMenuItem
                      className="flex items-center gap-2 cursor-pointer"
                      onClick={() =>
                        setConfirmModal({
                          open: true,
                          action: "lock",
                        })
                      }
                    >
                      {isLocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                      {isLocked ? "Unlock Invoice" : "Lock Invoice"}
                    </DropdownMenuItem>
                  )}
                  {!invoice?.is_archived && canLockUnlock && <DropdownMenuSeparator />}

                  {(isLocked || isSent) && !invoice?.is_archived && canTrackDeposits && (
                    <DropdownMenuSeparator />
                  )}

                  {/* Mark as Paid (only if status is locked or sent and not Paid) */}
                  {(isLocked || isSent) && !isPaid && !invoice?.is_archived && canEdit && (
                    <DropdownMenuItem
                      onClick={onMarkAsPaid}
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <CheckCircle className="h-4 w-4" />
                      Mark as paid
                    </DropdownMenuItem>
                  )}

                  {(isLocked || isSent) && !invoice?.is_archived && canEdit && (
                    <DropdownMenuSeparator />
                  )}

                  {!invoice?.is_archived && canDelete && !isPaid && (
                    <DropdownMenuItem
                      className="flex items-center gap-2 cursor-pointer text-red-600 focus:text-red-600"
                      onClick={() => setConfirmModal({ open: true, action: "delete" })}
                    >
                      <Archive className="h-4 w-4" />
                      Archive
                    </DropdownMenuItem>
                  )}
                  {invoice?.is_archived && canDelete && !isPaid && (
                    <DropdownMenuItem
                      className="flex items-center gap-2 cursor-pointer"
                      onClick={() => setConfirmModal({ open: true, action: "unarchive" })}
                    >
                      <ArchiveRestore className="h-4 w-4" />
                      Unarchive
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        ) : null}
      </div>

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={confirmModal.open}
        onClose={() => setConfirmModal({ open: false, status: null, action: null })}
        onConfirm={handleConfirm}
        title={
          confirmModal.action === "lock"
            ? `${isLocked ? "Unlock" : "Lock"} Invoice`
            : confirmModal.action === "delete"
              ? "Archive Invoice"
              : confirmModal.action === "unarchive"
                ? "Unarchive Invoice"
                : "Confirm Status Change"
        }
        message={
          confirmModal.action === "lock"
            ? `Are you sure you want to ${isLocked ? "unlock" : "lock"} this invoice?`
            : confirmModal.action === "delete"
              ? "Are you sure you want to archive this invoice?"
              : confirmModal.action === "unarchive"
                ? "Are you sure you want to unarchive this invoice?"
                : `Are you sure you want to mark this invoice as "${confirmModal.status}"?`
        }
        confirmText={
          confirmModal.action === "delete"
            ? "Archive"
            : confirmModal.action === "unarchive"
              ? "Unarchive"
              : "Yes, Confirm"
        }
        cancelText="Cancel"
        isLoading={isUpdating}
      />

      {showCommentPanel && (
        <ItemCommentsDrawer
          open={showCommentPanel}
          onOpenChange={setShowCommentPanel}
          quoteId={invoiceId ?? 0}
          quoteStatus={invoice?.status}
          commentsLog={setCommentsLog}
          itemType="invoices"
        />
      )}

      {shareWithCustomer && (
        <ShareWithCustomerPopup
          isOpen={shareWithCustomer}
          onClose={() => setShareWithCustomer(false)}
          quote={invoice ?? null}
          documentType="invoice"
          onSuccess={() => onStatusUpdate?.()}
        />
      )}
      {showReview && (
        <Review
          isOpen={showReview}
          onClose={() => setShowReview(false)}
          onSubmit={(comment: string) => {
            handleMarkAsReviewed(comment);
          }}
        />
      )}
      {isDownloading && <FullScreenLoader isLoading={isDownloading} />}
    </>
  );
}
