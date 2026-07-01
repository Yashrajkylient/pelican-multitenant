"use client";

import * as z from "zod";

import { Eye, EyeOff } from "lucide-react";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

import { Button } from "@/components/ui/button";
import { HTTP_CALL } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { OnBoardingLayout } from "./OnBoardingLayout";
import { getPasswordRules } from "@/lib/passwordValidation";
import { syncSessionWithUserData } from "@/lib/session";
import { toast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { getErrorMessage } from "@/lib/utils";

const getPasswordStrength = (p: string) => {
  const rules = getPasswordRules(p);
  const passed = Object.values(rules).filter(Boolean).length;

  return {
    rules,
    strength: passed, // 0–5
  };
};

// 1. Define the Zod schema for password validation
const passwordSchema = z
  .object({
    password: z
      .string()
      .min(1, "Password is required")
      .refine(p => getPasswordRules(p).length, {
        message: "At least 8 characters required",
      })
      .refine(p => getPasswordRules(p).lower, {
        message: "Must contain a lowercase letter",
      })
      .refine(p => getPasswordRules(p).upper, {
        message: "Must contain an uppercase letter",
      })
      .refine(p => getPasswordRules(p).number, {
        message: "Must contain a number",
      })
      .refine(p => getPasswordRules(p).special, {
        message: "Must contain a special character (e.g. !, @, #, $, %, &)",
      }),

    confirmPassword: z.string(),
  })
  .refine(data => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type FormValues = z.infer<typeof passwordSchema>;

// 2. Update props to accept the user's email
interface CreatePasswordScreenProps {
  onContinue: () => void;
  email: string; // Needed for the API payload
}

export const CreatePasswordScreen = ({ onContinue, email: _email }: CreatePasswordScreenProps) => {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, _setShowConfirmPassword] = useState(false);
  const { update } = useSession();

  const form = useForm<FormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  // Watch the password field to update the strength meter
  const password = form.watch("password");

  const { rules } = getPasswordStrength(password);

  const passedCount = Object.values(rules).filter(Boolean).length;
  const totalRules = Object.keys(rules).length;

  const _isPasswordValid = passedCount === totalRules;

  // 3. Define the submit handler
  const handleSubmit = async (data: FormValues) => {
    const payload = {
      password: data.password,
    };

    try {
      await HTTP_CALL({
        url: "register/update-password",
        method: "PUT",
        body: payload,
        checkAuth: true,
      });

      // Update session with latest user data from /auth/me
      if (update) {
        await syncSessionWithUserData(update);
      }

      onContinue();
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: getErrorMessage(error, "Could not set your password."),
      });
    }
  };

  return (
    <OnBoardingLayout>
      <div className="leyout-in-bottom">
        <div className="leyout-in-bottom-inner p-8 lg:p-0">
          {/* Header and Progress Bar */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <p className="text-sm">Step 3 of 4</p>
              <p className="text-sm">50% Complete</p>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5 mb-6">
              <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: "50%" }}></div>
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Create a Password</h1>
            <p className="mt-2 text-gray-600">
              Create strong password. Must include a special character, number and be at least 8
              characters.
            </p>
          </div>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="mt-8 flex flex-col flex-grow"
            >
              {/* ADDED this div to group the main form content */}
              <div className="space-y-6">
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Password <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="Enter your password"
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
                          className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                            isFilled ? barColor : "bg-gray-200"
                          }`}
                        />
                      );
                    })}
                  </div>

                  <div className="flex items-center mt-2 gap-x-1">
                    <p className="text-sm font-medium text-gray-700">Password Strength:</p>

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
                </div>

                {/* LIVE CHECKLIST */}
                {!!password && (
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
                            placeholder="Confirm your password"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="mt-auto pt-6">
                <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Saving..." : "Continue"}
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </div>
    </OnBoardingLayout>
  );
};
