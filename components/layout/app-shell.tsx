"use client";

import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { MessagesUnreadProvider } from "@/components/messages/messages-unread-provider";

/** Routes that render without the public navigation chrome. */
const BARE_ROUTES = ["/admin", "/login"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const isBare = BARE_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  if (isBare) return <>{children}</>;

  return (
    <MessagesUnreadProvider>
      <div className="min-h-dvh">
        <Sidebar />
        <div className="min-h-dvh md:pl-64">{children}</div>
        <BottomNav />
      </div>
    </MessagesUnreadProvider>
  );
}
