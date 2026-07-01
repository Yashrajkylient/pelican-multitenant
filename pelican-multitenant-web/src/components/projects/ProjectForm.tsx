import "react-datepicker/dist/react-datepicker.css";

import {
  Briefcase,
  Building,
  Building2,
  Calendar,
  Globe,
  Home,
  MapPin,
  MapPinHouse,
  Minus,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "../ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import DocumentUpload, { UploadedDocument } from "../shared/DocumentUpload";
import { FieldErrors, useFieldArray, useForm } from "react-hook-form";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { ProjectFormValues, projectFormSchema } from "@/schemas/projectValidation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  cn,
  convertToDatePickerFormat,
  convertToPlaceholderFormat,
  isCustomerRoute,
  getErrorMessage,
} from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmationModal } from "../ui/confirm-modal";
import DatePicker from "react-datepicker";
import { Input } from "@/components/ui/input";
import { MultiSelect } from "../ui/multi-select";
import { Textarea } from "@/components/ui/textarea";
import dayjs from "dayjs";
import { getProjectAddresses } from "@/services/projectService";
import { toast } from "@/hooks/use-toast";
import { getTemplates, getTemplateById } from "@/services/commonService";
import { useCommonStore } from "@/store/commonStore";
import { useCustomerStore } from "@/store/useCustomerStore";
import { usePathname, useRouter } from "next/navigation";
import { safePathname } from "@/lib/nextNavigation";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { useTenantUserStore } from "@/store/useTenantUserStore";
import { zodResolver } from "@hookform/resolvers/zod";
import { RecordsTable, RecordsTableRef } from "../dashboard/RecordsTable";
import type { Template } from "@/types/commonTypes";
import type { Project, ProjectNote } from "@/types/projectTypes";

/** API shape used when editing / duplicating (extends `Project` with list fields) */
export type ProjectFormSource = Project & {
  addresses?: Array<{
    address_type?: string;
    postcode?: string;
    address_line1?: string;
    address_line2?: string;
    city?: string;
    country?: string;
    is_default?: boolean;
  }>;
  key_contacts?: Array<{ type?: string; number?: string }>;
  operatives?: Array<{ user_id: number }>;
  notes?: ProjectNote[];
  save_as_template?: boolean;
  template_id?: number | string;
  documents?: Array<{
    id?: number;
    file_name?: string;
    file_url?: string;
    type?: string;
  }>;
};

interface ProjectFormProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "add" | "edit" | "duplicate";
  projectData?: ProjectFormSource | null;
  onSubmit: (data: ProjectFormValues & Record<string, unknown>) => void;
  isSubmitting: boolean;
  customerId?: string | number; // Pre-fill customer but don't disable
}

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

const ADDRESS_ICONS: Record<string, React.ReactNode> = {
  primary: <MapPinHouse className="h-5 w-5 text-[#6963FF]" />,
  billing: <Briefcase className="h-5 w-5 text-[#6963FF]" />,
  workplace: <Building className="h-5 w-5 text-[#6963FF]" />,
  home: <Home className="h-5 w-5 text-[#6963FF]" />,
  temporary: <MapPin className="h-5 w-5 text-[#6963FF]" />,
  site_location: <MapPin className="h-5 w-5 text-[#6963FF]" />,
  shipping: <Globe className="h-5 w-5 text-[#6963FF]" />,
  legal_registered: <Building className="h-5 w-5 text-[#6963FF]" />,
  head_office: <Building2 className="h-5 w-5 text-[#6963FF]" />,
  branch_office: <Building2 className="h-5 w-5 text-[#6963FF]" />,
  other: <MapPin className="h-5 w-5 text-[#6963FF]" />,
};

type ProjectAddress = {
  id: number;
  project_id?: number;
  address_type?: string;
  postcode?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  country?: string;
  is_default?: boolean;
};

type ProjectAddressType = ProjectFormValues["address"] extends (infer A)[]
  ? A extends { address_type: infer T }
    ? T
    : never
  : never;

