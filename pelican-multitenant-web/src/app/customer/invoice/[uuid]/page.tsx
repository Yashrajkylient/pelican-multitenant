"use client";
import CustomerDetail from "../../CustomerDetail";

export default function CustomerInvoicePage({ params }: { params: Promise<{ uuid: string }> }) {
  return <CustomerDetail params={params} type="invoice" />;
}
