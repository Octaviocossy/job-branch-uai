import { AuthGuard } from "@/components/auth-guard";
import { MobileNav } from "@/components/mobile-nav";
import { RoutePermissionGuard } from "@/components/route-permission-guard";
import { Sidebar } from "@/components/sidebar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      {/* `dvh`, because `vh` hides the bottom under a phone's browser bar. */}
      <div className="flex h-dvh flex-col overflow-hidden bg-background md:flex-row">
        <MobileNav />
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-y-auto">
          <RoutePermissionGuard>{children}</RoutePermissionGuard>
        </main>
      </div>
    </AuthGuard>
  );
}
