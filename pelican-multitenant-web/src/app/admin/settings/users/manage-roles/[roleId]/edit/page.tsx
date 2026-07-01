import UsersPanel from "@/components/settings/UsersPanel";

export default async function EditRolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;
  return <UsersPanel view="roleForm" roleFormMode="edit" roleId={roleId} />;
}
