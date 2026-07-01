import "react-datepicker/dist/react-datepicker.css";

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import DocumentUpload, { UploadedDocument } from "../../components/shared/DocumentUpload";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { LeadFormValues, leadFormSchema } from "@/schemas/leadValidation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { convertToDatePickerFormat, convertToPlaceholderFormat } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import AddressSection from "../../components/leads/AddressSection";
import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { Calendar } from "lucide-react";
import DatePicker from "react-datepicker";
import { Input } from "../../components/ui/input";
import { MultiSelect } from "../ui/multi-select";
import { Textarea } from "../../components/ui/textarea";
import dayjs from "dayjs";
import { toast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { useSettingsStore } from "@/store/useSettingsStore";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Lead } from "@/types/leadTypes";

function normalizeContactMethodsFromLead(raw: string | string[] | undefined | null): string[] {
  if (raw == null) return ["phone_call"];
  if (Array.isArray(raw)) {
    return raw.length > 0 ? [...raw] : ["phone_call"];
  }
  const s = String(raw).trim();
  return s ? [s] : ["phone_call"];
}

interface LeadFormProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "add" | "edit";
  leadData?: Lead | null;
  onSubmit: (data: LeadFormValues & Record<string, unknown>) => void;
  isSubmitting: boolean;
}

