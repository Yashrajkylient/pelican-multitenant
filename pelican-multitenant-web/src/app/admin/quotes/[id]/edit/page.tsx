"use client";

import { GET, HTTP_CALL, PUT } from "@/lib/api";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import FullScreenLoader from "@/components/ui/FullScreenLoader";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import QuoteForm from "@/components/quotes/QuoteForm";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";
import { getParam } from "@/lib/nextNavigation";

export default function EditQuotePage() {
  const id = getParam(useParams(), "id");
  const router = useRouter();
  const [quote, setQuote] = useState<Record<string, unknown> | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { canEdit } = useModulePermissions("quotes");

  useEffect(() => {
    const fetchQuote = async () => {
      try {
        if (!id) return;
        const res = await HTTP_CALL({ url: `quotes/${id}`, method: GET });
        const quoteRec = res as Record<string, unknown>;
        const lineItems = (quoteRec as { line_items?: unknown }).line_items;
        if (Array.isArray(lineItems)) {
          quoteRec.line_items = lineItems.map(item => {
            const rec = item as Record<string, unknown>;
            return { ...rec, quantity: rec.quantity == null ? "" : String(rec.quantity) };
          });
        }
        setQuote(quoteRec);
      } catch (error) {
        toast({ title: "Error", description: "Failed to load quote", variant: "destructive" });
      } finally {
      }
    };
    fetchQuote();
  }, [id]);

  const handleFormSubmit = async (data: unknown) => {
    if (!canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit quotes.",
        variant: "destructive",
      });
      return;
    }
    try {
      setSubmitting(true);
      if (!id) throw new Error("Quote id missing");
      await HTTP_CALL({ method: PUT, url: `quotes/${id}`, body: data });
      toast({ title: "Quote Updated", description: "Quote updated successfully." });
      router.push("/admin/quotes");
    } catch (error) {
      toast({ title: "Error", description: "Failed to update quote", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (!quote) {
    return (
      <PermissionGuardWrapper module="quotes" action="edit">
        <MainLayout>
          <FullScreenLoader isLoading={!quote} />
        </MainLayout>
      </PermissionGuardWrapper>
    );
  }

  return (
    <PermissionGuardWrapper module="quotes" action="edit">
      <MainLayout>
        <div className="">
          {typeof (quote as { id?: unknown } | null)?.id === "number" && (
            <QuoteForm
              isOpen={true}
              onSubmit={handleFormSubmit}
              initialData={quote || {}}
              preview={null}
              submitting={submitting}
              isEditMode={true}
            />
          )}
        </div>
      </MainLayout>
    </PermissionGuardWrapper>
  );
}
