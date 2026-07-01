// import { Separator } from "../../components/ui/separator";
import { CustomerFormValues, customerSchema } from "@/schemas/customerValidation";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import DocumentUpload, { UploadedDocument } from "../shared/DocumentUpload";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import AddressSection from "./AddressSection";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "../ui/confirm-modal";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Customer } from "@/types/customerTypes";

function mapCustomerNotesToStringArray(
  raw: Customer["customerNotes"] | null | undefined
): string[] {
  if (raw == null) return [];
  if (typeof raw === "string") return [raw];
  if (!Array.isArray(raw)) return [];
  return raw.map((entry): string => {
    if (typeof entry === "string") return entry;
    if (entry && typeof entry === "object") {
      const o = entry as { note?: unknown; content?: unknown };
      const v = o.note ?? o.content;
      return v == null ? "" : String(v);
    }
    return "";
  });
}

interface CustomerFormProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "add" | "edit";
  customerData?: Customer | null;
  /** Payload includes form fields plus API-specific shapes (notes array, documents, etc.) */
  onSubmit: (data: CustomerFormValues & Record<string, unknown>) => void;
  isSubmitting?: boolean;
}

export default function CustomerForm({
  isOpen,
  onClose,
  mode,
  customerData,
  onSubmit,
  isSubmitting,
}: CustomerFormProps) {
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const pendingNavigateRef = useRef<string | null>(null);
  const router = useRouter();
  const unsaved = useUnsavedChanges();
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      first_name: "",
      surname: "",
      company: "",
      email: "",
      phone: "",
      // priority: "",
      customer_type: "commercial",
      // contract_signed: false,
      status: "active",
      notes: "",
      value: 0,
      customerNotes: [],
      customerDocuments: [],
      customerAddresses: [
        {
          address_type: "primary",
          line1: "",
          line2: "",
          city: "",
          state: "",
          postal_code: "",
          country: "United Kingdom",
          is_default: true,
        },
      ],
    },
  });
  const customer_type = form.watch("customer_type");
  useEffect(() => {
    if (mode === "edit" && customerData) {
      const cd = customerData as Customer & { first_name?: string; surname?: string };
      const prefilledDocuments: UploadedDocument[] =
        customerData.customerDocuments?.map(doc => ({
          id: doc.id != null ? String(doc.id) : "",
          name: doc.name ?? doc.document_name ?? "",
          type: doc.document_type ?? "Uncategorized",
          url: doc.file_url ?? "",
          size: 0,
          file: new File([], doc.name ?? doc.document_name ?? "file"),
          status: "completed",
          progress: 100,
        })) || [];

      const mappedData: CustomerFormValues = {
        first_name: cd.first_name || "",
        surname: cd.surname || "",
        company: customerData.company || "",
        email: customerData.email || "",
        phone: customerData.phone || "",
        // priority: customerData.priority || "",
        customer_type: (customerData.customer_type === "residential"
          ? "residential"
          : "commercial") as CustomerFormValues["customer_type"],
        status: customerData.status || "active",
        value: customerData.value || 0,
        notes: customerData.notes || "",
        // contract_signed: customerData.contract_signed || false,
        customerNotes: mapCustomerNotesToStringArray(customerData.customerNotes),
        customerDocuments:
          customerData.customerDocuments?.map(doc => ({
            document_name: doc.name ?? doc.document_name ?? "",
            document_type: doc.document_type ?? "Uncategorized",
            file_url: doc.file_url ?? "",
            mime_type: doc.mime_type ?? "",
          })) ?? [],
        customerAddresses:
          customerData.customerAddresses?.map(addr => ({
            address_type: addr.address_type || "primary",
            line1: addr.address_line1 || "",
            line2: addr.address_line2 || "",
            city: addr.city || "",
            state: addr.state || "",
            postal_code: addr.postal_code || "",
            country: addr.country || "United Kingdom",
            is_default: addr.is_default,
          })) || [],
      };

      form.reset(mappedData);
      setDocuments(prefilledDocuments);
    }
  }, [mode, customerData, form]);

  const handleSubmit = (values: CustomerFormValues) => {
    try {
      const docsMissingUrl = documents.filter(doc => !doc.url);
      if (docsMissingUrl.length > 0) {
        toast({
          title: "Upload incomplete",
          description: "Remove failed files or wait for uploads to finish before saving.",
          variant: "destructive",
        });
        return;
      }

      const customerNotesPayload =
        mode === "edit"
          ? (values.customerNotes?.map(noteText => {
              const originalNoteId = (
                customerData?.customerNotes?.[0] as { id?: number } | undefined
              )?.id;
              return {
                id: originalNoteId,
                note: noteText,
              };
            }) ?? [])
          : (values.customerNotes ?? []);

      const payload = {
        ...(mode === "edit" && customerData?.id && { id: customerData.id }),
        first_name: values.first_name,
        surname: values.surname,
        email: values.email,
        phone: values.phone,
        company: values.company,
        // priority: values.priority,
        status: values.status || "active",
        value: values.value ?? 0,

        // contract_signed: values.contract_signed,
        customer_type: values?.customer_type,
        customerNotes: customerNotesPayload,
        customerDocuments: documents
          .filter(doc => Boolean(doc.url))
          .map(doc => {
            return {
              document_name: doc.name,
              document_type: doc.type || "Uncategorized",
              file_url: doc.url as string,
              mime_type: "application/octet-stream",
              lead_id:
                customerData && typeof customerData === "object" && "lead" in customerData
                  ? ((customerData as { lead?: { id?: number } }).lead?.id ?? null)
                  : null,
            };
          }),
        customerAddresses: values.customerAddresses.map(addr => ({
          address_type: addr.address_type || "",
          address_line1: addr.line1 || "",
          address_line2: addr.line2 || "",
          city: addr.city || "",
          state: addr.state || "",
          postal_code: addr.postal_code || "",
          country: addr.country || "United Kingdom",
          is_default: addr.is_default,
        })),
      };

      onSubmit(payload as unknown as CustomerFormValues & Record<string, unknown>);
    } catch {
      toast({
        title: "Error",
        description: "Could not save the customer. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Check if the form has unsaved changes
  const isDirty = form.formState.isDirty;

  // Register with common UnsavedChangesContext so breadcrumb/sidebar show confirm when modal is open and dirty
  useEffect(() => {
    if (!unsaved || !isOpen) return;
    unsaved.registerNavigationHandler(url => {
      pendingNavigateRef.current = url;
      setShowConfirm(true);
    });
    return () => {
      unsaved.registerNavigationHandler(null);
      unsaved.setHasUnsavedChanges(false);
    };
  }, [unsaved, isOpen]);

  useEffect(() => {
    if (isOpen && isDirty) unsaved?.setHasUnsavedChanges(true);
  }, [unsaved, isOpen, isDirty]);

  const handleClose = () => {
    if (isDirty) {
      setShowConfirm(true); // Show confirmation modal
    } else {
      onClose(); // No changes, close immediately
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={open => !open && handleClose()} isLoading={isSubmitting}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto popup-background">
          <DialogHeader>
            <DialogTitle className="text-center">
              {mode === "add" ? "Add  Customer" : "Edit Customer"}
            </DialogTitle>
          </DialogHeader>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-6 labeloverlay-form"
            >
              <div className="space-y-4">
                <h3 className="font-semibold text-slate-800 dark:text-slate-200">
                  Basic Information
                </h3>
                <div className="flex-wrap justify-between flex w-full gap-4">
                  <FormField
                    control={form.control}
                    name="first_name"
                    render={({ field }) => (
                      <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">
                          First Name <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input placeholder="Enter first name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="surname"
                    render={({ field }) => (
                      <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">
                          Surname <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input placeholder="Enter surname" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="customer_type"
                    render={({ field }) => (
                      <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">
                          Customer Type <span className="text-red-500">*</span>
                        </FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="commercial">Commercial</SelectItem>
                            <SelectItem value="residential">Residential</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {customer_type == "commercial" && (
                    <FormField
                      control={form.control}
                      name="company"
                      render={({ field }) => (
                        <FormItem className="overlay-block">
                          <FormLabel className="overlay-label">
                            Company Name <span className="text-red-500">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="Enter company name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">
                          Email <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input placeholder="email@example.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">
                          Phone Number <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input placeholder="+447123456789" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {mode === "edit" && (
                    <FormField
                      control={form.control}
                      name="status"
                      render={({ field }) => (
                        <FormItem className="overlay-block">
                          <FormLabel className="overlay-label">
                            Status <span className="text-red-500">*</span>
                          </FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select status" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="active">Active</SelectItem>
                              <SelectItem value="inactive">Inactive</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                  {/* hiding for now as per https://beboc.monday.com/boards/9280315732/pulses/10034954426 */}
                  {/* <FormField
                  control={form.control}
                  name="contract_signed"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">Contract Signed </FormLabel>
                      <Select
                        onValueChange={(val) => field.onChange(val === "true")}
                        value={field.value ? "true" : "false"}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="true">Yes</SelectItem>
                          <SelectItem value="false">No</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">Priority</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select Priority" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="urgent">Urgent</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                /> */}
                </div>
              </div>
              <AddressSection form={form} />
              <FormField
                control={form.control}
                name="customerNotes"
                render={({ field }) => (
                  <FormItem className="overlay-block width-100">
                    <FormLabel className="overlay-label">Notes</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Additional notes..."
                        rows={3}
                        value={Array.isArray(field.value) ? field.value[0] || "" : ""}
                        onChange={e => field.onChange(e.target.value ? [e.target.value] : [])}
                        onBlur={field.onBlur}
                        ref={field.ref}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DocumentUpload
                documents={documents}
                onDocumentsChange={setDocuments}
                maxFiles={10}
                // maxFileSize={100}
                onUploadStateChange={setIsUploading}
                folder="customer"
              />
              {/* Actions */}
              <DialogFooter className="popup-footer-button">
                <Button type="button" variant="outline" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting || isUploading} loading={isSubmitting}>
                  {mode === "add" ? "Save Customer" : "Update Customer"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      <ConfirmationModal
        isOpen={showConfirm}
        title="Unsaved Changes"
        message="Discard changes? Are you sure you want to cancel?"
        onClose={() => {
          setShowConfirm(false);
          pendingNavigateRef.current = null;
        }}
        onConfirm={() => {
          setShowConfirm(false);
          onClose();
          const url = pendingNavigateRef.current;
          pendingNavigateRef.current = null;
          if (url) router.push(url);
        }}
        confirmText="Yes, discard"
        cancelText="Cancel"
      />
    </>
  );
}
