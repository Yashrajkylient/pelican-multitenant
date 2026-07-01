"use client";

import { Button } from "@/components/ui/button";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import StatusBadge from "@/components/ui/StatusBadge";
import { toast } from "@/hooks/use-toast";
import { GET, HTTP_CALL } from "@/lib/api";
import {
  calculateLineItemWithoutMarkupTotals,
  formatCurrency,
  formatDate,
  getErrorMessage,
  getRetryAfterSeconds,
  sanitizeUrl,
} from "@/lib/utils";
import { Check, MessageSquare, X } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TermsDialogContent } from "./terms/TermsDialogContent";

type VatTotal = { id: number; vat_type: string; value: number; total: number };
type Totals = {
  subtotal?: number;
  discount?: number;
  grant?: number;
  vat_totals?: VatTotal[];
  total?: number;
};

type LineItemLog = { log_type?: string };
type QuoteLineItem = {
  category?: string;
  item_name?: string;
  vat_percentage?: number;
  quantity?: number;
  unit_cost?: number;
  markup_amount?: number;
  vat_type?: unknown;
  vat_type_id?: number | string;
  line_item_logs?: LineItemLog[];
  isDeleted?: boolean;
};

type PublicDoc = {
  id: number | string;
  title?: string;
  description?: string;
  customer?: { company?: string };
  customer_company?: string;
  customer_name?: string;
  project_title?: string;
  status?: string;
  issue_date?: string;
  due_date?: string;
  expiration_date?: string;
  logoUrl?: unknown;
  profile_picture_url?: unknown;
  created_by_name?: string;
  currency_symbol?: string;
  discount_name?: string;
  discount_amount?: number | string;
  grant_name?: string;
  grant_amount?: number | string;
  payment_link?: string;
  line_items?: QuoteLineItem[];
  customer_responses?: { response_type?: string }[];
};

