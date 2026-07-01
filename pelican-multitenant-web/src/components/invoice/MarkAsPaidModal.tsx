"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { HTTP_CALL, POST } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { useState } from "react";
import { getErrorMessage } from "@/lib/utils";

interface MarkAsPaidModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceId: number;
  invoiceTotal: number;
  paidAmount: number;
  onSuccess: () => void;
  currencySymbol?: string;
}

export function MarkAsPaidModal({
  isOpen,
  onClose,
  invoiceId,
  invoiceTotal,
  paidAmount,
  onSuccess,
  currencySymbol,
}: MarkAsPaidModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const remainingBalance = invoiceTotal - paidAmount;

  const handleConfirm = async () => {
    if (remainingBalance <= 0) {
      toast({
        title: "Already Paid",
        description: "This invoice is already fully paid",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      // Use the mark-paid API endpoint
      await HTTP_CALL({
        url: `invoices/${invoiceId}/mark-paid`,
        method: POST,
      });

      toast({
        title: "Success",
        description: "Invoice marked as paid successfully",
      });

      onSuccess();
      onClose();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to mark invoice as paid. Please try again."),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && !isSubmitting && onClose()}>
      <DialogContent className="sm:max-w-[600px] p-0 pb-6">
        <DialogHeader className="px-6 pt-6">
          <DialogTitle className="text-xl font-bold text-slate-900">Mark as Paid</DialogTitle>
        </DialogHeader>

        <div className="px-6 space-y-6">
          {/* Check Details Section */}
          <div className="space-y-2">
            <h3 className="text-base font-semibold text-slate-900">Check Details</h3>
            <p className="text-sm text-slate-600">
              Please check the details below. If you&apos;re satisfied, swipe to confirm completion
              of payment.
            </p>
            <p className="text-xs text-slate-500">Don&apos;t worry; you can add details later.</p>
          </div>

          {/* Financial Summary */}
          <div className="space-y-4">
            {/* Total Value */}
            <div>
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                Total Value
              </p>
              <p className="text-3xl font-bold text-slate-900 dark:text-slate-100">
                {formatCurrency(invoiceTotal, currencySymbol)}
              </p>
            </div>

            <div className="flex justify-between items-start gap-8">
              <div className="flex flex-col">
                <span className="text-sm text-slate-600 dark:text-slate-400">Paid</span>
                <span className="text-base font-semibold text-blue-600">
                  {formatCurrency(paidAmount, currencySymbol)}
                </span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-sm text-slate-600 dark:text-slate-400">Remaining</span>
                <span className="text-base font-semibold text-blue-600">
                  {formatCurrency(Math.max(remainingBalance, 0), currencySymbol)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Confirm Button */}
        <div className="px-6 pt-4">
          <Button
            onClick={handleConfirm}
            disabled={isSubmitting}
            variant="default"
            loading={isSubmitting}
            className="w-full"
          >
            Confirm
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
