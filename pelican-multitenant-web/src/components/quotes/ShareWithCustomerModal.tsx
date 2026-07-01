"use client";

import { Check, Copy, Link2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { HTTP_CALL, POST } from "@/lib/api";

import { Button } from "@/components/ui/button";
import clsx from "clsx";
import { toast } from "@/hooks/use-toast";
import { useState } from "react";
import { getErrorMessage } from "@/lib/utils";

interface ShareWithCustomerPopupProps {
  isOpen: boolean;
  onClose: () => void;
  quote: null | {
    id?: number;
    uuid?: string;
    customer_email?: string;
    customer_phone_number?: string;
  };
  onSuccess?: () => void;
  documentType?: "quote" | "invoice";
}
interface CustomCheckboxProps {
  checked: boolean;
  disabled?: boolean;
}

export function ShareWithCustomerPopup({
  isOpen,
  onClose,
  quote,
  onSuccess,
  documentType = "quote",
}: ShareWithCustomerPopupProps) {
  // Always true for email
  const [shareByEmail] = useState(true);
  //  Always false for phone
  const [shareByPhone] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const { id, customer_email, customer_phone_number, uuid } = quote || {};

  const handleCopyLink = () => {
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
    const path = documentType === "invoice" ? "invoice" : "quote";
    const link = `${baseUrl}/customer/${path}/${uuid}`;
    navigator.clipboard.writeText(link);
    toast({
      title: "Link copied",
      description: "The link has been copied to your clipboard.",
    });
  };

  const handleSend = async () => {
    if (!id) return;
    const endpointBase = documentType === "invoice" ? "invoices" : "quotes";
    setIsLoading(true);
    try {
      await HTTP_CALL({ url: `${endpointBase}/${id}/send`, method: POST });
      toast({
        title: "Success",
        description: `${documentType === "invoice" ? "Invoice" : "Quote"} shared successfully.`,
      });
      onSuccess?.();
      onClose();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to share. Please try again."),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const CustomCheckbox = ({ checked, disabled }: CustomCheckboxProps) => {
    return (
      <div
        className={clsx(
          "w-5 h-5 rounded-md border flex items-center justify-center transition-colors",
          checked ? "bg-green-500 border-green-500" : "bg-white border-gray-300",
          disabled && "opacity-50 cursor-not-allowed"
        )}
      >
        {checked && <Check className="w-4 h-4 text-white" />}
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && !isLoading && onClose()}>
      <DialogContent className="sm:max-w-md p-6">
        <DialogHeader className="text-center space-y-2">
          <DialogTitle className="text-xl font-bold text-center">Share with customer</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-4">
          {/* Email - always checked & disabled */}
          <div className="flex items-center justify-between border rounded-lg px-3 py-2 cursor-not-allowed bg-gray-50">
            <div>
              <p className="text-sm font-medium">{customer_email}</p>
              <p className="text-xs text-gray-500">Email address</p>
            </div>
            <CustomCheckbox checked={shareByEmail} disabled />
          </div>

          {/* Phone - always unchecked & disabled */}
          <div className="flex items-center justify-between border rounded-lg px-3 py-2 cursor-not-allowed bg-gray-50">
            <div>
              <p className="text-sm font-medium">{customer_phone_number}</p>
              <p className="text-xs text-gray-500">Phone number</p>
            </div>
            <CustomCheckbox checked={shareByPhone} disabled />
          </div>

          {/* Copy link */}
          <div
            onClick={handleCopyLink}
            className="flex items-center justify-between border rounded-lg px-3 py-2 cursor-pointer
             hover:bg-blue-50 active:bg-blue-100 transition-all duration-200
             hover:shadow-md active:scale-95"
          >
            <div className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-blue-600 transition-transform duration-150 group-active:rotate-6" />
              <p className="text-sm text-blue-600 font-medium select-none">Copy Link</p>
            </div>
            <Copy className="h-5 w-5 text-blue-600 transition-transform duration-150 group-active:scale-110" />
          </div>
        </div>

        {/* Share button */}
        <Button
          className="w-full mt-1 text-white"
          variant="default"
          onClick={handleSend}
          loading={isLoading}
        >
          Share
        </Button>
      </DialogContent>
    </Dialog>
  );
}
