"use client";

import {
  Archive,
  ArchiveRestore,
  Building2,
  CircleDot,
  Mail,
  MapPin,
  MoreVertical,
  Pencil,
  Phone,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate, formatLabel, getErrorMessage, sanitizeUrl } from "@/lib/utils";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import AddressListModal from "@/components/common/AddressListModal";
import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import ContactModal from "@/components/common/ContactModal";
import { ConvertLeadModal } from "@/components/leads/ConvertLeadModal";
import { FileNotesTable } from "@/components/common/FileNotesTable";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import LeadForm from "@/components/leads/AddLeadForm";
import Link from "next/link";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import { Separator } from "@/components/ui/separator";
import StatusBadge from "@/components/ui/StatusBadge";
import { toast } from "@/hooks/use-toast";
import { useLeadStore } from "@/store/useLeadStore";
import { useModulePermissions } from "@/hooks/usePermissions";
import { getParam } from "@/lib/nextNavigation";
import type { Lead, LeadAddress } from "@/types/leadTypes";
import type { LucideIcon } from "lucide-react";

const addressTypeLabels: Record<string, string> = {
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

function LeadDetailsPageContent() {
  const id = getParam(useParams(), "id");
  const router = useRouter();
  const {
    loading: _loading,
    detailLoading,
    actionLoading,
    lead,
    fetchLeadById,
    convertLead,
    deleteLeads,
    unarchiveLeads,
    editLead,
  } = useLeadStore();
  const { canDelete, canEdit, canConvert } = useModulePermissions("leads");

  const [showLeadForm, setShowLeadForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConverting, _setIsConverting] = useState(false);
  const [selectedLead, setSelectedLead] = useState<
    (Lead & { matching_customers?: unknown[] }) | null
  >(null);
  const [selectedLeadForEdit, setSelectedLeadForEdit] = useState<Lead | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    variant?: "default" | "destructive";
    isLoading?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [contactModal, setContactModal] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalAddresses, setModalAddresses] = useState<LeadAddress[]>([]);

  // Fetch lead details
  useEffect(() => {
    if (id) fetchLeadById(Number(id));
  }, [id, fetchLeadById]);

  // Convert Lead
  const handleConvertLead = (leadData: Lead) => {
    if (!canConvert) return;
    if (leadData.id == null) return;
    setConfirmModal({
      isOpen: true,
      title: "Convert Lead?",
      message: `Do you want to convert "${leadData.name}" to a customer?`,
      confirmText: "Convert",
      isLoading: false,
      onConfirm: async () => {
        setConfirmModal(prev => prev && { ...prev, isLoading: true });
        try {
          const result = await convertLead(Number(leadData.id));
          if (typeof result === "string") {
            toast({ title: "Error", description: result, variant: "destructive" });
            return;
          }
          const data = result;

          if (data.action === "converted_successfully") {
            toast({
              title: "Success",
              description: `${leadData.name} converted to a new customer.`,
            });
            fetchLeadById(Number(leadData.id));
          } else if (data?.action === "show_customer_list") {
            setSelectedLead({
              ...leadData,
              matching_customers: data.data?.matching_customers || [],
            });
          } else {
            fetchLeadById(Number(leadData.id));
          }
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Lead conversion failed");
          toast({ title: "Error", description: message, variant: "destructive" });
        } finally {
          setConfirmModal(null);
        }
      },
    });
  };

  // Edit Lead
  const handleEdit = (leadData: Lead) => {
    if (!canEdit) return;
    setSelectedLeadForEdit(leadData);
    setIsEditing(true);
    setShowLeadForm(true);
  };

  // Delete / Archive Lead
  const handleArchiveLead = (leadData: Lead) => {
    if (leadData.id == null) return;
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will archive the lead "${leadData.name}".`,
      confirmText: "Archive",
      variant: "destructive",
      isLoading: false,
      onConfirm: async () => {
        setConfirmModal(prev => prev && { ...prev, isLoading: true });
        try {
          await deleteLeads(Number(leadData.id));
          toast({ title: "Archived", description: "Lead archived successfully." });
          router.push("/admin/leads");
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Failed to archive lead");
          toast({ title: "Error", description: message, variant: "destructive" });
        } finally {
          setConfirmModal(null);
        }
      },
    });
  };

  // Unarchive Lead
  const handleUnarchiveLead = (leadData: Lead) => {
    if (leadData.id == null) return;
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will unarchive the lead "${leadData.name}".`,
      confirmText: "Unarchive",
      isLoading: false,
      onConfirm: async () => {
        setConfirmModal(prev => prev && { ...prev, isLoading: true });
        try {
          await unarchiveLeads(Number(leadData.id));
          toast({ title: "Unarchived", description: "Lead unarchived successfully." });
          fetchLeadById(Number(leadData.id));
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Failed to restore lead");
          toast({ title: "Error", description: message, variant: "destructive" });
        } finally {
          setConfirmModal(null);
        }
      },
    });
  };

  type LeadFormSubmitData = Parameters<
    NonNullable<React.ComponentProps<typeof LeadForm>["onSubmit"]>
  >[0];

  const handleFormSubmit = async (data: LeadFormSubmitData) => {
    if (!canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit leads.",
        variant: "destructive",
      });
      return;
    }
    try {
      setIsSubmitting(true);
      if (!id) throw new Error("Lead id missing");
      await editLead(Number(id), data as unknown as Lead);
      toast({ title: "Success", description: "Lead updated successfully." });
      setShowLeadForm(false);
      setIsEditing(false);
      fetchLeadById(Number(id));
    } catch (error: unknown) {
      const errObj = error as Record<string, unknown> & {
        existing_lead_id?: number | string;
        message?: string;
      };
      if (errObj?.existing_lead_id) {
        toast({
          title: "Duplicate Lead",
          description: (
            <span>
              {String(errObj.message ?? "Duplicate lead.")}{" "}
              <Link
                href={`/admin/leads/${errObj.existing_lead_id}`}
                className="font-medium text-blue-600 hover:underline"
              >
                View Lead
              </Link>
            </span>
          ),
          variant: "destructive",
          duration: 10000,
        });
      } else {
        toast({
          title: "Error",
          description: getErrorMessage(error, "Something went wrong while saving the lead."),
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Reusable Field component
  const Field = ({
    icon: _Icon,
    label,
    value,
  }: {
    icon: LucideIcon;
    label: string;
    value: React.ReactNode;
  }) => (
    <div className="flex items-start gap-2">
      <div className="break-words w-full">
        <p className="text-gray-500">{label}</p>
        <div className="text-sm break-words">{value}</div>
      </div>
    </div>
  );

  const formatContactMethods = (methods: unknown) => {
    if (!methods || (Array.isArray(methods) && methods.length === 0)) {
      return "N/A";
    }

    const methodArray = Array.isArray(methods) ? methods : [methods];

    return methodArray.map(method => formatLabel(String(method || "N/A"))).join(", ");
  };

  const handleOpenAddressModal = (addresses: LeadAddress[], filterType?: "billing" | "service") => {
    if (filterType) {
      addresses = addresses.filter(a => a.address_type?.toLowerCase() === filterType);
    }
    setModalAddresses(addresses);
    setModalOpen(true);
  };
  return (
    <>
      <MainLayout>
        <FullScreenLoader isLoading={detailLoading || actionLoading} />
        <div className="bg-white rounded-lg shadow-sm border overflow-hidden data-details-page">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-2 border-b bg-slate-50 data-details-page-header">
            <div>
              <h2 className="text-xl font-bold text-gray-800">{lead?.name}</h2>
              <p className="text-sm text-gray-500">Lead Overview</p>
            </div>

            <div className="flex items-center gap-2">
              {/* More Options Dropdown */}
              {((!lead?.is_archived &&
                (canEdit || canDelete) &&
                lead?.status !== "converted" &&
                lead?.status !== "lost") ||
                (canDelete && lead?.is_archived)) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="p-2 rounded-full hover:bg-gray-200 transition">
                      <MoreVertical className="h-5 w-5 text-gray-600" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-32">
                    {!lead?.is_archived &&
                      canEdit &&
                      lead?.status !== "converted" &&
                      lead?.status !== "lost" && (
                        <DropdownMenuItem
                          onClick={() => lead && handleEdit(lead)}
                          className="flex items-center gap-2 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                          Edit
                        </DropdownMenuItem>
                      )}

                    {!lead?.is_archived &&
                      canEdit &&
                      lead?.status !== "converted" &&
                      lead?.status !== "lost" && <DropdownMenuSeparator />}

                    {canDelete &&
                      (!lead?.is_archived &&
                      lead?.status !== "converted" &&
                      lead?.status !== "lost" ? (
                        <DropdownMenuItem
                          onClick={() => lead && handleArchiveLead(lead)}
                          className="text-red-600 focus:text-red-600"
                        >
                          <Archive className="h-4 w-4 mr-2" />
                          Archive
                        </DropdownMenuItem>
                      ) : lead?.is_archived ? (
                        <DropdownMenuItem onClick={() => lead && handleUnarchiveLead(lead)}>
                          <ArchiveRestore className="h-4 w-4" />
                          Unarchive
                        </DropdownMenuItem>
                      ) : null)}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>

          {/* Details Grid */}
          <div className="sm:grid block sm:grid-cols-2 gap-4 p-6 text-sm data-details-page-content">
            <Field
              icon={CircleDot}
              label="Account Type"
              value={formatLabel(lead?.lead_type || "N/A")}
            />
            <Field
              icon={CircleDot}
              label="Follow-Up Date"
              value={lead?.follow_up_date ? formatDate(lead.follow_up_date) : "N/A"}
            />
            {lead?.lead_type?.toLowerCase() !== "residential" ? (
              <Field icon={Building2} label="Company Name" value={lead?.company || "N/A"} />
            ) : (
              <></>
            )}
            <div className="flex items-start gap-2">
              <Field
                icon={CircleDot}
                label="Priority"
                value={<StatusBadge status={lead?.priority || "N/A"} />}
              />
              <Field
                icon={CircleDot}
                label="Status"
                value={<StatusBadge status={lead?.status || "N/A"} />}
              />
            </div>
            <Field
              icon={CircleDot}
              label="Lead Source"
              value={formatLabel(lead?.source || "N/A")}
            />

            <div className="col-span-2">
              <Separator />
            </div>

            <Field icon={Mail} label="Email Address" value={lead?.email || "N/A"} />
            <Field icon={Phone} label="Contact Number" value={lead?.phone || "N/A"} />

            {/* Dynamic Address Fields */}
            {lead?.leadAddresses?.slice(0, 2).map((addr, index) => (
              <Field
                icon={MapPin}
                key={index}
                label={
                  addressTypeLabels[addr.address_type] ||
                  (addr.address_type
                    ? addr.address_type.charAt(0).toUpperCase() +
                      addr.address_type.slice(1) +
                      " Address"
                    : `Address ${index + 1}`)
                }
                value={<AddressListModal addresses={[addr]} hideInlineLink={true} />}
              />
            ))}

            <Field
              icon={CircleDot}
              label="Preferred Contact"
              value={formatContactMethods(lead?.contact_methods)}
            />

            {/* All addresses button */}
            {(lead?.leadAddresses?.length ?? 0) > 2 && (
              <div className="col-span-2 mt-4 justify-center flex">
                <Button
                  variant="outline"
                  className="flex items-center gap-2 w-full md:w-auto justify-center text-orange-600 border-orange-500 bg-orange-50 hover:bg-orange-100"
                  onClick={() => handleOpenAddressModal(lead?.leadAddresses ?? [])}
                >
                  <MapPin className="h-4 w-4" />
                  View All Addresses ({lead?.leadAddresses?.length ?? 0})
                </Button>
              </div>
            )}

            <div className="col-span-2">
              <Separator />
            </div>
          </div>
          {/* <div className="notes-and-files m-6 mt-0"> */}
          <div className="notes-and-files">
            <div className="notes-and-files-header flex items-center justify-between px-6 py-2 border-b border-t bg-slate-50 data-details-page-header">
              <h3 className="text-xl font-bold text-gray-800">Notes and Files</h3>
            </div>
            {/* FILES TABLE */}
            <FileNotesTable
              title="Files"
              showLeadId={false}
              isFileTable={true} // Only Delete button
              wrap={false} // Ellipsis mode
              columns={{
                main: "File Name",
                renderMain: doc => (
                  <a
                    href={sanitizeUrl(doc.file_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline"
                  >
                    {doc.document_name}
                  </a>
                ),
                renderMainText: doc => doc.document_name,
                renderDate: doc =>
                  formatDate(
                    String((doc as { uploaded_at?: unknown } | null)?.uploaded_at ?? "")
                  ) || "N/A",
              }}
              data={lead?.leadDocuments}
            />
            {/* NOTES TABLE (below files) */}
            <FileNotesTable
              title="Notes"
              showLeadId={false}
              isFileTable={false} // Edit + Delete
              wrap={true} // Allow wrapping (notes can be long)
              columns={{
                main: "Note",
                renderMain: note => note.note || "N/A",
                renderMainText: note => note.note,
                renderDate: note =>
                  formatDate(String((note as { created_at?: unknown } | null)?.created_at ?? "")) ||
                  "N/A",
              }}
              data={lead?.leadNotes}
            />
          </div>

          <div className="flex gap-2 justify-between md:justify-end p-2 m-4">
            {!lead?.is_archived && canEdit && (
              <Button
                variant="default"
                onClick={() => setContactModal(true)}
                className="w-[50%] md:w-auto flex text-sm font-medium items-center gap-2 justify-center border bg-[#ECF1FA] hover:bg-[#d4e0fa] border-[#2924A8] text-[#2924A8]"
              >
                Contact Lead
              </Button>
            )}
            {!lead?.is_archived && canConvert && (
              <Button
                onClick={() => lead && handleConvertLead(lead)}
                className="w-[50%] md:w-auto flex text-sm font-medium items-center gap-2 justify-center"
                disabled={isConverting || lead?.status === "converted"}
              >
                {lead?.status === "converted"
                  ? "Already Converted"
                  : isConverting
                    ? "Converting..."
                    : "Convert to Customer"}
              </Button>
            )}
          </div>
        </div>
      </MainLayout>

      {/* ConvertLead Modal */}
      {selectedLead && (
        <ConvertLeadModal
          lead={selectedLead}
          open={!!selectedLead}
          onClose={() => setSelectedLead(null)}
          fetchLeads={() => lead?.id && fetchLeadById(lead?.id)}
        />
      )}

      {/* Lead Edit Modal */}
      {selectedLeadForEdit && isEditing && (
        <LeadForm
          key={selectedLeadForEdit?.id}
          isOpen={showLeadForm}
          onClose={() => {
            setShowLeadForm(false);
            setIsEditing(false);
            setSelectedLeadForEdit(null);
          }}
          mode="edit"
          leadData={selectedLeadForEdit}
          onSubmit={handleFormSubmit}
          isSubmitting={isSubmitting}
        />
      )}

      {/* Confirmation Modal */}
      {confirmModal && (
        <ConfirmationModal
          isOpen={confirmModal.isOpen}
          onClose={() => setConfirmModal(null)}
          onConfirm={confirmModal.onConfirm}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmText={confirmModal.confirmText}
          isLoading={confirmModal.isLoading}
        />
      )}
      {modalOpen && (
        <AddressListModal addresses={modalAddresses} open={modalOpen} setOpen={setModalOpen} />
      )}

      <ContactModal
        isOpen={contactModal}
        onClose={() => setContactModal(false)}
        email={lead?.email}
        phone={lead?.phone}
        entityName="Lead"
      />
    </>
  );
}

export default function LeadDetailsPage() {
  return (
    <PermissionGuardWrapper module="leads" action="view">
      <LeadDetailsPageContent />
    </PermissionGuardWrapper>
  );
}
