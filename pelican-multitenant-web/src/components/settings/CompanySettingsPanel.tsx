"use client";

import * as z from "zod";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getCompanySettings,
  getTradeCategories,
  updateCompanySettings,
} from "@/services/settingsService";
import { CompanySettingsFormValues, CompanySettingsResponseData } from "@/types/settings";
import { ImageIcon, RefreshCw, Trash2, Upload } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { TradeCategorySelect } from "@/components/dashboard/TradeCategorySelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import uploadFile from "@/lib/uploadFileV2";
import { getErrorMessage } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { companySettingsSchema } from "@/schemas/settingsValidation";
import { useCommonStore } from "@/store/commonStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type Path } from "react-hook-form";

type TradeCategoryOption = {
  id?: number | string;
  title?: string;
  name?: string;
  category_heading?: string;
};

const DATE_FORMAT_OPTIONS = [
  { value: "DD/MM/YY", label: "DD/MM/YY" },
  { value: "DD/MM/YYYY", label: "DD/MM/YYYY" },
  { value: "MM/DD/YY", label: "MM/DD/YY" },
  { value: "MM/DD/YYYY", label: "MM/DD/YYYY" },
];

const CURRENCY_SYMBOL_OPTIONS = ["£", "$", "€"];

const DEFAULT_VALUES = {
  companyName: "",
  vatNumber: "",
  tradeCategory: "",
  tradeCategories: [],
  tenantName: "",
  emailAddress: "",
  phoneNumber: "",
  defaultTaxRate: "",
  dateFormat: "",
  currencySymbol: "",
  registeredAddress: "",
  postalCode: "",
  logoUrl: "",
  feedbackUrl: "",
  termsAndConditions: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  county: "",
  country: "",
} as ExtendedCompanySettingsFormValues;

const CompanySettingsSkeleton = () => (
  <div className="space-y-4">
    <Skeleton className="h-24 rounded-2xl" />
    <Skeleton className="h-64 rounded-2xl" />
    <Skeleton className="h-64 rounded-2xl" />
  </div>
);

