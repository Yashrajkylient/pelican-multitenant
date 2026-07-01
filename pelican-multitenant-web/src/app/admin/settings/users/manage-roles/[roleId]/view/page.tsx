import UsersPanel from "@/components/settings/UsersPanel";

export default async function ViewRolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;
  return <UsersPanel view="roleForm" roleFormMode="view" roleId={roleId} />;
}
