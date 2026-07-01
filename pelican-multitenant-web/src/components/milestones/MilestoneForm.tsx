"use client";

import "react-datepicker/dist/react-datepicker.css";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { MilestoneFormValues, milestoneFormSchema } from "@/schemas/milestoneValidation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { convertToDatePickerFormat, convertToPlaceholderFormat } from "@/lib/utils";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Calendar } from "lucide-react";
import DatePicker from "react-datepicker";
import { Input } from "@/components/ui/input";
import { MultiSelect } from "@/components/ui/multi-select";
import { SiteVisit } from "@/types/siteVisitTypes";
import { SiteVisitTask } from "@/types/siteVisitTypes";
import { Textarea } from "@/components/ui/textarea";
import dayjs from "dayjs";
import { getSiteVisitsByProjectId } from "@/services/siteVisitService";
import { useForm } from "react-hook-form";
import { useSettingsStore } from "@/store/useSettingsStore";
import { zodResolver } from "@hookform/resolvers/zod";
type MilestoneInitialData = Partial<MilestoneFormValues> & {
  id?: number;
  due_date?: string | null;
  tasks?: { id?: number | null }[];
  task_ids?: number[];
};

interface MilestoneFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: MilestoneFormValues) => Promise<void> | void;
  initialData?: MilestoneInitialData;
  isSubmitting: boolean;
  projectId?: number | string;
}

