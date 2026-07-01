import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { HTTP_CALL } from "@/lib/api";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "./button";

interface ConvertToInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  quoteId: number;
  quoteTitle: string;
  onSuccess?: () => void;
}

export const ConvertToInvoiceModal = ({
  isOpen,
  onClose,
  quoteId,
  quoteTitle,
  onSuccess,
}: ConvertToInvoiceModalProps) => {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const handleConfirm = async () => {
    setIsLoading(true);
    try {
      const config = {
        url: `quotes/${quoteId}/convert-to-invoice`,
        method: "POST" as const,
      };

      await HTTP_CALL(config);
      setShowSuccess(true);
      if (onSuccess) onSuccess();
    } catch (error: unknown) {
      const errorMessage =
        error && typeof error === "object"
          ? (error as { error?: string; message?: string }).error ||
            (error as { message?: string }).message ||
            "Failed to convert quote to invoice."
          : "Failed to convert quote to invoice.";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleView = () => {
    router.push("/admin/invoices");
    onClose();
    setShowSuccess(false);
  };

  const handleClose = () => {
    setShowSuccess(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && handleClose()}>
      <DialogContent className="sm:max-w-xl p-0 gap-0 rounded-lg">
        {!showSuccess ? (
          // Confirmation Modal
          <>
            <DialogHeader className="px-6 pt-6 pb-4">
              <DialogTitle className="text-xl font-bold text-center flex-1 text-gray-900 dark:text-gray-100">
                Convert to invoice
              </DialogTitle>
            </DialogHeader>
            <div className="px-6 pb-6 space-y-6">
              <div className="text-center space-y-0 min-w-0">
                <p className="text-base text-gray-900 dark:text-gray-100">Are you sure</p>
                <p className="text-base text-gray-900 dark:text-gray-100">you want to convert</p>
                <p
                  className="text-base font-medium text-gray-900 dark:text-gray-100 mt-3 break-words w-full max-w-full"
                  style={{ wordBreak: "break-word", overflowWrap: "anywhere" }}
                >
                  {quoteTitle}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  onClick={handleClose}
                  loading={isLoading}
                  className="w-full flex-1 rounded-md"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleConfirm}
                  loading={isLoading}
                  variant="default"
                  className="w-full flex-1 rounded-md"
                >
                  Yes
                </Button>
              </div>
            </div>
          </>
        ) : (
          // Success Modal
          <>
            <DialogHeader className="px-6 pt-6 pb-4">
              <DialogTitle className="text-xl font-bold text-center flex-1 text-gray-900 dark:text-gray-100">
                Convert to invoice
              </DialogTitle>
            </DialogHeader>
            <div className="px-6 pb-6 space-y-6">
              <div className="flex flex-col items-center space-y-4">
                <div className="w-20 h-20 bg-orange-500 rounded-full flex items-center justify-center shadow-sm border-4 border-orange-600">
                  <Check className="h-10 w-10 text-white stroke-[3]" />
                </div>
                <div className="text-center space-y-2 min-w-0 w-full max-w-full">
                  <p className="text-md font-bold text-gray-900 dark:text-gray-100">
                    Successfully converted
                  </p>
                  <p
                    className="text-base font-medium text-gray-900 dark:text-gray-100 mt-3 break-words w-full max-w-full"
                    style={{ wordBreak: "break-word", overflowWrap: "anywhere" }}
                  >
                    {quoteTitle}
                  </p>
                </div>
              </div>
              <Button onClick={handleView} className="w-full rounded-md" variant="default">
                View
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
