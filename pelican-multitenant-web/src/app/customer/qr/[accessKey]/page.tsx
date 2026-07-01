"use client";

import { Check, Info, Loader2, MapPin } from "lucide-react";
import DocumentUpload, { UploadedDocument } from "@/components/shared/DocumentUpload";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Button } from "@/components/ui/button";
import ContactModal from "@/components/common/ContactModal";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { MultiSelect } from "@/components/ui/multi-select";
import { Textarea } from "@/components/ui/textarea";
import { cn, sanitizeUrl } from "@/lib/utils";
import { createPublicLead } from "@/services/leadService";
import { getTenantDataByAccessKey } from "@/services/commonService";
import { notFound } from "next/navigation";
import { useCommonStore } from "@/store/commonStore";
import type { AddressSuggestion, TenantData } from "@/types/commonTypes";
import type { ContactInformation } from "@/types/TypeInterface";
import { useForm } from "react-hook-form";
import { useParams } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

type Step = "work" | "contact" | "address" | "success";

const stepConfig = [
  { id: "work", label: "Work", description: "Basic details" },
  { id: "contact", label: "Contact", description: "How we reach you" },
  { id: "address", label: "Address", description: "Where we’ll work" },
];

// Zod validation schema
const customerQRSchema = z
  .object({
    work_required: z.string().min(1, "Work required is required"),
    first_name: z.string().min(1, "First name is required"),
    surname: z.string().min(1, "Surname is required"),
    contact_preference: z.array(z.string()).min(1, "Contact preference is required"),
    phone: z
      .string()
      .min(1, "Phone number is required")
      .regex(
        /^(?:\+44\s?(?:7\d{9}|[123]\d{8,9})|07\d{9}|0(?:1\d{8,9}|2\d{8,9}|3\d{8,9}))$/,
        "Phone must be a valid phone number"
      ),
    email: z.string().min(1, "Email is required").email("Invalid email address"),
    postcode: z.string().min(1, "Postcode is required"),
    address_line_1: z.string().min(1, "Address Line 1 is required"),
    address_line_2: z.string().optional(),
    city: z.string().min(1, "City is required"),
    country: z.string().min(1, "Country is required"),
    share_location: z.boolean().optional(),
    lead_type: z.string().min(1, "Lead type is required"),
    company: z
      .string()
      .optional()
      .refine(val => {
        if (!val) return true; // Optional field, so empty is allowed by base validator but caught by later refine if commercial
        return /^[A-Za-z0-9]+(?:[ .&-][A-Za-z0-9]+)*$/.test(val);
      }, "Invalid company name"),
  })
  .refine(
    data => {
      if (data.lead_type === "commercial" && !data.company) {
        return false;
      }
      return true;
    },
    {
      message: "Company name is required for commercial leads",
      path: ["company"],
    }
  );

type CustomerFormValues = z.infer<typeof customerQRSchema>;

const initialValues: CustomerFormValues = {
  work_required: "",
  first_name: "",
  surname: "",
  contact_preference: [],
  phone: "",
  email: "",
  postcode: "",
  address_line_1: "",
  address_line_2: "",
  city: "",
  country: "United Kingdom",
  share_location: true,
  lead_type: "",
  company: "",
};

