"use client";

import { Archive, ArchiveRestore, Edit, Eye, MoreHorizontal } from "lucide-react";
import { Mail } from "lucide-react";
import DataTable, { TableFilterProps } from "@/components/ui/DataTable";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  getCustomerById,
  getCustomers,
  softDeleteCustomers,
  unarchiveCustomers,
  updateCustomer,
} from "@/services/customerService";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import CustomerDetailModal from "@/components/customers/customerDetailModal";
import CustomerForm from "@/components/customers/CustomerForm";
import Link from "next/link";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import StatusBadge from "@/components/ui/StatusBadge";
import { exportToCSV } from "@/services/commonService";
import { toast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/utils";
import { useCustomerStore } from "@/store/useCustomerStore";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useRouter } from "next/navigation";
import type { Customer } from "@/types/customerTypes";
import { useDashboardEmbedOptions } from "@/components/dashboard/DashboardEmbedContext";
import FullScreenLoader from "@/components/ui/FullScreenLoader";

type CustomerRow = Customer & { id: number; type?: string };

function CustomersContent(
  props: {
    hideHeader?: boolean;
    hideDelete?: boolean;
    onAddButtonClick?: (fn: () => void) => void;
  } = {}
) {
  const embed = useDashboardEmbedOptions();
  const hideHeader = props.hideHeader ?? embed?.hideHeader ?? false;
  const hideDelete = props.hideDelete ?? embed?.hideDelete ?? false;
  const onAddButtonClick = props.onAddButtonClick ?? embed?.onAddButtonClick;
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<CustomerRow | null>(null);
  const [currentFormMode, setCurrentFormMode] = useState<"add" | "edit">("add");
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRow | null>(null);
  const [detailCustomer, _setDetailCustomer] = useState<CustomerRow | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [allCustomers, setAllCustomers] = useState<CustomerRow[]>([]);
  const [isLoading, setLoading] = useState(false);
  const [isEditLoading, setIsEditLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [formKey, setFormKey] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [showUnarchiveModal, setShowUnarchiveModal] = useState(false);
  const [customerToUnarchive, setCustomerToUnarchive] = useState<CustomerRow | null>(null);
  const [isUnarchiving, setIsUnarchiving] = useState(false);
  const [isExport, setIsExport] = useState<boolean>(false);
  const { addCustomer } = useCustomerStore();
  const [sortConfig, setSortConfig] = useState<{
    key: string | null;
    direction: "asc" | "desc" | null;
  }>({
    key: null,
    direction: null,
  });

  const router = useRouter();
  const customerPermission = useModulePermissions("customers");
  const skipNext = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);

    return () => {
      clearTimeout(timer);
    };
  }, [searchQuery]);

  // Open form in add mode
  const handleAddNew = useCallback(() => {
    if (!customerPermission.canAdd) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to add customers.",
        variant: "destructive",
      });
      return;
    }
    setCurrentFormMode("add");
    setSelectedCustomer(null);
    setFormKey(prevKey => prevKey + 1);
    setShowCustomerForm(true);
  }, [customerPermission.canAdd]);

  // Expose handleAddNew to parent component if onAddButtonClick is provided
  useEffect(() => {
    if (onAddButtonClick) {
      onAddButtonClick(handleAddNew);
    }
  }, [onAddButtonClick, handleAddNew]);

  // Open form in edit mode with selected customer data
  const handleEdit = async (customer: CustomerRow) => {
    if (!customerPermission.canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit customers.",
        variant: "destructive",
      });
      return;
    }
    try {
      setIsEditLoading(true);

      const data = await getCustomerById(customer.id);

      setSelectedCustomer(data as CustomerRow);
      setCurrentFormMode("edit");
      setShowCustomerForm(true);
      setShowDetailModal(false);
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Unable to load customer details.");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsEditLoading(false);
    }
  };

  // Handle opening delete confirmation modal
  const handleDelete = (customer: CustomerRow) => {
    if (!customerPermission.canDelete) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to archive customers.",
        variant: "destructive",
      });
      return;
    }
    setCustomerToDelete(customer);
    setShowDeleteModal(true);
  };

  const handleUnarchive = (customer: CustomerRow) => {
    if (!customerPermission.canDelete) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to restore customers.",
        variant: "destructive",
      });
      return;
    }
    setCustomerToUnarchive(customer);
    setShowUnarchiveModal(true);
  };

  // Handle confirming delete
  const handleConfirmDelete = async () => {
    if (!customerToDelete) return;

    try {
      setIsDeleting(true);

      await softDeleteCustomers([customerToDelete.id]);

      toast({
        title: "Archived",
        description: `${customerToDelete.name} has been archived successfully.`,
        duration: 2000,
      });

      // Close modal and reset state
      setShowDeleteModal(false);
      setCustomerToDelete(null);

      // Adjust pagination if needed
      if (allCustomers.length === 1 && currentPage > 1) {
        setCurrentPage(currentPage - 1);
      } else {
        await fetchCustomers(); // refresh list
      }
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Unable to delete customer.");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmUnarchive = async () => {
    if (!customerToUnarchive) return;

    try {
      setIsUnarchiving(true);
      await unarchiveCustomers([customerToUnarchive.id]);

      toast({
        title: "Restored",
        description: `${customerToUnarchive.name} has been restored successfully.`,
        duration: 2000,
      });

      setShowUnarchiveModal(false);
      setCustomerToUnarchive(null);
      await fetchCustomers();
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Failed to restore customer.");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsUnarchiving(false);
    }
  };

  // Handle closing delete modal
  const handleCloseDeleteModal = () => {
    setShowDeleteModal(false);
    setCustomerToDelete(null);
  };

  const toTitleCase = (input?: string | null) => {
    if (typeof input !== "string" || !input) return "";
    return input
      .toLowerCase()
      .split(/[\s_]+/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const handleSort = (key: string) => {
    setSortConfig(prev => {
      if (prev.key === key) {
        return {
          key,
          direction: prev.direction === "asc" ? "desc" : "asc",
        };
      }
      return {
        key,
        direction: "asc",
      };
    });
    setCurrentPage(1);
  };

  // Lead columns this is for desktop view
  const desktopColumns = [
    //const customerColumns = [
    {
      header: "Company Name",
      accessorKey: "company",
      sortable: true,
      cell: (customer: CustomerRow) => (
        <div className="flex items-center max-w-[200px] whitespace-break-spaces break-all">
          <div>
            {customer.customer_type === "commercial" ? (
              <div className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
                {customer.company}
              </div>
            ) : (
              "N/A"
            )}
          </div>
        </div>
      ),
    },
    {
      header: "Customer Name",
      accessorKey: "name",
      sortable: true,
      cell: (customer: CustomerRow) => (
        <div className="flex flex-col max-w-[200px] truncate">
          <div className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
            {customer.name}
          </div>
        </div>
      ),
    },
    {
      header: "Email Address",
      accessorKey: "email",
      sortable: true,
      cell: (customer: CustomerRow) => (
        <div className="max-w-[220px] truncate" title={customer.email || ""}>
          <div className="text-slate-800 dark:text-slate-200 truncate">{customer.email}</div>
        </div>
      ),
    },

    {
      header: "Status",
      accessorKey: "status",
      sortable: true,
      cell: (customer: CustomerRow) => <StatusBadge status={customer.status || ""} />,
    },
    {
      header: "Customer Type",
      accessorKey: "customer_type",
      sortable: true,
      cell: (customer: CustomerRow) => (
        <div className="flex flex-wrap gap-1">
          {customer.customer_type ? toTitleCase(String(customer.customer_type)) : "N/A"}
        </div>
      ),
    },

    // {
    //   header: "Priority",
    //   accessorKey: "priority",
    //   sortable: true,
    //   cell: (customer: any) =>
    //     customer.priority ? <StatusBadge status={customer.priority} /> : "N/A",
    // },
    {
      header: "Actions",
      accessorKey: "actions",
      cell: (customer: CustomerRow) =>
        (() => {
          const canView = customerPermission.canView;
          const canEdit = customerPermission.canEdit && !customer.is_archived;
          const canDelete = customerPermission.canDelete && !customer.is_archived;
          const canUnarchive = customerPermission.canDelete && customer.is_archived;

          if (!canView && !canEdit && !canDelete && !canUnarchive) return null;

          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <span className="sr-only">Open menu</span>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end">
                {/* <DropdownMenuLabel>Actions</DropdownMenuLabel> */}

                {canView && (
                  <>
                    <DropdownMenuItem
                      onClick={() => router.push(`/admin/customers/${customer.id}`)}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                    {(canEdit || canDelete || canUnarchive) && <DropdownMenuSeparator />}
                  </>
                )}

                {canEdit && (
                  <>
                    <DropdownMenuItem onClick={() => handleEdit(customer)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    {(canDelete || canUnarchive) && <DropdownMenuSeparator />}
                  </>
                )}

                {canDelete && !hideDelete && (
                  <>
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => handleDelete(customer)}
                    >
                      <ArchiveRestore className="mr-2 h-4 w-4 rotate-180" />
                      Archive
                    </DropdownMenuItem>
                    {canUnarchive && <DropdownMenuSeparator />}
                  </>
                )}

                {canUnarchive && !hideDelete && (
                  <DropdownMenuItem onClick={() => handleUnarchive(customer)}>
                    <ArchiveRestore className="mr-2 h-4 w-4 rotate-180" />
                    Unarchive
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        })(),
    },
  ];
  // Lead columns this is for mobile view
  const mobileColumns = [
    {
      header: "Company Name",
      accessorKey: "company",
      sortable: true,
      cell: (customer: CustomerRow) =>
        customer.customer_type === "commercial" ? (
          <div className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
            {customer.company}
          </div>
        ) : (
          "N/A"
        ),
    },
    {
      header: "Customer",
      accessorKey: "name",
      sortable: true,
      cell: (customer: CustomerRow) => {
        const initials =
          customer?.name
            ?.trim()
            .split(" ")
            .filter(Boolean)
            .slice(0, 2)
            .map((w: string) => w[0].toUpperCase())
            .join("") || "--";

        const canView = customerPermission.canView;
        const canEdit = customerPermission.canEdit && !customer.is_archived;
        const canDelete = customerPermission.canDelete && !customer.is_archived;
        const canUnarchive = customerPermission.canDelete && customer.is_archived;

        if (!canView && !canEdit && !canDelete && !canUnarchive) return null;

        const hasRowActions =
          canView ||
          (canEdit &&
            !customer.is_archived &&
            !["converted", "lost"].includes(customer.status ?? "")) ||
          canDelete ||
          canUnarchive;

        return (
          <div className="flex items-center justify-between gap-3">
            {/* LEFT */}
            <div className="flex items-center gap-2 truncate">
              <span className="user-name">{initials}</span>
              <span className="font-medium truncate dark:text-slate-200 max-w-[200px]">
                {customer.name || "Unnamed"}
              </span>
            </div>

            {/* RIGHT */}
            {hasRowActions && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  {/* <DropdownMenuLabel>Actions</DropdownMenuLabel> */}

                  {canView && (
                    <DropdownMenuItem
                      onClick={() => router.push(`/admin/customers/${customer.id}`)}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                  )}

                  {canEdit && !customer.is_archived && (
                    <DropdownMenuItem onClick={() => handleEdit(customer)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                  )}

                  {canDelete && !customer.is_archived && !hideDelete && (
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => handleDelete(customer)}
                    >
                      <Archive className="mr-2 h-4 w-4" />
                      Archive
                    </DropdownMenuItem>
                  )}

                  {canUnarchive && !hideDelete && (
                    <DropdownMenuItem onClick={() => handleUnarchive(customer)}>
                      <ArchiveRestore className="mr-2 h-4 w-4 rotate-180" />
                      Unarchive
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        );
      },
    },

    {
      header: "Email",
      accessorKey: "email",
      sortable: true,
      cell: (customer: CustomerRow) => (
        <div
          className="flex items-center gap-1 text-sm truncate email"
          title={customer.email || ""}
        >
          <Mail className="h-4 w-4 text-gray-500 shrink-0" />
          <span className="truncate">{customer.email || "N/A"}</span>
        </div>
      ),
    },
    {
      header: "Customer Type",
      accessorKey: "customer_type",
      sortable: true,
      cell: (customer: CustomerRow) =>
        customer.customer_type ? toTitleCase(customer.customer_type) : "N/A",
    },
    {
      header: "Status / Priority",
      accessorKey: "status_priority",
      sortable: false,
      cell: (customer: CustomerRow) => (
        <div className="flex items-center gap-2 status-bag">
          {customer.status ? (
            <StatusBadge status={customer.status} />
          ) : (
            <span className="text-xs">N/A</span>
          )}

          {/* {customer.priority ? (
          <StatusBadge status={customer.priority} />
        ) : (
          <span className="text-xs">N/A</span>
        )} */}
        </div>
      ),
    },
  ];

  // Handle form submission
  const handleFormSubmit = async (data: unknown) => {
    if (
      (currentFormMode === "add" && !customerPermission.canAdd) ||
      (currentFormMode === "edit" && !customerPermission.canEdit)
    ) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to perform this action.",
        variant: "destructive",
      });
      return;
    }
    try {
      setIsSubmitting(true);
      const dataRec = data as { id?: number; first_name?: string } & Record<string, unknown>;

      if (currentFormMode === "add") {
        await addCustomer(data as unknown as Customer);
        toast({
          title: "Added successfully",
          description: `${dataRec.first_name ?? "Customer"} has been added.`,
          duration: 2000,
        });
      } else {
        await updateCustomer(dataRec.id ?? 0, dataRec as unknown as Customer);
        toast({
          title: "Updated successfully",
          description: `${dataRec.first_name ?? "Customer"} has been updated.`,
          duration: 2000,
        });
      }

      await fetchCustomers();
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Something went wrong while saving the customer.");
      const errRec = error as { existing_customer_id?: number };
      if (errRec?.existing_customer_id) {
        toast({
          title: "Duplicate Customer",
          description: (
            <span>
              {message}{" "}
              <Link
                href={`/admin/customers/${errRec.existing_customer_id}`}
                className="font-medium text-blue-600 hover:underline"
              >
                View Customer
              </Link>
            </span>
          ),
          variant: "destructive",
          duration: 10000,
        });
      } else {
        toast({
          title: "Error",
          description: message,
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
      setShowCustomerForm(false);
    }
  };

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);

      let statusParam: string | undefined;
      let isArchived: boolean | undefined;

      if (statusFilter === "archived") {
        isArchived = true;
        statusParam = undefined;
      } else if (statusFilter !== "all" && statusFilter !== "") {
        statusParam = statusFilter;
      }

      const typeParam = typeFilter !== "all" && typeFilter !== "" ? typeFilter : undefined;
      const priorityParam =
        priorityFilter !== "all" && priorityFilter !== "" ? priorityFilter : undefined;
      const params: Record<string, unknown> = {
        page: currentPage,
        search: debouncedSearchQuery,
        page_size: pageSize,
        status: statusParam,
        is_archived: isArchived,
        customer_type: typeParam,
        priority: priorityParam,
        sortBy: sortConfig.key ?? "",
        sortOrder: sortConfig.direction ?? "",
      };

      // If export — remove pagination + add extra param
      if (isExport) {
        delete params.page;
        delete params.pageSize;
        params.action = "export";
        await exportToCSV(params, "customers", "customers");
        setLoading(false);
        return;
      }
      const res = await getCustomers(params);
      setAllCustomers(res.data);
      setTotalPages(res.meta.total_pages);
      setTotalResults(res.meta.total ?? res.meta.total_records ?? 0);
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Failed to fetch customers.");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [
    currentPage,
    debouncedSearchQuery,
    pageSize,
    statusFilter,
    typeFilter,
    priorityFilter,
    sortConfig,
    isExport,
  ]);

  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }

    if (isExport) {
      fetchCustomers().finally(() => {
        skipNext.current = true; // 👈 avoid re-fetch
        setIsExport(false);
      });
      return;
    }
    fetchCustomers();
  }, [fetchCustomers, isExport]);

  useEffect(() => {
    setCurrentPage(1); // Reset to page 1 when page size changes
  }, [debouncedSearchQuery, statusFilter, typeFilter, pageSize]);

  const resetFilters = () => {
    setSearchQuery("");
    setTypeFilter("all");
    setPriorityFilter("all");
    setStatusFilter("all");
  };

  const tableFilterProps: TableFilterProps = {
    pageTitleobj: hideHeader
      ? null
      : {
          title: "Customers",
          actionLabel: customerPermission.canAdd ? "Add Customer" : undefined,
          onAction: customerPermission.canAdd ? handleAddNew : undefined,
          onResetFilters: resetFilters,
        },
    onResetFilters: hideHeader ? resetFilters : undefined,
    searchProps: {
      placeholder: "Search Customers...",
      value: searchQuery,
      onChange: setSearchQuery,
    },
    filterProps: [
      {
        type: "select",
        placeholder: "All Status",
        label: "Status",
        value: statusFilter,
        onChange: setStatusFilter,
        options: [
          { label: "All Status", value: "all" },
          { label: "Active", value: "active" },
          { label: "Inactive", value: "inactive" },
          { label: "Archived", value: "archived" },
        ],
      },
      {
        type: "select",
        placeholder: "All Types",
        label: "Customer Types",
        value: typeFilter,
        onChange: setTypeFilter,
        options: [
          { label: "All Types", value: "all" },
          { label: "Commercial", value: "commercial" },
          { label: "Residential", value: "residential" },
        ],
      },
      // {
      //   type: "select",
      //   placeholder: "All Priorities",
      //   label: "Priority",
      //   value: priorityFilter,
      //   onChange: setPriorityFilter,
      //   options: [
      //     { label: "All Priority", value: "all" },
      //     { label: "Low", value: "low" },
      //     { label: "Medium", value: "medium" },
      //     { label: "High", value: "high" },
      //     { label: "Urgent", value: "urgent" },
      //     { label: "No Priority", value: "no" },
      //   ],
      // },
    ],
    paginationProps: {
      currentPage: currentPage,
      totalPages: totalPages,
      setCurrentPage: setCurrentPage,
      pageSize,
      setPageSize,
      pageSizeOptions: [10, 25, 50, 100],
      totalResults,
    },
    onExport: () => setIsExport(true),
  };

  const content = (
    <>
      <FullScreenLoader isLoading={isEditLoading} />
      {/* <DataTable
        columns={customerColumns}
        data={allCustomers}
        // actions={customerActions}
        emptyMessage="No customers found"
        tableFilterProps={tableFilterProps}
        isLoading={isLoading}
        isSearch={true}
        onRowClick={
          customerPermission.canView
            ? item => router.push(`/admin/customers/${item.id}`)
            : undefined
        }
        sortConfig={sortConfig}
        onSort={handleSort}
      /> */}

      <div className="hidden lg:block">
        <DataTable
          columns={desktopColumns}
          data={allCustomers}
          emptyMessage="No customers found"
          tableFilterProps={tableFilterProps}
          isLoading={isLoading}
          isSearch={true}
          onRowClick={
            customerPermission.canView
              ? item => router.push(`/admin/customers/${item.id}`)
              : undefined
          }
          sortConfig={sortConfig}
          onSort={handleSort}
        />
      </div>

      {/* Mobile Table */}
      <div className="block lg:hidden">
        <DataTable
          columns={mobileColumns}
          data={allCustomers}
          emptyMessage="No customers found"
          tableFilterProps={tableFilterProps}
          isLoading={isLoading}
          isSearch={true}
          onRowClick={
            customerPermission.canView
              ? item => router.push(`/admin/customers/${item.id}`)
              : undefined
          }
        />
      </div>

      {/* Customer/Lead Form */}
      {showCustomerForm &&
        ((currentFormMode === "add" && customerPermission.canAdd) ||
          (currentFormMode === "edit" && customerPermission.canEdit)) && (
          <CustomerForm
            key={selectedCustomer?.id || formKey}
            isOpen={showCustomerForm}
            onClose={() => setShowCustomerForm(false)}
            mode={currentFormMode}
            customerData={selectedCustomer}
            onSubmit={handleFormSubmit}
            isSubmitting={isSubmitting}
          />
        )}

      {/* Customer Detail Modal */}
      {showDetailModal && (
        <CustomerDetailModal
          isOpen={showDetailModal}
          onClose={() => setShowDetailModal(false)}
          customer={detailCustomer}
        />
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={showDeleteModal}
        onClose={handleCloseDeleteModal}
        onConfirm={handleConfirmDelete}
        title="Archive Customer"
        message={`Are you sure you want to archive ${customerToDelete?.name}?`}
        confirmText="Archive"
        cancelText="Cancel"
        isLoading={isDeleting}
      />

      <ConfirmationModal
        isOpen={showUnarchiveModal}
        onClose={() => {
          setShowUnarchiveModal(false);
          setCustomerToUnarchive(null);
        }}
        onConfirm={handleConfirmUnarchive}
        title="Restore Customer"
        message={`Are you sure you want to restore ${customerToUnarchive?.name}?`}
        confirmText="Restore"
        cancelText="Cancel"
        isLoading={isUnarchiving}
      />
    </>
  );

  return hideHeader ? content : <MainLayout>{content}</MainLayout>;
}

export default function Customers() {
  return (
    <PermissionGuardWrapper module="customers" action="view">
      <CustomersContent />
    </PermissionGuardWrapper>
  );
}
