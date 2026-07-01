import UsersPanel from "@/components/settings/UsersPanel";

export default async function ViewUserPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return <UsersPanel view="addUser" userId={userId} userFormMode="view" />;
}
