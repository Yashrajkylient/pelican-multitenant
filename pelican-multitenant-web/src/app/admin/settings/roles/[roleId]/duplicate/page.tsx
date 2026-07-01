import RolesPanel from "@/components/settings/RolesPanel";

export default async function DuplicateRolePage({
  params,
}: {
  params: Promise<{ roleId: string }>;
}) {
  const { roleId } = await params;
  return <RolesPanel view="roleForm" roleFormMode="duplicate" roleId={roleId} />;
}
