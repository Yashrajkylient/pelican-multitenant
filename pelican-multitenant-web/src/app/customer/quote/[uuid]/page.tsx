"use client";

import CustomerDetail from "../../CustomerDetail";

export default function CustomerQuotePage({ params }: { params: Promise<{ uuid: string }> }) {
  return <CustomerDetail params={params} type="quote" />;
}
