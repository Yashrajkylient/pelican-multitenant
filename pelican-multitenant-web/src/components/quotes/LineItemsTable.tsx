import { CirclePlus, MoreVertical } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { HTTP_CALL, PUT } from "@/lib/api";
import React, { useState } from "react";

import { Button } from "@/components/ui/button";
import ConfirmationModal from "@/components/common/ConfirmationModal";
import { RevertDeleteIcon } from "../icons/RevertDeleteIcon";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import dayjs from "dayjs";
import { formatCurrency } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useSettingsStore } from "@/store/useSettingsStore";

type VatType = { id: number; vat_type?: string; value?: number };
type ItemCategory = { category: string; vat_types?: VatType[] };
type LineItemLog = unknown;
type LineItem = {
  id?: number | string;
  item_name?: string | null;
  category?: string | null;
  quantity?: number | string;
  unit_cost?: number | string;
  vat_percentage?: number | string;
  vat_amount?: number | string;
  vat_type_id?: number;
  markup?: number | string;
  markup_type?: string;
  markup_amount?: number | string;
  subtotal?: number | string;
  total?: number | string;
  isDeleted?: boolean;
  comments?: unknown[];
  line_item_logs?: LineItemLog[];
  [key: string]: unknown;
};
type VatTotal = { id: number; vat_type?: string; value?: number; total?: number };
type Totals = {
  subtotal?: number;
  total_markup?: number;
  discount?: number;
  grant?: number;
  reverse_vat?: number;
  vat_totals?: VatTotal[];
  total?: number;
  [key: string]: unknown;
};
type QuoteData = {
  id?: number;
  invoice_number?: unknown;
  line_items?: LineItem[];
  grant_deleted_at?: unknown;
  discount_deleted_at?: unknown;
  [key: string]: unknown;
};

type EditableProps = {
  editable: true;
  form: unknown;
  setShowCommentPanel?: (val: boolean) => void;
  setEditingIndex?: (index: number | null) => void;
  showActions?: boolean;
  quoteData?: unknown;
  totals?: unknown;
  category?: unknown;
  calculateLineItemTotals?: () => void;
  setShowAddModal?: (val: boolean) => void;
  fields?: unknown;
  remove?: (index: number) => void;
  editingIndex?: number | null;
  vatNumber?: string;
};

type ReadOnlyProps = {
  editable: false;
  showActions?: boolean;
  items: Array<{
    id: number;
    item_name: string;
    quantity: number;
    unit_cost: number;
    vat_percentage?: number;
    vat_amount?: number;
    markup?: number;
    uniqueVAT?: boolean;
    uniqueMarkup?: boolean;
    comments?: unknown[];
    line_item_logs?: unknown[];
    isDeleted?: boolean;
  }>;
  onViewComment?: (index: number) => void; // for drawer
  quoteData?: unknown;
  totals?: unknown;
  setShowAddModal?: (val: boolean) => void;
  fields?: unknown;
  category?: unknown;
  calculateLineItemTotals?: () => void;
};

type LineItemMenuProps = {
  onDelete?: () => void;
  onEdit?: () => void;
  index: number;
  readOnly?: boolean;
  form: unknown;
};

type LineItemsTableProps = EditableProps | ReadOnlyProps;

