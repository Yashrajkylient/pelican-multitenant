"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import React from "react";

interface VatDialogProps {
  open: boolean;
  onClose: () => void;
  onAddVat: (vat: string) => void;
  isLoading?: boolean;
}

export function VatDialog({ open, onClose, onAddVat, isLoading }: VatDialogProps) {
  const [vatNumber, setVatNumber] = React.useState("");
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm rounded-2xl p-6">
        {/* Header */}
        <DialogHeader className="flex flex-row justify-between items-center mb-4">
          <DialogTitle className="text-lg font-semibold text-center flex-1">Unique VAT</DialogTitle>
        </DialogHeader>

        {/* Icon */}
        <div className="flex justify-center mb-4">
          <div className="h-16 w-16 flex items-center justify-center rounded-full bg-red-700">
            <span className="text-white text-3xl">!</span>
          </div>
        </div>

        {/* Message */}
        <p className="text-center text-gray-600 mb-6">First add VAT number to apply in quote.</p>

        {/* VAT Input Field */}
        <div className="mb-6">
          <label className="block text-sm font-medium mb-1">VAT Number</label>
          <input
            type="text"
            className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            value={vatNumber}
            onChange={e => setVatNumber(e.target.value)}
            placeholder="Enter VAT number"
          />
        </div>

        {/* Button */}
        <Button
          disabled={isLoading || !vatNumber}
          className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-md py-3 text-base font-medium shadow"
          onClick={() => onAddVat(vatNumber)}
        >
          Add VAT
        </Button>
      </DialogContent>
    </Dialog>
  );
}
