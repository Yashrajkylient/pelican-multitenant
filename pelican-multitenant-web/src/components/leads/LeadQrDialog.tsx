"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Download, LinkIcon } from "lucide-react";
import { useCallback, useEffect, useMemo } from "react";

import { Button } from "@/components/ui/button";
import Image from "next/image";
import Link from "next/link";
import QRCode from "react-qr-code";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { useCommonStore } from "@/store/commonStore";

interface LeadQrDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function LeadQrDialog({ open, onOpenChange }: LeadQrDialogProps) {
  const { loading, tenant, fetchTenantData } = useCommonStore();

  useEffect(() => {
    if (open) {
      fetchTenantData();
    }
  }, [fetchTenantData, open]);

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const captureUrl = `${baseUrl}/customer/qr/${tenant?.access_key}`;

  const qrImageUrl = useMemo(
    () =>
      `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(
        captureUrl
      )}`,
    [captureUrl]
  );

  const handleCopyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(captureUrl);
      toast({
        title: "Copied!",
        description: "The link has been copied to your clipboard.",
        variant: "default",
      });
    } catch (error) {
      toast({
        title: "Clipboard unavailable",
        description: "Your browser blocked clipboard access.",
        variant: "destructive",
      });
    }
  }, [captureUrl]);

  const handleDownload = useCallback(async () => {
    try {
      const response = await fetch(qrImageUrl);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "lead-capture-qr.png";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast({
        title: "Download failed",
        description: "Please try again in a moment.",
        variant: "destructive",
      });
    }
  }, [qrImageUrl]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="popup-background max-w-md border-0 p-2 max-h-[90vh] overflow-y-auto capture-qr-dialog">
        <div className="space-y-4 p-4 bg-[#F7F7FD]">
          <DialogHeader className="space-y-2 text-center">
            <DialogTitle className="text-2xl font-semibold text-slate-900">
              Capture lead through QR
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-500 leading-relaxed">
              Share this QR code so customers can submit enquiries instantly. Businesses can print
              or display it on flyers, vans, or signage to boost response rates.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-5 bg-white border-[#C4D3F2] border-2 rounded-xl px-3 py-5">
            {loading ? (
              <>
                <div className="relative mx-auto w-fit rounded-2xl ">
                  <Skeleton className="h-[212px] w-[212px] rounded-xl" />
                  <Skeleton className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-sm" />
                </div>
                <Skeleton className="mt-4 mx-auto h-5 w-48" />
              </>
            ) : (
              <>
                <div className="relative mx-auto w-fit ">
                  <div className="flex items-center justify-center">
                    <QRCode
                      value={captureUrl}
                      size={212}
                      style={{ height: "auto", width: "100%" }}
                    />
                  </div>
                  <div className="pointer-events-none absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-sm border-white bg-white">
                    <Image
                      src="/Logo/subtract.png"
                      alt="Pelican logo"
                      width={28}
                      height={28}
                      className="brightness-0"
                    />
                  </div>
                </div>
                <div className="mt-4 text-center">
                  <Link
                    href={captureUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block px-3 py-1 text-sm text-[#4334B5] hover:underline rounded break-all"
                  >
                    Submit an enquiry online
                  </Link>
                </div>
              </>
            )}
          </div>

          <div className="bg-white border-[#C4D3F2] qr-button border-2 rounded-xl  p-4 shadow-sm">
            {loading ? (
              <div className="grid grid-cols-2 gap-3 ">
                {[1, 2].map(i => (
                  <div key={i} className="flex flex-col items-center gap-1">
                    <Skeleton className="h-14 w-[90px] rounded-md bg-[#F7F9FD]" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {/* Copy link */}
                <div className="flex flex-col items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-14 w-[90px] flex items-center justify-center rounded-md border-[#E6E3FF] bg-[#F7F9FD] text-slate-700"
                    onClick={handleCopyLink}
                  >
                    <LinkIcon className="h-6 w-6" />
                  </Button>
                  <span className="text-sm font-medium text-center">Copy link</span>
                </div>

                {/* Download */}
                <div className="flex flex-col items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-14 w-[90px] flex items-center justify-center rounded-md border-[#E6E3FF] bg-[#F7F9FD] text-slate-700"
                    onClick={handleDownload}
                  >
                    <Download className="h-6 w-6" />
                  </Button>
                  <span className="text-sm font-medium text-center">Download</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
