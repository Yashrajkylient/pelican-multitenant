"use client";

import "react-datepicker/dist/react-datepicker.css";

import * as z from "zod";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Calendar, CircleAlert, CirclePlus, Loader2 } from "lucide-react";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RecordsTable, RecordsTableRef } from "../dashboard/RecordsTable";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { capitalize, convertToDatePickerFormat, getErrorMessage } from "@/lib/utils";
import { useFieldArray, useForm } from "react-hook-form";
import type { Resolver } from "react-hook-form";

import { AddLineItemModal } from "./AddLineItemModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import ConfirmationModal from "@/components/common/ConfirmationModal";
import { ConfirmationModal as UiConfirmationModal } from "@/components/ui/confirm-modal";
import DatePicker from "react-datepicker";
import { GET, HTTP_CALL } from "@/lib/api";
import { getTemplates, getTemplateById } from "@/services/commonService";
import type { Template } from "@/types/commonTypes";
import { Input } from "@/components/ui/input";
import LineItemsTable from "@/components/quotes/LineItemsTable";
import { QuotePreviewContent } from "@/app/admin/quotes/preview/QuotePreviewContent";
import ShareWithUsersDialog from "@/components/quotes/ShareWithUsers";
import { Textarea } from "@/components/ui/textarea";
import UseRefreshGuard from "../refreshGuard";
import dayjs from "dayjs";
import { toast } from "@/hooks/use-toast";
import { useCommonStore } from "@/store/commonStore";
import { useCustomerStore } from "@/store/useCustomerStore";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { usePreviewStore } from "@/store/usePreviewStore";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useSettingsStore } from "@/store/useSettingsStore";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Customer } from "@/types/customerTypes";
import type { Project } from "@/types/projectTypes";

// Validation Schema
const formSchema = z
  .object({
    id: z.number().nullable().optional().default(null),
    template_id: z.string().trim().optional(),
    save_as_template: z.boolean().optional(),
    customer_id: z.number().min(1, { message: "Customer is required" }),
    project_id: z.number().nullable().optional(),
    description: z.string().max(255, { message: "Description cannot exceed 255 characters" }),
    title: z
      .string()
      .max(100, { message: "Title cannot exceed 100 characters" })
      .min(2, { message: "Title must be at least 2 characters" }),
    issue_date: z.string().min(1, { message: "created Date is required" }),
    expiration_date: z
      .string()
      .min(1, { message: "Expiry date is required" })
      .refine(date => dayjs(date).isSame(dayjs(), "day") || dayjs(date).isAfter(dayjs(), "day"), {
        message: "Expiry date cannot be in the past",
      }),

    deposit_required: z.boolean().default(false),
    // make them loose here, enforce in superRefine
    deposit_type: z.enum(["fixed", "percentage"]).optional().nullable().default("percentage"),
    deposit_value: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional().nullable(),
    discount_type: z.enum(["fixed", "percentage"]).optional().nullable().default("percentage"),
    discount_value: z
      .string()
      .regex(/^\d*\.?\d*$/, "Must be a valid number")
      .optional()
      .nullable()
      .default("0"),
    grant_type: z.enum(["fixed", "percentage"]).optional().nullable().default("percentage"),
    grant_value: z
      .string()
      .regex(/^\d*\.?\d*$/, "Must be a valid number")
      .optional()
      .nullable()
      .default("0"),
    discount_amount: z.number().optional().nullable().default(0),
    grant_amount: z.number().optional().nullable().default(0),
    discount_name: z.string().optional().nullable().default(""),
    grant_name: z.string().optional().nullable().default(""),
    discount_deleted_at: z.string().nullable().optional().default(null),
    grant_deleted_at: z.string().nullable().optional().default(null),
    status: z
      .enum(["draft", "reviewed", "sent", "approved", "rejected", "locked", "invoiced", "archived"])
      .optional()
      .nullable()
      .default("draft"),
    quote_total: z
      .string()
      .optional()
      .nullable()
      .default("")
      .refine(val => val === "" || !isNaN(Number(val)), {
        message: "Quote total must be a valid number",
      })
      .refine(val => val === "" || Number(val) >= 0, {
        message: "Quote total cannot be negative",
      })
      .refine(val => val === "" || Number(val) > 0, {
        message: "Quote total cannot be zero",
      }),
    // line items
    line_items: z
      .array(
        z
          .object({
            id: z.number().nullable().optional().default(null),
            category: z.string().nullable().optional().default("Material"),
            item_name: z.string().optional().nullable(),
            quantity: z.string().optional().nullable(),
            unit_cost: z.string().optional().nullable(),
            isDeleted: z.boolean().optional().nullable().default(false),
            vat_percentage: z
              .string()
              .regex(/^\d+(\.\d+)?$/, { message: "VAT must be a valid number" })
              .refine(val => Number(val) >= 0, { message: "VAT must be at least 0%" })
              .refine(val => Number(val) <= 100, { message: "VAT cannot exceed 100%" })
              .default("0"),
            vat_amount: z
              .string()
              .regex(/^\d+(\.\d+)?$/, { message: "VAT amount must be a valid number" })
              .optional()
              .nullable()
              .default("0"),
            markup: z
              .string()
              .regex(/^\d+(\.\d+)?$/, { message: "Markup must be a valid number" })
              .optional()
              .nullable()
              .default("0"),
            markup_type: z.enum(["fixed", "percentage"]).default("percentage"),
            markup_amount: z
              .string()
              .regex(/^\d+(\.\d{1,2})?$/, { message: "Markup amount must be a valid number" })
              .default("0"),
            total: z.string().optional().nullable().default("0.00"),
            subtotal: z.string().optional().nullable().default("0.00"),
            vat_type_id: z.preprocess(
              val => (val === "" || val === null ? undefined : val),
              z.number().optional()
            ),
          })
          .superRefine((item, ctx) => {
            if (!item) return; // ✅ skip empty slots
            if (item.category === "Discount" || item.category === "Grant") {
              return; // skip validation
            }
            // item = i;
            if (!["Grant", "Discount"].includes(item.category ?? "")) {
              if (!item.item_name || item.item_name.trim() === "") {
                ctx.addIssue({
                  path: ["item_name"],
                  code: z.ZodIssueCode.custom,
                  message: "Item name is required",
                });
              }
              if (!item.quantity || !/^\d+$/.test(item.quantity)) {
                ctx.addIssue({
                  path: ["quantity"],
                  code: z.ZodIssueCode.custom,
                  message: "Quantity must be a valid number",
                });
              } else if (Number(item.quantity) < 1) {
                ctx.addIssue({
                  path: ["quantity"],
                  code: z.ZodIssueCode.custom,
                  message: "Quantity must be at least 1",
                });
              }
              if (!item.unit_cost) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: ["unit_cost"],
                  message: "Price is required",
                });
                return false;
              }

              if (!/^\d+(\.\d+)?$/.test(item.unit_cost)) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: ["unit_cost"],
                  message: "Price must be a valid number",
                });
                return false;
              }

              if (Number(item.unit_cost) < 0.01) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: ["unit_cost"],
                  message: "Price must be at least 0.01",
                });
              }
            }
            if (!["discount", "grant"].includes(item.category ?? "")) {
              // unit_cost: max 10 digits + 2 decimals
              if (item.unit_cost) {
                const match = item.unit_cost.match(/^(\d{1,10})(\.\d{1,2})?$/);
                if (!match) {
                  ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["unit_cost"],
                    message: "Unit cost must have up to 10 digits and up to 2 decimals",
                  });
                } else if (Number(item.unit_cost) < 0.01) {
                  ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["unit_cost"],
                    message: "Unit cost must be at least 0.01",
                  });
                }
              }

              // quantity: max 1000
              if (item.quantity && Number(item.quantity) > 1000) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: ["quantity"],
                  message: "Quantity cannot exceed 1000",
                });
              }
            }

            // markup
            if (item.markup_type === "percentage") {
              if (Number(item.markup ?? 0) > 0) {
                validatePercentageField(ctx, item.markup ?? "", ["markup"]);
              }
            } else {
              // fixed markup: max 10 digits + 2 decimals
              const match = (item.markup ?? "").match(/^(\d{1,10})(\.\d{1,2})?$/);
              if (!match) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: ["markup"],
                  message: "Fixed markup must have up to 10 digits and up to 2 decimals",
                });
              }
            }
          })
          // fixed markup => max 2 decimals on "markup"
          .refine(
            item => {
              if (item.markup_type !== "fixed") return true;
              const decimals = (item?.markup ?? "").toString().split(".")[1] ?? "";
              return decimals.length <= 2;
            },
            { message: "Fixed markup can have up to 2 decimal places", path: ["markup"] }
          )
      )
      .min(1, { message: "At least one item is required" }),
  })
  .superRefine((data, ctx) => {
    if (data.deposit_required) {
      // Ensure deposit_type is set to "percentage" if missing
      if (!data.deposit_type) {
        data.deposit_type = "percentage";
      }

      // deposit_type required
      if (!data.deposit_type) {
        ctx.addIssue({
          code: "custom",
          path: ["deposit_type"],
          message: "Deposit type is required when deposit is required",
        });
      }

      // deposit_value required
      if (data.deposit_value == null || data.deposit_value === "") {
        ctx.addIssue({
          code: "custom",
          path: ["deposit_value"],
          message: "Deposit value is required when deposit is required",
        });
      } else {
        const rawValue = String(data.deposit_value).trim();
        const numVal = Number(rawValue);

        if (isNaN(numVal)) {
          ctx.addIssue({
            code: "custom",
            path: ["deposit_value"],
            message: "Deposit value must be a valid number",
          });
          return;
        }

        // must be > 0
        if (numVal <= 0) {
          ctx.addIssue({
            code: "custom",
            path: ["deposit_value"],
            message: "Deposit value must be greater than 0",
          });
        }

        // max value
        if (numVal > 999999999999.99) {
          ctx.addIssue({
            code: "custom",
            path: ["deposit_value"],
            message: "Deposit value cannot exceed 999999999999.99",
          });
        }

        // DECIMAL PLACES CHECK (applies to ALL)
        const [, decimals] = rawValue.split(".");
        if (decimals && decimals.length > 2) {
          ctx.addIssue({
            code: "custom",
            path: ["deposit_value"],
            message: "Deposit value can have up to 2 decimal places",
          });
        }

        // INTEGER DIGITS CHECK (non-percentage only)
        if (data.deposit_type !== "percentage") {
          const integerPart = rawValue.split(".")[0];
          if (integerPart.length > 12) {
            ctx.addIssue({
              code: "custom",
              path: ["deposit_value"],
              message: "Deposit value can have up to 12 digits",
            });
          }
        }

        // percentage-specific check
        if (data.deposit_type === "percentage" && numVal > 100) {
          ctx.addIssue({
            code: "custom",
            path: ["deposit_value"],
            message: "Deposit percentage cannot be greater than 100",
          });
        }
      }
    }
    const hasDiscountItem = data.line_items.some(
      item => item.category?.toLowerCase() === "discount"
    );
    const hasGrantItem = data.line_items.some(item => item.category?.toLowerCase() === "grant");

    // Require discount fields if a discount line item exists
    if (hasDiscountItem) {
      // discount_value
      if (data.discount_value != null) {
        if (data.discount_type === "percentage") {
          validatePercentageField(ctx, data.discount_value, ["discount_value"]);
        } else {
          if (!/^(\d{1,10})(\.\d{1,2})?$/.test(`${data.discount_value}`)) {
            ctx.addIssue({
              code: "custom",
              path: ["discount_value"],
              message: "Discount value must have up to 10 digits and 2 decimals",
            });
          }
        }
      }
      if (!data.discount_name || data.discount_name.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["discount_name"],
          message: "Discount name is required when a Discount item is added",
        });
      }

      if (
        !Number(data.discount_value) ||
        !data.discount_value ||
        isNaN(Number(data.discount_value))
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["discount_value"],
          message: "Discount is required when a Discount item is added",
        });
      }
    }

    // Require grant fields if a grant line item exists
    if (hasGrantItem) {
      // grant_value
      if (data.grant_value != null) {
        if (data.grant_type === "percentage") {
          validatePercentageField(ctx, data.grant_value, ["grant_value"]);
        } else {
          if (!/^(\d{1,10})(\.\d{1,2})?$/.test(`${data.grant_value}`)) {
            ctx.addIssue({
              code: "custom",
              path: ["grant_value"],
              message: "Grant value must have up to 10 digits and 2 decimals",
            });
          }
        }
      }
      if (!data.grant_name || data.grant_name.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["grant_name"],
          message: "Grant name is required when a Grant item is added",
        });
      }

      if (!Number(data.grant_value) || !data.grant_value || isNaN(Number(data.grant_value))) {
        ctx.addIssue({
          code: "custom",
          path: ["grant_value"],
          message: "Grant is required when a Grant item is added",
        });
      }
    }

    data.line_items.forEach((item, idx) => {
      const category = item.category?.toLowerCase();

      // VAT required only if not discount/grant
      if (!["discount", "grant"].includes(category ?? "")) {
        if (!item.vat_type_id) {
          ctx.addIssue({
            code: "custom",
            path: ["line_items", idx, "vat_type_id"],
            message: "VAT is required",
          });
        }
      }
    });

    // Ensure discount & grant uniqueness
    const categories = data.line_items.map(i => i.category?.toLowerCase());
    ["discount", "grant"].forEach(cat => {
      const occurrences = categories.filter(c => c === cat).length;
      if (occurrences > 1) {
        ctx.addIssue({
          code: "custom",
          path: ["line_items"],
          message: `Only one ${cat} item is allowed`,
        });
      }
    });
  });

