"use client";

import { Archive, ArchiveRestore, MapPin, MoreVertical, Pencil, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate, formatLabel, getErrorMessage, sanitizeUrl } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import AddressListModal from "@/components/common/AddressListModal";
import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import ContactModal from "@/components/common/ContactModal";
import CustomerForm from "@/components/customers/CustomerForm";
import { FileNotesTable } from "@/components/common/FileNotesTable";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import Projects from "../../project/page";
import { ProjectsEmbedProvider } from "../../project/ProjectsEmbedContext";
import Quotes from "../../quotes/page";
import { QuotesEmbedProvider } from "../../quotes/QuotesEmbedContext";
import { InvoicesPageContent } from "../../invoices/InvoicesPageContent";
import { Separator } from "@/components/ui/separator";
import StatusBadge from "@/components/ui/StatusBadge";
import { toast } from "@/hooks/use-toast";
import { useCustomerStore } from "@/store/useCustomerStore";
import { useModulePermissions } from "@/hooks/usePermissions";
import { getParam } from "@/lib/nextNavigation";
import type { Customer, CustomerAddress } from "@/types/customerTypes";

function CustomerDetailsPageContent() {
  const params = useParams();
  const id = getParam(params, "id");
  const router = useRouter();
  const {
    detailLoading,
    actionLoading,
    customer,
    fetchCustomerById,
    editCustomer,
    deleteCustomers,
    unarchiveCustomers,
  } = useCustomerStore();
  const { canEdit, canDelete } = useModulePermissions("customers");
  const { canCreate: canCreateQuote } = useModulePermissions("quotes");
  const { canCreate: canCreateInvoice } = useModulePermissions("invoices");
  const { canAdd: canAddProject } = useModulePermissions("projects");
  const [tab, setTab] = useState("details");
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const [confirmLoading, setConfirmLoading] = useState(false);
  const [contactModal, setContactModal] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalAddresses, setModalAddresses] = useState<CustomerAddress[]>([]);

  // Refs to access add functions from child components
  const projectAddRef = useRef<(() => void) | null>(null);

  const openConfirmModal = async (
    title: string,
    message: string,
    confirmText: string,
    onConfirm: () => Promise<void>
  ) => {
    setConfirmModal({ isOpen: true, title, message, confirmText, onConfirm });
  };

  const handleCloseModal = () => setConfirmModal(null);

  useEffect(() => {
    if (id) fetchCustomerById(Number(id));
  }, [id, fetchCustomerById]);

  const Field = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="flex items-start gap-2">
      <div className="break-words w-full">
        <p className="text-gray-500">{label}</p>
        <div className="text-sm break-words break-all">{value}</div>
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

  const handleFormSubmit = async (data: unknown) => {
    if (!canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit customers.",
        variant: "destructive",
      });
      return;
    }
    try {
      setIsSubmitting(true);
      if (!id) throw new Error("Customer id missing");
      await editCustomer(Number(id), data as unknown as Customer);
      toast({
        title: "Success",
        description: "Customer details updated successfully.",
      });

      setShowCustomerForm(false);
      await fetchCustomerById(Number(id));
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Unable to update customer details.");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Archive customer
  const handleArchive = () => {
    if (!customer) return;
    if (!canDelete) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to archive customers.",
        variant: "destructive",
      });
      return;
    }
    openConfirmModal(
      "Archive Customer",
      "Are you sure you want to archive this customer?",
      "Archive",
      async () => {
        setConfirmLoading(true);
        if (!id) return;
        const err = await deleteCustomers([Number(id)]);
        setConfirmLoading(false);
        if (!err) {
          toast({ title: "Success", description: "Customer archived successfully." });
          router.push("/admin/customers");
        } else {
          toast({ title: "Error", description: err, variant: "destructive" });
        }
      }
    );
  };

  // Unarchive customer
  const handleUnarchive = () => {
    if (!customer) return;
    if (!canDelete) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to unarchive customers.",
        variant: "destructive",
      });
      return;
    }
    openConfirmModal(
      "Unarchive Customer",
      "Are you sure you want to unarchive this customer?",
      "Unarchive",
      async () => {
        setConfirmLoading(true);
        if (!id) return;
        const err = await unarchiveCustomers([Number(id)]);
        setConfirmLoading(false);
        if (!err) {
          toast({ title: "Success", description: "Customer unarchived successfully." });
          handleCloseModal();
          await fetchCustomerById(Number(id));
        } else {
          toast({ title: "Error", description: err, variant: "destructive" });
        }
      }
    );
  };

  const handleOpenAddressModal = (
    addresses: CustomerAddress[],
    filterType?: "billing" | "service"
  ) => {
    if (filterType) {
      addresses = addresses.filter(a => {
        const addressType = (a as { address_type?: unknown } | null)?.address_type;
        return String(addressType ?? "").toLowerCase() === filterType;
      });
    }
    setModalAddresses(addresses);
    setModalOpen(true);
  };

  const secondaryEmail =
    customer?.customerContacts?.find(c => c.contact_type === "email")?.contact_value || "N/A";

  const secondaryPhone =
    customer?.customerContacts?.find(c => c.contact_type === "phone")?.contact_value || "N/A";
  return (
    <>
      <MainLayout>
        <FullScreenLoader isLoading={detailLoading || actionLoading} />
        <div className="bg-white rounded-lg shadow-sm border overflow-hidden data-details-page">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-2 border-b bg-slate-50 data-details-page-header">
            <div>
              <h1 className="text-xl font-semibold text-gray-800">{customer?.name}</h1>
              <p className="text-sm text-gray-500">{customer?.company || ""}</p>
            </div>

            <div className="flex gap-2">
              {/* More Options Dropdown */}
              {((!customer?.is_archived && canEdit) || canDelete) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="p-2 rounded-full hover:bg-gray-200 transition">
                      <MoreVertical className="h-5 w-5 text-gray-600" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-32">
                    {!customer?.is_archived && canEdit && (
                      <DropdownMenuItem
                        className="flex items-center gap-2 cursor-pointer"
                        onClick={() => {
                          setSelectedCustomer(customer);
                          setShowCustomerForm(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                    )}
                    {!customer?.is_archived && canEdit && canDelete && <DropdownMenuSeparator />}
                    {/* Archive / Unarchive conditional */}
                    {!customer?.is_archived && canDelete ? (
                      <DropdownMenuItem
                        className="flex items-center gap-2 cursor-pointer text-red-600 focus:text-red-600"
                        onClick={handleArchive}
                      >
                        <Archive className="h-4 w-4" />
                        Archive
                      </DropdownMenuItem>
                    ) : customer?.is_archived && canDelete ? (
                      <DropdownMenuItem
                        className="flex items-center gap-2 cursor-pointer"
                        onClick={handleUnarchive}
                      >
                        <ArchiveRestore className="mr-2 h-4 w-4 rotate-180" />
                        Unarchive
                      </DropdownMenuItem>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>

          {/* Tabs */}

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="flex w-full custom-details-tab-section">
              {["details", "projects", "quotes", "invoices"].map(t => (
                <TabsTrigger
                  key={t}
                  value={t}
                  className={`flex-1 text-center py-2 font-medium rounded-md transition-all duration-200
                              ${
                                tab === t
                                  ? "bg-white text-orange-600 border-b-2 border-orange-500 shadow-sm"
                                  : "text-gray-700 hover:text-orange-600"
                              }`}
                >
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </TabsTrigger>
              ))}
            </TabsList>

            {/* DETAILS TAB */}
            <TabsContent value="details" className="mt-4">
              <div className="sm:grid block sm:grid-cols-2 gap-4 p-6 text-sm data-details-page-content">
                <Field
                  label="Customer Type"
                  value={formatLabel(customer?.customer_type || "N/A")}
                />
                {/* <Field
                    label="Contract Signed"
                    value={
                      customer?.contract_signed === true
                        ? "Yes"
                        : customer?.contract_signed === false
                        ? "No"
                        : "N/A"
                    }
                  /> */}
                {customer?.customer_type?.toLowerCase() !== "residential" ? (
                  <Field label="Company Name" value={customer?.company || "N/A"} />
                ) : (
                  <></>
                )}

                <div className="flex items-start gap-8">
                  {/* <Field
                      label="Priority"
                      value={
                        customer?.priority ? <StatusBadge status={customer.priority} /> : "N/A"
                      }
                    /> */}
                  <Field
                    label="Status"
                    value={<StatusBadge status={customer?.status || "N/A"} />}
                  />
                </div>

                <div className="col-span-2">
                  <Separator />
                </div>

                <Field label="Primary Email Address" value={customer?.email || "N/A"} />
                <Field label="Primary Contact Number" value={customer?.phone || "N/A"} />
                {customer?.customerContacts?.length ? (
                  <>
                    <Field label="Secondary Email Address" value={secondaryEmail} />
                    <Field label="Secondary Contact Number" value={secondaryPhone} />
                  </>
                ) : null}

                {/* Dynamic Address Fields */}
                {customer?.customerAddresses?.slice(0, 2).map((addr, index) => (
                  <Field
                    key={index}
                    label={
                      addr.address_type
                        ? addr.address_type.charAt(0).toUpperCase() +
                          addr.address_type.slice(1) +
                          " Address"
                        : `Address ${index + 1}`
                    }
                    value={<AddressListModal addresses={[addr]} hideInlineLink={true} />}
                  />
                ))}

                <Field
                  label="Preferred Contact"
                  value={formatContactMethods(customer?.contact_methods)}
                />

                {/* All addresses button */}
                {(customer?.customerAddresses?.length ?? 0) > 2 && (
                  <div className="col-span-2 mt-4 justify-center flex">
                    <Button
                      variant="outline"
                      className="flex items-center gap-2 w-full md:w-auto justify-center text-orange-600 border-orange-500 bg-orange-50 hover:bg-orange-100"
                      onClick={() => handleOpenAddressModal(customer?.customerAddresses ?? [])}
                    >
                      <MapPin className="h-4 w-4" />
                      View All Addresses ({customer?.customerAddresses?.length ?? 0})
                    </Button>
                  </div>
                )}

                <div className="col-span-2">
                  <Separator />
                </div>
              </div>
              <div className="notes-and-files">
                <div className="notes-and-files-header flex items-center justify-between px-6 py-2 border-b border-t bg-slate-50 data-details-page-header">
                  <h3 className="text-xl font-bold text-gray-800">Notes and Files</h3>
                </div>

                <FileNotesTable
                  title="Files"
                  showLeadId={true}
                  isFileTable={true}
                  wrap={false}
                  columns={{
                    main: "File Name",
                    renderMain: doc => (
                      <a
                        href={sanitizeUrl(doc.file_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        {doc.name}
                      </a>
                    ),
                    renderMainText: doc => doc.name ?? "",
                    renderDate: doc =>
                      formatDate(
                        String((doc as { uploaded_at?: unknown } | null)?.uploaded_at ?? "")
                      ) || "N/A",
                  }}
                  data={customer?.customerDocuments}
                />
                <FileNotesTable
                  title="Notes"
                  showLeadId={true}
                  isFileTable={false} // Edit + Delete
                  wrap={true} // Allow wrapping (notes can be long)
                  columns={{
                    main: "Note",
                    renderMain: note =>
                      String(
                        (note as { content?: unknown; note?: unknown } | null)?.content ??
                          (note as { note?: unknown } | null)?.note ??
                          "N/A"
                      ),
                    renderMainText: note => String((note as { note?: unknown } | null)?.note ?? ""),
                    renderDate: note =>
                      formatDate(
                        String((note as { created_at?: unknown } | null)?.created_at ?? "")
                      ) || "N/A",
                  }}
                  data={customer?.customerNotes}
                  // onEdit={note => openEdit(note)}
                  // onDelete={note => onDelete(note)}
                />
              </div>

              <div className="flex gap-2 justify-end p-2 m-4">
                {!customer?.is_archived && canEdit && (
                  <Button
                    variant="default"
                    onClick={() => setContactModal(true)}
                    className="w-full sm:w-auto flex text-sm font-medium items-center gap-2 justify-center bg-[#ECF1FA] border border-[#2924A8] text-[#2924A8] hover:bg-[#d4e0fa] "
                  >
                    Contact Customer
                  </Button>
                )}
              </div>
            </TabsContent>

            {/* PROJECTS TAB */}
            <TabsContent value="projects" className="customer-tab-content">
              {!customer?.is_archived && canAddProject && (
                <div className="mb-4 flex justify-end">
                  <Button
                    variant="default"
                    onClick={() => {
                      if (projectAddRef.current) {
                        projectAddRef.current();
                      }
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add Project
                  </Button>
                </div>
              )}
              <ProjectsEmbedProvider
                value={{
                  customerId: id,
                  hideHeader: true,
                  onAddButtonClick: (handler: () => void) => {
                    projectAddRef.current = handler;
                  },
                }}
              >
                <Projects />
              </ProjectsEmbedProvider>
            </TabsContent>

            {/* QUOTES TAB */}
            <TabsContent value="quotes" className="customer-tab-content">
              {!customer?.is_archived && canCreateQuote && (
                <div className="mb-4 flex justify-end">
                  <Button
                    variant="default"
                    onClick={() => {
                      router.push(`/admin/quotes/add?customer_id=${id}`);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add Quote
                  </Button>
                </div>
              )}
              <QuotesEmbedProvider
                value={{
                  customerId: id,
                  hideHeader: true,
                }}
              >
                <Quotes />
              </QuotesEmbedProvider>
            </TabsContent>

            {/* INVOICES TAB */}
            <TabsContent value="invoices" className="customer-tab-content">
              {!customer?.is_archived && canCreateInvoice && (
                <div className="mb-4 flex justify-end">
                  <Button
                    variant="default"
                    onClick={() => {
                      if (!id) return;
                      router.push(`/admin/invoices/add?customer_id=${id}`);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add Invoice
                  </Button>
                </div>
              )}
              <InvoicesPageContent customerId={id} hideHeader={true} hideDelete={true} />
            </TabsContent>
          </Tabs>
        </div>
      </MainLayout>

      {modalOpen && (
        <AddressListModal addresses={modalAddresses} open={modalOpen} setOpen={setModalOpen} />
      )}

      {showCustomerForm && (
        <CustomerForm
          key={selectedCustomer?.id}
          isOpen={showCustomerForm}
          onClose={() => setShowCustomerForm(false)}
          mode="edit"
          customerData={selectedCustomer}
          onSubmit={handleFormSubmit}
          isSubmitting={isSubmitting}
        />
      )}

      {confirmModal && (
        <ConfirmationModal
          isOpen={confirmModal.isOpen}
          onClose={handleCloseModal}
          onConfirm={confirmModal.onConfirm}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmText={confirmModal.confirmText}
          isLoading={confirmLoading}
        />
      )}

      {contactModal && (
        <ContactModal
          isOpen={contactModal}
          onClose={() => setContactModal(false)}
          email={customer?.email}
          phone={customer?.phone}
          entityName="Customer"
        />
      )}
    </>
  );
}

export default function CustomerDetailsPage() {
  return (
    <PermissionGuardWrapper module="customers" action="view">
      <CustomerDetailsPageContent />
    </PermissionGuardWrapper>
  );
}
