"use client";

import * as z from "zod";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useSession } from "next-auth/react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { HTTP_CALL } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { OnBoardingLayout } from "./OnBoardingLayout";
import { getErrorMessage } from "@/lib/utils";

// Schema and Types remain the same
const basicDetailsSchema = z.object({
  firstName: z
    .string()
    .min(1, "First name is required")
    .regex(/^[a-zA-Z\s'-]+$/, "Please enter a valid first name"),
  surname: z
    .string()
    .min(1, "Surname is required")
    .regex(/^[a-zA-Z\s'-]+$/, "Please enter a valid surname"),
  email: z.string().min(1, "Email is required").email("Invalid email address"),
  phoneNumber: z
    .string()
    .min(1, "Phone number is required")
    .regex(
      /^(?:\+44\s?(?:7\d{9}|[123]\d{8,9})|07\d{9}|0(?:1\d{8,9}|2\d{8,9}|3\d{8,9}))$/,
      "Please enter a valid phone number"
    ),
});

type FormValues = z.infer<typeof basicDetailsSchema>;

// Props interface
interface BasicDetailsScreenProps {
  onSuccess: (data: FormValues) => void;
  userData?: {
    firstName?: string;
    surname?: string;
    email?: string;
    phone?: string;
  };
  isGoogleSignUp: boolean;
  setCurrentScreen: (screen: string) => void;
}

export const BasicDetailsScreen = ({
  onSuccess,
  userData = {},
  isGoogleSignUp,
  setCurrentScreen,
}: BasicDetailsScreenProps) => {
  const { data: session } = useSession();
  const router = useRouter();

  const form = useForm<FormValues>({
    resolver: zodResolver(basicDetailsSchema),
    defaultValues: {
      firstName: "",
      surname: "",
      email: "",
      phoneNumber: "",
    },
  });

  // Pre-fill form if userData is provided
  useEffect(() => {
    // Only reset form if userData has values (to preserve data when navigating back)
    if (userData && (userData.firstName || userData.surname || userData.email || userData.phone)) {
      form.reset({
        firstName: userData.firstName || "",
        surname: userData.surname || "",
        email: userData.email || "",
        phoneNumber: userData.phone || "",
      });
    } else if (session?.user && isGoogleSignUp) {
      // Only set Google data if no saved userData exists
      form.setValue("email", session.user.email || "");
      // Try to extract name from session.user.name if available
      if (session.user.name) {
        const nameParts = session.user.name.split(" ");
        form.setValue("firstName", nameParts[0] || "");
        form.setValue("surname", nameParts.slice(1).join(" ") || "");
      }
    }
    // if (session?.user && isGoogleSignUp) {
    //   form.setValue("email", isGoogleSignUp ? session.user.email || "" : "");
    //   form.setValue(
    //     "firstName",
    //     isGoogleSignUp ? (session.user as { firstName?: string }).firstName || "" : ""
    //   );
    //   form.setValue(
    //     "surname",
    //     isGoogleSignUp ? (session.user as { lastName?: string }).lastName || "" : ""
    //   );
    // }
  }, [userData, form, session, isGoogleSignUp]);

  // The submit handler now uses the common HTTP_CALL function
  const handleSubmit = async (values: FormValues) => {
    const payload = {
      first_name: values.firstName,
      surname: values.surname,
      email: values.email,
      phone_number: values.phoneNumber,
      signedup_via: isGoogleSignUp ? "google" : "application",
    };

    try {
      const res = (await HTTP_CALL({
        url: "register/account-v2",
        method: "POST",
        body: payload,
        checkAuth: false,
        errorMessage: "Failed to save details.",
      })) as { msg?: string } | null;

      const msg = res?.msg || "";
      if (msg.includes("Account already exists. We have sent you an OTP for password setup.")) {
        // Case 1: Same email + same phone + no password
        // Update parent state first
        onSuccess(values);
        toast({
          variant: "default",
          title: "Account Already Exists",
          description: "Account already exists. We have sent you an OTP for password setup.",
        });
        setCurrentScreen("verification");
      } else onSuccess(values);
    } catch (error: unknown) {
      const msg = (error as { msg?: string } | null)?.msg || "";

      if (
        msg.includes(
          "Account already exists with this email and phone number. Please login instead."
        )
      ) {
        // Case 2: Same email + same phone + has password
        toast({
          variant: "destructive",
          title: "Account Exists",
          description:
            "Account already exists with this email and phone number. Please login instead.",
        });
        router.push("/login"); // redirect to login
      } else if (
        msg.includes(
          "Email already exists with a different phone number. Please use the correct phone number or contact support."
        )
      ) {
        // Case 3: Email exists with different phone
        toast({
          variant: "destructive",
          title: "Email Conflict",
          description:
            "Email already exists with a different phone number. Please use the correct phone number or contact support.",
        });
      } else if (
        msg.includes(
          "Phone number already exists with a different email address. Please use the correct email or contact support."
        )
      ) {
        // Case 4: Phone exists with different email
        toast({
          variant: "destructive",
          title: "Phone Conflict",
          description:
            "Phone number already exists with a different email address. Please use the correct email or contact support.",
        });
      } else {
        // Generic error
        toast({
          variant: "destructive",
          title: "Submission Failed",
          description: msg || getErrorMessage(error, "There was a problem with your request."),
        });
      }
    }
  };

  return (
    <OnBoardingLayout>
      <div className="leyout-in-bottom">
        <div className="leyout-in-bottom-inner p-8 lg:p-0">
          {/* Progress Bar and Header */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <p className="text-sm">Step 1 of 4</p>
              <p className="text-sm">0% Complete</p>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5 mb-6">
              <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: "0%" }}></div>
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Basic Details</h1>
            <p className="mt-2 text-gray-600">Just a few things to start us off!</p>
          </div>

          {/* The Form uses our async handleSubmit */}
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="mt-8 flex flex-col flex-grow"
            >
              <div className="space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-2 md:gap-6 gap-2">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          First Name <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="text"
                            placeholder="Enter first name"
                            {...field}
                            className="mt-none"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="surname"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          Surname <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="text"
                            placeholder="Enter surname"
                            {...field}
                            className="mt-none"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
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
                          placeholder="your@email.com"
                          {...field}
                          readOnly={isGoogleSignUp}
                          className={isGoogleSignUp ? "bg-gray-100" : ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phoneNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Phone Number <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input type="text" placeholder="e.g. +447123456789" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="mt-auto pt-6">
                <Button
                  type="submit"
                  className="w-full bg-orange-500 hover:bg-orange-600"
                  disabled={form.formState.isSubmitting}
                >
                  {form.formState.isSubmitting ? "Saving..." : "Continue"}
                </Button>
                {/* <p className="mt-4 text-center text-sm text-gray-600">
                Need to make changes?{" "}
                <button
                  type="button"
                  onClick={() => {
                    if (isGoogleSignUp && session?.user) {
                      signOut({ redirect: false });
                    }
                    setCurrentScreen("signup");
                  }}
                  className="font-medium text-blue-600 hover:underline"
                >
                  Go back
                </button>
              </p> */}
              </div>
            </form>
          </Form>
        </div>
      </div>
    </OnBoardingLayout>
  );
};