const validatePercentageField = (
  ctx: z.RefinementCtx,
  value: string | number | null | undefined,
  path: string[]
) => {
  const val = Number(value);

  // Check if value is a valid number
  if (isNaN(val)) {
    ctx.addIssue({
      code: "custom",
      path,
      message: "Value must be a valid number",
    });
    return;
  }

  // Must be > 0 and ≤ 99
  if (val <= 0 || val > 99) {
    ctx.addIssue({
      code: "custom",
      path,
      message: "Value must be greater than 0 and not more than 99",
    });
  }

  // Allow up to 2 decimal places (leading zeros allowed)
  if (!/^(?:0*\d{1,2})(?:\.\d{1,2})?$/.test(`${value}`)) {
    ctx.addIssue({
      code: "custom",
      path,
      message: "Value can have up to 2 decimal places",
    });
  }

  // Disallow negative numbers explicitly
  if (/^-/.test(`${value}`)) {
    ctx.addIssue({
      code: "custom",
      path,
      message: "Negative values are not allowed",
    });
  }
};

type FormValues = z.infer<typeof formSchema>;
type LineItemForm = NonNullable<FormValues["line_items"]>[number];
type VatType = { id: number; vat_type: string; value: number };
type ItemCategory = { category: string; vat_types?: VatType[] };
type QuoteStatusOption = { value: string; label: string };

type TemplateEntityRef = { id?: number | null; name?: string; title?: string };

