"use client";

import { KeyboardEvent, useEffect, useRef, useState } from "react";
import { signIn, useSession } from "next-auth/react";

import { Button } from "@/components/ui/button";
import { HTTP_CALL } from "@/lib/api";
import { OnBoardingLayout } from "./OnBoardingLayout";
import { syncSessionWithUserData } from "@/lib/session";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { getErrorMessage } from "@/lib/utils";

interface VerificationScreenProps {
  onContinue: () => void;
  phoneNumber: string; // This is crucial for the API call
  email: string;
  onBack?: () => void;
}

export const VerificationScreen = ({
  onContinue,
  phoneNumber,
  email: _email,
  onBack,
}: VerificationScreenProps) => {
  const [otp, setOtp] = useState<string[]>(new Array(6).fill(""));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const { setUser } = useAuth();
  const { update } = useSession();

  const maskedPhoneNumber = (() => {
    const raw = String(phoneNumber ?? "").trim();
    const digits = raw.replace(/\D/g, "");
    if (!digits) return raw || "your mobile number";
    const last4 = digits.slice(-4);
    return `•••• ${last4}`;
  })();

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const fullOtp = otp.join("");

    if (fullOtp.length !== 6) {
      toast({
        variant: "destructive",
        title: "Invalid OTP",
        description: "Please enter all 6 digits.",
      });
      setIsSubmitting(false);
      return;
    }

    try {
      const result = await HTTP_CALL({
        url: "register/verify-otp",
        method: "POST",
        body: { phone_number: phoneNumber, otp: fullOtp },
        checkAuth: false,
      });

      const userData = {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.user.role,
        tenantId: result.user.tenant_id,
        token: result.token,
      };

      //  Save to NextAuth session
      await signIn("credentials", {
        redirect: false,
        loginType: "tokenLogin",
        ...userData,
      });

      // Update session with latest user data from /auth/me (server-side)
      if (update) {
        const updatedSession = await syncSessionWithUserData(update);
        if (updatedSession?.user) {
          setUser({
            id: updatedSession.user.id,
            name: updatedSession.user.name,
            email: updatedSession.user.email,
            role: updatedSession.user.role,
            tenantId: updatedSession.user.tenantId,
            token: userData.token,
            onboarding_status: updatedSession.user.onboarding_status,
          });
        } else {
          setUser(userData);
        }
      } else {
        setUser(userData);
      }

      toast({ title: "Verification successful" });
      onContinue();
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Verification Failed",
        description: getErrorMessage(error, "OTP incorrect. Try again."),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetOtp = () => {
    setOtp(new Array(6).fill(""));
    inputRefs.current.forEach(input => {
      if (input) input.value = "";
    });
  };

  const handleResendCode = async () => {
    if (cooldown > 0) return;
    try {
      setIsResending(true);
      await HTTP_CALL({
        url: "register/resend-otp",
        method: "POST",
        body: { phone_number: phoneNumber },
        checkAuth: false,
      });
      resetOtp();
      setCooldown(60);
      toast({ title: "New Code Sent!", description: "Check your mobile for a new OTP." });
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Failed to send code",
        description: getErrorMessage(error, "Failed to send code"),
      });
    } finally {
      setIsResending(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const paste = e.clipboardData.getData("text").trim();
    if (!/^\d+$/.test(paste)) return; // only allow digits

    const digits = paste.split("").slice(0, 6);
    const newOtp = [...otp];

    digits.forEach((digit, idx) => {
      newOtp[idx] = digit;
      if (inputRefs.current[idx]) {
        inputRefs.current[idx]!.value = digit;
      }
    });

    setOtp(newOtp);

    // Focus next empty field
    const nextIndex = digits.length < otp.length ? digits.length : otp.length - 1;
    inputRefs.current[nextIndex]?.focus();
  };

  return (
    <OnBoardingLayout>
      {/* ADDED flex and flex-col to this div */}
      <div className="leyout-in-bottom">
        <div className="leyout-in-bottom-inner varification-input p-8 lg:p-0">
          {/* Header and Progress Bar */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <p className="text-sm ">Step 2 of 4</p>
              <p className="text-sm">25% Complete</p>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5 mb-6">
              <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: "25%" }}></div>
            </div>
            <div className="text-center">
              <h1 className="text-3xl font-bold text-gray-900">Verification</h1>
              <p className="mt-2 text-gray-600">
                We&apos;ve sent you a 6-digit code via mobile to {maskedPhoneNumber}, please input
                it below to verify your phone number.
              </p>
            </div>
          </div>

          {/* MODIFIED this line: Added flex classes to the form */}
          <form onSubmit={handleSubmit} className="mt-8 flex flex-col flex-grow">
            {/* ADDED this div to group the main form content */}
            <div className="space-y-6">
              <div className="flex justify-center space-x-2 md:space-x-4">
                {otp.map((data, i) => (
                  <input
                    key={i}
                    type="tel"
                    maxLength={1}
                    value={data}
                    autoFocus={i === 0}
                    ref={el => {
                      inputRefs.current[i] = el;
                    }}
                    onChange={e => handleChange(e.target, i)}
                    onKeyDown={e => handleKeyDown(e, i)}
                    onPaste={i === 0 ? handlePaste : undefined}
                    className="w-12 h-12 text-center text-2xl font-semibold border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                ))}
              </div>

              <p className="text-center text-sm text-gray-500">
                Not received a code?{" "}
                <button
                  type="button"
                  onClick={handleResendCode}
                  className="text-sm font-medium text-blue-500 hover:underline"
                >
                  {cooldown > 0
                    ? `Resend Code in ${cooldown}s`
                    : isResending
                      ? "Resending..."
                      : "Resend Code"}
                </button>
              </p>
            </div>

            {/* MODIFIED this line: Added mt-auto to push the button down */}
            <div className="mt-auto pt-6">
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Verifying..." : "Continue"}
              </Button>
              {onBack && (
                <p className="mt-4 text-center text-sm text-gray-600">
                  Need to make changes?{" "}
                  <button
                    type="button"
                    onClick={onBack}
                    className="font-medium text-blue-600 hover:underline"
                  >
                    Go back
                  </button>
                </p>
              )}
            </div>
          </form>
        </div>
      </div>
    </OnBoardingLayout>
  );
};
