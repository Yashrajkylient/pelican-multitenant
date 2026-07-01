"use client";

import {
  calculateLineItemTotals,
  calculateLineItemWithoutMarkupTotals,
  formatCurrency,
  formatDate,
  sanitizeUrl,
} from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "../ui/confirm-modal";
import Image from "next/image";
import { ShareWithCustomerPopup } from "./ShareWithCustomerModal";
import { useState } from "react";

type DocumentLineItem = {
  category?: string;
  item_name?: string;
  vat_percentage?: number | string;
  vat_amount?: number | string;
  quantity?: number | string;
  unit_cost?: number | string;
  markup_amount?: number | string;
  markup_type?: "percentage" | "fixed" | string;
  markup?: number | string;
  vat_type?: { vat_type?: string; name?: string };
};

type DocumentLike = Record<string, unknown> & {
  id?: number;
  uuid?: string;
  type?: string;
  title?: string;
  description?: string;
  status?: string;
  is_archived?: boolean;
  isRevert?: boolean;
  customer_name?: string;
  project_title?: string;
  currency_symbol?: string;
  profile_picture_url?: string;
  created_by_name?: string;
  issue_date?: string;
  expiration_date?: string;
  due_date?: string;
  quote_total?: unknown;
  invoice_total?: unknown;
  line_items?: DocumentLineItem[];
  discount_name?: string;
  grant_name?: string;
};

