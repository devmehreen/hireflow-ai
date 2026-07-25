"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  BarChart3,
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronLeft,
  LayoutDashboard,
  LogOut,
  Settings,
  Shield,
  UserCircle,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import {
  hasPermission,
  ROLE_LABELS,
  type Permission,
} from "@/lib/auth/permissions";
import { cn, getInitials } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Jobs", href: "/jobs", icon: Briefcase, permission: "VIEW_JOBS" },
  {
    label: "Candidates",
    href: "/candidates",
    icon: UserCircle,
    permission: "VIEW_CANDIDATES",
  },
  {
    label: "Pipeline",
    href: "/pipeline",
    icon: Workflow,
    permission: "MANAGE_PIPELINE",
  },
  {
    label: "Interviews",
    href: "/calendar",
    icon: Calendar,
    permission: "SCHEDULE_INTERVIEWS",
  },
  {
    label: "Analytics",
    href: "/analytics",
    icon: BarChart3,
    permission: "VIEW_ANALYTICS",
  },
  { label: "Team", href: "/team", icon: Users, permission: "MANAGE_USERS" },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    permission: "MANAGE_SETTINGS",
  },
  {
    label: "Admin",
    href: "/admin",
    icon: Shield,
    permission: "VIEW_AUDIT_LOGS",
  },
];

interface SidebarProps {
  open?: boolean;
  collapsed?: boolean;
  onClose?: () => void;
  onToggleCollapse?: () => void;
}

export function Sidebar({
  open = false,
  collapsed = false,
  onClose,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const user = session?.user;
  const orgName = user?.organisationName ?? "Your organisation";

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (!item.permission) return true;
    if (!user?.role) return false;
    return hasPermission(user.role, item.permission);
  });

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 items-center justify-between px-4">
        <Logo
          href="/dashboard"
          size="md"
          variant="light"
          showText={!collapsed}
          className={cn(collapsed && "justify-center")}
          onClick={onClose}
        />
        <div className="flex items-center gap-1">
          {onToggleCollapse && (
            <Button
              variant="ghost"
              size="icon"
              className="hidden h-8 w-8 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground lg:inline-flex"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <ChevronLeft
                className={cn(
                  "h-4 w-4 transition-transform",
                  collapsed && "rotate-180"
                )}
              />
            </Button>
          )}
          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-sidebar-foreground/70 hover:bg-sidebar-accent lg:hidden"
              onClick={onClose}
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Organisation switcher */}
      {!collapsed && user && (
        <div className="px-3 pb-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-xl border border-sidebar-border bg-sidebar-accent/60 px-3 py-2.5 text-left transition-colors hover:bg-sidebar-accent"
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-sidebar-foreground/50">
                    Organisation
                  </p>
                  <p className="truncate text-sm font-medium">{orgName}</p>
                </div>
                <ChevronDown className="h-4 w-4 shrink-0 text-sidebar-foreground/50" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuLabel>Switch workspace</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="font-medium">{orgName}</DropdownMenuItem>
              <DropdownMenuItem disabled className="text-muted-foreground">
                Add organisation (coming soon)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      <Separator className="bg-sidebar-border" />

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {visibleItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              title={collapsed ? item.label : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                isActive
                  ? "bg-sidebar-accent text-sidebar-foreground shadow-sm"
                  : "text-sidebar-foreground/65 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                collapsed && "justify-center px-2"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  isActive
                    ? "text-emerald"
                    : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground/80"
                )}
              />
              {!collapsed && <span>{item.label}</span>}
              {isActive && !collapsed && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald" />
              )}
            </Link>
          );
        })}
      </nav>

      {user && (
        <>
          <Separator className="bg-sidebar-border" />
          <div className={cn("p-3", collapsed && "flex justify-center p-2")}>
            <div
              className={cn(
                "flex items-center gap-3 rounded-xl border border-sidebar-border bg-sidebar-accent/40 p-3",
                collapsed && "border-0 bg-transparent p-0"
              )}
            >
              <Avatar className="h-9 w-9 ring-2 ring-emerald/20">
                <AvatarFallback className="bg-emerald/15 text-xs font-semibold text-emerald">
                  {getInitials(user.firstName, user.lastName)}
                </AvatarFallback>
              </Avatar>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {user.firstName} {user.lastName}
                  </p>
                  <Badge
                    variant="secondary"
                    className="mt-1 border-0 bg-sidebar-accent text-[10px] font-normal text-sidebar-foreground/70"
                  >
                    {ROLE_LABELS[user.role]}
                  </Badge>
                </div>
              )}
            </div>
            {!collapsed && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2 w-full justify-start text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                onClick={() => signOut({ callbackUrl: "/login" })}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-charcoal/40 lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-sidebar-border transition-all duration-300 lg:static lg:translate-x-0",
          collapsed ? "w-[72px]" : "w-64",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
