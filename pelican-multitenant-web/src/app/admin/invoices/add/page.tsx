"use client";

import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import InvoiceForm from "@/components/invoice/InvoiceForm";
import { useModulePermissions } from "@/hooks/usePermissions";
import { HTTP_CALL, POST } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, Suspense } from "react";
import { getSearchParam } from "@/lib/nextNavigation";

function AddInvoiceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const customerId = getSearchParam(searchParams, "customer_id");
  const [submitting, setSubmitting] = useState(false);
  const { canCreate } = useModulePermissions("invoices");

  const handleSubmit = async (data: unknown) => {
    if (!canCreate) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to create invoices.",
        variant: "destructive",
      });
      return;
    }
    try {
      setSubmitting(true);
      await HTTP_CALL({ method: POST, url: "invoices", body: data });
      toast({ title: "Invoice Created Successfully" });
      router.push("/admin/invoices");
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to create invoice"),
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <InvoiceForm
      onSubmit={handleSubmit}
      submitting={submitting}
      customerId={customerId ? Number(customerId) : undefined}
    />
  );
}

export default function AddInvoicePage() {
  return (
    <PermissionGuardWrapper module="invoices" action="create">
      <MainLayout>
        <Suspense fallback={<div>Loading...</div>}>
          <AddInvoiceContent />
        </Suspense>
      </MainLayout>
    </PermissionGuardWrapper>
  );
}
