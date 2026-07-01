"use client";

import { autoLogin } from "@/lib/api";
import { secureSessionStorage } from "@/lib/secureStorage";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import FullScreenLoader from "../ui/FullScreenLoader";
import { OnBoardingLayout } from "./OnBoardingLayout";

export const AutoLoginScreen = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const performAutoLogin = async () => {
      try {
        const userData = secureSessionStorage.getJSON<unknown>("social-login-data");
        secureSessionStorage.removeItem("social-login-data");

        const dataRec = userData as {
          id?: string | number;
          name?: string;
          email?: string;
          role?: string;
          tenantId?: string | number;
          tenant_id?: string | number;
          token?: string;
          refreshToken?: string;
          refresh_token?: string;
        } | null;

        if (!dataRec) {
          setError("Missing user data. Please try logging in again.");
          setLoading(false);
          return;
        }

        if (!dataRec.id || !dataRec.email || !dataRec.token) {
          setError("Invalid user data. Please try logging in again.");
          setLoading(false);
          return;
        }

        const result = await autoLogin({
          id: dataRec.id,
          name: dataRec.name || "",
          email: dataRec.email,
          role: dataRec.role || "user",
          tenantId: dataRec.tenantId || dataRec.tenant_id || "",
          token: dataRec.token,
          refreshToken: dataRec.refreshToken || dataRec.refresh_token || "",
        });

        if (result.success) {
          await new Promise(resolve => setTimeout(resolve, 500));
          router.push("/admin/dashboard?source=auto-login");
        } else {
          setError(result.error || "Auto login failed. Please try again.");
          setLoading(false);
        }
      } catch (err: unknown) {
        setError(
          (err as { message?: string } | null)?.message ||
            "An error occurred during auto login. Please try again."
        );
        setLoading(false);
      }
    };

    performAutoLogin();
  }, [router]);

  if (loading && !error) {
    return <FullScreenLoader isLoading={true} />;
  }

  if (error) {
    return (
      <OnBoardingLayout>
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">Auto Login Failed</h1>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => router.push("/login")}
            className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-semibold hover:bg-blue-700 transition duration-300"
          >
            Back to Login
          </button>
        </div>
      </OnBoardingLayout>
    );
  }

  return <FullScreenLoader isLoading={true} />;
};
