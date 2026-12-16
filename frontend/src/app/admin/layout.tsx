import { requireSession } from '@/lib/require-session'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from './_sections/app-sidebar'
import { SiteHeader } from './_sections/site-header'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession()

  const user = {
    name: session.user.name ?? 'Admin',
    email: session.user.email ?? '',
    role: session.user.role ?? 'STAFF',
  }

  return (
    <SidebarProvider
      style={
        {
          '--sidebar-width': 'calc(var(--spacing) * 72)',
          '--header-height': 'calc(var(--spacing) * 12)',
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" user={user} />
      <SidebarInset>
        <SiteHeader />
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
              {children}
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
