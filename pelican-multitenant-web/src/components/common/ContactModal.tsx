"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChevronRight, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  email?: string;
  phone?: string;
  entityName?: string;
}

export default function ContactModal({
  isOpen,
  onClose,
  email,
  phone,
  entityName,
}: ContactModalProps) {
  const [selectedType, setSelectedType] = useState<"email" | "phone" | null>(null);

  const handleAction = () => {
    if (!selectedType) return;

    const safeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? "") ? (email as string) : null;
    const safePhone = /^[\d\s+\-().]+$/.test(phone ?? "")
      ? String(phone).replace(/[^\d+]/g, "")
      : null;

    if (selectedType === "email" && safeEmail) {
      window.location.href = `mailto:${safeEmail}`;
    } else if (selectedType === "phone" && safePhone) {
      window.location.href = `tel:${safePhone}`;
    }
    onClose();
    setSelectedType(null);
  };

  const OptionButton = ({
    children,
    onClick,
  }: {
    children: React.ReactNode;
    onClick: () => void;
  }) => (
    <div
      className="bg-[#F7F9FD] text-xs sm:text-sm p-3 sm:p-4 rounded-md cursor-pointer 
                   hover:bg-[#E5E8FB] transition-colors duration-200 
                   flex justify-between items-center gap-2"
      onClick={onClick}
    >
      <span className="break-words flex-1">{children}</span>
      <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-gray-500 flex-shrink-0" />
    </div>
  );

  const handleBack = () => {
    setSelectedType(null);
  };

  const handleClose = () => {
    onClose();
    setSelectedType(null);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-md w-[calc(100vw-2rem)] sm:w-full p-4 sm:p-6 rounded-lg sm:rounded-sm bg-white">
        <DialogHeader className="px-0 relative">
          <div className="flex items-center justify-between">
            <div className="w-8">
              {selectedType && (
                <Button variant="ghost" size="icon" className="h-8 w-8 p-0" onClick={handleBack}>
                  <ChevronLeft className="h-5 w-5" />
                </Button>
              )}
            </div>

            {/* Centered title */}
            <DialogTitle className="text-base sm:text-lg font-semibold flex-1 text-center">
              {selectedType
                ? selectedType === "email"
                  ? "Emails"
                  : "Phone"
                : `Contact ${entityName || ""}`}
            </DialogTitle>

            <div className="w-8"></div>
          </div>
        </DialogHeader>

        <div className="py-3 sm:py-4 flex flex-col gap-2 sm:gap-3">
          {!selectedType ? (
            <>
              {email && <OptionButton onClick={() => setSelectedType("email")}>Email</OptionButton>}
              {phone && <OptionButton onClick={() => setSelectedType("phone")}>Phone</OptionButton>}
            </>
          ) : (
            <OptionButton onClick={handleAction}>
              {selectedType === "email" ? email : phone}
            </OptionButton>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
