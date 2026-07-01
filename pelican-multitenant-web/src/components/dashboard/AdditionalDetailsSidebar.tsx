"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "@/hooks/use-toast";
import { HTTP_CALL } from "@/lib/api";
import uploadFile from "@/lib/uploadFileV2";
import { getErrorMessage } from "@/lib/utils";
import { useCommonStore } from "@/store/commonStore";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSession } from "next-auth/react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { TradeCategorySelect } from "./TradeCategorySelect";

// --- Helper Icons ---
const BackArrowIcon = ({ className = "h-6 w-6" }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={2}
    stroke="currentColor"
    className={className}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
  </svg>
);
const CheckCircleIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    className="h-5 w-5 text-green-500"
    viewBox="0 0 20 20"
    fill="currentColor"
  >
    <path
      fillRule="evenodd"
      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
      clipRule="evenodd"
    />
  </svg>
);
const CircleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="10" cy="10" r="9.5" fill="#C4D3F2" stroke="#C4D3F2" />
  </svg>
);

const UploadIcon = ({ className = "h-8 w-8" }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    className={className}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
    />
  </svg>
);

// Define the schema for all fields in the sidebar
const detailsSchema = z.object({
  companyName: z.string().optional(),
  vatNumber: z
    .string()
    .optional()
    .refine(val => !val || /^[a-zA-Z0-9]+$/.test(val), {
      message: "VAT number must contain only letters and digits",
    })
    .refine(val => !val || val.length <= 20, {
      message: "VAT number must be at most 20 characters long",
    }),
  tradeCategories: z
    .array(
      z.object({
        id: z.number().optional(), // Existing categories will have an ID
        title: z.string(),
      })
    )
    .optional(),
  postcode: z
    .string()
    .optional()
    .refine(
      val =>
        !val ||
        /^([Gg][Ii][Rr] 0[Aa]{2})|((([A-Za-z][0-9]{1,2})|(([A-Za-z][A-Ha-hJ-Yj-y][0-9]{1,2})|(([A-Za-z][0-9][A-Za-z])|([A-Za-z][A-Ha-hJ-Yj-y][0-9]?[A-Za-z]?))))\s?[0-9][A-Za-z]{2})$/.test(
          val
        ),
      { message: "Enter a valid post code" }
    ),
  address: z.string().optional(),
  // Manual address fields
  addressLine1: z.string().max(100, "Address Line 1 must be at most 100 characters").optional(),
  addressLine2: z.string().max(100, "Address Line 2 must be at most 100 characters").optional(),
  city: z.string().max(50, "City must be at most 50 characters").optional(),
  country: z.string().max(50, "Country must be at most 50 characters").optional(),
  companyLogo: z.any().optional(),
});

type FormValues = z.infer<typeof detailsSchema>;

type AdditionalDetailsSidebarProps = {
  isOpen: boolean;
  onClose: (value: boolean) => void;
  initialData?: {
    logo_url?: string | null;
    isManualAddress?: boolean;
    company_name?: string | null;
    vat_number?: string | null;
    trade_categories?: Array<{ id: string | number; name: string }> | null;
    postal_code?: string | null;
    registered_address?: string | null;
    registeredAddressStructured?: {
      addressLine1?: string;
      addressLine2?: string;
      city?: string;
      country?: string;
    } | null;
  } | null;
};

