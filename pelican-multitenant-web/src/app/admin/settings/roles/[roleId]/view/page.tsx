import RolesPanel from "@/components/settings/RolesPanel";

export default async function ViewRolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;
  return <RolesPanel view="roleForm" roleFormMode="view" roleId={roleId} />;
}
