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
import { KeyboardEvent, useEffect, useRef, useState, type ClipboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { HTTP_CALL } from "@/lib/api";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { OnBoardingLayout } from "./OnBoardingLayout";
import { getPasswordRules } from "@/lib/passwordValidation";
import { syncSessionWithUserData } from "@/lib/session";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useToast } from "@/hooks/use-toast";
import { zodResolver } from "@hookform/resolvers/zod";
import { getErrorMessage } from "@/lib/utils";

// --- Schemas ---
const emailSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
});

const resetPasswordSchema = z
  .object({
    newPassword: z.string().refine(pwd => Object.values(getPasswordRules(pwd)).every(Boolean), {
      message:
        "Password must be at least 8 characters and include uppercase, lowercase, number, and special character",
    }),
    confirmPassword: z.string(),
  })
  .refine(data => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type EmailFormValues = z.infer<typeof emailSchema>;
type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

const getPasswordStrength = (p: string) => {
  const rules = getPasswordRules(p);
  const passed = Object.values(rules).filter(Boolean).length;

  return {
    rules,
    strength: passed, // 0–5
  };
};

// --- Main Component ---
export const ForgotPasswordScreen = () => {
  const [step, setStep] = useState<"enter-email" | "enter-otp" | "reset-password">("enter-email");
  const [userEmail, setUserEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const { update } = useSession();

  // STEP 1: Send OTP
  const handleEmailSubmit = async (data: EmailFormValues) => {
    try {
      await HTTP_CALL({
        url: "auth/forgot-password",
        method: "POST",
        body: { email: data.email },
        checkAuth: false,
      });
      toast({ title: "OTP Sent!", description: "Check your inbox for the verification code." });
      setUserEmail(data.email);
      setResetToken("");
      setStep("enter-otp");
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Request Failed",
        description: getErrorMessage(error, "Could not send OTP. Please try again."),
      });
    }
  };

  // STEP 2: Verify OTP
  const handleOtpSubmit = async (otp: string) => {
    setIsSubmitting(true);
    try {
      const result = await HTTP_CALL({
        url: "auth/verify-otp",
        method: "POST",
        body: { email: userEmail, otp },
        checkAuth: false,
      });

      const nextResetToken = result?.data?.reset_token;
      if (!nextResetToken) {
        throw new Error("Reset token not found. Please resend OTP and try again.");
      }
      setResetToken(nextResetToken);

      toast({ title: "OTP Verified!", description: "Now you can reset your password." });
      setStep("reset-password");
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Verification Failed",
        description: getErrorMessage(error, "Invalid OTP. Please try again."),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // STEP 3: Reset Password
  const handleResetPasswordSubmit = async (data: ResetPasswordFormValues) => {
    setIsSubmitting(true);
    try {
      if (!resetToken) {
        throw new Error("Missing reset token. Please verify OTP again.");
      }
      await HTTP_CALL({
        url: "auth/change-password-forgot",
        method: "POST",
        body: { email: userEmail, new_password: data.newPassword, reset_token: resetToken },
        checkAuth: false,
      });

      // Update session with latest user data from /auth/me (server-side)
      if (update) {
        const updatedSession = await syncSessionWithUserData(update);

        // If user has no password (shouldn't happen after reset, but check anyway)
        if (updatedSession?.user && updatedSession.user.has_password === false) {
          router.push("/signup-v2");
          return;
        }
      }

      toast({
        title: "Password Reset Successful!",
        description: "You can now log in with your new password.",
      });
      router.push("/login");
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Reset Failed",
        description: getErrorMessage(error, "Something went wrong. Please try again."),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <OnBoardingLayout>
      {step === "enter-email" && <EnterEmailForm onSubmit={handleEmailSubmit} />}
      {step === "enter-otp" && (
        <EnterOtpForm onSubmit={handleOtpSubmit} email={userEmail} isSubmitting={isSubmitting} />
      )}
      {step === "reset-password" && (
        <ResetPasswordForm onSubmit={handleResetPasswordSubmit} isSubmitting={isSubmitting} />
      )}
    </OnBoardingLayout>
  );
};

// --- Step 1: Enter Email ---
const EnterEmailForm = ({ onSubmit }: { onSubmit: (data: EmailFormValues) => void }) => {
  const form = useForm<EmailFormValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "" },
  });

  return (
    <>
      <div className="leyout-in-bottom">
        <div className="leyout-in-bottom-inner p-8 lg:p-0">
          <div className="text-left">
            <h1 className="text-3xl font-bold lg:text-gray-900 text-[#242424]"></h1>
            <div className="flex justify-between items-center mb-2">
              <p className="text-sm">Step 1 of 3</p>
              <p className="text-sm">0% Complete</p>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5 mb-6">
              <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: "0%" }}></div>
            </div>
            <div className="text-center lg:text-left">
              <h1 className="text-3xl font-bold text-gray-900">Forgot Password</h1>
              <p className="mt-2 text-gray-600">
                No worries! Enter your email address below and we will send you a code to verify.
              </p>
            </div>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-6">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Email <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          className=""
                          placeholder="Enter your email address"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Sending..." : "Send OTP"}
                </Button>
              </form>
            </Form>
            <p className="mt-8 text-center text-sm text-gray-600">
              Remember your password?{" "}
              <Link href="/login" className="font-medium text-blue-600 hover:underline">
                Go back to sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
};

