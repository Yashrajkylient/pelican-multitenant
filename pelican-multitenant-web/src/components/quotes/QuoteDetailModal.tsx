import {
  Archive,
  ArchiveRestore,
  Bookmark,
  Download,
  Edit,
  Eye,
  Lock,
  MessageSquare,
  MoreVertical,
  Unlock,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { HTTP_CALL, PUT } from "@/lib/api";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { calculateLineItemTotals, formatDate } from "@/lib/utils";

import { Button } from "../ui/button";
import { ConfirmationModal } from "../ui/confirm-modal";
import { ConvertToInvoiceModal } from "../ui/convert-to-invoice-modal";
import { ItemCommentsDrawer } from "./QuoteItemsComments";
import LineItemsTable from "./LineItemsTable";
import Review from "./Review";
import { ShareWithCustomerPopup } from "./ShareWithCustomerModal";
import StatusBadge from "../ui/StatusBadge";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";
import { usePreviewStore } from "@/store/usePreviewStore";
import { useRouter } from "next/navigation";
import { useState } from "react";

dayjs.extend(relativeTime);

type QuoteLineItemLog = { log_type?: string };
type QuoteLineItem = {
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
  line_item_logs?: QuoteLineItemLog[];
  isDeleted?: boolean;
} & Record<string, unknown>;
type QuoteHistoryEntry = Record<string, unknown> & {
  field_changed?: string;
  old_value?: Record<string, unknown> & { status_label?: string };
  new_value?: Record<string, unknown> & { status_label?: string };
  notes?: string;
  created_at?: string;
  action_type?: string;
  id?: number | string;
};
type QuoteResponse = Record<string, unknown> & {
  id: number;
  responded_by_name?: string;
  responded_on?: string;
  reason?: string;
  is_acknowledged?: boolean;
};
type QuoteComment = { id: number; created_at: string; message: string };
type QuoteLike = Record<string, unknown> & {
  id: number;
  quote_number?: string;
  title?: string;
  description?: string;
  customer_name?: string;
  project_title?: string;
  status?: string;
  is_archived?: boolean;
  isLocked?: boolean;
  hasUpdates?: boolean;
  isReviewed?: boolean;
  issue_date?: string;
  expiration_date?: string;
  deposit_required?: boolean;
  deposit_value?: string | number;
  deposit_type?: string;
  line_items?: QuoteLineItem[];
  comments?: QuoteComment[];
  history?: QuoteHistoryEntry[];
  responses?: QuoteResponse[];
};

interface QuoteDetailModalProps {
  quote: QuoteLike | null;
  onClose?: () => void;
  onHandleQuote?: (quote: QuoteLike, type: string) => void;
  onQuoteOperations?: (id: number, type: string, title: string, body?: unknown) => void;
  isLoading: boolean;
  onLockToggle?: (quote: QuoteLike) => void;
  onEditQuote?: (quote: QuoteLike) => void;
  onRequestEdit?: (quote: QuoteLike) => void;
  userRole?: "admin" | "operative";
  onSubmit?: unknown;
  reviewQuote?: (comment: string, quoteId: number) => Promise<void> | void;
  convertQuoteToInvoice?: unknown;
}

export function QuoteDetailModal({
  quote,
  onHandleQuote,
  onQuoteOperations,
  isLoading,
  reviewQuote,
  convertQuoteToInvoice: _convertQuoteToInvoice,
}: QuoteDetailModalProps) {
  const [activeTab, setActiveTab] = useState("details");
  const { canDelete, canEdit, canLockUnlock } = useModulePermissions("quotes");
  const { canCreate: canCreateInvoice } = useModulePermissions("invoices");
  const [shareWithCustomer, setShareWithCustomer] = useState<boolean>(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmObj, setConfirmObj] = useState<{
    id: number;
    type: string;
    title: string;
    body?: unknown;
  }>({
    id: 0,
    type: "",
    title: "",
    body: undefined,
  });
  const [showLogsDrawer, setShowLogsDrawer] = useState(false);
  const [showAckPopup, setShowAckPopup] = useState(false);
  const [ackMessage, setAckMessage] = useState("");
  const [loader, setLoader] = useState<boolean>(false);
  const [showResponsePopup, setShowResponsePopup] = useState(false);
  const [responseId, setResponseId] = useState(0);
  const [customerResponse, setCustomerResponse] = useState<QuoteResponse[]>(quote?.responses || []);
  const [showCommentPanel, setShowCommentPanel] = useState(false);
  const [commentsLog, setCommentsLog] = useState<unknown[]>(quote?.comments || []);
  const [showReview, setShowReview] = useState(false);
  const [showConvertModal, setShowConvertModal] = useState(false);
  const { setPreviewData } = usePreviewStore();
  const router = useRouter();
  if (!quote) return null;

  quote?.line_items?.forEach((item: QuoteLineItem) => {
    const latestLog = item?.line_item_logs?.[0]; // assuming sorted latest first
    item.isDeleted = latestLog?.log_type === "deleted";
  });
  const comments: QuoteComment[] = quote?.comments || [];
  const items: QuoteLineItem[] = quote?.line_items || [];

  const totals = calculateLineItemTotals(quote);
  const quoteStatus = String(quote.status ?? "").toLowerCase();
  const handleConfirm = async () => {
    let body: unknown = confirmObj.body;
    if (["lock", "unlock"].includes(confirmObj?.type)) {
      body = {
        action: confirmObj?.type,
        reason: confirmObj?.type,
      };
    }
    await onQuoteOperations?.(confirmObj?.id, confirmObj?.type, confirmObj?.title, body);
    handleClose();
  };

  const handleClose = () => {
    setConfirmObj({ id: 0, type: "", title: "", body: undefined });
    setShowConfirm(false);
  };

  const handleSaveAsTemplate = async () => {
    if (!quote?.id) {
      toast({
        title: "Error",
        description: "Quote id not found",
        variant: "destructive",
      });
      return;
    }

    onQuoteOperations?.(quote.id, "save-as-template", "Save as Template");
  };

  const ackCustomerQuery = async () => {
    const { id: quoteId } = quote;
    setLoader(true);
    try {
      await HTTP_CALL({
        url: `quotes/${quoteId}/responses/${responseId}/acknowledge`,
        method: PUT,
        body: {
          acknowledgement_comment: ackMessage,
        },
      })
        .then(response => {
          setCustomerResponse((prev: QuoteResponse[]) =>
            prev.map((res: QuoteResponse) =>
              res.id === responseId ? { ...(response?.data?.[0] as QuoteResponse) } : res
            )
          );
          toast({
            title: "Acknowledge",
            description: `${response?.message}`,
          });
        })
        .catch(_error => {});
    } catch (error) {
      setLoader(false);
    } finally {
      setResponseId(0);
      setAckMessage("");
      setShowAckPopup(false);
      setLoader(false);
    }
  };

  const formatDateTime = (date: string) => {
    const d = dayjs(date);

    if (d.isSame(dayjs(), "day")) {
      return d.format("hh:mm A"); // show time if today
    }

    return d.fromNow(); // show full date + time if not today
  };

  return (
    <>
      <div>
        <div>
          <div>
            <div className="gap-4 flex-wrap flex items-center justify-between">
              <div className="">
                <div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {quote?.quote_number}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1">
                    <span className="truncate max-w-[150px]" title={quote?.title}>
                      {quote?.title}
                    </span>
                    <span>• {quote?.customer_name}</span>
                  </p>
                </div>
                {quote.isLocked && (
                  <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                    <Lock className="w-4 h-4" />
                    <span className="text-sm font-medium">Locked</span>
                  </div>
                )}
                {quote.hasUpdates && !quote.isReviewed && (
                  <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400">
                    <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                    <span className="text-sm font-medium">Has Updates</span>
                  </div>
                )}
              </div>
              <div className="flex gap-1 sm:gap-4 flex-wrap items-center">
                {quote?.quote_number && (
                  <>
                    {/* Comment button */}
                    {!quote?.is_archived && canEdit && (
                      <div className="relative">
                        <Button
                          variant="ghost"
                          className="h-8 w-8 p-0"
                          onClick={() => setShowCommentPanel(true)}
                        >
                          <MessageSquare size={22} className="text-gray-700" />
                          {commentsLog?.filter((e: unknown) => Boolean(e))?.length > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-white">
                              {commentsLog?.filter((e: unknown) => Boolean(e))?.length}
                            </span>
                          )}
                        </Button>
                      </div>
                    )}

                    {/* Action buttons */}
                    {quote?.id &&
                      !["locked"].includes(quote?.status ?? "") &&
                      !quote?.is_archived &&
                      canEdit && (
                        <>
                          {quote?.status === "approved" && canCreateInvoice && (
                            <Button
                              type="button"
                              variant="outline"
                              loading={isLoading}
                              className="px-2 sm:px-3 py-1 text-sm"
                              onClick={() => setShowConvertModal(true)}
                            >
                              Convert to invoice
                            </Button>
                          )}
                          <Button
                            type="button"
                            loading={isLoading}
                            disabled={!quote?.id}
                            className="px-2 sm:px-3 py-1 text-sm"
                            onClick={() => setShareWithCustomer(true)}
                          >
                            {quoteStatus === "sent"
                              ? "Reshare with Customer"
                              : "Share with Customer"}
                          </Button>

                          {quote?.status?.toLowerCase() === "draft" && (
                            <Button
                              type="button"
                              variant="outline"
                              loading={isLoading}
                              className="px-2 sm:px-3py-1 text-sm"
                              onClick={() => onHandleQuote?.(quote, "revert")}
                            >
                              Revert changes
                            </Button>
                          )}

                          {/* Manual status update on Sent quotes */}
                          {quoteStatus === "sent" && (
                            <>
                              <Button
                                type="button"
                                variant="outline"
                                loading={isLoading}
                                className="px-2 sm:px-3 py-1 text-sm"
                                onClick={() => {
                                  setShowConfirm(true);
                                  setConfirmObj({
                                    id: quote.id,
                                    type: "update-status",
                                    title: "Accepted",
                                    body: { status: "approved" },
                                  });
                                }}
                              >
                                Accept
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                loading={isLoading}
                                className="px-2 sm:px-3 py-1 text-sm border-red-300 text-red-700 hover:bg-red-50"
                                onClick={() => {
                                  setShowConfirm(true);
                                  setConfirmObj({
                                    id: quote.id,
                                    type: "update-status",
                                    title: "Rejected",
                                    body: { status: "rejected" },
                                  });
                                }}
                              >
                                Reject
                              </Button>
                            </>
                          )}

                          {/* Mark as reviewed should only exist in Draft to prevent moving backwards */}
                          {quoteStatus === "draft" && (
                            <Button
                              type="button"
                              disabled={isLoading}
                              className="px-2 sm:px-3 py-1 text-sm"
                              onClick={() => setShowReview(true)}
                            >
                              Mark as reviewed
                            </Button>
                          )}
                        </>
                      )}

                    {/* Dropdown */}
                    {canEdit ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            className="h-8 w-6 sm:w-8 p-0"
                            disabled={isLoading}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="end">
                          {["locked", "approved"].includes(quote.status ?? "") &&
                            !quote?.is_archived &&
                            canLockUnlock && (
                              <>
                                <DropdownMenuItem
                                  onClick={() => {
                                    setShowConfirm(true);
                                    setConfirmObj({
                                      id: quote.id,
                                      type:
                                        quote.status === "locked"
                                          ? "unlock"
                                          : quote.status === "approved"
                                            ? "lock"
                                            : "",
                                      title: `Quote ${
                                        quote.status === "locked" ? "Unlocked" : "Locked"
                                      }`,
                                    });
                                  }}
                                >
                                  {quote.status === "locked" ? (
                                    <>
                                      <Unlock className="mr-2 h-4 w-4" />
                                      Unlock Quote
                                    </>
                                  ) : (
                                    quote.status === "approved" && (
                                      <>
                                        <Lock className="mr-2 h-4 w-4" />
                                        Lock Quote
                                      </>
                                    )
                                  )}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                              </>
                            )}

                          <DropdownMenuItem
                            onClick={() =>
                              onQuoteOperations?.(quote?.id, "pdf", "Document Downloaded")
                            }
                          >
                            <Download className="mr-2 h-4 w-4" />
                            Download
                          </DropdownMenuItem>

                          <DropdownMenuSeparator />

                          <DropdownMenuItem
                            onClick={() => {
                              setPreviewData(quote);
                              router.push(`/admin/quotes/preview`);
                            }}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            Preview
                          </DropdownMenuItem>

                          <DropdownMenuItem onClick={handleSaveAsTemplate}>
                            <Bookmark className="mr-2 h-4 w-4" />
                            Save as Template
                          </DropdownMenuItem>

                          {!["locked", "invoiced"].includes(quote.status ?? "") &&
                            !quote?.is_archived &&
                            canEdit && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => router.push(`/admin/quotes/${quote?.id}/edit`)}
                                >
                                  <Edit className="mr-2 h-4 w-4" />
                                  Edit Quote
                                </DropdownMenuItem>
                              </>
                            )}

                          {quote?.status !== "locked" && !quote?.is_archived && canDelete && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-red-600"
                                onClick={() => {
                                  setShowConfirm(true);
                                  setConfirmObj({
                                    id: quote?.id,
                                    type: "delete",
                                    title: "Archive Quote",
                                  });
                                }}
                              >
                                <Archive className="mr-2 h-4 w-4" />
                                Archive
                              </DropdownMenuItem>
                            </>
                          )}
                          {quote?.is_archived && canDelete && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => {
                                  setShowConfirm(true);
                                  setConfirmObj({
                                    id: quote?.id,
                                    type: "unarchive",
                                    title: "Unarchive Quote",
                                  });
                                }}
                              >
                                <ArchiveRestore className="mr-2 h-4 w-4" />
                                Unarchive
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full">
            <TabsContent value="details" className="space-y-6">
              <div className="grid grid-cols-1 gap-12">
                <Card className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
                  <CardContent className="space-y-6 p-4">
                    {/* Quote Title & Description */}
                    <div>
                      <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                        Quote Title
                      </p>
                      <p
                        title={quote?.title}
                        className="text-lg font-semibold text-gray-900 dark:text-gray-100 truncate max-w-[250px] inline-block align-middle"
                      >
                        {quote?.title ?? "-"}
                      </p>

                      <p
                        title={quote?.description}
                        className="text-sm text-gray-600 dark:text-gray-400 truncate max-w-[250px]"
                      >
                        {quote?.description ?? "-"}
                      </p>
                    </div>

                    {/* Customer, Project, Status */}
                    {/* Seen Info (only once) */}
                    {customerResponse?.length ? (
                      <div className="w-[200px]">
                        <p
                          className="flex items-center text-sm text-[#FF5500] px-2 py-1 rounded-full w-[250px]"
                          style={{ background: "#FFE6D9" }}
                        >
                          <span
                            className="inline-block w-3 h-3 rounded-full mr-2"
                            style={{
                              backgroundColor: "#FF5500",
                              boxShadow: "#FFAA80",
                            }}
                          ></span>
                          Seen by customer at{" "}
                          {formatDate(String(customerResponse[0]?.responded_on ?? ""))}
                        </p>
                      </div>
                    ) : null}
                    <div className="grid grid-cols-3 lg:grid-cols-5 gap-6">
                      <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Customer
                        </p>
                        <p className="text-sm text-gray-900 dark:text-gray-100 mt-1 break-all">
                          {quote?.customer_name ?? "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Project
                        </p>
                        <p className="text-sm text-gray-900 dark:text-gray-100 mt-1 break-all">
                          {quote?.project_title ?? "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Status
                        </p>
                        <StatusBadge status={quote?.status ?? ""} />
                      </div>
                    </div>

                    {/* Dates & Deposit */}
                    <div className="grid grid-cols-3 lg:grid-cols-5 gap-6">
                      <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Created on
                        </p>
                        <p className="text-sm text-gray-900 dark:text-gray-100 mt-1">
                          {formatDate(String(quote?.issue_date ?? ""))}
                        </p>
                      </div>
                      <div className="">
                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Expires on
                        </p>
                        <p className="text-sm text-gray-900 dark:text-gray-100 mt-1">
                          {formatDate(String(quote?.expiration_date ?? ""))}
                        </p>
                      </div>
                      {quote?.deposit_required && (
                        <div>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                            Deposit Required
                          </p>
                          <p className="text-sm text-gray-900 dark:text-gray-100 mt-1 break-all">
                            {quote?.deposit_value
                              ? `${quote?.deposit_value}${quote?.deposit_type === "percentage" ? "%" : ""}`
                              : "-"}
                          </p>
                        </div>
                      )}
                    </div>
                  </CardContent>

                  {/* Customer Response Section */}
                  <div className="p-3">
                    {customerResponse?.length ? (
                      <>
                        <Button
                          variant="outline"
                          className="w-[200px] justify-center bg-[#C4D3F2] hover:bg-[#C4D3F2] text-[#2924A8] hover:text-[#2924A8] border border-[#2924A8] mb-2"
                          onClick={() => setShowResponsePopup(true)}
                        >
                          See customer response ({customerResponse?.length})
                        </Button>

                        {/* Popup */}
                        <Dialog open={showResponsePopup} onOpenChange={setShowResponsePopup}>
                          <DialogContent className="max-h-[70vh] overflow-y-auto">
                            <DialogHeader>
                              <DialogTitle>
                                Customer response ({customerResponse?.length})
                              </DialogTitle>
                            </DialogHeader>

                            <div className="space-y-4">
                              {customerResponse.map((res: QuoteResponse, idx: number) => (
                                <div
                                  key={idx}
                                  className="border rounded-lg p-4 dark:bg-slate-800 shadow-sm"
                                >
                                  <div className="flex justify-between items-center mb-2">
                                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                                      {res.responded_by_name}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                      {formatDate(String(res.responded_on ?? ""))}
                                    </p>
                                  </div>
                                  <p className="text-sm text-slate-900 dark:text-slate-100 mb-3 leading-relaxed">
                                    {res.reason}
                                  </p>
                                  <div className="flex justify-between items-center">
                                    <p className="text-xs">
                                      {formatDateTime(String(res.responded_on ?? ""))}
                                    </p>
                                    <Button
                                      size="sm"
                                      className={`px-4 ${
                                        res.is_acknowledged
                                          ? "bg-slate-200 text-slate-600 cursor-not-allowed"
                                          : "bg-orange-100 text-orange-700 hover:bg-orange-200"
                                      }`}
                                      disabled={res.is_acknowledged}
                                      onClick={() => {
                                        setResponseId(res?.id);
                                        setShowAckPopup(true);
                                      }}
                                    >
                                      {res.is_acknowledged ? "Acknowledged" : "Acknowledge"}
                                    </Button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </DialogContent>
                        </Dialog>
                      </>
                    ) : (
                      <p className="text-sm text-slate-500">No queries raised by customer</p>
                    )}
                  </div>
                </Card>
              </div>
              {/* <div className="flex-1 md:max-w-full max-w-[396px] tab-mobile-width"> */}
              <div className="flex-1 tab-mobile-width">
                <Card className="p-0">
                  <CardHeader>
                    <CardTitle>Line Items</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4 table-scroll-section">
                      <LineItemsTable
                        editable={false}
                        showActions={false}
                        items={items}
                        quoteData={quote}
                        totals={totals}
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="comments" className="space-y-4">
              {comments.length === 0 ? (
                <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                  No comments yet
                </div>
              ) : (
                comments.map((comment: QuoteComment) => (
                  <Card key={comment.id}>
                    <CardContent className="pt-6">
                      <div className="flex items-start gap-4">
                        <Avatar className="w-8 h-8">
                          <AvatarFallback>{(quote?.customer_name ?? "").charAt(0)}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {quote?.customer_name}
                            </span>

                            <span className="text-sm text-slate-500 dark:text-slate-400">
                              {formatDate(comment.created_at)}
                            </span>
                          </div>
                          <p className="text-sm text-slate-900 dark:text-slate-100 mb-3">
                            {comment.message}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>

            <TabsContent value="history" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Edit History</CardTitle>
                  <CardDescription>Track all changes made to this quote</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {quote?.history?.map((entry: QuoteHistoryEntry) => {
                      const changes: string[] = [];

                      if (entry.field_changed) {
                        const fields = entry.field_changed.split(",").map((f: string) => f.trim());

                        fields.forEach((field: string) => {
                          let oldVal = entry.old_value?.[field];
                          let newVal = entry.new_value?.[field];

                          // Convert field name → Human readable (Deposit Type, Deposit Value, etc.)
                          const label = field
                            .replace(/_/g, " ") // underscores → spaces
                            .replace(/\b\w/g, (c: string) => c.toUpperCase()); // capitalize words

                          if (field === "status_id") {
                            oldVal = entry.old_value?.status_label ?? oldVal;
                            newVal = entry.new_value?.status_label ?? newVal;
                            changes.push(`${label}: ${oldVal ?? ""} → ${newVal ?? ""}`);
                          } else {
                            changes.push(`${label}: ${oldVal ?? ""} → ${newVal ?? ""}`);
                          }
                        });
                      }

                      // fallback if only notes exist
                      if (entry.notes && !entry.field_changed) {
                        changes.push(entry.notes);
                      }

                      return (
                        <div key={entry.id} className="bg-gray-50 rounded-lg p-4 shadow-sm">
                          <div className="flex items-center gap-2 text-sm text-gray-600 mb-1">
                            <div className="w-8 h-8 flex items-center justify-center bg-blue-100 rounded-full text-blue-600">
                              ✏️
                            </div>
                            <span className="font-semibold">{quote?.customer_name}</span>
                            <span>•</span>
                            <span>{formatDate(String(entry?.created_at ?? ""))}</span>
                          </div>

                          <div className="font-semibold mb-1">{entry.action_type}</div>

                          <div className="text-gray-700 text-sm space-y-1">
                            {changes.map((change, i) => (
                              <div key={i}>{change}</div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
          <DialogFooter></DialogFooter>
        </div>
      </div>
      {/* Drawer for Logs */}
      <Sheet open={showLogsDrawer} onOpenChange={setShowLogsDrawer}>
        <SheetContent side="right" className="w-[400px] sm:w-[600px]">
          <SheetHeader>
            <SheetTitle>Customer Query Logs</SheetTitle>
          </SheetHeader>
          <div className="space-y-4 mt-4">
            {quote?.responses?.length ? (
              (quote.responses ?? []).map((log: QuoteResponse) => (
                <div
                  key={log.id}
                  className="border-b pb-3 text-sm text-slate-700 dark:text-slate-300"
                >
                  <p className="font-medium">{log.responded_by_name}</p>
                  <p className="text-xs text-slate-500">
                    {formatDate(String(log.responded_on ?? ""))}
                  </p>
                  {log.reason && <p className="mt-1">{log.reason}</p>}
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No logs found</p>
            )}
          </div>
        </SheetContent>
      </Sheet>
      {showAckPopup && (
        <Dialog open={showAckPopup} onOpenChange={setShowAckPopup}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Acknowledge Customer Query</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <textarea
                className="w-full border rounded-md p-2 text-sm dark:bg-slate-800 dark:text-slate-100"
                rows={4}
                placeholder="Write your acknowledgment..."
                value={ackMessage}
                onChange={e => setAckMessage(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setAckMessage("");
                  setShowAckPopup(false);
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (!ackMessage.trim()) return;
                  ackCustomerQuery();
                }}
                disabled={loader}
              >
                {loader ? "Processing" : "Submit"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {shareWithCustomer && (
        <ShareWithCustomerPopup
          isOpen={shareWithCustomer}
          onClose={() => setShareWithCustomer(false)}
          quote={quote}
          documentType="quote"
          onSuccess={() => onQuoteOperations?.(quote?.id, "send", "Quote Sent", { type: "email" })}
        />
      )}
      {showConfirm && (
        <ConfirmationModal
          isOpen={showConfirm}
          onClose={handleClose}
          onConfirm={handleConfirm}
          title={
            confirmObj?.title || (confirmObj?.type === "delete" ? "Archive Quote" : "Lock Quote")
          }
          message={
            confirmObj?.type === "delete"
              ? "Are you sure you want to archive quote ?"
              : confirmObj?.type === "unarchive"
                ? "Are you sure you want to unarchive quote ?"
                : confirmObj?.type === "update-status"
                  ? `Are you sure you want to update status to ${confirmObj?.title}?`
                  : `Are you sure you want to ${confirmObj?.type} quote ?`
          }
          confirmText={
            confirmObj?.type === "delete"
              ? "Archive"
              : confirmObj?.type === "unarchive"
                ? "Unarchive"
                : confirmObj?.type === "update-status"
                  ? "Update Status"
                  : confirmObj?.type?.charAt(0).toUpperCase() +
                    confirmObj?.type.slice(1).toLowerCase()
          }
          cancelText="Cancel"
          isLoading={isLoading}
        />
      )}
      {showCommentPanel && (
        <ItemCommentsDrawer
          open={showCommentPanel}
          onOpenChange={setShowCommentPanel}
          quoteId={quote?.id}
          quoteStatus={quote?.status}
          commentsLog={setCommentsLog}
          itemType="quotes"
        />
      )}
      {showReview && (
        <Review
          isOpen={showReview}
          onClose={() => setShowReview(false)}
          onSubmit={(comment: string) => {
            if (quote?.id) reviewQuote?.(comment, quote.id);
          }}
        />
      )}
      {showConvertModal && (
        <ConvertToInvoiceModal
          isOpen={showConvertModal}
          onClose={() => {
            setShowConvertModal(false);
          }}
          quoteId={quote?.id}
          quoteTitle={quote?.title || ""}
        />
      )}
    </>
  );
}