export const AdditionalDetailsSidebar = ({
  isOpen,
  onClose,
  initialData,
}: AdditionalDetailsSidebarProps) => {
  const [logoPreview, setLogoPreview] = useState(initialData?.logo_url ?? null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "completed" | "error">(
    "idle"
  );
  const [masterCategories, setMasterCategories] = useState([]);
  const [lookupResults, setLookupResults] = useState<Array<{ url: string; address: string }>>([]);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [isManualEntry, setIsManualEntry] = useState(Boolean(initialData?.isManualAddress));
  const { fetchLookupAddress, fetchAddressDetails, fetchTenantData } = useCommonStore();
  const { data: session } = useSession();

  // suggestionRef and click outside logic removed as Select handles it

  const handleLookup = async () => {
    const postcode = form.getValues("postcode");
    if (!postcode) return;
    setLoadingLookup(true);
    try {
      const res = await fetchLookupAddress(postcode);
      // Clear validation errors
      form.clearErrors("postcode");
      const suggestions = res.suggestions || [];
      setLookupResults(suggestions);

      // Toast if no suggestions
      if (suggestions.length === 0) {
        toast({
          title: "No results",
          description: "No addresses found for this postcode",
          variant: "destructive",
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong";

      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
      setLookupResults([]);
    } finally {
      setLoadingLookup(false);
    }
  };

  const handleSelectSuggestion = async (url: string) => {
    const res = await fetchAddressDetails(url);
    const addr = res.address;

    // Set the postcode
    if (addr.postcode) {
      form.setValue("postcode", addr.postcode);
    }

    if (isManualEntry) {
      // If in manual mode, populate individual fields
      if (addr.line1) {
        form.setValue("addressLine1", addr.line1);
      }
      if (addr.line2) {
        form.setValue("addressLine2", addr.line2);
      } else if (addr.line3) {
        form.setValue("addressLine2", addr.line3);
      }
      if (addr.town) {
        form.setValue("city", addr.town);
      }
      if (addr.country) {
        form.setValue("country", addr.country);
      }
    } else {
      // If not in manual mode, combine and set in single address field
      // Postcode removed from string as it has its own field
      const fullAddress = [addr.line1, addr.town, addr.country].filter(Boolean).join(", ");
      form.setValue("address", fullAddress);
    }

    setLookupResults([]);
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(detailsSchema),
  });

  useEffect(() => {
    if (initialData) {
      const resetValues = {
        companyName: initialData.company_name || "",
        vatNumber: initialData.vat_number || "",
        tradeCategories:
          initialData.trade_categories?.map(cat => ({
            id: Number(cat.id),
            title: cat.name,
          })) || [],
        postcode: initialData.postal_code || "",
        address: initialData.registered_address || "",
        addressLine1: initialData?.registeredAddressStructured?.addressLine1 || "",
        addressLine2: initialData?.registeredAddressStructured?.addressLine2 || "",
        city: initialData?.registeredAddressStructured?.city || "",
        country: initialData?.registeredAddressStructured?.country || "United Kingdom",
        companyLogo: initialData.logo_url || null,
      };

      form.reset(resetValues);
      setLogoPreview(resetValues.companyLogo);
    }
  }, [initialData, form]);

  useEffect(() => {
    setIsManualEntry(Boolean(initialData?.isManualAddress));
  }, [initialData?.isManualAddress]);

  useEffect(() => {
    if (!isOpen) {
      if (initialData) {
        form.reset({
          companyName: initialData.company_name || "",
          vatNumber: initialData.vat_number || "",
          tradeCategories:
            initialData.trade_categories?.map(cat => ({
              id: Number(cat.id),
              title: cat.name,
            })) || [],
          postcode: initialData.postal_code || "",
          address: initialData.registered_address || "",
          addressLine1: initialData?.registeredAddressStructured?.addressLine1 || "",
          addressLine2: initialData?.registeredAddressStructured?.addressLine2 || "",
          city: initialData?.registeredAddressStructured?.city || "",
          country: initialData?.registeredAddressStructured?.country || "United Kingdom",
          companyLogo: initialData.logo_url || null,
        });
        setLogoPreview(initialData.logo_url || null);
      }
      setIsManualEntry(Boolean(initialData?.isManualAddress));
    }
  }, [isOpen, initialData, initialData?.isManualAddress, form]);

  useEffect(() => {
    if (!isOpen) return;

    const fetchMasterCategories = async () => {
      try {
        const res = await HTTP_CALL({ url: "masters/categories", method: "GET" });
        setMasterCategories(res);
      } catch (error: unknown) {
        getErrorMessage(error, "Failed to fetch master categories");
      }
    };

    if (masterCategories.length === 0) {
      fetchMasterCategories();
    }
  }, [isOpen, masterCategories.length]);

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const tenantId = session?.user?.tenantId ?? 0;

    if (!tenantId) {
      toast({
        title: "Error",
        description: "Tenant ID not found. Please log in again.",
        variant: "destructive",
      });
      return;
    }

    const file = e.target.files?.[0];
    const allowedImageTypes = ["image/png", "image/svg+xml", "image/jpeg", "image/webp"];
    if (!file) return;

    if (!allowedImageTypes.includes(file.type)) {
      toast({
        variant: "destructive",
        title: "Invalid File Type",
        description: "Please select a PNG, SVG, JPEG, or WEBP file.",
      });
      return;
    }

    setLogoPreview(URL.createObjectURL(file));
    setUploadStatus("uploading");
    setUploadProgress(0);

    try {
      const { fileUrl } = await uploadFile(file, `image/tenant/company/${tenantId}`, percent =>
        setUploadProgress(percent)
      );

      form.setValue("companyLogo", fileUrl); // set uploaded S3 URL in form
      setUploadStatus("completed");
    } catch (error) {
      setUploadStatus("error");
      setLogoPreview(null);
      toast({
        title: "Upload Failed",
        description: `Logo "${file.name}" could not be uploaded.`,
        variant: "destructive",
      });
    }
  };

  const removeLogo = () => {
    form.setValue("companyLogo", null);
    setLogoPreview(null);
    setUploadStatus("idle");
  };

  const handleSubmit = async (data: FormValues) => {
    // Format trade categories: send id for existing, category_name for new
    const formattedTradeCategories =
      data.tradeCategories?.map(category => {
        if (category.id) {
          // Existing category - send just the id
          return category.id;
        } else {
          // New category - send object with category_name
          return { category_name: category.title };
        }
      }) || [];

    const payload: Record<string, unknown> = {
      companyName: data.companyName,
      vatNumber: data.vatNumber,
      tradeCategories: formattedTradeCategories,
      postalCode: data.postcode || "",
      logoUrl: data?.companyLogo,
    };

    // If manual entry mode, send structured address
    if (isManualEntry) {
      payload.registeredAddressStructured = {
        addressLine1: data.addressLine1 || "",
        addressLine2: data.addressLine2 || "",
        city: data.city || "",
        postalCode: data.postcode || "",
        country: data.country || "",
      };
    } else {
      // If not in manual mode, send combined address
      payload.registeredAddress = data.address || "";
    }

    try {
      await HTTP_CALL({
        url: "settings/company",
        method: "PUT",
        body: payload,
      });
      toast({ title: "Success!", description: "Your details have been updated." });
      fetchTenantData();
      onClose(true);
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Update failed");
      toast({ variant: "destructive", title: "Update Failed", description: message });
    }
  };

  const isSectionComplete = (section: "company" | "address" | "branding") => {
    if (!initialData) return false;
    switch (section) {
      case "company":
        return (
          !!initialData.company_name &&
          !!initialData.vat_number &&
          !!initialData.trade_categories?.[0]?.name
        );
      case "address":
        return !!initialData.postal_code;
      case "branding":
        return !!initialData.logo_url;
      default:
        return false;
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={() => onClose(false)}>
      {/* MODIFIED: Removed padding and adjusted flex layout */}
      <SheetContent className="w-[315px] sm:w-[540px] flex flex-col p-0 ">
        {/* --- FIXED HEADER --- */}
        <div className="p-6 pb-2">
          <SheetHeader className="text-left bg-[#100E42] px-6 py-4 -mx-6 -mt-6">
            <SheetTitle className="text-white flex items-center">
              <button
                onClick={() => onClose(false)}
                className="mr-4 text-white hover:text-gray-300"
              >
                <BackArrowIcon />
              </button>
              <div>Additional Details</div>
            </SheetTitle>
          </SheetHeader>
          <div className="px-1 text-left mt-6">
            <h3 className="font-semibold text-lg">Finishing your account setup?</h3>
            <SheetDescription className="text-sm">
              You can back out at any time and come back to this later.
            </SheetDescription>
          </div>
        </div>

        {/* --- SCROLLABLE MAIN FORM AREA --- */}
        {/* MODIFIED: This new div handles scrolling */}
        <div className="flex-grow overflow-y-auto px-6 scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-slate-100">
          <Form {...form}>
            {/* The form no longer needs flex properties for the main layout */}
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4 pt-4">
              <Accordion
                type="multiple"
                defaultValue={["company-details"]}
                className="w-full modal-design-content"
              >
                {/* --- Company Details Section --- */}
                <AccordionItem
                  value="company-details"
                  className="border rounded-lg shadow-sm mb-4 bg-white"
                >
                  <AccordionTrigger className="px-4 hover:no-underline bg-[#F7F9FD] rounded-l-lg rounded-r-lg">
                    <div className="flex items-center space-x-3">
                      {isSectionComplete("company") ? <CheckCircleIcon /> : <CircleIcon />}

                      <span className="font-semibold text-base">Company Details</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-4 pt-2 space-y-4 border-t trade-content">
                    <FormField
                      name="companyName"
                      control={form.control}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Beboc" {...field} />
                          </FormControl>
                          <FormDescription className="text-orange-500 text-xs"></FormDescription>
                        </FormItem>
                      )}
                    />
                    <FormField
                      name="vatNumber"
                      control={form.control}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>VAT Number</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. GB123456789" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      name="tradeCategories"
                      control={form.control}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Trade Category</FormLabel>
                          <TradeCategorySelect
                            masterCategories={masterCategories}
                            selectedCategories={field.value || []}
                            onChange={field.onChange}
                          />
                        </FormItem>
                      )}
                    />
                  </AccordionContent>
                </AccordionItem>

                {/* --- Registered Address Section --- */}
                <AccordionItem
                  value="address"
                  className="border rounded-lg shadow-sm mb-4 bg-white"
                >
                  <AccordionTrigger className="px-4 hover:no-underline bg-[#F7F9FD] rounded-l-lg rounded-r-lg">
                    <div className="flex items-center space-x-3">
                      {isSectionComplete("address") ? <CheckCircleIcon /> : <CircleIcon />}
                      <span className="font-semibold text-base">Registered Address</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-4 pt-2 space-y-4 border-t relative">
                    {/* Postcode Lookup - Always Visible */}
                    <FormField
                      name="postcode"
                      control={form.control}
                      render={({ field, fieldState }) => (
                        <FormItem className="relative">
                          <FormLabel>Postcode</FormLabel>
                          <div className="flex space-x-2">
                            <FormControl className="flex-1">
                              <Input placeholder="e.g. BL1 3AD" {...field} />
                            </FormControl>
                            <Button
                              type="button"
                              className="bg-orange-500 hover:bg-orange-600 text-white text-base h-13"
                              onClick={handleLookup}
                              loading={loadingLookup}
                              disabled={
                                loadingLookup || !!fieldState?.error || !field.value?.trim()
                              }
                            >
                              Lookup
                            </Button>
                          </div>

                          {/* Suggestions handled via Select */}
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Address Section - Toggles between single field and manual fields */}
                    {!isManualEntry ? (
                      <>
                        {/* Single Address Field with Select */}
                        <FormField
                          name="address"
                          control={form.control}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Address</FormLabel>
                              <FormControl>
                                <Select onValueChange={handleSelectSuggestion}>
                                  <SelectTrigger>
                                    <SelectValue placeholder={field.value || "Select an address"} />
                                  </SelectTrigger>
                                  <SelectContent className="w-[var(--radix-select-trigger-width)]">
                                    {lookupResults.length > 0 ? (
                                      lookupResults.map((sugg, index) => (
                                        <SelectItem key={index} value={sugg.url}>
                                          {sugg.address}
                                        </SelectItem>
                                      ))
                                    ) : (
                                      <SelectItem value="no-results" disabled>
                                        No results found
                                      </SelectItem>
                                    )}
                                  </SelectContent>
                                </Select>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Enter Manually Link */}
                        <div className="pt-1">
                          <a
                            className="text-blue-600 cursor-pointer hover:underline text-sm"
                            onClick={() => {
                              setIsManualEntry(true);
                              // Pre-fill country
                              form.setValue("country", "United Kingdom");
                              form.setValue("addressLine1", "");
                              form.setValue("addressLine2", "");
                              form.setValue("city", "");
                              form.setValue("address", "");
                            }}
                          >
                            Enter Manually
                          </a>
                        </div>
                      </>
                    ) : (
                      <>
                        {/* Manual Address Fields */}

                        <FormField
                          name="addressLine1"
                          control={form.control}
                          render={({ field }) => (
                            <FormItem className="sm:col-span-2">
                              <FormLabel>Address Line 1</FormLabel>
                              <FormControl>
                                <Input placeholder="e.g, 123 High Street" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          name="addressLine2"
                          control={form.control}
                          render={({ field }) => (
                            <FormItem className="sm:col-span-2">
                              <FormLabel>Address Line 2</FormLabel>
                              <FormControl>
                                <Input placeholder="e.g, 123 High Street" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          name="city"
                          control={form.control}
                          render={({ field }) => (
                            <FormItem className="sm:col-span-2">
                              <FormLabel>City</FormLabel>
                              <FormControl>
                                <Input placeholder="e.g, London" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          name="country"
                          control={form.control}
                          render={({ field }) => (
                            <FormItem className="sm:col-span-2">
                              <FormLabel>Country</FormLabel>
                              <FormControl>
                                <Input {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <div className="pt-2">
                          <a
                            className="text-sm text-blue-600 cursor-pointer hover:underline"
                            onClick={() => setIsManualEntry(false)}
                          >
                            Select automatically
                          </a>
                        </div>
                      </>
                    )}
                  </AccordionContent>
                </AccordionItem>

                {/* --- Company Branding Section --- */}
                <AccordionItem
                  value="branding"
                  className="border rounded-lg shadow-sm mb-4 bg-white"
                >
                  <AccordionTrigger className="px-4 hover:no-underline bg-[#F7F9FD] rounded-l-lg rounded-r-lg">
                    <div className="flex items-center space-x-3">
                      {isSectionComplete("branding") ? <CheckCircleIcon /> : <CircleIcon />}
                      <span className="font-semibold text-base">Company Branding</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-4 pt-4 space-y-4 border-t">
                    <FormLabel>Company Logo</FormLabel>
                    <div className="text-center">
                      {logoPreview ? (
                        <div className="flex flex-col items-center">
                          {/* Preview Box with recommended 512x512 */}
                          <div className="w-[220px] h-[220px] p-4 border-[#FF7733] border rounded-2xl overflow-hidden flex items-center justify-center">
                            <Image
                              src={logoPreview}
                              alt="Company Logo"
                              width={188}
                              height={188}
                              className="h-full w-full object-contain"
                              unoptimized={/^blob:|^data:/i.test(logoPreview)}
                            />
                          </div>
                          <Button
                            variant="link"
                            size="sm"
                            className="text-red-500 mt-2"
                            onClick={removeLogo}
                            type="button"
                          >
                            Remove
                          </Button>
                        </div>
                      ) : (
                        <div className="border-2 border-dashed rounded-lg p-8 flex flex-col items-center justify-center">
                          <UploadIcon className="text-gray-400 mb-2 w-8 h-8" />
                          <p className="font-semibold">Upload File Here</p>
                          <FormField
                            name="companyLogo"
                            control={form.control}
                            render={({ field: _field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input
                                    type="file"
                                    className="hidden"
                                    id="logo-upload"
                                    accept="image/png,image/jpeg,image/svg+xml"
                                    onChange={handleLogoChange}
                                  />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                          <label
                            htmlFor="logo-upload"
                            className="text-blue-600 cursor-pointer hover:underline text-sm mt-1"
                          >
                            Browse files
                          </label>
                        </div>
                      )}

                      {/* Guidelines */}
                      <p className="text-xs text-gray-500 text-center mt-2">
                        Recommended: <span className="font-medium">PNG/JPG</span> · Max 2MB <br />
                        Size: <span className="font-medium">500×500px (square)</span> or rectangular
                        up to 2:1 ratio <br />
                        Specification:{" "}
                        <span className="font-medium">Image should be 512 × 512 px</span>
                      </p>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </form>
          </Form>
        </div>

        {/* --- FIXED FOOTER --- */}
        <SheetFooter className="p-6 pt-4 border-t bg-white">
          <div className="w-full text-center">
            <Button
              type="submit"
              onClick={form.handleSubmit(handleSubmit)}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white text-base h-14"
              disabled={form.formState.isSubmitting || uploadStatus === "uploading"}
            >
              {uploadStatus === "uploading"
                ? `Uploading... ${uploadProgress}%`
                : form.formState.isSubmitting
                  ? "Saving..."
                  : "Complete Setup"}
            </Button>
            <p className="text-xs text-gray-500 mt-2">
              Once completed, you can access and change these details in Settings.
            </p>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
