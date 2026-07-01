"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "../ui/confirm-modal";
import { HTTP_CALL } from "@/lib/api";
import { Headset } from "lucide-react";
import { Input } from "@/components/ui/input";
import React from "react";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { getErrorMessage } from "@/lib/utils";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

type TicketCategory = { id: number; title: string };
type TicketModule = { id: number; name: string };

/* ---------------- schema ---------------- */

const raiseTicketSchema = z.object({
  title: z.string().min(1, "Title is required").max(1000, "Title must be at most 1000 characters"),
  description: z
    .string()
    .min(10, "Description must be at least 10 characters")
    .max(1000, "Description must be at most 1000 characters")
    .optional(),
  category_id: z.string().min(1, "Category is required"),
  module_id: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  submitter_name: z.string().min(1, "Name is required"),
  submitter_designation: z.string().optional(),
  submitter_email: z.string().min(1, "Email or phone is required").email("Enter a valid email"),
});

type RaiseTicketForm = z.infer<typeof raiseTicketSchema>;

/* ---------------- component ---------------- */

export default function RaiseTicketDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [categories, setCategories] = useState<TicketCategory[]>([]);
  const [modules, setModules] = useState<TicketModule[]>([]);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [moduleLoading, setModuleLoading] = useState(false);
  const fetchedRef = React.useRef(false);
  const [confirmModal, setConfirmModal] = useState<null | {
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    onConfirm: () => void;
  }>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const { user } = useAuth();
  const form = useForm<RaiseTicketForm>({
    resolver: zodResolver(raiseTicketSchema),
    mode: "onSubmit",
    defaultValues: {
      title: "",
      description: "",
      category_id: "",
      module_id: "",
      priority: "low",
      submitter_name: user?.name || "",
      submitter_designation: user?.role || "",
      submitter_email: user?.email || "",
    },
  });

  const getCategories = useCallback(async () => {
    try {
      setCategoryLoading(true);
      const response = await HTTP_CALL({
        url: "help-support/categories",
        method: "GET",
      });
      setCategories((response?.data ?? []) as TicketCategory[]);
    } catch (error) {
      toast({
        title: "Failed to load categories",
        variant: "destructive",
      });
    } finally {
      setCategoryLoading(false);
    }
  }, []);

  const getModules = useCallback(async () => {
    try {
      setModuleLoading(true);
      const response = await HTTP_CALL({
        url: "help-support/modules",
        method: "GET",
      });
      setModules((response?.data ?? []) as TicketModule[]);
    } catch (error) {
      toast({
        title: "Failed to load modules",
        variant: "destructive",
      });
    } finally {
      setModuleLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    if (fetchedRef.current) return;

    fetchedRef.current = true;

    const fetchData = async () => {
      try {
        await Promise.all([getCategories(), getModules()]);
      } catch (error) {}
    };

    fetchData();
  }, [open, getCategories, getModules]);

  const handleCloseConfirmModal = () => {
    setConfirmModal(null);
  };

  const handleSubmit = (data: RaiseTicketForm) => {
    setConfirmModal({
      isOpen: true,
      title: "Confirm ticket submission",
      message: `Are you sure you want to raise this ticket?`,
      confirmText: "Yes, Raise Ticket",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const payload = {
            ...data,
            category_id: Number(data.category_id),
            module_id: Number(data.module_id),
            documents: documents.map(d => d.url),
            submitter_email: user?.email || "",
            submitter_name: user?.name || "",
            submitter_designation: user?.role || "",
          };

          await HTTP_CALL({
            url: "help-support/create-ticket",
            method: "POST",
            body: payload,
          });

          toast({
            title: "Ticket Raised",
            description: "Your ticket has been created successfully.",
          });
          onClose();
        } catch (error: unknown) {
          toast({
            title: "Error",
            description: getErrorMessage(error, "Failed to raise ticket."),
            variant: "destructive",
          });
        } finally {
          setConfirmLoading(false);
          handleCloseConfirmModal();
        }
      },
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent
          className="
          max-w-3xl
          p-6
          top-1/2
          translate-y-[-50%]
          max-h-[90vh]
          overflow-auto
        "
        >
          <DialogHeader>
            <DialogTitle className="text-xl sm:text-2xl font-bold flex items-center mb-3">
              <Headset className="h-6 w-6 mr-3" /> Raise a ticket
            </DialogTitle>
          </DialogHeader>

          <Form {...form}>
            <div className="bg-white border border-[#ECF1FA] rounded-lg p-4 pt-7 pb-0 labeloverlay-form">
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
                <div className="sm:flex block gap-4">
                  {/* Title */}

                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem className="w-full overlay-block mo-100 mb-6 sm:mb-0">
                        <FormLabel className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 overlay-label">
                          Ticket Title <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            className="w-full border rounded-md px-3 py-2 focus:ring-2 focus:ring-[#FF5500] outline-none"
                            placeholder="Enter ticket title"
                            {...field}
                          />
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
                      <FormItem className="w-full overlay-block mo-100 mb-6 sm:mb-0">
                        <FormLabel className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 overlay-label">
                          Category <span className="text-red-500">*</span>
                        </FormLabel>

                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                          disabled={categoryLoading}
                        >
                          <FormControl>
                            <SelectTrigger isLoading={categoryLoading}>
                              <SelectValue placeholder="Select Category" />
                            </SelectTrigger>
                          </FormControl>

                          <SelectContent>
                            {categories.length ? (
                              categories.map(category => (
                                <SelectItem key={category.id} value={String(category.id)}>
                                  {category.title}
                                </SelectItem>
                              ))
                            ) : (
                              <SelectItem disabled value="no-category">
                                No categories found
                              </SelectItem>
                            )}
                          </SelectContent>
                        </Select>

                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="sm:flex block gap-4">
                  {/* Priority */}
                  <FormField
                    control={form.control}
                    name="priority"
                    render={({ field }) => (
                      <FormItem className="w-full overlay-block mo-100 mb-6 sm:mb-0">
                        <FormLabel className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 overlay-label">
                          Priority <span className="text-red-500">*</span>
                        </FormLabel>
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

                  {/* Module */}
                  <FormField
                    control={form.control}
                    name="module_id"
                    render={({ field }) => (
                      <FormItem className="w-full overlay-block mo-100 mb-6 sm:mb-0">
                        <FormLabel className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 overlay-label">
                          Module
                        </FormLabel>

                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                          disabled={moduleLoading}
                        >
                          <FormControl>
                            <SelectTrigger isLoading={moduleLoading}>
                              <SelectValue placeholder="Select Module" />
                            </SelectTrigger>
                          </FormControl>

                          <SelectContent>
                            {modules.length ? (
                              modules.map(module => (
                                <SelectItem key={module.id} value={String(module.id)}>
                                  {module.name}
                                </SelectItem>
                              ))
                            ) : (
                              <SelectItem disabled value="no-module">
                                No modules found
                              </SelectItem>
                            )}
                          </SelectContent>
                        </Select>

                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="sm:flex block gap-4">
                  {/* Description */}
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem className="width-100 overlay-block mo-100 mb-6 sm:mb-0">
                        <FormLabel className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 overlay-label">
                          Description
                        </FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Describe the issue..."
                            {...field}
                            value={field.value || ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="submitterinfo-section">
                  <h3 className="text-lg font-semibold mb-5">Submitter info</h3>
                  <div className="sm:flex block gap-4 mb-6">
                    {/* Name */}
                    <FormField
                      control={form.control}
                      name="submitter_name"
                      disabled={true}
                      render={({ field }) => (
                        <FormItem className="w-full overlay-block mo-100 mb-6 sm:mb-0">
                          <FormLabel className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 overlay-label">
                            Name <span className="text-red-500">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="Enter name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Designation */}
                    <FormField
                      control={form.control}
                      name="submitter_designation"
                      disabled={true}
                      render={({ field }) => (
                        <FormItem className="w-full overlay-block mo-100 mb-6 sm:mb-0">
                          <FormLabel className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 overlay-label">
                            Designation
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="Enter designation" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="sm:flex block gap-4 mb-6">
                    {/* Email / Phone */}
                    <FormField
                      control={form.control}
                      name="submitter_email"
                      disabled={true}
                      render={({ field }) => (
                        <FormItem className="w-full overlay-block mo-100 mb-6 sm:mb-0">
                          <FormLabel className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 overlay-label">
                            Email / Phone
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="Enter email or phone" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Upload */}
                <DocumentUpload
                  documents={documents}
                  onDocumentsChange={setDocuments}
                  maxFiles={10}
                  onUploadStateChange={setIsUploading}
                  folder="HelpSupportDoc"
                />

                {/* Footer */}
                <div className="sticky bottom-[-25px] bg-white border-t border-[#F2F4F7] -m-4 mt-6">
                  <div className="flex justify-end gap-3 px-4 py-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={onClose}
                      className="px-8 w-[120px]"
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={isUploading} className="px-8 w-[120px]">
                      Raise Ticket
                    </Button>
                  </div>
                </div>
              </form>
            </div>
          </Form>
        </DialogContent>
      </Dialog>
      {confirmModal && (
        <ConfirmationModal
          isOpen={confirmModal.isOpen}
          onClose={handleCloseConfirmModal}
          onConfirm={confirmModal.onConfirm}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmText={confirmModal.confirmText}
          isLoading={confirmLoading}
        />
      )}
    </>
  );
}
