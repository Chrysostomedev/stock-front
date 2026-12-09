"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppLayout from "@/components/layouts/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { useDashboardShop } from "@/contexts/DashboardShopContext";
import ShopService, { Shop } from "@/services/shop.service";
import { HrEmployeesTab } from "@/components/hr/HrEmployeesTab";
import { HrQrAttendanceTab } from "@/components/hr/HrQrAttendanceTab";
import { HrAttendanceSheetTab } from "@/components/hr/HrAttendanceSheetTab";
import { HrLeavesAdvancesTab } from "@/components/hr/HrLeavesAdvancesTab";
import { HrPerformanceTab } from "@/components/hr/HrPerformanceTab";
import { HrPayrollTab } from "@/components/hr/HrPayrollTab";
import HrDiscountAuditTab from "@/components/hr/HrDiscountAuditTab";
import {
  Users,
  QrCode,
  Clock,
  CalendarDays,
  Award,
  FileText,
  Store,
  ShieldAlert,
  UserCheck,
  Percent,
} from "lucide-react";

type HrAdminTab =
  | "employees"
  | "qr"
  | "attendance"
  | "leaves"
  | "performance"
  | "discountAudit"
  | "payroll";

export default function HrAdminPage() {
  const { user } = useAuth();
  const {
    shopId: dashboardShopId,
    currentShop,
    fullShops,
    setActiveShopId,
  } = useDashboardShop();

  const [shops, setShops] = useState<Shop[]>([]);
  const [localShopId, setLocalShopId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<HrAdminTab>("employees");

  const isAdmin =
    user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isManager = user?.role === "MANAGER";
  const canAccessAdminHr = isAdmin || isManager;

  useEffect(() => {
    if (fullShops && fullShops.length > 0) {
      setShops(fullShops);
      return;
    }
    let cancelled = false;
    ShopService.getAll()
      .then((res) => {
        if (cancelled) return;
        const list: Shop[] = Array.isArray(res) ? res : res?.data || [];
        if (list.length > 0) setShops(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [fullShops]);

  const activeShopId = useMemo(
    () =>
      localShopId ||
      dashboardShopId ||
      currentShop?.id ||
      user?.shopId ||
      shops[0]?.id ||
      "",
    [localShopId, dashboardShopId, currentShop?.id, user?.shopId, shops]
  );

  const activeShopName = useMemo(() => {
    const found = shops.find((s) => s.id === activeShopId);
    return found?.name || currentShop?.name || "Boutique";
  }, [shops, activeShopId, currentShop?.name]);

  const tabs: {
    id: HrAdminTab;
    label: string;
    Icon: React.FC<{ className?: string }>;
    adminOnly?: boolean;
  }[] = [
    { id: "employees", label: "Équipe", Icon: Users },
    { id: "qr", label: "QR & Borne", Icon: QrCode },
    { id: "attendance", label: "Présences & Anomalies", Icon: Clock },
    { id: "leaves", label: "Congés & Avances", Icon: CalendarDays },
    { id: "performance", label: "Performance", Icon: Award },
    { id: "discountAudit", label: "Audit des Remises", Icon: Percent },
    { id: "payroll", label: "Paie & Bulletins", Icon: FileText, adminOnly: true },
  ];

  const visibleTabs = tabs.filter((t) => !t.adminOnly || isAdmin);

  if (user && !canAccessAdminHr) {
    return (
      <AppLayout
        title="Accès réservé"
        subtitle="Espace Administration RH"
      >
        <div className="max-w-lg mx-auto my-12 rounded-2xl border border-border bg-card p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950 text-secondary flex items-center justify-center mx-auto">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-black text-foreground">
            Espace réservé aux Administrateurs et Managers
          </h2>
          <p className="text-xs text-muted-foreground">
            Vous pouvez pointer votre présence, demander des congés/avances et consulter vos bulletins depuis votre espace personnel.
          </p>
          <Link
            href="/hr/me"
            className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90"
          >
            <UserCheck className="h-4 w-4" />
            Aller vers Mon Pointage &amp; RH
          </Link>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout
      title="Administration RH & Paie"
      subtitle={`Boutique : ${activeShopName} · Personnel, Pointage QR/GPS, Congés, Performance & Paie`}
      rightElement={
        <div className="flex items-center gap-2">
          {shops.length > 1 && (
            <div className="hidden sm:flex relative items-center">
              <Store className="h-3.5 w-3.5 text-primary absolute left-3 pointer-events-none" />
              <select
                value={activeShopId}
                onChange={(e) => {
                  setLocalShopId(e.target.value);
                  setActiveShopId(e.target.value);
                }}
                className="h-9 pl-8 pr-3 rounded-xl border border-border bg-card text-xs font-bold text-foreground cursor-pointer max-w-[180px] truncate"
                aria-label="Sélectionner la boutique RH"
              >
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Link
            href="/hr/me"
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-border bg-card hover:bg-muted text-xs font-bold text-foreground shrink-0"
          >
            <QrCode className="h-3.5 w-3.5 text-primary" />
            <span className="hidden sm:inline">Mon Pointage</span>
          </Link>
        </div>
      }
    >
      <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5 pb-24 md:pb-12">
        {/* Sélecteur de boutique pleine largeur sur mobile si multi-boutiques */}
        {shops.length > 1 && (
          <div className="sm:hidden relative flex items-center">
            <Store className="h-4 w-4 text-primary absolute left-3.5 pointer-events-none" />
            <select
              value={activeShopId}
              onChange={(e) => {
                setLocalShopId(e.target.value);
                setActiveShopId(e.target.value);
              }}
              className="w-full h-11 pl-10 pr-3 rounded-xl border border-border bg-card text-sm font-bold text-foreground cursor-pointer"
              aria-label="Sélectionner la boutique RH"
            >
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Navigation par onglets (pilules tactiles sur mobile/tablette, barre propre sur desktop) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 -mx-1 px-1">
          {visibleTabs.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 h-10 sm:h-11 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 border ${
                  active
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-card text-zinc-600 dark:text-zinc-300 border-border hover:border-primary/40"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </div>

        {!activeShopId ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            Veuillez sélectionner une boutique pour accéder à la gestion RH.
          </div>
        ) : (
          <>
            {activeTab === "employees" && (
              <HrEmployeesTab shopId={activeShopId} isAdmin={isAdmin} />
            )}
            {activeTab === "qr" && (
              <HrQrAttendanceTab
                shopId={activeShopId}
                shopName={activeShopName}
              />
            )}
            {activeTab === "attendance" && (
              <HrAttendanceSheetTab shopId={activeShopId} />
            )}
            {activeTab === "leaves" && (
              <HrLeavesAdvancesTab shopId={activeShopId} isAdmin={isAdmin} />
            )}
            {activeTab === "performance" && (
              <HrPerformanceTab shopId={activeShopId} />
            )}
            {activeTab === "discountAudit" && (
              <HrDiscountAuditTab shopId={activeShopId} />
            )}
            {activeTab === "payroll" && isAdmin && (
              <HrPayrollTab shopId={activeShopId} />
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
