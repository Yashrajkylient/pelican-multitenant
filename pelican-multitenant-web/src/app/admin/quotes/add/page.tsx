"use client";

import { HTTP_CALL, POST } from "@/lib/api";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import QuoteForm from "@/components/quotes/QuoteForm";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";
import { getSearchParam } from "@/lib/nextNavigation";

function CreateQuoteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const customerId = getSearchParam(searchParams, "customer_id");
  const [submitting, setSubmitting] = useState(false);
  const { canCreate } = useModulePermissions("quotes");

  const handleFormSubmit = async (data: unknown) => {
    if (!canCreate) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to create quotes.",
        variant: "destructive",
      });
      return;
    }
    try {
      setSubmitting(true);
      await HTTP_CALL({ method: POST, url: "quotes", body: data });
      toast({ title: "Quote Created", description: "Quote created successfully." });
      router.push("/admin/quotes");
    } catch (_error: unknown) {
      toast({ title: "Error", description: "Failed to create quote", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="">
      <QuoteForm
        isOpen={true}
        onSubmit={handleFormSubmit}
        initialData={{}}
        preview={null}
        submitting={submitting}
        customerId={customerId ? Number(customerId) : undefined}
        isEditMode={false}
      />
    </div>
  );
}

export default function CreateQuotePage() {
  return (
    <PermissionGuardWrapper module="quotes" action="create">
      <MainLayout>
        <Suspense fallback={<div>Loading...</div>}>
          <CreateQuoteContent />
        </Suspense>
      </MainLayout>
    </PermissionGuardWrapper>
  );
}
