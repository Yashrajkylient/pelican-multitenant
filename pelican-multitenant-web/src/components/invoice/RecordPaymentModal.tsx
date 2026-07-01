"use client";

import "react-datepicker/dist/react-datepicker.css";

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { HTTP_CALL, POST, PUT } from "@/lib/api";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { convertToDatePickerFormat, convertToPlaceholderFormat, formatCurrency } from "@/lib/utils";
import { useCallback, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Calendar } from "lucide-react";
import DatePicker from "react-datepicker";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import dayjs from "dayjs";
import { toast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { useSettingsStore } from "@/store/useSettingsStore";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { getErrorMessage } from "@/lib/utils";

interface RecordPaymentFormProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceId: number;
  invoiceTotal: number;
  paidAmount: number;
  onSuccess: () => void;
  payment?: {
    id: number;
    amount?: string | number;
    payment_method?: string;
    payment_date?: string;
    payment_note?: string;
  } | null;
  autoFillRemaining?: boolean;
  currencySymbol?: string;
}

export const paymentFormSchema = (baseRemaining: number) =>
  z.object({
    amount: z
      .string()
      .nonempty("Amount is required")
      .refine(val => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
        message: "Enter a valid positive amount",
      })
      .refine(val => Number(parseFloat(val).toFixed(2)) <= Number(baseRemaining.toFixed(2)), {
        message: `Amount cannot exceed remaining balance of ${Number(baseRemaining).toFixed(2)}`,
      }),
    payment_method: z.string().nonempty("Payment method is required"),
    payment_date: z
      .string()
      .nonempty("Payment date is required")
      .refine(
        val => {
          const picked = new Date(val);
          const today = new Date();

          // Normalize (compare only yyyy-mm-dd)
          picked.setHours(0, 0, 0, 0);
          today.setHours(0, 0, 0, 0);

          return picked <= today;
        },
        {
          message: "Payment date cannot be in the future",
        }
      ),
    payment_note: z.string().max(200, "Payment note cannot exceed 200 characters").optional(),
  });

type PaymentFormValues = z.infer<ReturnType<typeof paymentFormSchema>>;

