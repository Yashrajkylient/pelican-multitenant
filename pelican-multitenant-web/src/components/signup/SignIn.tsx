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
import { signIn, useSession } from "next-auth/react";
import { useCallback, useEffect, useState, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import FullScreenLoader from "../ui/FullScreenLoader";
import { GoogleIcon } from "@/app/constant";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { OnBoardingLayout } from "./OnBoardingLayout";
import { checkUserExists, setLogoutInProgress } from "@/lib/api";
import { syncSessionWithUserData } from "@/lib/session";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { HTTP_CALL } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";
import { getSearchParam } from "@/lib/nextNavigation";

const signInSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  rememberMe: z.boolean().default(false).optional(),
});

type FormValues = z.infer<typeof signInSchema>;

export const SignInScreen = () => {
  const { data: session, update: updateSession } = useSession();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isEmailPasswordLogin, setIsEmailPasswordLogin] = useState(false);
  const [hasCheckedSocialUser, setHasCheckedSocialUser] = useState(false);
  const impersonationCalledRef = useRef(false);
  const { login } = useAuth();
  const form = useForm<FormValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
  });

  const searchParams = useSearchParams();
  const redirectedFromGoogle = getSearchParam(searchParams, "authProvider") === "google";
  const code = getSearchParam(searchParams, "code");

  useEffect(() => {
    setLogoutInProgress(false);
  }, []);

  const checkUser = useCallback(async () => {
    setLoading(true);
    try {
      await checkUserExists(session, router, "signin");
    } catch (error) {
      setLoading(false);
    }
  }, [session, router]);

  useEffect(() => {
    if (!code || impersonationCalledRef.current) return;

    impersonationCalledRef.current = true;

    const handleImpersonation = async () => {
      let succeeded = false;
      try {
        setLoading(true);
        await HTTP_CALL({
          url: "auth/impersonate-login",
          method: "POST",
          checkAuth: false,
          body: { code },
        }).then(async (res: unknown) => {
          const obj = res && typeof res === "object" ? (res as Record<string, unknown>) : null;
          const accessToken =
            typeof obj?.token === "string"
              ? obj.token
              : typeof obj?.access_token === "string"
                ? obj.access_token
                : null;
          const refreshToken =
            typeof obj?.refreshToken === "string"
              ? obj.refreshToken
              : typeof obj?.refresh_token === "string"
                ? obj.refresh_token
                : null;

          if (!accessToken) {
            toast({
              variant: "destructive",
              title: "Impersonation Failed",
              description: "Invalid impersonation code",
            });
            setLoading(false);
            return;
          }
          const signInPayload: Record<string, unknown> = {
            redirect: false,
            loginType: "tokenLogin",
            token: accessToken,
          };

          // Only persist refreshToken if backend returned one.
          if (typeof refreshToken === "string" && refreshToken.trim().length > 0) {
            signInPayload.refreshToken = refreshToken;
          }

          await signIn("credentials", signInPayload);

          // Force a session refresh so the JWT callback can fetch /auth/me server-side.
          if (updateSession) {
            await syncSessionWithUserData(updateSession);
          }
          setLoading(false);
          succeeded = true;
          router.replace("/admin/dashboard?source=impersonation");
        });
      } catch (error) {
        setLoading(false);
        toast({
          variant: "destructive",
          title: "Impersonation Failed",
          description: "Unable to complete impersonation login. Please try again.",
        });
      } finally {
        // Only scrub the URL on failure. On success, we navigate away.
        if (!succeeded) {
          window.history.replaceState({}, "", "/login");
        }
      }
    };

    handleImpersonation();
  }, [code, router, updateSession]);

  useEffect(() => {
    if (!session?.user) {
      setHasCheckedSocialUser(false);
      setLoading(false);
      return;
    }

    const isGoogleFlow = redirectedFromGoogle || session.user.signedup_via === "google";

    if (isGoogleFlow && !session.user.has_password && !isEmailPasswordLogin) {
      if (!hasCheckedSocialUser) {
        setHasCheckedSocialUser(true);
        checkUser();
      }
    } else {
      setLoading(false);
    }
  }, [session, redirectedFromGoogle, isEmailPasswordLogin, hasCheckedSocialUser, checkUser]);

  const handleSubmit = async (data: FormValues) => {
    try {
      setIsEmailPasswordLogin(true);
      await login(data.email, data.password);

      // Force a session refresh so the JWT callback can fetch /auth/me server-side.
      // Use the returned session directly (deterministic) instead of hard-coded delays.
      const updatedSession = updateSession ? await syncSessionWithUserData(updateSession) : null;

      // Check if user has password set
      // If has_password is false, redirect to signup to create password
      // Otherwise, redirect to dashboard (middleware will also check and redirect if needed)
      const hasPassword =
        updatedSession?.user?.has_password ?? session?.user?.has_password ?? undefined;

      if (hasPassword === false) {
        router.push("/signup");
      } else {
        router.push("/admin/dashboard?source=login");
      }
    } catch (error: unknown) {
      setIsEmailPasswordLogin(false); // Reset on error
      toast({
        variant: "destructive",
        title: "Login Failed",
        description: getErrorMessage(error, "Invalid email or password. Please try again."),
      });
    }
  };

  if (loading || code) {
    return <FullScreenLoader isLoading={loading ? loading : !!code} />;
  }

  return (
    <OnBoardingLayout>
      <div className="leyout-in-bottom">
        <div className="leyout-in-bottom-inner p-8 lg:p-0">
          <div className="text-left">
            <h1 className="text-3xl font-bold lg:text-gray-900 text-[#242424]">Welcome back!</h1>
            <p className="mt-2 text-gray-600">Sign in to your account to continue</p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="mt-8 space-y-6">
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
                        autoComplete="username"
                        placeholder="Enter your email"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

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
                          autoComplete="current-password"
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

              <div className="flex items-center justify-between">
                <FormField
                  control={form.control}
                  name="rememberMe"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>Remember me</FormLabel>
                      </div>
                    </FormItem>
                  )}
                />
                <div className="text-sm">
                  <Link
                    href="/forgotpassword"
                    className="font-medium text-blue-600 hover:underline"
                  >
                    Forgot Password?
                  </Link>
                </div>
              </div>

              <div>
                <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Signing In..." : "Sign In"}
                </Button>
              </div>
            </form>
          </Form>

          <p className="mt-8 text-center text-sm text-gray-600">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-medium text-blue-600 hover:underline">
              Sign up
            </Link>
          </p>
          <div className="mt-8 space-y-4">
            <button
              onClick={async () => {
                setLoading(true);
                setHasCheckedSocialUser(false);
                const callbackUrl =
                  typeof window !== "undefined"
                    ? `${window.location.origin}/login?authProvider=google`
                    : "/login?authProvider=google";
                try {
                  await signIn("google", { callbackUrl });
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full flex justify-center items-center bg-gray-200 text-gray-700 py-3 px-4 rounded-lg font-semibold hover:bg-gray-300 transition duration-300"
            >
              <GoogleIcon />
              Sign in with Google
            </button>
          </div>
        </div>
      </div>
    </OnBoardingLayout>
  );
};
