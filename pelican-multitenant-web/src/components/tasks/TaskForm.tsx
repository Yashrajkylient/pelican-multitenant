import "react-datepicker/dist/react-datepicker.css";

import { Calendar, Clock } from "lucide-react";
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
import { TaskFormValues, taskFormSchema } from "@/schemas/taskValidation";
import { getProjectMilestones, getProjectsWithVisits } from "@/services/projectService";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import DatePicker from "react-datepicker";
import { Input } from "@/components/ui/input";
import { MultiSelect } from "../ui/multi-select";
import type { Task, TaskAttachment } from "@/types/taskTypes";
import { Textarea } from "@/components/ui/textarea";
import { convertToDatePickerFormat, getErrorMessage } from "@/lib/utils";
import dayjs from "dayjs";
import { useCustomerStore } from "@/store/useCustomerStore";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { useTenantUserStore } from "@/store/useTenantUserStore";
import { zodResolver } from "@hookform/resolvers/zod";
import { getTemplates, getTemplateById } from "@/services/commonService";
import type { Template } from "@/types/commonTypes";

/** Payload passed to parent after mapping form values + attachments (not raw `TaskFormValues`) */
export type TaskSubmitPayload = {
  template_id?: number;
  project_id: number;
  milestone_id: number | null;
  visit_id: number | null;
  customer_id: number;
  title: string;
  description?: string;
  assignees: number[];
  start_date: string;
  start_time?: string;
  due_date?: string;
  due_time?: string;
  priority?: string;
  status?: string;
  notes: Array<{ note: string }>;
  attachments: Array<{ file_url: string; file_name: string }>;
  save_as_template: boolean;
};

type MilestoneListItem = { id: number; title?: string };
type VisitListItem = {
  id: number;
  title?: string;
  date?: string | null;
  time?: string | null;
  end_date?: string | null;
  end_time?: string | null;
};

type TemplateEntityRef = { id?: number | null; name?: string; title?: string };

function pickTemplateEntityId(value: unknown): string {
  if (value == null || value === "") return "";
  if (typeof value === "number" && !Number.isNaN(value)) return String(value);
  if (typeof value === "string" && value.trim() !== "") return value;
  if (typeof value === "object" && value !== null && "id" in value) {
    const id = (value as TemplateEntityRef).id;
    if (id != null && !Number.isNaN(Number(id))) return String(id);
  }
  return "";
}

function mapTemplateAssigneeIds(assignees: unknown): number[] {
  if (!Array.isArray(assignees)) return [];
  return assignees
    .map(item => {
      if (typeof item === "number") return item;
      if (typeof item === "string") return Number(item);
      if (item && typeof item === "object") {
        const row = item as { id?: number; user_id?: number };
        return Number(row.user_id ?? row.id);
      }
      return Number.NaN;
    })
    .filter(id => !Number.isNaN(id));
}

function mapTemplateNotes(notes: unknown): string {
  if (!notes) return "";
  if (typeof notes === "string") return notes;
  if (Array.isArray(notes)) {
    return notes
      .map(entry =>
        typeof entry === "string" ? entry : String((entry as { note?: string })?.note ?? "")
      )
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

function formatTemplateTime(value: unknown): string {
  if (!value) return "";
  const str = String(value);
  return str.length >= 5 ? str.slice(0, 5) : str;
}

function mergeVisitIntoList(
  visits: VisitListItem[],
  templateVisit: VisitListItem | null
): VisitListItem[] {
  if (!templateVisit?.id) return visits;
  const vid = Number(templateVisit.id);
  if (visits.some(v => Number(v.id) === vid)) return visits;
  return [...visits, templateVisit];
}

function visitFromTemplatePayload(
  templateVisit: Record<string, unknown> | undefined
): VisitListItem | null {
  if (!templateVisit?.id) return null;
  const vid = Number(templateVisit.id);
  if (Number.isNaN(vid)) return null;
  return {
    id: vid,
    title: String(templateVisit.title ?? templateVisit.name ?? "Visit"),
    date: (templateVisit.date as string | null) ?? null,
    time: (templateVisit.time as string | null) ?? null,
    end_date: (templateVisit.end_date as string | null) ?? null,
    end_time: (templateVisit.end_time as string | null) ?? null,
  };
}

interface TaskFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: TaskSubmitPayload) => Promise<void> | void;
  projectId?: number;
  initialData?: Task | null;
  isSubmitting: boolean;
  context?: "project" | "task";
  eventDate?: Date | null;
  /** When true, block Radix from closing this dialog for outside pointer / escape (e.g. custom overlay on top). */
  preventInteractDismiss?: boolean;
}

