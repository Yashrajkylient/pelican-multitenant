"use client";

import * as z from "zod";
import { useEffect, useRef, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "@/hooks/use-toast";
import { setupPassword } from "@/lib/api";
import { OnBoardingLayout } from "@/components/signup/OnBoardingLayout";
import { getPasswordRules } from "@/lib/passwordValidation";
import { getErrorMessage } from "@/lib/utils";
import { getSearchParam } from "@/lib/nextNavigation";

const passwordSchema = z
  .object({
    newPassword: z
      .string()
      .min(1, "Password is required")
      .refine(p => getPasswordRules(p).length, { message: "At least 8 characters required" })
      .refine(p => getPasswordRules(p).lower, { message: "Must contain a lowercase letter" })
      .refine(p => getPasswordRules(p).upper, { message: "Must contain an uppercase letter" })
      .refine(p => getPasswordRules(p).number, { message: "Must contain a number" })
      .refine(p => getPasswordRules(p).special, {
        message: "Must contain a special character (e.g. !, @, #, $, %, &)",
      }),
    confirmPassword: z.string(),
  })
  .refine(data => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type FormValues = z.infer<typeof passwordSchema>;

function SetupPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token, setToken] = useState("");
  const hasCapturedTokenRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (hasCapturedTokenRef.current) {
      return;
    }
    const urlToken = getSearchParam(searchParams, "token") || "";
    if (!urlToken) return;

    hasCapturedTokenRef.current = true;
    setToken(urlToken);
    router.replace("/setup-password");
  }, [router, searchParams]);

  const form = useForm<FormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      newPassword: "",
      confirmPassword: "",
    },
    mode: "onChange",
  });

  const onSubmit = async (data: FormValues) => {
    if (!token) {
      toast({
        variant: "destructive",
        title: "Invalid link",
        description: "The setup link is invalid or has expired.",
      });
      return;
    }

    setSubmitting(true);
    try {
      await setupPassword(token, data.newPassword);
      toast({
        title: "Password set successfully",
        description: "You can now sign in with your new password.",
      });
      router.push("/login");
    } catch (error: unknown) {
      const message = getErrorMessage(
        error,
        "We couldn't set your password. Please try again or request a new link."
      );
      toast({
        variant: "destructive",
        title: "Unable to set password",
        description: message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // if (!token) {
  //   notFound();
  // }

  const newPasswordValue = form.watch("newPassword");
  const rules = getPasswordRules(newPasswordValue);
  const passedCount = Object.values(rules).filter(Boolean).length;
  const totalRules = Object.keys(rules).length;

  return (
    <OnBoardingLayout>
      <div className="leyout-in-bottom">
        <div className="leyout-in-bottom-inner p-8 lg:p-0">
          <div className="text-left">
            <h1 className="text-3xl font-bold text-gray-900">Set Your Password</h1>
            <p className="mt-2 text-gray-600">
              Create your new strong password. It must be at least 8 characters and include
              uppercase, lowercase, number, and a special character.
            </p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 flex flex-col flex-grow">
              <div className="space-y-6">
                {/* New Password */}
                <FormField
                  control={form.control}
                  name="newPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        New Password <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="Enter new password"
                            {...field}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                          >
                            {showPassword ? (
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

                {/* Password Strength Meter */}
                <div>
                  <div className="flex gap-1 mt-2">
                    {[...Array(4)].map((_, i) => {
                      const passed = passedCount;

                      let barColor = "bg-gray-200";
                      if (passed <= 2) barColor = "bg-red-500"; // Weak
                      if (passed >= 3 && passed <= 4) barColor = "bg-orange-500"; // Medium
                      if (passed === totalRules) barColor = "bg-green-600"; // Strong

                      const isFilled = i < Math.min(passed, 4);

                      return (
                        <div
                          key={i}
                          className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                            isFilled ? barColor : "bg-gray-200"
                          }`}
                        />
                      );
                    })}
                  </div>

                  <div className="flex items-center mt-2 gap-x-1">
                    <p className="text-sm font-medium text-gray-700">Password Strength:</p>
                    <span
                      className={`text-sm font-bold
                        ${
                          !newPasswordValue
                            ? "text-gray-500"
                            : passedCount === totalRules
                              ? "text-green-600"
                              : passedCount >= 3
                                ? "text-orange-500"
                                : "text-red-500"
                        }`}
                    >
                      {!newPasswordValue
                        ? "N/A"
                        : passedCount === totalRules
                          ? "Strong"
                          : passedCount >= 3
                            ? "Medium"
                            : "Weak"}
                    </span>
                  </div>
                </div>

                {/* Live checklist */}
                {!!newPasswordValue && (
                  <div className="mt-3 space-y-1 text-sm">
                    <div className="flex items-center gap-2">
                      <span className={rules.length ? "text-green-600" : "text-red-500"}>
                        {rules.length ? "✓" : "✗"}
                      </span>
                      <span>At least 8 characters</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={rules.lower ? "text-green-600" : "text-red-500"}>
                        {rules.lower ? "✓" : "✗"}
                      </span>
                      <span>One lowercase letter</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={rules.upper ? "text-green-600" : "text-red-500"}>
                        {rules.upper ? "✓" : "✗"}
                      </span>
                      <span>One uppercase letter</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={rules.number ? "text-green-600" : "text-red-500"}>
                        {rules.number ? "✓" : "✗"}
                      </span>
                      <span>One number</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={rules.special ? "text-green-600" : "text-red-500"}>
                        {rules.special ? "✓" : "✗"}
                      </span>
                      <span>One special character (e.g. !, @, #, $, %, &amp;)</span>
                    </div>
                  </div>
                )}

                {/* Confirm Password */}
                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Confirm Password <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showConfirmPassword ? "text" : "password"}
                            placeholder="Confirm password"
                            {...field}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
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
              </div>

              <div className="mt-auto pt-6">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={submitting || !form.formState.isValid}
                >
                  {submitting ? "Setting Password..." : "Set Password"}
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </div>
    </OnBoardingLayout>
  );
}

export default function SetupPasswordPage() {
  return (
    <Suspense
      fallback={
        <OnBoardingLayout>
          <div className="leyout-in-bottom">
            <div className="leyout-in-bottom-inner p-8 lg:p-0">
              <div className="text-left">
                <h1 className="text-3xl font-bold text-gray-900">Set Your Password</h1>
                <p className="mt-2 text-gray-600">Loading...</p>
              </div>
            </div>
          </div>
        </OnBoardingLayout>
      }
    >
      <SetupPasswordForm />
    </Suspense>
  );
}
