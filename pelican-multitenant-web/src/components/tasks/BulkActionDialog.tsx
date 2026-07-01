"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { useForm, FormProvider } from "react-hook-form";
import { MultiSelect } from "../ui/multi-select";
import { toast } from "@/hooks/use-toast";
import { useTaskStore } from "@/store/useTaskStore";

interface BulkActionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  tenantUsers: { id: number; name: string }[];
  tenantLoading?: boolean;
  selectedTaskIds: number[];
}

type FormValues = {
  assignees: number[];
  priority: "low" | "medium" | "high" | "urgent" | "";
};

export default function BulkActionDialog({
  isOpen,
  onClose,
  tenantUsers,
  tenantLoading = false,
  selectedTaskIds,
}: BulkActionDialogProps) {
  const [selectedAction, setSelectedAction] = useState<"assign" | "reprioritise" | "delete" | null>(
    null
  );
  const [localLoading, setLocalLoading] = useState(false);
  const { bulkActionTasks } = useTaskStore();

  const form = useForm<FormValues>({
    defaultValues: {
      assignees: [],
      priority: "",
    },
  });

  const assigneeOptions = tenantUsers.map(user => ({
    value: Number(user.id),
    label: user.name,
  }));

  const handleSubmit = async (data: FormValues) => {
    if (!selectedAction) return;

    setLocalLoading(true);
    try {
      if (selectedAction === "assign") {
        await bulkActionTasks({
          task_ids: selectedTaskIds,
          action: "assign",
          assignee_ids: data.assignees,
        });
      } else if (selectedAction === "reprioritise") {
        if (!data.priority) {
          toast({
            title: "Error",
            description: "Please select a priority.",
            variant: "destructive",
          });
          return;
        }
        await bulkActionTasks({
          task_ids: selectedTaskIds,
          action: "reprioritise",
          priority: data.priority,
        });
      } else {
        await bulkActionTasks({
          task_ids: selectedTaskIds,
          action: "delete",
        });
      }

      toast({
        title: "Success",
        description: "Bulk action performed successfully",
        variant: "default",
      });
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setLocalLoading(false);
      form.reset();
      setSelectedAction(null);
      onClose();
    }
  };

  const handleStepCancel = () => {
    setSelectedAction(null);
    form.reset();
  };

  const handleDialogClose = () => {
    setSelectedAction(null);
    form.reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleDialogClose} isLoading={localLoading}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Action</DialogTitle>
          <DialogDescription>
            {selectedAction
              ? "Fill the details and confirm your action."
              : "Select an action to perform on selected tasks."}
          </DialogDescription>
        </DialogHeader>

        {!selectedAction && (
          <div className="flex flex-col gap-2">
            <div
              className="bg-[#E2E1F4] text-sm  p-2 rounded-md cursor-pointer hover:bg-[#CFCFF7]"
              onClick={() => setSelectedAction("assign")}
            >
              Assign
            </div>
            <div
              className="bg-[#E2E1F4] text-sm  p-2 rounded-md cursor-pointer hover:bg-[#CFCFF7]"
              onClick={() => setSelectedAction("reprioritise")}
            >
              Reprioritize
            </div>
            <div
              className="bg-[#E2E1F4] text-sm  p-2 rounded-md cursor-pointer hover:bg-[#CFCFF7]"
              onClick={() => setSelectedAction("delete")}
            >
              Archive
            </div>
          </div>
        )}

        {selectedAction && (
          <FormProvider {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              {selectedAction === "assign" && (
                <FormField
                  control={form.control}
                  name="assignees"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Assign To</FormLabel>
                      <FormControl>
                        <MultiSelect
                          options={assigneeOptions}
                          value={Array.isArray(field.value) ? field.value : []}
                          onChange={field.onChange}
                          placeholder="Select Assignees"
                          isLoading={tenantLoading}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {selectedAction === "reprioritise" && (
                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Priority</FormLabel>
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
              )}

              {selectedAction === "delete" && (
                <div className="text-sm">
                  This will archive the selected tasks. You can restore them later.
                </div>
              )}

              <div className="flex justify-end gap-2 mt-4">
                <Button type="button" variant="outline" onClick={handleStepCancel}>
                  Cancel
                </Button>
                <Button type="submit" loading={localLoading}>
                  Yes
                </Button>
              </div>
            </form>
          </FormProvider>
        )}
      </DialogContent>
    </Dialog>
  );
}
