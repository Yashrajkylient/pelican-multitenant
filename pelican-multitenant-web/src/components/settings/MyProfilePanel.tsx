"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { ProfileSettingsFormValues, profileSettingsSchema } from "@/schemas/settingsValidation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { getPasswordRules } from "@/lib/passwordValidation";
import uploadFile from "@/lib/uploadFileV2";
import { changePassword } from "@/services/settingsService";
import { ChangePasswordPayload } from "@/types/settings";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { getErrorMessage } from "@/lib/utils";

const getInitials = (name?: string | null) => {
  if (!name) return "JS";
  const parts = name.split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const buildDefaults = (name?: string | null, email?: string | null): ProfileSettingsFormValues => ({
  name: name || "",
  email: email || "",
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
});

const getPasswordStrength = (p: string) => {
  const rules = getPasswordRules(p);
  const passed = Object.values(rules).filter(Boolean).length;

  return {
    rules,
    strength: passed, // 0–5
  };
};

export default function MyProfilePanel() {
  const { user, loading } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { update: updateSession } = useSession();
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const form = useForm<ProfileSettingsFormValues>({
    resolver: zodResolver(profileSettingsSchema),
    defaultValues: buildDefaults(user?.name, user?.email),
  });

  const password = form.watch("newPassword") || "";
  const currentPassword = form.watch("currentPassword") || "";
  const confirmPassword = form.watch("confirmPassword") || "";
  const { rules, strength: _strength } = getPasswordStrength(password);

  const passedCount = Object.values(rules).filter(Boolean).length;
  const totalRules = Object.keys(rules).length;

  const isPasswordValid = passedCount === totalRules;

  const isUpdatingPassword = Boolean(password || confirmPassword);
  const isPasswordChangeInvalid =
    isUpdatingPassword &&
    (!currentPassword.trim() || !isPasswordValid || password !== confirmPassword);

  useEffect(() => {
    form.reset(buildDefaults(user?.name, user?.email));
    setAvatarUrl(user?.profile_picture_url || user?.image || user?.avatar || undefined);
  }, [user, form]);

  const initials = useMemo(() => getInitials(user?.name), [user?.name]);

  const handlePhotoClick = () => {
    fileInputRef.current?.click();
  };

  const handlePhotoChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setUploadProgress(0);
      const { fileUrl } = await uploadFile(file, "profile-picture", setUploadProgress);
      setAvatarUrl(fileUrl);
    } catch (error: unknown) {
      toast({
        title: "Upload failed",
        description: getErrorMessage(error, "Unable to upload photo right now."),
        variant: "destructive",
      });
    } finally {
      setUploadProgress(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    form.reset(buildDefaults(user?.name, user?.email));
    setAvatarUrl(user?.profile_picture_url || user?.image || user?.avatar || undefined);
  };

  const onSubmit = async (values: ProfileSettingsFormValues) => {
    if (!user?.email) {
      toast({
        title: "Missing email",
        description: "Sign in again to refresh your session.",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsSaving(true);
      // Only treat as password update if user actually entered a NEW password.
      // This prevents browser autofill of current password from triggering validation/API calls.
      const isUpdatingPassword = Boolean(values.newPassword || values.confirmPassword);

      const payload: ChangePasswordPayload = {
        name: values.name.trim(),
        profile_picture_url: avatarUrl,
      };

      if (isUpdatingPassword) {
        payload.current_password = values.currentPassword;
        payload.new_password = values.newPassword;
      }

      await changePassword(payload);

      await updateSession({
        name: values.name.trim(),
        profile_picture_url: avatarUrl,
      });

      toast({
        title: "Profile updated",
        description: "Your personal details have been saved.",
      });

      form.reset({
        ...buildDefaults(values.name, values.email),
      });
      setIsEditing(false);
    } catch (error: unknown) {
      toast({
        title: "Update failed",
        description: getErrorMessage(error, "Unable to save profile changes."),
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-60 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="border-0 rounded-none">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between p-3 setting-content-header">
          <div>
            {/* <p className="text-sm font-semibold text-primary tracking-wide">My profile</p> */}
            <CardTitle className="text-2xl card-title">
              {isEditing ? "Edit My Profile" : "My Profile"}
            </CardTitle>
            <CardDescription className=" card-subtitle">
              View your personal information.
            </CardDescription>
          </div>
          <div className="flex gap-3 mt-0">
            {!isEditing && (
              <Button onClick={() => setIsEditing(true)}>Edit Personal Details</Button>
            )}
          </div>
        </CardHeader>
      </Card>
      {isEditing ? (
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            autoComplete="off"
            className="setting-content-block"
          >
            <Card className="setting-content-block-card">
              <div className="setting-content-block-card-inner">
                <div className="setting-content-block-card-left">
                  <h3 className="text-base font-semibold text-slate-1000">Personal details</h3>
                  <p className="text-sm text-muted-foreground">
                    Update your profile photo and name.
                  </p>
                </div>
                {/* <CardHeader className="setting-content-block-card-left">
                <CardTitle className="text-base font-semibold text-slate-1000"></CardTitle>
                <CardDescription className="text-sm text-muted-foreground"></CardDescription>
              </CardHeader> */}
                <div className="setting-content-block-card-right">
                  <CardContent className="setting-content-block-card-right-info">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-700">Photo</p>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-16 w-16 border-2 border-slate-200">
                          {avatarUrl && <AvatarImage src={avatarUrl} alt="Profile photo" />}
                          <AvatarFallback className="text-lg font-semibold">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        {/* <p className="text-xs text-muted-foreground">
                        Recommended size 512x512px, PNG or JPG.
                      </p> */}
                        <div className="flex items-center gap-2">
                          <input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            onChange={handlePhotoChange}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            className="orange-button"
                            onClick={handlePhotoClick}
                          >
                            {/* <Camera className="mr-2 h-4 w-4" /> */}
                            {avatarUrl ? "Change Photo" : "Upload Photo"}
                          </Button>
                        </div>

                        {uploadProgress !== null && (
                          <p className="text-xs text-muted-foreground">
                            Uploading... {uploadProgress}%
                          </p>
                        )}
                      </div>
                    </div>

                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Your name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email Address</FormLabel>
                          <FormControl>
                            <Input readOnly disabled {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </CardContent>
                </div>
              </div>
            </Card>

            <Card className="setting-content-block-card">
              <div className="setting-content-block-card-inner">
                <div className="setting-content-block-card-left">
                  <h3 className="text-base font-semibold text-slate-1000">Change Password</h3>
                  <p className="text-sm text-muted-foreground">
                    Keep your account secure by updating the password regularly.
                  </p>
                </div>
                <div className="setting-content-block-card-right">
                  <CardContent className="setting-content-block-card-right-info">
                    <input
                      type="text"
                      name="username"
                      autoComplete="username"
                      tabIndex={-1}
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        opacity: 0,
                        height: 0,
                        pointerEvents: "none",
                      }}
                    />

                    <FormField
                      control={form.control}
                      name="currentPassword"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel>Current Password</FormLabel>
                          <FormControl>
                            <div className=" pass-input">
                              <div className="relative">
                                <Input
                                  type={showCurrentPassword ? "text" : "password"}
                                  autoComplete="off"
                                  data-lpignore="true"
                                  data-form-type="other"
                                  placeholder="********"
                                  {...field}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                                >
                                  {showCurrentPassword ? (
                                    <EyeOff className="h-4 w-4" />
                                  ) : (
                                    <Eye className="h-4 w-4" />
                                  )}
                                </button>
                              </div>
                              <FormMessage />
                            </div>
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="newPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>New Password</FormLabel>
                          <FormControl>
                            <div className="relative pass-input">
                              <Input
                                type={showNewPassword ? "text" : "password"}
                                placeholder="********"
                                {...field}
                              />
                              <button
                                type="button"
                                onClick={() => setShowNewPassword(!showNewPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                              >
                                {showNewPassword ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </FormControl>

                          <div className="space-y-2">
                            <label></label>

                            {/* Password Strength Meter */}
                            <div className="pass-input">
                              <FormMessage />
                              <div className="w-full">
                                <div className="grid grid-flow-col gap-1 mt-2 max-w-[250px]">
                                  {[...Array(4)].map((_, i) => {
                                    // strength is based directly on number of rules passed
                                    const passed = passedCount;

                                    let barColor = "bg-gray-200";

                                    if (passed <= 2) barColor = "bg-red-500"; // Weak
                                    if (passed >= 3 && passed <= 4) barColor = "bg-orange-500"; // Medium
                                    if (passed === 5) barColor = "bg-green-600"; // Strong

                                    const isFilled = i < Math.min(passed, 4);

                                    return (
                                      <div
                                        key={i}
                                        className={` h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                                          isFilled ? barColor : "bg-gray-200"
                                        }`}
                                      />
                                    );
                                  })}
                                </div>

                                <div className="flex items-center mt-2 gap-x-1">
                                  <p className="text-sm font-medium text-gray-700">
                                    Password Strength:
                                  </p>

                                  {/* Strength label with color */}
                                  <span
                                    className={`text-sm font-bold
                            ${
                              !password
                                ? "text-gray-500"
                                : passedCount === 5
                                  ? "text-green-600"
                                  : passedCount >= 3
                                    ? "text-orange-500"
                                    : "text-red-500"
                            }`}
                                  >
                                    {!password
                                      ? "N/A"
                                      : passedCount === 5
                                        ? "Strong"
                                        : passedCount >= 3
                                          ? "Medium"
                                          : "Weak"}
                                  </span>
                                </div>

                                {/* LIVE CHECKLIST */}
                                {!!password && (
                                  <div className="mt-3 space-y-1 text-sm">
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={rules.length ? "text-green-600" : "text-red-500"}
                                      >
                                        {rules.length ? "✓" : "✗"}
                                      </span>
                                      <span>At least 8 characters</span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <span
                                        className={rules.lower ? "text-green-600" : "text-red-500"}
                                      >
                                        {rules.lower ? "✓" : "✗"}
                                      </span>
                                      <span>One lowercase letter</span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <span
                                        className={rules.upper ? "text-green-600" : "text-red-500"}
                                      >
                                        {rules.upper ? "✓" : "✗"}
                                      </span>
                                      <span>One uppercase letter</span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <span
                                        className={rules.number ? "text-green-600" : "text-red-500"}
                                      >
                                        {rules.number ? "✓" : "✗"}
                                      </span>
                                      <span>One number</span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <span
                                        className={
                                          rules.special ? "text-green-600" : "text-red-500"
                                        }
                                      >
                                        {rules.special ? "✓" : "✗"}
                                      </span>
                                      <span>One special character (e.g. !, @, #, $, %, &amp;)</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="confirmPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Confirm Password</FormLabel>
                          <FormControl>
                            <div className="relative pass-input">
                              <Input type="password" placeholder="********" {...field} />
                              <FormMessage />
                            </div>
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </CardContent>
                </div>
              </div>
            </Card>

            <div className="sticky bottom-0 z-10 flex justify-end gap-3 bg-white p-4 border-t mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                disabled={isSaving}
                className="text-sm text-[#4A4950] bg-[#C4D3F2]  hover:bg-[#C4D3F2] hover:text-[#4A4950] border-none min-w-[150px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSaving || isPasswordChangeInvalid}
                className="min-w-[150px]"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          </form>
        </Form>
      ) : (
        <div className="space-y-6 setting-content-block">
          <Card className="setting-content-block-card">
            <div className="setting-content-block-card-inner">
              <div className="setting-content-block-card-left">
                <h3 className="text-base font-semibold text-slate-1000">Personal details</h3>
                <p className="text-sm text-muted-foreground">View your personal information.</p>
              </div>
              <div className="setting-content-block-card-right">
                {/* <CardHeader className="flex flex-col gap-3 md:flex-col md:items-start md:justify-between p-3 setting-content-header">
            <CardTitle className="text-2xl card-title">Personal details</CardTitle>
            <CardDescription className=" card-subtitle">View your personal information.</CardDescription>
          </CardHeader> */}
                <CardContent className="setting-content-block-card-right-info">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-900">Photo</p>
                    <Avatar className="h-16 w-16 border-2 border-slate-200">
                      {avatarUrl && <AvatarImage src={avatarUrl} alt="Profile photo" />}
                      <AvatarFallback className="text-lg font-semibold">{initials}</AvatarFallback>
                    </Avatar>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Name
                    </p>
                    <div className="text-base break-words">{user?.name || "—"}</div>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Email Address
                    </p>
                    <div className="text-base break-words">{user?.email || "—"}</div>
                  </div>
                </CardContent>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
