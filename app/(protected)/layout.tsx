"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getUser, syncUserWithServer } from "../lib/auth";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const local = getUser();

    if (local) {
      if (local.role !== "patient") {
        router.replace("/doctor/dashboard");
        return;
      }
      // Render immediately for fast navigation, verify session cookie in background
      setLoading(false);
    }

    syncUserWithServer().then((serverUser) => {
      if (!active) return;
      const user = serverUser;
      if (!user) {
        router.replace("/login");
      } else if (user.role !== "patient") {
        router.replace("/doctor/dashboard");
      } else {
        setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-page)] flex items-center justify-center">
        <div className="text-xl font-display text-[var(--text-2)]">Loading workspace...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <Sidebar />
      <div className="md:ml-[64px] lg:ml-[260px] flex flex-col min-h-screen">
        <Topbar />
        <main className="flex-1 p-6 md:p-8 relative z-10">{children}</main>
      </div>
    </div>
  );
}
