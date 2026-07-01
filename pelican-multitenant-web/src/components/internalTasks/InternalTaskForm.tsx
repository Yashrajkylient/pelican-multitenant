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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { InternalTaskFormValues, internalTaskFormSchema } from "@/schemas/internalTaskValidation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  convertToDatePickerFormat,
  convertToPlaceholderFormat,
  getErrorMessage,
} from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import DatePicker from "react-datepicker";
import { Input } from "@/components/ui/input";
import { InternalTask } from "@/types/internalTaskTypes";
import { MultiSelect } from "../ui/multi-select";
import { Textarea } from "@/components/ui/textarea";
import dayjs from "dayjs";
import { useForm } from "react-hook-form";
import { useInternalTaskStore } from "@/store/useInternalTaskStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useTenantUserStore } from "@/store/useTenantUserStore";
import { zodResolver } from "@hookform/resolvers/zod";

interface InternalTaskFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: InternalTaskFormValues) => Promise<void> | void;
  initialData?: InternalTask | null;
  isSubmitting: boolean;
  eventDate?: Date | null;
}

export default function InternalTaskForm({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isSubmitting,
  eventDate,
}: InternalTaskFormProps) {
  const stableInitialDataRef = useRef<InternalTask | null | undefined>(initialData);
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
  const { tenantUsers, fetchTenantUsers, loading: tenantLoading } = useTenantUserStore();
  const { categories, fetchCategories, loading: categoriesLoading } = useInternalTaskStore();
  const [showConfirm, setShowConfirm] = useState(false);
  const pendingNavigateRef = useRef<string | null>(null);
  const startDatePickerRef = useRef<DatePicker | null>(null);
  const endDatePickerRef = useRef<DatePicker | null>(null);
  const startTimeInputRef = useRef<HTMLInputElement | null>(null);
  const endTimeInputRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();
  const unsaved = useUnsavedChanges();
  const form = useForm<InternalTaskFormValues>({
    resolver: zodResolver(
      internalTaskFormSchema(originalStartDate ? { originalStartDate } : undefined)
    ),
    defaultValues: {
      title: "",
      category_id: "",
      description: "",
      assignees: [],
      start_date: dayjs().format("YYYY-MM-DD"),
      start_time: "",
      end_date: "",
      end_time: "",
      status: "pending",
      priority: "low",
      estimated_duration: "",
    },
  });

  useEffect(() => {
    fetchTenantUsers({ pagination_required: false });
    fetchCategories();
  }, [fetchTenantUsers, fetchCategories]);

  useEffect(() => {
    if (tenantLoading) return;
    if (tenantUsers.length !== 1) return;

    const singleUser = tenantUsers[0];
    if (!singleUser?.is_active) return;

    const onlyUserId = Number(singleUser.id);
    if (!onlyUserId) return;

    const currentAssignees = form.getValues("assignees") || [];
    if (currentAssignees.length === 0) {
      form.setValue("assignees", [onlyUserId], {
        shouldDirty: true,
        shouldTouch: true,
      });
    }
  }, [tenantLoading, tenantUsers, form]);

  // Load task data into form when editing
  useEffect(() => {
    if (isOpen) {
      if (stableInitialData) {
        form.reset({
          title: stableInitialData.title ?? "",
          category_id: stableInitialData.category_id ? String(stableInitialData.category_id) : "",
          description: stableInitialData.description ?? "",
          status: (stableInitialData.status as "pending" | "completed" | "cancelled") ?? "pending",
          priority: (stableInitialData.priority as "low" | "medium" | "high" | "urgent") ?? "low",
          start_date: stableInitialData.start_date
            ? dayjs(stableInitialData.start_date).format("YYYY-MM-DD")
            : dayjs().format("YYYY-MM-DD"),
          start_time: stableInitialData.start_time
            ? stableInitialData.start_time.substring(0, 5)
            : "",
          end_date: stableInitialData.end_date
            ? dayjs(stableInitialData.end_date).format("YYYY-MM-DD")
            : "",
          end_time: stableInitialData.end_time ? stableInitialData.end_time.substring(0, 5) : "",
          estimated_duration: stableInitialData.estimated_duration ?? "",
          assignees: stableInitialData.assignees
            ? stableInitialData.assignees
                .map(a =>
                  typeof a === "number" ? a : ((a as { user_id?: number } | null)?.user_id ?? 0)
                )
                .filter(Boolean)
            : [],
        });
      } else {
        form.reset({
          title: "",
          category_id: "",
          description: "",
          assignees: [],
          start_date: dayjs(eventDate ?? dayjs()).format("YYYY-MM-DD"),
          start_time: eventDate ? dayjs().format("HH:mm") : "",
          end_date: "",
          end_time: "",
          status: "pending",
          priority: "low",
          estimated_duration: "",
        });
      }
    }
  }, [isOpen, stableInitialData, form, eventDate]);

  // Handle form submission
  const handleSubmit = async (values: InternalTaskFormValues) => {
    try {
      await onSubmit(values);
      form.reset();
    } catch (error: unknown) {
      const _message = getErrorMessage(
        error,
        "Something went wrong while saving the internal task."
      );
    }
  };

  const isDirty = form.formState.isDirty;
  const handleClose = () => {
    if (isDirty) {
      setShowConfirm(true);
    } else {
      form.reset();
      onClose();
    }
  };
  const handleConfirmDiscard = () => {
    setShowConfirm(false);
    form.reset();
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
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto popup-background">
          <DialogHeader>
            <DialogTitle>
              {initialData ? "Edit Internal Task" : "Add New Internal Task"}
            </DialogTitle>
            <DialogDescription>
              {initialData
                ? "Update the details of this internal task."
                : "Add a new internal task to track work."}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-6 labeloverlay-form"
            >
              <div className="flex-wrap justify-between flex w-full gap-4">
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

                {/* Category */}
                <FormField
                  control={form.control}
                  name="category_id"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">Category</FormLabel>
                      <Select
                        onValueChange={value => field.onChange(value || "")}
                        value={field.value || undefined}
                      >
                        <FormControl>
                          <SelectTrigger isLoading={categoriesLoading}>
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {categories.map(category => (
                            <SelectItem key={category.id} value={String(category.id)}>
                              {category.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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
                          placeholder="Describe the task details..."
                          {...field}
                          value={field.value || ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Priority and Status */}

                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem className="overlay-block">
                      <FormLabel className="overlay-label">Priority</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select" />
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
                            <SelectValue placeholder="Select" />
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

                {/* Assign To */}
                <FormField
                  control={form.control}
                  name="assignees"
                  render={({ field }) => (
                    <FormItem className="overlay-block width-100">
                      <FormLabel className="overlay-label">
                        Assign To <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <MultiSelect
                          options={tenantUsers.map(user => ({
                            value: Number(user.id),
                            label: user.name,
                          }))}
                          value={Array.isArray(field.value) ? field.value : []}
                          onChange={field.onChange}
                          placeholder="Select"
                          isLoading={tenantLoading}
                          enableSearch={true}
                        />
                      </FormControl>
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

                {/* End Date and End Time */}

                <FormField
                  control={form.control}
                  name="end_date"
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
                  name="end_time"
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

                {/* Estimated Duration */}
                <FormField
                  control={form.control}
                  name="estimated_duration"
                  render={({ field }) => (
                    <FormItem className="overlay-block width-100">
                      <FormLabel className="overlay-label">Estimated duration</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter here" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter className="popup-footer-button">
                <Button variant="outline" type="button" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} loading={isSubmitting}>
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