export default function CustomerDetail({
  params,
  type = "quote", // "invoice" | "quote"
}: {
  params: Promise<{ uuid: string }>;
  type?: "invoice" | "quote";
}) {
  const { uuid } = React.use(params);
  const [data, setData] = useState<PublicDoc | null>(null);
  const [openQuery, setOpenQuery] = useState(false);
  const [openAcceptConfirm, setOpenAcceptConfirm] = useState(false);
  const [responseType, setResponseType] = useState<"approved" | "rejected" | "query" | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [isLoading, setLoading] = useState(true);
  const [showTerms, setShowTerms] = useState(false);
  const [totals, setTotals] = useState<Totals>({});

  const [hasError, setHasError] = useState(false);

  const endpoint = type === "invoice" ? "invoices" : "quotes";

  // === Fetch Public Quote/Invoice ===
  const getPublicData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await HTTP_CALL({
        url: `${endpoint}/general/${uuid}`,
        method: GET,
        checkAuth: false,
      });

      if (!res || typeof res !== "object" || !("id" in (res as Record<string, unknown>))) {
        setHasError(true);
        return;
      }

      // handle totals
      const obj = res as PublicDoc;
      const items = Array.isArray(obj.line_items) ? obj.line_items : [];
      items.forEach(item => {
        const latestLog = Array.isArray(item.line_item_logs) ? item.line_item_logs[0] : undefined;
        item.isDeleted = latestLog?.log_type === "deleted";
      });
      obj.line_items = items;
      setTotals(calculateLineItemWithoutMarkupTotals(obj) as Totals);
      setData(obj);
    } catch (_error: unknown) {
      setHasError(true);
    } finally {
      setLoading(false);
    }
  }, [endpoint, uuid]);

  useEffect(() => {
    getPublicData();
  }, [getPublicData]);

  // === Handle Accept / Reject / Query ===
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement> | null) => {
    setLoading(true);
    const form = (event?.currentTarget || null) as HTMLFormElement | null;
    const reasonEl = form?.elements?.namedItem?.("reason") as
      | HTMLTextAreaElement
      | HTMLInputElement
      | null
      | undefined;
    const reason = reasonEl?.value ?? (event ? "" : "Approved");
    try {
      const res = await HTTP_CALL({
        url: `${endpoint}/general/${uuid}/respond`,
        method: "POST",
        body: {
          response_type: event ? responseType : "approved",
          reason,
        },
        checkAuth: false,
      });

      setData(prev => ({
        ...(prev ?? ({} as PublicDoc)),
        customer_responses: (res as { customer_responses?: PublicDoc["customer_responses"] })
          ?.customer_responses,
      }));

      toast({
        title: !event ? "Accepted" : responseType === "rejected" ? "Rejected" : "Query Sent",
        description: res?.message,
        className: "w-full max-w-sm sm:max-w-md mx-auto",
      });
    } catch (error) {
      const message = getErrorMessage(error, "Action failed. Please try again.");
      const retryAfter = getRetryAfterSeconds(error);
      const description = retryAfter ? `${message} Try again in ${retryAfter}s.` : message;

      toast({
        title: "Error",
        description,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (isLoading) {
    return <FullScreenLoader isLoading={isLoading} />;
  }

  if (hasError) {
    notFound();
  }

  const safeLogoUrl = sanitizeUrl(data?.logoUrl, "");
  const safeProfilePictureUrl = sanitizeUrl(data?.profile_picture_url, "");
  const safePaymentUrl =
    type === "invoice" ? sanitizeUrl(String(data?.payment_link ?? ""), "") : "";
  const hasPaymentLink =
    type === "invoice" && Boolean(safePaymentUrl) && safePaymentUrl.startsWith("https://");

  return (
    <>
      {!isLoading && !hasError && (
        <div className="w-full min-h-screen bg-gray-50">
          {/* Header */}
          <header className="sticky top-0 left-0 right-0 z-50 w-full bg-[#100E42] px-4 py-2 sm:px-6 sm:py-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded bg-white flex items-center justify-center flex-shrink-0 overflow-hidden">
                {safeLogoUrl ? (
                  <Image
                    src={safeLogoUrl}
                    alt="Company logo"
                    width={40}
                    height={40}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-[#100E42] text-sm sm:text-base font-bold">
                    {(data?.customer?.company || data?.customer_company || "P")
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                )}
              </div>

              <span className="text-white text-sm sm:text-base font-normal">
                {data?.customer?.company || data?.customer_company || "Pelican"}
              </span>
            </div>
          </header>

          <div className="max-w-2xl mx-auto p-4 sm:p-6">
            {/* Header Card */}
            <div className="bg-white rounded-2xl border border-[#E6EEF8] shadow-sm overflow-hidden">
              <div className="px-4 py-5 sm:px-6">
                <h2
                  className="text-xl sm:text-2xl font-semibold text-gray-900 max-w-[500px] truncate"
                  title={data?.title}
                >
                  {data?.title || "N/A"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">{data?.description}</p>

                <div className="border-t border-gray-100 my-4" />

                {/* Customer & Project */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-xs font-semibold">Customer</div>
                    <div className="mt-1 text-base font-medium text-gray-900">
                      {data?.customer_name || "N/A"}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold">Project</div>
                    <div className="mt-1 text-base font-medium text-gray-900">
                      {data?.project_title || "N/A"}
                    </div>
                  </div>
                  {data?.status?.toString()?.toLowerCase() === "approved" && (
                    <div className="sm:col-span-2 md:col-span-1">
                      <div className="text-xs font-semibold">Status</div>
                      <div className="mt-1 text-base font-medium text-gray-900">
                        <StatusBadge status={data?.status} />
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-gray-100 my-4" />

                {/* Created On */}
                <div className="text-sm font-semibold">
                  Created on{" "}
                  <span className="font-medium">{formatDate(data?.issue_date ?? "")}</span>
                </div>

                {(type === "invoice" ? data?.due_date : data?.expiration_date) && (
                  <div className="inline-flex items-center gap-2 mt-2 text-sm text-orange-600 bg-orange-100 px-4 py-1 rounded-full">
                    <span className="w-3 h-3 rounded-full bg-orange-500 flex-shrink-0"></span>
                    <span className="whitespace-nowrap">
                      {type === "invoice"
                        ? `Project invoice due date ${formatDate(data?.due_date ?? "")}`
                        : `Project quotation will expire at ${formatDate(data?.expiration_date ?? "")}`}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Issuer */}
            <div className="mt-4 p-4 bg-white border rounded-lg flex items-center gap-4">
              {/* Profile picture or circle with initials */}
              {safeProfilePictureUrl ? (
                <Image
                  src={safeProfilePictureUrl}
                  alt={data?.created_by_name || "Profile"}
                  width={40}
                  height={40}
                  className="w-10 h-10 rounded-full object-cover"
                />
              ) : (
                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-100 text-blue-700 font-semibold text-sm">
                  {data?.created_by_name
                    ? data.created_by_name
                        .split(" ")
                        .map((n: string) => n[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()
                    : "SR"}
                </div>
              )}

              {/* Name and role info */}
              <div>
                <div className="text-xs text-gray-500">
                  {type === "invoice" ? "Invoice issued by" : "Quotation issued by"}
                </div>
                <div className="text-base font-medium text-gray-900">
                  {data?.created_by_name || "User"}
                </div>
              </div>
            </div>

            {/* Line Items */}
            <div className="mt-4 overflow-x-auto">
              <h3 className="font-semibold mb-2">Line Items</h3>
              <table className="w-full text-sm min-w-[500px] border-t">
                <thead>
                  <tr className="bg-blue-50 border-b">
                    <th className="p-2 text-left" colSpan={2}>
                      Items
                    </th>
                    <th className="p-2 text-center">VAT</th>
                    <th className="p-2 text-center">Units</th>
                    <th className="p-2 text-center">Unit Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.line_items ?? []).map((item, idx: number) => (
                    <tr key={idx} className="border-b">
                      <td className="p-2" colSpan={2}>
                        <div className="flex items-center gap-2">
                          <div className="bg-orange-500 w-8 h-8 flex items-center justify-center text-white text-sm font-bold rounded-md">
                            {item.category?.charAt(0).toUpperCase()}
                          </div>
                          <span className="truncate">{item.item_name}</span>
                        </div>
                      </td>
                      <td className="p-2 text-center">
                        {item.vat_percentage ? `${item.vat_percentage}%` : "-"}
                      </td>
                      <td className="p-2 text-center">{item.quantity}</td>
                      <td className="p-2 text-center">
                        {formatCurrency(
                          Number(item.unit_cost) + Number(item?.markup_amount || 0),
                          data?.currency_symbol
                        )}
                      </td>
                    </tr>
                  ))}

                  {/* Discount Row */}
                  {data?.discount_name && (
                    <tr className="border-b">
                      <td className="p-2" colSpan={2}>
                        <div className="flex items-center gap-2">
                          <div className="bg-orange-500 w-8 h-8 flex items-center justify-center text-white text-sm font-bold rounded-md">
                            D
                          </div>
                          <span>{data?.discount_name}</span>
                        </div>
                      </td>
                      <td className="p-2 text-center">
                        {/* {data?.discount_type === "percentage"
                                                    ? `${data?.discount_value}%`
                                                    : ""} */}
                      </td>
                      <td className="p-2 text-center">1</td>
                      <td className="p-2 text-center">
                        -{formatCurrency(Number(data?.discount_amount) || 0, data?.currency_symbol)}
                      </td>
                    </tr>
                  )}

                  {/* Grant Row */}
                  {data?.grant_name && (
                    <tr className="border-b">
                      <td className="p-2" colSpan={2}>
                        <div className="flex items-center gap-2">
                          <div className="bg-orange-500 w-8 h-8 flex items-center justify-center text-white text-sm font-bold rounded-md">
                            G
                          </div>
                          <span>{data?.grant_name}</span>
                        </div>
                      </td>
                      <td className="p-2 text-center"></td>
                      <td className="p-2 text-center">1</td>
                      <td className="p-2 text-center">
                        -{formatCurrency(Number(data?.grant_amount) || 0, data?.currency_symbol)}
                      </td>
                    </tr>
                  )}
                </tbody>

                {/* Totals */}
                <tfoot className="bg-gray-50">
                  <tr>
                    <td colSpan={4} className="p-2 text-right font-medium">
                      Subtotal
                    </td>
                    <td className="p-2 text-center">
                      {formatCurrency(totals?.subtotal ?? 0, data?.currency_symbol)}
                    </td>
                  </tr>
                  {totals?.discount ? (
                    <tr>
                      <td colSpan={4} className="p-2 text-right font-medium">
                        Discount
                      </td>
                      <td className="p-2 text-center text-red-500">
                        -{formatCurrency(totals?.discount || 0, data?.currency_symbol)}
                      </td>
                    </tr>
                  ) : null}
                  {totals.grant ? (
                    <tr>
                      <td colSpan={4} className="p-2 text-right font-medium">
                        Grant
                      </td>
                      <td className="p-2 text-center text-red-500">
                        -{formatCurrency(totals?.grant ?? 0, data?.currency_symbol)}
                      </td>
                    </tr>
                  ) : null}
                  {(totals.vat_totals ?? []).length > 0 &&
                    (totals.vat_totals ?? []).map(vat => (
                      <tr key={vat.id}>
                        <td colSpan={4} className="p-2 text-right font-medium">
                          VAT ({vat.vat_type}) @{vat.value}%
                        </td>
                        <td className="p-2 text-center">
                          {formatCurrency(vat.total || 0, data?.currency_symbol)}
                        </td>
                      </tr>
                    ))}
                  <tr className="bg-slate-200 font-bold">
                    <td colSpan={4} className="p-2 text-right">
                      Total
                    </td>
                    <td className="p-2 text-center">
                      {formatCurrency(totals?.total ?? 0, data?.currency_symbol)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Footer */}
            <footer className="mt-10 text-center text-sm text-gray-600">
              <div className="flex flex-col items-center gap-1">
                <div className="flex items-center text-[#242424] font-medium">
                  <span className="mr-[-15px] mb-1">Powered by</span>
                  <Image
                    src="/Logo/logo_pelican.svg"
                    alt="Pelican"
                    className="h-5"
                    width={80}
                    height={80}
                  />
                </div>
                <p className="text-xs text-[#242424]">
                  © Copyright {new Date().getFullYear()} Pelican Pvt. Ltd. All rights reserved.
                </p>
              </div>
            </footer>

            {/* Actions Section */}
            {type === "quote" && data?.customer_responses?.[0]?.response_type !== "approved" && (
              <>
                <div className="w-full mt-6 border-t border-gray-200 p-3 flex flex-col sm:flex-row gap-2 sticky bottom-0 bg-white">
                  <Button
                    onClick={() => {
                      if (!accepted) {
                        toast({
                          title: "Please agree to the Terms &amp; Conditions.",
                          variant: "destructive",
                        });
                        return;
                      }
                      setResponseType("approved");
                      setOpenAcceptConfirm(true);
                      // handleSubmit(null);
                    }}
                    className="flex-1 flex items-center justify-center gap-2 bg-green-100 text-green-700 hover:bg-green-200 rounded-lg font-medium"
                  >
                    <Check className="h-5 w-5" />
                    Accept
                  </Button>

                  <Button
                    onClick={() => {
                      if (!accepted) {
                        toast({
                          title: "Please agree to the Terms &amp; Conditions.",
                          variant: "destructive",
                        });
                        return;
                      }
                      setOpenQuery(true);
                      setResponseType("query");
                    }}
                    className="flex-1 flex items-center justify-center gap-2 bg-orange-100 text-orange-700 hover:bg-orange-200 rounded-lg font-medium"
                  >
                    <MessageSquare className="h-5 w-5" />
                    Query
                  </Button>

                  <Button
                    onClick={() => {
                      if (!accepted) {
                        toast({
                          title: "Please agree to the Terms &amp; Conditions.",
                          variant: "destructive",
                        });
                        return;
                      }
                      setOpenQuery(true);
                      setResponseType("rejected");
                    }}
                    className="flex-1 flex items-center justify-center gap-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg font-medium"
                  >
                    <X className="h-5 w-5" />
                    Reject
                  </Button>
                </div>

                <label className="flex items-center gap-2 text-sm mt-2">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={e => setAccepted(e.target.checked)}
                    className="accent-green-600 cursor-pointer"
                  />
                  I agree to the{" "}
                  <a
                    onClick={e => {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowTerms(true);
                    }}
                    className="text-blue-600 underline cursor-pointer"
                  >
                    Terms &amp; Conditions
                  </a>
                </label>
              </>
            )}

            {/* === Invoice Payment Section === */}
            {type === "invoice" && hasPaymentLink && (
              <div className="mt-6 sticky bottom-0 bg-white border-t border-gray-200 p-4">
                <Button
                  disabled={!accepted}
                  onClick={() => {
                    if (!accepted) {
                      toast({
                        title: "Please agree to the Terms &amp; Conditions before proceeding.",
                        variant: "destructive",
                      });
                      return;
                    }

                    window.open(safePaymentUrl, "_blank", "noopener,noreferrer");
                  }}
                  className="w-full py-6 text-sm"
                >
                  Proceed to Pay
                </Button>

                <label className="flex items-center gap-2 text-sm mt-3">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={e => setAccepted(e.target.checked)}
                    className="accent-green-600 cursor-pointer"
                  />
                  I agree to the{" "}
                  <a
                    onClick={e => {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowTerms(true);
                    }}
                    className="text-blue-600 underline cursor-pointer"
                  >
                    Terms &amp; Conditions
                  </a>
                </label>
              </div>
            )}
          </div>

          {/* Query Dialog */}
          <Dialog open={openQuery} onOpenChange={setOpenQuery}>
            <DialogContent className="sm:max-w-md p-6">
              <DialogHeader className="text-center">
                <DialogTitle className="text-lg font-semibold text-center">
                  {responseType === "rejected"
                    ? "Add reason for rejection"
                    : "Drop a query message"}
                </DialogTitle>
              </DialogHeader>
              <form
                onSubmit={e => {
                  e.preventDefault();
                  handleSubmit(e);
                  setOpenQuery(false);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="text-sm font-medium">Name</label>
                  <Input
                    placeholder="Type here"
                    defaultValue={data?.customer_name}
                    disabled
                    className="mt-1"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium">
                    {responseType === "rejected" ? "Reject" : "Query"} Message
                  </label>
                  <Textarea
                    name="reason"
                    placeholder="Type here"
                    className="mt-1"
                    autoFocus
                    required
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-medium"
                >
                  Submit
                </Button>
              </form>
            </DialogContent>
          </Dialog>

          {/* Accept Confirmation Dialog */}
          <Dialog open={openAcceptConfirm} onOpenChange={setOpenAcceptConfirm}>
            <DialogContent className="sm:max-w-md p-6">
              <DialogHeader className="text-center">
                <DialogTitle className="text-lg font-semibold text-center">
                  Confirm Acceptance
                </DialogTitle>
                <div className="text-sm text-gray-500 text-center mt-2">
                  Are you sure you want to accept this quote?
                </div>
              </DialogHeader>
              <form
                onSubmit={e => {
                  e.preventDefault();
                  handleSubmit(e);
                  setOpenAcceptConfirm(false);
                }}
                className="space-y-4 mt-4"
              >
                <div>
                  <label className="text-sm font-medium">Note (Optional)</label>
                  <Textarea name="reason" placeholder="Add a note..." className="mt-1" rows={3} />
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setOpenAcceptConfirm(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="default" className="flex-1">
                    Confirm
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          {showTerms && (
            <TermsDialogContent
              open={showTerms}
              onClose={() => setShowTerms(false)}
              acceptTerms={() => {
                setAccepted(true);
                setShowTerms(false);
              }}
            />
          )}
        </div>
      )}
    </>
  );
}
