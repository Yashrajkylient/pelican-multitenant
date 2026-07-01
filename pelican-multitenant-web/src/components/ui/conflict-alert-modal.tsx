"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";

export type TimeSlotConflictInfo = {
  heading?: string;
  message: string;
};

interface ConflictAlertModalProps {
  isOpen: boolean;
  info: TimeSlotConflictInfo | null;
  onProceed: () => void | Promise<void>;
  onGoBackAndEdit: () => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export default function ConflictAlertModal({
  isOpen,
  info,
  onProceed,
  onGoBackAndEdit,
  onCancel,
  isLoading = false,
}: ConflictAlertModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !isOpen || !info) return null;

  const modal = (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 pointer-events-auto"
        onClick={() => {
          if (isLoading) return;
          onCancel();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 16 }}
          transition={{ duration: 0.18 }}
          className="w-full max-w-md rounded-2xl bg-white shadow-2xl pointer-events-auto"
          onClick={e => e.stopPropagation()}
        >
          <div className="flex items-start justify-between px-6 pt-6">
            <div className="text-center w-full">
              <div className="text-2xl font-semibold text-slate-900">
                {info.heading ?? "Conflict Alert"}
              </div>
            </div>
            <button
              type="button"
              className="ml-3 text-slate-400 hover:text-slate-600"
              onClick={() => {
                if (isLoading) return;
                onCancel();
              }}
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="px-6 pt-4 pb-5">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-4 text-slate-700">
              <div className="font-semibold text-slate-900 mb-1">Booking conflict found!</div>
              <div className="text-sm leading-5">{info.message}</div>
            </div>

            <div className="mt-5 space-y-3">
              <Button
                type="button"
                className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                onClick={onProceed}
                loading={isLoading}
                disabled={isLoading}
              >
                Proceed anyway
              </Button>

              <Button
                type="button"
                className="w-full bg-[#C7D4F4] hover:bg-[#B8C7EF] text-[#1B2358]"
                onClick={onGoBackAndEdit}
                disabled={isLoading}
              >
                Go back &amp; edit
              </Button>

              <Button
                type="button"
                className="w-full bg-[#F6B7C8] hover:bg-[#F3A7BC] text-[#7A102B]"
                onClick={onCancel}
                disabled={isLoading}
              >
                Cancel
              </Button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );

  return createPortal(modal, document.body);
}
