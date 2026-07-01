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

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { HTTP_CALL } from "@/lib/api";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { OnBoardingLayout } from "./OnBoardingLayout";
import { toast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { getErrorMessage } from "@/lib/utils";

// 1. Define the Zod schema for validation
const companyDetailsSchema = z.object({
  companyName: z
    .string()
    .min(1, { message: "Company Name is required" })
    .regex(/^[A-Za-z0-9]+(?:[ .&-][A-Za-z0-9]+)*$/, "Invalid company name"),
  vatNumber: z
    .string()
    .optional()
    .refine(val => !val || /^[A-Z]{2}\d{9}(\d{3})?$/.test(val), {
      message: "Enter a valid VAT number (e.g. GB123456789)",
    }),
  terms: z.boolean().refine(val => val === true, {
    message: "You must agree to the terms and conditions to continue.",
  }),
});

type FormValues = z.infer<typeof companyDetailsSchema>;

// 2. Update props to accept the user's email
interface CompanyDetailsScreenProps {
  onComplete: () => void;
  email: string; // Needed for the API call and to auto-fill company name
}

// Helper function to suggest a company name from an email
const getCompanyNameFromEmail = (email: string): string => {
  if (!email || !email.includes("@")) return "";
  const domain = email.split("@")[1];
  const companyName = domain.split(".")[0];
  // Capitalize the first letter
  return companyName.charAt(0).toUpperCase() + companyName.slice(1);
};

export const CompanyDetailsScreen = ({ onComplete, email }: CompanyDetailsScreenProps) => {
  const [progress, setProgress] = useState(75);
  // 3. Set up the form with default values
  const form = useForm<FormValues>({
    resolver: zodResolver(companyDetailsSchema),
    defaultValues: {
      companyName: getCompanyNameFromEmail(email),
      vatNumber: "",
      terms: false,
    },
  });

  // 4. Define the submit handler
  const handleSubmit = async (data: FormValues) => {
    const payload = {
      company_name: data.companyName,
      vat_number: data.vatNumber,
    };

    try {
      await HTTP_CALL({
        url: "register/update-business-info",
        method: "PUT",
        body: payload,
        checkAuth: true, // Assuming user has a token at this point
      });
      setProgress(100);
      onComplete();
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: getErrorMessage(error, "Could not save your company details."),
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
              <p className="text-sm">Step 4 of 4</p>
              <p className="text-sm">{progress}% Complete</p>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5 mb-6">
              <div
                className="bg-blue-600 h-1.5 rounded-full"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Company Details</h1>
            <p className="mt-2 text-gray-600">
              We understand that your time is money. If you don&apos;t have these to hand, you can
              fill them in later.
            </p>
          </div>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="mt-8 flex flex-col flex-grow"
            >
              <div className="space-y-6">
                <FormField
                  control={form.control}
                  name="companyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Company Name <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Beboc" {...field} />
                      </FormControl>
                      <p className="mt-1 text-xs text-gray-500">
                        Auto-filled from your email address.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="vatNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>VAT Number</FormLabel>
                      <FormControl>
                        <Input placeholder="GB123456789" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="terms"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex flex-row items-start space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox
                            className="border-[#433DD6] w-5 h-5"
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>
                            I agree to the{" "}
                            <Link
                              href="/terms-conditions"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-orange-500 hover:text-orange-600 underline"
                            >
                              Terms &amp; Conditions
                            </Link>
                          </FormLabel>
                        </div>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="mt-auto pt-6">
                <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Finishing..." : "Complete Sign-up"}
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </div>
    </OnBoardingLayout>
  );
};