export default function DocumentPreview({
  document,
  onSubmit,
  isLoading,
}: {
  document: DocumentLike | null;
  onSubmit: (data: DocumentLike) => void;
  isLoading: boolean;
}) {
  const [shareWithCustomer, setShareWithCustomer] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  if (!document) return null;
  const totals = document.isRevert
    ? calculateLineItemTotals(document)
    : calculateLineItemWithoutMarkupTotals(document);

  // Determine if it's quote or invoice
  const isQuote = document?.type === "quote" || document?.quote_total !== undefined;
  const isInvoice = document?.type === "invoice" || document?.invoice_total !== undefined;

  const docLabel = isQuote ? "Quote" : isInvoice ? "Invoice" : "Document";
  const docStatus = String(document.status ?? "").toLowerCase();
  const safeProfilePictureUrl = sanitizeUrl(String(document.profile_picture_url ?? ""), "");

  return (
    <>
      <div>
        {/* Share button (only for non-approved documents) */}
        {document?.id &&
          !document?.is_archived &&
          !document?.isRevert &&
          !["locked", "approved"].includes(String(document.status ?? "")) && (
            <div className="flex justify-end -mt-2 mb-2">
              <Button
                className=""
                variant="default"
                type="button"
                disabled={isLoading}
                onClick={() => setShareWithCustomer(true)}
              >
                {docStatus === "sent" ? "Reshare with Customer" : "Share with Customer"}
              </Button>
            </div>
          )}

        <div className="rounded-xl bg-white">
          {/* Header */}
          <div className="pt-1">
            <div className="bg-white rounded-2xl border border-[#E6EEF8] shadow-sm overflow-hidden m-2">
              <div className="px-6 py-5">
                <h2
                  title={String(document?.title ?? "")}
                  className="text-2xl font-semibold text-gray-900 max-w-[500px] truncate text-ellipsis whitespace-nowrap break-all"
                >
                  {String(document?.title ?? "") || "N/A"}
                </h2>
                <p className="mt-1 text-sm text-gray-500 break-all">
                  {String(document?.description ?? "")}
                </p>

                <div className="border-t border-gray-100 my-4" />

                <div className="grid sm:grid-cols-2 grid-cols-1 gap-4 text-sm">
                  <div>
                    <div className="text-xs font-semibold">Customer</div>
                    <div className="mt-1 text-base font-medium text-gray-900 break-all">
                      {String(document?.customer_name ?? "") || "N/A"}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold">Project</div>
                    <div className="mt-1 text-base font-medium text-gray-900 break-all">
                      {String(document?.project_title ?? "") || "N/A"}
                    </div>
                  </div>
                </div>

                <div className="border-t border-gray-100 my-4" />
                <div className="text-sm font-semibold">
                  Created on{" "}
                  <span className="font-medium">
                    {formatDate(String(document?.issue_date ?? ""))}
                  </span>
                </div>

                {isQuote && document?.expiration_date && (
                  <div className="inline-flex items-center gap-2 mt-2 text-sm text-orange-600 bg-orange-100 px-4 py-1 rounded-full">
                    <span className="w-3 h-3 rounded-full bg-orange-500 flex-shrink-0"></span>
                    <span className="">
                      Project quotation will expire at{" "}
                      {formatDate(String(document?.expiration_date ?? ""))}
                    </span>
                  </div>
                )}

                {isInvoice && document?.due_date && (
                  <div className="inline-flex items-center gap-2 mt-2 text-sm text-orange-600 bg-orange-100 px-4 py-1 rounded-full">
                    <span className="w-3 h-3 rounded-full bg-orange-500 flex-shrink-0"></span>
                    <span className="whitespace-nowrap">
                      Project invoice due by {formatDate(String(document?.due_date ?? ""))}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Issuer info */}
            <div className="mt-4 p-4 bg-white border rounded-lg flex items-center gap-4 m-2">
              {/* Profile picture or circle with initials */}
              {safeProfilePictureUrl ? (
                <Image
                  src={safeProfilePictureUrl}
                  alt={String(document?.created_by_name ?? "") || "Profile"}
                  width={40}
                  height={40}
                  className="w-10 h-10 rounded-full object-cover"
                />
              ) : (
                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-100 text-blue-700 font-semibold text-sm">
                  {String(document?.created_by_name ?? "").trim()
                    ? String(document.created_by_name ?? "")
                        .split(" ")
                        .filter(Boolean)
                        .map(n => n[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()
                    : "SR"}
                </div>
              )}

              {/* Name and label */}
              <div>
                <div className="text-xs text-gray-500">
                  {isQuote ? "Quotation" : "Invoice"} issued by
                </div>
                <div className="text-base font-medium text-gray-900">
                  {String(document?.created_by_name ?? "") || "User"}
                </div>
              </div>
            </div>
          </div>

          {/* Line Items */}
          {/* <div className="max-w-[396px] overflow-x-auto mt-2 px-2 tab-mobile-width"> */}
          <div className="overflow-x-auto mt-2 px-2 tab-mobile-width">
            <h3 className="font-semibold my-3 text-lg ml-2">Line Items</h3>

            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-blue-50 border-b">
                  <th className="px-4 py-2 text-left text-sm font-medium w-[40%]">Items</th>
                  <th className="px-4 py-2 text-center text-sm font-medium w-[12%]">Qty</th>
                  <th className="px-4 py-2 text-center text-sm font-medium w-[18%]">Item Value</th>
                  <th className="px-4 py-2 text-center text-sm font-medium w-[30%]">Unit Cost</th>
                </tr>
              </thead>

              <tbody className="text-sm">
                {document.line_items?.map((item, index: number) => {
                  const quantity = Number(item?.quantity ?? 0) || 0;
                  const unitPrice = Number(item?.unit_cost ?? 0) || 0; // base unit price

                  // Only on normal preview (non-revert): hide markup, but reflect it in unit cost.
                  // Keep revert logic untouched by not special-casing it here.
                  const markupAmount = document?.isRevert
                    ? 0
                    : Number(item?.markup_amount ?? 0) || 0; // line-level
                  const vatAmount = document?.isRevert ? 0 : Number(item?.vat_amount ?? 0) || 0; // line-level

                  const baseLineTotal = unitPrice * quantity;
                  const finalLineTotal = baseLineTotal + markupAmount + vatAmount;
                  const unitCostPerUnit = quantity > 0 ? finalLineTotal / quantity : 0;

                  return (
                    <tr key={index} className="border-b">
                      <td className="px-4 py-2 flex items-center gap-2">
                        <span className="w-6 h-6 rounded bg-orange-500 text-white flex items-center justify-center text-xs font-bold">
                          {String(item?.category ?? "")
                            .charAt(0)
                            .toUpperCase()}
                        </span>
                        <div className="max-w-[120px] truncate text-ellipsis whitespace-nowrap font-medium">
                          {item?.item_name || ""}
                        </div>
                      </td>

                      {/* Quantity */}
                      <td className="px-4 py-2 text-center">{String(item?.quantity ?? "")}</td>

                      {/* Item Value (base unit price) */}
                      <td className="px-4 py-2 text-center">
                        {formatCurrency(unitPrice, document.currency_symbol)}
                      </td>

                      {/* Unit Cost (per unit, incl markup/VAT; markup not shown) */}
                      <td className="px-4 py-2 text-center">
                        {formatCurrency(unitCostPerUnit, document.currency_symbol)}
                      </td>
                    </tr>
                  );
                })}

                {/* Discount row */}
                {document?.discount_name && (
                  <tr key={document?.discount_name} className="border-b">
                    <td className="px-4 py-2 flex items-center gap-2">
                      <span className="w-6 h-6 rounded bg-orange-500 text-white flex items-center justify-center text-xs font-bold">
                        D
                      </span>
                      {document?.discount_name}
                    </td>

                    <td className="px-4 py-2 text-center">1</td>
                    <td className="p-2 text-center">-</td>
                    <td className="p-2 text-center">
                      -{formatCurrency(Number(totals?.discount) || 0, document?.currency_symbol)}
                    </td>
                  </tr>
                )}

                {/* Grant row */}
                {document?.grant_name && (
                  <tr key={document?.grant_name} className="border-b">
                    <td className="px-4 py-2 flex items-center gap-2">
                      <span className="w-6 h-6 rounded bg-orange-500 text-white flex items-center justify-center text-xs font-bold">
                        G
                      </span>
                      {document?.grant_name}
                    </td>
                    <td className="px-4 py-2 text-center">1</td>
                    <td className="p-2 text-center">-</td>
                    <td className="p-2 text-center">
                      -{formatCurrency(Number(totals?.grant) || 0, document?.currency_symbol)}
                    </td>
                  </tr>
                )}
              </tbody>

              {/* Totals */}
              {totals && (
                <tfoot className="">
                  <tr>
                    <td colSpan={3} className="px-3 py-2"></td>
                    <td className="px-3 py-2 text-sm font-medium">
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-semibold text-gray-800">Subtotal</span>
                        <span className="text-gray-900 whitespace-nowrap">
                          {formatCurrency(totals.subtotal || 0, document?.currency_symbol)}
                        </span>
                      </div>
                    </td>
                  </tr>

                  {document?.isRevert ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-2"></td>
                      <td className="px-3 py-2 text-sm font-medium">
                        <div className="flex items-center justify-between gap-4">
                          <span className="font-semibold text-gray-800">Markup</span>
                          <span className="text-gray-900 whitespace-nowrap">
                            {formatCurrency(
                              (totals as { total_markup?: number } | null)?.total_markup || 0,
                              document.currency_symbol
                            )}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : null}

                  {totals.discount ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-2"></td>
                      <td className="px-3 py-2 text-sm font-medium">
                        <div className="flex items-center justify-between gap-4">
                          <span className="font-semibold text-gray-800">Discount</span>
                          <span className="text-red-500 whitespace-nowrap">
                            -{formatCurrency(totals?.discount || 0, document?.currency_symbol)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : null}

                  {totals.grant ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-2"></td>
                      <td className="px-3 py-2 text-sm font-medium">
                        <div className="flex items-center justify-between gap-4">
                          <span className="font-semibold text-gray-800">Grant</span>
                          <span className="text-red-500 whitespace-nowrap">
                            -{formatCurrency(totals.grant || 0, document?.currency_symbol)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : null}

                  {totals.vat_totals.map((rawVat: unknown) => {
                    const vat = rawVat as {
                      id?: string | number;
                      vat_type?: string;
                      value?: string | number;
                      total?: number;
                    };
                    const isReverse = vat.vat_type?.toLowerCase().includes("reverse");
                    return (
                      <tr key={String(vat.id ?? "")}>
                        <td colSpan={3} className="px-3 py-2"></td>
                        <td className="px-3 py-2 text-sm font-medium">
                          <div className="flex items-center justify-between gap-4">
                            <span className="font-semibold text-gray-800">
                              {isReverse ? (
                                <>
                                  Includes Reverse Charge @{" "}
                                  <span className="text-red-500">({String(vat.value ?? "")}%)</span>
                                </>
                              ) : (
                                <>
                                  VAT{" "}
                                  <span className="text-gray-500">
                                    ({String(vat.value ?? "")}%)
                                  </span>
                                </>
                              )}
                            </span>
                            <span className="text-gray-900 whitespace-nowrap">
                              {formatCurrency(vat.total || 0, document.currency_symbol)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  <tr className="bg-gray-100">
                    <td colSpan={3} className="px-3 py-2"></td>
                    <td className="px-3 py-2 text-sm font-bold">
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-semibold text-gray-900">Total</span>
                        <span className="text-gray-900 whitespace-nowrap">
                          {formatCurrency(totals.total || 0, document?.currency_symbol)}
                        </span>
                      </div>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Footer */}
          <footer className="mt-10 text-center text-sm">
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
                © {new Date().getFullYear()} Pelican Pvt. Ltd. All rights reserved.
              </p>
            </div>
          </footer>

          {/* Bottom buttons */}
          <div className="sticky bottom-0 p-4 border-t mt-4">
            {!document?.id && (
              <Button
                className="w-full"
                variant="default"
                onClick={() =>
                  onSubmit({
                    ...document,
                    sentToCustomer: true,
                  })
                }
                disabled={isLoading}
              >
                Save and share with customer
              </Button>
            )}

            {document?.id &&
              document?.isRevert &&
              !document?.is_archived &&
              !["locked", "approved"].includes(String(document.status ?? "")) && (
                <Button
                  className="w-full"
                  variant="default"
                  type="button"
                  disabled={isLoading}
                  onClick={() => setShowConfirm(true)}
                >
                  Revert
                </Button>
              )}
          </div>
        </div>
      </div>

      {/* Modals */}
      {shareWithCustomer && (
        <ShareWithCustomerPopup
          isOpen={shareWithCustomer}
          onClose={() => setShareWithCustomer(false)}
          quote={document}
          documentType={isQuote ? "quote" : "invoice"}
        />
      )}

      {showConfirm && (
        <ConfirmationModal
          isOpen={showConfirm}
          onClose={() => setShowConfirm(false)}
          onConfirm={() => {
            onSubmit(document);
            setShowConfirm(false);
          }}
          title={`Revert ${docLabel}`}
          message={`Are you sure you want to revert this ${docLabel.toLowerCase()}?`}
          cancelText="Cancel"
          confirmText={`Revert ${docLabel}`}
          isLoading={isLoading}
        />
      )}
    </>
  );
}