export default function LineItemsTable(props: LineItemsTableProps) {
  const {
    editable: isEditable,
    showActions: _showActions,
    quoteData: _quoteData,
    totals: _totals,
    category: _category,
    calculateLineItemTotals,
    setShowAddModal,
  } = props;
  const quoteData = _quoteData as QuoteData | undefined;
  const totals = ((_totals as Totals | undefined) ?? {}) as Totals;
  const category = _category as ItemCategory[] | undefined;
  const currencySymbol = useSettingsStore(state => state.currencySymbol);
  const [_showCommentPanel, _setShowCommentPanel] = useState(false);
  const [_editingIndex, _setEditingIndex] = useState<number | null>(null);
  const [isLoading, setLoading] = useState(false);
  const [deleteType, setDeleteType] = useState<{ type: string; action: string } | null>(null);
  const [_commentCounts, _setCommentCounts] = useState<Record<number, number>>(() => {
    const counts: Record<number, number> = {};
    quoteData?.line_items?.forEach((item: LineItem, index: number) => {
      counts[index] = item?.line_item_logs?.length ?? 0;
    });
    return counts;
  });
  const [showConfirm, setShowConfirm] = useState(false);
  const [grantDelete, setGrantDelete] = useState<boolean>(Boolean(quoteData?.grant_deleted_at));
  const [discountDelete, setDiscountDelete] = useState<boolean>(
    Boolean(quoteData?.discount_deleted_at)
  );
  const { setShowWelcomePopup: _setShowWelcomePopup } = useAuth();
  const _router = useRouter();

  const LineItemMenu = ({
    onDelete,
    onEdit,
    index: _index,
    readOnly: _readOnly = false,
    form: _form,
  }: LineItemMenuProps) => {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="p-2 rounded hover:bg-gray-100 dark:hover:bg-gray-800">
            <MoreVertical className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-56">
          {/* normal items close the menu */}
          <>
            <DropdownMenuItem onClick={onDelete}>Delete Line Item</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onEdit}>Edit Line Item</DropdownMenuItem>
          </>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };
  // ----------------- EDITABLE MODE -----------------

  if (isEditable) {
    const {
      form: _form,
      quoteData: _quoteData,
      fields: _fields,
      remove,
      setEditingIndex,
      editingIndex,
    } = props;
    const form = _form as UseFormReturn<FieldValues>;
    const fields = _fields as LineItem[] | undefined;
    const quoteData = _quoteData as QuoteData | undefined;
    const handleConfirm = async () => {
      setLoading(true);
      const requestConfig = { url: "", body: {} };
      let deleteText = "";

      // Detect if this is an invoice (has invoice_number) or quote (default to quotes)
      const isInvoice =
        quoteData?.invoice_number !== null && quoteData?.invoice_number !== undefined;
      const entityType = isInvoice ? "invoices" : "quotes";

      if (deleteType?.type === "discount") {
        deleteText = "Discount";
        if (deleteType?.action === "delete") {
          form.setValue(`discount_deleted_at`, dayjs().format("MM-DD-YYYY"));
        } else {
          form.setValue(`discount_deleted_at`, null);
        }
        requestConfig.url = `${entityType}/${quoteData?.id}/discount-grant`;
        requestConfig.body = { action: deleteType?.action, type: "discount" };
      }
      if (deleteType?.type === "grant") {
        deleteText = "Grant";
        if (deleteType?.action === "delete") {
          form.setValue(`grant_deleted_at`, dayjs().format("MM-DD-YYYY"));
        } else {
          form.setValue(`grant_deleted_at`, null);
        }
        requestConfig.url = `${entityType}/${quoteData?.id}/discount-grant`;
        requestConfig.body = { action: deleteType?.action, type: "grant" };
      }
      if (deleteType?.type === "line_item") {
        deleteText = "Line item";
        if (deleteType?.action === "delete") {
          form.setValue(`line_items.${editingIndex ?? -1}.isDeleted`, true);
        } else {
          form.setValue(`line_items.${editingIndex ?? -1}.isDeleted`, false);
        }
        const type = deleteType?.action === "delete" ? "soft-delete" : "restore";
        requestConfig.url = `${entityType}/${quoteData?.id}/line-items/${
          quoteData?.line_items?.[editingIndex ?? -1]?.id
        }/${type}`;
      }
      try {
        await HTTP_CALL({ ...requestConfig, method: PUT })
          .then(response => {
            if (deleteType?.type === "line_item") {
              if (quoteData?.line_items?.[editingIndex ?? -1]) {
                quoteData.line_items[editingIndex ?? -1].line_item_logs = response?.line_item_logs;
              }
            } else if (deleteType?.type === "discount") {
              setDiscountDelete(deleteType?.action === "delete");
            } else if (deleteType?.type === "grant") {
              setGrantDelete(deleteType?.action === "delete");
            }
            calculateLineItemTotals?.();
            toast({
              title: `${deleteText} ${deleteType?.action === "delete" ? "deleted" : "restored"}`,
            });
          })
          .catch(error => {
            toast({
              title: "error while performing operation on line item",
              description: error?.message || "There was an error deleting the line item.",
              variant: "destructive",
            });
            setLoading(false);
          });
      } catch (error) {
        setLoading(false);
      } finally {
        setShowConfirm(false);
        setLoading(false);
      }
    };
    const handleLocalDelete = (ind: number) => {
      remove?.(ind);
      calculateLineItemTotals?.();
    };
    const checkItemPresent = (ind: number, type: string) => {
      // 'line_item' | 'discount' | 'grant'
      if (type === "discount") {
        return Boolean(quoteData?.discount_name) && Number(quoteData?.discount_amount) > 0;
      }
      if (type === "grant") {
        return Boolean(quoteData?.grant_name) && Number(quoteData?.grant_amount) > 0;
      }
      return Boolean(quoteData?.line_items?.[ind]?.id);
    };
    return (
      <>
        <div>
          {/* Header actions */}
          <div className="flex items-center justify-between mb-4">
            <div className="font-semibold text-lg text-left">
              <h2>Line Items</h2>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  // Scroll to top smoothly
                  window.scrollTo({ top: -10, left: 0, behavior: "smooth" });
                  setEditingIndex?.(null);
                  setShowAddModal?.(true);
                }}
              >
                <CirclePlus size={16} className="text-orange-500 inline cursor-pointer" />
              </Button>
            </div>
          </div>
          {/* Table */}
          <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-auto">
            <table className="min-w-full table-fixed divide-y divide-slate-200 dark:divide-slate-700">
              {/* Header */}
              <thead>
                <tr className="bg-blue-50 border-b">
                  <th className="px-2 py-2 w-12"></th>
                  <th className="px-2 py-2 text-left w-[42%]">Items</th>

                  <th className="px-2 py-2 text-left w-[80px] whitespace-nowrap">Qty</th>
                  <th className="px-2 py-2 text-center w-[140px] whitespace-nowrap">Unit Cost</th>
                  <th className="px-2 py-2 text-center w-[140px] whitespace-nowrap">Total Cost</th>
                  <th className="px-2 py-2 text-center w-[40px]"></th>
                  <th className="px-2 py-2 text-center w-[40px]"></th>
                </tr>
              </thead>

              {/* Body */}
              <tbody className="text-gray-700 text-sm dark:text-slate-300">
                {fields?.map((item: LineItem | undefined, index: number) => {
                  if (!item) return null;
                  if (item.category === "Discount" || item.category === "Grant") return null;
                  let isDeleted = false;
                  let isChanged = false;
                  if (quoteData?.line_items?.[index]?.line_item_logs?.length) {
                    const { line_item_logs } = quoteData?.line_items[index];
                    const first =
                      (line_item_logs?.[0] as { log_type?: string } | undefined) ?? undefined;
                    isDeleted = first?.log_type === "deleted";
                    isChanged = first?.log_type === "changed";
                  }
                  return (
                    <React.Fragment key={item?.id}>
                      {/* Main row */}
                      <tr
                        className={
                          isDeleted
                            ? "bg-gray-200 opacity-60"
                            : isChanged
                              ? "bg-[#FFE3D1]"
                              : "border-b dark:bg-slate-800/40 dark:border-slate-700"
                        }
                      >
                        <td className="px-3 py-2 w-12">
                          <div
                            className={`bg-orange-500 w-5 h-5 text-[11px]  flex items-center justify-center text-white font-bold rounded-md`}
                          >
                            {String(item.category ?? "")
                              .charAt(0)
                              .toUpperCase()}
                          </div>
                        </td>
                        <td
                          title={item?.item_name ?? undefined}
                          className="px-2 py-2 truncate text-ellipsis whitespace-nowrap"
                        >
                          {item.item_name ?? ""}
                        </td>

                        <td className="px-2 py-2">{item.quantity}</td>
                        <td className="px-2 py-2 text-center w-[140px] whitespace-nowrap tabular-nums">
                          {formatCurrency(Number(item.unit_cost) || 0)}
                        </td>
                        <td className="px-2 py-2 text-center w-[140px] whitespace-nowrap tabular-nums">
                          {formatCurrency(Number(item.subtotal) || 0)}
                        </td>
                        <td className="px-2 py-2 w-[40px] text-center">
                          {checkItemPresent(index, "line_item") && isDeleted && (
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => {
                                window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
                                setDeleteType({ type: "line_item", action: "restore" });
                                setEditingIndex?.(index);
                                setShowConfirm(true);
                              }}
                            >
                              <RevertDeleteIcon className="h-8 w-8" />
                            </Button>
                          )}
                        </td>
                        {/* Dropdown Menu */}
                        <td className="p-2 align-top text-center w-[40px]">
                          {!isDeleted && (
                            <LineItemMenu
                              onDelete={() => {
                                if (checkItemPresent(index, "line_item")) {
                                  setDeleteType({ type: "line_item", action: "delete" });
                                  setShowConfirm(true);
                                  setEditingIndex?.(index);
                                } else {
                                  handleLocalDelete(index);
                                }
                              }}
                              onEdit={() => {
                                window.scrollTo({ top: -10, left: 0, behavior: "smooth" });
                                setEditingIndex?.(index);
                                setShowAddModal?.(true);
                              }}
                              index={index}
                              form={form}
                            />
                          )}
                        </td>
                      </tr>
                      {(item.vat_percentage || item.markup) &&
                        !["Grant", "Discount"].includes(String(item?.category ?? "")) && (
                          <tr className="bg-gray-50 text-xs border-b">
                            <td colSpan={2} className="px-4 py-1"></td>

                            {/* Markup cell */}
                            <td className="px-2 py-2 text-gray-600 text-right w-[150px] whitespace-nowrap">
                              {item.markup_amount && (
                                <>
                                  Markup {item.markup_type === "percentage" ? "%" : currencySymbol}{" "}
                                  {item.markup}
                                </>
                              )}
                            </td>
                            <td className="px-4 py-1 text-gray-600">
                              {(() => {
                                const vat = category
                                  ?.find(v => v.category === item.category)
                                  ?.vat_types?.find(v => v.id === item.vat_type_id);

                                if (!vat) return null;

                                const isReverse = (vat.vat_type ?? "")
                                  .toLowerCase()
                                  .includes("reverse");

                                return (
                                  <div className="flex items-center gap-1 text-xs">
                                    <span className="text-gray-600">VAT</span>
                                    {isReverse && (
                                      <span className="text-red-500 font-medium">(Reverse)</span>
                                    )}
                                    <span className="text-gray-800">{item.vat_percentage}</span>
                                    <span className="text-gray-600">%</span>
                                  </div>
                                );
                              })()}
                            </td>

                            <td className="px-4 py-1">
                              {item.vat_amount && formatCurrency(item.vat_amount)}
                            </td>
                            <td className="px-4 py-1"></td>
                          </tr>
                        )}
                    </React.Fragment>
                  );
                })}

                {/* Extra rows for Discount and Grant */}
                {fields?.findIndex(i => i?.category === "Discount") !== -1 && (
                  <tr
                    className={
                      discountDelete
                        ? "bg-gray-200 opacity-60"
                        : "border-b dark:bg-slate-800/40 dark:border-slate-700"
                    }
                  >
                    <td className="px-3 py-2 w-12">
                      <div className="bg-orange-500 w-5 h-5 text-[11px]  flex items-center justify-center text-white font-bold rounded-md">
                        D
                      </div>
                    </td>
                    <td className="px-2 py-2">{String(form.watch("discount_name") ?? "")}</td>

                    <td className="px-2 py-2">1</td>
                    <td className="px-2 py-2 text-center w-[150px] text-red-500 font-medium">
                      {String(form.watch("discount_type") ?? "") === "percentage"
                        ? `%${Number(form.watch("discount_value") ?? 0) || 0}`
                        : `-${formatCurrency((form.watch("discount_value") ?? 0) as string | number)}`}
                    </td>
                    <td className="px-2 py-2 text-center w-[150px] text-red-500 font-medium">
                      -{formatCurrency(totals.discount || 0)}
                    </td>
                    <td className="px-2 py-2 w-[40px] text-center">
                      {discountDelete && checkItemPresent(-1, "discount") && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setDeleteType({ type: "discount", action: "restore" });
                            setShowConfirm(true);
                          }}
                        >
                          <RevertDeleteIcon className="h-8 w-8" />
                        </Button>
                      )}
                    </td>
                    {/* Dropdown Menu */}
                    <td className="p-2 align-top text-center w-[40px]">
                      {!discountDelete && (
                        <LineItemMenu
                          onDelete={() => {
                            if (checkItemPresent(-1, "discount")) {
                              setDeleteType({ type: "discount", action: "delete" });
                              setShowConfirm(true);
                            } else {
                              const dInd = fields?.findIndex(i => i?.category === "Discount");
                              if (dInd !== undefined && dInd >= 0) remove?.(dInd);
                              form.setValue("discount_name", "");
                              form.setValue("discount_amount", 0);
                              form.setValue("discount_value", "0.00");
                              form.setValue("discount_type", "percentage");
                              calculateLineItemTotals?.();
                            }
                          }}
                          onEdit={() => {
                            window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
                            setEditingIndex?.(
                              fields?.findIndex(i => i?.category === "Discount") ?? null
                            );
                            setShowAddModal?.(true);
                          }}
                          index={fields?.findIndex(i => i?.category === "Discount") ?? 0}
                          form={form}
                        />
                      )}
                    </td>
                  </tr>
                )}
                {fields?.findIndex(i => i?.category === "Grant") !== -1 && (
                  <tr
                    className={
                      grantDelete
                        ? "bg-gray-200 opacity-60"
                        : "border-b dark:bg-slate-800/40 dark:border-slate-700"
                    }
                  >
                    <td className="px-3 py-2 w-12">
                      <div className="bg-orange-500 w-5 h-5 text-[11px]  flex items-center justify-center text-white font-bold rounded-md">
                        G
                      </div>
                    </td>

                    <td className="px-2 py-2">{String(form.watch("grant_name") ?? "")}</td>

                    <td className="px-2 py-2">1</td>
                    <td className="px-2 py-2 text-center w-[150px] text-red-500 font-medium">
                      {String(form.watch("grant_type") ?? "") === "percentage"
                        ? `%${Number(form.watch("grant_value") ?? 0) || 0}`
                        : `-${formatCurrency(String(form.watch("grant_value") ?? 0))}`}
                    </td>
                    <td className="px-2 py-2 text-center w-[150px] text-red-500 font-medium">
                      -{formatCurrency(totals.grant || 0)}
                    </td>
                    <td className="px-2 py-2 w-[40px] text-center">
                      {grantDelete && checkItemPresent(-1, "grant") && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setDeleteType({ type: "grant", action: "restore" });
                            setShowConfirm(true);
                          }}
                        >
                          <RevertDeleteIcon className="h-8 w-8" />
                        </Button>
                      )}
                    </td>
                    <td className="p-2 align-top text-center w-[40px]">
                      {!grantDelete && (
                        <LineItemMenu
                          onDelete={() => {
                            if (checkItemPresent(-1, "grant")) {
                              setDeleteType({ type: "grant", action: "delete" });
                              setShowConfirm(true);
                            } else {
                              const gInd = fields?.findIndex(i => i?.category === "Grant");
                              if (gInd !== undefined && gInd >= 0) remove?.(gInd);
                              form.setValue("grant_name", "");
                              form.setValue("grant_amount", 0);
                              form.setValue("grant_value", "0.00");
                              form.setValue("grant_type", "percentage");
                              calculateLineItemTotals?.();
                            }
                          }}
                          onEdit={() => {
                            window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
                            setEditingIndex?.(
                              fields?.findIndex(i => i?.category === "Grant") ?? null
                            );
                            setShowAddModal?.(true);
                          }}
                          index={
                            form
                              .getValues()
                              ?.line_items?.findIndex((i: LineItem) => i.category === "Grant") ?? 0
                          }
                          form={form}
                        />
                      )}
                    </td>
                  </tr>
                )}
                {!fields?.length && (
                  <tr>
                    <td colSpan={7} className="text-center text-sm text-red-500 py-2">
                      At least one line item is required
                    </td>
                  </tr>
                )}
              </tbody>

              {/* Footer */}
              {totals && (
                <tfoot className="">
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-2 text-right text-sm font-medium whitespace-nowrap"
                    >
                      Subtotal
                    </td>
                    <td className="px-3 py-2 text-sm font-medium text-right whitespace-nowrap w-[150px] tabular-nums">
                      {formatCurrency(totals.subtotal || 0)}
                    </td>
                  </tr>
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-2 text-right text-sm font-medium whitespace-nowrap"
                    >
                      Markup
                    </td>
                    <td className="px-3 py-2 text-sm font-medium text-right whitespace-nowrap w-[150px] tabular-nums">
                      {formatCurrency(totals.total_markup || 0)}
                    </td>
                  </tr>
                  {totals.discount ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-3 py-2 text-right text-sm font-medium whitespace-nowrap"
                      >
                        Discount
                      </td>
                      <td className="px-3 py-2 text-sm font-medium text-red-500 text-right whitespace-nowrap w-[150px] tabular-nums">
                        -{formatCurrency(totals.discount || 0)}
                      </td>
                    </tr>
                  ) : (
                    <></>
                  )}
                  {(totals.vat_totals?.length ?? 0) > 0 &&
                    totals.vat_totals?.map((vat: VatTotal) => {
                      const isReverse = vat.vat_type?.toLowerCase().includes("reverse");

                      return (
                        <tr key={vat.id}>
                          <td
                            colSpan={6}
                            className="px-3 py-2 text-right text-sm font-medium whitespace-nowrap"
                          >
                            {isReverse ? (
                              <span>
                                Includes Reverse Charge @{" "}
                                <span className="text-red-500">({vat.value}%)</span>
                              </span>
                            ) : (
                              <span>
                                VAT <span className="text-gray-500">({vat.value}%)</span>
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-2 text-sm font-medium text-right whitespace-nowrap w-[150px] tabular-nums">
                            {formatCurrency(vat.total || 0)}
                          </td>
                        </tr>
                      );
                    })}
                  {totals.reverse_vat ? (
                    <tr className="text-red-500 font-medium">
                      <td
                        colSpan={6}
                        className="px-3 py-2 text-right text-sm font-medium whitespace-nowrap"
                      >
                        Reverse VAT @{totals.reverse_vat}%
                      </td>
                      <td className="px-3 py-2 text-sm text-right whitespace-nowrap w-[150px] tabular-nums">
                        0
                      </td>
                    </tr>
                  ) : (
                    <></>
                  )}
                  {totals.grant ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-3 py-2 text-right text-sm font-medium whitespace-nowrap"
                      >
                        Grant
                      </td>
                      <td className="px-3 py-2 text-sm font-medium text-red-500 text-right whitespace-nowrap w-[150px] tabular-nums">
                        -{formatCurrency(totals.grant || 0)}
                      </td>
                    </tr>
                  ) : (
                    <></>
                  )}
                  <tr className="bg-slate-200 font-bold">
                    <td
                      colSpan={6}
                      className="px-3 py-2 text-right text-sm font-bold whitespace-nowrap"
                    >
                      Total{" "}
                      {typeof form.formState.errors?.quote_total?.message === "string" && (
                        <span className="text-red-500 text-xs font-normal ml-2">
                          ({form.formState.errors.quote_total.message})
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-sm font-bold text-right whitespace-nowrap w-[150px] tabular-nums">
                      {formatCurrency(totals.total || 0)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
        {showConfirm && (
          <ConfirmationModal
            isOpen={showConfirm}
            onClose={() => {
              setShowConfirm(false);
              setEditingIndex?.(null);
            }}
            onConfirm={handleConfirm}
            title={`${deleteType?.action === "delete" ? "Delete" : "Restore"} line item`}
            message={`Are you sure you want to ${
              deleteType?.action === "delete" ? "delete" : "restore"
            } line item ?`}
            cancelText="Cancel"
            confirmText={`${deleteType?.action === "delete" ? "Delete" : "Restore"}`}
            isLoading={isLoading}
          />
        )}
      </>
    );
  }

  // ----------------- READ-ONLY MODE -----------------
  else {
    const { items, totals: _totals, quoteData: _quoteData } = props;
    const totals = _totals as Totals | undefined;
    const quoteData = _quoteData as QuoteData | undefined;
    const currency =
      quoteData && typeof (quoteData as { currency_symbol?: unknown }).currency_symbol === "string"
        ? ((quoteData as { currency_symbol: string }).currency_symbol as string)
        : undefined;
    return (
      <div className="table-scroll-section">
        <div className="mx-auto">
          {/* Main items table */}
          <table className="w-full border-collapse table-fixed">
            <thead>
              <tr className="bg-blue-50 border-b">
                <th className="px-2 py-2 w-12"></th>
                <th className="px-2 py-2 text-left">Items</th>
                <th className="px-2 py-2 text-right">Markup</th>
                <th className="px-2 py-2 text-right">VAT</th>
                <th className="px-2 py-2 text-center">Unit</th>
                <th className="px-2 py-2 text-right">Unit Cost</th>
              </tr>
            </thead>

            <tbody className="text-gray-700 text-sm">
              {items.map((item: LineItem) => (
                <tr
                  key={item.id}
                  className={
                    item?.isDeleted
                      ? "bg-gray-200 opacity-60"
                      : "border-b dark:bg-slate-800/40 dark:border-slate-700"
                  }
                >
                  {/* Category Icon */}
                  <td className="px-2 py-2 w-12">
                    <div className="bg-orange-500 w-5 h-5 text-[11px]  flex items-center justify-center text-white font-bold rounded-md">
                      {String(item.category ?? "")
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                  </td>

                  {/* Item Name */}
                  <td className="px-2 py-2">{item.item_name ?? ""}</td>

                  {/* Markup */}
                  <td className="px-2 py-2 text-right">
                    {item.markup_amount
                      ? item.markup_type === "percentage"
                        ? `${item.markup}% (${formatCurrency(item.markup_amount ?? 0, currency)})`
                        : formatCurrency(item.markup_amount ?? 0, currency)
                      : "-"}
                  </td>

                  {/* VAT % */}
                  <td className="px-2 py-2 text-right">
                    {item.vat_percentage ? `${item.vat_percentage}%` : "-"}
                  </td>

                  {/* Quantity */}
                  <td className="px-2 py-2 text-center">{item.quantity}</td>

                  {/* Unit Cost */}
                  <td className="px-2 py-2 text-right whitespace-normal break-words max-w-[120px] overflow-hidden">
                    {formatCurrency(item.unit_cost ?? 0, currency)}
                  </td>
                </tr>
              ))}

              {/* Discount Row */}
              {Boolean(quoteData?.discount_name) && (
                <tr
                  className={
                    discountDelete
                      ? "bg-gray-200 opacity-60"
                      : "border-b dark:bg-slate-800/40 dark:border-slate-700"
                  }
                >
                  <td className="px-2 py-2 w-12">
                    <div className="bg-orange-500 w-5 h-5 text-[11px]  flex items-center justify-center text-white font-bold rounded-md">
                      D
                    </div>
                  </td>
                  <td className="px-2 py-2">{String(quoteData?.discount_name ?? "")}</td>
                  <td className="px-2 py-2 text-right">
                    {String(quoteData?.discount_type ?? "") === "percentage"
                      ? `%${Number(quoteData?.discount_value ?? 0) || 0}`
                      : `-${formatCurrency((quoteData?.discount_value ?? 0) as string | number)}`}
                  </td>
                  <td className="px-2 py-2 text-right">-</td>
                  <td className="px-2 py-2 text-center">1</td>
                  <td className="px-2 py-2 text-right whitespace-normal break-words max-w-[120px] overflow-hidden text-red-500">
                    {`-${formatCurrency(totals?.discount || 0)}`}
                  </td>
                </tr>
              )}

              {/* Grant Row */}
              {Boolean(quoteData?.grant_name) && (
                <tr
                  className={
                    grantDelete
                      ? "bg-gray-200 opacity-60"
                      : "border-b dark:bg-slate-800/40 dark:border-slate-700"
                  }
                >
                  <td className="px-2 py-2 w-12">
                    <div className="bg-orange-500 w-5 h-5 text-[11px]  flex items-center justify-center text-white font-bold rounded-md">
                      G
                    </div>
                  </td>
                  <td className="px-2 py-2">{String(quoteData?.grant_name ?? "")}</td>
                  <td className="px-2 py-2 text-right">
                    {String(quoteData?.grant_type ?? "") === "percentage"
                      ? `%${Number(quoteData?.grant_value ?? 0) || 0}`
                      : formatCurrency((quoteData?.grant_value ?? 0) as string | number)}
                  </td>
                  <td className="px-2 py-2 text-right">-</td>
                  <td className="px-2 py-2 text-center">1</td>
                  <td className="px-2 py-2 text-right whitespace-normal break-words max-w-[120px] overflow-hidden text-red-500">
                    {`-${formatCurrency(totals?.grant || 0)}`}
                  </td>
                </tr>
              )}
              {totals && (
                <>
                  <tr>
                    <td colSpan={4}>&nbsp;</td>
                    <td className="px-2 py-2 text-center font-medium whitespace-nowrap">
                      Subtotal
                    </td>
                    <td className="px-2 py-2 text-right font-medium whitespace-nowrap tabular-nums">
                      {formatCurrency(totals.subtotal || 0, currency)}
                    </td>
                  </tr>

                  <tr>
                    <td colSpan={4}>&nbsp;</td>
                    <td className="px-2 py-2 text-center font-medium whitespace-nowrap">Markup</td>
                    <td className="px-2 py-2 font-medium text-right whitespace-nowrap tabular-nums">
                      {formatCurrency(totals.total_markup || 0, currency)}
                    </td>
                  </tr>

                  {totals.discount ? (
                    <tr>
                      <td colSpan={4}>&nbsp;</td>
                      <td className="px-2 py-2 text-center font-medium whitespace-nowrap">
                        Discount
                      </td>
                      <td className="px-2 py-2 text-right font-medium text-red-500 whitespace-nowrap tabular-nums">
                        -{formatCurrency(totals.discount || 0, currency)}
                      </td>
                    </tr>
                  ) : null}

                  {totals?.vat_totals?.map((vat: VatTotal) => {
                    const isReverse = vat.vat_type?.toLowerCase()?.includes("reverse");

                    return (
                      <tr key={vat.id}>
                        <td colSpan={4}>&nbsp;</td>
                        <td className="px-2 py-2 text-center text-sm font-medium whitespace-nowrap">
                          {isReverse ? (
                            <span>
                              Includes Reverse Charge @{" "}
                              <span className="text-red-500">({vat.value}%)</span>
                            </span>
                          ) : (
                            <span>
                              VAT <span className="text-gray-500">({vat.value}%)</span>
                            </span>
                          )}
                        </td>

                        <td className="px-2 py-2 text-sm font-medium text-right whitespace-nowrap tabular-nums">
                          {formatCurrency(vat.total || 0, currency)}
                        </td>
                      </tr>
                    );
                  })}

                  {totals.grant ? (
                    <tr>
                      <td colSpan={4}>&nbsp;</td>
                      <td className="px-2 py-2 text-center font-medium whitespace-nowrap">Grant</td>
                      <td className="px-2 py-2 text-right font-medium text-red-500 whitespace-nowrap tabular-nums">
                        -{formatCurrency(totals.grant || 0, currency)}
                      </td>
                    </tr>
                  ) : null}

                  <tr className="bg-slate-200 font-bold">
                    <td colSpan={4}>&nbsp;</td>
                    <td className="px-2 py-2 text-center font-bold whitespace-nowrap">Total</td>
                    <td className="px-2 py-2 text-right font-bold whitespace-nowrap tabular-nums">
                      {formatCurrency(totals.total || 0, currency)}
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>

          {/* Totals summary */}
          {/* {totals && (
          <div className="mt-4">
            <table className="ml-auto text-sm text-gray-700 border-collapse">
              <tbody>
                <tr>
                  <td className="px-2 py-2 text-right font-medium">Subtotal</td>
                  <td className="px-2 py-2 text-right font-medium">
                    {formatCurrency(totals.subtotal || 0, currency)}
                  </td>
                </tr>
                <tr>
                  <td className="px-2 py-2 text-right font-medium">Markup</td>
                  <td className="px-2 py-2 font-medium">
                    {formatCurrency(totals.total_markup || 0, currency)}
                  </td>
                </tr>
                {totals.discount ? (
                  <tr>
                    <td className="px-2 py-2 text-right font-medium">Discount</td>
                    <td className="px-3 py-2 text-right font-medium text-red-500">
                      -{formatCurrency(totals.discount || 0, currency)}
                    </td>
                  </tr>
                ) : null}
                {totals.vat_totals.map((vat: VatTotal) => {
                  const isReverse = vat.vat_type?.toLowerCase().includes("reverse");

                  return (
                    <tr key={vat.id}>
                      <td className="px-3 py-2 text-right text-sm font-medium">
                        {isReverse ? (
                          <span>
                            Includes Reverse Charge @{" "}
                            <span className="text-red-500">( {vat.value}% )</span>
                          </span>
                        ) : (
                          <span>
                            VAT <span className="text-gray-500">( {vat.value}% )</span>
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2 text-sm font-medium">
                        {formatCurrency(vat.total || 0, currency)}
                      </td>

                      <td></td>
                    </tr>
                  );
                })}

                {totals.grant ? (
                  <tr>
                    <td className="px-3 py-2 text-right font-medium">Grant</td>
                    <td className="px-3 py-2 text-right font-medium text-red-500">
                      -{formatCurrency(totals.grant || 0, currency)}
                    </td>
                  </tr>
                ) : null}

                <tr className="bg-slate-200 font-bold">
                  <td className="px-3 py-2 text-right font-bold">Total</td>
                  <td className="px-3 py-2 text-right font-bold">
                    {formatCurrency(totals.total || 0, currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )} */}
        </div>
      </div>
    );
  }
}