export default function RecordPaymentModal({
  isOpen,
  onClose,
  invoiceId,
  invoiceTotal,
  paidAmount,
  onSuccess,
  payment,
  autoFillRemaining,
  currencySymbol,
}: RecordPaymentFormProps) {
  const datePickerRef = useRef<DatePicker | null>(null);

  const baseRemaining = payment
    ? invoiceTotal - (paidAmount - parseFloat(String(payment.amount ?? "0")))
    : invoiceTotal - paidAmount;

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema(baseRemaining)),
    defaultValues: {
      amount: "",
      payment_method: "Bank Transfer",
      payment_date: dayjs().format("YYYY-MM-DD"),
      payment_note: "",
    },
  });

  const oldPaymentAmount = payment ? parseFloat(String(payment.amount ?? "0")) : 0;
  const amountStr = form.watch("amount")?.trim() || "";
  const enteredAmount = parseFloat(amountStr || "0");

  const remainingAfterPayment = (() => {
    // EDIT MODE
    if (payment) {
      // If field is empty → show restored full remaining
      if (amountStr === "") return invoiceTotal - (paidAmount - oldPaymentAmount);

      // If user didn’t change amount → same as baseRemaining - oldPaymentAmount
      if (enteredAmount === oldPaymentAmount) return Math.max(0, baseRemaining - enteredAmount);

      // Adjust total paid by excluding old payment, then adding new entered one
      const adjustedPaid = paidAmount - oldPaymentAmount;
      return Math.max(0, invoiceTotal - (adjustedPaid + enteredAmount));
    }

    // ADD MODE
    if (amountStr === "") return baseRemaining;
    return Math.max(0, baseRemaining - enteredAmount);
  })();

  const resetForm = useCallback(() => {
    form.reset({
      amount: "",
      payment_method: "Bank Transfer",
      payment_date: dayjs().format("YYYY-MM-DD"),
      payment_note: "",
    });
  }, [form]);

  useEffect(() => {
    if (payment) {
      form.reset({
        amount: String(payment.amount ?? ""),
        payment_method: payment.payment_method || "Bank Transfer",
        payment_date: payment.payment_date
          ? dayjs(payment.payment_date).format("YYYY-MM-DD")
          : dayjs().format("YYYY-MM-DD"),
        payment_note: payment.payment_note || "",
      });
    } else if (autoFillRemaining) {
      form.reset({
        amount: String(baseRemaining.toFixed(2)),
        payment_method: "Bank Transfer",
        payment_date: dayjs().format("YYYY-MM-DD"),
        payment_note: "",
      });
    } else {
      resetForm();
    }
  }, [payment, autoFillRemaining, form, baseRemaining, resetForm]);

  const handleSubmit = async (values: PaymentFormValues) => {
    try {
      const amountValue = parseFloat(values.amount);
      const formattedDate = dayjs(values.payment_date).startOf("day").toISOString();

      const method = payment ? PUT : POST;
      const url = payment
        ? `invoices/${invoiceId}/payment/${payment.id}`
        : `invoices/payment/${invoiceId}`;

      await HTTP_CALL({
        url,
        method,
        body: {
          amount: amountValue,
          payment_method: values.payment_method,
          payment_date: formattedDate,
          payment_note: values.payment_note || null,
        },
      });

      toast({
        title: "Success",
        description: payment ? "Payment updated successfully" : "Payment recorded successfully",
      });

      onSuccess();
      onClose();
      resetForm();
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to save payment. Please try again."),
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={open => {
        if (!open) {
          if (form.formState.isSubmitting) return;
          form.reset();
          onClose();
        }
      }}
    >
      <DialogContent
        className="max-w-xl max-h-[90vh] overflow-y-auto popup-background"
        onOpenAutoFocus={e => e.preventDefault()}
      >
        <DialogHeader className="text-left mb-2">
          <DialogTitle>{payment ? "Edit Payment" : "Record New Payment"}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6 labeloverlay-form">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-slate-900">Payment Details</h2>
              <p className="text-sm text-slate-600">
                Please input relevant details for this payment.
              </p>
            </div>

            <div className="flex-wrap justify-between flex w-full gap-4">
              {/* Payment Date */}
              <FormField
                control={form.control}
                name="payment_date"
                render={({ field }) => (
                  <FormItem className="overlay-block date-pikar">
                    <FormLabel className="overlay-label">Payment Date</FormLabel>
                    <div className="relative">
                      <DatePicker
                        ref={datePickerRef}
                        selected={
                          field.value &&
                          typeof field.value === "string" &&
                          field.value.trim() !== ""
                            ? new Date(field.value)
                            : null
                        }
                        onChange={date =>
                          field.onChange(date ? dayjs(date).format("YYYY-MM-DD") : "")
                        }
                        dateFormat={convertToDatePickerFormat(
                          useSettingsStore.getState().dateFormat
                        )}
                        placeholderText={convertToPlaceholderFormat(
                          useSettingsStore.getState().dateFormat
                        )}
                        className="block w-full rounded-md border border-input bg-background px-3 py-2.5 pr-10 text-sm outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                        popperPlacement="bottom-start"
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 flex items-center pr-3 cal-icon"
                        onClick={() => datePickerRef.current?.setOpen(true)}
                      >
                        <Calendar className="h-4 w-4 text-gray-400" />
                      </button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Amount */}
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem className="overlay-block date-pikar">
                    <FormLabel className="overlay-label">
                      Amount <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="Enter amount"
                        disabled={autoFillRemaining}
                        onChange={e => {
                          const value = e.target.value.replace(/[£,\s,]/g, "");
                          if (value === "" || /^\d{0,7}(\.\d{0,2})?$/.test(value)) {
                            field.onChange(value);
                          }
                        }}
                        inputMode="decimal"
                        maxLength={10}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Payment Method */}
              <FormField
                control={form.control}
                name="payment_method"
                render={({ field }) => (
                  <FormItem className="overlay-block date-pikar">
                    <FormLabel className="overlay-label">Payment Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select payment method" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                        <SelectItem value="Cash">Cash</SelectItem>
                        <SelectItem value="Credit Card">Credit Card</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Payment Note */}
              <FormField
                control={form.control}
                name="payment_note"
                render={({ field }) => (
                  <FormItem className="overlay-block width-100">
                    <FormLabel className="overlay-label">Payment Note</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Add any notes here..."
                        rows={3}
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Summary */}
              <div className="pt-4 border-t mt-4 overlay-block width-100">
                <div className="">
                  <p className="text-sm text-slate-600">Remaining Balance</p>
                  <p className="text-xl font-semibold text-slate-900">
                    {formatCurrency(baseRemaining, currencySymbol)}
                  </p>
                </div>

                {amountStr && (
                  <div>
                    <p className="text-sm text-slate-600">Remaining After Payment</p>
                    <p className="text-md font-semibold text-blue-600">
                      {formatCurrency(remainingAfterPayment, currencySymbol)}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <DialogFooter />

            <Button
              type="submit"
              loading={form.formState.isSubmitting}
              disabled={form.formState.isSubmitting}
              className="w-full"
            >
              {payment ? "Update Payment" : "Record Payment"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
