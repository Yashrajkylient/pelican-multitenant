"use client";

import { BasicDetailsScreen } from "@/components/signup/BasicDetails";
import { CompanyDetailsScreen } from "@/components/signup/CompanyDetail";
import { CreatePasswordScreen } from "@/components/signup/CreatePassword";
import { SignUpScreen } from "@/components/signup/SignUp";
import { VerificationScreen } from "@/components/signup/Verification";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import { signIn, signOut, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { syncSessionWithUserData } from "@/lib/session";
import { secureSessionStorage } from "@/lib/secureStorage";
import { toast } from "@/hooks/use-toast";

export default function SignUpPage() {
  const { data: session, update } = useSession();
  const router = useRouter();

  // ---- STATES ----
  const [currentScreen, setCurrentScreen] = useState<string | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [signUpMethod, setSignUpMethod] = useState<string>("");
  type OnboardingData = {
    firstName?: string;
    surname?: string;
    email?: string;
    phoneNumber?: string;
  } & Record<string, unknown>;

  const [onboardingData, setOnboardingData] = useState<OnboardingData>({});
  const [loading, setLoading] = useState(false);

  const persistOnboardingData = useCallback(
    (
      updater: ((prev: OnboardingData) => OnboardingData) | OnboardingData | Record<string, unknown>
    ) => {
      setOnboardingData((prev: OnboardingData) => {
        const next =
          typeof updater === "function"
            ? updater(prev)
            : typeof updater === "object"
              ? (updater as OnboardingData)
              : prev;
        secureSessionStorage.setJSON("onboarding_data", next);
        return next;
      });
    },
    []
  );

  const resetOnboardingData = () => {
    setOnboardingData({});
    secureSessionStorage.removeItem("onboarding_data");
  };

  // ---- LOAD FROM SESSION STORAGE ----
  useEffect(() => {
    const savedStatus = secureSessionStorage.getItem("onboarding_status");
    const savedMethod = secureSessionStorage.getItem("signUpMethod");
    if (savedMethod) setSignUpMethod(savedMethod);

    if (savedStatus) {
      setCurrentScreen(savedStatus);
    } else {
      setCurrentScreen("signup");
    }
    setBootstrapping(false);
  }, []);

  useEffect(() => {
    const storedData = secureSessionStorage.getJSON("onboarding_data");
    if (storedData && typeof storedData === "object") {
      setOnboardingData(storedData as OnboardingData);
    }
  }, []);

  // ---- HANDLE SESSION (NEXT-AUTH) ----
  useEffect(() => {
    const token = session?.user?.token;
    const localStatus = secureSessionStorage.getItem("onboarding_status");

    if (token) {
      const effectiveStatus = localStatus || session?.user?.onboarding_status;

      if (effectiveStatus === "create-password") {
        setCurrentScreen("create-password");
      } else if (effectiveStatus === "company-details") {
        setCurrentScreen("company-details");
      } else if (effectiveStatus === "verification") {
        setCurrentScreen("verification");
      } else if (effectiveStatus === "completed") {
        router.push("/admin/dashboard?source=signup");
      } else {
        setCurrentScreen("basic-details");
      }

      if (effectiveStatus) {
        secureSessionStorage.setItem("onboarding_status", effectiveStatus);
      }
    }
  }, [session, router]);

  // ---- RUN CHECK IF GOOGLE USER ----
  useEffect(() => {
    if (signUpMethod === "google" && session?.user) {
      const user = session.user as {
        isNewUser?: boolean;
        authError?: string;
        token?: string;
      };

      // 1. Handle error FIRST
      if (user.authError) {
        toast({
          variant: "destructive",
          title: "Google Login Failed",
          description: "Please try again or use email login.",
        });

        return; // stop further execution
      }
      if (user?.isNewUser) {
        setCurrentScreen("basic-details");
        persistOnboardingData({
          email: session.user.email,
          firstName: session.user.name?.split(" ")[0],
        });
      } else if (session.user.token) {
        router.push("/admin/dashboard?source=signup");
      }
    }
  }, [session, signUpMethod, persistOnboardingData, router]);

  // ---- HANDLERS ----
  const handleNavigate = (screen: string) => setCurrentScreen(screen);

  const handleSignUp = async (method: string) => {
    setSignUpMethod(method);
    secureSessionStorage.setItem("signUpMethod", method);

    if (method === "google") {
      setLoading(true);
      resetOnboardingData();
      await signIn("google").finally(() => setLoading(false));
    } else if (method === "email") {
      if (session?.user) {
        signOut({ callbackUrl: "/signup" });
      } else {
        setCurrentScreen("basic-details");
      }
    }
  };

  const handleDetailsSuccess = (data: Record<string, unknown>) => {
    persistOnboardingData(prev => ({ ...prev, ...data }));
    setCurrentScreen("verification");
    secureSessionStorage.setItem("onboarding_status", "verification");
  };

  const handleContinue = async () => {
    let nextScreen = currentScreen;

    if (currentScreen === "verification" || currentScreen === "create-password") {
      try {
        const updatedSession = await syncSessionWithUserData(update);
        if (updatedSession?.user && updatedSession.user.has_password === false) {
          nextScreen = "create-password";
          await update({ onboarding_status: "create-password" });
          secureSessionStorage.setItem("onboarding_status", nextScreen);
          setCurrentScreen(nextScreen);
          return;
        }
      } catch (error) {}
    }

    switch (currentScreen) {
      case "verification":
        if (signUpMethod === "email") {
          nextScreen = "create-password";
          await update({ onboarding_status: "create-password" });
        } else {
          nextScreen = "company-details";
          await update({ onboarding_status: "company-details" });
        }
        break;
      case "create-password":
        nextScreen = "company-details";
        await update({ onboarding_status: "company-details" });
        break;
    }

    secureSessionStorage.setItem("onboarding_status", nextScreen!);
    setCurrentScreen(nextScreen!);
  };

  const handleComplete = async () => {
    await update({ onboarding_status: "completed" });
    secureSessionStorage.setItem("onboarding_status", "completed");
    resetOnboardingData();
    router.push("/admin/dashboard?source=signup");
  };

  const googleUserData = {};
  const savedUserData =
    onboardingData && Object.keys(onboardingData).length > 0
      ? {
          firstName: onboardingData.firstName || "",
          surname: onboardingData.surname || "",
          email: onboardingData.email || "",
          phone: onboardingData.phoneNumber || "",
        }
      : {};

  if (bootstrapping || loading) {
    return <FullScreenLoader isLoading={true} />;
  }

  switch (currentScreen) {
    case "basic-details":
      return (
        <BasicDetailsScreen
          onSuccess={handleDetailsSuccess}
          userData={signUpMethod === "google" ? googleUserData : savedUserData}
          isGoogleSignUp={signUpMethod === "google"}
          setCurrentScreen={setCurrentScreen}
        />
      );
    case "verification":
      return (
        <VerificationScreen
          onContinue={handleContinue}
          phoneNumber={String(onboardingData.phoneNumber ?? "")}
          email={String(onboardingData.email ?? "")}
          onBack={() => setCurrentScreen("basic-details")}
        />
      );
    case "create-password":
      return (
        <CreatePasswordScreen
          onContinue={handleContinue}
          email={String(onboardingData.email ?? "")}
        />
      );
    case "company-details":
      return (
        <CompanyDetailsScreen
          onComplete={handleComplete}
          email={String(onboardingData.email ?? "")}
        />
      );
    case "signup":
    default:
      return <SignUpScreen onNavigate={handleNavigate} onSignUp={handleSignUp} />;
  }
}