export default function LeadForm({
  isOpen,
  onClose,
  mode,
  leadData,
  onSubmit,
  isSubmitting,
}: LeadFormProps) {
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const pendingNavigateRef = useRef<string | null>(null);
  const followUpDateRef = useRef<DatePicker>(null);
  const router = useRouter();
  const unsaved = useUnsavedChanges();
  const form = useForm<LeadFormValues>({
    resolver: zodResolver(leadFormSchema),
    mode: "onChange",
    defaultValues: {
      first_name: "",
      surname: "",
      email: "",
      phone: "",
      company: "",
      lead_type: "",
      source: "website_enquiry",
      status: "new",

      notes: "",
      initialNotes: [],
      account_type: "individual",
      follow_up_date: "",
      business_size: "micro",
      contact_method: [],
      priority: "high",
      leadAddresses: [
        {
          address_type: "primary",
          address_line1: "",
          address_line2: "",
          city: "",
          state: "",
          postal_code: "",
          country: "United Kingdom",
          is_default: true,
        },
      ],
      leadDocuments: [],
    },
  });

  const leadType = form.watch("lead_type");

  useEffect(() => {
    if (mode === "edit" && leadData) {
      const ld = leadData as Lead & { first_name?: string; surname?: string };
      const prefilledDocuments: UploadedDocument[] =
        leadData.leadDocuments?.map(doc => ({
          id: doc.id != null ? String(doc.id) : "",
          name: doc.document_name,
          type: doc.document_type,
          url: doc.file_url ?? "",
          size: 0,
          file: new File([], doc.document_name || "file"),
        })) || [];

      const mappedData: LeadFormValues = {
        first_name: ld.first_name || "",
        surname: ld.surname || "",
        company: leadData.company || "",
        email: leadData.email || "",
        phone: leadData.phone || "",
        lead_type: leadData.lead_type || "commercial",
        follow_up_date: leadData.follow_up_date ? leadData.follow_up_date.split("T")[0] : "",
        business_size: leadData.business_size || "micro",
        priority: leadData.priority || "",
        source: (leadData.source || "website_enquiry") as LeadFormValues["source"],
        account_type: leadData.account_type || "",
        status: (leadData.status || "new") as LeadFormValues["status"],
        contact_method: normalizeContactMethodsFromLead(
          leadData.contact_methods as string | string[] | undefined | null
        ) as LeadFormValues["contact_method"],
        notes: leadData.notes || "",
        initialNotes: Array.isArray(leadData.leadNotes)
          ? leadData.leadNotes.map((note: { note: string }) => note.note)
          : [],
        leadDocuments:
          leadData.leadDocuments?.map(doc => ({
            document_name: doc.document_name,
            document_type: doc.document_type,
            file_url: doc.file_url ?? "",
            id: doc.id,
            mime_type: "",
          })) ?? [],
        leadAddresses:
          leadData.leadAddresses?.map(addr => ({
            address_type: addr.address_type || "",
            address_line1: addr.address_line1 || "",
            address_line2: addr.address_line2 || "",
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
  }, [mode, leadData, form]);

  const handleSubmit = async (values: LeadFormValues) => {
    try {
      const leadNotesPayload =
        mode == "edit"
          ? (values.initialNotes?.map(noteText => {
              const originalNoteId = leadData?.leadNotes?.[0]?.id;
              return {
                id: originalNoteId,
                note: noteText,
              };
            }) ?? [])
          : (values.initialNotes ?? []);
      const payload = {
        ...(mode === "edit" && leadData?.id && { id: leadData.id }),
        first_name: values.first_name,
        surname: values.surname,
        email: values.email,
        phone: values.phone,
        company: values.company,
        lead_type: values.lead_type,
        follow_up_date: values.follow_up_date,
        business_size: values.business_size,
        contact_methods: values.contact_method,
        source: values.source,
        account_type: values.account_type,
        status: values.status,
        initialNotes: leadNotesPayload,
        priority: values.priority,
        leadAddresses: values.leadAddresses.map(addr => ({
          address_type: addr.address_type,
          address_line1: addr.address_line1,
          address_line2: addr.address_line2 ?? "",
          city: addr.city,
          state: addr.state,
          postal_code: addr.postal_code,
          country: addr.country,
          is_default: addr.is_default,
        })),

        leadDocuments: documents.map(doc => ({
          document_name: doc.name || "Untitled",
          document_type: doc.type || "Uncategorized",
          file_url: doc.url ?? "",
          mime_type: "application/octet-stream",
        })),
      };
      onSubmit(payload as unknown as LeadFormValues & Record<string, unknown>);
    } catch {
      toast({
        title: "Error",
        description: "Could not save the customer. Please try again.",
        variant: "destructive",
      });
    }
  };

  const isDirty = form.formState.isDirty;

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
      setShowConfirm(true);
    } else {
      onClose();
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={open => !open && handleClose()} isLoading={isSubmitting}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto popup-background">
          <DialogHeader>
            <DialogTitle className="text-center">
              {mode === "add" ? "Add Lead" : "Edit Lead"}
            </DialogTitle>
            {/* <DialogDescription>
              {mode === "add" ? "Add a new lead to your pipeline." : "Update lead information."}
            </DialogDescription> */}
          </DialogHeader>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-6 labeloverlay-form"
            >
              {/* Basic Information */}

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
                    name="email"
                    render={({ field }) => (
                      <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">
                          Email Address <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="email@example.com" {...field} />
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

                  <FormField
                    control={form.control}
                    name="lead_type"
                    render={({ field }) => (
                      <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">
                          Lead Type <span className="text-red-500">*</span>
                        </FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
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

                  <FormField
                    control={form.control}
                    name="source"
                    render={({ field }) => (
                      <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">Lead Source</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select source" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="website_enquiry">Website Enquiry</SelectItem>
                            <SelectItem value="social_media">Social Media</SelectItem>
                            <SelectItem value="referral">Referral</SelectItem>
                            <SelectItem value="phone_call">Phone Call</SelectItem>
                            <SelectItem value="email_campaign">Email Campaign</SelectItem>
                            <SelectItem value="paid_ads">Paid Ads</SelectItem>
                            <SelectItem value="trade_show_event">Trade Show / Event</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {leadType == "commercial" && (
                    <FormField
                      control={form.control}
                      name="company"
                      render={({ field }) => (
                        <FormItem className="overlay-block" style={{ width: "100%" }}>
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
                </div>
                {/* <div className="flex w-full gap-4"> */}
                {mode === "edit" && (
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">
                          Status <span className="text-red-500">*</span>
                        </FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select status" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="new">New</SelectItem>
                            <SelectItem value="contacted">Contacted</SelectItem>
                            <SelectItem value="follow_up_scheduled">Follow Up Scheduled</SelectItem>
                            <SelectItem value="on_hold">On Hold</SelectItem>
                            <SelectItem value="lost">Lost</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <FormField
                  control={form.control}
                  name="contact_method"
                  render={({ field }) => (
                    <FormItem className="overlay-block mt-4 width-100">
                      <FormLabel className="overlay-label">
                        {" "}
                        Preferred Contact Method <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <MultiSelect
                          options={[
                            { value: "phone_call", label: "Phone Call" },
                            { value: "email", label: "Email" },
                            { value: "sms", label: "SMS" },
                            { value: "whatsapp", label: "WhatsApp" },
                          ]}
                          value={Array.isArray(field.value) ? field.value : []}
                          onChange={field.onChange}
                          placeholder="Select Contact Method"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem className="overlay-block width-100">
                      <FormLabel className="overlay-label">
                        Priority <span className="text-red-500">*</span>
                      </FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                        // defaultValue={field.value}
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
                />
                <FormField
                  control={form.control}
                  name="follow_up_date"
                  render={({ field }) => (
                    <FormItem className="overlay-block width-100 mt-4 date-pikar">
                      <FormLabel className="overlay-label">
                        Follow-up date <span className="text-red-500">*</span>
                      </FormLabel>
                      <div className="relative">
                        <DatePicker
                          ref={followUpDateRef}
                          selected={
                            field.value &&
                            typeof field.value === "string" &&
                            field.value.trim() !== ""
                              ? new Date(field.value)
                              : null
                          }
                          onChange={date =>
                            field.onChange(date ? dayjs(date).format("YYYY-MM-DD") : "")
                          }
                          dateFormat={convertToDatePickerFormat(
                            useSettingsStore.getState().dateFormat
                          )}
                          placeholderText={convertToPlaceholderFormat(
                            useSettingsStore.getState().dateFormat
                          )}
                          className="w-full border border-input bg-background rounded-md px-3 py-2.5 pr-16 text-sm outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                          popperPlacement="bottom-start"
                        />
                        <button
                          type="button"
                          onClick={() => followUpDateRef.current?.setOpen(true)}
                          className="absolute inset-y-0 right-0 flex items-center pr-3 cal-icon"
                        >
                          <Calendar className="h-4 w-4 text-gray-400 pointer-events-none" />
                        </button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Address Management Section */}
              <AddressSection form={form} />

              <FormField
                control={form.control}
                name="initialNotes"
                render={({ field }) => (
                  <FormItem className="overlay-block width-100">
                    <FormLabel className="overlay-label">Notes</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Add additional notes or details about this lead..."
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

              {/* Document Upload Section */}
              <DocumentUpload
                documents={documents}
                onDocumentsChange={setDocuments}
                maxFiles={10}
                // maxFileSize={100}
                onUploadStateChange={setIsUploading}
                folder="lead"
              />
              {/* </div> */}
              <DialogFooter className="popup-footer-button">
                <Button type="button" variant="outline" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting || isUploading} loading={isSubmitting}>
                  {mode === "add" ? "Save Lead" : "Update Lead"}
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
