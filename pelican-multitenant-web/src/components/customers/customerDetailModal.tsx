import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { User, Mail, Phone, MapPin, Building } from "lucide-react";
import type { Customer, CustomerAddress } from "@/types/customerTypes";
interface CustomerDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: (Customer & { customerAddresses?: CustomerAddress[] }) | null;
}

const InfoItem = ({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | undefined;
}) => (
  <div className="flex items-start gap-3">
    <div className="flex-shrink-0 text-gray-400 mt-1">{icon}</div>
    <div>
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="font-semibold text-gray-900 dark:text-gray-100 capitalize">{value || "N/A"}</p>
    </div>
  </div>
);

const CustomerDetailModal: React.FC<CustomerDetailModalProps> = ({ isOpen, onClose, customer }) => {
  if (!customer) return null;

  // Utility function to determine status badge color.
  const getStatusClass = (status?: string) => {
    switch (status?.toLowerCase()) {
      case "active":
        return "bg-green-100 text-green-800 border-green-300 dark:bg-green-900/40 dark:text-green-300 dark:border-green-700";
      case "inactive":
        return "bg-red-100 text-red-800 border-red-300 dark:bg-red-900/40 dark:text-red-300 dark:border-red-700";
      default:
        return "bg-gray-100 text-gray-800 border-gray-300 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600";
    }
  };

  const primaryAddress =
    customer.customerAddresses?.find((addr: CustomerAddress) => addr.address_type === "primary") ||
    customer.customerAddresses?.[0];

  const fullAddress = primaryAddress
    ? [
        primaryAddress.address_line1,
        primaryAddress.address_line2,
        primaryAddress.city,
        primaryAddress.state,
        primaryAddress.postal_code,
        primaryAddress.country,
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl p-3">
        <DialogHeader className="flex-row items-center justify-between space-y-0 p-6 pr-4 border-b">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white font-bold text-xl">
              {customer.name
                ?.split(" ")
                .map((n: string) => n[0])
                .join("")
                .toUpperCase()}
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-gray-900 dark:text-gray-100">
                {customer.name}
              </DialogTitle>
              <p className="text-sm text-gray-500 dark:text-gray-400 capitalize">
                {customer.customer_type || "Customer"}
              </p>
            </div>
          </div>
          <Badge
            variant="outline"
            className={`border-2 text-xs font-bold ${getStatusClass(customer.status)}`}
          >
            {customer.status?.toUpperCase()}
          </Badge>
        </DialogHeader>
        <div className="p-6 space-y-6 bg-gray-50/50 dark:bg-gray-900/20">
          <div className="p-5 bg-white dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
              <User className="h-5 w-5 text-orange-500" />
              Contact Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              <InfoItem icon={<Mail size={18} />} label="Email" value={customer.email} />
              <InfoItem icon={<Phone size={18} />} label="Phone" value={customer.phone} />
              <InfoItem icon={<Building size={18} />} label="Company" value={customer.company} />
            </div>
          </div>

          {/* Address Card */}
          <div className="p-5 bg-white dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
              <MapPin className="h-5 w-5 text-orange-500" />
              Primary Address
            </h3>
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
              {fullAddress || "No Primary address provided."}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CustomerDetailModal;
