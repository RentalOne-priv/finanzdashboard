"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote,
  CalendarClock,
  LayoutDashboard,
  LogOut,
  Receipt,
  Settings,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { logout } from "@/server/auth-actions";

const dataPages = [
  { title: "Kontostand (Ist)", href: "/kontostand", icon: Wallet },
  { title: "Fixkosten", href: "/fixkosten", icon: Receipt },
  { title: "Variable Kosten", href: "/variable-kosten", icon: Banknote },
  { title: "Einnahmen", href: "/einnahmen", icon: TrendingUp },
  { title: "Terminierte Zahlungen", href: "/zahlungen", icon: CalendarClock },
  { title: "Budgets", href: "/budgets", icon: Target },
];

interface AppSidebarProps {
  userName: string | null;
  userEmail: string | null;
}

export function AppSidebar({ userName, userEmail }: AppSidebarProps) {
  const pathname = usePathname();

  return (
    <Sidebar>
      <SidebarHeader className="px-4 py-3">
        <Link href="/" className="flex flex-col">
          <span className="text-base font-semibold">RentalOne</span>
          <span className="text-xs text-muted-foreground">Liquiditätsplanung</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton isActive={pathname === "/"} render={<Link href="/" />}>
                  <LayoutDashboard />
                  <span>Dashboard</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Daten erfassen</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {dataPages.map((page) => (
                <SidebarMenuItem key={page.href}>
                  <SidebarMenuButton
                    isActive={pathname.startsWith(page.href)}
                    render={<Link href={page.href} />}
                  >
                    <page.icon />
                    <span>{page.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Konfiguration</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={pathname.startsWith("/einstellungen")}
                  render={<Link href="/einstellungen" />}
                >
                  <Settings />
                  <span>Einstellungen</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{userName ?? "Angemeldet"}</p>
            {userEmail && <p className="truncate text-xs text-muted-foreground">{userEmail}</p>}
          </div>
          <form action={logout}>
            <Button type="submit" variant="ghost" size="icon" aria-label="Abmelden" title="Abmelden">
              <LogOut className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
