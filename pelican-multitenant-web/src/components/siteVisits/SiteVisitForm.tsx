"use client";

import "react-datepicker/dist/react-datepicker.css";

import {
  Briefcase,
  Building,
  Building2,
  Calendar,
  Clock,
  Globe,
  Home,
  MapPin,
  MapPinHouse,
  Minus,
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
import { VisitFormValues, visitFormSchema } from "@/schemas/siteVisitValidation";
import {
  cn,
  convertToDatePickerFormat,
  convertToPlaceholderFormat,
  getErrorMessage,
} from "@/lib/utils";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmationModal } from "../ui/confirm-modal";
import DatePicker from "react-datepicker";
import { Input } from "@/components/ui/input";
import { MultiSelect } from "../ui/multi-select";
import type { Project } from "@/types/projectTypes";
import type { SiteVisit, SiteVisitAddress, SiteVisitAttachment } from "@/types/siteVisitTypes";
import { Textarea } from "../ui/textarea";
import dayjs from "dayjs";
import { getProjectMilestones } from "@/services/projectService";
import { getTasks } from "@/services/taskService";
import { toast } from "@/hooks/use-toast";
import { getTemplates, getTemplateById } from "@/services/commonService";
import type { Template } from "@/types/commonTypes";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { useCommonStore } from "@/store/commonStore";
import { useCustomerStore } from "@/store/useCustomerStore";
import { useProjectStore } from "@/store/useProjectStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useTenantUserStore } from "@/store/useTenantUserStore";
import { zodResolver } from "@hookform/resolvers/zod";
import { getVisitAddresses } from "@/services/siteVisitService";

interface SiteVisitFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: VisitFormValues) => void;
  projectId?: number;
  initialData?: SiteVisit | null;
  isSubmitting: boolean;
  context?: "project" | "visit";
  eventDate?: Date | null;
  /** When true, block Radix from closing this dialog for outside pointer / escape (e.g. custom overlay on top). */
  preventInteractDismiss?: boolean;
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

type _VisitAddress = {
  id: number;
  visit_id?: number;
  project_id?: number;
  address_type?: string;
  postcode?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  country?: string;
  is_default?: boolean;
};

type VisitAddressType = VisitFormValues["address"] extends (infer A)[]
  ? A extends { address_type: infer T }
    ? T
    : never
  : never;

type MilestoneListItem = { id: number; title: string };
type TaskListItem = {
  id: number;
  title: string;
  start_date?: string | null;
  start_time?: string | null;
  due_date?: string | null;
  due_time?: string | null;
};
type LookupSuggestion = { url: string; address?: string };
type VisitAttachmentInput = SiteVisitAttachment & { file_size?: number; type?: string };
type TemplateRecord = Record<string, unknown>;
type TemplateWithVisit = TemplateRecord & {
  visit?: TemplateRecord;
  template_id?: number;
  id?: number;
};
type VisitTemplatePayload = {
  title?: string;
  description?: string;
  customer?: { id?: number; name?: string };
  project?: { id?: number; title?: string; name?: string };
  milestone?: { id?: number; title?: string };
  date?: string;
  time?: string;
  end_date?: string;
  end_time?: string;
  status?: string;
  is_follow_up_required?: boolean;
  notification_send?: boolean;
  notes?: string;
  operatives?: Array<{ id: number }>;
  tasks?: Array<{ id: number; title?: string }>;
  attachments?: Array<{ file_name: string; file_url: string }>;
  addresses?: Array<{
    address_type?: string;
    postcode?: string;
    address_line1?: string;
    address_line2?: string;
    city?: string;
    country?: string;
    is_default?: boolean;
  }>;
};
type TasksApiResponse = { data?: TaskListItem[] };

