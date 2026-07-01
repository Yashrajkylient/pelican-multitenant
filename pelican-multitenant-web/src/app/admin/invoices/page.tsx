import { Suspense } from "react";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import { InvoicesPageContent } from "./InvoicesPageContent";

export default function InvoicesPage() {
  return (
    <PermissionGuardWrapper module="invoices" action="view">
      <Suspense fallback={<div>Loading...</div>}>
        <InvoicesPageContent />
      </Suspense>
    </PermissionGuardWrapper>
  );
}
