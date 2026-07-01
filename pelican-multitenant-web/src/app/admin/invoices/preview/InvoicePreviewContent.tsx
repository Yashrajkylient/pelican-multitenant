"use client";

import { HTTP_CALL, POST, PUT } from "@/lib/api";
import { useEffect, useState } from "react";

import { ArrowLeft } from "lucide-react";
import DocumentPreview from "@/components/quotes/DocumentPreview";
import { toast } from "@/hooks/use-toast";
import { usePreviewStore } from "@/store/usePreviewStore";
import { useRouter } from "next/navigation";

export interface InvoicePreviewContentProps {
  onClose?: (value: boolean) => void;
}

export function InvoicePreviewContent({ onClose }: InvoicePreviewContentProps = {}) {
  const router = useRouter();
  const [invoice, setInvoice] = useState<Record<string, unknown> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { preview } = usePreviewStore();

  useEffect(() => {
    setInvoice((preview as Record<string, unknown> | null) ?? null);
  }, [preview]);

  const handleFormSubmit = async (data: unknown) => {
    const dataRec = data as Record<string, unknown>;
    const sentToCustomer = Boolean(dataRec?.sentToCustomer);
    setIsLoading(true);

    if (Object.prototype.hasOwnProperty.call(dataRec, "sentToCustomer") && !sentToCustomer) {
      try {
        await HTTP_CALL({
          url: `invoices/${String(dataRec?.id ?? "")}/send`,
          method: POST,
          body: { type: "email" },
        });
        toast({ title: "Invoice sent to customer." });
        router.push(`/admin/invoices`);
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to send invoice.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    } else {
      if (sentToCustomer) delete (dataRec as { sentToCustomer?: unknown }).sentToCustomer;
      delete (dataRec as { discount_deleted_at?: unknown }).discount_deleted_at;
      delete (dataRec as { grant_deleted_at?: unknown }).grant_deleted_at;
      const dropKeys = [
        "uuid",
        "tenant_id",
        "invoice_number",
        "total_items",
        "total_vat",
        "total_markup",
        "subtotal",
        "total",
        "opened_on",
        "created_at",
        "updated_at",
        "created_by",
        "updated_by",
        "locked_by",
        "locked_at",
        "lock_reason",
        "discount_deleted_by",
        "discount_restored_at",
        "discount_restored_by",
        "grant_deleted_by",
        "grant_restored_at",
        "grant_restored_by",
        "total_line_items",
        "total_quantity",
        "total_before_discount",
        "total_after_discount",
        "total_before_grant",
        "total_vat_amount",
        "vat_totals",
        "is_paid",
        "paid_on",
        "paid_by",
        "template_id",
        "is_archived",
        "deleted_at",
        "currency_symbol",
        "customer_name",
        "customer_company",
        "customer_email",
        "customer_phone_number",
        "customer_type",
        "customer_status",
        "project_title",
        "project_status",
        "created_by_name",
        "created_by_email",
        "updated_by_name",
        "updated_by_email",
        "locked_by_name",
        "locked_by_email",
        "customer",
        "totals",
        "isRevert",
        "type",
        "profile_picture_url",
      ] as const;
      for (const k of dropKeys) {
        delete (dataRec as Record<string, unknown>)[k];
      }
      const cleanedLineItems = (dataRec.line_items as unknown[] | undefined)?.map(item => {
        const rec = item as Record<string, unknown>;
        // drop server-only / UI-only fields
        const {
          vat_type,
          isDeleted,
          line_item_logs,
          invoice_id,
          created_at,
          updated_at,
          created_by,
          vat_type_name,
          vat_type_value,
          vat_type_description,
          ...rest
        } = rec;
        return rest;
      });
      (dataRec as { line_items?: unknown }).line_items = cleanedLineItems;
      if (!dataRec.deposit_type || dataRec.deposit_type === "") {
        dataRec.deposit_type = "percentage";
      }

      let url = "invoices";
      if (invoice?.id) url = `invoices/${invoice.id}`;

      try {
        const response = await HTTP_CALL({
          method: invoice?.id ? PUT : POST,
          url,
          body: dataRec,
        });

        if (sentToCustomer) {
          await HTTP_CALL({
            url: `invoices/${response?.id}/send`,
            method: POST,
            body: { type: "email" },
          });
          toast({ title: "Invoice sent to customer." });
        } else {
          toast({
            title: `Invoice ${invoice?.id ? "updated" : "created"} successfully.`,
          });
        }
        router.push(`/admin/invoices`);
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to save invoice.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleClose = () => {
    if (onClose) {
      onClose(false);
    } else if (invoice?.id) {
      router.push(`/admin/invoices/${invoice.id}`);
    } else {
      router.push("/admin/invoices");
    }
  };

  if (!invoice) return null;

  return (
    <>
      <div className="pb-4">
        <button
          onClick={handleClose}
          className="flex items-center gap-2 text-base font-medium text-gray-700 hover:text-gray-900"
        >
          <ArrowLeft className="h-5 w-5" />
          Back
        </button>
      </div>
      <DocumentPreview
        document={{ ...invoice, type: "invoice" }}
        onSubmit={handleFormSubmit}
        isLoading={isLoading}
      />
    </>
  );
}
