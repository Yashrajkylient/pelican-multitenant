"use client";

import DataTable, { TableFilterProps } from "@/components/ui/DataTable";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Edit, Mail, MoreHorizontal, Phone, Trash } from "lucide-react";
import {
  createTenantUser,
  deleteTenantUser,
  getTenantUserById,
  getTenantUsers,
  updateTenantUser,
} from "@/services/tenantUserService";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import AddUsersForm from "@/components/users/AddUsersForm";
import { Badge } from "../../../components/ui/badge";
import { Button } from "@/components/ui/button";
import ConfirmationModal from "@/components/common/ConfirmationModal";
import MainLayout from "../../../components/layouts/MainLayout";
import { TenantUser } from "@/types/tenantUserTypes";
import { toast } from "@/hooks/use-toast";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import { getErrorMessage } from "@/lib/utils";

function UsersContent() {
  useRouter();

  type TenantUserRow = TenantUser & {
    company?: string;
    serviceType?: string;
    priority?: "low" | "medium" | "high" | "urgent" | string;
  };

  const [users, setUsers] = useState<TenantUserRow[]>([]);
  const [isLoading, setLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");

  const [statusFilter, setStatusFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);

  const [selectedUser, setSelectedUser] = useState<TenantUserRow | null>(null);
  const [showUserForm, setShowUserForm] = useState(false);
  const [currentFormMode, setCurrentFormMode] = useState<"add" | "edit">("add");

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState<TenantUserRow | null>(null);

  const [formKey, setFormKey] = useState(0);

  const [showLoaderonbtn, setShowLoaderonbtn] = useState(false);

  // fetching users by GetUser url
  const fetchUsers = useCallback(async () => {
    setLoading(true);

    try {
      // Map filters to query params
      const params: Record<string, unknown> = {
        page: currentPage,
        pageSize: 10,
        ...(debouncedSearchQuery && { search: debouncedSearchQuery }),
        ...(statusFilter && statusFilter !== "all" && { is_active: statusFilter }),
        ...(roleFilter && roleFilter !== "all" && { role: roleFilter }),
      };

      const data = await getTenantUsers(params);

      setUsers(data.data);
      setTotalPages(data.meta.total_pages);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Unable to fetch users."),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [currentPage, debouncedSearchQuery, statusFilter, roleFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, debouncedSearchQuery, roleFilter]);

  // Handle add new user
  const handleAddNew = () => {
    setCurrentFormMode("add");
    setSelectedUser(null);
    setFormKey(prevKey => prevKey + 1);
    setShowUserForm(true);
  };

  // Handle edit user with prefilled data
  const handleEdit = async (user: TenantUserRow) => {
    try {
      setLoading(true);

      // fetch user details from API
      if (user.id == null) {
        toast({
          title: "Error",
          description: "User id missing.",
          variant: "destructive",
        });
        return;
      }
      const data = await getTenantUserById(user.id);

      setSelectedUser(data.data as TenantUserRow);
      setCurrentFormMode("edit");
      setShowUserForm(true);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Unable to load user details."),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Handle opening delete confirmation modal
  const handleDelete = (user: TenantUserRow) => {
    setUserToDelete(user);
    setShowDeleteModal(true);
  };

  // Handle delete users
  const handleConfirmDelete = async () => {
    if (!userToDelete) return;

    try {
      setIsDeleting(true);

      if (userToDelete.id == null) throw new Error("User id missing");
      await deleteTenantUser(userToDelete.id);

      toast({
        title: "Deleted",
        description: `${userToDelete.name} has been deleted successfully.`,
        duration: 2000,
      });

      // Close modal and reset state
      setShowDeleteModal(false);
      setUserToDelete(null);

      if (users.length === 1 && currentPage > 1) {
        setCurrentPage(prev => prev - 1);
      } else {
        await fetchUsers();
      }
    } catch (error: unknown) {
      setLoading(false);
      toast({
        title: "Error",
        description: getErrorMessage(error, "Unable to delete user."),
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Handle closing delete modal
  const handleCloseDeleteModal = () => {
    setShowDeleteModal(false);
    setUserToDelete(null);
  };

  // Handle form submission
  const handleFormSubmit = async (data: TenantUserRow) => {
    setShowLoaderonbtn(true);
    setLoading(true);
    try {
      let response;
      if (currentFormMode === "add") {
        response = await createTenantUser(data);
      } else {
        response = await updateTenantUser(data.id!, data);
      }

      // Check for phone number already exists
      if (response?.success === false && response?.message) {
        toast({
          title: "Error",
          description: response.message,
          variant: "destructive",
        });

        return;
      }

      //  Success toast
      toast({
        title: currentFormMode === "add" ? "User Added successfully" : "Updated successfully",
        description:
          currentFormMode === "add"
            ? `${data.name} has been added successfully.`
            : `${data.name} has been updated.`,
        duration: 2000,
      });
      setShowLoaderonbtn(false);
      setShowUserForm(false);
      await fetchUsers();
    } catch (error: unknown) {
      // setLoading(false);
      toast({
        title: "Error",
        description: getErrorMessage(error, "Something went wrong while saving the user."),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setShowLoaderonbtn(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);

    return () => {
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const toTitleCase = (input?: string | null) => {
    if (typeof input !== "string" || !input) return "";
    return input
      .toLowerCase()
      .split(/[\s_]+/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  // User columns
  const userColumns = [
    {
      header: "Name",
      accessorKey: "name",
      sortable: true,
      cell: (users: TenantUserRow) => (
        <div className="flex flex-col font-sans">
          <div className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
            {users.name}
          </div>
          <div className="text-sm text-slate-500 dark:text-slate-400">
            {users.company && `${users.company} • `}
            {users.serviceType}
          </div>
        </div>
      ),
    },
    {
      header: "Contact",
      accessorKey: (users: TenantUserRow) => (
        <div className="flex flex-col gap-1 font-sans">
          {users.email && (
            <div className="flex items-center text-sm">
              <Mail className="h-3 w-3 mr-1 text-slate-400" />
              {users.email}
            </div>
          )}
          <div className="flex items-center text-sm">
            <Phone className="h-3 w-3 mr-1 text-slate-400" />
            {users.phone_number}
          </div>
        </div>
      ),
    },
    {
      header: "Role",
      accessorKey: "role",
      sortable: true,
      cell: (users: TenantUserRow) => (
        <div className="flex flex-col gap-1">
          <Badge
            variant={
              users.priority === "high"
                ? "destructive"
                : users.priority === "medium"
                  ? "default"
                  : "secondary"
            }
            className="text-xs w-fit"
          >
            {toTitleCase(users.role || "")}
          </Badge>
        </div>
      ),
    },
    {
      header: "Status",
      accessorKey: "is_active",
      cell: (users: TenantUserRow) => (
        <div className="flex flex-col gap-1">
          <Badge
            variant={
              users.is_active == true
                ? "destructive"
                : users.is_active === false
                  ? "default"
                  : "secondary"
            }
            className="text-xs w-fit"
          >
            {toTitleCase(users.is_active ? "active" : "inactive")}
          </Badge>
        </div>
      ),
    },
    {
      header: "Actions",
      accessorKey: "actions",
      cell: (user: TenantUserRow) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            {/* <DropdownMenuLabel>Actions</DropdownMenuLabel> */}

            {/* Edit User */}
            <DropdownMenuItem onClick={() => handleEdit(user)}>
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />

            {/* Delete User */}
            <DropdownMenuItem className="text-red-600" onClick={() => handleDelete(user)}>
              <Trash className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  const tableFilterProps: TableFilterProps = {
    pageTitleobj: {
      title: "User Management",
      actionLabel: "Add User",
      onAction: handleAddNew,
    },
    searchProps: {
      placeholder: "Search users...",
      value: searchQuery,
      // onChange: setSearchQuery,
      onChange: (value: string) => setSearchQuery(value),
    },
    filterProps: [
      {
        type: "select",
        placeholder: "Roles",
        label: "Roles",
        value: roleFilter,
        onChange: setRoleFilter,
        options: [
          { label: "Roles", value: "all" },
          { label: "Admin", value: "admin" },
          { label: "Sub Admin", value: "sub_admin" },
          { label: "Calling Staff", value: "calling_staff" },
          { label: "Operative", value: "operative" },
        ],
      },
      {
        type: "select",
        placeholder: " Status",
        label: "Status",
        value: statusFilter,
        onChange: setStatusFilter,
        options: [
          { label: "Status", value: "all" },
          { label: "Active", value: "true" },
          { label: "Inactive", value: "false" },
        ],
      },
    ],
    paginationProps: {
      currentPage: currentPage,
      totalPages: totalPages,
      setCurrentPage: setCurrentPage,
    },
  };

  return (
    <>
      <MainLayout>
        <DataTable
          columns={userColumns}
          data={users}
          emptyMessage="No user found"
          isLoading={isLoading}
          isSearch={true}
          tableFilterProps={tableFilterProps}
        />

        {/* Users Form */}
        {showUserForm && (
          <AddUsersForm
            key={selectedUser?.id || formKey}
            isOpen={showUserForm}
            onClose={() => setShowUserForm(false)}
            mode={currentFormMode}
            userData={selectedUser}
            loading={showLoaderonbtn}
            setUserData={setSelectedUser}
            onSubmit={handleFormSubmit}
          />
        )}

        {/* Delete Confirmation Modal */}
        <ConfirmationModal
          isOpen={showDeleteModal}
          onClose={handleCloseDeleteModal}
          onConfirm={handleConfirmDelete}
          title="Delete User"
          message={`Are you sure you want to delete ${userToDelete?.name} ?`}
          confirmText="Delete"
          cancelText="Cancel"
          isLoading={isDeleting}
        />
      </MainLayout>
    </>
  );
}

export default function UsersPage() {
  return (
    <PermissionGuardWrapper module="users" action="manage" skipPermissionCheck requireTenantAdmin>
      <UsersContent />
    </PermissionGuardWrapper>
  );
}
