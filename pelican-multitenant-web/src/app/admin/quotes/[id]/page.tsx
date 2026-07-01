"use client";
import MainLayout from "@/components/layouts/MainLayout";
import { QuoteDetailModal } from "@/components/quotes/QuoteDetailModal";
import type { ComponentProps } from "react";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { DELETE, GET, HTTP_CALL, type HTTPProps, POST, PUT } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";
import { usePreviewStore } from "@/store/usePreviewStore";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import { useModulePermissions } from "@/hooks/usePermissions";

dayjs.extend(relativeTime);

export default function QuoteDetail() {
  const [quote, setQuote] = useState<Record<string, unknown> | null>(null);
  const [isLoading, setLoading] = useState(false);
  const { logout } = useAuth();
  const quotePermission = useModulePermissions("quotes");
  const params = useParams();
  const quoteId = params?.id;
  const router = useRouter();
  const { setPreviewData } = usePreviewStore();

  const [loadingQuote, setLoadingQuote] = useState(true);

  const showError = (error: unknown) => {
    const message = String((error as { message?: unknown } | null)?.message ?? "");
    if (message.includes("Unauthorized") || message.includes("Token expired")) {
      logout();
    } else {
      toast({
        title: "Error",
        description: getErrorMessage(error, "An error occurred. Please try again."),
        variant: "destructive",
      });
    }
  };

  const getQuoteById = async (id: number, type?: string) => {
    setLoading(true);
    try {
      await HTTP_CALL({
        url: type === "revert" ? `quotes/${id}/snapshots/latest` : `quotes/${id}`,
        method: GET,
      })
        .then(res => {
          const quoteData = res as Record<string, unknown>;
          const lineItems = (quoteData as { line_items?: unknown }).line_items;
          if (type === "revert") {
            (quoteData as Record<string, unknown>).isRevert = true;
            setPreviewData(quoteData);
            router.push(`/admin/quotes/preview`);
            return;
          }
          // Convert quantity to string for form compatibility
          if (Array.isArray(lineItems)) {
            (quoteData as Record<string, unknown>).line_items = lineItems.map(item => {
              const rec = item as Record<string, unknown>;
              const qty = rec.quantity;
              return { ...rec, quantity: qty == null ? "" : String(qty) };
            });
          }
          if (type === "copy") delete quoteData?.id;
          setQuote(quoteData);
        })
        .catch(error => {
          showError(error);
        });
    } catch (error) {
      setLoading(false);
    } finally {
      setLoading(false);
    }
  };

  const handleQuote = async (quote?: Record<string, unknown> | null, type?: string) => {
    // When user clicks "View Details"
    if (type === "detail") {
      // Push the route with quote ID
      router.push(`/admin/quotes/${String(quote?.id ?? "")}`);
    }
    const id = Number(quote?.id ?? 0);
    if (!Number.isNaN(id) && id) {
      await getQuoteById(id, type);
    }
  };

  const fetchQuote = useCallback(async () => {
    if (!quoteId) return;

    setLoadingQuote(true);
    try {
      const config: HTTPProps = { url: `quotes/${quoteId}`, method: GET };
      const response = await HTTP_CALL(config);

      const data = response || null;
      // Process line_items here
      if (data && typeof data === "object") {
        const rec = data as Record<string, unknown>;
        const lineItems = rec.line_items;
        if (Array.isArray(lineItems)) {
          rec.line_items = lineItems.map(item => {
            const itemRec = item as Record<string, unknown>;
            const logs = itemRec.line_item_logs;
            const latestLog = Array.isArray(logs)
              ? (logs[0] as Record<string, unknown> | undefined)
              : undefined;
            return { ...itemRec, isDeleted: latestLog?.log_type === "deleted" };
          });
        }
      }

      setQuote((data as Record<string, unknown>) ?? null);
    } catch (error) {
      toast({ title: "Error", description: "Failed to fetch quote" });
    } finally {
      setLoadingQuote(false);
    }
  }, [quoteId]);

  useEffect(() => {
    if (!quotePermission.canView) return;
    fetchQuote();
  }, [fetchQuote, quotePermission.canView]);

  if (!quote) {
    return (
      <PermissionGuardWrapper module="quotes" action="view">
        <MainLayout>
          <FullScreenLoader isLoading={loadingQuote} />
        </MainLayout>
      </PermissionGuardWrapper>
    );
  }

  const quoteOperations = async (id: number, type: string, title: string, body?: unknown) => {
    setLoading(true);
    if (type === "unlock") type = "lock";
    try {
      const configUrl =
        type === "pdf"
          ? `quotes/general/${id}/${type}`
          : type === "delete"
            ? `quotes/${id}`
            : type === "update-status"
              ? `quotes/${id}`
              : `quotes/${id}/${type}`;
      const configMethod =
        type === "pdf"
          ? GET
          : type === "delete"
            ? DELETE
            : type === "update-status"
              ? PUT
              : ["lock", "unlock"].includes(type)
                ? PUT
                : POST;
      const config: HTTPProps = { url: configUrl, method: configMethod };

      if (body) {
        config.body = body;
      }
      if (type === "pdf") {
        config.headers = {
          Accept: "application/pdf",
        };
      }

      await HTTP_CALL(config)
        .then(async response => {
          if (type === "pdf") {
            const blob = await response;
            const disposition = response?.headers?.get("Content-Disposition");
            let filename = "quote.pdf";
            if (disposition && disposition?.includes("filename=")) {
              const match = disposition.match(/filename="?([^"]+)"?/);
              if (match?.[1]) filename = match[1];
            }

            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = filename;

            // Append, click, and remove
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);

            // Release memory
            window.URL.revokeObjectURL(url);
          } else {
            if (type === "delete") {
              router.push(`/admin/quotes`);
            } else {
              fetchQuote();
            }
          }
          if (type !== "pdf") {
            toast({
              title: title,
              description:
                String((response as { message?: unknown } | null)?.message ?? "").trim() ||
                `${title} successfully.`,
            });
          }
        })
        .catch(error => {
          showError(error);
        });
    } catch (error) {
      setLoading(false);
    } finally {
      setLoading(false);
    }
  };

  const reviewQuote = async (comment: string, id: number) => {
    setLoading(true);
    try {
      const config: HTTPProps = {
        url: `quotes/${id}/mark-reviewed`,
        method: PUT,
        body: {
          action: "review",
          notes: comment,
        },
      };
      await HTTP_CALL(config)
        .then(response => {
          toast({
            title: "Reviewed",
            description: `${response?.message}`,
          });
        })
        .catch(_error => {});
    } catch (error) {
      setLoading(false);
    } finally {
      setLoading(false);
      fetchQuote();
    }
  };

  const convertQuoteToInvoice = async (id: number) => {
    setLoading(true);
    try {
      const config: HTTPProps = {
        url: `quotes/${id}/convert-to-invoice`,
        method: POST,
      };

      await HTTP_CALL(config)
        .then(response => {
          toast({
            title: "Converted",
            description: response?.message || "Quote successfully converted to invoice.",
          });
          router.push("/admin/quotes");
        })
        .catch(_error => {});
    } catch (error) {
    } finally {
      setLoading(false);
      fetchQuote();
    }
  };

  const lineItems = (quote as { line_items?: unknown } | null)?.line_items;
  if (Array.isArray(lineItems)) {
    lineItems.forEach(item => {
      const rec = item as Record<string, unknown>;
      const logs = rec.line_item_logs;
      const latestLog = Array.isArray(logs)
        ? (logs[0] as Record<string, unknown> | undefined)
        : undefined;
      rec.isDeleted = latestLog?.log_type === "deleted";
    });
  }

  return (
    <PermissionGuardWrapper module="quotes" action="view">
      <MainLayout>
        <FullScreenLoader isLoading={isLoading} />
        <QuoteDetailModal
          quote={quote as unknown as ComponentProps<typeof QuoteDetailModal>["quote"]}
          onHandleQuote={handleQuote}
          onQuoteOperations={quoteOperations}
          isLoading={isLoading}
          reviewQuote={reviewQuote}
          convertQuoteToInvoice={convertQuoteToInvoice}
        />
      </MainLayout>
    </PermissionGuardWrapper>
  );
}
