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
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { capitalize, convertToDatePickerFormat, convertToPlaceholderFormat } from "@/lib/utils";
import { useFieldArray, useForm } from "react-hook-form";

import { AddLineItemModal } from "../quotes/AddLineItemModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import DatePicker from "react-datepicker";
import FullScreenLoader from "../ui/FullScreenLoader";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import { HTTP_CALL } from "@/lib/api";
import { Input } from "../ui/input";
import { InvoicePreviewContent } from "@/app/admin/invoices/preview/InvoicePreviewContent";
import LineItemsTable from "@/components/quotes/LineItemsTable";
import ShareWithUsersDialog from "@/components/quotes/ShareWithUsers";
import { Textarea } from "@/components/ui/textarea";
import dayjs from "dayjs";
import { toast } from "@/hooks/use-toast";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { useCommonStore } from "@/store/commonStore";
import { usePreviewStore } from "@/store/usePreviewStore";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useSettingsStore } from "@/store/useSettingsStore";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Resolver } from "react-hook-form";
import type { Customer } from "@/types/customerTypes";
import type { Project } from "@/types/projectTypes";

// Validation Schema
const formSchema = z
  .object({
    id: z.number().nullable().optional().default(null),
    linkedQuote: z.number().nullable().optional(),
    linked_quote_ref: z.string().nullable().optional(),
    invoice_number: z.string().nullable().optional().default(null),
    customer_id: z.number().nullable().optional(),
    project_id: z.number().nullable().optional(),
    description: z.string().max(255, { message: "Description cannot exceed 255 characters" }),
    title: z
      .string()
      .max(255, { message: "Title cannot exceed 255 characters" })
      .min(2, { message: "Title must be at least 2 characters" }),
    issue_date: z.string().min(1, { message: "Issue date is required" }),
    due_date: z.string().min(1, { message: "Due date is required" }),

    deposit_required: z.boolean().default(false),
    // make them loose here, enforce in superRefine
    deposit_type: z.enum(["fixed", "percentage"]).optional().nullable().default("percentage"),
    payment_link: z
      .string()
      .url("Please enter a valid URL")
      .nullable()
      .optional()
      .or(z.literal("")),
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
    discount_amount: z.preprocess(
      val => (val === "" || val === null || val === undefined ? 0 : Number(val)),
      z.number().optional().nullable().default(0)
    ),
    grant_amount: z.preprocess(
      val => (val === "" || val === null || val === undefined ? 0 : Number(val)),
      z.number().optional().nullable().default(0)
    ),
    discount_name: z.string().optional().nullable().default(""),
    grant_name: z.string().optional().nullable().default(""),
    discount_deleted_at: z.string().nullable().optional().default(null),
    grant_deleted_at: z.string().nullable().optional().default(null),
    quote_total: z
      .string()
      .optional()
      .nullable()
      .default("")
      .refine(val => val === "" || !isNaN(Number(val)), {
        message: "Invoice total must be a valid number",
      })
      .refine(val => val === "" || Number(val) >= 0, {
        message: "Invoice total cannot be negative",
      })
      .refine(val => val === "" || Number(val) > 0, {
        message: "Invoice total cannot be zero",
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
            if (!item) return;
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
              if (!item.quantity || !/^\d+(\.\d{1,2})?$/.test(item.quantity)) {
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
              if (Number(item.markup) > 0) {
                validatePercentageField(ctx, item.markup, ["markup"]);
              }
            } else {
              // fixed markup: max 10 digits + 2 decimals
              if (item.markup && !item.markup.match(/^(\d{1,10})(\.\d{1,2})?$/)) {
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
              const markup = String(item.markup ?? "");
              return /^\d{1,10}(\.\d{1,2})?$/.test(markup);
            },
            {
              message: "Fixed markup must have up to 10 digits and up to 2 decimals",
              path: ["markup"],
            }
          )
      )
      .min(1, { message: "At least one item is required" }),
  })
  .superRefine((data, ctx) => {
    // Due date must not be in the past for NEW invoices only.
    if (!data.id) {
      const due = data.due_date;
      if (due && !(dayjs(due).isSame(dayjs(), "day") || dayjs(due).isAfter(dayjs(), "day"))) {
        ctx.addIssue({
          path: ["due_date"],
          code: z.ZodIssueCode.custom,
          message: "Due date cannot be in the past",
        });
      }
    }

    if (data.customer_id == null || data.customer_id === undefined) {
      ctx.addIssue({
        path: ["customer_id"],
        code: z.ZodIssueCode.custom,
        message: "Customer is required",
      });
    }

    if (data.linkedQuote == null || data.linkedQuote === undefined) {
      ctx.addIssue({
        path: ["linkedQuote"],
        code: z.ZodIssueCode.custom,
        message: "Linked quote is required",
      });
    }
    // Project is required in this form
    if (data.project_id == null || data.project_id === undefined) {
      ctx.addIssue({
        path: ["project_id"],
        code: z.ZodIssueCode.custom,
        message: "Project is required",
      });
    }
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
type LineItemForm = {
  id?: number | null;
  category?: string | null;
  item_name?: string | null;
  quantity?: string | number | null;
  unit_cost?: string | number | null;
  markup?: string | number | null;
  markup_type?: "fixed" | "percentage" | string | null;
  markup_amount?: string | number | null;
  vat_type_id?: number | null | undefined;
  vat_percentage?: string | number | null;
  vat_amount?: string | number | null;
  subtotal?: string | number | null;
  total?: string | number | null;
  isDeleted?: boolean | null;
  line_item_logs?: Array<{ log_type?: string }> | undefined;
} & Record<string, unknown>;
type VatType = { id: number; vat_type: string; value: number };
type ItemCategory = { category: string; vat_types?: VatType[] };
type QuoteOption = { id: number; quote_number?: string; title?: string } & Record<string, unknown>;

interface InvoiceFormProps {
  onSubmit: (data: FormValues) => void;
  initialData?: Record<string, unknown> | null;
  customerId?: number;
  submitting?: boolean;
}

const toNumberOrNull = (value: unknown): number | null => {
  if (value === "" || value === undefined || value === null) return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
};

const toNumberOrUndefined = (value: unknown): number | undefined => {
  const n = toNumberOrNull(value);
  return n == null ? undefined : n;
};

function InvoiceForm({ onSubmit, initialData, customerId, submitting = false }: InvoiceFormProps) {
  const currencySymbol = useSettingsStore(state => state.currencySymbol);
  const router = useRouter();
  const { setPreviewData } = usePreviewStore();
  const { data: session } = useSession();
  const [quotes, setQuotes] = useState<QuoteOption[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [customer, setCustomer] = useState<Customer[]>([]);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [lineItemIndex, setLineItemIndex] = useState<number | null>(null);
  const [shareWithUser, setShareWithUser] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [itemCategory, setItemCategory] = useState<ItemCategory[]>([]);
  const [isQuoteLoading, setIsQuoteLoading] = useState(false);
  const [totals, setTotals] = useState({
    subtotal: 0,
    total_markup: 0,
    discount: 0,
    grant: 0,
    vat_totals: [] as Array<{ id: number; vat_type: string; value: number; total: number }>,
    total: 0,
  });
  const { tenant, fetchTenantData } = useCommonStore();
  const today = new Date();
  const formatToday = today.toISOString().split("T")[0];
  const formatNextMonth = new Date(today.setMonth(today.getMonth() + 1))
    .toISOString()
    .split("T")[0];
  const fetchedRef = React.useRef<number | null>(null);
  const quoteFetchRef = React.useRef<number | null>(null);
  const quoteFetchInProgressRef = React.useRef(false);
  const quoteFetchTimerRef = React.useRef<number | null>(null);
  const lastWatchedRef = useRef<{ customer_id?: number | null; project_id?: number | null }>({});
  const init = initialData as Record<string, unknown> | null | undefined;
  const isDisable = init ? String(init.status ?? "") !== "draft" : false;
  const dueDateRef = useRef<DatePicker | null>(null);
  const [invoiceData, setInvoiceData] = useState<Record<string, unknown> | null>(init || null);
  const [openPreview, setOpenPreview] = useState(false);
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema) as unknown as Resolver<FormValues>,
    mode: "onChange",
    reValidateMode: "onChange",
    defaultValues: {
      id: toNumberOrNull(init?.id),
      linkedQuote: toNumberOrNull(init?.quote_id),
      linked_quote_ref:
        typeof init?.linked_quote_ref === "string" || init?.linked_quote_ref === null
          ? (init.linked_quote_ref as string | null)
          : null,
      invoice_number:
        typeof init?.invoice_number === "string" || init?.invoice_number === null
          ? (init.invoice_number as string | null)
          : null,
      customer_id: customerId ?? toNumberOrNull(init?.customer_id),
      project_id: toNumberOrNull(init?.project_id),
      title: typeof init?.title === "string" ? init.title : "",
      issue_date: typeof init?.issue_date === "string" ? init.issue_date : formatToday,
      due_date: typeof init?.due_date === "string" ? init.due_date : formatNextMonth,
      deposit_required: Boolean(init?.deposit_required ?? false),
      deposit_type: (init?.deposit_type as FormValues["deposit_type"]) ?? null,
      payment_link:
        typeof init?.payment_link === "string" || init?.payment_link === null
          ? (init.payment_link as string | null)
          : null,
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

  const calculateLineItemTotals = useCallback(() => {
    const items = form.getValues("line_items") || [];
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

    let _itemsProcessed = 0;
    let _itemsSkipped = 0;

    items.forEach((item: LineItemForm, index: number) => {
      // skip deleted items
      if (item?.isDeleted) {
        _itemsSkipped++;
        return;
      }

      if (item.category === "Discount" || item.category === "Grant") {
        return; // These are handled separately, don't count as skipped
      }

      // Normalize category names for matching (case-insensitive, trim whitespace)
      const itemCategoryName = item?.category?.trim() || "";
      const selectedCategory = itemCategory.filter(
        c => c.category?.trim()?.toLowerCase() === itemCategoryName.toLowerCase()
      );

      if (selectedCategory.length === 0) {
        _itemsSkipped++;
        return; // skip if no category selected
      }

      const selectedVat = selectedCategory[0]?.vat_types?.find(
        v => v.id === Number(item.vat_type_id)
      );

      // If VAT type not found we still calculate without VAT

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
      _itemsProcessed++;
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
  }, [form, itemCategory]);

  const getQuotes = useCallback(async (customerId?: number | null, projectId?: number | null) => {
    try {
      if (!customerId || !projectId) {
        setQuotes([]);
        return;
      }

      setQuotesLoading(true);
      const params = new URLSearchParams();
      params.append("customer_id", String(customerId));
      params.append("project_id", String(projectId));

      const response = await HTTP_CALL({
        url: `quotes/list?${params.toString()}`,
        method: "GET",
      });

      setQuotes(response.data || []);
    } catch (error) {
      toast({ title: "Failed to load quotes", variant: "destructive" });
    } finally {
      setQuotesLoading(false);
    }
  }, []);

  const getQuoteById = useCallback(
    async (quoteId: number | string) => {
      const id = Number(quoteId);
      if (!id || isNaN(id)) return;

      if (quoteFetchTimerRef.current) {
        clearTimeout(quoteFetchTimerRef.current as unknown as number);
        quoteFetchTimerRef.current = null;
      }

      quoteFetchTimerRef.current = window.setTimeout(async () => {
        if (quoteFetchRef.current === id && !quoteFetchInProgressRef.current) {
          quoteFetchTimerRef.current = null;
          return;
        }

        if (quoteFetchInProgressRef.current && quoteFetchRef.current === id) {
          quoteFetchTimerRef.current = null;
          return;
        }

        quoteFetchInProgressRef.current = true;
        setIsQuoteLoading(true);
        try {
          const response = await HTTP_CALL({
            url: `quotes/${id}`,
            method: "GET",
          });
          const data = initialData?.id && initialData?.quote_id === id ? initialData : response;
          if (initialData?.id && initialData?.quote_id === id) {
            data.discount_amount = data.discount_amount || "";
            data.grant_amount = data.grant_amount || "";
          } else {
            data.discount_amount = "";
            data.grant_amount = "";
          }
          setInvoiceData(data);
          if (data) {
            // Ensure quote exists in dropdown
            try {
              setQuotes((prev: QuoteOption[]) => {
                if (!data || !data.id) return prev || [];
                if ((prev || []).some(q => q.id === data.id)) return prev;
                return [
                  {
                    id: data.id,
                    title: data.title || data.quote_number || String(data.id),
                    ...data,
                  },
                  ...(prev || []),
                ];
              });
            } catch {}
            // Set form values
            form.setValue(
              "linked_quote_ref",
              data.quote_number ?? form.getValues("linked_quote_ref")
            );
            form.setValue("customer_id", data.customer_id || null);
            form.setValue("project_id", data.project_id || null);
            form.setValue("deposit_required", data.deposit_required ?? false);
            form.setValue("deposit_type", data.deposit_type ?? null);
            form.setValue("deposit_value", data.deposit_value ?? 0);

            if (data.discount_name) form.setValue("discount_name", data.discount_name || "");
            if (data.discount_type)
              form.setValue("discount_type", data.discount_type || "percentage");
            if (data.discount_value) form.setValue("discount_value", data.discount_value || "0");
            if (data.grant_name) form.setValue("grant_name", data.grant_name || "");
            if (data.grant_type) form.setValue("grant_type", data.grant_type || "percentage");
            if (data.grant_value) form.setValue("grant_value", data.grant_value || "0");
            if (data.discount_deleted_at)
              form.setValue("discount_deleted_at", data.discount_deleted_at);
            if (data.grant_deleted_at) form.setValue("grant_deleted_at", data.grant_deleted_at);

            // Map line items
            const regularLineItems: LineItemForm[] = (
              initialData?.id && initialData?.quote_id === id
                ? initialData?.line_items
                : data.line_items || []
            )
              .filter(
                (item: LineItemForm) =>
                  item && !["Discount", "Grant"].includes(String(item.category ?? ""))
              )
              .map((item: LineItemForm) => {
                const firstLog = (
                  item.line_item_logs as Array<{ log_type?: string }> | undefined
                )?.[0];
                const isDeleted = firstLog?.log_type?.toLowerCase() === "deleted";
                return {
                  ...item,
                  id: initialData?.id && initialData?.quote_id === id && item?.id ? item?.id : null,
                  quantity: item.quantity?.toString() ?? "1",
                  unit_cost: item.unit_cost?.toString() ?? "0",
                  markup: item.markup?.toString() ?? "0",
                  markup_type: item.markup_type || "percentage",
                  markup_amount: item.markup_amount?.toString() ?? "0",
                  vat_percentage: item.vat_percentage?.toString() ?? "0",
                  vat_amount: item.vat_amount?.toString() ?? "0",
                  subtotal: item.subtotal?.toString() ?? "0",
                  total: item.total?.toString() ?? "0",
                  category: item.category || "Material",
                  item_name: item.item_name || "",
                  vat_type_id: toNumberOrUndefined(item.vat_type_id),
                  isDeleted,
                };
              });
            const lineItemsWithDiscountGrant = [
              ...regularLineItems,
              ...(data.discount_value &&
              Number(data.discount_value) > 0 &&
              !data.discount_deleted_at
                ? [{ category: "Discount" }]
                : []),
              ...(data.grant_value && Number(data.grant_value) > 0 && !data.grant_deleted_at
                ? [{ category: "Grant" }]
                : []),
            ];
            setInvoiceData({ ...data, line_items: lineItemsWithDiscountGrant });
            form.setValue(
              "line_items",
              lineItemsWithDiscountGrant as unknown as FormValues["line_items"],
              {
                shouldValidate: false,
              }
            );

            // Recalculate totals
            if (itemCategory?.length) {
              setTimeout(() => calculateLineItemTotals(), 200);
            }

            // Sync select field
            form.setValue("linkedQuote", id, { shouldValidate: true, shouldDirty: false });
            form.clearErrors("linkedQuote");
            // Mark as fetched
            quoteFetchRef.current = id;
          }
        } catch (error) {
          toast({ title: "Failed to load quote details", variant: "destructive" });
        } finally {
          quoteFetchInProgressRef.current = false;
          setIsQuoteLoading(false);
          quoteFetchTimerRef.current = null;
        }
      }, 80);
    },
    [form, calculateLineItemTotals, initialData, itemCategory?.length]
  );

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

  useEffect(() => {
    if (!init || typeof init.id !== "number") return;

    if (fetchedRef.current === init.id) return;
    fetchedRef.current = init.id;

    const mappedLineItems: LineItemForm[] = [
      ...((initialData?.line_items as unknown as Array<Record<string, unknown>> | undefined)
        ?.filter(item => !["Discount", "Grant"].includes(String(item.category ?? "")))
        .map((item: LineItemForm) => {
          const firstLog = (item.line_item_logs as Array<{ log_type?: string }> | undefined)?.[0];
          const isDeleted = firstLog?.log_type?.toLowerCase() === "deleted";
          return {
            ...item,
            quantity: String(item.quantity ?? "1"),
            unit_cost: String(item.unit_cost ?? "0"),
            markup: String(item.markup ?? "0"),
            markup_type: item.markup_type || "percentage",
            markup_amount: String(item.markup_amount ?? "0"),
            vat_percentage: String(item.vat_percentage ?? "0"),
            vat_amount: String(item.vat_amount ?? "0"),
            subtotal: String(item.subtotal ?? "0"),
            total: String(item.total ?? "0"),
            category: item.category || "Material",
            item_name: item.item_name || "",
            vat_type_id: item.vat_type_id != null ? Number(item.vat_type_id) : undefined,
            isDeleted,
          };
        }) || []),

      ...(initialData?.discount_value && Number(initialData.discount_value) > 0
        ? ([{ category: "Discount" }] as LineItemForm[])
        : []),

      ...(initialData?.grant_value && Number(initialData.grant_value) > 0
        ? ([{ category: "Grant" }] as LineItemForm[])
        : []),
    ];

    const mapped: FormValues = {
      id: toNumberOrNull(init.id),
      linkedQuote: toNumberOrNull(init.quote_id),
      linked_quote_ref:
        typeof init.linked_quote_ref === "string" || init.linked_quote_ref === null
          ? (init.linked_quote_ref as string | null)
          : null,
      invoice_number:
        typeof init.invoice_number === "string" || init.invoice_number === null
          ? (init.invoice_number as string | null)
          : null,
      customer_id: toNumberOrNull(init.customer_id),
      project_id: toNumberOrNull(init.project_id),
      title: typeof init.title === "string" ? init.title : "",
      issue_date: typeof init.issue_date === "string" ? init.issue_date : formatToday,
      due_date: typeof init.due_date === "string" ? init.due_date : formatNextMonth,
      deposit_required: Boolean(init.deposit_required ?? false),
      deposit_type: (init.deposit_type as FormValues["deposit_type"]) ?? null,
      payment_link:
        typeof init.payment_link === "string" || init.payment_link === null
          ? (init.payment_link as string | null)
          : null,
      deposit_value: (init.deposit_value as FormValues["deposit_value"]) ?? 0,
      description: typeof init.description === "string" ? init.description : "",
      discount_name: typeof init.discount_name === "string" ? init.discount_name : "",
      discount_type: (init.discount_type as FormValues["discount_type"]) ?? "percentage",
      discount_value:
        typeof init.discount_value === "string" || typeof init.discount_value === "number"
          ? String(init.discount_value)
          : "0",
      grant_name: typeof init.grant_name === "string" ? init.grant_name : "",
      grant_type: (init.grant_type as FormValues["grant_type"]) ?? "percentage",
      grant_value:
        typeof init.grant_value === "string" || typeof init.grant_value === "number"
          ? String(init.grant_value)
          : "0",
      discount_deleted_at:
        typeof init.discount_deleted_at === "string" || init.discount_deleted_at === null
          ? (init.discount_deleted_at as string | null)
          : null,
      grant_deleted_at:
        typeof init.grant_deleted_at === "string" || init.grant_deleted_at === null
          ? (init.grant_deleted_at as string | null)
          : null,
      line_items: mappedLineItems as unknown as FormValues["line_items"],
      quote_total:
        typeof init.quote_total === "string" || typeof init.quote_total === "number"
          ? String(init.quote_total)
          : "",
      discount_amount: (init.discount_amount as number | null | undefined) ?? 0,
      grant_amount: (init.grant_amount as number | null | undefined) ?? 0,
    };

    form.reset(mapped as FormValues, { keepDefaultValues: false });

    setTimeout(() => {
      try {
        calculateLineItemTotals();
      } catch {}
    }, 200);

    if (mapped.customer_id && mapped.project_id) {
      getQuotes(mapped.customer_id, mapped.project_id);
    }

    if (mapped.linkedQuote && !quoteFetchRef.current) {
      getQuoteById(mapped.linkedQuote as number);
    }
  }, [
    init,
    initialData,
    getQuotes,
    getQuoteById,
    calculateLineItemTotals,
    form,
    formatToday,
    formatNextMonth,
    itemCategory?.length,
  ]);

  useEffect(() => {
    calculateLineItemTotals();
  }, [calculateLineItemTotals, initialData?.id, itemCategory]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        await Promise.all([getCustomers(), getItemTypes()]);
      } catch (error) {}
    };

    fetchTenantData();
    fetchData();
  }, [fetchTenantData, getCustomers, getItemTypes]);

  const skipWatchRef = useRef(false);
  const hasInitialFetchRef = useRef(false);

  // Set customer_id when customerId prop is provided and customers are loaded
  useEffect(() => {
    if (customerId && customer?.length && !initialData?.id) {
      const currentCustomerId = form.getValues("customer_id");
      if (!currentCustomerId || currentCustomerId !== customerId) {
        form.setValue("customer_id", customerId, { shouldValidate: false, shouldDirty: false });
        const selectedCustomer = customer.find(c => c.id === customerId);
        setProjects(selectedCustomer?.projects ?? []);
      }
    }
  }, [customerId, customer, form, initialData?.id]);

  useEffect(() => {
    const subscription = form.watch((value, { name }) => {
      if (quoteFetchInProgressRef.current) return;

      const { customer_id, project_id } = value;

      // Only run for user-triggered changes
      if ((name === "customer_id" || name === "project_id") && !skipWatchRef.current) {
        // Reset dependent fields
        skipWatchRef.current = true;

        form.setValue("linkedQuote", undefined as unknown as number, {
          shouldValidate: false,
          shouldDirty: false,
        });
        form.setValue("linked_quote_ref", "", { shouldValidate: false, shouldDirty: false });
        form.setValue("line_items", [], { shouldValidate: false, shouldDirty: false });
        calculateLineItemTotals();

        const selectedCustomer = customer.find(c => c.id === customer_id);
        setProjects(selectedCustomer?.projects ?? []);
        setQuotes([]);

        skipWatchRef.current = false;

        // Only call getQuotes if both fields have values
        if (customer_id && project_id) {
          getQuotes(customer_id, project_id);
        }
      }

      // Mark the last watched values
      lastWatchedRef.current = { customer_id, project_id };
    });

    // Prefill for edit mode (initial fetch)
    if (
      customer?.length &&
      !hasInitialFetchRef.current &&
      (typeof init?.id === "number" || customerId)
    ) {
      const custId = customerId ?? (init?.customer_id as number | null | undefined) ?? null;
      const selectedCustomer = customer.find(c => c.id === custId);
      setProjects(selectedCustomer?.projects ?? []);

      const projId = (init?.project_id as number | null | undefined) ?? null;
      if (custId && projId) {
        getQuotes(custId, projId);
      }

      hasInitialFetchRef.current = true;
    }

    return () => subscription.unsubscribe();
  }, [
    form,
    customer,
    getQuotes,
    customerId,
    calculateLineItemTotals,
    init?.id,
    init?.customer_id,
    init?.project_id,
  ]);

  useEffect(() => {
    const subscription = form.watch((value, { name }) => {
      if (name === "linkedQuote") {
        const selectedQuoteId = value.linkedQuote;
        if (selectedQuoteId) {
          getQuoteById(selectedQuoteId);
        }
      }

      if (name === "line_items" && itemCategory?.length > 0) {
        const linkedQuote = value.linkedQuote;
        const lineItems = value.line_items || [];
        if (linkedQuote && lineItems.length > 0) {
          setTimeout(() => calculateLineItemTotals(), 200);
        }
      }
    });

    return () => subscription.unsubscribe();
  }, [form, getQuoteById, itemCategory, calculateLineItemTotals]);

  function preparePayload(values: FormValues): FormValues {
    const {
      discount_deleted_at: _dd,
      grant_deleted_at: _gd,
      linked_quote_ref: _linkedQuoteRef,
      quote_total: _quoteTotal,
      line_items,
      ...rest
    } = values;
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
    // Validation: Check if paid_amount > total
    if (initialData?.paid_amount) {
      const paidAmount = parseFloat(initialData.paid_amount.toString()) || 0;
      const invoiceTotal = parseFloat(values.quote_total || "0") || 0;

      if (paidAmount > invoiceTotal) {
        toast({
          title: "Validation Error",
          description: "Invoice total cannot be less than the amount already paid.",
          variant: "destructive",
        });
        return; // Prevent submission
      }
    }

    const filteredValues = preparePayload(values);
    onSubmit(filteredValues);
  };

  const handlePreview = () => {
    const data = form.getValues();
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
      grant_name: data.grant_name || "",
      discount_name: data.discount_name || "",
      grant_value: data.grant_value || "0",
      discount_value: data.discount_value || "0",
      grant_type: data.grant_type || "percentage",
      discount_type: data.discount_type || "percentage",
      created_by_name: session?.user?.name || "",
      profile_picture_url: session?.user?.profile_picture_url || "",
    };
    setPreviewData(previewData);
    setOpenPreview(true);
  };

  const isDirty = form.formState.isDirty;
  const pendingNavigateRef = React.useRef<string | null>(null);
  const unsaved = useUnsavedChanges();

  const handleConfirmDiscard = () => {
    setShowDiscardConfirm(false);
    const url = pendingNavigateRef.current || "/admin/invoices";
    pendingNavigateRef.current = null;
    router.push(url);
  };

  // Register with layout so breadcrumb (and other nav) can request confirm before leaving
  useEffect(() => {
    if (!unsaved) return;
    unsaved.registerNavigationHandler(url => {
      pendingNavigateRef.current = url;
      setShowDiscardConfirm(true);
    });
    return () => {
      unsaved.registerNavigationHandler(null);
      unsaved.setHasUnsavedChanges(false);
    };
  }, [unsaved]);

  useEffect(() => {
    unsaved?.setHasUnsavedChanges(isDirty);
  }, [unsaved, isDirty]);

  // Show discard confirm when user tries to navigate away (browser back or in-app link)
  useEffect(() => {
    if (!isDirty) return;
    const handlePopState = () => {
      window.history.pushState(null, "", window.location.href);
      setShowDiscardConfirm(true);
    };
    window.history.pushState(null, "", window.location.href);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isDirty]);

  useEffect(() => {
    if (!isDirty) return;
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
  }, [isDirty]);

  // calculateLineItemTotals is defined above as a stable useCallback

  return (
    <>
      {!openPreview ? (
        <div className="flex flex-col">
          {/* === Header Section with Buttons on Top Right === */}
          <div className="hidden md:flex md:flex-nowrap flex-wrap justify-between items-center mb-4 p-2 bg-purple-light">
            <div className="flex items-center gap-2 mb-2 md:mb-0 mr-1">
              {typeof init?.id === "number"
                ? `Edit Invoice ${typeof init.invoice_number === "string" ? init.invoice_number : ""}`
                : "Create New Invoice"}
              {typeof init?.id === "number" && (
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
                Preview Invoice
              </Button>
              <Button
                type="submit"
                form="invoiceForm"
                disabled={form?.formState?.errors?.quote_total?.message ? true : false}
                loading={submitting}
              >
                {"Save Invoice"}
              </Button>
            </div>
          </div>

          {/* === Form Section === */}
          <Form {...form}>
            <form
              id="invoiceForm"
              onSubmit={form.handleSubmit(handleSubmit)}
              className="flex flex-col"
            >
              <div className="md:hidden flex md:flex-nowrap flex-wrap justify-between items-center mb-4 p-2 bg-purple-light">
                <div className="flex items-center gap-2 mb-2 md:mb-0 mr-1">
                  {typeof init?.id === "number"
                    ? `Edit Invoice ${typeof init.invoice_number === "string" ? init.invoice_number : ""}`
                    : "Create New Invoice"}
                  {typeof init?.id === "number" && (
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
                    Preview Invoice
                  </Button>
                  <Button
                    type="submit"
                    disabled={form?.formState?.errors?.quote_total?.message ? true : false}
                    loading={submitting}
                  >
                    {"Save Invoice"}
                  </Button>
                </div>
              </div>
              {/* === Two Column Layout: Left = Invoice Details & Line Items, Right = Line Item Details === */}
              <div className="flex flex-col lg:flex-row gap-4 items-stretch">
                {/* === Left Column: Invoice Details and Line Items === */}
                <div className="flex-1 flex flex-col gap-4 min-w-0">
                  {/* === Invoice Details Accordion === */}
                  <div className="space-y-6">
                    <Accordion
                      type="single"
                      collapsible
                      defaultValue="quote-details"
                      className="w-full"
                    >
                      <AccordionItem value="quote-details" className="border rounded-xl shadow-sm">
                        <AccordionTrigger className="px-4 font-semibold text-lg bg-white rounded-t-xl hover:no-underline">
                          Invoice Details
                        </AccordionTrigger>
                        <AccordionContent className="bg-[#f9faff] px-4 py-4 rounded-b-xl">
                          <div className="space-y-6 p-4 border rounded-lg bg-white shadow-sm">
                            <div className="grid grid-cols-1 gap-4">
                              <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
                                {/* === Invoice Title === */}
                                <FormField
                                  control={form.control}
                                  name="title"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>
                                        Invoice Title <span className="text-red-500">*</span>
                                      </FormLabel>
                                      <FormControl>
                                        <Input placeholder="Enter here" {...field} />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />

                                {/* === Invoice Number === */}
                                {initialData?.id ? (
                                  <FormField
                                    control={form.control}
                                    name="invoice_number"
                                    disabled
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Invoice Number</FormLabel>
                                        <FormControl>
                                          <Input
                                            placeholder="Auto-filled number"
                                            {...field}
                                            value={field.value || ""}
                                          />
                                        </FormControl>
                                        {!initialData?.id && (
                                          <FormDescription>
                                            Default invoice number will be generated.
                                          </FormDescription>
                                        )}
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                ) : null}
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
                                {/* === Customer === */}
                                <div className="grid grid-cols-1 gap-4">
                                  <FormField
                                    control={form.control}
                                    name="customer_id"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>
                                          Customer <span className="text-red-500">*</span>
                                        </FormLabel>
                                        <Select
                                          onValueChange={val =>
                                            field.onChange(val === "" ? undefined : Number(val))
                                          }
                                          value={
                                            field.value !== undefined && field.value !== null
                                              ? String(field.value)
                                              : ""
                                          }
                                          disabled={isDisable}
                                        >
                                          <FormControl>
                                            <SelectTrigger>
                                              <SelectValue placeholder="Select" />
                                            </SelectTrigger>
                                          </FormControl>
                                          <SelectContent
                                            enableSearch={true}
                                            value={
                                              field.value !== undefined && field.value !== null
                                                ? String(field.value)
                                                : ""
                                            }
                                          >
                                            {customer.map(customer => (
                                              <SelectItem
                                                key={customer.id}
                                                value={String(customer.id)}
                                              >
                                                {customer.name}
                                              </SelectItem>
                                            ))}
                                          </SelectContent>
                                        </Select>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                </div>

                                {/* === Project === */}
                                <div className="grid grid-cols-1 gap-4">
                                  <FormField
                                    control={form.control}
                                    name="project_id"
                                    render={({ field }) => {
                                      // enable project only when a customer is selected (or customerId prop / initialData available)
                                      const customerSelected = Boolean(
                                        form.watch("customer_id") ||
                                        customerId ||
                                        initialData?.customer_id
                                      );
                                      return (
                                        <FormItem>
                                          <FormLabel>
                                            Project <span className="text-red-500">*</span>
                                          </FormLabel>
                                          <Select
                                            onValueChange={val =>
                                              field.onChange(val === "" ? undefined : Number(val))
                                            }
                                            value={
                                              field.value !== undefined && field.value !== null
                                                ? String(field.value)
                                                : ""
                                            }
                                            disabled={!customerSelected || isDisable}
                                          >
                                            <FormControl>
                                              <SelectTrigger>
                                                <SelectValue
                                                  placeholder={
                                                    customerSelected ? "Select" : "Select"
                                                  }
                                                />
                                              </SelectTrigger>
                                            </FormControl>
                                            <SelectContent
                                              enableSearch={true}
                                              value={
                                                field.value !== undefined && field.value !== null
                                                  ? String(field.value)
                                                  : ""
                                              }
                                            >
                                              {projects.length > 0 ? (
                                                projects.map(project => (
                                                  <SelectItem
                                                    key={project.id}
                                                    value={String(project.id)}
                                                  >
                                                    {project.name}
                                                  </SelectItem>
                                                ))
                                              ) : (
                                                <SelectItem disabled value="no-milestones">
                                                  No project found
                                                </SelectItem>
                                              )}
                                            </SelectContent>
                                          </Select>
                                        </FormItem>
                                      );
                                    }}
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
                                {/* Linked Quote */}
                                <FormField
                                  control={form.control}
                                  name="linkedQuote"
                                  render={({ field }) => {
                                    const customerSelected = Boolean(
                                      form.watch("customer_id") ||
                                      customerId ||
                                      initialData?.customer_id
                                    );
                                    return (
                                      <FormItem>
                                        <FormLabel>
                                          Linked Quote <span className="text-red-500">*</span>
                                        </FormLabel>
                                        <Select
                                          onValueChange={val =>
                                            field.onChange(val === "" ? undefined : Number(val))
                                          }
                                          value={
                                            field.value !== undefined && field.value !== null
                                              ? String(field.value)
                                              : ""
                                          }
                                          disabled={!customerSelected || isDisable}
                                        >
                                          <FormControl>
                                            <SelectTrigger isLoading={quotesLoading}>
                                              <SelectValue
                                                placeholder={
                                                  !customerSelected ? "Select" : "Select"
                                                }
                                              />
                                            </SelectTrigger>
                                          </FormControl>
                                          <SelectContent
                                            enableSearch={true}
                                            value={
                                              field.value !== undefined && field.value !== null
                                                ? String(field.value)
                                                : ""
                                            }
                                          >
                                            {quotes && quotes.length > 0 ? (
                                              quotes.map(quote => (
                                                <SelectItem key={quote.id} value={String(quote.id)}>
                                                  {quote.quote_number ??
                                                    quote.title ??
                                                    String(quote.id)}
                                                </SelectItem>
                                              ))
                                            ) : (
                                              <SelectItem disabled value="no-quotes">
                                                No quotes found
                                              </SelectItem>
                                            )}
                                          </SelectContent>
                                        </Select>
                                        <p className="text-red-500">
                                          Only quotes in Approved or Invoiced status can be linked.
                                          Send the quote to the customer and get it approved, or
                                          approve internally.
                                        </p>
                                        <FormMessage />
                                      </FormItem>
                                    );
                                  }}
                                />

                                {/* Linked Quote Ref (Disabled) */}
                                {initialData?.id ? (
                                  <FormField
                                    control={form.control}
                                    name="linked_quote_ref"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Linked Quote ID (Ref)</FormLabel>
                                        <FormControl>
                                          <Input
                                            placeholder="Auto-filled reference"
                                            {...field}
                                            value={field.value || ""}
                                            disabled
                                          />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                ) : null}
                              </div>

                              {/* === Description === */}
                              <div className="grid grid-cols-1 gap-4">
                                <FormField
                                  control={form.control}
                                  name="description"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Invoice Description</FormLabel>
                                      <FormControl>
                                        <Textarea rows={3} {...field} placeholder="Type here" />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                              </div>

                              {/* Due Date (kept after the primary fields) */}
                              <div className="grid  gap-4 labeloverlay-form invice-form">
                                <div className="grid grid-cols-1 gap-4">
                                  <FormField
                                    control={form.control}
                                    name="due_date"
                                    render={({ field }) => (
                                      <FormItem className="">
                                        <FormLabel>
                                          Due Date <span className="text-red-500">*</span>
                                        </FormLabel>
                                        <div className="relative width-100 overlay-block date-pikar ">
                                          <DatePicker
                                            ref={dueDateRef}
                                            selected={
                                              field.value &&
                                              typeof field.value === "string" &&
                                              field.value.trim() !== ""
                                                ? new Date(field.value)
                                                : null
                                            }
                                            onChange={date =>
                                              field.onChange(
                                                date ? dayjs(date).format("YYYY-MM-DD") : ""
                                              )
                                            }
                                            dateFormat={convertToDatePickerFormat(
                                              useSettingsStore.getState().dateFormat
                                            )}
                                            placeholderText={convertToPlaceholderFormat(
                                              useSettingsStore.getState().dateFormat
                                            )}
                                            className="w-full border border-input bg-background rounded-md px-3 py-2.5 pr-16 text-sm outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                                            popperPlacement="bottom-start"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => dueDateRef.current?.setOpen(true)}
                                            className="absolute inset-y-0 right-0 flex items-center pr-3 cal-icon"
                                          >
                                            <Calendar className="h-4 w-4 text-gray-400 " />
                                          </button>
                                        </div>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                </div>
                              </div>
                            </div>

                            {/* === Deposit Section === */}
                            <div className="grid grid-cols-1 gap-4">
                              <FormField
                                control={form.control}
                                name="deposit_required"
                                render={({ field }) => (
                                  <FormItem>
                                    <div className="flex items-center space-x-2">
                                      <FormControl>
                                        <Checkbox
                                          id="deposit_required"
                                          checked={field.value}
                                          onCheckedChange={field.onChange}
                                          className="mt-[1px] data-[state=checked]:bg-orange-500 data-[state=checked]:border-orange-500 [&[data-state=checked]>span]:text-white"
                                        />
                                      </FormControl>
                                      <FormLabel
                                        htmlFor="deposit_required"
                                        className="text-base font-medium cursor-pointer select-none leading-none"
                                      >
                                        Deposit Required
                                      </FormLabel>
                                    </div>
                                  </FormItem>
                                )}
                              />
                            </div>

                            {form.watch("deposit_required") && (
                              <>
                                <div className="grid grid-cols-1 gap-4">
                                  <FormField
                                    control={form.control}
                                    name="deposit_value"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>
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
                                                e.target.value === ""
                                                  ? null
                                                  : Number(e.target.value)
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
                                                <SelectTrigger className="w-14 border-0 border-l">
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
                              </>
                            )}
                            <div className="grid grid-cols-1 gap-4">
                              <FormField
                                control={form.control}
                                name="payment_link"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Payment Link</FormLabel>
                                    <FormControl>
                                      <Input
                                        placeholder="Enter here"
                                        {...field}
                                        value={field.value ? String(field.value) : ""}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  </div>

                  {/* === Line Items Section === */}
                  <div className="border rounded-xl bg-white shadow-sm p-4 md:max-w-full max-w-[397px]">
                    {!isQuoteLoading ? (
                      <LineItemsTable
                        editable={true}
                        showActions={!!initialData?.id}
                        form={form}
                        quoteData={invoiceData}
                        setShowAddModal={setShowAddModal}
                        totals={totals}
                        category={itemCategory}
                        vatNumber={tenant?.vat_number}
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

                  {showAddModal && itemCategory?.length && (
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
                      />
                    </div>
                  )}
                </div>
              </div>
            </form>
          </Form>

          {/* === Modals === */}
          {shareWithUser && (
            <ShareWithUsersDialog open={shareWithUser} onClose={() => setShareWithUser(false)} />
          )}
          <ConfirmationModal
            isOpen={showDiscardConfirm}
            title="Unsaved Changes"
            message="Discard changes? Are you sure you want to cancel?"
            onClose={() => setShowDiscardConfirm(false)}
            onConfirm={handleConfirmDiscard}
            confirmText="Yes, discard"
            cancelText="Cancel"
          />
        </div>
      ) : (
        <InvoicePreviewContent onClose={() => setOpenPreview(false)} />
      )}

      {isQuoteLoading && <FullScreenLoader isLoading={isQuoteLoading} />}
    </>
  );
}
export default React.memo(InvoiceForm);
