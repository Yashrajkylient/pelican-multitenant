import { Dialog, DialogContent } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { associateLead, createCustomerFromLead } from "@/services/leadService";

import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { useLeadStore } from "@/store/useLeadStore";
import { useState } from "react";
import type { Lead } from "@/types/leadTypes";

type ConvertLeadModalProps = {
  lead: (Lead & { matching_customers?: unknown[] }) | null;
  open: boolean;
  onClose: () => void;
  fetchLeads: () => void;
};

export function ConvertLeadModal({ lead, open, onClose, fetchLeads }: ConvertLeadModalProps) {
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  // VIEW STATE: "select" | "details"
  const [view, setView] = useState("select");

  const { fetchLeadById } = useLeadStore();

  const handleCreateNew = async () => {
    const leadId = lead?.id;
    if (leadId == null) return;
    setLoading(true);
    try {
      await createCustomerFromLead(leadId);
      toast({
        title: "Lead Converted",
        description: `${String(lead?.name ?? "Lead")} converted into a new customer.`,
      });
      await fetchLeadById(leadId);
      fetchLeads();
      onClose();
    } catch {
      toast({ title: "Error", description: "Failed to create customer", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleAssociate = async () => {
    if (!selectedCustomerId) return;

    // Go to details view instead of calling API immediately
    setView("details");
  };

  const handleConfirmDetails = async () => {
    if (!selectedCustomerId) return;
    const leadId = lead?.id;
    if (leadId == null) return;
    setLoading(true);
    try {
      await associateLead(leadId, selectedCustomerId);
      toast({
        title: "Lead Associated",
        description: `${String(lead?.name ?? "Lead")} linked to existing customer.`,
      });
      fetchLeads();
      onClose();
    } catch {
      toast({ title: "Error", description: "Failed to associate lead", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (!lead) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={isOpen => {
        if (!isOpen && !loading) {
          setView("select");
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
        {/* -------------------------------------------------- */}
        {/* VIEW 1 — SELECT CUSTOMER */}
        {/* -------------------------------------------------- */}
        {view === "select" && (
          <div className="p-6">
            {/* Header */}
            <h2 className="text-xl font-semibold mb-2">Convert Lead</h2>

            <p className="text-sm text-gray-500 leading-relaxed">
              We’ve found an existing customer record with the same post code as this lead. Would
              you like to add them to the existing customer record, or create a new one?
            </p>

            {/* Customer List */}
            <div className="mt-5 max-h-64 overflow-y-auto pr-1 space-y-3">
              <RadioGroup
                className="space-y-3"
                value={selectedCustomerId?.toString()}
                onValueChange={val => setSelectedCustomerId(Number(val))}
              >
                {(Array.isArray(lead?.matching_customers) ? lead.matching_customers : []).map(
                  raw => {
                    const customer = raw as { id: number; name: string; company?: string };
                    return (
                      <div
                        key={customer.id}
                        className="flex items-center justify-between rounded-lg border p-4 break-all"
                      >
                        <div>
                          <div className="font-medium">{customer.name}</div>
                          <div className="text-sm text-gray-500">{customer.company}</div>
                        </div>

                        <RadioGroupItem value={customer.id.toString()} id={`cust-${customer.id}`} />
                        <Label htmlFor={`cust-${customer.id}`} className="sr-only">
                          Select {customer.name}
                        </Label>
                      </div>
                    );
                  }
                )}
              </RadioGroup>
            </div>

            {/* Buttons */}
            <div className="mt-6 space-y-3">
              <Button
                className="w-full bg-orange-500 hover:bg-orange-600"
                disabled={!selectedCustomerId || loading}
                onClick={handleAssociate}
              >
                Add to selected customer account
              </Button>

              <Button
                variant="outline"
                className="w-full"
                disabled={loading}
                onClick={handleCreateNew}
              >
                Create a new customer
              </Button>
            </div>
          </div>
        )}

        {/* -------------------------------------------------- */}
        {/* VIEW 2 — DETAILS SCREEN */}
        {/* -------------------------------------------------- */}
        {view === "details" && (
          <div className="p-6">
            {/* Back */}
            <button
              className="flex items-center text-sm text-gray-600 mb-4"
              onClick={() => setView("select")}
            >
              <ChevronLeft className="h-5 w-5 mr-1" />
              Back
            </button>

            <h2 className="text-xl font-semibold mb-2">Convert Lead - Details</h2>

            <p className="text-sm text-gray-500 leading-relaxed">
              We will merge the lead data including phone numbers, email addresses, notes, and
              documents into the selected customer account.
            </p>

            <p className="text-sm text-gray-700 font-medium mt-4">
              Below listed contact will be added as secondary contacts in customer.
            </p>

            {/* Contact Info Preview */}
            <div className="mt-5 space-y-4">
              {/* Phone Numbers */}
              <div className="border rounded-lg p-4">
                <div className="text-xs text-gray-500">Work Number</div>
                <div className="text-sm font-medium">{lead?.phone}</div>
              </div>

              {/* Email */}
              <div className="border rounded-lg p-4">
                <div className="text-xs text-gray-500">Email Address</div>
                <div className="text-sm font-medium">{lead?.email}</div>
              </div>
            </div>

            {/* Confirm Button */}
            <Button
              className="w-full mt-6 bg-orange-500 hover:bg-orange-600"
              disabled={loading}
              onClick={handleConfirmDetails}
            >
              Add contact details to customer
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