export default function ProjectForm({
  isOpen,
  onClose,
  mode,
  projectData,
  onSubmit,
  isSubmitting,
  customerId: propCustomerId,
}: ProjectFormProps) {
  const { tenantUsers, fetchTenantUsers, loading: tenantLoading } = useTenantUserStore();
  const {
    customers,
    fetchCustomersWithProjects,
    loading: customerLoading,
    latestedCustomerAdded,
  } = useCustomerStore();
  const [customersData, setCustomer] = useState(customers);
  const startDateRef = useRef<DatePicker | null>(null);
  const endDateRef = useRef<DatePicker | null>(null);
  const pathname = safePathname(usePathname());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const pendingNavigateRef = useRef<string | null>(null);
  const router = useRouter();
  const unsaved = useUnsavedChanges();
  const [pendingStatus, setPendingStatus] = useState<
    "pending" | "in_progress" | "completed" | "cancelled"
  >("pending");
  const [projectAddresses, setProjectAddresses] = useState<ProjectAddress[]>([]);
  const [loadingProjectAddresses, setLoadingProjectAddresses] = useState(false);
  const [selectedProjectAddressIds, setSelectedProjectAddressIds] = useState<
    Record<number, string>
  >({});
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [existingNotes, setExistingNotes] = useState<Array<{ note: string }>>([]);
  const recordsTableRef = useRef<RecordsTableRef | null>(null);
  const [shouldMountRecordsTable, setShouldMountRecordsTable] = useState(false);
  const pendingFabAction = useRef<string | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [loadingTemplateApply, setLoadingTemplateApply] = useState(false);
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(null);
  const initialTemplateIdRef = useRef<string | null>(null);
  const [templateCustomerFallback, setTemplateCustomerFallback] = useState<{
    customerId?: string;
    customerName?: string;
  } | null>(null);

  const routeCustomerId = isCustomerRoute(pathname) ? pathname.split("/")[3] : undefined;

  // Use prop customerId if provided, otherwise use route customerId
  const customerIdToUse = propCustomerId ? String(propCustomerId) : routeCustomerId;

  const defaultProjectFormValues: ProjectFormValues = {
    // template_id: "",
    title: "",
    customer_id: customerIdToUse || "",
    start_date: "",
    end_date: "",
    status: "pending",
    priority: "low",
    assign_operatives: [],
    key_contacts: [{ type: "phone_number", number: "" }],
    address: [
      {
        address_type: "primary",
        postcode: "",
        address_line1: "",
        address_line2: "",
        city: "",
        country: "",
        is_default: true,
      },
    ],
    description: "",
    notes: "",
    save_as_template: false,
  };

  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: defaultProjectFormValues,
  });

  const watchedCustomerId = form.watch("customer_id");
  const watchSaveAsTemplate = form.watch("save_as_template");
  const watchTemplateId = form.watch("template_id");

  const resetAddressFields = (index: number) => {
    form.setValue(`address.${index}.address_type`, "primary" as ProjectAddressType, {
      shouldDirty: true,
      shouldTouch: true,
    });
    form.setValue(`address.${index}.postcode`, "", { shouldDirty: true, shouldTouch: true });
    form.setValue(`address.${index}.address_line1`, "", { shouldDirty: true, shouldTouch: true });
    form.setValue(`address.${index}.address_line2`, "", { shouldDirty: true, shouldTouch: true });
    form.setValue(`address.${index}.city`, "", { shouldDirty: true, shouldTouch: true });
    form.setValue(`address.${index}.country`, "United Kingdom", {
      shouldDirty: true,
      shouldTouch: true,
    });
  };

  useEffect(() => {
    if (!isOpen) {
      initialTemplateIdRef.current = null;
      setAppliedTemplateId(null);
      setTemplateCustomerFallback(null);
      return;
    }
    initialTemplateIdRef.current =
      projectData?.template_id != null ? String(projectData.template_id) : null;
    setAppliedTemplateId(null);
    setTemplateCustomerFallback(null);
  }, [isOpen, projectData?.template_id]);

  useEffect(() => {
    fetchTenantUsers({ pagination_required: false });
    fetchCustomersWithProjects();
  }, [fetchTenantUsers, fetchCustomersWithProjects]);

  useEffect(() => {
    const fetchAddresses = async () => {
      try {
        setLoadingProjectAddresses(true);
        const customerId = form.getValues("customer_id");
        const res = await getProjectAddresses(customerId ? Number(customerId) : undefined);
        setProjectAddresses(res?.data || []);
      } catch (error) {
      } finally {
        setLoadingProjectAddresses(false);
      }
    };

    if (isOpen) {
      fetchAddresses();
    }
  }, [isOpen, watchedCustomerId, form]);

  useEffect(() => {
    if (!isOpen) return;
    if (loadingProjectAddresses) return;

    const addressCount = (form.getValues("address") ?? []).length;
    if (addressCount === 0) return;

    const hasAnySelected = Object.values(selectedProjectAddressIds).some(Boolean);
    if (!hasAnySelected) return;

    const nextSelected: Record<number, string> = { ...selectedProjectAddressIds };
    let didChange = false;

    for (let i = 0; i < addressCount; i++) {
      const selectedId = selectedProjectAddressIds[i];
      if (!selectedId) continue;

      const selected = projectAddresses.find(addr => String(addr.id) === String(selectedId));
      const isMissing =
        !selected ||
        (!String(selected.address_line1 ?? "").trim() &&
          !String(selected.postcode ?? "").trim() &&
          !String(selected.city ?? "").trim());

      if (isMissing) {
        delete nextSelected[i];
        resetAddressFields(i);
        didChange = true;
      }
    }

    if (didChange) setSelectedProjectAddressIds(nextSelected);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only after address dataset changes
  }, [isOpen, loadingProjectAddresses, projectAddresses]);

  // When a template is selected, fetch it by ID and apply its project data into the form
  useEffect(() => {
    const applyTemplate = async () => {
      if (!watchTemplateId) return;
      if (appliedTemplateId === watchTemplateId) return;
      // When editing: don't auto-apply the existing template on open.
      if (mode === "edit" && watchTemplateId === initialTemplateIdRef.current) return;

      try {
        setLoadingTemplateApply(true);
        // Ensure customer list is up-to-date so the Select can render the chosen customer label.
        await fetchCustomersWithProjects();
        const res = await getTemplateById(watchTemplateId);
        const tpl = res.data;
        const templateData = (tpl.template_data ?? {}) as Record<string, unknown>;
        const project = (templateData.project ?? {}) as Record<string, unknown>;

        const addresses = (
          templateData.addresses && Array.isArray(templateData.addresses)
            ? templateData.addresses
            : project.addresses || []
        ) as Record<string, unknown>[];

        const keyContacts = (
          templateData.key_contacts && Array.isArray(templateData.key_contacts)
            ? templateData.key_contacts
            : project.key_contacts || []
        ) as Record<string, unknown>[];

        const notesArray = (
          templateData.notes && Array.isArray(templateData.notes)
            ? templateData.notes
            : project.notes || []
        ) as { note?: string }[];

        const resolvedCustomerId = String(templateData.customer_id || project.customer_id || "");
        const resolvedCustomerName =
          (typeof project.customer_name === "string" ? project.customer_name : "") ||
          (typeof templateData.customer_name === "string"
            ? (templateData.customer_name as string)
            : "");

        setTemplateCustomerFallback(
          resolvedCustomerId
            ? {
                customerId: resolvedCustomerId,
                customerName: resolvedCustomerName || "Customer",
              }
            : null
        );

        const documentsArray = (
          templateData.documents && Array.isArray(templateData.documents)
            ? templateData.documents
            : (project.documents as unknown[]) || []
        ) as Array<Record<string, unknown>>;

        form.reset({
          ...defaultProjectFormValues,
          // keep current customer selection
          customer_id: resolvedCustomerId,

          assign_operatives: Array.isArray(templateData.operatives)
            ? templateData.operatives.map(id => Number(id))
            : Array.isArray(project.operatives)
              ? project.operatives.map((op: { user_id?: number }) => Number(op.user_id))
              : [],
          template_id: String(tpl.id),
          title: typeof project.title === "string" ? project.title : "",
          description: typeof project.description === "string" ? project.description : "",
          status: (typeof project.status === "string" ? project.status : null) || "pending",
          priority: (typeof project.priority === "string" ? project.priority : null) || "low",
          start_date:
            project.start_date != null && String(project.start_date).length > 0
              ? dayjs(String(project.start_date)).format("YYYY-MM-DD")
              : "",
          end_date:
            project.end_date != null && String(project.end_date).length > 0
              ? dayjs(String(project.end_date)).format("YYYY-MM-DD")
              : "",
          notes: notesArray[0]?.note || "",
          address: addresses.length
            ? addresses.map(a => ({
                address_type: String(a.address_type ?? "primary") as ProjectAddressType,
                postcode: String(a.postcode ?? ""),
                address_line1: String(a.address_line1 ?? ""),
                address_line2: String(a.address_line2 ?? ""),
                city: String(a.city ?? ""),
                country: String(a.country ?? ""),
                is_default: Boolean(a.is_default),
              }))
            : defaultProjectFormValues.address,
          key_contacts: keyContacts.length
            ? keyContacts.map(c => ({
                type: String(c.type ?? "phone_number"),
                number: String(c.number ?? ""),
              }))
            : defaultProjectFormValues.key_contacts,
          save_as_template: false,
        } as ProjectFormValues);

        const templateDocuments: UploadedDocument[] = documentsArray
          .map(doc => {
            const fileName =
              typeof doc.file_name === "string"
                ? doc.file_name
                : typeof doc.name === "string"
                  ? doc.name
                  : "";
            const fileUrl = typeof doc.file_url === "string" ? doc.file_url : "";
            if (!fileName || !fileUrl) return null;

            return {
              id: String(doc.id ?? fileName),
              name: fileName,
              size: 0,
              type: typeof doc.type === "string" ? doc.type : "plan",
              url: fileUrl,
              file: new File([], fileName),
              status: "completed",
              progress: 100,
            } satisfies UploadedDocument;
          })
          .filter(Boolean) as UploadedDocument[];

        // Set documents from template (instead of clearing)
        setDocuments(templateDocuments);
        setAppliedTemplateId(String(watchTemplateId));
      } catch (error: unknown) {
        const message = getErrorMessage(error, "Could not apply project template.");
        toast({
          title: "Error",
          description: message,
          variant: "destructive",
        });
      } finally {
        setLoadingTemplateApply(false);
      }
    };

    applyTemplate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- defaultProjectFormValues is a fresh object each render; stable fields used inside effect
  }, [watchTemplateId, mode, form, appliedTemplateId]);

  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        setLoadingTemplates(true);
        const res = await getTemplates({ module: "project" });
        setTemplates(res.data ?? []);
      } catch (error: unknown) {
      } finally {
        setLoadingTemplates(false);
      }
    };

    if (isOpen) {
      fetchTemplates();
    }
  }, [isOpen]);

  useEffect(() => {
    if (tenantLoading) return;
    if (tenantUsers.length !== 1) return;

    const singleUser = tenantUsers[0];
    if (!singleUser?.is_active) return;

    const singleUserId = Number(singleUser.id);
    if (!singleUserId) return;

    const currentOperatives = form.getValues("assign_operatives") || [];
    if (currentOperatives.length === 0) {
      form.setValue("assign_operatives", [singleUserId], {
        shouldDirty: true,
        shouldTouch: true,
      });
    }
  }, [tenantLoading, tenantUsers, form]);

  //  Addresses dynamic
  const {
    fields: addressFields,
    append: appendAddress,
    remove: removeAddress,
  } = useFieldArray({
    control: form.control,
    name: "address",
  });

  // Contacts dynamic
  const {
    fields: contactFields,
    append: appendContact,
    remove: removeContact,
  } = useFieldArray({
    control: form.control,
    name: "key_contacts",
  });

  useEffect(() => {
    if ((mode === "edit" || mode === "duplicate") && projectData) {
      form.reset({
        ...defaultProjectFormValues,
        template_id: projectData.template_id != null ? String(projectData.template_id) : "",
        title: projectData.title ?? "",
        description: projectData.description ?? "",
        customer_id: projectData.customer_id != null ? String(projectData.customer_id) : "",
        status: (projectData.status as ProjectFormValues["status"]) || "pending",
        priority: (projectData.priority as ProjectFormValues["priority"]) || "low",
        start_date: projectData.start_date
          ? dayjs(String(projectData.start_date)).format("YYYY-MM-DD")
          : "",
        end_date: projectData.end_date
          ? dayjs(String(projectData.end_date)).format("YYYY-MM-DD")
          : "",
        notes: (projectData.notes?.[0] as unknown as { note?: string } | undefined)?.note || "",
        assign_operatives: Array.isArray(projectData.operatives)
          ? projectData.operatives.map(o => Number(o.user_id)).filter(n => !Number.isNaN(n))
          : [],
        address:
          Array.isArray(projectData.addresses) && projectData.addresses.length
            ? projectData.addresses.map(a => ({
                address_type: String(a.address_type ?? "primary") as ProjectAddressType,
                postcode: String(a.postcode ?? ""),
                address_line1: String(a.address_line1 ?? ""),
                address_line2: String(a.address_line2 ?? ""),
                city: String(a.city ?? ""),
                country: String(a.country ?? ""),
                is_default: Boolean(a.is_default),
              }))
            : defaultProjectFormValues.address,
        key_contacts:
          Array.isArray(projectData.key_contacts) && projectData.key_contacts.length
            ? projectData.key_contacts.map(c => ({
                type: String(c.type ?? "phone_number"),
                number: String(c.number ?? ""),
              }))
            : defaultProjectFormValues.key_contacts,
        save_as_template: Boolean(projectData.save_as_template),
      } as ProjectFormValues);
      // Store all existing notes for payload
      setExistingNotes((projectData.notes || []) as Array<{ note: string }>);
      const initialDocs: UploadedDocument[] = (projectData.documents ?? []).map(doc => ({
        id: String(doc.id ?? doc.file_name),
        name: doc.file_name,
        size: 0,
        type: doc.type || "plan",
        url: doc.file_url,
        file: new File([], doc.file_name),
        status: "completed",
      }));
      setDocuments(initialDocs);
      setTemplateCustomerFallback(null);
    } else {
      // Reset for "add" mode
      form.reset(defaultProjectFormValues);
      setDocuments([]);
      setExistingNotes([]);
      setTemplateCustomerFallback(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- defaultProjectFormValues is a fresh object each render
  }, [mode, projectData, form]);

  useEffect(() => {
    if (!latestedCustomerAdded) return;
    setCustomer(prev => [latestedCustomerAdded.data, ...prev]);
    setTimeout(() => {
      form.setValue("customer_id", latestedCustomerAdded?.data?.id?.toString() ?? "");
    }, 50);
  }, [latestedCustomerAdded, form]);

  useEffect(() => {
    setCustomer(customers || []);
  }, [customers]);

  useEffect(() => {
    if (!shouldMountRecordsTable) return;
    if (!pendingFabAction.current) return;

    const intervalId = window.setInterval(() => {
      if (recordsTableRef.current && pendingFabAction.current) {
        const typeToTrigger = pendingFabAction.current;
        pendingFabAction.current = null;
        recordsTableRef.current.triggerAdd(typeToTrigger);
        window.clearInterval(intervalId);
      }
    }, 50);

    return () => window.clearInterval(intervalId);
  }, [shouldMountRecordsTable]);

  const handleSubmit = async (values: ProjectFormValues) => {
    const payload = {
      ...(mode === "edit" && projectData?.id && { id: projectData.id }),
      ...values,
      customer_id: Number(values.customer_id),
      template_id: values.template_id ? Number(values.template_id) : undefined,
      key_contacts: values.key_contacts.filter(contact => contact.number?.trim() !== ""),
      documents: documents
        .filter(doc => doc.status === "completed" && doc.url)
        .map(doc => ({
          file_name: doc.name,
          file_url: doc.url!,
          type: "plan",
        })),
      notes: (() => {
        if (mode === "edit" && existingNotes.length > 0) {
          // Update first note with field value, preserve id and other fields
          const updatedNotes = [...existingNotes];
          if (values.notes?.trim()) {
            updatedNotes[0] = { ...existingNotes[0], note: values.notes.trim() };
          } else {
            // If field is empty, remove first note but keep others
            updatedNotes.shift();
          }
          return updatedNotes;
        }
        // For add mode or no existing notes, send new note if provided
        return values.notes?.trim() ? [{ note: values.notes.trim() }] : [];
      })(),
    };
    await onSubmit(payload as unknown as ProjectFormValues & Record<string, unknown>);
    setDocuments([]);
  };

  const onInvalid = (_errors: FieldErrors<ProjectFormValues>) => {
    setTimeout(() => {
      const firstErrorElement = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (firstErrorElement) {
        firstErrorElement.focus();
        firstErrorElement.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
    }, 0);
  };

  const getDialogTitle = () => {
    switch (mode) {
      case "add":
        return "Create New Project";
      case "edit":
        return "Edit Project";
      case "duplicate":
        return "Duplicate Project";
    }
  };

  const getDialogDescription = () => {
    switch (mode) {
      case "add":
        return "Fill in the details to create a new project.";
      case "edit":
        return "Update the project details.";
      case "duplicate":
        return "Modify the details and save as a new project.";
    }
  };

  const isDirty = form.formState.isDirty;
  const handleClose = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
      form.reset(defaultProjectFormValues);
      setDocuments([]);
      setExistingNotes([]);
    }
  };
  const handleConfirmDiscard = () => {
    setShowDiscardConfirm(false);
    form.reset(defaultProjectFormValues);
    setDocuments([]);
    setExistingNotes([]);
    onClose();
    const url = pendingNavigateRef.current;
    pendingNavigateRef.current = null;
    if (url) router.push(url);
  };

  useEffect(() => {
    if (!unsaved || !isOpen) return;
    unsaved.registerNavigationHandler(url => {
      pendingNavigateRef.current = url;
      setShowDiscardConfirm(true);
    });
    return () => {
      unsaved.registerNavigationHandler(null);
      unsaved.setHasUnsavedChanges(false);
    };
  }, [unsaved, isOpen]);

  useEffect(() => {
    if (isOpen && isDirty) unsaved?.setHasUnsavedChanges(true);
  }, [unsaved, isOpen, isDirty]);

  const { fetchLookupAddress, fetchAddressDetails } = useCommonStore();

  type LookupSuggestion = { url: string; address?: string };
  const [lookupResults, setLookupResults] = useState<Record<number, LookupSuggestion[]>>({});
  const [loadingLookup, setLoadingLookup] = useState<Record<number, boolean>>({});

  const suggestionRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      Object.entries(suggestionRefs.current).forEach(([idx, el]) => {
        if (el && !el.contains(event.target as Node)) {
          setLookupResults(prev => ({ ...prev, [Number(idx)]: [] }));
        }
      });
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleLookup = async (index: number, postcode: string) => {
    if (!postcode) return;
    setLoadingLookup(prev => ({ ...prev, [index]: true }));
    try {
      const res = await fetchLookupAddress(postcode);
      const suggestions = res.suggestions || [];

      // Clear validation errors for this field
      form.clearErrors(`address.${index}.postcode`);
      setLookupResults(prev => ({ ...prev, [index]: suggestions }));

      // Show toast if no suggestions found
      if (suggestions.length === 0) {
        toast({
          title: "No results",
          description: "No addresses found for this postcode",
          variant: "destructive",
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong";

      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
      setLookupResults(prev => ({ ...prev, [index]: [] }));
    } finally {
      setLoadingLookup(prev => ({ ...prev, [index]: false }));
    }
  };

  const handleSelectSuggestion = async (index: number, url: string) => {
    try {
      const res = await fetchAddressDetails(url);
      const addr = res.address;
      form.setValue(`address.${index}.address_line1`, addr.line1 || "");
      form.setValue(`address.${index}.address_line2`, addr.line2 || "");
      form.setValue(`address.${index}.city`, addr.town || "");
      form.setValue(`address.${index}.country`, addr.country || "United Kingdom");
      form.setValue(`address.${index}.postcode`, addr.postcode || "");
      setLookupResults(prev => ({ ...prev, [index]: [] }));
    } catch (error) {}
  };

  const handleStatusChange = (value: "pending" | "in_progress" | "completed" | "cancelled") => {
    if (value === "completed") {
      setPendingStatus(value);
      setConfirmOpen(true);
      return;
    }
    form.setValue("status", value, { shouldValidate: true, shouldDirty: true });
  };

  const handleConfirmComplete = () => {
    form.setValue("status", pendingStatus, { shouldValidate: true, shouldDirty: true });
    setConfirmOpen(false);
  };

  const handleFABAddClick = (type: string) => {
    if (recordsTableRef.current) {
      recordsTableRef.current.triggerAdd(type);
      return;
    }
    pendingFabAction.current = type;
    setShouldMountRecordsTable(true);
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={handleClose} isLoading={isSubmitting}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto popup-background">
          <DialogHeader>
            <DialogTitle>{getDialogTitle()}</DialogTitle>
            <DialogDescription>{getDialogDescription()}</DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit, onInvalid)}
              className="space-y-6 py-4 labeloverlay-form"
            >
              <div className="flex-wrap justify-between flex w-full gap-4">
                {/* Template */}
                <FormField
                  control={form.control}
                  name="template_id"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">Template</FormLabel>
                      <Select
                        onValueChange={v => {
                          if (v === "__none__") {
                            field.onChange("");
                            form.reset({ ...defaultProjectFormValues, template_id: "" });
                            setDocuments([]);
                          } else {
                            field.onChange(v);
                          }
                        }}
                        value={field.value && field.value !== "" ? field.value : "__none__"}
                        disabled={
                          templates.length === 0 ||
                          (mode !== "edit" && Boolean(watchSaveAsTemplate))
                        }
                      >
                        <FormControl>
                          <SelectTrigger isLoading={loadingTemplates || loadingTemplateApply}>
                            <SelectValue placeholder="Select Template" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__none__">Select Template</SelectItem>
                          {templates.map(template => (
                            <SelectItem key={template.id} value={String(template.id)}>
                              {template.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Project Title */}
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">
                        Project Title <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Project Title" maxLength={100} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Save as Template - hidden per product request
                <FormField
                  control={form.control}
                  name="save_as_template"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value ?? false}
                          onCheckedChange={field.onChange}
                          disabled={Boolean(watchTemplateId)}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel className="overlay-label font-normal cursor-pointer">
                          Save as Template
                        </FormLabel>
                      </div>
                    </FormItem>
                  )}
                /> */}

                {/* Customer */}
                <FormField
                  control={form.control}
                  name="customer_id"
                  render={({ field }) => {
                    return (
                      <FormItem className="overlay-block width-100">
                        <FormLabel className="overlay-label">
                          Customer <span className="text-red-500">*</span>
                        </FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={String(field.value)}
                          // Don't disable - allow user to change if needed
                        >
                          <FormControl>
                            <SelectTrigger isLoading={customerLoading}>
                              <SelectValue placeholder="Select a Customer" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent enableSearch={true} value={String(field.value)}>
                            {/* Add Customer Button */}
                            <div className="sticky top-0 z-10 bg-white px-3 py-3">
                              <button
                                type="button"
                                onMouseDown={e => {
                                  e.preventDefault(); // ⬅ keep dropdown open
                                  e.stopPropagation();
                                  handleFABAddClick("customer");
                                }}
                                className="
                                  flex w-full items-center justify-center gap-2
                                  rounded-md bg-orange-500 px-4 py-2
                                  text-sm font-semibold text-white
                                  hover:bg-orange-600
                                  focus:outline-none focus:ring-2 focus:ring-orange-400
                                "
                              >
                                <span className="text-lg leading-none">+</span>
                                Add Customer
                              </button>
                            </div>
                            <div className="overflow-auto">
                              {(() => {
                                const selectedId = String(field.value || "");
                                const exists =
                                  !selectedId ||
                                  (customersData ?? []).some(c => String(c.id) === selectedId);
                                const fallback =
                                  !exists &&
                                  templateCustomerFallback?.customerId &&
                                  templateCustomerFallback.customerId === selectedId
                                    ? [
                                        {
                                          id: Number(templateCustomerFallback.customerId),
                                          name: templateCustomerFallback.customerName || "Customer",
                                        },
                                      ]
                                    : [];
                                return [...fallback, ...(customersData ?? [])];
                              })().map((customer: { id?: number; name: string }) => (
                                <SelectItem key={customer.id} value={String(customer.id)}>
                                  {customer.name}
                                </SelectItem>
                              ))}
                            </div>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                {/* Start / End Date */}
                <div className="sm:flex justify-between w-full block">
                  <FormField
                    control={form.control}
                    name="start_date"
                    render={({ field }) => (
                      <FormItem className="overlay-block date-pikar sm:mb-0 mb-4">
                        <FormLabel className="overlay-label">Start Date</FormLabel>
                        <div className="relative">
                          <DatePicker
                            ref={startDateRef}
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
                            onClick={() => startDateRef.current?.setOpen(true)}
                            className="absolute inset-y-0 right-0 flex items-center pr-3 cal-icon"
                          >
                            <Calendar className="h-4 w-4 text-gray-400 pointer-events-none" />
                          </button>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="end_date"
                    render={({ field }) => (
                      <FormItem className="overlay-block date-pikar">
                        <FormLabel className="overlay-label">End Date</FormLabel>
                        <div className="relative">
                          <DatePicker
                            ref={endDateRef}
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
                            onClick={() => endDateRef.current?.setOpen(true)}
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

                {/* Status / Priority */}

                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">
                        Status <span className="text-red-500">*</span>
                      </FormLabel>
                      <Select
                        onValueChange={(
                          val: "pending" | "in_progress" | "completed" | "cancelled"
                        ) => handleStatusChange(val)}
                        value={field.value}
                        disabled={mode === "add"}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select Status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                          <SelectItem value="cancelled">Cancelled</SelectItem>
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
                      <FormLabel className="overlay-label">
                        Priority <span className="text-red-500">*</span>
                      </FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                        defaultValue={field.value}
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

                {/* Assign Operatives */}
                <FormField
                  control={form.control}
                  name="assign_operatives"
                  render={({ field }) => (
                    <FormItem className="overlay-block width-100">
                      <FormLabel className="overlay-label">Assign Operatives</FormLabel>
                      <FormControl>
                        <MultiSelect
                          options={tenantUsers.map(user => ({
                            value: Number(user.id),
                            label: user.name,
                          }))}
                          value={Array.isArray(field.value) ? field.value : []}
                          onChange={field.onChange}
                          placeholder="Select Operatives"
                          isLoading={tenantLoading}
                          enableSearch={true}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Project Description */}
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem className="overlay-block width-100">
                      <FormLabel className="overlay-label">Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Describe the project details..."
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Address Section */}
                <div className="w-full">
                  {/* Section Header */}
                  <div className="flex justify-between items-center">
                    <div className="text-md font-semibold flex items-center gap-2">
                      <MapPin className="h-5 w-5 text-[#6963FF]" />
                      <h3 className="text-lg font-semibold">Address</h3>
                    </div>
                    <Button
                      type="button"
                      variant="link"
                      className="text-[#242424]"
                      onClick={() => {
                        if (addressFields.length >= 10) {
                          toast({
                            title: "Maximum addresses reached",
                            description: "You can only add up to 10 addresses.",
                            variant: "destructive",
                          });
                          return;
                        }

                        // First address always defaults to "primary"
                        if (addressFields.length === 0) {
                          appendAddress({
                            address_type: "primary",
                            postcode: "",
                            address_line1: "",
                            address_line2: "",
                            city: "",
                            country: "United Kingdom",
                            is_default: true,
                          });
                          return;
                        }

                        // Second and subsequent addresses - no default selection
                        appendAddress({
                          address_type: "other",
                          postcode: "",
                          address_line1: "",
                          address_line2: "",
                          city: "",
                          country: "United Kingdom",
                          is_default: false,
                        });
                      }}
                    >
                      + Add Address
                    </Button>
                  </div>

                  {/* Address Cards */}
                  {addressFields.map((item, index) => {
                    const isDefault = form.watch(`address.${index}.is_default`);

                    return (
                      <Card key={item.id} className="relative mt-4">
                        {/* Card Header */}
                        <CardHeader className="pb-3">
                          <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2">
                              {ADDRESS_ICONS[
                                form.watch(`address.${index}.address_type`) ?? "other"
                              ] || <MapPin className="h-5 w-5 text-[#6963FF]" />}
                              <h4 className="font-semibold">
                                {ADDRESS_LABELS[
                                  form.watch(`address.${index}.address_type`) ?? "other"
                                ] || "Secondary Address"}
                              </h4>

                              <Button
                                type="button"
                                variant={isDefault ? "default" : "outline"}
                                size="sm"
                                onClick={() => {
                                  // Ensure only one default
                                  const addresses = form.getValues("address") ?? [];
                                  const updated = addressFields.map((_, i) => {
                                    const addr = addresses[i];
                                    const address_type = (addr?.address_type ??
                                      "primary") as ProjectAddressType;
                                    return {
                                      address_type,
                                      postcode: addr?.postcode ?? "",
                                      address_line1: addr?.address_line1 ?? "",
                                      address_line2: addr?.address_line2,
                                      city: addr?.city ?? "",
                                      country: addr?.country ?? "",
                                      is_default: i === index,
                                    };
                                  });
                                  form.setValue(
                                    "address",
                                    updated as NonNullable<ProjectFormValues["address"]>,
                                    {
                                      shouldDirty: true,
                                      shouldValidate: true,
                                    }
                                  );
                                }}
                                className={`px-3 py-1 h-6 text-xs font-medium rounded-md ${
                                  isDefault
                                    ? "bg-[#4F46E5] text-white hover:bg-[#4F46E5]"
                                    : "bg-gray-100 text-[#4F46E5] hover:bg-[#4F46E5] hover:text-white"
                                }`}
                              >
                                {isDefault ? "Default" : "Set as Default"}
                              </Button>
                            </div>

                            {addressFields.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeAddress(index)}
                              >
                                <Minus className="h-5 w-5" />
                              </Button>
                            )}
                          </div>
                        </CardHeader>

                        {/* Card Content */}
                        <CardContent className="space-y-3">
                          {/* Select From Project Address */}
                          <div className="overlay-block width-100">
                            <FormLabel className="overlay-label">
                              Select From Project Address
                            </FormLabel>
                            <Select
                              value={selectedProjectAddressIds[index] ?? ""}
                              onValueChange={value => {
                                const selected = projectAddresses.find(
                                  addr => String(addr.id) === value
                                );
                                if (!selected) return;

                                setSelectedProjectAddressIds(prev => ({ ...prev, [index]: value }));

                                const safeType: ProjectAddressType =
                                  (selected.address_type as ProjectAddressType) || "other";

                                form.setValue(`address.${index}.address_type`, safeType, {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                });

                                // Only overwrite individual fields when the selected value is non-empty
                                if (selected.postcode && selected.postcode.trim() !== "") {
                                  form.setValue(`address.${index}.postcode`, selected.postcode, {
                                    shouldDirty: true,
                                    shouldValidate: true,
                                  });
                                }
                                if (
                                  selected.address_line1 &&
                                  selected.address_line1.trim() !== ""
                                ) {
                                  form.setValue(
                                    `address.${index}.address_line1`,
                                    selected.address_line1,
                                    { shouldDirty: true, shouldValidate: true }
                                  );
                                }
                                if (
                                  selected.address_line2 &&
                                  selected.address_line2.trim() !== ""
                                ) {
                                  form.setValue(
                                    `address.${index}.address_line2`,
                                    selected.address_line2,
                                    { shouldDirty: true, shouldValidate: true }
                                  );
                                }
                                if (selected.city && selected.city.trim() !== "") {
                                  form.setValue(`address.${index}.city`, selected.city, {
                                    shouldDirty: true,
                                    shouldValidate: true,
                                  });
                                }
                                if (selected.country && selected.country.trim() !== "") {
                                  form.setValue(`address.${index}.country`, selected.country, {
                                    shouldDirty: true,
                                    shouldValidate: true,
                                  });
                                }
                              }}
                              disabled={loadingProjectAddresses}
                            >
                              <FormControl>
                                <SelectTrigger isLoading={loadingProjectAddresses}>
                                  <SelectValue placeholder="Select" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent enableSearch={true}>
                                {projectAddresses.length > 0 ? (
                                  projectAddresses.map(addr => (
                                    <SelectItem key={addr.id} value={String(addr.id)}>
                                      {[addr.address_line1, addr.city, addr.postcode]
                                        .filter(Boolean)
                                        .join(",")}
                                    </SelectItem>
                                  ))
                                ) : (
                                  <SelectItem value="no-addresses" disabled>
                                    No project addresses available
                                  </SelectItem>
                                )}
                              </SelectContent>
                            </Select>
                          </div>

                          {/* Address Type */}
                          <FormField
                            control={form.control}
                            name={`address.${index}.address_type`}
                            render={({ field }) => {
                              // Get all address types used by other addresses (excluding current)
                              const allAddresses = form.watch("address") || [];
                              const usedTypes =
                                allAddresses
                                  .map((addr, i: number) =>
                                    i !== index ? addr?.address_type : null
                                  )
                                  .filter((type: string | null) => type !== null && type !== "") ||
                                [];

                              // Filter out used types, but always include the current address's type
                              const allTypes = [
                                "primary",
                                "billing",
                                "workplace",
                                "home",
                                "temporary",
                                "site_location",
                                "shipping",
                                "legal_registered",
                                "head_office",
                                "branch_office",
                                "other",
                              ];
                              const usedTypeStrings = usedTypes as string[];
                              const availableTypes = allTypes.filter(
                                type =>
                                  !usedTypeStrings.includes(type) ||
                                  type === String(field.value ?? "")
                              );

                              return (
                                <FormItem className="overlay-block width-100">
                                  <FormLabel className="overlay-label">
                                    Address Type <span className="text-red-500">*</span>
                                  </FormLabel>
                                  <FormControl>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                      <SelectTrigger>
                                        <SelectValue placeholder="Select address type" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {availableTypes.map(type => (
                                          <SelectItem key={type} value={type}>
                                            {type
                                              .replaceAll("_", " ")
                                              .replace(/\b\w/g, c => c.toUpperCase())}{" "}
                                            Address
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              );
                            }}
                          />

                          {/* Postcode + Lookup + Suggestions */}
                          <div className="relative flex flex-col gap-2">
                            <FormField
                              control={form.control}
                              name={`address.${index}.postcode`}
                              render={({ field, fieldState }) => (
                                <FormItem className="width-100">
                                  <FormLabel>
                                    Postcode <span className="text-red-500">*</span>
                                  </FormLabel>

                                  <div className="flex gap-2">
                                    <FormControl className="flex-1">
                                      <Input placeholder="e.g., BL1 3AD" {...field} />
                                    </FormControl>

                                    <Button
                                      type="button"
                                      className="bg-orange-500 hover:bg-orange-600 text-white"
                                      onClick={() => handleLookup(index, field.value || "")}
                                      loading={loadingLookup[index]}
                                      disabled={
                                        loadingLookup[index] ||
                                        !!fieldState.error ||
                                        !field.value?.trim()
                                      }
                                    >
                                      Lookup
                                    </Button>
                                  </div>

                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* Suggestions or message */}
                            {lookupResults[index]?.length > 0 && (
                              <div
                                ref={el => {
                                  suggestionRefs.current[index] = el;
                                }}
                                className="absolute top-full left-0 z-50 w-full max-h-60 overflow-auto rounded-md border bg-popover text-popover-foreground shadow-md mt-1"
                              >
                                {lookupResults[index].map(sugg => (
                                  <div
                                    key={sugg.url}
                                    onMouseDown={() => handleSelectSuggestion(index, sugg.url)}
                                    onClick={() => handleSelectSuggestion(index, sugg.url)}
                                    className={cn(
                                      "relative flex cursor-pointer select-none items-center py-2 pl-8 pr-8 text-sm rounded-md w-full",
                                      "hover:bg-accent hover:text-accent-foreground"
                                    )}
                                  >
                                    <span className="truncate">{sugg.address}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Address Line 1 */}
                          <FormField
                            control={form.control}
                            name={`address.${index}.address_line1`}
                            render={({ field }) => (
                              <FormItem className="overlay-block width-100">
                                <FormLabel className="overlay-label">
                                  Address Line 1 <span className="text-red-500">*</span>
                                </FormLabel>
                                <FormControl>
                                  <Input placeholder="e.g., 123 High Street" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          {/* Address Line 2 */}
                          <FormField
                            control={form.control}
                            name={`address.${index}.address_line2`}
                            render={({ field }) => (
                              <FormItem className="overlay-block width-100">
                                <FormLabel className="overlay-label">Address Line 2</FormLabel>
                                <FormControl>
                                  <Input placeholder="e.g., Apt 4B" {...field} />
                                </FormControl>
                              </FormItem>
                            )}
                          />

                          {/* City */}
                          <FormField
                            control={form.control}
                            name={`address.${index}.city`}
                            render={({ field }) => (
                              <FormItem className="overlay-block width-100">
                                <FormLabel className="overlay-label">
                                  City <span className="text-red-500">*</span>
                                </FormLabel>
                                <FormControl>
                                  <Input placeholder="e.g., London" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          {/* Country */}
                          <FormField
                            control={form.control}
                            name={`address.${index}.country`}
                            render={({ field }) => (
                              <FormItem className="overlay-block width-100">
                                <FormLabel className="overlay-label">
                                  Country <span className="text-red-500">*</span>
                                </FormLabel>
                                <FormControl>
                                  <Input placeholder="United Kingdom" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {/* Notes */}
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem className="overlay-block width-100">
                      <FormLabel className="overlay-label">Notes</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Enter notes..."
                          rows={4}
                          className="resize-none border-input rounded-md bg-[#F9FAFB]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Document Upload */}
                <div className="w-full">
                  <DocumentUpload
                    documents={documents}
                    onDocumentsChange={setDocuments}
                    maxFiles={10}
                    // maxFileSize={100}
                    onUploadStateChange={setIsUploading}
                    folder="project"
                  />
                </div>

                {/* Key Contacts Section */}
                <div className="w-full">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold">Key Contacts</h3>
                    <Button
                      type="button"
                      variant="link"
                      className="text-[#242424]"
                      onClick={() => {
                        if (contactFields.length >= 10) {
                          toast({
                            title: "Maximum contacts reached",
                            description: "You can only add up to 10 contacts.",
                            variant: "destructive",
                          });
                          return;
                        }
                        appendContact({ type: "other_number", number: "" });
                      }}
                    >
                      + Add more contacts
                    </Button>
                  </div>

                  {contactFields.map((item, index) => (
                    <div key={item.id} className="flex items-end gap-2 mt-2">
                      <FormField
                        control={form.control}
                        name={`key_contacts.${index}.number`}
                        render={({ field }) => (
                          <FormItem className="overlay-block width-100">
                            <FormLabel className="overlay-label">
                              {form.watch(`key_contacts.${index}.type`) === "phone_number" ? (
                                <>
                                  Phone Number <span className="text-red-500">*</span>
                                </>
                              ) : (
                                "Other Number"
                              )}
                            </FormLabel>
                            <FormControl>
                              <Input placeholder="+447123456789" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      {form.watch(`key_contacts.${index}.type`) === "other_number" && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeContact(index)}
                        >
                          <X className="h-5 w-5" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <DialogFooter className="popup-footer-button w-full m-0 mt-4 ">
                  <Button type="button" variant="outline" onClick={handleClose}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={isSubmitting}
                    disabled={isSubmitting || isUploading}
                  >
                    {mode === "add" || mode === "duplicate" ? "Save Project" : "Update Project"}
                  </Button>
                </DialogFooter>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      <ConfirmationModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmComplete}
        title="Confirm Completion"
        message="Are you sure? All associated milestones, tasks, and visits will be marked as completed."
        confirmText="Mark Completed"
        cancelText="Cancel"
      />
      <ConfirmationModal
        isOpen={showDiscardConfirm}
        title="Unsaved Changes"
        message="Discard changes? Are you sure you want to cancel?"
        onClose={() => {
          setShowDiscardConfirm(false);
          pendingNavigateRef.current = null;
        }}
        onConfirm={handleConfirmDiscard}
        confirmText="Yes, discard"
        cancelText="Cancel"
      />
      {shouldMountRecordsTable && (
        <div className="hidden">
          <RecordsTable ref={recordsTableRef} />
        </div>
      )}
    </>
  );
}
