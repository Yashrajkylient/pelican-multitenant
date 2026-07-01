"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { Download, Eye, EyeOff } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { GET, HTTP_CALL } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Checkbox } from "../ui/checkbox";

type LoadingState = {
  download: boolean;
  reject: boolean;
  accept: boolean;
  submit: boolean;
};

const getDeleteSchema = (isDeleteRequest: boolean) =>
  z.object({
    tenant_name: z.string().min(1),
    delete_reason_id: !isDeleteRequest
      ? z.string().min(1, "Reason is required")
      : z.string().optional(),

    confirm_password: !isDeleteRequest
      ? z.string().min(1, "Password is required")
      : z.string().optional(),

    note: z.string().optional(),

    rememberMe: z.boolean().refine(val => val === true, {
      message: "You must confirm to delete your account",
    }),
  });

export default function DeleteAccountDialog({
  open,
  onClose,
  isDeleteRequest = false,
  user: propUser,
}: {
  open: boolean;
  onClose: () => void;
  isDeleteRequest?: boolean;
  user?: {
    id?: number;
    user_id?: string | number;
    tenant_name?: string;
    request_status?: string;
  } | null;
}) {
  const { user } = useAuth();
  const schema = getDeleteSchema(isDeleteRequest);
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      tenant_name: propUser?.tenant_name || user?.name || "",
      delete_reason_id: "",
      note: "",
      confirm_password: "",
      rememberMe: false,
    },
  });

  const [reasons, setReasons] = useState<Array<{ id: number; name: string }>>([]);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState<LoadingState>({
    download: false,
    reject: false,
    accept: false,
    submit: false,
  });
  const isAdmin =
    user?.role?.toLowerCase() === "admin" || user?.roleName?.toLowerCase() === "admin";

  const setActionLoading = (key: keyof LoadingState, value: boolean) => {
    setLoading(prev => ({ ...prev, [key]: value }));
  };

  const fetchReasons = useCallback(async () => {
    try {
      const res = await HTTP_CALL({ url: "help-support/account-delete-reasons", method: GET });
      setReasons(res?.data || []);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to fetch reasons"),
        variant: "destructive",
      });
    }
  }, []);

  useEffect(() => {
    if (open && !isDeleteRequest) {
      fetchReasons();
    }
  }, [open, isDeleteRequest, fetchReasons]);

  const handleSubmit = async (values: z.infer<typeof schema>) => {
    let shouldClose = false;
    try {
      const { rememberMe, ...submitValues } = values;
      setActionLoading(isDeleteRequest ? "accept" : "submit", true);
      await HTTP_CALL({
        url: `help-support/account-delete-request${isDeleteRequest ? `/${propUser?.id}` : ""}`,
        method: isDeleteRequest ? "PUT" : "POST",
        body: isDeleteRequest ? { status: "approved" } : submitValues,
      });
      toast(
        isDeleteRequest
          ? {
              title: "Account Delete Request Approved",
              description: "Your account delete request has been approved successfully.",
            }
          : {
              title: "Account Delete Request Raised",
              description: "Your account delete request has been raised successfully.",
            }
      );
      shouldClose = true;
    } catch (error: unknown) {
      const apiMessage =
        (error as { response?: { data?: { message?: string } }; message?: string } | null)?.response
          ?.data?.message || (error as { message?: string } | null)?.message;

      // If backend error is about password
      if (apiMessage?.toLowerCase().includes("password")) {
        form.setError("confirm_password", {
          type: "server",
          message: apiMessage,
        });
        return; // stop further handling
      }

      // fallback toast
      toast({
        title: "Error",
        description: apiMessage || "Failed to raise request.",
        variant: "destructive",
      });
    } finally {
      setActionLoading(isDeleteRequest ? "accept" : "submit", false);
      if (shouldClose) {
        form.reset();
        onClose();
      }
    }
  };

  const handleRequest = async () => {
    try {
      setActionLoading("reject", true);
      await HTTP_CALL({
        url: `help-support/account-delete-request/${propUser?.id}`,
        method: "PUT",
        body: { status: "rejected" },
      });
      toast({
        title: `Request Rejected`,
        description: `The account delete request has been rejected successfully.`,
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to process request."),
        variant: "destructive",
      });
    } finally {
      setActionLoading("reject", false);
      form.reset();
      onClose();
    }
  };

  const handleDownload = async () => {
    try {
      setActionLoading("download", true);
      const blob = await HTTP_CALL({
        method: "GET",
        url: `help-support/download-user-data${propUser ? `?user_id=${propUser?.user_id}` : ""}`,
        checkAuth: true,
        headers: { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
      });

      // Create a download link from the blob
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `user-data-${propUser?.user_id || user?.id || "unknown"}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to download Excel file."),
        variant: "destructive",
      });
    } finally {
      setActionLoading("download", false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto popup-background px-0 pb-0 delete-ticket-dialog">
        <DialogHeader className="px-4">
          <DialogTitle className="text-xl sm:text-2xl font-bold flex items-center mb-3">
            <Trash2 className="h-6 w-6 mr-3" />
            {isDeleteRequest ? "Account Delete Request" : "Account Delete"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6 labeloverlay-form">
            <div className="flex-wrap justify-between flex w-full gap-4 px-4 bg-white rounded-md pb-4">
              <div className="overlay-block width-100 bg-[#ECF1FA] p-4 rounded-t-md text-[#242424] text-base font-semibold">
                Account
              </div>
              {/* Title */}
              <FormField
                control={form.control}
                name="tenant_name"
                render={({ field }) => (
                  <FormItem className="overlay-block">
                    <FormLabel className="overlay-label">
                      Operative Name <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input disabled placeholder="Enter operative name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Category */}
              {!isDeleteRequest && (
                <>
                  <FormField
                    control={form.control}
                    name="delete_reason_id"
                    render={({ field }) => (
                      <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">
                          Reason <span className="text-red-500">*</span>
                        </FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select Reason" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {reasons.map(r => (
                              <SelectItem key={r.id} value={String(r.id)}>
                                {r.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="confirm_password"
                    render={({ field }) => (
                      <FormItem className="overlay-block">
                        <FormLabel className="overlay-label">
                          Confirm Password <span className="text-red-500">*</span>
                        </FormLabel>

                        <FormControl>
                          <div className="relative">
                            <Input
                              type={showConfirmPassword ? "text" : "password"}
                              placeholder="Enter confirm password"
                              {...field}
                              className="pr-10"
                            />

                            <button
                              type="button"
                              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            >
                              {showConfirmPassword ? (
                                <EyeOff className="h-5 w-5" />
                              ) : (
                                <Eye className="h-5 w-5" />
                              )}
                            </button>
                          </div>
                        </FormControl>

                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {/* Description */}
                  <FormField
                    control={form.control}
                    name="note"
                    render={({ field }) => (
                      <FormItem className="overlay-block width-100">
                        <FormLabel className="overlay-label">Notes (Optional)</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Describe the issue..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}
              <FormField
                control={form.control}
                name="rememberMe"
                render={({ field }) => (
                  <>
                    <FormItem className="overlay-block width-100 flex gap-1 items-center">
                      <FormControl>
                        <Checkbox
                          checked={field.value ?? false}
                          onCheckedChange={checked => field.onChange(!!checked)}
                        />
                      </FormControl>

                      <FormLabel className="text-sm font-medium cursor-pointer mt-0">
                        Are you sure you want to delete your account
                      </FormLabel>
                    </FormItem>
                    <FormMessage />
                  </>
                )}
              />
              <div className="w-full flex ">
                {isAdmin ? (
                  <Button
                    type="button"
                    onClick={handleDownload}
                    loading={loading.download}
                    className="sm:w-[200px] w-full bg-[#C4D3F2] border border-[#2924A8] text-[#2924A8] text-sm font-medium hover:bg-[#C4D3F2]"
                  >
                    <Download className="h-4 w-4 transition-transform group-hover:translate-y-0.5" />
                    Download User data
                  </Button>
                ) : null}
              </div>
              <p className=" text-center text-[#242424] text-sm ">
                Note: If you will login again within 90 days time period your account will be
                restored. If time period get’s over your account will be permanently deleted.
              </p>
            </div>
            {/* Footer */}
            <div className="flex justify-end gap-3 p-4 bg-white border-t border-[#ECF1FA] shadow-[0_-4px_10px_rgba(0,0,0,0.05)]">
              {isDeleteRequest ? (
                <>
                  <Button
                    variant="outline"
                    loading={loading.reject}
                    type="button"
                    onClick={() => {
                      handleRequest();
                    }}
                    className="sm:w-[150px] w-full"
                  >
                    Reject request
                  </Button>
                  <Button type="submit" loading={loading.accept} className="bg-orange-500">
                    Accept and delete
                  </Button>
                </>
              ) : (
                <Button loading={loading.submit} type="submit" className="sm:w-[150px] w-full">
                  Submit Request
                </Button>
              )}
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
