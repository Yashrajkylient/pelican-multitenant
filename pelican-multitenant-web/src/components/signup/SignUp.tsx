import { GoogleIcon } from "@/app/constant";
import Image from "next/image";
import Link from "next/link";
import { OnBoardingLayout } from "./OnBoardingLayout";
import { secureSessionStorage } from "@/lib/secureStorage";
interface SignUpScreenProps {
  onNavigate: (screen: string) => void;
  onSignUp: (method: "email" | "google" | "apple") => void;
}

export const SignUpScreen = ({ onNavigate: _onNavigate, onSignUp }: SignUpScreenProps) => {
  const handleSignUpClick = (method: "email" | "google") => {
    secureSessionStorage.setItem("signUpMethod", method);
    onSignUp(method);
  };
  return (
    <OnBoardingLayout>
      <div className="leyout-in-bottom">
        <div className="leyout-in-bottom-inner p-8 lg:p-0">
          <div className="text-left">
            <h1 className="text-3xl font-bold lg:text-gray-900 text-[#242424]">Get started now</h1>
            <p className="mt-2 text-gray-600 text-sm">Sign up today to maximise your time!</p>
          </div>
          <div className="mt-8 space-y-4">
            <button
              onClick={() => handleSignUpClick("email")}
              className="w-full flex justify-center items-center bg-orange-500 text-white py-3 px-4 rounded-lg font-semibold hover:bg-orange-600 transition duration-300 text-base"
            >
              <Image
                className="mr-2"
                src="/Logo/g-icon.png"
                alt="Google"
                width={16}
                height={20}
                priority
              />
              Sign up with Email
            </button>

            {/* <button
                onClick={() => handleSignUpClick('email')}
                className="w-full flex justify-center items-center bg-orange-500 text-white py-3 px-4 rounded-lg font-semibold hover:bg-orange-600 transition duration-300 text-base">
                 <Image className='mr-2' src="/Logo/apply-icon.png"  alt="Google"  width={16} height={20} priority/>Sign up with Apple ID
            </button> */}
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="bg-gray-50 px-2 text-gray-500">Or</span>
              </div>
            </div>
            <button
              onClick={() => handleSignUpClick("google")}
              className="w-full flex justify-center items-center bg-gray-200 text-gray-700 py-3 px-4 rounded-lg font-semibold hover:bg-gray-300 transition duration-300"
            >
              <GoogleIcon />
              Sign up with Google
            </button>
          </div>
          <p className="mt-8 text-center text-sm text-gray-600">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-blue-600 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </OnBoardingLayout>
  );
};
