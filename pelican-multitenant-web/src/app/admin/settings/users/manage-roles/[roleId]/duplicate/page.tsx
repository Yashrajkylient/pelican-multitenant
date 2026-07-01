import UsersPanel from "@/components/settings/UsersPanel";

export default async function DuplicateRolePage({
  params,
}: {
  params: Promise<{ roleId: string }>;
}) {
  const { roleId } = await params;
  return <UsersPanel view="roleForm" roleFormMode="duplicate" roleId={roleId} />;
}
