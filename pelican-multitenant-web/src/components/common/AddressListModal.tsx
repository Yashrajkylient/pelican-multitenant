"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";

import { Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useState } from "react";

export interface Address {
  id?: number;
  address_type?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  postcode?: string;
  country?: string;
  postal_code?: string;
}
interface AddressListModalProps {
  addresses: Address[];
  filterType?: string;
  hideInlineLink?: boolean;
  open?: boolean;
  setOpen?: (open: boolean) => void;
}

// All possible address labels
const ADDRESS_LABELS: Record<string, string> = {
  primary: "Primary Address",
  billing: "Billing Address",
  workplace: "Workplace Address",
  home: "Home Address",
  temporary: "Temporary Address",
  site_location: "Site Location",
  shipping: "Shipping Address",
  legal_registered: "Legal Registered Address",
  head_office: "Head Office",
  branch_office: "Branch Office",
  other: "Other Address",
};

export default function AddressListModal({
  addresses,
  filterType,
  hideInlineLink = false,
  open: externalOpen,
  setOpen: setExternalOpen,
}: AddressListModalProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [modalFilterType, setModalFilterType] = useState<string>("");

  // Use external state if provided
  const open = externalOpen ?? internalOpen;
  const setOpen = setExternalOpen ?? setInternalOpen;

  // Format addresses
  const formattedAddresses = addresses.map((a) => {
    const typeKey = (a.address_type || "other").toLowerCase();
    const label = ADDRESS_LABELS[typeKey] || "Other Address";

    return {
      full: [a.address_line1, a.address_line2, a.city, a.postcode, a.country, a.postal_code]
        .filter(Boolean)
        .join(", "),
      type: typeKey, // use key for filtering
      label, // display label in modal
    };
  });

  // Main view shows only the first address, optionally filtered by type
  const firstAddress = formattedAddresses.find(
    (a) => !filterType || a.type.toLowerCase() === filterType.toLowerCase()
  )?.full || "N/A";

  // Filtered addresses inside modal
  const filtered = formattedAddresses.filter((addr) => {
    const matchesSearch = addr.full.toLowerCase().includes(search.toLowerCase());
    const matchesType = modalFilterType ? addr.type === modalFilterType : true;
    return matchesSearch && matchesType;
  });

  return (
    <>
      <div className="flex items-center">
        <span>
          {firstAddress}
          {!hideInlineLink && firstAddress !== "N/A" && addresses.length > 1 && (
            <button
              onClick={() => setOpen(true)}
              className="text-xs text-blue-600 hover:text-blue-700 underline ml-1 normal-case"
            >
              show all
            </button>
          )}
        </span>
      </div>

      <Dialog
        open={open}
        onOpenChange={(isOpen) => {
          setOpen(isOpen);
          if (!isOpen) {
            setSearch("");
            setModalFilterType("");
          }
        }}
      >
        <DialogContent className="max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>All Addresses</DialogTitle>
          </DialogHeader>

          <div className="mb-3 flex gap-2">
            <Input
              placeholder="Search here"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <Select
              value={modalFilterType || "all"}
              onValueChange={(value) => setModalFilterType(value === "all" ? "" : value)}
            >
              <SelectTrigger className="w-10 h-10 flex items-center justify-center rounded-md border hover:bg-gray-100 p-3 pr-1">
                <Filter className="w-20 h-20 text-gray-600" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {Object.entries(ADDRESS_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            {filtered.map((addr, idx) => (
              <div
                key={idx}
                className="p-2 rounded-md bg-purple-light border text-sm font-medium"
              >
                <div className="font-semibold">{addr.label}</div>
                {addr.full}
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="text-sm text-muted-foreground">No addresses found.</div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