export default function CustomerQRPage() {
  const params = useParams();
  const accessKey = params?.accessKey as string;

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerQRSchema),
    defaultValues: initialValues,
    mode: "onChange",
  });
  const [currentStep, setCurrentStep] = useState<Step>("work");
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addressSuggestions, setAddressSuggestions] = useState<AddressSuggestion[]>([]);
  const [isLookupLoading, setIsLookupLoading] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [tenantData, setTenantData] = useState<TenantData | null>(null);
  const [isLoadingTenant, setIsLoadingTenant] = useState(true);
  const [tenantError, setTenantError] = useState(false);
  const { fetchLookupAddress, fetchAddressDetails } = useCommonStore();
  const { toast } = useToast();
  const suggestionRef = useRef<HTMLDivElement | null>(null);
  const postcodeContainerRef = useRef<HTMLDivElement | null>(null);

  const primaryContact = useMemo(() => {
    if (!tenantData?.contact_information || !Array.isArray(tenantData.contact_information)) {
      return null;
    }
    return tenantData.contact_information.find(
      (contact: ContactInformation) => contact?.contact_type === "primary"
    );
  }, [tenantData]);

  // Fetch tenant data by access key
  useEffect(() => {
    const fetchTenantData = async () => {
      if (!accessKey) return;

      try {
        setIsLoadingTenant(true);
        const response = await getTenantDataByAccessKey({ access_key: accessKey });
        if (response.success) {
          setTenantData(response.data);
        } else {
          setTenantError(true);
        }
      } catch (_error: unknown) {
        setTenantError(true);
      } finally {
        setIsLoadingTenant(false);
      }
    };

    fetchTenantData();
  }, [accessKey, toast]);

  const stepIndex = useMemo(() => {
    if (currentStep === "success") {
      return stepConfig.length;
    }
    return stepConfig.findIndex(step => step.id === currentStep);
  }, [currentStep]);

  const handleNext = async () => {
    let fieldsToValidate: (keyof CustomerFormValues)[] = [];

    if (currentStep === "work") {
      fieldsToValidate = ["work_required"];
    } else if (currentStep === "contact") {
      fieldsToValidate = [
        "first_name",
        "surname",
        "contact_preference",
        "phone",
        "email",
        "lead_type",
      ];
      if (form.getValues("lead_type") === "commercial") {
        fieldsToValidate.push("company");
      }
    } else if (currentStep === "address") {
      fieldsToValidate = ["postcode", "address_line_1", "city", "country"];
    }

    // Trigger validation for current step fields
    const isValid = await form.trigger(fieldsToValidate);

    if (isValid) {
      if (currentStep === "work") {
        setCurrentStep("contact");
      } else if (currentStep === "contact") {
        setCurrentStep("address");
      }
    }
  };

  const handleBack = () => {
    if (currentStep === "address") {
      setCurrentStep("contact");
    } else if (currentStep === "contact") {
      setCurrentStep("work");
    }
  };

  const handleCompletion = () => {
    form.handleSubmit(async data => {
      if (!accessKey) {
        toast({
          title: "Missing access key",
          description: "Unable to submit form without a valid access key.",
          variant: "destructive",
        });
        return;
      }

      setIsSubmitting(true);

      const payload = {
        first_name: data.first_name,
        surname: data.surname,
        name: `${data.first_name} ${data.surname}`.trim(),
        email: data.email,
        phone: data.phone,
        source: "website_enquiry",
        contact_preference: Array.isArray(data.contact_preference) ? data.contact_preference : [],
        work_required: data.work_required,
        lead_type: data.lead_type,
        company: data.lead_type === "commercial" ? data.company : undefined,
        leadAddresses:
          data.address_line_1 || data.city || data.postcode
            ? [
                {
                  address_line1: data.address_line_1 || "",
                  address_line2: data.address_line_2 || "",
                  city: data.city || "",
                  postal_code: data.postcode || "",
                  country: data.country || "United Kingdom",
                },
              ]
            : [],
        leadDocuments: documents.map(doc => {
          return {
            document_name: doc.name || doc.file?.name || "Document",
            document_type: doc.type || "",
            file_url: doc.url || "",
            mime_type: doc.type || doc.file?.type || "",
          };
        }),
      };

      try {
        await createPublicLead(accessKey, payload);
        // toast({
        //   title: "Submission successful",
        //   description: "Thank you. Our team will reach out shortly.",
        // });
        setCurrentStep("success");
      } catch (error: unknown) {
        toast({
          title: "Submission failed",
          description: error instanceof Error ? error.message : "Please try again later.",
          variant: "destructive",
        });
      } finally {
        setIsSubmitting(false);
      }
    })();
  };

  const handleLookup = async () => {
    const postcode = form.getValues("postcode");
    if (!postcode) {
      toast({
        title: "Postcode required",
        description: "Enter a postcode before looking up the address.",
        variant: "destructive",
      });
      return;
    }
    try {
      setIsLookupLoading(true);
      const res = await fetchLookupAddress(postcode, accessKey);
      const suggestions = res?.suggestions || [];
      setAddressSuggestions(suggestions);
      if (!suggestions.length) {
        toast({
          title: "No matches",
          description: "We could not find an address for that postcode.",
          variant: "destructive",
        });
      }
    } catch (err: unknown) {
      toast({
        title: "Lookup failed",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLookupLoading(false);
    }
  };

  const handleSelectSuggestion = async (url: string) => {
    try {
      const res = await fetchAddressDetails(url, accessKey);
      const addr = res?.address || {};
      form.setValue("address_line_1", addr.line1 || "");
      form.setValue("address_line_2", addr.line2 || "");
      form.setValue("city", addr.town || "");
      form.setValue("country", addr.country || "United Kingdom");
      form.setValue("postcode", (addr.postcode || "").toUpperCase());
      setAddressSuggestions([]);
    } catch (err: unknown) {
      toast({
        title: "Unable to load address",
        description: err instanceof Error ? err.message : "Pick another suggestion.",
        variant: "destructive",
      });
    }
  };

  // Handle click outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const isClickInsideSuggestions = suggestionRef.current?.contains(target);
      const isClickInsidePostcode = postcodeContainerRef.current?.contains(target);

      if (!isClickInsideSuggestions && !isClickInsidePostcode) {
        setAddressSuggestions([]);
      }
    };

    if (addressSuggestions.length > 0) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [addressSuggestions.length]);

  const renderStepIndicator = () => (
    <div className="bg-white border-b border-[#E4E7EC] -mx-4 px-4 pb-2 sm:-mx-6 sm:px-6 sm:pb-4 mb-6 sm:mb-10">
      <div className="mx-auto flex w-full max-w-3xl items-center">
        {stepConfig.map((step, idx) => {
          const isCompleted = idx < stepIndex || currentStep === "success";
          const isActive = idx === stepIndex && currentStep !== "success";

          // Determine circle styling based on state
          let circleClasses = "";
          let labelClasses = "";

          if (isCompleted) {
            // Completed step: dark green with checkmark
            circleClasses = "bg-[#00662A] text-white";
            labelClasses = "text-[#0F6D3F]";
          } else if (isActive) {
            // Active step: dark blue with number
            circleClasses = "bg-[#4334B5] text-white";
            labelClasses = "text-[#4334B5]";
          } else {
            // Inactive step: light blue with dark blue text
            circleClasses = "bg-[#E3E7FF] text-[#4334B5]";
            labelClasses = "text-[#4334B5]";
          }

          // Line color is based on the current step's state
          let lineColor = "#DFE2F5"; // Default light gray
          if (idx < stepConfig.length - 1) {
            if (isCompleted) {
              // Line after completed step is green
              lineColor = "#00662A";
            } else if (isActive) {
              // Line after active step is light blue/grey
              lineColor = "#DFE2F5";
            }
            // Otherwise stays light gray
          }

          return (
            <Fragment key={step.id}>
              <div className="flex flex-1 items-center justify-center">
                <div className="flex items-center gap-2 sm:gap-3">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold sm:h-8 sm:w-8 sm:text-sm ${circleClasses}`}
                  >
                    {isCompleted ? <Check className="h-4 w-4 sm:h-5 sm:w-5" /> : idx + 1}
                  </div>
                  <span className={`text-xs font-semibold sm:text-sm ${labelClasses}`}>
                    {step.label}
                  </span>
                </div>
              </div>
              {idx !== stepConfig.length - 1 && (
                <div
                  className="h-[2px] flex-1 mx-2 sm:mx-3 rounded-full"
                  style={{ backgroundColor: lineColor }}
                />
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );

  const renderWorkStep = () => (
    <>
      <div className="considering-from">
        <h1 className="text-xl font-semibold text-gray-900 sm:text-xl">
          Hi! Thank you for considering{" "}
          {tenantData?.company_name || tenantData?.business_name || "Company"} to take on your work.
        </h1>
        <p className="mt-2 mb-4 text-sm text-gray-600">
          Please let us know a bit about your requirements below.
        </p>
        <FormField
          control={form.control}
          name="work_required"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Work required <span className="text-red-500">*</span>
              </FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Please describe your requirement here…"
                  {...field}
                  className="min-h-[150px] input-bg"
                  value={field.value || ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <DocumentUpload
        documents={documents}
        onDocumentsChange={setDocuments}
        onUploadStateChange={setIsUploading}
        folder="other"
        publicAccessKey={accessKey}
      />

      <div className="mt-5 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-gray-700 flex items-start gap-2 sm:p-4">
        <Info className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
        <span>
          We&apos;ll use this info to understand your needs better and match you with the right
          team.
        </span>
      </div>
    </>
  );

  const renderContactStep = () => (
    <>
      <h1 className="text-xl font-semibold text-gray-900 sm:text-xl">
        Thank you. Next, we just need a few contact details so we can get in touch once we&apos;ve
        reviewed your request.
      </h1>

      <div className="mt-6 space-y-4 box-input-bg">
        <FormField
          control={form.control}
          name="first_name"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel className="text-sm font-medium text-gray-900">
                First name <span className="text-red-500">*</span>
              </FormLabel>
              <FormControl>
                <Input type="text" placeholder="Enter here" {...field} value={field.value || ""} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="surname"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel className="text-sm font-medium text-gray-900">
                Surname <span className="text-red-500">*</span>
              </FormLabel>
              <FormControl>
                <Input type="text" placeholder="Enter here" {...field} value={field.value || ""} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="lead_type"
          render={({ field }) => (
            <FormItem className="space-y-2 box-input-bg">
              <FormLabel className="text-sm font-medium text-gray-900">
                Lead Type <span className="text-red-500">*</span>
              </FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="commercial">Commercial</SelectItem>
                  <SelectItem value="residential">Residential</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {form.watch("lead_type") === "commercial" && (
          <FormField
            control={form.control}
            name="company"
            render={({ field }) => (
              <FormItem className="space-y-2 box-input-bg">
                <FormLabel className="text-sm font-medium text-gray-900">
                  Company Name <span className="text-red-500">*</span>
                </FormLabel>
                <FormControl>
                  <Input
                    type="text"
                    placeholder="Enter company name"
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <FormField
          control={form.control}
          name="contact_preference"
          render={({ field }) => (
            <FormItem className="space-y-2 box-input-bg">
              <FormLabel>
                {" "}
                Contact Preference <span className="text-red-500">*</span>
              </FormLabel>
              <FormControl>
                <MultiSelect
                  options={[
                    { value: "phone_call", label: "Phone Call" },
                    { value: "email", label: "Email" },
                    { value: "sms", label: "SMS" },
                    { value: "whatsapp", label: "WhatsApp" },
                  ]}
                  value={Array.isArray(field.value) ? field.value : []}
                  onChange={field.onChange}
                  placeholder="Select"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel className="text-sm font-medium text-gray-900">
                Phone number <span className="text-red-500">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  type="tel"
                  placeholder="+44 7123 456 789"
                  {...field}
                  value={field.value || ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel className="text-sm font-medium text-gray-900">
                Email Address <span className="text-red-500">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="email@example.com"
                  {...field}
                  value={field.value || ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <div className="mt-5 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-gray-700 flex items-start gap-2 sm:p-4">
        <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
        <span>
          Your contact details help us reach out with updates and next steps. We won&apos;t share
          them externally.
        </span>
      </div>
    </>
  );

  const renderAddressStep = () => (
    <>
      <h1 className="text-xl font-semibold text-gray-900 sm:text-xl">
        That&apos;s great! Finally, if you&apos;d like to share your location, it&apos;ll help us
        plan this work for you.
      </h1>
      <p className="text-sm text-gray-600">
        If not, simply hit Skip Step and we&apos;ll get back to you soon.
      </p>

      <div className="mt-6 space-y-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-[#6963FF]" />
            <h3 className="font-semibold">Address</h3>
          </div>
        </div>

        <div className="labeloverlay-form  flex gap-4 flex-row " ref={postcodeContainerRef}>
          <FormField
            control={form.control}
            name="postcode"
            render={({ field }) => (
              <FormItem className="overlay-block flex-1 relative">
                <FormLabel className="overlay-label block text-sm font-medium text-gray-900">
                  Postcode <span className="text-red-500">*</span>
                </FormLabel>
                <FormControl>
                  <div className="relative box-input-bg">
                    <Input
                      className="mt-0 md:mt-2"
                      type="text"
                      placeholder="BL1 3AD"
                      {...field}
                      value={(field.value as string) ? field.value.toUpperCase() : ""}
                      onChange={e => field.onChange(e.target.value.toUpperCase())}
                    />
                    {addressSuggestions.length > 0 && (
                      <div
                        ref={suggestionRef}
                        className="absolute top-full left-0 z-50 w-full max-h-60 overflow-auto rounded-md border bg-popover text-popover-foreground shadow-md mt-1"
                      >
                        {addressSuggestions.map(sugg => (
                          <div
                            key={sugg.url}
                            onMouseDown={e => {
                              e.preventDefault();
                              void handleSelectSuggestion(sugg.url);
                            }}
                            className={cn(
                              "relative flex cursor-pointer select-none items-center py-2 pl-8 pr-8 text-sm rounded-md w-full",
                              "hover:bg-accent hover:text-accent-foreground"
                            )}
                          >
                            <span className="truncate">{sugg.address}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            type="button"
            onClick={handleLookup}
            className="mt-7 h-10 w-auto px-6 flex items-center justify-center gap-2"
          >
            {isLookupLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Lookup
              </>
            ) : (
              "Lookup"
            )}
          </Button>
        </div>

        <div className="space-y-4  box-input-bg">
          <FormField
            control={form.control}
            name="address_line_1"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="block text-sm font-medium text-gray-900">
                  Address Line 1 <span className="text-red-500">*</span>
                </FormLabel>
                <FormControl>
                  <Input
                    type="text"
                    placeholder="123 High Street"
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="address_line_2"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="block text-sm font-medium text-gray-900">
                  Address Line 2
                </FormLabel>
                <FormControl>
                  <Input
                    type="text"
                    placeholder="Apartment, suite, etc."
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="city"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="block text-sm font-medium text-gray-900">
                  City <span className="text-red-500">*</span>
                </FormLabel>
                <FormControl>
                  <Input type="text" placeholder="London" {...field} value={field.value || ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="country"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="block text-sm font-medium text-gray-900">
                  Country <span className="text-red-500">*</span>
                </FormLabel>
                <FormControl>
                  <Input
                    type="text"
                    placeholder="United Kingdom"
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </div>

      <div className="mt-5 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-gray-700 flex items-start gap-2 sm:p-4">
        <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
        <span>
          Sharing your location helps us plan resources better. It&apos;s optional and only used for
          scheduling.
        </span>
      </div>
    </>
  );

  const renderSuccessStep = () => (
    <div className="flex flex-col items-center justify-center px-4 text-center w-full sm:px-6">
      <div className="w-16 h-16 bg-orange-500 rounded-full flex items-center justify-center shadow-sm border-4 border-orange-600 sm:w-20 sm:h-20">
        <Check className="h-8 w-8 text-white stroke-[3] sm:h-10 sm:w-10" />
      </div>
      <h1 className="text-xl font-semibold text-gray-900 mt-4 sm:mt-6 sm:text-xl">
        Submitted successfully
      </h1>
      <p className="mt-2 text-sm text-gray-600 max-w-md sm:mt-3 sm:text-base">
        Thank you. Our team will contact you soon.
      </p>
    </div>
  );

  const renderStepContent = () => {
    if (currentStep === "work") return renderWorkStep();
    if (currentStep === "contact") return renderContactStep();
    if (currentStep === "address") return renderAddressStep();
    return renderSuccessStep();
  };

  const renderFooter = () => (
    <footer className="mt-6 text-center text-xs text-gray-600 sm:mt-10 sm:text-sm">
      <div className="flex flex-col items-center gap-1">
        {currentStep !== "success" && (
          <p className="text-xs sm:text-sm">
            Having trouble?{" "}
            <button
              type="button"
              onClick={() => setIsContactModalOpen(true)}
              className="text-[#4334B5] underline hover:text-[#4334B5]/80 transition-colors"
            >
              Contact us directly here.
            </button>
          </p>
        )}

        <div className="flex flex-col items-center gap-1 mt-2 sm:mt-3">
          <div className="flex items-center text-[#242424] font-medium">
            <span className="mr-[-15px] mb-1 text-xs sm:text-sm">Powered by</span>
            <Image
              src="/Logo/logo_pelican.svg"
              alt="Pelican"
              className="h-4 sm:h-5"
              width={80}
              height={80}
            />
          </div>

          <p className="text-[10px] text-[#242424] sm:text-xs">
            © Copyright {new Date().getFullYear()} Pelican Pvt. Ltd. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );

  if (isLoadingTenant) {
    return <FullScreenLoader isLoading={isLoadingTenant} />;
  }

  if (tenantError) {
    notFound();
  }

  const safeTenantLogoUrl = sanitizeUrl(tenantData?.logo_url, "");

  return (
    <div className="w-full min-h-screen bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 left-0 right-0 z-50 w-full bg-[#100E42] px-4 py-2 sm:px-6 sm:py-3">
        <div className="flex items-center gap-3">
          {safeTenantLogoUrl ? (
            <Image
              src={safeTenantLogoUrl}
              alt="Company Logo"
              width={40}
              height={40}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded object-contain bg-white"
            />
          ) : (
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-orange-500 to-orange-700 rounded flex items-center justify-center flex-shrink-0">
              {tenantData?.company_name ? (
                <span className="text-white text-xs sm:text-sm font-bold">
                  {tenantData.company_name.charAt(0).toUpperCase()}
                </span>
              ) : (
                <span className="text-white text-xs sm:text-sm font-bold">S</span>
              )}
            </div>
          )}
          <span className="text-white text-sm sm:text-base font-normal">
            {tenantData?.company_name || tenantData?.business_name || "Loading..."}
          </span>
        </div>
      </header>

      <div className="w-full p-4 sm:p-6">
        <div className="max-w-2xl mx-auto">
          <Form {...form}>
            <form
              onSubmit={e => e.preventDefault()}
              className={`w-full border p-4 bg-white border-[#E4E7EC] rounded-2xl sm:p-6 ${
                currentStep === "success"
                  ? "flex flex-col min-h-[85vh] justify-between sm:min-h-[90vh]"
                  : ""
              }`}
            >
              {currentStep !== "success" && renderStepIndicator()}

              <div
                className={`space-y-6 ${
                  currentStep === "success" ? "flex-1 flex items-center" : ""
                }`}
              >
                {renderStepContent()}
              </div>

              {renderFooter()}

              {currentStep !== "success" && (
                <div className="sticky bottom-0 left-0 right-0 z-10 mt-6 border-t border-[#F2F4F7] bg-white boxs-shadow sm:mt-8 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6">
                  <div className="flex flex-row justify-end gap-3 px-4 sm:px-6 pt-4 pb-4 sm:pt-4 sm:pb-4">
                    {currentStep !== "work" ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="px-4 sm:px-12 w-[150px]"
                        onClick={handleBack}
                      >
                        Back
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      className="px-4 sm:px-12 w-[165px]"
                      onClick={currentStep === "address" ? handleCompletion : handleNext}
                      disabled={isUploading || isSubmitting}
                    >
                      {currentStep === "address" && isSubmitting && (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      )}
                      {currentStep === "address" ? "Complete Submission" : "Next"}
                    </Button>
                  </div>
                </div>
              )}
            </form>
          </Form>
        </div>
      </div>

      <ContactModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        email={primaryContact?.email || tenantData?.users?.[0]?.email || ""}
        phone={primaryContact?.primary_phone || tenantData?.users?.[0]?.phone_number || ""}
        entityName="us"
      />
    </div>
  );
}
