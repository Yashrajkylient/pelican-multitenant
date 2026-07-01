import RolesPanel from "@/components/settings/RolesPanel";

export default async function EditRolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;
  return <RolesPanel view="roleForm" roleFormMode="edit" roleId={roleId} />;
}
