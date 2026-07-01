import "react-datepicker/dist/react-datepicker.css";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldErrors, useForm } from "react-hook-form";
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
} from "../../components/ui/select";
import { UserFormValues, userFormSchema } from "@/schemas/userValidation";
import { convertToDatePickerFormat, convertToPlaceholderFormat } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Calendar } from "lucide-react";
import DatePicker from "react-datepicker";
import { Input } from "../../components/ui/input";
import ProfilePictureUpload from "@/app/admin/users/ProfileUpload";
import { RoleSummary } from "@/types/roleTypes";
import { Separator } from "../../components/ui/separator";
import { UploadedImage } from "@/app/admin/users/ProfileUpload";
import dayjs from "dayjs";
import { getRoles } from "@/services/roleService";
import { toast } from "@/hooks/use-toast";
import { useSettingsStore } from "@/store/useSettingsStore";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Dispatch, SetStateAction } from "react";
import type { TenantUser } from "@/types/tenantUserTypes";

export type UserSubmitPayload = UserFormValues & {
  id?: number;
  role_id: string;
  profile_picture_url: string | null | undefined;
};

interface UserFormProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "add" | "edit";
  userData?: TenantUser | null;
  onSubmit: (data: UserSubmitPayload) => void;
  setUserData: Dispatch<SetStateAction<TenantUser | null>>;
  loading: boolean;
}

export default function AddUsersForm({
  isOpen,
  onClose,
  mode,
  userData,
  onSubmit,
  loading,
}: UserFormProps) {
  const form = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    mode: "onChange",
    defaultValues: {
      name: "",
      email: "",
      phone_number: "",
      role: "",
      alternate_phone: "",
      alternate_email: "",
      address: "",
      city: "",
      state: "",
      postal_code: "",
      country: "United Kingdom",
      gender: "",
      date_of_birth: "",
      profile_picture_url: "",
    },
  });
  const date = useRef<DatePicker | null>(null);

  const [profile, setProfile] = useState<UploadedImage | null>(null);
  const [roles, setRoles] = useState<RoleSummary[]>([]);

  // Fetch roles on mount
  useEffect(() => {
    const fetchRoles = async () => {
      try {
        const response = await getRoles();
        setRoles(response?.data || []);
      } catch (error: unknown) {
        void error;
      }
    };
    fetchRoles();
  }, []);

  // Helper to get role ID from role name or ID
  const getRoleId = useCallback(
    (roleValue: string | undefined): string => {
      if (!roleValue) return "";
      // Check if it's already a numeric ID
      if (!isNaN(Number(roleValue))) return roleValue;
      // Otherwise, find role by name
      const foundRole = roles.find(r => r.name === roleValue);
      return foundRole ? foundRole.id.toString() : "";
    },
    [roles]
  );

  useEffect(() => {
    if (mode !== "edit" || !userData) return;

    const mappedData: UserFormValues = {
      name: userData.name || "",
      role: getRoleId(userData.role),
      email: userData.email || "",
      alternate_email: userData.alternate_email || "",
      phone_number: userData.phone_number || "",
      alternate_phone: userData.alternate_phone || "",
      address: userData.address || "",
      city: userData.city || "",
      state: userData.state || "",
      postal_code: userData.postal_code || "",
      country: userData.country || "United Kingdom",
      gender: userData.gender || "",
      date_of_birth: userData.date_of_birth || "",
      profile_picture_url: userData.profile_picture_url || "",
    };

    form.reset(mappedData);
    if (userData.profile_picture_url) {
      setProfile({
        id: `existing-${userData.id}`,
        name: "profile",
        size: 0,
        type: "image",
        url: userData.profile_picture_url,
        file: new File([], "profile"),
        progress: 100,
        status: "completed",
      });
    }
  }, [mode, userData, form, roles, getRoleId]);

  useEffect(() => {
    if (mode !== "add") return;
    form.reset({
      name: "",
      email: "",
      phone_number: "",
      role: "",
      alternate_phone: "",
      alternate_email: "",
      address: "",
      city: "",
      state: "",
      postal_code: "",
      country: "United Kingdom",
      gender: "",
      date_of_birth: "",
      profile_picture_url: "",
    });
    setProfile(null);
  }, [mode, form]);

  const handleSubmit = async (values: UserFormValues) => {
    try {
      const payload: UserSubmitPayload = {
        ...values,
        ...(mode === "edit" && userData?.id && { id: userData.id }),
        role_id: values.role,
        profile_picture_url: profile?.url ?? undefined,
      };

      onSubmit(payload);
    } catch {
      toast({
        title: "Error",
        description: "Could not save the customer. Please try again.",
        variant: "destructive",
      });
    }
  };

  const onInvalid = (_errors: FieldErrors<UserFormValues>) => {
    setTimeout(() => {
      const firstErrorElement = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (firstErrorElement) {
        firstErrorElement.focus();

        firstErrorElement.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 0);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} isLoading={loading}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{mode === "add" ? "Add New User" : "Edit User"}</DialogTitle>
          <DialogDescription>
            {mode === "add" ? "Add a new user to your pipeline." : "Update user information."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit, onInvalid)} className="space-y-6">
            {/* Basic Information */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Basic Information
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Full Name <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Enter full name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Role <span className="text-red-500">*</span>
                      </FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select role" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {roles.map(role => (
                            <SelectItem key={role.id} value={role.id.toString()}>
                              {role.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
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
                  name="alternate_email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Alternate Email Address</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="email@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="phone_number"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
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
                  name="alternate_phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Alternate Phone Number</FormLabel>
                      <FormControl>
                        <Input placeholder="+447123456789" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Address <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., 123 High Street" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="city"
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

                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        County <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Greater London" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="postal_code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Postcode <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., BL1 3AD" {...field} className="uppercase" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select country" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="United Kingdom">United Kingdom</SelectItem>
                          <SelectItem value="Ireland">Ireland</SelectItem>
                          <SelectItem value="France">France</SelectItem>
                          <SelectItem value="Germany">Germany</SelectItem>
                          <SelectItem value="Spain">Spain</SelectItem>
                          <SelectItem value="Italy">Italy</SelectItem>
                          <SelectItem value="Netherlands">Netherlands</SelectItem>
                          <SelectItem value="Belgium">Belgium</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="date_of_birth"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Date of Birth <span className="text-red-500">*</span>
                      </FormLabel>
                      <div className="relative">
                        <DatePicker
                          ref={date}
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
                          showYearDropdown
                          scrollableYearDropdown
                          yearDropdownItemNumber={100}
                          popperPlacement="bottom-start"
                        />
                        <button
                          type="button"
                          onClick={() => date.current?.setOpen(true)}
                          className="absolute inset-y-0 right-0 flex items-center pr-3"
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
                  name="gender"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Gender <span className="text-red-500">*</span>
                      </FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select gender" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <Separator className="my-6" />
              <ProfilePictureUpload
                picture={profile}
                onPictureChange={setProfile}
                maxFileSize={1}
                onUploadStateChange={() => {}}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="text-sm text-[#4A4950] bg-[#C4D3F2]  hover:bg-[#C4D3F2] hover:text-[#4A4950] border-none min-w-[150px]"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="min-w-[150px]"
                  disabled={loading}
                  loading={loading}
                >
                  {mode === "edit" ? "Update User" : "+ Add User"}
                </Button>
              </DialogFooter>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
