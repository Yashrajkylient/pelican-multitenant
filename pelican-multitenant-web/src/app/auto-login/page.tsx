import { Suspense } from "react";
import { AutoLoginScreen } from "@/components/signup/AutoLogin";
import FullScreenLoader from "@/components/ui/FullScreenLoader";

export default function AutoLoginPage() {
  return (
    <Suspense fallback={<FullScreenLoader isLoading={true} />}>
      <AutoLoginScreen />
    </Suspense>
  );
}