const SectionShell = ({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) => (
  <Card className="setting-content-block-card">
    <div className="setting-content-block-card-inner">
      <div className="setting-content-block-card-left">
        {/* <p className="text-sm tracking-wide text-slate-800">
          Description
        </p> */}
        <h3 className="text-base font-semibold text-slate-1000">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="setting-content-block-card-right">{children}</div>
    </div>
  </Card>
);

const FieldValue = ({
  label,
  value,
  className,
}: {
  label: string;
  value?: React.ReactNode;
  className?: string;
}) => (
  <div className={cn("space-y-1", className)}>
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 sm:mb-0 mb-2">
      {label}
    </p>
    <div className="text-base break-words">{value ?? "—"}</div>
  </div>
);

// Helper to parse address string into components
const parseAddressString = (addressStr: string) => {
  if (!addressStr) return { addressLine1: "", addressLine2: "", city: "", county: "", country: "" };
  let parts = addressStr.split(/\n/);
  if (parts.length === 1 && addressStr.includes(",")) {
    parts = addressStr.split(",").map(s => s.trim());
  }
  return {
    addressLine1: parts[0] || "",
    addressLine2: parts[1] || "",
    city: parts[2] || "",
    county: "", // County removed
    country: parts[parts.length - 1] || "",
  };
};

// Define extended schema to include manual address fields
const extendedCompanySettingsSchema = companySettingsSchema.extend({
  addressLine1: z.string().optional(),
  addressLine2: z.string().optional(),
  city: z.string().optional(),
  county: z.string().optional(),
  country: z.string().optional(),
  tradeCategories: z
    .array(
      z.object({
        id: z.number().optional(),
        title: z.string(),
      })
    )
    .optional(),
  registeredAddressStructured: z
    .object({
      addressLine1: z.string(),
      addressLine2: z.string(),
      city: z.string(),
      // state (county) removed
      postalCode: z.string(),
      country: z.string(),
    })
    .optional(),
});

type ExtendedCompanySettingsFormValues = z.infer<typeof extendedCompanySettingsSchema>;

const mapApiResponseToFormValues = (
  data: CompanySettingsResponseData
): ExtendedCompanySettingsFormValues => {
  const addressComponents = parseAddressString(data?.registeredAddress?.address || "");

  // Use tradeCategories array from API if available, otherwise check for single tradeCategory string
  const tradeCategories = data?.companyDetails?.tradeCategories
    ? data.companyDetails.tradeCategories.map(cat => ({
        id: cat.id,
        title: cat.title,
      }))
    : data?.companyDetails?.tradeCategory
      ? [{ title: data.companyDetails.tradeCategory }]
      : [];

  return {
    companyName: data?.companyDetails?.companyName ?? "",
    vatNumber: data?.companyDetails?.vatNumber ?? "",
    tradeCategory: data?.companyDetails?.tradeCategory ?? "",
    tradeCategories: tradeCategories,
    tenantName: data?.tenantDetails?.tenantName ?? "",
    emailAddress: data?.tenantDetails?.emailAddress ?? "",
    phoneNumber: data?.tenantDetails?.phoneNumber ?? "",
    defaultTaxRate: data?.tenantDetails?.defaultTaxRate ?? "",
    dateFormat: data?.operationalPreference?.dateFormat ?? "",
    currencySymbol: data?.operationalPreference?.currencySymbol ?? "",
    registeredAddress: [
      addressComponents.addressLine1,
      addressComponents.addressLine2,
      addressComponents.city,
      addressComponents.country,
    ]
      .filter(Boolean)
      .join(", "),
    postalCode: data?.registeredAddress?.postalCode ?? "",
    logoUrl: data?.companyBranding?.logoUrl ?? "",
    feedbackUrl: data?.companyBranding?.feedbackUrl ?? "",
    termsAndConditions: data?.companyBranding?.termsAndConditions ?? "",
    ...addressComponents,
  };
};

const ViewLogo = ({ logoUrl, previewUrl }: { logoUrl?: string; previewUrl?: string }) => {
  const imgSrc = previewUrl || (logoUrl?.startsWith("http") ? logoUrl : "");
  if (!imgSrc) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <ImageIcon className="h-4 w-4" />
        <span>No logo uploaded</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4">
      <Image
        src={imgSrc}
        alt="Company logo"
        width={64}
        height={64}
        className="h-16 w-16 rounded-md border border-primary object-contain bg-slate-50"
      />
      <a
        href={imgSrc}
        target="_blank"
        rel="noreferrer"
        className="text-sm font-medium text-[#4A4950]"
      >
        Click to preview
      </a>
    </div>
  );
};

