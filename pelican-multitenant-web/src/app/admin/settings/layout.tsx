import MainLayout from "@/components/layouts/MainLayout";
import SettingsShell from "@/components/settings/SettingsLayout";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <MainLayout>
      <SettingsShell>{children}</SettingsShell>
    </MainLayout>
  );
}