export default function SiteVisitForm({
  isOpen,
  onClose,
  onSubmit,
  projectId,
  initialData,
  isSubmitting,
  context,
  eventDate = null,
  preventInteractDismiss = false,
}: SiteVisitFormProps) {
  const dateFormat = useSettingsStore(state => state.dateFormat);
  const datePickerFormat = convertToDatePickerFormat(dateFormat);
  const { tenantUsers, fetchTenantUsers, loading: tenantLoading } = useTenantUserStore();
  const { project } = useProjectStore();
  const { customers, fetchCustomersWithProjects, loading: customerLoading } = useCustomerStore();
  const [milestones, setMilestones] = useState<MilestoneListItem[]>([]);
  const [milestonesLoading, setMilestonesLoading] = useState(false);
  const [projectTasks, setProjectTasks] = useState<TaskListItem[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const pendingNavigateRef = useRef<string | null>(null);
  const pendingPayloadRef = useRef<unknown>(null);
  const unsaved = useUnsavedChanges();
  const [visitAddresses, setVisitAddresses] = useState<SiteVisitAddress[]>([]);
  const [loadingVisitAddresses, setLoadingVisitAddresses] = useState(false);
  const taskAutofilledDateTimeRef = useRef(false);
  const isApplyingTemplateRef = useRef(false);
  const [selectedAddressIds, setSelectedAddressIds] = useState<Record<number, string>>({});

  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const datePickerRef = useRef<DatePicker | null>(null);
  const endDatePickerRef = useRef<DatePicker | null>(null);
  const startTimeInputRef = useRef<HTMLInputElement | null>(null);
  const endTimeInputRef = useRef<HTMLInputElement | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [loadingTemplateApply, setLoadingTemplateApply] = useState(false);
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(null);
  const initialTemplateIdRef = useRef<string | null>(null);
  const [templateFallback, setTemplateFallback] = useState<{
    customerId?: string;
    customerName?: string;
    projectId?: string;
    projectTitle?: string;
  } | null>(null);
  const defaultvisitFormValues: VisitFormValues = {
    template_id: "",
    title: "",
    description: "",
    milestone_id: "",
    customer_id: context === "project" && project ? String(project.customer_id) : "",
    project_id: context === "project" && project ? String(project.id) : "",
    date: dayjs(eventDate ?? dayjs()).format("YYYY-MM-DD"),
    time: eventDate ? dayjs().format("HH:mm") : "",
    end_date: "",
    end_time: "",
    operative_id: [],
    task_ids: [],
    status: "pending",
    is_follow_up_required: false,
    notes: "",
    notification_send: false,
    save_as_template: false,
    address: [
      {
        address_type: "primary",
        postcode: "",
        address_line1: "",
        address_line2: "",
        city: "",
        country: "United Kingdom",
        is_default: true,
      },
    ],
    attachments: [],
  };

  const form = useForm<VisitFormValues>({
    resolver: zodResolver(
      visitFormSchema(initialData?.date ? { originalStartDate: initialData.date } : undefined)
    ),
    defaultValues: defaultvisitFormValues,
  });

  // Address dynamic fields
  const {
    fields: addressFields,
    append: appendAddress,
    remove: removeAddress,
  } = useFieldArray({
    control: form.control,
    name: "address",
  });
  const selectedProjectId = form.watch("project_id");
  const selectedCustomerId = form.watch("customer_id");
  const watchTemplateId = form.watch("template_id");
  const watchSaveAsTemplate = form.watch("save_as_template");

  const resetScheduleFieldsToDefaults = () => {
    form.setValue("date", defaultvisitFormValues.date, { shouldDirty: true, shouldTouch: true });
    form.setValue("time", defaultvisitFormValues.time, { shouldDirty: true, shouldTouch: true });
    form.setValue("end_date", "", { shouldDirty: true, shouldTouch: true });
    form.setValue("end_time", "", { shouldDirty: true, shouldTouch: true });
  };

  const resetAddressFields = (index: number) => {
    // Keep default-ish values but clear the actual address lines
    form.setValue(`address.${index}.address_type`, "primary" as VisitAddressType, {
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

  const fetchMilestones = async (projectId: number | string) => {
    try {
      setMilestonesLoading(true);
      const res = await getProjectMilestones(projectId);
      setMilestones(res.data || []);
    } catch (error) {
      setMilestones([]);
    } finally {
      setMilestonesLoading(false);
    }
  };

  useEffect(() => {
    fetchTenantUsers({ pagination_required: false });
  }, [fetchTenantUsers]);

  useEffect(() => {
    if (tenantLoading) return;
    if (tenantUsers.length !== 1) return;

    const singleUser = tenantUsers[0];
    if (!singleUser?.is_active) return;

    const singleUserId = Number(singleUser.id);
    if (!singleUserId) return;

    const currentOperatives = form.getValues("operative_id") || [];
    if (currentOperatives.length === 0) {
      form.setValue("operative_id", [singleUserId], {
        shouldDirty: true,
        shouldTouch: true,
      });
    }
  }, [tenantLoading, tenantUsers, form]);

  useEffect(() => {
    if (context === "visit") {
      fetchCustomersWithProjects();
    }
  }, [context, fetchCustomersWithProjects]);

  const fetchProjectTasks = useCallback(async (projectId: number | string) => {
    if (!projectId) {
      setProjectTasks([]);
      return;
    }

    try {
      setTasksLoading(true);
      const res = await getTasks({
        project_id: projectId,
        page: 1,
        pageSize: 1000,
      });
      // Normalize task IDs to numbers so MultiSelect can match selected `task_ids`.
      const raw = (res?.data || []) as TaskListItem[];
      setProjectTasks(
        raw
          .map(t => ({
            ...t,
            id: Number((t as unknown as { id?: unknown }).id),
          }))
          .filter(t => !Number.isNaN(t.id))
      );
    } catch (error) {
      setProjectTasks([]);
    } finally {
      setTasksLoading(false);
    }
  }, []);

  const resolvedProjectId = useMemo(() => {
    if (context === "project") {
      return projectId || project?.id || "";
    }
    return selectedProjectId || "";
  }, [context, projectId, project?.id, selectedProjectId]);

  useEffect(() => {
    if (context === "visit" && selectedProjectId) {
      fetchMilestones(Number(selectedProjectId));
    }

    if (context === "project" && projectId) {
      fetchMilestones(Number(projectId));
    }
  }, [selectedProjectId, context, projectId]);

  useEffect(() => {
    // VERY IMPORTANT
    if (isApplyingTemplateRef.current) {
      return;
    }

    if (!resolvedProjectId) {
      return;
    }

    fetchProjectTasks(resolvedProjectId);
  }, [resolvedProjectId, fetchProjectTasks]);

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        form.reset({
          template_id: initialData.template_id ? String(initialData.template_id) : "",
          title: initialData.title || "",
          description: initialData.description || "",
          milestone_id: initialData.milestone_id ? String(initialData.milestone_id) : "",
          project_id: initialData.project_id ? String(initialData.project_id) : "",
          customer_id: initialData.customer_id ? String(initialData.customer_id) : "",
          date: initialData.date || "",
          time: initialData.time || "",
          end_date: initialData.end_date || "",
          end_time: initialData.end_time || "",
          operative_id: initialData.operatives ? initialData.operatives.map(o => o.user_id) : [],
          task_ids: initialData.tasks ? initialData.tasks.map(t => t.id) : [],
          status: initialData.status || "",
          is_follow_up_required: initialData.is_follow_up_required || false,
          notes: initialData.notes || "",
          notification_send: initialData.notification_send || false,
          save_as_template: Boolean(
            (initialData as SiteVisit & { save_as_template?: boolean }).save_as_template
          ),
          address: initialData.addresses?.length
            ? initialData.addresses.map(a => ({
                address_type: (a.address_type || "primary") as VisitAddressType,
                postcode: a.postcode || "",
                address_line1: a.address_line1 || "",
                address_line2: a.address_line2 || "",
                city: a.city || "",
                country: a.country || "",
                is_default: Boolean((a as SiteVisitAddress & { is_default?: boolean }).is_default),
              }))
            : defaultvisitFormValues.address,
        });
        const initialDocs: UploadedDocument[] = (initialData.attachments ?? []).map(
          (att: VisitAttachmentInput) => ({
            id: att.file_name,
            name: att.file_name,
            size: att.file_size || 0,
            type: att.type ?? "plan",
            url: att.file_url,
            file: new File([], att.file_name),
            status: "completed",
            progress: 100,
          })
        );

        setDocuments(initialDocs);
      } else {
        form.reset(defaultvisitFormValues);
        setDocuments([]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- defaultvisitFormValues is a fresh object each render
  }, [isOpen, initialData?.id, form]);

  useEffect(() => {
    if (!isOpen) return;
    if (context !== "project") return;

    const fetchAddresses = async () => {
      try {
        setLoadingVisitAddresses(true);
        const projectIdForAddress = resolvedProjectId
          ? Number(resolvedProjectId)
          : projectId
            ? Number(projectId)
            : project?.id;

        const res = await getVisitAddresses(
          projectIdForAddress ? { projectId: projectIdForAddress } : undefined
        );
        setVisitAddresses(res?.data || []);
      } catch (error) {
      } finally {
        setLoadingVisitAddresses(false);
      }
    };

    fetchAddresses();
  }, [isOpen, context, resolvedProjectId, projectId, project?.id]);

  useEffect(() => {
    if (!isOpen) return;
    if (context === "project") return;

    const fetchAddresses = async () => {
      try {
        setLoadingVisitAddresses(true);
        const customerIdForAddress = selectedCustomerId ? Number(selectedCustomerId) : undefined;
        const res = await getVisitAddresses(
          customerIdForAddress ? { customerId: customerIdForAddress } : undefined
        );
        setVisitAddresses(res?.data || []);
      } catch (error) {
      } finally {
        setLoadingVisitAddresses(false);
      }
    };

    fetchAddresses();
  }, [isOpen, context, selectedCustomerId]);

  // If customer changes and previously selected address no longer exists (or is incomplete), reset selection + fields.
  useEffect(() => {
    if (!isOpen) return;
    if (loadingVisitAddresses) return;
    if (!visitAddresses) return;

    const addressCount = (form.getValues("address") ?? []).length;
    if (addressCount === 0) return;

    const hasAnySelected = Object.values(selectedAddressIds).some(Boolean);
    if (!hasAnySelected) return;

    const nextSelected: Record<number, string> = { ...selectedAddressIds };
    let didChange = false;

    for (let i = 0; i < addressCount; i++) {
      const selectedId = selectedAddressIds[i];
      if (!selectedId) continue;

      const selected = visitAddresses.find(addr => String(addr.id) === String(selectedId));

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

    if (didChange) setSelectedAddressIds(nextSelected);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when address dataset changes after customer switch
  }, [isOpen, loadingVisitAddresses, visitAddresses]);

  // Load templates for visit module when form opens
  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        setLoadingTemplates(true);
        const res = await getTemplates({ module: "visit" });
        setTemplates(res.data ?? []);
      } catch (error: unknown) {
        // Silently fail for template dropdown; don't toast
      } finally {
        setLoadingTemplates(false);
      }
    };

    if (isOpen) {
      fetchTemplates();
    }
  }, [isOpen]);

  // Reset applied template tracking when dialog closes or opens fresh
  useEffect(() => {
    if (!isOpen) {
      setAppliedTemplateId(null);
      initialTemplateIdRef.current = null;
      setTemplateFallback(null);
      return;
    }
    initialTemplateIdRef.current =
      initialData?.template_id != null ? String(initialData.template_id) : null;
    setAppliedTemplateId(null);
    // Edit mode: seed dropdown labels from visit API (template apply is skipped on open)
    if (initialData) {
      setTemplateFallback({
        customerId: initialData.customer_id ? String(initialData.customer_id) : undefined,
        customerName: initialData.customer_name || "",
        projectId: initialData.project_id ? String(initialData.project_id) : undefined,
        projectTitle: initialData.project_title || "",
      });
    } else {
      setTemplateFallback(null);
    }
  }, [
    isOpen,
    initialData?.template_id,
    initialData?.id,
    initialData?.customer_id,
    initialData?.project_id,
    initialData?.customer_name,
    initialData?.project_title,
  ]);

  // Apply selected template (only when creating a new visit, or when user picks a different template while editing)
  useEffect(() => {
    const applyTemplate = async () => {
      if (!watchTemplateId) return;
      if (appliedTemplateId === watchTemplateId) return;
      // When editing: don't auto-apply the existing template on open.
      if (initialData && watchTemplateId === initialTemplateIdRef.current) return;

      try {
        isApplyingTemplateRef.current = true;

        setLoadingTemplateApply(true);

        const res = await getTemplateById(watchTemplateId);
        // API shape: `{ success: true, data: { ...template } }`
        // Older code paths sometimes treated `res.data` as the template directly.
        const template =
          (res as { data?: { data?: TemplateWithVisit } }).data?.data ??
          (res as { data?: TemplateWithVisit }).data ??
          {};
        const visit = (template.visit ?? {}) as VisitTemplatePayload;
        const visitCustomer = visit.customer;
        const visitProject = visit.project;

        setTemplateFallback({
          customerId: visitCustomer?.id ? String(visitCustomer.id) : "",

          customerName: visitCustomer?.name || "",

          projectId: visitProject?.id ? String(visitProject.id) : "",

          projectTitle: visitProject?.title || visitProject?.name || "",
        });

        // =========================
        // FETCH REQUIRED DATA
        // =========================

        await fetchCustomersWithProjects();

        // fetch milestones
        if (visitProject?.id) {
          await fetchMilestones(Number(visitProject.id));
        }

        // fetch tasks
        if (visitProject?.id) {
          const taskRes = await getTasks({
            project_id: Number(visitProject.id),
            page: 1,
            pageSize: 1000,
          });

          const apiTasks: TaskListItem[] = ((taskRes as TasksApiResponse)?.data || [])
            .map(task => ({
              ...task,
              id: Number(task.id),
              title: String(task.title ?? ""),
            }))
            .filter(t => !Number.isNaN(t.id));

          const templateTasks: TaskListItem[] = (Array.isArray(visit.tasks) ? visit.tasks : [])
            .map(t => {
              const item = t as { id?: unknown; title?: unknown };
              return {
                id: Number(item?.id),
                title: String(item?.title ?? ""),
              };
            })
            .filter(t => !Number.isNaN(t.id) && Boolean(t.title));

          // Merge API tasks + template tasks so labels always render
          setProjectTasks(() => {
            const map = new Map<number, TaskListItem>();
            for (const t of apiTasks) map.set(t.id, t);
            for (const t of templateTasks) if (!map.has(t.id)) map.set(t.id, t);
            return Array.from(map.values());
          });

          form.setValue(
            "task_ids",
            templateTasks.map(t => t.id),
            {
              shouldValidate: true,
              shouldDirty: false,
            }
          );
        }

        // =========================
        // SET DOCUMENTS
        // =========================

        const templateDocuments: UploadedDocument[] = (visit.attachments || []).map(
          (file: { file_name: string; file_url: string }) => ({
            id: file.file_name,
            name: file.file_name,
            size: 0,
            type: "plan",
            url: file.file_url,
            file: new File([], file.file_name),
            status: "completed",
            progress: 100,
          })
        );

        setDocuments(templateDocuments);

        // =========================
        // RESET FORM
        // =========================

        form.reset({
          ...defaultvisitFormValues,

          template_id: String(template?.template_id ?? template?.id ?? watchTemplateId),

          title: visit.title || "",

          description: visit.description || "",

          customer_id: visit.customer?.id ? String(visit.customer.id) : "",

          project_id: visit.project?.id ? String(visit.project.id) : "",

          milestone_id: visit.milestone?.id ? String(visit.milestone.id) : "",

          date: visit.date || "",

          time: visit.time || "",

          end_date: visit.end_date || "",

          end_time: visit.end_time || "",

          operative_id:
            visit.operatives?.map((operative: { id: number }) => Number(operative.id)) || [],

          task_ids: visit.tasks?.map((task: { id: number }) => Number(task.id)) || [],

          status: visit.status || "pending",

          is_follow_up_required: visit.is_follow_up_required || false,

          notification_send: visit.notification_send || false,

          notes: visit.notes || "",

          address:
            (visit.addresses?.length ?? 0) > 0
              ? (visit.addresses ?? []).map(
                  (address: {
                    address_type?: string;
                    postcode?: string;
                    address_line1?: string;
                    address_line2?: string;
                    city?: string;
                    country?: string;
                    is_default?: boolean;
                  }) => ({
                    address_type: (address.address_type as VisitAddressType) || "primary",

                    postcode: address.postcode || "",

                    address_line1: address.address_line1 || "",

                    address_line2: address.address_line2 || "",

                    city: address.city || "",

                    country: address.country || "United Kingdom",

                    is_default: address.is_default || false,
                  })
                )
              : defaultvisitFormValues.address,

          attachments: [],

          save_as_template: false,
        });

        // =========================
        // IMPORTANT
        // =========================

        setTimeout(() => {
          form.setValue("project_id", visit.project?.id ? String(visit.project.id) : "");

          form.setValue(
            "task_ids",
            visit.tasks?.map((task: { id: number }) => Number(task.id)) || []
          );
        }, 0);

        form.setValue(
          "operative_id",
          visit.operatives?.map((operative: { id: number }) => Number(operative.id)) || []
        );

        setAppliedTemplateId(String(watchTemplateId));
      } catch (error: unknown) {
        const message = getErrorMessage(error, "Could not apply visit template.");

        toast({
          title: "Error",
          description: message,
          variant: "destructive",
        });
      } finally {
        isApplyingTemplateRef.current = false;

        setLoadingTemplateApply(false);
      }
    };

    applyTemplate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- defaultvisitFormValues is a fresh object each render
  }, [watchTemplateId, initialData?.id, appliedTemplateId, form]);

  const handleSubmit = async (values: VisitFormValues) => {
    const payload = {
      template_id: values.template_id ? Number(values.template_id) : null,
      title: values.title,
      description: values.description,
      milestone_id: Number(values.milestone_id) || null,
      project_id: Number(values.project_id) || project?.id || null,
      customer_id: Number(values.customer_id) || project?.customer_id,
      date: values.date,
      time: values.time,
      end_date: values.end_date || null,
      end_time: values.end_time || null,
      assign_operatives: values.operative_id ? values.operative_id : [],
      task_ids: values.task_ids ? values.task_ids : [],
      status: values.status,
      follow_up: values.is_follow_up_required || false,
      notification_send: values.notification_send || false,
      notes: values.notes || "",
      address: (values.address ?? []).map(a => ({
        address_type: a.address_type || "primary",
        postcode: a.postcode ?? "",
        address_line1: a.address_line1 ?? "",
        address_line2: a.address_line2 ?? "",
        city: a.city ?? "",
        country: a.country ?? "",
        is_default: a.is_default ?? false,
      })),
      attachments: documents
        .filter(doc => doc.status === "completed" && doc.url)
        .map(doc => ({
          file_url: doc.url!,
          file_name: doc.name,
        })),
      save_as_template: values.save_as_template ?? false,
    };

    if (initialData && values.notification_send) {
      pendingPayloadRef.current = payload;
      setShowConfirm(true);
      return; //  stop submit
    }
    try {
      await onSubmit(payload as unknown as VisitFormValues);
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Something went wrong while saving the site visit.");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    }
  };

  const handleConfirmUpdate = async () => {
    try {
      await onSubmit(pendingPayloadRef.current as unknown as VisitFormValues);
      setShowConfirm(false);
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Something went wrong while saving the site visit.");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    }
  };

  const isDirty = form.formState.isDirty;
  const handleClose = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      form.reset();
      setDocuments([]);
      setMilestones([]);
      onClose();
    }
  };
  const router = useRouter();
  const handleConfirmDiscard = () => {
    setShowDiscardConfirm(false);
    form.reset();
    setDocuments([]);
    setMilestones([]);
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

  return (
    <>
      <Dialog open={isOpen} onOpenChange={handleClose} isLoading={isSubmitting}>
        <DialogContent
          className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto popup-background"
          onInteractOutside={e => {
            if (preventInteractDismiss) e.preventDefault();
          }}
          onEscapeKeyDown={e => {
            if (preventInteractDismiss) e.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>{initialData ? "Edit Site Visit" : "Schedule Site Visit"}</DialogTitle>
            <DialogDescription>
              {initialData
                ? "Update the details of this site visit."
                : "Schedule a site visit to meet with your customer."}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-4 py-4space-y-6 labeloverlay-form"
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
                            form.reset({ ...defaultvisitFormValues, template_id: "" });
                            setAppliedTemplateId(null);
                            setDocuments([]);
                          } else {
                            field.onChange(v);
                          }
                        }}
                        value={field.value && field.value !== "" ? field.value : "__none__"}
                        disabled={
                          templates.length === 0 || (!initialData && Boolean(watchSaveAsTemplate))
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

                {/* Title */}
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">
                        Visit Title <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Enter visit title" maxLength={100} {...field} />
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
                />
                */}

                {/* Description */}
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem className="overlay-block width-100">
                      <FormLabel className="overlay-label">Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Describe the visit details..."
                          {...field}
                          value={field.value || ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Start Date & Time */}

                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => {
                    return (
                      <FormItem className="overlay-block date-pikar">
                        <FormLabel className="overlay-label">
                          Start Date <span className="text-red-500">*</span>
                        </FormLabel>
                        <div className="relative">
                          <DatePicker
                            ref={datePickerRef}
                            selected={
                              field.value &&
                              typeof field.value === "string" &&
                              field.value.trim() !== ""
                                ? new Date(field.value)
                                : null
                            }
                            onChange={date =>
                              (() => {
                                taskAutofilledDateTimeRef.current = false;
                                field.onChange(date ? dayjs(date).format("YYYY-MM-DD") : "");
                              })()
                            }
                            dateFormat={datePickerFormat}
                            placeholderText={convertToPlaceholderFormat(dateFormat)}
                            minDate={new Date()}
                            className="w-full border border-input bg-background rounded-md px-3 py-2.5 pr-16 text-sm outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                            popperPlacement="bottom-start"
                          />
                          <button
                            type="button"
                            className="absolute inset-y-0 right-0 flex items-center pr-3 cal-icon"
                            onClick={() => datePickerRef.current?.setOpen(true)}
                          >
                            <Calendar className="h-4 w-4 text-gray-400" />
                          </button>
                        </div>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                <FormField
                  control={form.control}
                  name="time"
                  render={({ field }) => (
                    <FormItem className="overlay-block date-pikar">
                      <FormLabel className="overlay-label">
                        Start Time <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type="time"
                            {...field}
                            className="pr-10"
                            ref={el => {
                              field.ref(el);
                              startTimeInputRef.current = el;
                            }}
                            onChange={e => {
                              taskAutofilledDateTimeRef.current = false;
                              field.onChange(e);
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => startTimeInputRef.current?.showPicker?.()}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer cal-icon"
                          >
                            <Clock className="h-4 w-4" />
                          </button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* End Date & Time */}

                <FormField
                  control={form.control}
                  name="end_date"
                  render={({ field }) => (
                    <FormItem className="overlay-block date-pikar">
                      <FormLabel className="overlay-label">End Date</FormLabel>
                      <div className="relative">
                        <DatePicker
                          ref={endDatePickerRef}
                          selected={field.value ? new Date(field.value) : null}
                          onChange={date =>
                            (() => {
                              taskAutofilledDateTimeRef.current = false;
                              field.onChange(date ? dayjs(date).format("YYYY-MM-DD") : "");
                            })()
                          }
                          dateFormat={datePickerFormat}
                          placeholderText={convertToPlaceholderFormat(dateFormat)}
                          className="w-full border border-input bg-background rounded-md px-3 py-2.5 pr-16 text-sm outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                          popperPlacement="bottom-start"
                        />
                        <button
                          type="button"
                          className="absolute inset-y-0 right-0 flex items-center pr-3 cal-icon"
                          onClick={() => endDatePickerRef.current?.setOpen(true)}
                        >
                          <Calendar className="h-4 w-4 text-gray-400" />
                        </button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="end_time"
                  render={({ field }) => (
                    <FormItem className="overlay-block date-pikar">
                      <FormLabel className="overlay-label">End Time</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type="time"
                            {...field}
                            className="pr-10"
                            ref={el => {
                              field.ref(el);
                              endTimeInputRef.current = el;
                            }}
                            onChange={e => {
                              taskAutofilledDateTimeRef.current = false;
                              field.onChange(e);
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => endTimeInputRef.current?.showPicker?.()}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer cal-icon"
                          >
                            <Clock className="h-4 w-4" />
                          </button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {context === "visit" && (
                  <>
                    {/* Customer Dropdown */}
                    <FormField
                      control={form.control}
                      name="customer_id"
                      render={({ field }) => (
                        <FormItem className="overlay-block">
                          <FormLabel className="overlay-label">
                            Customer <span className="text-red-500">*</span>
                          </FormLabel>
                          <Select
                            onValueChange={value => {
                              field.onChange(value);
                              if (!isApplyingTemplateRef.current) {
                                form.setValue("project_id", "");
                                form.setValue("milestone_id", "");
                                form.setValue("task_ids", []);
                                setProjectTasks([]);
                                if (taskAutofilledDateTimeRef.current) {
                                  resetScheduleFieldsToDefaults();
                                  taskAutofilledDateTimeRef.current = false;
                                }
                              }
                            }}
                            value={field.value ? String(field.value) : ""}
                          >
                            <FormControl>
                              <SelectTrigger isLoading={customerLoading}>
                                <SelectValue placeholder="Select Customer" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent
                              enableSearch={true}
                              value={field.value ? String(field.value) : "none"}
                            >
                              {(() => {
                                const selectedId = String(field.value || "");
                                const hasSelected = selectedId
                                  ? customers.some(c => String(c.id) === selectedId)
                                  : true;
                                const fallback =
                                  !hasSelected &&
                                  templateFallback?.customerId &&
                                  templateFallback.customerId === selectedId &&
                                  templateFallback.customerName
                                    ? [
                                        {
                                          id: Number(templateFallback.customerId),
                                          name: templateFallback.customerName,
                                          email: "",
                                          phone: "",
                                          company: "",
                                          position: "",
                                          value: 0,
                                          is_archived: false,
                                          projects: [],
                                        },
                                      ]
                                    : [];
                                return [...fallback, ...customers];
                              })().map(customer => (
                                <SelectItem key={customer.id} value={String(customer.id)}>
                                  {customer.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Project Dropdown */}
                    <FormField
                      control={form.control}
                      name="project_id"
                      render={({ field }) => {
                        // Find the selected customer
                        const selectedCustomer = customers.find(
                          c => String(c.id) === String(form.watch("customer_id"))
                        );

                        const baseProjects = Array.isArray(selectedCustomer?.projects)
                          ? selectedCustomer.projects
                          : [];

                        // If customer projects not loaded yet, inject visit/template project for display
                        const seedProjectId =
                          templateFallback?.projectId ||
                          (initialData?.project_id != null ? String(initialData.project_id) : "");
                        const seedProjectTitle =
                          templateFallback?.projectTitle || initialData?.project_title || "Project";
                        if (baseProjects.length === 0 && seedProjectId) {
                          baseProjects.push({
                            id: Number(seedProjectId),
                            name: seedProjectTitle,
                            title: seedProjectTitle,
                          } as Project);
                        }
                        const selectedPid = String(field.value || "");
                        const editProjectTitle = initialData?.project_title || "";
                        const editProjectId =
                          initialData?.project_id != null ? String(initialData.project_id) : "";
                        const fallbackProjectId = templateFallback?.projectId || editProjectId;
                        const fallbackProjectTitle =
                          templateFallback?.projectTitle || editProjectTitle;
                        const fallbackProject =
                          selectedPid &&
                          fallbackProjectId === selectedPid &&
                          !baseProjects.some(p => String(p.id) === selectedPid)
                            ? [
                                {
                                  id: Number(fallbackProjectId),
                                  name: fallbackProjectTitle || "Project",
                                  title: fallbackProjectTitle || "Project",
                                } as Project,
                              ]
                            : [];
                        const projects = [
                          ...fallbackProject,
                          ...baseProjects.filter(
                            p => !fallbackProject.some(fp => String(fp.id) === String(p.id))
                          ),
                        ];

                        return (
                          <FormItem className="overlay-block">
                            <FormLabel className="overlay-label">
                              Project <span className="text-red-500">*</span>
                            </FormLabel>
                            <Select
                              onValueChange={value => {
                                field.onChange(value);
                                form.setValue("milestone_id", "");
                                form.setValue("task_ids", []);
                                if (taskAutofilledDateTimeRef.current) {
                                  resetScheduleFieldsToDefaults();
                                  taskAutofilledDateTimeRef.current = false;
                                }
                              }}
                              value={field.value ? String(field.value) : ""}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select Project" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {projects.length > 0 ? (
                                  projects.map((proj: Project) => (
                                    <SelectItem key={proj.id} value={String(proj.id)}>
                                      {proj.name || proj.title || "Untitled project"}
                                    </SelectItem>
                                  ))
                                ) : (
                                  <div className="p-2 text-sm text-gray-400">
                                    No projects available
                                  </div>
                                )}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />
                  </>
                )}

                <FormField
                  control={form.control}
                  name="milestone_id"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">Milestone</FormLabel>
                      <Select
                        onValueChange={value => {
                          field.onChange(value === "none" ? "" : value);
                        }}
                        value={field.value || "none"}
                      >
                        <FormControl>
                          <SelectTrigger isLoading={milestonesLoading}>
                            <SelectValue placeholder="Select Milestone" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">Select Milestone</SelectItem>
                          {milestones.length > 0 ? (
                            milestones.map(milestone => (
                              <SelectItem key={milestone.id} value={String(milestone.id)}>
                                {milestone.title}
                              </SelectItem>
                            ))
                          ) : (
                            <SelectItem disabled value="no-milestones">
                              No milestones available
                            </SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="task_ids"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">Associate Task</FormLabel>
                      <FormControl>
                        <MultiSelect
                          options={projectTasks.map(task => ({
                            value: String(task.id),
                            label: task.title,
                          }))}
                          value={Array.isArray(field.value) ? field.value.map(v => String(v)) : []}
                          onChange={(nextValue: unknown) => {
                            const nextIds = Array.isArray(nextValue)
                              ? (nextValue as string[]).map(v => Number(v))
                              : [];

                            field.onChange(nextIds);
                          }}
                          placeholder="Select Tasks"
                          isLoading={tasksLoading}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Operative & Status */}

                <FormField
                  control={form.control}
                  name="operative_id"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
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

                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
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

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                  {/* Follow up required */}
                  <FormField
                    control={form.control}
                    name="is_follow_up_required"
                    render={({ field }) => (
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <FormLabel className="font-normal">Follow up required</FormLabel>
                      </FormItem>
                    )}
                  />

                  {/* Send notification */}
                  <FormField
                    control={form.control}
                    name="notification_send"
                    render={({ field }) => (
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <FormLabel className="font-normal">Send notification to customer</FormLabel>
                      </FormItem>
                    )}
                  />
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
                          {...field}
                          placeholder="Add additional notes or details about this visit..."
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
                    <div className="flex items-center gap-2">
                      <MapPin className="h-5 w-5 text-[#6963FF]" />
                      <h3 className="font-semibold">Address</h3>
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
                      <Card key={item.id} className="mt-3">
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
                                  // ensure only one default
                                  const addresses = form.getValues("address") ?? [];
                                  const updated = addressFields.map((_, i) => {
                                    const addr = addresses[i];
                                    const address_type = (addr?.address_type ??
                                      "primary") as VisitAddressType;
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
                                    updated as NonNullable<VisitFormValues["address"]>,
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
                          {/* Select From Visit Address */}
                          <div className="w-full">
                            <FormLabel>Select From Visit Address</FormLabel>
                            <Select
                              value={selectedAddressIds[index] ?? ""}
                              onValueChange={value => {
                                const selected = visitAddresses.find(
                                  addr => String(addr.id) === value
                                );
                                if (!selected) return;

                                setSelectedAddressIds(prev => ({ ...prev, [index]: value }));

                                const safeType: VisitAddressType =
                                  (selected.address_type as VisitAddressType) || "other";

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
                              disabled={loadingVisitAddresses}
                            >
                              <FormControl>
                                <SelectTrigger isLoading={loadingVisitAddresses}>
                                  <SelectValue placeholder="Select" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent enableSearch={true}>
                                {visitAddresses.length > 0 ? (
                                  visitAddresses.map(addr => (
                                    <SelectItem key={addr.id} value={String(addr.id)}>
                                      {[addr.address_line1, addr.city, addr.postcode]
                                        .filter(Boolean)
                                        .join(",")}
                                    </SelectItem>
                                  ))
                                ) : (
                                  <SelectItem value="no-addresses" disabled>
                                    No visit addresses available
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
                              const allAddresses = form.watch("address") ?? [];
                              const usedTypes = allAddresses
                                .map((addr, i) => (i !== index ? addr?.address_type : null))
                                .filter((t): t is VisitAddressType => t != null);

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
                                <FormItem>
                                  <FormLabel>
                                    Address Type <span className="text-red-500">*</span>
                                  </FormLabel>
                                  <FormControl>
                                    <Select
                                      onValueChange={field.onChange}
                                      value={field.value || ""}
                                    >
                                      <SelectTrigger>
                                        <SelectValue placeholder="Select address type">
                                          {field.value
                                            ? field.value
                                                .replaceAll("_", " ")
                                                .replace(/\b\w/g, c => c.toUpperCase()) + " Address"
                                            : ""}
                                        </SelectValue>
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
                                <FormItem className="w-full">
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
                              <FormItem>
                                <FormLabel>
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
                              <FormItem>
                                <FormLabel>Address Line 2</FormLabel>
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
                              <FormItem>
                                <FormLabel>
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
                              <FormItem>
                                <FormLabel>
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
              </div>
              <DocumentUpload
                documents={documents}
                onDocumentsChange={setDocuments}
                maxFiles={10}
                // maxFileSize={100}
                onUploadStateChange={setIsUploading}
                folder="viste"
              />

              <DialogFooter className="popup-footer-button mt-8">
                <Button type="button" variant="outline" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" loading={isSubmitting} disabled={isSubmitting || isUploading}>
                  {initialData ? "Update Visit" : "Schedule Visit"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      {showConfirm && (
        <ConfirmationModal
          isOpen={showConfirm}
          onClose={() => setShowConfirm(false)}
          onConfirm={handleConfirmUpdate}
          title="Confirm Schedule Update"
          message="This visit has already been shared with the customer. Do you want to send an updated confirmation email?"
          confirmText="Yes, Update"
          cancelText="Cancel"
          isLoading={isSubmitting}
        />
      )}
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
    </>
  );
}
