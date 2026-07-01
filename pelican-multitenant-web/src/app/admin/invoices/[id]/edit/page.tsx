"use client";

import MainLayout from "@/components/layouts/MainLayout";
import InvoiceForm from "@/components/invoice/InvoiceForm";
import { HTTP_CALL, GET, PUT } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { useCallback, useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import { useModulePermissions } from "@/hooks/usePermissions";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";

export default function EditInvoicePage() {
  const [invoice, setInvoice] = useState<Record<string, unknown> | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();
  const params = useParams();
  const id = params?.id;
  const { canEdit } = useModulePermissions("invoices");

  const fetchInvoice = useCallback(async () => {
    try {
      const res = await HTTP_CALL({ url: `invoices/${id}`, method: GET });
      setInvoice((res as Record<string, unknown>) ?? null);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error as { message?: string } | null)?.message || "Failed to fetch invoice",
        variant: "destructive",
      });
      router.push("/admin/invoices");
    }
  }, [id, router]);

  useEffect(() => {
    if (id) {
      fetchInvoice();
    }
  }, [id, fetchInvoice]);

  const handleSubmit = async (data: unknown) => {
    if (!canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit invoices.",
        variant: "destructive",
      });
      return;
    }
    try {
      setSubmitting(true);
      await HTTP_CALL({ method: PUT, url: `invoices/${id}`, body: data });
      toast({ title: "Invoice Updated Successfully" });
      router.push("/admin/invoices?refresh=true");
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error as { message?: string } | null)?.message || "Failed to update invoice",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PermissionGuardWrapper module="invoices" action="edit">
      <MainLayout>
        {typeof (invoice as { id?: unknown } | null)?.id !== "number" && (
          <FullScreenLoader isLoading={true} />
        )}
        {typeof (invoice as { id?: unknown } | null)?.id === "number" && (
          <InvoiceForm
            onSubmit={handleSubmit}
            initialData={invoice as Record<string, unknown>}
            submitting={submitting}
          />
        )}
      </MainLayout>
    </PermissionGuardWrapper>
  );
}
