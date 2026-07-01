"use client";

import { FileText } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

export interface TermsDialogContentProps {
  open?: boolean;
  onClose?: () => void;
  acceptTerms?: (value?: boolean) => void;
}

export function TermsDialogContent({
  open = true,
  onClose,
  acceptTerms,
}: TermsDialogContentProps = {}) {
  const router = useRouter();
  const handleClose = onClose ?? (() => router.back());
  const handleAccept = acceptTerms ?? (() => router.back());

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg p-0 overflow-hidden">
        <DialogHeader className="pt-6 pb-4 px-6">
          <DialogTitle className="text-xl font-bold text-center text-gray-900 dark:text-gray-100">
            Terms and Conditions
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 h-[60vh] overflow-y-auto">
          <div className="border border-blue-400 rounded-md p-4 bg-blue-100/30 dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-gray-700 dark:text-gray-300" />
              <span className="font-semibold text-gray-900 dark:text-gray-100">
                Terms &amp; Conditions for Quote Approval
              </span>
            </div>

            <div>
              <h2 className="font-bold text-gray-900 dark:text-gray-100">1. Quote Validity</h2>
              <p className="text-gray-700 dark:text-gray-300">
                This quote is valid for 15 days from the date of issue. Prices and availability of
                materials may change after this period.
              </p>
            </div>

            <div>
              <h2 className="font-bold text-gray-900 dark:text-gray-100">2. Scope of Work</h2>
              <p className="text-gray-700 dark:text-gray-300">
                The quote includes only the items and services explicitly listed. Any additional
                work will require a revised quote or separate approval.
              </p>
            </div>

            <div>
              <h2 className="font-bold text-gray-900 dark:text-gray-100">3. Payment Terms</h2>
              <ul className="list-disc pl-5 text-gray-700 dark:text-gray-300 space-y-1">
                <li>A 50% deposit is required before work begins.</li>
                <li>Remaining balance is due upon completion or as per agreed milestones.</li>
              </ul>
            </div>

            <div>
              <h2 className="font-bold text-gray-900 dark:text-gray-100">4. Cancellation Policy</h2>
              <p className="text-gray-700 dark:text-gray-300">
                Cancellation after quote approval may incur charges for materials ordered or work
                already initiated.
              </p>
            </div>

            <div>
              <h2 className="font-bold text-gray-900 dark:text-gray-100">
                5. Warranty &amp; Support
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                All services are covered under a standard 6-month warranty unless otherwise
                specified. Support is available via the Help &amp; Support menu.
              </p>
            </div>

            <div>
              <h2 className="font-bold text-gray-900 dark:text-gray-100">
                6. Site Access &amp; Safety
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                The customer agrees to provide safe and timely access to the site. Any delays caused
                by lack of access may result in additional charges or project timeline adjustments.
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 pb-6 pt-4 border-t">
          <Button
            onClick={() => handleAccept(true)}
            className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-md"
          >
            Accept
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
