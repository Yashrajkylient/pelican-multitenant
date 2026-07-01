import { Suspense } from "react";
import { SignInScreen } from "@/components/signup/SignIn";
import FullScreenLoader from "@/components/ui/FullScreenLoader";

export default function Login() {
  return (
    <Suspense fallback={<FullScreenLoader isLoading={true} />}>
      <SignInScreen />
    </Suspense>
  );
}