export default function MilestoneForm({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isSubmitting,
  projectId,
}: MilestoneFormProps) {
  const stableInitialDataRef = useRef<MilestoneInitialData | undefined>(initialData);
  useEffect(() => {
    const prevId = stableInitialDataRef.current?.id;
    const nextId = initialData?.id;
    if (prevId !== nextId) {
      stableInitialDataRef.current = initialData;
    }
  }, [initialData]);
  const stableInitialData = stableInitialDataRef.current;
  const datePickerRef = useRef<DatePicker | null>(null);
  const [visits, setVisits] = useState<SiteVisit[]>([]);
  const [visitsLoading, setVisitsLoading] = useState(false);

  const form = useForm<MilestoneFormValues>({
    resolver: zodResolver(milestoneFormSchema),
    defaultValues: {
      title: "",
      description: "",
      target_date: dayjs().format("YYYY-MM-DD"),
      status: "pending",
      visit_id: undefined,
      task_ids: [],
    },
  });

  // Fetch visits when projectId is available
  useEffect(() => {
    const fetchData = async () => {
      if (!projectId) return;

      // Fetch visits
      setVisitsLoading(true);
      try {
        const visitsRes = await getSiteVisitsByProjectId(projectId);
        setVisits(visitsRes.data || []);
      } catch (error) {
        setVisits([]);
      } finally {
        setVisitsLoading(false);
      }
    };

    if (isOpen && projectId) {
      fetchData();
    }
  }, [isOpen, projectId]);

  const selectedVisitId = form.watch("visit_id");

  const availableTasks: SiteVisitTask[] = useMemo(() => {
    if (!visits || visits.length === 0) return [];
    if (selectedVisitId) {
      const visit = visits.find(v => v.id === Number(selectedVisitId));
      return visit?.tasks ?? [];
    }
    return [];
  }, [selectedVisitId, visits]);

  useEffect(() => {
    // If no visit is selected, clear tasks.
    if (!selectedVisitId) {
      form.setValue("task_ids", [], { shouldDirty: true, shouldTouch: true });
      return;
    }

    // Wait until visits (and the specific visit) are loaded before pruning task_ids.
    const visit = visits.find(v => v.id === Number(selectedVisitId));
    if (!visit) {
      // Visits for this project/visit_id not loaded yet; don't touch task_ids.
      return;
    }

    const allowedTaskIds = (visit.tasks ?? [])
      .map(task => task.id)
      .filter((id): id is number => typeof id === "number");
    const currentTaskIds = form.getValues("task_ids") || [];
    const filteredTaskIds = currentTaskIds.filter(id => allowedTaskIds.includes(id));

    if (filteredTaskIds.length !== currentTaskIds.length) {
      form.setValue("task_ids", filteredTaskIds, { shouldDirty: true, shouldTouch: true });
    }
  }, [selectedVisitId, visits, form]);

  // Reset with initial data when editing
  useEffect(() => {
    if (!isOpen) return;

    if (stableInitialData) {
      const rawDate = stableInitialData.due_date ?? stableInitialData.target_date;

      const taskIdsFromTasks =
        stableInitialData.tasks
          ?.map(t => t.id)
          .filter((id): id is number => typeof id === "number") ?? [];

      const initialTaskIds =
        stableInitialData.task_ids && Array.isArray(stableInitialData.task_ids)
          ? stableInitialData.task_ids.filter((id): id is number => typeof id === "number")
          : taskIdsFromTasks;

      form.reset({
        ...stableInitialData,
        target_date: rawDate ? dayjs(rawDate).format("YYYY-MM-DD") : dayjs().format("YYYY-MM-DD"),
        description: stableInitialData.description || "",
        visit_id: stableInitialData.visit_id || undefined,
        task_ids: initialTaskIds,
      });
    } else {
      form.reset({
        title: "",
        description: "",
        target_date: dayjs().format("YYYY-MM-DD"),
        status: "pending",
        visit_id: undefined,
        task_ids: [],
      });
    }
  }, [isOpen, stableInitialData, form]);

  const handleSubmit = async (values: MilestoneFormValues) => {
    await onSubmit(values);
    form.reset();
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={open => {
        if (!open) {
          form.reset();
        }
        onClose();
      }}
    >
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto popup-background">
        <DialogHeader className="text-left">
          <DialogTitle>{initialData ? "Edit Milestone" : "Add New Milestone"}</DialogTitle>
          <DialogDescription>
            {initialData
              ? "Update the details for this milestone."
              : "Create a new milestone to break this project into manageable phases."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6 labeloverlay-form">
            <div className="flex-wrap justify-between flex w-full gap-4">
              {/* Title */}
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem className="overlay-block width-100">
                    <FormLabel className="overlay-label">
                      Milestone Title <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Phase 1 - Site Preparation" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Description */}
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="overlay-block width-100">
                    <FormLabel className="overlay-label">Description</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe the milestone objectives..."
                        rows={3}
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Target Date */}
              <FormField
                control={form.control}
                name="target_date"
                render={({ field }) => (
                  <FormItem className="overlay-block date-pikar">
                    <FormLabel className="overlay-label">
                      Target Date <span className="text-red-500">*</span>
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
                          field.onChange(date ? dayjs(date).format("YYYY-MM-DD") : "")
                        }
                        dateFormat={convertToDatePickerFormat(
                          useSettingsStore.getState().dateFormat
                        )}
                        placeholderText={convertToPlaceholderFormat(
                          useSettingsStore.getState().dateFormat
                        )}
                        className="block w-full rounded-md border border-input bg-background px-3 py-2.5 pr-10 text-sm outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                        popperPlacement="bottom-start"
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 flex items-center pr-6 cal-icon"
                        onClick={() => datePickerRef.current?.setOpen(true)}
                      >
                        <Calendar className="h-4 w-4 text-gray-400" />
                      </button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Status */}
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem className="overlay-block">
                    <FormLabel className="overlay-label">
                      Status <span className="text-red-500">*</span>
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                      disabled={!initialData || initialData.status === "completed"}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Visit */}
              <FormField
                control={form.control}
                name="visit_id"
                render={({ field }) => (
                  <FormItem className="overlay-block width-100">
                    <FormLabel className="overlay-label">Visit</FormLabel>
                    <Select
                      onValueChange={val =>
                        field.onChange(val === "none" ? undefined : Number(val))
                      }
                      value={field.value ? String(field.value) : "none"}
                      disabled={visitsLoading}
                    >
                      <FormControl>
                        <SelectTrigger isLoading={visitsLoading}>
                          <SelectValue placeholder="Select Visit" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">Select Visit</SelectItem>
                        {visits?.length ? (
                          visits.map(visit => (
                            <SelectItem key={visit.id} value={String(visit.id)}>
                              {visit.title}
                            </SelectItem>
                          ))
                        ) : (
                          <SelectItem disabled value="no-visits">
                            No visits found
                          </SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Task - Multi Select */}
              <FormField
                control={form.control}
                name="task_ids"
                render={({ field }) => (
                  <FormItem className="overlay-block width-100">
                    <FormLabel className="overlay-label">Tasks</FormLabel>
                    <FormControl>
                      <MultiSelect
                        options={availableTasks
                          .filter(task => task.id !== undefined)
                          .map(task => ({
                            value: task.id!,
                            label: task.title || `Task #${task.id}`,
                          }))}
                        value={Array.isArray(field.value) ? field.value : []}
                        onChange={field.onChange}
                        placeholder="Select Tasks"
                        isLoading={visitsLoading}
                        disabled={visitsLoading}
                        emptyMessage="No tasks found"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter className="flex flex-nowrap flex-row gap-2 justify-end">
              <Button variant="outline" type="button" onClick={onClose} className="w-[150px]">
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                loading={isSubmitting}
                className="w-[150px]"
              >
                {initialData ? "Save Changes" : "Add Milestone"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
