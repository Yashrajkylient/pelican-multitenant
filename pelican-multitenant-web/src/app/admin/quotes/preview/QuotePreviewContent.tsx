"use client";

import { HTTP_CALL, POST, PUT } from "@/lib/api";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import DocumentPreview from "@/components/quotes/DocumentPreview";
import { toast } from "@/hooks/use-toast";
import { usePreviewStore } from "@/store/usePreviewStore";
import { useRouter } from "next/navigation";

export interface QuotePreviewContentProps {
  onClose?: () => void;
}

export function QuotePreviewContent({ onClose }: QuotePreviewContentProps = {}) {
  const router = useRouter();
  const onBack = onClose ?? (() => router.back());
  const [quote, setQuote] = useState<Record<string, unknown> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { preview } = usePreviewStore();

  useEffect(() => {
    setQuote((preview as Record<string, unknown> | null) ?? null);
  }, [preview]);

  const handleFormSubmit = async (data: unknown) => {
    const dataRec = data as Record<string, unknown>;
    const sentToCustomer = Boolean(dataRec?.sentToCustomer);
    setIsLoading(true);
    if (Object.prototype.hasOwnProperty.call(dataRec, "sentToCustomer") && !sentToCustomer) {
      try {
        await HTTP_CALL({
          url: `quotes/${String(dataRec?.id ?? "")}/send`,
          method: POST,
          body: { type: "email" },
        });
        toast({ title: "Quote sent to customer." });
        router.push(`/admin/quotes`);
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to send quote.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    } else {
      if (sentToCustomer) delete (dataRec as { sentToCustomer?: unknown }).sentToCustomer;
      delete (dataRec as { discount_deleted_at?: unknown }).discount_deleted_at;
      delete (dataRec as { grant_deleted_at?: unknown }).grant_deleted_at;

      // Drop server-only + UI-only fields (keep in sync with API validation)
      const dropKeys = [
        "uuid",
        "tenant_id",
        "quote_number",
        "total_items",
        "total_vat",
        "total_markup",
        "subtotal",
        "total",
        "invoice_id",
        "opened_on",
        "created_at",
        "updated_at",
        "created_by",
        "updated_by",
        "locked_at",
        "locked_by",
        "lock_reason",
        "total_line_items",
        "total_quantity",
        "discount",
        "grant",
        "total_vat_amount",
        "vat_totals",
        "total_before_discount",
        "total_after_discount",
        "total_before_grant",
        "discount_deleted_by",
        "discount_restored_at",
        "discount_restored_by",
        "grant_deleted_by",
        "grant_restored_at",
        "grant_restored_by",
        "is_archived",
        "deleted_at",
        "currency_symbol",
        "customer_company",
        "customer_email",
        "customer_phone_number",
        "customer_type",
        "customer_status",
        "customer_created_at",
        "project_status",
        "created_by_email",
        "updated_by_name",
        "updated_by_email",
        "locked_by_name",
        "locked_by_email",
        "totals",
        "comments",
        "status_logs",
        "responses",
        "reminders",
        "quote_logs",
        "isRevert",
        // UI-only fields added for preview rendering
        "customer_name",
        "project_title",
        "created_by_name",
        "profile_picture_url",
        "type",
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
          quote_id,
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
      let url = "quotes";
      if (quote?.id) url = `quotes/${quote.id}`;
      try {
        const response = await HTTP_CALL({
          method: quote?.id ? PUT : POST,
          url,
          body: dataRec,
        });
        if (sentToCustomer) {
          await HTTP_CALL({
            url: `quotes/${response?.id}/send`,
            method: POST,
            body: { type: "email" },
          });
          toast({ title: "Quote sent to customer." });
        } else {
          toast({
            title: `Quote ${quote?.id ? "updated" : "created"} successfully.`,
          });
        }
        router.push(`/admin/quotes`);
      } catch (error) {
        toast({
          title: "Error",
          description:
            (typeof (error as { message?: unknown } | null)?.message === "string" &&
              String((error as { message?: unknown }).message)) ||
            "Failed to save quote.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

  if (!quote) return null;

  return (
    <>
      <div className="p-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-base font-medium text-gray-700 hover:text-gray-900"
        >
          <ArrowLeft className="h-5 w-5" />
          Back
        </button>
      </div>
      <div className="px-4">
        <DocumentPreview
          document={{ ...quote, type: "quote" }}
          onSubmit={handleFormSubmit}
          isLoading={isLoading}
        />
      </div>
    </>
  );
}