export default function CompanySettingsPanel() {
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [companyData, setCompanyData] = useState<ExtendedCompanySettingsFormValues>(DEFAULT_VALUES);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tradeCategories, setTradeCategories] = useState<TradeCategoryOption[]>([]);
  const [_loadingTradeCategories, setLoadingTradeCategories] = useState(false);

  // Lookup states
  const [lookupResults, setLookupResults] = useState<Array<{ url: string; address: string }>>([]);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const { fetchLookupAddress, fetchAddressDetails } = useCommonStore();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const suggestionRef = useRef<HTMLDivElement>(null);

  // Address view state
  const [showManualAddress, setShowManualAddress] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (suggestionRef.current && !suggestionRef.current.contains(event.target as Node)) {
        setLookupResults([]);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleLookup = async () => {
    const postcode = form.getValues("postalCode");
    if (!postcode) {
      toast({
        title: "Postcode required",
        description: "Please enter a postcode to lookup.",
        variant: "destructive",
      });
      return;
    }

    setLoadingLookup(true);
    try {
      const res = await fetchLookupAddress(postcode);
      const suggestions = res.suggestions || [];
      setLookupResults(suggestions);

      if (suggestions.length === 0) {
        toast({
          title: "No results",
          description: "No addresses found for this postcode",
          variant: "destructive",
        });
      }
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(err, "Something went wrong"),
        variant: "destructive",
      });
      setLookupResults([]);
    } finally {
      setLoadingLookup(false);
    }
  };

  const handleSelectSuggestion = async (url: string) => {
    try {
      const res = await fetchAddressDetails(url);
      const addr = res.address;

      // Common fields
      const postalCode = addr.postcode || "";
      form.setValue("postalCode", postalCode, { shouldDirty: true });

      if (showManualAddress) {
        // Populate individual fields
        form.setValue("addressLine1", addr.line1 || "", { shouldDirty: true });
        form.setValue("addressLine2", addr.line2 || "", { shouldDirty: true });
        form.setValue("city", addr.town || "", { shouldDirty: true });
        // County removed
        form.setValue("country", addr.country || "", { shouldDirty: true });
      } else {
        // Populate single string field in comma-separated format
        const formattedAddress = [
          addr.line1,
          addr.line2,
          addr.town,
          // postalCode removed from string as it has its own field
          addr.country,
        ]
          .filter(Boolean)
          .join(", ");

        form.setValue("registeredAddress", formattedAddress, { shouldDirty: true });
      }

      setLookupResults([]);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch address details.",
        variant: "destructive",
      });
    }
  };

  const form = useForm<ExtendedCompanySettingsFormValues>({
    resolver: zodResolver(extendedCompanySettingsSchema),
    defaultValues: DEFAULT_VALUES,
    mode: "onTouched",
    shouldFocusError: true,
  });

  // Watch manual fields to update registeredAddress string (optional syncing)
  // We remove the auto-sync to registeredAddress string in manual mode to keep them distinct
  // as per the requirement to send different payloads.

  // If user edits the text area directly...
  // We can keep the textarea parsing if we want to pre-fill manual fields when switching view.
  // Sync registeredAddress changes to manual fields when in simple view.
  // This ensures that if the user edits the textarea or does a lookup in simple view,
  // the manual fields are updated to match (best effort parsing).
  const watchedTextArea = form.watch("registeredAddress");
  useEffect(() => {
    if (!showManualAddress && watchedTextArea) {
      // Try to split by newline first (backend format), then by comma (lookup format)
      let parts = watchedTextArea.split(/\n/);
      if (parts.length === 1 && watchedTextArea.includes(",")) {
        parts = watchedTextArea.split(",").map(s => s.trim());
      }

      // We only update if the constructed manual fields would be different
      // to avoid over-aggressive updates or loops, although this is one-way when !showManualAddress.

      // Simple mapping strategy:
      // 0 -> Line 1
      // 1 -> Line 2
      // 2 -> City
      // 3 -> County
      // 4 -> Country
      // This matches the join order in handleSave / handleSelectSuggestion.

      form.setValue("addressLine1", parts[0] || "");
      form.setValue("addressLine2", parts[1] || "");
      form.setValue("city", parts[2] || "");
      // County removed
      // Assuming parts[3] was county and parts[4] was country in previous logic,
      // but if splitting string from "Line1, Line2, City, Postcode, Country", then strict index might fail if county was missing.
      // However, for consistency with previous "County was 3", we keep looking for Country at 4 if the format hasn't changed?
      // Wait, handleSelectSuggestion joins: Line1, Line2, Town, Postcode, Country.
      // 0: Line1, 1: Line2, 2: Town, 3: Postcode, 4: Country.
      // Previous logic had County at 3 ??
      // Let's re-read handleSelectSuggestion join:
      // Line 310: [addr.line1, addr.line2, addr.town, postalCode, addr.country]
      // So 0=Line1, 1=Line2, 2=City, 3=Postcode, 4=Country.
      // My previous assumption "3 -> County" in the comments lines 363 was wrong or based on old code.
      // "3 -> County" comment was there. But the join code (lines 310-316) doesn't include County!
      // So, currently index 3 is Postcode. Index 4 is Country.

      // Let's fix the sync logic to match the join logic.
      form.setValue("country", parts[4] || parts[3] || ""); // Fallback if postcode is missing in parts?
    }
  }, [watchedTextArea, showManualAddress, form]);

  const fetchSettings = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await getCompanySettings();
      if (response?.data) {
        const mapped = mapApiResponseToFormValues(response.data);
        setCompanyData(mapped);
        form.reset(mapped);
        setLogoPreviewUrl(mapped.logoUrl?.startsWith("http") ? mapped.logoUrl : "");

        // Update settings store
        const { setDateFormat, setCurrencySymbol } = useSettingsStore.getState();
        if (response.data.operationalPreference?.dateFormat) {
          setDateFormat(response.data.operationalPreference.dateFormat);
        }
        if (response.data.operationalPreference?.currencySymbol) {
          setCurrencySymbol(response.data.operationalPreference.currencySymbol);
        }
      }
    } catch (error: unknown) {
      toast({
        title: "Unable to load settings",
        description: getErrorMessage(error, "Something went wrong while fetching settings."),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [form]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const fetchTradeCategories = useCallback(async () => {
    try {
      setLoadingTradeCategories(true);
      const response = await getTradeCategories();
      const categories = response?.data || response?.categories || response || [];
      if (Array.isArray(categories)) {
        setTradeCategories(categories);
      } else {
        setTradeCategories([]);
      }
    } catch (error: unknown) {
      setTradeCategories([]);
    } finally {
      setLoadingTradeCategories(false);
    }
  }, []);

  useEffect(() => {
    fetchTradeCategories();
  }, [fetchTradeCategories]);

  const _tradeCategoryOptions = useMemo(() => {
    const unique = new Map<string, string>();
    tradeCategories.forEach(item => {
      const label = item?.title || item?.name;
      if (label && !unique.has(label)) {
        unique.set(label, label);
      }
    });
    return Array.from(unique.values()).map(label => ({
      value: label,
      label,
    }));
  }, [tradeCategories]);

  const sections = useMemo(() => {
    if (!companyData) return [];
    return [
      {
        title: "Company Details",
        description: "Basic information about your business registration.",
        content: (
          <div className="setting-content-block-card-right-info">
            <FieldValue label="Company Name" value={companyData.companyName} />
            <FieldValue label="VAT Number" value={companyData.vatNumber} />
            <FieldValue
              label="Trade Categories"
              value={
                companyData.tradeCategories && companyData.tradeCategories.length > 0
                  ? companyData.tradeCategories.map(cat => cat.title).join(", ")
                  : companyData.tradeCategory || "—"
              }
              className="sm:col-span-2"
            />
          </div>
        ),
      },
      {
        title: "Tenant Details",
        description: "Primary contact details for this Pelican account.",
        content: (
          <div className="setting-content-block-card-right-info">
            <FieldValue label="Tenant Admin Name" value={companyData.tenantName} />
            <FieldValue label="Email Address" value={companyData.emailAddress} />
            <FieldValue label="Phone Number" value={companyData.phoneNumber} />
            <FieldValue label="Default tax rate (VAT)" value={companyData.defaultTaxRate} />
          </div>
        ),
      },
      {
        title: "Operational Preference",
        description: "Defaults that apply across documents and workflows.",
        content: (
          <div className="setting-content-block-card-right-info">
            <FieldValue label="Date format" value={companyData.dateFormat} />
            <FieldValue label="Currency Symbol" value={companyData.currencySymbol} />
          </div>
        ),
      },
      {
        title: "Registered Address",
        description: "Where your company receives official correspondence.",
        content: (
          <div className="setting-content-block-card-right-info">
            <FieldValue label="Postal Code" value={companyData.postalCode} />
            <FieldValue
              label="Address"
              value={
                <div className="space-y-1">
                  {companyData.registeredAddressStructured ? (
                    <>
                      <div>{companyData.registeredAddressStructured.addressLine1}</div>
                      <div>{companyData.registeredAddressStructured.addressLine2}</div>
                      <div>{companyData.registeredAddressStructured.city}</div>
                      <div>{companyData.registeredAddressStructured.country}</div>
                    </>
                  ) : (
                    <div className="whitespace-pre-wrap">{companyData.registeredAddress}</div>
                  )}
                </div>
              }
              className="sm:col-span-2"
            />
          </div>
        ),
      },
      {
        title: "Company Branding",
        description: "Logo and brand artifacts used within documents.",
        content: (
          <div className="setting-content-block-card-right-info">
            <FieldValue
              label="Logo"
              value={<ViewLogo logoUrl={companyData.logoUrl} previewUrl={logoPreviewUrl} />}
            />
          </div>
        ),
      },
      {
        title: "Collect feedback",
        description: "Where your customers leave reviews after completion.",
        content: (
          <div className="setting-content-block-card-right-info ">
            <FieldValue label="URL" value={companyData.feedbackUrl} />
          </div>
        ),
      },
      {
        title: "Terms and Conditions",
        description: "Boilerplate shared on quotes and other documents.",
        content: (
          <div className="setting-content-block-card-right-info">
            <FieldValue
              label="T&amp;C"
              value={
                <span className="whitespace-pre-line text-sm leading-relaxed">
                  {companyData.termsAndConditions || "—"}
                </span>
              }
            />
          </div>
        ),
      },
    ];
  }, [companyData, logoPreviewUrl]);

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setUploadProgress(0);
      const { fileUrl, key } = await uploadFile(file, "company-branding", setUploadProgress);
      form.setValue("logoUrl", key, { shouldDirty: true });
      setLogoPreviewUrl(fileUrl);
      toast({
        title: "Logo uploaded",
        description: "Your logo was uploaded successfully.",
      });
    } catch (error: unknown) {
      toast({
        title: "Upload failed",
        description: getErrorMessage(error, "Unable to upload the logo. Try again later."),
        variant: "destructive",
      });
    } finally {
      setUploadProgress(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const scrollToFormField = (fieldName: string) => {
    const element =
      document.querySelector(`[name="${fieldName}"]`) ||
      document.querySelector(`[data-form-field="${fieldName}"]`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleSave = async (values: ExtendedCompanySettingsFormValues) => {
    // Run Zod first so optional address fields don't wipe errors set before trigger()
    const isValid = await form.trigger();
    if (!isValid) {
      const errors = form.formState.errors;
      const errorFields = Object.keys(errors);
      const firstErrorField = errorFields.find(
        field => errors[field as keyof typeof errors]?.message
      );
      if (firstErrorField) {
        scrollToFormField(firstErrorField);
      }
      return;
    }

    // Manual mode: postcode + structured lines
    if (showManualAddress) {
      const manualRequiredFields: {
        name: keyof ExtendedCompanySettingsFormValues;
        label: string;
      }[] = [
        { name: "postalCode", label: "Postcode" },
        { name: "addressLine1", label: "Address Line 1" },
        { name: "city", label: "City" },
        { name: "country", label: "Country" },
      ];

      let firstMissing: string | null = null;
      manualRequiredFields.forEach(fieldMeta => {
        const rawValue = values[fieldMeta.name];
        const value = typeof rawValue === "string" ? rawValue.trim() : rawValue;
        if (!value) {
          if (!firstMissing) firstMissing = fieldMeta.name as string;
          form.setError(fieldMeta.name as Path<ExtendedCompanySettingsFormValues>, {
            type: "manual",
            message: `${fieldMeta.label} is required`,
          });
        }
      });

      if (firstMissing) {
        scrollToFormField(firstMissing);
        return;
      }
    } else {
      // Automatic (lookup) mode: postcode + selected address string
      const pc = (values.postalCode || "").trim();
      const addr = (values.registeredAddress || "").trim();
      let firstMissing: string | null = null;
      if (!pc) {
        firstMissing = "postalCode";
        form.setError("postalCode", {
          type: "manual",
          message: "Postcode is required",
        });
      }
      if (!addr) {
        if (!firstMissing) firstMissing = "registeredAddress";
        form.setError("registeredAddress", {
          type: "manual",
          message: "Address is required",
        });
      }
      if (firstMissing) {
        scrollToFormField(firstMissing);
        return;
      }
    }

    try {
      setIsSaving(true);

      const formattedTradeCategories =
        values.tradeCategories?.map(category => {
          if (category.id) {
            return category.id;
          } else {
            return { category_name: category.title };
          }
        }) || [];

      let payload: CompanySettingsFormValues;

      if (showManualAddress) {
        const structured = {
          addressLine1: values.addressLine1 || "",
          addressLine2: values.addressLine2 || "",
          city: values.city || "",
          postalCode: values.postalCode || "",
          country: values.country || "",
        };

        payload = {
          ...values,
          tradeCategories: formattedTradeCategories,
          registeredAddressStructured: structured,
        } as CompanySettingsFormValues;
      } else {
        // Send normal string
        payload = {
          ...values,
          tradeCategories: formattedTradeCategories,
          registeredAddress: values.registeredAddress,
          postalCode: values.postalCode,
        } as CompanySettingsFormValues;
      }

      await updateCompanySettings(payload);

      // Fetch fresh data from API to get properly formatted values (e.g., defaultTaxRate as "10.00%")
      const response = await getCompanySettings();
      if (response?.data) {
        const mapped = mapApiResponseToFormValues(response.data);
        setCompanyData(mapped);
        form.reset(mapped);

        // Update settings store with new date format and currency symbol (immediate UX feedback)
        const { setDateFormat, setCurrencySymbol } = useSettingsStore.getState();
        if (response.data.operationalPreference?.dateFormat) {
          setDateFormat(response.data.operationalPreference.dateFormat);
        }
        if (response.data.operationalPreference?.currencySymbol) {
          setCurrencySymbol(response.data.operationalPreference.currencySymbol);
        }
      }

      toast({
        title: "Settings updated",
        description: "Company information has been saved.",
      });
      setIsEditing(false);
    } catch (error: unknown) {
      // Try to extract field-specific error from API response
      const errRec = error as {
        message?: string;
        errors?: Record<string, string[] | string>;
      } | null;
      let errorMessage = errRec?.message || "Please review fields and try again.";
      let errorTitle = "Unable to save";

      // Check if error contains field-specific information
      if (errRec?.errors && typeof errRec.errors === "object") {
        // API returned field-level errors
        const errorFields = Object.keys(errRec.errors);
        if (errorFields.length > 0) {
          const firstField = errorFields[0];
          const fieldLabels: Record<string, string> = {
            defaultTaxRate: "Default tax rate (VAT)",
            companyName: "Company Name",
            vatNumber: "VAT Number",
            emailAddress: "Email Address",
            phoneNumber: "Phone Number",
          };
          const fieldLabel = fieldLabels[firstField] || firstField;
          const fieldError = Array.isArray(errRec.errors[firstField])
            ? errRec.errors[firstField][0]
            : errRec.errors[firstField];
          errorMessage = `${fieldLabel}: ${String(fieldError ?? "")}`;
          errorTitle = "Validation error";
        }
      } else if ((error as { message?: unknown } | null)?.message) {
        // Check if the error message mentions a specific field
        const messageText = String((error as { message?: unknown } | null)?.message ?? "");
        const fieldLabels: Record<string, string> = {
          "default tax rate": "Default tax rate (VAT)",
          "tax rate": "Default tax rate (VAT)",
          vat: "Default tax rate (VAT)",
        };

        for (const [key, label] of Object.entries(fieldLabels)) {
          if (messageText.toLowerCase().includes(key)) {
            errorMessage = `${label}: ${messageText}`;
            errorTitle = "Validation error";
            break;
          }
        }
      }

      toast({
        title: errorTitle,
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    form.reset(companyData);
    setIsEditing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  if (isLoading) {
    return <CompanySettingsSkeleton />;
  }

  if (!companyData) {
    return (
      <Card className="border-dashed border-2 rounded-2xl">
        <CardHeader>
          <CardTitle>No company data</CardTitle>
          <CardDescription>
            We couldn&apos;t find any company information yet. Try reloading the page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={fetchSettings} variant="outline">
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="border-0 rounded-none">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between p-3 setting-content-header">
          <div>
            {/* <p className="text-sm font-semibold text-primary  tracking-wide">
              Settings
            </p> */}
            <CardTitle className="text-2xl card-title">Company Information</CardTitle>
            <CardDescription className=" card-subtitle">
              View and manage your company details and branding.
            </CardDescription>
          </div>
          <div className="flex flex-wrap mt-0">
            {!isEditing && (
              <Button onClick={() => setIsEditing(true)}>Edit Company Information</Button>
            )}
          </div>
        </CardHeader>
      </Card>

      {isEditing ? (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSave)} className="setting-content-block">
            <SectionShell
              title="Company Details"
              description="Basic information about your business registration."
            >
              <div className="setting-content-block-card-right-info">
                <FormField
                  control={form.control}
                  name="companyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Beboc" {...field} />
                      </FormControl>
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
                  name="tradeCategories"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2 ">
                      <FormLabel>Trade Category</FormLabel>
                      <div className="select-box">
                        <FormControl>
                          <TradeCategorySelect
                            masterCategories={tradeCategories.map(cat => ({
                              id: cat.id as number | undefined,
                              title: cat.title || cat.name || "",
                              category_heading: cat.category_heading,
                            }))}
                            selectedCategories={
                              (field.value as Array<{ id?: number; title: string }>) || []
                            }
                            onChange={value => field.onChange(value)}
                          />
                        </FormControl>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </SectionShell>

            <SectionShell
              title="Tenant Details"
              description="Primary contact details for this Pelican account."
            >
              <div className="setting-content-block-card-right-info">
                <FormField
                  control={form.control}
                  name="tenantName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tenant Admin Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Full name" disabled={!isAdmin} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="emailAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="john@company.com" {...field} disabled />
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
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input placeholder="+44 7123 456 789" {...field} disabled />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="defaultTaxRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Default tax rate (VAT)</FormLabel>
                      <FormControl>
                        <Input placeholder="20%" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </SectionShell>

            <SectionShell
              title="Operational Preference"
              description="Defaults that apply across documents and workflows."
            >
              <div className="setting-content-block-card-right-info">
                <FormField
                  control={form.control}
                  name="dateFormat"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date format</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <div className="select-box">
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select format" />
                            </SelectTrigger>
                          </FormControl>

                          <SelectContent>
                            {DATE_FORMAT_OPTIONS.map(option => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </div>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="currencySymbol"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Currency symbol</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <div className="select-box">
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select symbol" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {CURRENCY_SYMBOL_OPTIONS.map(symbol => (
                              <SelectItem key={symbol} value={symbol}>
                                {symbol}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </div>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </SectionShell>

            <SectionShell
              title="Registered Address"
              description="Where your company receives official correspondence."
            >
              <div className="setting-content-block-card-right-info">
                <FormField
                  control={form.control}
                  name="postalCode"
                  render={({ field }) => (
                    <FormItem className="relative sm:col-span-2">
                      <FormLabel>
                        Postcode
                        <span className="text-red-500 ml-0.5">*</span>
                      </FormLabel>
                      <div className="flex space-x-2 infor-right">
                        <FormControl className="flex-1">
                          <Input placeholder="BL13AD" {...field} />
                        </FormControl>
                        <Button
                          type="button"
                          className="bg-orange-500 hover:bg-orange-600 text-white"
                          onClick={handleLookup}
                          disabled={loadingLookup || !field.value}
                          loading={loadingLookup}
                        >
                          Lookup
                        </Button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {showManualAddress ? (
                  <>
                    <FormField
                      control={form.control}
                      name="addressLine1"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Address Line 1<span className="text-red-500 ml-0.5">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="105 Chorley Old Rd" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="addressLine2"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Address Line 2</FormLabel>
                          <FormControl>
                            <Input placeholder="Bolton" {...field} />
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
                          <FormLabel>
                            City
                            <span className="text-red-500 ml-0.5">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="Manchester" {...field} />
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
                          <FormLabel>
                            Country
                            <span className="text-red-500 ml-0.5">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="United Kingdom" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="sm:col-span-2">
                      <a
                        className="text-sm text-blue-600 cursor-pointer hover:underline"
                        onClick={() => {
                          form.clearErrors([
                            "postalCode",
                            "addressLine1",
                            "addressLine2",
                            "city",
                            "country",
                            "registeredAddress",
                          ]);
                          setShowManualAddress(false);
                        }}
                      >
                        Select automatically
                      </a>
                    </div>
                  </>
                ) : (
                  <FormField
                    control={form.control}
                    name="registeredAddress"
                    render={({ field }) => (
                      <FormItem
                        className="sm:col-span-2 flex-wrap"
                        data-form-field="registeredAddress"
                      >
                        <FormLabel>
                          Address
                          <span className="text-red-500 ml-0.5">*</span>
                        </FormLabel>
                        <div className="select-box">
                          <FormControl>
                            <Select onValueChange={handleSelectSuggestion}>
                              <SelectTrigger>
                                <SelectValue placeholder={field.value || "Select an address"} />
                              </SelectTrigger>
                              <SelectContent className="w-[var(--radix-select-trigger-width)]">
                                {lookupResults.length > 0 ? (
                                  lookupResults.map(sugg => (
                                    <SelectItem key={sugg.url} value={sugg.url}>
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
                        </div>
                        <FormMessage />
                        <div className="pt-1 w-full">
                          <a
                            className="text-sm text-blue-600 cursor-pointer hover:underline"
                            onClick={() => {
                              form.clearErrors("registeredAddress");
                              form.setValue("addressLine1", "");
                              form.setValue("addressLine2", "");
                              form.setValue("city", "");
                              form.setValue("county", "");
                              form.setValue("country", "");
                              setShowManualAddress(true);
                            }}
                          >
                            Enter manually
                          </a>
                        </div>
                      </FormItem>
                    )}
                  />
                )}
              </div>
            </SectionShell>

            <SectionShell
              title="Company Branding"
              description="Logo and brand artifacts used within documents."
            >
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Upload a logo that will appear on quotes, invoices, and customer emails.
                </p>
                <div className="flex flex-col gap-4 md:flex-row md:items-center justify-between">
                  <div>
                    {(() => {
                      const logoKeyOrUrl = form.watch("logoUrl");
                      const imgSrc =
                        logoPreviewUrl || (logoKeyOrUrl?.startsWith("http") ? logoKeyOrUrl : "");
                      if (!imgSrc) {
                        return (
                          <div className="h-20 w-20 rounded-md border border-dashed flex items-center justify-center text-slate-400">
                            <ImageIcon className="h-6 w-6" />
                          </div>
                        );
                      }
                      return (
                        <>
                          <Image
                            src={imgSrc}
                            alt="Company logo preview"
                            width={80}
                            height={80}
                            className="h-20 w-20 rounded-md border border-primary object-contain bg-slate-50"
                          />
                          <p className="block text-xs text-[#242424] text-muted-foreground">
                            Supported file types: <strong>PNG, SVG, JPEG, JPG or WEBP.</strong>
                          </p>
                        </>
                      );
                    })()}
                  </div>

                  <div className="gap-3 flex flex-col">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="gray-button"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      {form.watch("logoUrl") ? "Change" : "Upload"}
                    </Button>
                    {form.watch("logoUrl") && (
                      <Button
                        type="button"
                        variant="ghost"
                        className="gray-button"
                        onClick={() => {
                          form.setValue("logoUrl", "", { shouldDirty: true });
                          setLogoPreviewUrl("");
                        }}
                      >
                        {" "}
                        <Trash2 className="mr-2 h-4 w-4" />
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
                {uploadProgress !== null && (
                  <p className="text-sm text-muted-foreground">Uploading… {uploadProgress}%</p>
                )}
              </div>
            </SectionShell>

            <SectionShell
              title="Collect feedback"
              description="Where your customers leave reviews after completion."
            >
              <div className="setting-content-block-card-right-info">
                <FormField
                  control={form.control}
                  name="feedbackUrl"
                  render={({ field }) => (
                    <FormItem className="">
                      <FormLabel>Feedback URL</FormLabel>
                      <FormControl>
                        <Input placeholder="collect.trustpilot.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </SectionShell>

            <SectionShell
              title="Terms and Conditions"
              description="Boilerplate shared on quotes and other documents."
            >
              <div className="setting-content-block-card-right-info">
                <FormField
                  control={form.control}
                  name="termsAndConditions"
                  render={({ field }) => (
                    <FormItem className="flex items-start">
                      <FormLabel>T&amp;C</FormLabel>
                      <FormControl>
                        <Textarea rows={8} placeholder="Terms and conditions text..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </SectionShell>

            <div className="sticky bottom-0 z-10 flex justify-end gap-3 bg-white px-4 py-4 border-t mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                disabled={isSaving}
                className="text-sm text-[#4A4950] bg-[#C4D3F2]  hover:bg-[#C4D3F2] hover:text-[#4A4950] border-none min-w-[150px]"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving} className="min-w-[150px]">
                {isSaving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </Form>
      ) : (
        <div className="setting-content-block">
          {sections.map(section => (
            <SectionShell
              key={section.title}
              title={section.title}
              description={section.description}
            >
              {section.content}
            </SectionShell>
          ))}
        </div>
      )}
    </div>
  );
}