// --- Step 2: Enter OTP ---
const EnterOtpForm = ({
  onSubmit,
  email,
  isSubmitting,
}: {
  onSubmit: (otp: string) => void;
  email: string;
  isSubmitting: boolean;
}) => {
  const { toast } = useToast();
  const [otp, setOtp] = useState<string[]>(new Array(6).fill(""));
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0); // seconds
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown(prev => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleChange = (element: HTMLInputElement, index: number) => {
    if (isNaN(Number(element.value))) return;
    const newOtp = [...otp];
    newOtp[index] = element.value;
    setOtp(newOtp);
    if (element.value !== "" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === "Backspace" && otp[index] === "" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const paste = e.clipboardData.getData("text").trim();
    if (!/^\d+$/.test(paste)) return;
    const digits = paste.split("").slice(0, 6);
    const newOtp = [...otp];
    digits.forEach((digit, idx) => {
      newOtp[idx] = digit;
      if (inputRefs.current[idx]) inputRefs.current[idx]!.value = digit;
    });
    setOtp(newOtp);
    const nextIndex = digits.length < otp.length ? digits.length : otp.length - 1;
    inputRefs.current[nextIndex]?.focus();
  };

  const handleSubmit = () => {
    const fullOtp = otp.join("");
    if (fullOtp.length !== 6) {
      toast({
        variant: "destructive",
        title: "Invalid OTP",
        description: "Please enter all 6 digits of the code.",
      });
      return;
    }
    onSubmit(fullOtp);
  };

  const handleResendOtp = async () => {
    if (cooldown > 0) return;
    setIsResending(true);
    try {
      await HTTP_CALL({
        url: "auth/forgot-password",
        method: "POST",
        body: { email },
        checkAuth: false,
      });
      setOtp(new Array(6).fill(""));
      inputRefs.current.forEach(input => {
        if (input) input.value = "";
      });
      setCooldown(60);
      toast({ title: "OTP Resent!", description: "Check your inbox for the new code." });
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Failed to resend",
        description: getErrorMessage(error, "Please try again."),
      });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <>
      <div className="leyout-in-bottom">
        <div className="leyout-in-bottom-inner varification-input p-6 md:p-8 lg:p-0">
          <div className="flex justify-between items-center mb-2">
            <p className="text-sm">Step 2 of 3</p>
            <p className="text-sm">33% Complete</p>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-1.5 mb-6">
            <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: "33%" }}></div>
          </div>
          <div className="text-left">
            <h1 className="text-3xl font-bold text-gray-900">Verification</h1>
            <p className="mt-2 text-gray-600">
              Enter the CODE sent to <strong>{email}</strong>.
            </p>
          </div>
          <div className="mt-8 space-y-6">
            <div className="flex justify-center space-x-2 md:space-x-4">
              {otp.map((data, i) => (
                <input
                  key={i}
                  type="tel"
                  maxLength={1}
                  value={data}
                  ref={el => {
                    inputRefs.current[i] = el;
                  }}
                  onChange={e => handleChange(e.target, i)}
                  onKeyDown={e => handleKeyDown(e, i)}
                  onPaste={i === 0 ? handlePaste : undefined}
                  className="w-10 h-10 md:w-10 md:h-10 text-center text-lg font-semibold border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              ))}
            </div>
            <div className="text-center mt-4">
              <span className="text-sm text-gray-600">Not received a text? </span>
              <button
                onClick={handleResendOtp}
                disabled={isResending || cooldown > 0}
                className="text-sm font-medium text-blue-500 hover:underline"
              >
                {cooldown > 0
                  ? `Resend Code in ${cooldown}s`
                  : isResending
                    ? "Resending..."
                    : "Resend Code"}
              </button>
            </div>
            <Button onClick={handleSubmit} className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Verifying..." : "Verify OTP"}
            </Button>
          </div>
          <p className="mt-8 text-center text-sm text-gray-600">
            Remember your password?{" "}
            <Link href="/login" className="font-medium text-blue-600 hover:underline">
              Go back to sign in
            </Link>
          </p>
        </div>
      </div>
    </>
  );
};

// --- Step 3: Reset Password ---
const ResetPasswordForm = ({
  onSubmit,
  isSubmitting,
}: {
  onSubmit: (data: ResetPasswordFormValues) => void;
  isSubmitting: boolean;
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  // Watch the password field to update the strength meter
  const password = form.watch("newPassword");

  // const checkPasswordStrength = (p: string = "") => {
  //   let strength = 0;
  //   if (p.length >= 8) strength++;
  //   if (p.match(/[a-z]+/)) strength++;
  //   if (p.match(/[A-Z]+/)) strength++;
  //   if (p.match(/[0-9]+/)) strength++;
  //   if (p.match(/[$@#&!]+/)) strength++;
  //   return strength;
  // };
  // const strength = checkPasswordStrength(password);
  const { rules, strength: _strength } = getPasswordStrength(password);
  const passedCount = Object.values(rules).filter(Boolean).length;
  const totalRules = Object.keys(rules).length;

  const isPasswordValid = passedCount === totalRules;

  return (
    <>
      <div className="leyout-in-bottom">
        <div className="leyout-in-bottom-inner p-6 md:p-8 lg:p-0">
          <div className="flex justify-between items-center mb-2">
            <p className="text-sm">Step 3 of 3</p>
            <p className="text-sm">66% Complete</p>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-1.5 mb-6">
            <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: "66%" }}></div>
          </div>
          <div className="text-left">
            <h1 className="text-2xl font-bold text-gray-900">Reset Password</h1>
            <p className="mt-2 text-sm text-gray-600">
              Create your new strong password. Must include a special character, number and be at
              least 8 characters.
            </p>
          </div>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-6">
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
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400"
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
                    const filledBars = Math.ceil((passedCount / totalRules) * 4);

                    const isFilled = i < filledBars;
                    const barColor = isPasswordValid
                      ? "bg-green-600"
                      : isFilled
                        ? "bg-red-500"
                        : "bg-gray-200";

                    return (
                      <div
                        key={i}
                        className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${barColor}`}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center mt-2 gap-x-1">
                  <p className="text-sm font-medium text-gray-700">Password Strength:</p>
                  <span className="text-sm font-bold">
                    {!password
                      ? "N/A"
                      : Object.values(rules).filter(Boolean).length === 5
                        ? "Strong"
                        : Object.values(rules).filter(Boolean).length >= 3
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
                          placeholder="Confirm password"
                          {...field}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400"
                        >
                          {/* {showPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )} */}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Resetting..." : "Reset Password"}
              </Button>
            </form>
          </Form>
          <p className="mt-8 text-center text-sm text-gray-600">
            Remembered your password?{" "}
            <Link href="/login" className="font-medium text-blue-600 hover:underline">
              Go back to sign in
            </Link>
          </p>
        </div>
      </div>
    </>
  );
};