export default function TaskForm({
  isOpen,
  onClose,
  onSubmit,
  projectId,
  initialData,
  isSubmitting,
  context,
  eventDate = null,
  preventInteractDismiss = false,
}: TaskFormProps) {
  const stableInitialDataRef = useRef<Task | null | undefined>(initialData);
  useEffect(() => {
    const prevId = stableInitialDataRef.current?.id;
    const nextId = initialData?.id;
    if (prevId !== nextId) {
      stableInitialDataRef.current = initialData;
    }
  }, [initialData]);
  const stableInitialData = stableInitialDataRef.current;
  const originalStartDate = stableInitialData?.start_date
    ? dayjs(stableInitialData.start_date).format("YYYY-MM-DD")
    : undefined;
  const dateFormat = useSettingsStore(state => state.dateFormat);
  const datePickerFormat = convertToDatePickerFormat(dateFormat);
  const { tenantUsers, fetchTenantUsers, loading: tenantLoading } = useTenantUserStore();
  const { customers, fetchCustomersWithProjects, loading: customerLoading } = useCustomerStore();
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [milestones, setMilestones] = useState<MilestoneListItem[]>([]);
  const [milestonesLoading, setMilestonesLoading] = useState(false);
  const [visits, setVisits] = useState<VisitListItem[]>([]);
  const [visitsLoading, setVisitsLoading] = useState(false);
  const startDatePickerRef = useRef<DatePicker | null>(null);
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
    visitId?: string;
    visitTitle?: string;
  } | null>(null);
  const templateVisitRef = useRef<VisitListItem | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const pendingNavigateRef = useRef<string | null>(null);
  const router = useRouter();
  const unsaved = useUnsavedChanges();

  // Derived state to check whether a file is uploading
  const form = useForm<TaskFormValues>({
    resolver: zodResolver(
      taskFormSchema(context, originalStartDate ? { originalStartDate } : undefined)
    ),
    defaultValues: {
      template_id: "",
      title: "",
      description: "",
      assignees: [],
      start_date: dayjs(eventDate ?? dayjs()).format("YYYY-MM-DD"),
      start_time: eventDate ? dayjs().format("HH:mm") : "",
      due_date: "",
      due_time: "",
      status: "pending",
      priority: "low",
      project_id: "",
      customer_id: "",
      milestone_id: "",
      visit_id: "",
      notes: "",
      attachments: [],
      save_as_template: false,
    },
  });
  const selectedProjectId = form.watch("project_id");
  const selectedCustomerId = form.watch("customer_id");
  const watchTemplateId = form.watch("template_id");
  const watchSaveAsTemplate = form.watch("save_as_template");

  const resetScheduleFields = () => {
    form.setValue("start_date", dayjs(eventDate ?? dayjs()).format("YYYY-MM-DD"), {
      shouldDirty: true,
      shouldTouch: true,
    });
    form.setValue("start_time", eventDate ? dayjs().format("HH:mm") : "", {
      shouldDirty: true,
      shouldTouch: true,
    });
    form.setValue("due_date", "", { shouldDirty: true, shouldTouch: true });
    form.setValue("due_time", "", { shouldDirty: true, shouldTouch: true });
  };

  const applyVisitToScheduleFields = (visitId: string) => {
    const selectedVisitId = Number(visitId);
    if (!selectedVisitId || Number.isNaN(selectedVisitId)) return;
    const selectedVisit = visits.find(v => v.id === selectedVisitId);
    if (!selectedVisit) return;

    if (selectedVisit.date) {
      form.setValue("start_date", dayjs(selectedVisit.date).format("YYYY-MM-DD"), {
        shouldDirty: true,
        shouldTouch: true,
      });
    }
    form.setValue("start_time", selectedVisit.time ? String(selectedVisit.time).slice(0, 5) : "", {
      shouldDirty: true,
      shouldTouch: true,
    });

    form.setValue(
      "due_date",
      selectedVisit.end_date ? dayjs(selectedVisit.end_date).format("YYYY-MM-DD") : "",
      { shouldDirty: true, shouldTouch: true }
    );
    form.setValue(
      "due_time",
      selectedVisit.end_time ? String(selectedVisit.end_time).slice(0, 5) : "",
      {
        shouldDirty: true,
        shouldTouch: true,
      }
    );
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

  const fetchVisits = async (projectId: number | string) => {
    try {
      setVisitsLoading(true);
      const res = await getProjectsWithVisits(projectId);
      // API returns projects array, get the first project's visits (or empty array)
      const project = res.data?.[0];
      setVisits(mergeVisitIntoList(project?.visits || [], templateVisitRef.current));
    } catch (error) {
      setVisits([]);
    } finally {
      setVisitsLoading(false);
    }
  };

  // Load projects once when in task context
  useEffect(() => {
    fetchTenantUsers({ pagination_required: false });
    if (context === "task") {
      fetchCustomersWithProjects();
    }
  }, [context, fetchCustomersWithProjects, fetchTenantUsers]);

  useEffect(() => {
    if (tenantLoading) return;
    if (tenantUsers.length !== 1) return;

    const singleUser = tenantUsers[0];
    if (!singleUser?.is_active) return;

    const firstUserId = Number(singleUser.id);
    if (!firstUserId) return;

    const currentAssignees = form.getValues("assignees") || [];
    if (currentAssignees.length === 0) {
      form.setValue("assignees", [firstUserId], {
        shouldDirty: true,
        shouldTouch: true,
      });
    }
  }, [tenantLoading, tenantUsers, form]);

  useEffect(() => {
    // Track which template the record started with (so edit open doesn't auto-apply).
    if (!isOpen) return;
    initialTemplateIdRef.current =
      stableInitialData?.template_id != null ? String(stableInitialData.template_id) : null;
    // Reset the "applied" marker each time the dialog opens.
    setAppliedTemplateId(null);
    setTemplateFallback(null);
    templateVisitRef.current = null;
  }, [isOpen, stableInitialData?.template_id]);

  useEffect(() => {
    if (context === "task" && selectedProjectId) {
      fetchMilestones(Number(selectedProjectId));
      fetchVisits(Number(selectedProjectId));
    }

    if (context === "project" && projectId && isOpen) {
      fetchMilestones(Number(projectId));
      fetchVisits(Number(projectId));
    }
  }, [selectedProjectId, context, projectId, isOpen]);

  // Load templates for task module when form opens
  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        setLoadingTemplates(true);
        const res = await getTemplates({ module: "task" });
        setTemplates(res.data ?? []);
      } catch (error: unknown) {
        const _message = getErrorMessage(error, "Could not load task templates.");
      } finally {
        setLoadingTemplates(false);
      }
    };

    if (isOpen && !stableInitialData) {
      fetchTemplates();
    }
  }, [isOpen, stableInitialData]);

  // Load task data into form when editing
  useEffect(() => {
    if (isOpen) {
      if (stableInitialData) {
        form.reset({
          template_id:
            stableInitialData.template_id != null ? String(stableInitialData.template_id) : "",
          title: stableInitialData.title ?? "",
          description: stableInitialData.description ?? "",
          status: stableInitialData.status ?? "pending",
          priority: stableInitialData.priority ?? "low",
          start_date: stableInitialData.start_date
            ? dayjs(stableInitialData.start_date).format("YYYY-MM-DD")
            : dayjs().format("YYYY-MM-DD"),
          start_time: stableInitialData.start_time
            ? stableInitialData.start_time.substring(0, 5)
            : "",
          due_date: stableInitialData.due_date
            ? dayjs(stableInitialData.due_date).format("YYYY-MM-DD")
            : "",
          due_time: stableInitialData.due_time ? stableInitialData.due_time.substring(0, 5) : "",
          project_id: stableInitialData.project_id ? String(stableInitialData.project_id) : "",
          customer_id: stableInitialData.customer_id ? String(stableInitialData.customer_id) : "",
          milestone_id: stableInitialData.milestone_id
            ? String(stableInitialData.milestone_id)
            : "",
          visit_id: stableInitialData.visit_id ? String(stableInitialData.visit_id) : "",
          notes: Array.isArray(stableInitialData.notes)
            ? stableInitialData.notes.map(n => n.note).join("\n")
            : "",
          attachments: stableInitialData.attachments ?? [],
          save_as_template: Boolean(stableInitialData.save_as_template),
          assignees: stableInitialData.assignees
            ? stableInitialData.assignees.map(a => a.user_id)
            : [],
        });
        const initialDocs: UploadedDocument[] = (stableInitialData.attachments ?? []).map(att => {
          const ext = att as TaskAttachment & { file_size?: number; type?: string };
          return {
            id: att.file_name,
            name: att.file_name,
            size: ext.file_size ?? 0,
            type: ext.type ?? "file",
            url: att.file_url,
            file: new File([], att.file_name),
            status: "completed",
            progress: 100,
          };
        });

        setDocuments(initialDocs);
      } else {
        form.reset({
          template_id: "",
          title: "",
          description: "",
          assignees: [],
          start_date: dayjs(eventDate ?? dayjs()).format("YYYY-MM-DD"),
          start_time: eventDate ? dayjs().format("HH:mm") : "",
          due_date: "",
          due_time: "",
          status: "pending",
          priority: "low",
          customer_id: "",
          project_id: "",
          milestone_id: "",
          visit_id: "",
          notes: "",
          attachments: [],
          save_as_template: false,
        });
        setDocuments([]);
      }
    }
  }, [isOpen, stableInitialData, projectId, form, eventDate]);

  // Apply selected template (only when adding/duplicating, not editing)
  useEffect(() => {
    const applyTemplate = async () => {
      if (!watchTemplateId) return;
      if (appliedTemplateId === watchTemplateId) return;
      // When editing: don't auto-apply the existing template on open.
      if (stableInitialData && watchTemplateId === initialTemplateIdRef.current) return;

      try {
        setLoadingTemplateApply(true);

        if (context === "task") {
          await fetchCustomersWithProjects();
        }

        const res = await getTemplateById(watchTemplateId);
        // API shape: `{ success: true, data: { task: { ... }, ... } }` (task at top level)
        const template =
          (res as unknown as { data?: { data?: Record<string, unknown> } })?.data?.data ??
          (res as { data?: Record<string, unknown> }).data ??
          {};
        const templateData = (template.template_data ?? {}) as Record<string, unknown>;
        const taskRaw =
          template.task ??
          templateData.task ??
          (Array.isArray(templateData.tasks) ? templateData.tasks[0] : undefined) ??
          {};
        const task = taskRaw as Record<string, unknown>;

        const customerId =
          pickTemplateEntityId(task.customer) || pickTemplateEntityId(task.customer_id);
        const resolvedProjectId =
          pickTemplateEntityId(task.project) ||
          pickTemplateEntityId(task.project_id) ||
          (projectId ? String(projectId) : "");
        const milestoneId =
          pickTemplateEntityId(task.milestone) || pickTemplateEntityId(task.milestone_id);
        const visitId = pickTemplateEntityId(task.visit) || pickTemplateEntityId(task.visit_id);

        const customerObj = task.customer as TemplateEntityRef | undefined;
        const projectObj = task.project as TemplateEntityRef | undefined;
        const templateVisitPayload = task.visit as Record<string, unknown> | undefined;
        const templateVisitItem = visitFromTemplatePayload(templateVisitPayload);
        templateVisitRef.current = templateVisitItem;

        if (context === "task" && customerId) {
          setTemplateFallback({
            customerId,
            customerName: customerObj?.name ?? "",
            projectId: resolvedProjectId,
            projectTitle: projectObj?.title ?? projectObj?.name ?? "",
            visitId: visitId || undefined,
            visitTitle: templateVisitItem?.title,
          });
        } else {
          setTemplateFallback(
            templateVisitItem
              ? {
                  visitId: visitId || undefined,
                  visitTitle: templateVisitItem.title,
                }
              : null
          );
        }

        if (resolvedProjectId) {
          try {
            setMilestonesLoading(true);
            const milestonesRes = await getProjectMilestones(resolvedProjectId);
            let nextMilestones: MilestoneListItem[] = milestonesRes.data || [];
            const templateMilestone = task.milestone as TemplateEntityRef | undefined;
            if (templateMilestone?.id) {
              const mid = Number(templateMilestone.id);
              if (!nextMilestones.some(m => m.id === mid)) {
                nextMilestones = [
                  ...nextMilestones,
                  { id: mid, title: templateMilestone.title ?? "Milestone" },
                ];
              }
            }
            setMilestones(nextMilestones);
          } catch {
            setMilestones([]);
          } finally {
            setMilestonesLoading(false);
          }

          try {
            setVisitsLoading(true);
            const visitsRes = await getProjectsWithVisits(resolvedProjectId);
            const projectRow = visitsRes.data?.[0];
            setVisits(mergeVisitIntoList(projectRow?.visits || [], templateVisitItem));
          } catch {
            setVisits([]);
          } finally {
            setVisitsLoading(false);
          }
        }

        const documentsArray = (
          Array.isArray(task.documents) && task.documents.length > 0
            ? task.documents
            : Array.isArray(task.attachments)
              ? task.attachments
              : []
        ) as Array<{ file_name?: string; file_url?: string; id?: unknown; type?: string }>;

        const templateDocuments: UploadedDocument[] = documentsArray
          .map(doc => {
            const fileName = doc.file_name ?? "";
            const fileUrl = doc.file_url ?? "";
            if (!fileName || !fileUrl) return null;

            return {
              id: String(doc.id ?? fileName),
              name: fileName,
              size: 0,
              type: doc.type ?? "file",
              url: fileUrl,
              file: new File([], fileName),
              status: "completed",
              progress: 100,
            } satisfies UploadedDocument;
          })
          .filter(Boolean) as UploadedDocument[];

        form.reset({
          template_id: String(template.template_id ?? template.id ?? watchTemplateId),
          title: String(task.title ?? ""),
          description: String(task.description ?? ""),
          assignees: mapTemplateAssigneeIds(task.assignees),
          customer_id: customerId,
          project_id: resolvedProjectId,
          start_date: task.start_date
            ? dayjs(String(task.start_date)).format("YYYY-MM-DD")
            : dayjs(eventDate ?? dayjs()).format("YYYY-MM-DD"),
          start_time: formatTemplateTime(task.start_time),
          due_date: task.due_date ? dayjs(String(task.due_date)).format("YYYY-MM-DD") : "",
          due_time: formatTemplateTime(task.due_time),
          status: String(task.status ?? "pending"),
          priority: String(task.priority ?? "low"),
          milestone_id: milestoneId,
          visit_id: visitId,
          notes: mapTemplateNotes(task.notes),
          attachments: [],
          save_as_template: false,
        });

        setDocuments(templateDocuments);
        setAppliedTemplateId(String(watchTemplateId));

        // Re-apply visit after project_id change triggers a parallel visits fetch.
        if (visitId) {
          setTimeout(() => {
            form.setValue("visit_id", visitId, { shouldDirty: false });
            setVisits(prev => mergeVisitIntoList(prev, templateVisitRef.current));
          }, 0);
        }
      } catch (error: unknown) {
        const _message = getErrorMessage(error, "Could not apply task template.");
      } finally {
        setLoadingTemplateApply(false);
      }
    };

    applyTemplate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- eventDate only used for default start_date fallback
  }, [
    watchTemplateId,
    appliedTemplateId,
    form,
    stableInitialData,
    context,
    projectId,
    fetchCustomersWithProjects,
  ]);

  useEffect(() => {
    const startRef = startDatePickerRef.current;
    const endRef = endDatePickerRef.current;
    return () => {
      startRef?.setOpen(false);
      endRef?.setOpen(false);
    };
  }, []);

  // Handle form submission
  const handleSubmit = async (values: TaskFormValues) => {
    try {
      const payload: TaskSubmitPayload = {
        template_id: values.template_id ? Number(values.template_id) : undefined,
        project_id: Number(values.project_id),
        milestone_id: values.milestone_id ? Number(values.milestone_id) : null,
        visit_id: values.visit_id ? Number(values.visit_id) : null,
        customer_id: Number(values.customer_id),
        title: values.title,
        description: values.description,
        assignees: values.assignees ?? [],
        start_date: values.start_date ? dayjs(values.start_date).format("YYYY-MM-DD") : "",
        start_time: values.start_time || undefined,
        due_date: values.due_date ? dayjs(values.due_date).format("YYYY-MM-DD") : undefined,
        due_time: values.due_time || undefined,
        priority: values.priority,
        status: values.status,
        notes: values.notes ? [{ note: values.notes }] : [],
        attachments: documents
          .filter(doc => doc.status === "completed" && doc.url)
          .map(doc => ({
            file_url: doc.url!,
            file_name: doc.name,
          })),
        save_as_template: values.save_as_template ?? false,
      };
      await onSubmit(payload);
    } catch (error: unknown) {
      const _message = getErrorMessage(error, "Something went wrong while saving the task.");
      // Let the caller also show a toast if needed
    }
  };

  const isDirty = form.formState.isDirty;
  const handleClose = () => {
    if (isDirty) {
      setShowConfirm(true);
    } else {
      form.reset();
      setDocuments([]);
      setMilestones([]);
      setVisits([]);
      setTemplateFallback(null);
      templateVisitRef.current = null;
      onClose();
    }
  };
  const handleConfirmDiscard = () => {
    setShowConfirm(false);
    form.reset();
    setDocuments([]);
    setTemplateFallback(null);
    templateVisitRef.current = null;
    setMilestones([]);
    setVisits([]);
    onClose();
    const url = pendingNavigateRef.current;
    pendingNavigateRef.current = null;
    if (url) router.push(url);
  };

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

  return (
    <>
      <Dialog open={isOpen} onOpenChange={open => !open && handleClose()} isLoading={isSubmitting}>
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
            <DialogTitle>{initialData ? "Edit Task" : "Add New Task"}</DialogTitle>
            <DialogDescription>
              {initialData
                ? "Update the details of this task."
                : "Add a new task to track work for this project."}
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
                            form.reset({
                              template_id: "",
                              title: "",
                              description: "",
                              assignees: [],
                              start_date: dayjs(eventDate ?? dayjs()).format("YYYY-MM-DD"),
                              start_time: eventDate ? dayjs().format("HH:mm") : "",
                              due_date: "",
                              due_time: "",
                              status: "pending",
                              priority: "low",
                              customer_id: "",
                              project_id: "",
                              milestone_id: "",
                              visit_id: "",
                              notes: "",
                              attachments: [],
                              save_as_template: false,
                            });
                            setAppliedTemplateId(null);
                            setDocuments([]);
                            setTemplateFallback(null);
                            templateVisitRef.current = null;
                          } else {
                            field.onChange(v);
                          }
                        }}
                        value={field.value && field.value !== "" ? field.value : "__none__"}
                        disabled={
                          templates.length === 0 ||
                          (!stableInitialData && Boolean(watchSaveAsTemplate))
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
                        Task Title <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Enter task title" maxLength={100} {...field} />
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
                          disabled={Boolean(initialData) || Boolean(watchTemplateId)}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel className="overlay-label font-normal cursor-pointer">
                          Save as Template
                        </FormLabel>
                      </div>
                    </FormItem>
                  )}
                />*/}

                {/* Description */}
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem className="overlay-block width-100">
                      <FormLabel className="overlay-label">Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Describe the task details..."
                          {...field}
                          value={field.value || ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Assignees */}
                <FormField
                  control={form.control}
                  name="assignees"
                  render={({ field }) => (
                    <FormItem className="overlay-block width-100">
                      <FormLabel className="overlay-label">Assign To</FormLabel>
                      <FormControl>
                        <MultiSelect
                          options={tenantUsers.map(user => ({
                            value: Number(user.id),
                            label: user.name,
                          }))}
                          value={Array.isArray(field.value) ? field.value : []}
                          onChange={field.onChange}
                          placeholder="Select Assign"
                          isLoading={tenantLoading}
                          enableSearch={true}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Show only when context === "task" */}
                {context === "task" && (
                  <>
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
                              form.setValue("project_id", "");
                              form.setValue("milestone_id", "");
                              form.setValue("visit_id", "");
                              resetScheduleFields();
                            }}
                            value={String(field.value)}
                            defaultValue={String(field.value)}
                          >
                            <FormControl>
                              <SelectTrigger isLoading={customerLoading}>
                                <SelectValue placeholder="Select a Customer" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent enableSearch={true} value={String(field.value)}>
                              {(() => {
                                const selectedId = String(field.value || "");
                                const customerList = [...customers];
                                if (
                                  selectedId &&
                                  templateFallback?.customerId === selectedId &&
                                  templateFallback.customerName &&
                                  !customerList.some(c => String(c.id) === selectedId)
                                ) {
                                  customerList.unshift({
                                    id: Number(templateFallback.customerId),
                                    name: templateFallback.customerName,
                                  } as (typeof customers)[number]);
                                }
                                return customerList.map(customer => (
                                  <SelectItem key={customer.id} value={String(customer.id)}>
                                    {customer.name}
                                  </SelectItem>
                                ));
                              })()}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="project_id"
                      render={({ field }) => (
                        <FormItem className="overlay-block">
                          <FormLabel className="overlay-label">
                            Project <span className="text-red-500">*</span>
                          </FormLabel>
                          <Select
                            onValueChange={value => {
                              field.onChange(value);
                              form.setValue("milestone_id", "");
                              form.setValue("visit_id", "");
                              resetScheduleFields();
                            }}
                            value={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select Project" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {(() => {
                                const baseProjects = [
                                  ...(customers?.find(
                                    c => String(c.id) === String(selectedCustomerId)
                                  )?.projects ?? []),
                                ];
                                if (
                                  baseProjects.length === 0 &&
                                  templateFallback?.projectId &&
                                  templateFallback.projectTitle
                                ) {
                                  baseProjects.push({
                                    id: Number(templateFallback.projectId),
                                    name: templateFallback.projectTitle,
                                  } as (typeof baseProjects)[number]);
                                }
                                const selectedPid = String(field.value || "");
                                if (
                                  selectedPid &&
                                  templateFallback?.projectId === selectedPid &&
                                  templateFallback.projectTitle &&
                                  !baseProjects.some(p => String(p.id) === selectedPid)
                                ) {
                                  baseProjects.unshift({
                                    id: Number(templateFallback.projectId),
                                    name: templateFallback.projectTitle,
                                  } as (typeof baseProjects)[number]);
                                }
                                if (baseProjects.length === 0) {
                                  return (
                                    <SelectItem disabled value="no-projects">
                                      No projects found
                                    </SelectItem>
                                  );
                                }
                                return baseProjects.map(project => (
                                  <SelectItem key={project.id} value={String(project.id)}>
                                    {project.name}
                                  </SelectItem>
                                ));
                              })()}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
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
                        onValueChange={val => field.onChange(val === "none" ? "" : val)}
                        value={field.value || "none"}
                      >
                        <FormControl>
                          <SelectTrigger isLoading={milestonesLoading}>
                            <SelectValue placeholder="Select Milestone" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">Select Milestone</SelectItem>
                          {milestones?.length ? (
                            milestones.map(milestone => (
                              <SelectItem key={milestone.id} value={String(milestone.id)}>
                                {milestone.title}
                              </SelectItem>
                            ))
                          ) : (
                            <SelectItem disabled value="no-milestones">
                              No milestones found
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
                  name="visit_id"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">Visit</FormLabel>
                      <Select
                        onValueChange={val => {
                          const next = val === "none" ? "" : val;
                          field.onChange(next);

                          if (!next) return;
                          applyVisitToScheduleFields(next);
                        }}
                        value={field.value || "none"}
                      >
                        <FormControl>
                          <SelectTrigger isLoading={visitsLoading}>
                            <SelectValue placeholder="Select Visit" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">Select Visit</SelectItem>
                          {(() => {
                            const selectedVid = String(field.value || "");
                            const visitOptions = mergeVisitIntoList(
                              [...visits],
                              templateVisitRef.current
                            );
                            if (
                              selectedVid &&
                              templateFallback?.visitId === selectedVid &&
                              templateFallback.visitTitle &&
                              !visitOptions.some(v => String(v.id) === selectedVid)
                            ) {
                              visitOptions.unshift({
                                id: Number(templateFallback.visitId),
                                title: templateFallback.visitTitle,
                              });
                            }
                            if (visitOptions.length === 0) {
                              return (
                                <SelectItem disabled value="no-visits">
                                  No visits found
                                </SelectItem>
                              );
                            }
                            return visitOptions.map(visit => (
                              <SelectItem key={visit.id} value={String(visit.id)}>
                                {visit.title}
                              </SelectItem>
                            ));
                          })()}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Start Date and Start Time */}

                <FormField
                  control={form.control}
                  name="start_date"
                  render={({ field }) => (
                    <FormItem className="overlay-block date-pikar">
                      <FormLabel className="overlay-label">
                        Start Date <span className="text-red-500">*</span>
                      </FormLabel>
                      <div className="relative">
                        <DatePicker
                          ref={startDatePickerRef}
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
                          dateFormat={datePickerFormat}
                          placeholderText={datePickerFormat.toLowerCase()}
                          className="w-full border border-input bg-background rounded-md px-3 py-2.5 pr-16 text-sm outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                          popperPlacement="bottom-start"
                        />
                        <button
                          type="button"
                          onClick={() => startDatePickerRef.current?.setOpen(true)}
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
                  name="start_time"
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
                            placeholder="Select time"
                            className="pr-10"
                            ref={el => {
                              field.ref(el);
                              startTimeInputRef.current = el;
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

                {/* Due Date and Due Time */}

                <FormField
                  control={form.control}
                  name="due_date"
                  render={({ field }) => (
                    <FormItem className="overlay-block date-pikar">
                      <FormLabel className="overlay-label">End Date</FormLabel>
                      <div className="relative">
                        <DatePicker
                          ref={endDatePickerRef}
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
                          dateFormat={datePickerFormat}
                          placeholderText={datePickerFormat.toLowerCase()}
                          className="w-full border border-input bg-background rounded-md px-3 py-2.5 pr-16 text-sm outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                          popperPlacement="bottom-start"
                        />
                        <button
                          type="button"
                          onClick={() => endDatePickerRef.current?.setOpen(true)}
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
                  name="due_time"
                  render={({ field }) => (
                    <FormItem className="overlay-block date-pikar">
                      <FormLabel className="overlay-label">End Time</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type="time"
                            {...field}
                            placeholder="Select time"
                            className="pr-10"
                            ref={el => {
                              field.ref(el);
                              endTimeInputRef.current = el;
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

                {/* Status + Priority */}

                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">Priority</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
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
                  name="status"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">Status</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                        disabled={!initialData}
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

                {/* Notes */}
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem className="overlay-block width-100">
                      <FormLabel className="overlay-label">Notes</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Add additional notes or details about this task..."
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DocumentUpload
                documents={documents}
                onDocumentsChange={setDocuments}
                maxFiles={10}
                // maxFileSize={100}
                onUploadStateChange={setIsUploading}
                folder="task"
              />
              <DialogFooter className="popup-footer-button mt-8">
                <Button variant="outline" type="button" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting || isUploading} loading={isSubmitting}>
                  {initialData ? "Update Task" : "Add Task"}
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
        onConfirm={handleConfirmDiscard}
        confirmText="Yes, discard"
        cancelText="Cancel"
      />
    </>
  );
}