function pickTemplateEntityId(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && !Number.isNaN(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof value === "object" && value !== null && "id" in value) {
    const parsed = Number((value as TemplateEntityRef).id);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

function projectLabel(project: Pick<Project, "name" | "title">): string {
  return project.name || project.title || "Project";
}

function mergeTemplateProject(projects: Project[], templateProject: Project | null): Project[] {
  if (!templateProject?.id) return projects;
  if (projects.some(p => Number(p.id) === Number(templateProject.id))) return projects;
  return [...projects, templateProject];
}

interface QuoteFormProps {
  isOpen: boolean;
  onSubmit: (data: FormValues) => void;
  initialData?: Record<string, unknown> | null;
  preview: unknown;
  customerId?: number;
  submitting?: boolean;
  isEditMode?: boolean;
}

function QuoteForm({
  isOpen,
  onSubmit,
  initialData,
  preview: _preview,
  customerId,
  submitting = false,
  isEditMode = false,
}: QuoteFormProps) {
  const recordsTableRef = useRef<RecordsTableRef | null>(null);
  const [shouldMountRecordsTable, setShouldMountRecordsTable] = useState(false);
  const { latestedCustomerAdded } = useCustomerStore();
  const pendingFabAction = useRef<string | null>(null);
  const currencySymbol = useSettingsStore(state => state.currencySymbol);
  const [projects, setProjects] = useState<Project[]>([]);
  const [customer, setCustomer] = useState<Customer[]>([]);
  const [showAddModal, setShowAddModal] = useState<boolean>(
    Boolean((initialData as { id?: unknown } | null)?.id) ? false : true
  );
  const [lineItemIndex, setLineItemIndex] = useState<number | null>(null);
  const [shareWithUser, setShareWithUser] = useState(false);
  const [showConfirm, _setShowConfirm] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const pendingNavigateRef = useRef<string | null>(null);
  const [itemCategory, setItemCategory] = useState<ItemCategory[]>([]);
  const [openPreview, setOpenPreview] = useState(false);
  const [quoteStatus, setQuoteStatus] = useState<QuoteStatusOption[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [loadingTemplateApply, setLoadingTemplateApply] = useState(false);
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(null);
  const initialTemplateIdRef = useRef<string | null>(null);
  const [templateFallback, setTemplateFallback] = useState<{
    customerId?: number;
    customerName?: string;
    projectId?: number;
    projectTitle?: string;
  } | null>(null);
  const templateProjectRef = useRef<Project | null>(null);
  const isApplyingTemplateRef = useRef(false);
  const [totals, setTotals] = useState({
    subtotal: 0,
    total_markup: 0,
    discount: 0,
    grant: 0,
    vat_totals: [] as Array<{ id: number; vat_type: string; value: number; total: number }>,
    total: 0,
  });
  const { tenant, fetchTenantData } = useCommonStore();
  const { setPreviewData } = usePreviewStore();
  const router = useRouter();
  const { data: session } = useSession();
  const expirationDateRef = useRef<DatePicker | null>(null);
  // store comments per item (can also come from form state)
  const today = new Date();
  const formatToday = today.toISOString().split("T")[0];
  const formatNextMonth = new Date(today.setMonth(today.getMonth() + 1))
    .toISOString()
    .split("T")[0];
  const fetchedRef = React.useRef(false);
  const init = initialData as Record<string, unknown> | null | undefined;
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema) as unknown as Resolver<FormValues>,
    mode: "onChange", // validates while typing
    reValidateMode: "onChange",
    defaultValues: {
      id: (initialData as { id?: number | null } | null)?.id ?? null,
      template_id: (initialData as { template_id?: number | string } | null)?.template_id
        ? String((initialData as { template_id?: number | string }).template_id)
        : "",
      save_as_template: Boolean(
        (initialData as { save_as_template?: unknown } | null)?.save_as_template ?? false
      ),
      customer_id: customerId
        ? customerId
        : ((initialData as { customer_id?: number } | null)?.customer_id ?? 0),
      project_id: (initialData as { project_id?: number | null } | null)?.project_id ?? null,
      title: (initialData as { title?: string } | null)?.title ?? "",
      issue_date: typeof init?.issue_date === "string" ? init.issue_date : formatToday,
      expiration_date:
        typeof init?.expiration_date === "string" ? init.expiration_date : formatNextMonth,
      deposit_required: Boolean(init?.deposit_required ?? false),
      deposit_type: (init?.deposit_type as FormValues["deposit_type"]) ?? null,
      deposit_value: (init?.deposit_value as FormValues["deposit_value"]) ?? 0,
      description: typeof init?.description === "string" ? init.description : "",
      discount_name: typeof init?.discount_name === "string" ? init.discount_name : "",
      discount_type: (init?.discount_type as FormValues["discount_type"]) ?? "percentage",
      discount_value:
        typeof init?.discount_value === "string" || typeof init?.discount_value === "number"
          ? String(init.discount_value)
          : "0",
      grant_name: typeof init?.grant_name === "string" ? init.grant_name : "",
      grant_type: (init?.grant_type as FormValues["grant_type"]) ?? "percentage",
      grant_value:
        typeof init?.grant_value === "string" || typeof init?.grant_value === "number"
          ? String(init.grant_value)
          : "0",
      discount_deleted_at:
        typeof init?.discount_deleted_at === "string" || init?.discount_deleted_at === null
          ? (init.discount_deleted_at as string | null)
          : null,
      grant_deleted_at:
        typeof init?.grant_deleted_at === "string" || init?.grant_deleted_at === null
          ? (init.grant_deleted_at as string | null)
          : null,
      status: (init?.status as FormValues["status"]) ?? "draft",
      line_items: [
        // keep existing line_items except any old Discount/Grant
        ...((init?.line_items as unknown as Array<Record<string, unknown>> | undefined)
          ?.filter(item => !["Discount", "Grant"].includes(String(item.category ?? "")))
          .map(item => {
            const firstLog = (item.line_item_logs as Array<{ log_type?: string }> | undefined)?.[0];
            const isDeleted = firstLog?.log_type?.toLowerCase() === "deleted";

            return {
              ...item,
              isDeleted, // always recomputed
            };
          }) || []),

        // Push Discount if there’s a discount value
        ...(init?.discount_value && Number(init.discount_value) > 0
          ? [
              {
                category: "Discount",
              },
            ]
          : []),

        // Push Grant if there’s a grant value
        ...(init?.grant_value && Number(init.grant_value) > 0
          ? [
              {
                category: "Grant",
              },
            ]
          : []),
      ],
    },
  });

  const { fields, append, remove, replace, update } = useFieldArray({
    control: form.control,
    name: "line_items",
  });

  const watchTemplateId = form.watch("template_id");
  const watchSaveAsTemplate = form.watch("save_as_template");
  const initialTemplateIdValue = useMemo(() => {
    const raw = (initialData as { template_id?: string | number } | null)?.template_id;
    return raw != null ? String(raw) : null;
  }, [initialData]);

  useEffect(() => {
    if (!isOpen) {
      initialTemplateIdRef.current = null;
      setAppliedTemplateId(null);
      return;
    }
    // Track starting template id so edit open doesn't auto-apply.
    initialTemplateIdRef.current = initialTemplateIdValue;
    setAppliedTemplateId(null);
    setTemplateFallback(null);
    templateProjectRef.current = null;
  }, [isOpen, initialTemplateIdValue]);

  const getCustomers = useCallback(async () => {
    try {
      const response = await HTTP_CALL({ url: "customers/with-projects", method: "GET" });
      setCustomer(response.data);
    } catch (error) {
      toast({ title: "Failed to load customers", variant: "destructive" });
    }
  }, []);

  const getItemTypes = useCallback(async () => {
    try {
      const response = await HTTP_CALL({ url: "quotes/categories-with-vat-types", method: "GET" });
      setItemCategory(response.data);
    } catch (error) {
      toast({ title: "Failed to load item types", variant: "destructive" });
    }
  }, []);

  const fetchQuoteStatus = useCallback(async () => {
    try {
      HTTP_CALL({ url: "quotes/statuses", method: GET })
        .then(res => {
          setQuoteStatus(res?.data);
        })
        .catch((_error: unknown) => {
          toast({ title: "Failed to load quote statuses", variant: "destructive" });
        });
    } catch (error) {
      toast({ title: "Failed to load quote statuses", variant: "destructive" });
    }
  }, []);

  useEffect(() => {
    calculateLineItemTotals();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- calculateLineItemTotals declared below
  }, [initialData?.id, itemCategory]);
  useEffect(() => {
    if (!latestedCustomerAdded) return;
    setCustomer(prev => [latestedCustomerAdded.data, ...prev]);
    setTimeout(() => {
      form.setValue("customer_id", latestedCustomerAdded?.data?.id ?? 0);
    }, 50);
  }, [latestedCustomerAdded, form]);
  useEffect(() => {
    if (!shouldMountRecordsTable) return;
    if (!pendingFabAction.current) return;

    const intervalId = window.setInterval(() => {
      if (recordsTableRef.current && pendingFabAction.current) {
        const typeToTrigger = pendingFabAction.current;
        pendingFabAction.current = null;
        recordsTableRef.current.triggerAdd(typeToTrigger);
        window.clearInterval(intervalId);
      }
    }, 50);

    return () => window.clearInterval(intervalId);
  }, [shouldMountRecordsTable]);

  // API calls only once per modal open
  useEffect(() => {
    if (!isOpen) return;
    if (fetchedRef.current) return; // already fetched, skip

    fetchedRef.current = true; // mark as fetched before calling API

    let isFetched = false;
    const fetchData = async () => {
      try {
        if (!isFetched) {
          await Promise.all([getCustomers(), getItemTypes(), fetchQuoteStatus()]);
          isFetched = true;
        }
      } catch (error) {}
    };
    fetchTenantData();
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchTenantData from store
  }, [isOpen, getCustomers, getItemTypes, fetchQuoteStatus]);

  // Fetch quote templates when modal opens
  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        setLoadingTemplates(true);
        const res = await getTemplates({ module: "quote" });
        setTemplates(res.data ?? []);
      } catch (error: unknown) {
      } finally {
        setLoadingTemplates(false);
      }
    };
    if (isOpen) fetchTemplates();
  }, [isOpen]);

  // When a template is selected, fetch it and apply quote data into the form (add mode only)
  // API template_data shape: { quote: { title, description, deposit_*, discount_*, grant_*, ... }, line_items: [...] }
  useEffect(() => {
    const applyTemplate = async () => {
      if (!watchTemplateId) return;
      if (appliedTemplateId === watchTemplateId) return;
      // When editing: don't auto-apply the existing template on open.
      if (isEditMode && watchTemplateId === initialTemplateIdRef.current) return;
      const templateIdRequested = watchTemplateId;
      try {
        isApplyingTemplateRef.current = true;
        setLoadingTemplateApply(true);

        let customersList = customer;
        if (!customersList.length) {
          const customersRes = await HTTP_CALL({ url: "customers/with-projects", method: "GET" });
          customersList = customersRes.data ?? [];
          setCustomer(customersList);
        }

        const res = await getTemplateById(templateIdRequested);
        const tpl = res.data;
        // Ignore response if user changed template before this request finished (avoid Template 1 total showing for Template 2)
        if (form.getValues("template_id") !== String(tpl.id)) return;

        const templateData = (tpl.template_data || {}) as Record<string, unknown>;
        const quote = (templateData.quote || {}) as Record<string, unknown>;
        const lineItems =
          templateData.line_items && Array.isArray(templateData.line_items)
            ? templateData.line_items
            : [];
        const currentValues = form.getValues();

        const customerObj = templateData.customer as TemplateEntityRef | undefined;
        const projectObj = templateData.project as TemplateEntityRef | undefined;
        const resolvedCustomerId =
          pickTemplateEntityId(customerObj) ??
          pickTemplateEntityId(templateData.customer_id) ??
          pickTemplateEntityId(quote.customer_id) ??
          (currentValues.customer_id || null);
        const resolvedProjectId =
          pickTemplateEntityId(projectObj) ??
          pickTemplateEntityId(templateData.project_id) ??
          pickTemplateEntityId(quote.project_id) ??
          currentValues.project_id ??
          null;

        const templateProjectItem: Project | null =
          resolvedProjectId != null
            ? {
                id: resolvedProjectId,
                name: projectObj?.title ?? projectObj?.name ?? "Project",
                title: projectObj?.title ?? projectObj?.name,
              }
            : null;
        templateProjectRef.current = templateProjectItem;

        if (resolvedCustomerId) {
          setTemplateFallback({
            customerId: resolvedCustomerId,
            customerName: customerObj?.name ?? "",
            projectId: resolvedProjectId ?? undefined,
            projectTitle: projectObj?.title ?? projectObj?.name ?? "",
          });
        } else {
          setTemplateFallback(null);
        }

        // Map quote fields from API response (coerce to form types)
        const depositVal = quote.deposit_value as unknown;
        const discountVal = quote.discount_value as unknown;
        const grantVal = quote.grant_value as unknown;

        form.reset({
          ...currentValues,
          template_id: String(tpl.id),
          customer_id: resolvedCustomerId ?? currentValues.customer_id,
          project_id: resolvedProjectId,
          title: (quote.title as string | undefined) ?? currentValues.title,
          description: (quote.description as string | undefined) ?? currentValues.description,
          deposit_required: Boolean(quote.deposit_required),
          deposit_type: (quote.deposit_type as FormValues["deposit_type"]) ?? "percentage",
          deposit_value:
            depositVal !== undefined && depositVal !== null
              ? Number(depositVal)
              : currentValues.deposit_value,
          discount_type: (quote.discount_type as FormValues["discount_type"]) ?? "percentage",
          discount_value:
            discountVal !== undefined && discountVal !== null ? String(discountVal) : "0",
          discount_name: (quote.discount_name as string | undefined) ?? "",
          grant_type: (quote.grant_type as FormValues["grant_type"]) ?? "percentage",
          grant_value: grantVal !== undefined && grantVal !== null ? String(grantVal) : "0",
          grant_name: (quote.grant_name as string | undefined) ?? "",
          // Keep form dates when template has null (new quote should have issue/expiry dates)
          issue_date: (quote.issue_date as string | undefined) ?? currentValues.issue_date,
          expiration_date:
            (quote.expiration_date as string | undefined) ?? currentValues.expiration_date,
          save_as_template: false,
        });

        setTimeout(() => {
          form.setValue("project_id", Number(resolvedProjectId), {
            shouldDirty: false,
            shouldValidate: false,
          });
        }, 100);

        if (resolvedCustomerId) {
          const relatedProjects =
            customersList.find(c => Number(c.id) === Number(resolvedCustomerId))?.projects ?? [];
          const finalProjects = mergeTemplateProject(relatedProjects, templateProjectItem);

          setProjects(finalProjects);

          if (resolvedProjectId) {
            const selectedProject = finalProjects.find(
              p => Number(p.id) === Number(resolvedProjectId)
            );

            if (!selectedProject && projectObj) {
              setProjects(prev => [
                {
                  id: Number(projectObj.id),
                  title: projectObj.title,
                  name: projectObj.title,
                } as Project,
                ...prev,
              ]);
            }
          }
        }

        if (resolvedProjectId != null) {
          setTimeout(() => {
            form.setValue("project_id", Number(resolvedProjectId), {
              shouldDirty: false,
              shouldValidate: false,
            });
          }, 0);
        }

        const hasDiscount = Number(quote.discount_value) > 0 && Boolean(quote.discount_name);
        const hasGrant = Number(quote.grant_value) > 0 && Boolean(quote.grant_name);

        const mapped: LineItemForm[] =
          lineItems.length > 0
            ? (lineItems as Array<Record<string, unknown>>).map(item => ({
                id: (item.id as number | null | undefined) ?? null,
                category: (item.category as string | null | undefined) ?? "Material",
                item_name: (item.item_name as string | null | undefined) ?? "",
                quantity: item.quantity != null ? String(item.quantity) : "",
                unit_cost: item.unit_cost != null ? String(item.unit_cost) : "",
                isDeleted: false,
                vat_percentage: item.vat_percentage != null ? String(item.vat_percentage) : "0",
                vat_amount: item.vat_amount != null ? String(item.vat_amount) : "0",
                markup: item.markup != null ? String(item.markup) : "0",
                markup_type: (item.markup_type as LineItemForm["markup_type"]) ?? "percentage",
                markup_amount: item.markup_amount != null ? String(item.markup_amount) : "0",
                total: item.total != null ? String(item.total) : "0.00",
                subtotal: item.subtotal != null ? String(item.subtotal) : "0.00",
                vat_type_id: (item.vat_type_id as number | undefined) ?? undefined,
              }))
            : [];
        if (hasDiscount) mapped.push({ category: "Discount" } as LineItemForm);
        if (hasGrant) mapped.push({ category: "Grant" } as LineItemForm);

        replace(mapped);
        // Use the applied line items so totals match the selected template (avoid stale form state)
        calculateLineItemTotals(mapped);
        setAppliedTemplateId(String(templateIdRequested));
      } catch (error: unknown) {
        const message = getErrorMessage(error, "Could not apply quote template.");
        toast({ title: "Error", description: message, variant: "destructive" });
      } finally {
        isApplyingTemplateRef.current = false;
        setLoadingTemplateApply(false);
      }
    };
    applyTemplate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- calculateLineItemTotals, form, replace declared above/below in component
  }, [watchTemplateId, isEditMode, appliedTemplateId]);

  const isDirty = form.formState.isDirty;
  const unsaved = useUnsavedChanges();

  const handleConfirmDiscard = () => {
    setShowDiscardConfirm(false);
    const url = pendingNavigateRef.current || "/admin/quotes";
    pendingNavigateRef.current = null;
    router.push(url);
  };

  // Register with layout so breadcrumb (and other nav) can request confirm before leaving
  useEffect(() => {
    if (!unsaved) return;
    unsaved.registerNavigationHandler((url: string) => {
      pendingNavigateRef.current = url;
      setShowDiscardConfirm(true);
    });
    return () => {
      unsaved.registerNavigationHandler(null);
      unsaved.setHasUnsavedChanges(false);
    };
  }, [unsaved]);

  // While preview is open, don't treat it as "leaving" the form.
  useEffect(() => {
    if (openPreview) {
      unsaved?.setHasUnsavedChanges(false);
      return;
    }
    unsaved?.setHasUnsavedChanges(isDirty);
  }, [unsaved, isDirty, openPreview]);

  // Browser back while preview is open should just close preview (no discard confirm).
  useEffect(() => {
    if (!openPreview) return;
    const handlePreviewBack = () => {
      window.history.pushState(null, "", window.location.href);
      setOpenPreview(false);
    };
    window.history.pushState(null, "", window.location.href);
    window.addEventListener("popstate", handlePreviewBack);
    return () => window.removeEventListener("popstate", handlePreviewBack);
  }, [openPreview]);

  // Show discard confirm when user tries to navigate away (browser back)
  useEffect(() => {
    if (!isDirty || openPreview) return;
    const handlePopState = () => {
      window.history.pushState(null, "", window.location.href);
      setShowDiscardConfirm(true);
    };
    window.history.pushState(null, "", window.location.href);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isDirty, openPreview]);

  // Intercept in-app link clicks when dirty
  useEffect(() => {
    if (!isDirty || openPreview) return;
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || !anchor.href) return;
      try {
        const url = new URL(anchor.href);
        if (url.origin !== window.location.origin) return;
        const path = url.pathname + url.search;
        const current = window.location.pathname + window.location.search;
        if (path === current) return;
        e.preventDefault();
        e.stopPropagation();
        pendingNavigateRef.current = path;
        setShowDiscardConfirm(true);
      } catch {
        // ignore invalid URLs
      }
    };
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [isDirty, openPreview]);

  // Set customer_id when customerId prop is provided and customers are loaded
  useEffect(() => {
    if (customerId && customer?.length && !initialData?.id && isOpen) {
      const currentCustomerId = form.getValues("customer_id");
      if (!currentCustomerId || currentCustomerId !== customerId) {
        form.setValue("customer_id", customerId, { shouldValidate: false, shouldDirty: false });
        const relatedProjects = customer.find(c => c.id === customerId);
        setProjects(relatedProjects?.projects ?? []);
      }
    }
  }, [customerId, customer, form, initialData?.id, isOpen]);

  // Watch for customer change only when modal is open. Don't clear projects when open or project dropdown shows blank after save/re-render.
  useEffect(() => {
    if (!isOpen) {
      setProjects([]);
      return;
    }
    const subscription = form.watch((value, { name }) => {
      if (name === "customer_id" && !isApplyingTemplateRef.current) {
        const relatedProjects =
          customer.find(c => Number(c.id) === Number(value.customer_id))?.projects ?? [];
        setProjects(mergeTemplateProject(relatedProjects, templateProjectRef.current));
        if (!templateProjectRef.current && form.getValues("template_id") === "") {
          form.setValue("project_id", null, { shouldDirty: true });
        }
      }
    });
    // Set projects for current customer so project dropdown always has options (avoids blank after save)
    if (customer?.length && !isApplyingTemplateRef.current) {
      const custId = customerId ?? initialData?.customer_id ?? form.getValues("customer_id");
      const relatedProjects = customer.find(c => Number(c.id) === Number(custId));
      setProjects(
        mergeTemplateProject(relatedProjects?.projects ?? [], templateProjectRef.current)
      );
    }
    return () => subscription.unsubscribe();
  }, [isOpen, customer, initialData, customerId, form]);

  const handleFABAddClick = (type: string) => {
    if (recordsTableRef.current) {
      recordsTableRef.current.triggerAdd(type);
      return;
    }
    pendingFabAction.current = type;
    setShouldMountRecordsTable(true);
  };

  function preparePayload(values: FormValues): FormValues {
    const { discount_deleted_at: _dd, grant_deleted_at: _gd, line_items, ...rest } = values;
    const cleanedLineItems = (line_items || [])
      .filter(item => item && !["Discount", "Grant"].includes(item.category ?? ""))
      .map(item => {
        const {
          isDeleted: _isDel,
          line_item_logs: _logs,
          ...lineRest
        } = item as LineItemForm & {
          line_item_logs?: unknown[];
        };
        return lineRest as LineItemForm;
      });

    return {
      ...rest,
      deposit_type: values.deposit_type ?? "percentage",
      line_items: cleanedLineItems,
    } as FormValues;
  }

  const handleSubmit = (values: FormValues) => {
    const filteredValues = preparePayload(values);
    // Submit the filtered values
    onSubmit(filteredValues as FormValues);
  };

  const handlePreview = () => {
    const data = form.getValues();
    // preview(form.getValues(), customer, itemCategory);
    const customerData = customer.find(c => c.id === data.customer_id);
    const projectData = projects.find(p => p.id === data.project_id);
    let items: Array<Record<string, unknown>> = (data?.line_items || []) as unknown as Array<
      Record<string, unknown>
    >;
    const _total = items.reduce((s, i) => s + parseFloat(String(i.total ?? 0)), 0);
    items = items
      // remove Discount & Grant rows
      ?.filter(e => !["Discount", "Grant"].includes(String(e?.category ?? "")))
      // then map to update vat_type
      .map(e => {
        const selectedCategory = itemCategory.find(c => c.category === String(e?.category ?? ""));
        const selectedVat = selectedCategory?.vat_types?.find(v => v.id === Number(e.vat_type_id));

        return {
          ...e,
          vat_type: selectedVat,
        };
      });

    const previewData = {
      ...data,
      customer_name: customerData ? customerData.name : "",
      project_title: projectData ? projectData.name : "",
      line_items: items,
      status: "draft",
      created_by_name: session?.user?.name || "",
      profile_picture_url: session?.user?.profile_picture_url || "",
    };
    setPreviewData(previewData);
    setOpenPreview(true);
    // router.push(`/admin/quotes/preview`);
  };

  const calculateLineItemTotals = (lineItemsOverride?: LineItemForm[]) => {
    const items: LineItemForm[] = lineItemsOverride ?? form.getValues("line_items") ?? [];
    const quoteValues = form.getValues();

    // --- Defaults ---
    let discountValue = 0;
    let discountType: "percentage" | "fixed" = "percentage";
    let grantValue = 0;
    let grantType: "percentage" | "fixed" = "percentage";

    // --- Capture Discount & Grant lines ---
    if (
      quoteValues?.discount_value &&
      quoteValues?.discount_type &&
      quoteValues?.discount_name &&
      !quoteValues?.discount_deleted_at
    ) {
      discountValue = Number(quoteValues?.discount_value) || 0;
      discountType = quoteValues?.discount_type || "percentage"; // reuse markup_type to store type
    }
    if (
      quoteValues?.grant_value &&
      quoteValues?.grant_type &&
      quoteValues?.grant_name &&
      !quoteValues?.grant_deleted_at
    ) {
      grantValue = Number(quoteValues?.grant_value) || 0;
      grantType = quoteValues?.grant_type || "percentage";
    }

    const totals = {
      subtotal: 0,
      total_markup: 0,
      discount: 0,
      grant: 0,
      vat_totals: [] as {
        id: number;
        vat_type: string;
        value: number;
        total: number;
      }[],
      total: 0,
    };

    const vatMap: Record<number, { id: number; vat_type: string; value: number; total: number }> =
      {};

    items.forEach((item: LineItemForm, index: number) => {
      // skip deleted items
      if (item?.isDeleted) return;

      if (item.category === "Discount" || item.category === "Grant") return;

      const selectedCategory = itemCategory.filter(c => c.category === item?.category);
      const selectedVat = selectedCategory[0]?.vat_types?.find(
        v => v.id === Number(item.vat_type_id)
      );
      if (selectedCategory.length === 0) return; // skip if no category selected
      const qty = Number(item.quantity) || 0;
      const unitCost = Number(item.unit_cost) || 0;
      const baseTotal = qty * unitCost;

      // --- Markup ---
      let markupAmount = 0;
      if (item?.markup) {
        const markupValue = Number(item?.markup) || 0;
        const markupType = item?.markup_type || "percentage";
        markupAmount = markupType === "percentage" ? (markupValue / 100) * baseTotal : markupValue;
      }

      totals.subtotal += baseTotal;
      totals.total_markup += markupAmount;

      // --- Net before discount ---
      const netBeforeDiscount = baseTotal + markupAmount;

      // --- Discount ---
      let discountAmount = 0;
      if (discountType === "percentage") {
        discountAmount = (discountValue / 100) * netBeforeDiscount;
      } else {
        discountAmount = discountValue; // flat value
      }
      const discountedNet = Math.max(netBeforeDiscount - discountAmount, 0);
      totals.discount += discountAmount;

      // --- VAT ---
      const vatValue = selectedVat?.value || 0;
      const vatAmount = (discountedNet * vatValue) / 100;

      if (item.vat_type_id) {
        if (!vatMap[item.vat_type_id]) {
          vatMap[item.vat_type_id] = {
            id: item.vat_type_id,
            vat_type: selectedVat?.vat_type ?? "",
            value: vatValue,
            total: 0,
          };
        }
        vatMap[item.vat_type_id].total += vatAmount;
      }
      // --- Push back to form (per item values) ---
      form.setValue(`line_items.${index}.subtotal`, baseTotal.toFixed(2), { shouldDirty: true });
      form.setValue(`line_items.${index}.markup_amount`, markupAmount.toFixed(2), {
        shouldDirty: true,
      });
      form.setValue(`line_items.${index}.vat_percentage`, vatValue.toString(), {
        shouldDirty: true,
      });
      form.setValue(`line_items.${index}.vat_amount`, vatAmount.toFixed(2), { shouldDirty: true });
      form.setValue(`line_items.${index}.total`, (discountedNet + vatAmount).toFixed(2), {
        shouldDirty: true,
      });

      totals.vat_totals = Object.values(vatMap);
    });

    // --- Totals ---
    const totalVat = totals.vat_totals.reduce((sum, v) => sum + v.total, 0);

    // Net before grant
    const netBeforeGrant = totals.subtotal + totals.total_markup - totals.discount + totalVat;

    // --- Grant ---
    let grantAmount = 0;
    if (grantType === "percentage") {
      grantAmount = (grantValue / 100) * netBeforeGrant;
    } else {
      grantAmount = grantValue; // flat value
    }
    totals.grant = grantAmount;

    totals.total = netBeforeGrant - grantAmount;
    form.setValue("quote_total", totals.total.toFixed(2), {
      shouldDirty: true,
      shouldValidate: true,
    });

    setTotals({
      subtotal: totals.subtotal,
      total_markup: totals.total_markup,
      vat_totals: totals.vat_totals,
      discount: totals.discount,
      grant: totals.grant,
      total: totals.total,
    });
  };
  const isLoading = !customer?.length && !itemCategory?.length;
  return (
    <>
      {!openPreview ? (
        <div className="flex flex-col">
          {/* === Header Section with Buttons on Top Right === */}
          <div className="hidden md:flex md:flex-nowrap flex-wrap justify-between items-center mb-4 p-2 bg-purple-light">
            <div className="flex items-center gap-2 mb-2 md:mb-0 mr-1">
              {init?.id ? `Edit Quote ${String(init?.quote_number ?? "")}` : "Create New Quote"}
              {Boolean(init?.id) && (
                <Badge variant="outline" className="text-amber-600 border-amber-600">
                  {capitalize(typeof init?.status === "string" ? init.status : "")}
                </Badge>
              )}
            </div>

            {/* Action Buttons on Top Right */}
            <div className="flex gap-2">
              <Button
                disabled={!form.formState.isValid}
                type="button"
                variant="outline"
                onClick={handlePreview}
              >
                Preview Quote
              </Button>
              <Button
                type="submit"
                form="quoteForm"
                disabled={form?.formState?.errors?.quote_total?.message ? true : false}
                loading={submitting}
              >
                {"Save Quote"}
              </Button>
            </div>
          </div>

          {/* === Form Section === */}
          <Form {...form}>
            <form
              id="quoteForm"
              onSubmit={form.handleSubmit(handleSubmit)}
              className="flex flex-col"
            >
              <div className="md:hidden flex md:flex-nowrap flex-wrap justify-between items-center mb-4 p-2 bg-purple-light">
                <div className="flex items-center gap-2 mb-2 md:mb-0 mr-1">
                  {init?.id ? `Edit Quote ${String(init?.quote_number ?? "")}` : "Create New Quote"}
                  {Boolean(init?.id) && (
                    <Badge variant="outline" className="text-amber-600 border-amber-600">
                      {capitalize(typeof init?.status === "string" ? init.status : "")}
                    </Badge>
                  )}
                </div>

                {/* Action Buttons on Top Right */}
                <div className="flex gap-2">
                  <Button
                    disabled={!form.formState.isValid}
                    type="button"
                    variant="outline"
                    onClick={handlePreview}
                  >
                    Preview Quote
                  </Button>
                  <Button
                    type="submit"
                    // form="quoteForm"
                    disabled={form?.formState?.errors?.quote_total?.message ? true : false}
                    loading={submitting}
                  >
                    {"Save Quote"}
                  </Button>
                </div>
              </div>
              {/* === Two Column Layout: Left = Quote Details & Line Items, Right = Line Item Details === */}
              <div className="flex flex-col lg:flex-row gap-4 items-stretch">
                {/* === Left Column: Quote Details and Line Items === */}
                <div className="flex-1 flex flex-col gap-4 min-w-0">
                  {/* === Quote Details Accordion === */}
                  <div className="space-y-6">
                    <Accordion
                      type="single"
                      collapsible
                      defaultValue="quote-details"
                      className="w-full"
                    >
                      <AccordionItem value="quote-details" className="border rounded-xl shadow-sm">
                        <AccordionTrigger className="px-4 py-3 font-semibold text-lg bg-white rounded-t-xl hover:no-underline">
                          Quote Details
                        </AccordionTrigger>
                        <AccordionContent className="bg-[#ffffff] px-1 py-4 rounded-b-xl">
                          <div className="space-y-6 p-4 pt-0 rounded-lg bg-white">
                            {/* === Template (full row) === */}
                            <div className="grid grid-cols-1 gap-4">
                              <FormField
                                control={form.control}
                                name="template_id"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-[#100E42] font-semibold">
                                      Template
                                    </FormLabel>
                                    <Select
                                      onValueChange={v => {
                                        if (v === "__none__") {
                                          field.onChange("");
                                          const emptyLineItem = {
                                            id: null,
                                            category: "Material",
                                            item_name: "",
                                            quantity: "",
                                            unit_cost: "",
                                            isDeleted: false,
                                            vat_percentage: "0",
                                            vat_amount: "0",
                                            markup: "0",
                                            markup_type: "percentage" as const,
                                            markup_amount: "0",
                                            total: "0.00",
                                            subtotal: "0.00",
                                          };
                                          form.reset({
                                            id: null,
                                            template_id: "",
                                            save_as_template: false,
                                            customer_id: customerId ?? 0,
                                            project_id: null,
                                            title: "",
                                            issue_date: formatToday,
                                            expiration_date: formatNextMonth,
                                            deposit_required: false,
                                            deposit_type: null,
                                            deposit_value: 0,
                                            description: "",
                                            discount_name: "",
                                            discount_type: "percentage",
                                            discount_value: "0",
                                            grant_name: "",
                                            grant_type: "percentage",
                                            grant_value: "0",
                                            discount_deleted_at: null,
                                            grant_deleted_at: null,
                                            status: "draft",
                                            line_items: [emptyLineItem],
                                          });
                                          calculateLineItemTotals([emptyLineItem]);
                                          setTemplateFallback(null);
                                          templateProjectRef.current = null;
                                        } else {
                                          field.onChange(v);
                                        }
                                      }}
                                      value={
                                        field.value && field.value !== "" ? field.value : "__none__"
                                      }
                                      disabled={
                                        templates.length === 0 ||
                                        (!isEditMode && Boolean(watchSaveAsTemplate))
                                      }
                                    >
                                      <FormControl>
                                        <SelectTrigger
                                          isLoading={loadingTemplates || loadingTemplateApply}
                                        >
                                          <SelectValue placeholder="Select Template" />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent>
                                        <SelectItem value="__none__">Select Template</SelectItem>
                                        {templates.map(template => (
                                          <SelectItem key={template.id} value={String(template.id)}>
                                            {template.name}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>
                            {/* === Save as Template (separate row) === */}
                            {/* Save as Template - hidden per product request
                            <div className="grid grid-cols-1 gap-4">
                              <FormField
                                control={form.control}
                                name="save_as_template"
                                render={({ field }) => (
                                  <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                                    <FormControl>
                                      <Checkbox
                                        checked={field.value ?? false}
                                        onCheckedChange={field.onChange}
                                        disabled={isEditMode || Boolean(watchTemplateId)}
                                      />
                                    </FormControl>
                                    <div className="space-y-1 leading-none">
                                      <FormLabel className="text-[#100E42] font-normal cursor-pointer">
                                        Save as Template
                                      </FormLabel>
                                    </div>
                                  </FormItem>
                                )}
                              />
                            </div> */}

                            {/* === Title and Description === */}
                            <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
                              <FormField
                                control={form.control}
                                name="title"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-[#100E42] font-semibold">
                                      Quote Title<span className="text-red-600">*</span>
                                    </FormLabel>
                                    <FormControl>
                                      <Input
                                        placeholder="Enter here"
                                        {...field}
                                        className="text-[#4A4950]"
                                      />
                                    </FormControl>
                                    {!initialData?.id && (
                                      <FormDescription className="">
                                        Default quote number will be generated.
                                      </FormDescription>
                                    )}
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name="description"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-[#100E42] font-semibold">
                                      Quote Description
                                    </FormLabel>
                                    <FormControl>
                                      <Textarea rows={3} {...field} placeholder="Type here" />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>

                            {/* === Customer & Project === */}
                            <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
                              <FormField
                                control={form.control}
                                name="customer_id"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-[#100E42] font-semibold">
                                      Customer <span className="text-red-500">*</span>
                                    </FormLabel>
                                    <Select
                                      onValueChange={val => field.onChange(Number(val))}
                                      value={field.value ? String(field.value) : ""}
                                      // Don't disable - allow user to change if needed
                                    >
                                      <FormControl>
                                        <SelectTrigger>
                                          <SelectValue placeholder="Select" />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent
                                        enableSearch={true}
                                        value={field.value ? String(field.value) : ""}
                                      >
                                        {/* 🔹 Add Customer Button */}
                                        <div className="sticky top-0 z-10 bg-white px-3 py-3">
                                          <button
                                            type="button"
                                            onMouseDown={e => {
                                              e.preventDefault(); // ⬅ keep dropdown open
                                              e.stopPropagation();
                                              handleFABAddClick("customer");
                                            }}
                                            className="
        flex w-full items-center justify-center gap-2
        rounded-md bg-orange-500 px-4 py-2
        text-sm font-semibold text-white
        hover:bg-orange-600
        focus:outline-none focus:ring-2 focus:ring-orange-400
      "
                                          >
                                            <span className="text-lg leading-none">+</span>
                                            Add Customer
                                          </button>
                                        </div>
                                        <div className="overflow-auto">
                                          {(() => {
                                            const selectedId = field.value;
                                            const customerList = [...customer];
                                            if (
                                              selectedId &&
                                              templateFallback?.customerId === selectedId &&
                                              templateFallback.customerName &&
                                              !customerList.some(
                                                c => Number(c.id) === Number(selectedId)
                                              )
                                            ) {
                                              customerList.unshift({
                                                id: templateFallback.customerId,
                                                name: templateFallback.customerName,
                                              } as Customer);
                                            }
                                            return customerList.map(c => (
                                              <SelectItem key={c.id} value={String(c.id)}>
                                                {c.name}
                                              </SelectItem>
                                            ));
                                          })()}
                                        </div>
                                      </SelectContent>
                                    </Select>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              <FormField
                                control={form.control}
                                name="project_id"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-[#100E42] font-semibold">
                                      Project
                                    </FormLabel>
                                    <Select
                                      onValueChange={val => {
                                        if (!val) {
                                          field.onChange(null);
                                          return;
                                        }
                                        field.onChange(Number(val));
                                      }}
                                      value={field.value != null ? String(field.value) : ""}
                                    >
                                      <FormControl>
                                        <SelectTrigger>
                                          <SelectValue
                                            placeholder={
                                              projects?.length ? "Select" : "No project found"
                                            }
                                          />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent>
                                        {(() => {
                                          const selectedPid = field.value;
                                          const projectList = mergeTemplateProject(
                                            [...projects],
                                            templateProjectRef.current
                                          );
                                          if (
                                            selectedPid &&
                                            templateFallback?.projectId === selectedPid &&
                                            templateFallback.projectTitle &&
                                            !projectList.some(
                                              p => Number(p.id) === Number(selectedPid)
                                            )
                                          ) {
                                            projectList.unshift({
                                              id: templateFallback.projectId,
                                              name: templateFallback.projectTitle,
                                              title: templateFallback.projectTitle,
                                            });
                                          }
                                          <SelectItem value="">Select</SelectItem>;
                                          return projectList.map(project => (
                                            <SelectItem
                                              key={String(project.id)}
                                              value={String(project.id)}
                                            >
                                              {projectLabel(project)}
                                            </SelectItem>
                                          ));
                                        })()}
                                      </SelectContent>
                                    </Select>
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name="status"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-[#100E42] font-semibold">
                                      Status
                                    </FormLabel>

                                    <Select
                                      value={field.value ?? "draft"}
                                      onValueChange={field.onChange}
                                    >
                                      <FormControl>
                                        <SelectTrigger>
                                          <SelectValue placeholder="Select status" />
                                        </SelectTrigger>
                                      </FormControl>

                                      <SelectContent>
                                        {quoteStatus.map(status => (
                                          <SelectItem key={status?.value} value={status?.value}>
                                            {status?.label}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>

                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>

                            {/* === Dates === */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 labeloverlay-form">
                              <FormField
                                control={form.control}
                                name="issue_date"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-[#100E42] font-semibold">
                                      Created Date
                                    </FormLabel>
                                    <FormControl>
                                      <Input
                                        readOnly
                                        {...field}
                                        value={
                                          field.value
                                            ? new Date(field.value).toLocaleDateString("en-GB", {
                                                day: "2-digit",
                                                month: "2-digit",
                                                year: "2-digit",
                                              })
                                            : ""
                                        }
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name="expiration_date"
                                render={({ field }) => (
                                  <FormItem className="flex flex-col">
                                    <FormLabel className="text-[#100E42] font-semibold mb-1">
                                      Expiration Date
                                    </FormLabel>
                                    <FormControl>
                                      <div className="relative overlay-block date-pikar width-100">
                                        <DatePicker
                                          ref={expirationDateRef}
                                          selected={
                                            field.value &&
                                            typeof field.value === "string" &&
                                            field.value.trim() !== ""
                                              ? new Date(field.value)
                                              : null
                                          }
                                          onChange={(date: Date | null) =>
                                            field.onChange(
                                              date ? date.toISOString().split("T")[0] : ""
                                            )
                                          }
                                          dateFormat={convertToDatePickerFormat(
                                            useSettingsStore.getState().dateFormat
                                          )}
                                          showYearDropdown
                                          scrollableYearDropdown
                                          yearDropdownItemNumber={100}
                                          placeholderText="Select Expiration Date"
                                          className="w-full rounded-md border border-gray-300 p-2 h-10 pr-12 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:ring-offset-0 transition duration-150 ease-in-out"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => expirationDateRef.current?.setOpen(true)}
                                          className="absolute cal-icon"
                                        >
                                          <Calendar className="h-4 w-4 text-gray-400" />
                                        </button>
                                      </div>
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>

                            {/* === Deposit Section === */}
                            <FormField
                              control={form.control}
                              name="deposit_required"
                              render={({ field }) => (
                                // Align checkbox and label properly
                                <FormItem>
                                  <div className="flex items-center space-x-2">
                                    {/* Checkbox */}
                                    <FormControl>
                                      <Checkbox
                                        id="deposit_required"
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                        className="mt-[1px] data-[state=checked]:bg-orange-500 data-[state=checked]:border-orange-500 [&[data-state=checked]>span]:text-white"
                                      />
                                    </FormControl>

                                    {/* Label */}
                                    <FormLabel
                                      className="text-base font-medium text-[#100E42] cursor-pointer select-none leading-none"
                                      htmlFor="deposit_required"
                                    >
                                      Deposit Required
                                    </FormLabel>
                                  </div>
                                </FormItem>
                              )}
                            />
                            {form.watch("deposit_required") && (
                              <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
                                <FormField
                                  control={form.control}
                                  name="deposit_value"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel className="text-[#100E42] font-semibold">
                                        Deposit <span className="text-red-500">*</span>
                                      </FormLabel>
                                      <div className="flex rounded-md border overflow-hidden">
                                        <Input
                                          type="number"
                                          min="0"
                                          step="any"
                                          className="flex-1 border-0 focus-visible:ring-0"
                                          value={field.value || ""}
                                          onChange={e =>
                                            field.onChange(
                                              e.target.value === "" ? null : Number(e.target.value)
                                            )
                                          }
                                        />
                                        <FormField
                                          control={form.control}
                                          name="deposit_type"
                                          render={({ field }) => (
                                            <Select
                                              onValueChange={val => field.onChange(val)}
                                              value={field.value || "percentage"}
                                            >
                                              <SelectTrigger className="w-12 border-0 border-l px-2">
                                                <SelectValue placeholder="%" />
                                              </SelectTrigger>
                                              <SelectContent>
                                                <SelectItem value="percentage">%</SelectItem>
                                                <SelectItem value="fixed">
                                                  {currencySymbol}
                                                </SelectItem>
                                              </SelectContent>
                                            </Select>
                                          )}
                                        />
                                      </div>

                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                              </div>
                            )}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  </div>

                  {/* === Line Items Section === */}
                  <div className="border rounded-xl bg-white shadow-sm p-4 tab-mobile-width">
                    {!isLoading ? (
                      <LineItemsTable
                        editable={true}
                        showActions={!!initialData?.id}
                        form={form}
                        quoteData={initialData}
                        setShowAddModal={setShowAddModal}
                        totals={totals}
                        category={itemCategory}
                        calculateLineItemTotals={calculateLineItemTotals}
                        fields={fields}
                        setEditingIndex={setLineItemIndex}
                        remove={remove}
                        editingIndex={lineItemIndex}
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <div className="flex flex-col items-center gap-3">
                          <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
                          <p className="text-sm text-gray-600">Loading data, please wait...</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* === Right Column: Line Item Details / AddLineItemModal === */}
                <div className="flex-1 flex flex-col gap-6 min-w-0">
                  {!showAddModal && (
                    <div className="border rounded-xl bg-white shadow-sm p-6 flex flex-col text-center">
                      <h2 className="text-xl font-semibold mb-4">Line Item Details</h2>
                      <div className="border border-blue-100 rounded-lg bg-[#f9faff] py-4 px-2 flex items-center justify-center text-gray-600">
                        <span className="text-[11px]">
                          <CircleAlert
                            size={16}
                            className=" bg-blue-500 text-white rounded-full inline cursor-pointer mr-1"
                          />
                          No line item currently selected for edit. You can also use the{" "}
                          <CirclePlus
                            size={16}
                            className="text-orange-500 inline cursor-pointer"
                            onClick={() => {
                              setLineItemIndex(null);
                              setShowAddModal(true);
                            }}
                          />{" "}
                          to create a new one.
                        </span>
                      </div>
                    </div>
                  )}
                  {showAddModal && itemCategory?.length ? (
                    <div className="border rounded-xl bg-white shadow-sm p-6 pt-4 pb-4 flex flex-col text-center">
                      <AddLineItemModal
                        key={lineItemIndex}
                        open={showAddModal}
                        onOpenChange={open => {
                          setShowAddModal(open);
                          if (!open) setLineItemIndex(null);
                        }}
                        form={form}
                        append={append}
                        replace={replace}
                        update={update}
                        itemIndex={lineItemIndex ?? fields.length}
                        isNew={lineItemIndex === null}
                        category={itemCategory}
                        calculateLineItemTotals={calculateLineItemTotals}
                        tenantData={tenant}
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            </form>
            {!isEditMode && <UseRefreshGuard isEditMode={isEditMode} />}
          </Form>

          {/* === Modals === */}
          {shareWithUser && (
            <ShareWithUsersDialog open={shareWithUser} onClose={() => setShareWithUser(false)} />
          )}
          <UiConfirmationModal
            isOpen={showDiscardConfirm}
            title="Unsaved Changes"
            message="Discard changes? Are you sure you want to cancel?"
            onClose={() => setShowDiscardConfirm(false)}
            onConfirm={handleConfirmDiscard}
            confirmText="Yes, discard"
            cancelText="Cancel"
          />
          {showConfirm && (
            <ConfirmationModal
              isOpen={true}
              onClose={() => {}}
              onConfirm={() => {}}
              title={"Delete Line item"}
              message={`Are you sure you want to delete line item ?`}
              cancelText="Cancel"
              isLoading={true}
            />
          )}
        </div>
      ) : (
        <QuotePreviewContent onClose={() => setOpenPreview(false)} />
      )}
      {shouldMountRecordsTable && (
        <div className="hidden">
          <RecordsTable ref={recordsTableRef} />
        </div>
      )}
    </>
  );
}
export default React.memo(QuoteForm);
