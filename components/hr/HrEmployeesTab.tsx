"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Plus,
  Search,
  Edit2,
  Smartphone,
  RotateCcw,
  Clock,
  Loader2,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { useToast } from "@/contexts/ToastContext";
import HrService from "@/services/hr.service";
import {
  ContractType,
  CreateEmployeeDto,
  HrEmployee,
  HrPaymentMethod,
} from "@/types/hr.types";
import {
  CONTRACT_LABELS,
  fmtXof,
  getApiErrorMessage,
  PAYMENT_METHOD_LABELS,
  WORK_DAYS_OPTIONS,
} from "./hr-ui-helpers";

interface HrEmployeesTabProps {
  shopId: string;
  isAdmin: boolean;
}

export function HrEmployeesTab({ shopId, isAdmin }: HrEmployeesTabProps) {
  const { showToast } = useToast();
  const [employees, setEmployees] = useState<HrEmployee[]>([]);
  const [unlinkedUsers, setUnlinkedUsers] = useState<
    Array<{
      id: string;
      name: string;
      email?: string | null;
      phone?: string | null;
      role?: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [syncingUsers, setSyncingUsers] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ACTIVE");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<HrEmployee | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resettingId, setResettingId] = useState<string | null>(null);

  const [form, setForm] = useState<CreateEmployeeDto>({
    shopId,
    userId: "",
    fullName: "",
    phone: "",
    email: "",
    jobTitle: "",
    contractType: "CDI",
    hireDate: new Date().toISOString().split("T")[0],
    baseSalary: 150000,
    transportAllowance: 25000,
    housingAllowance: 0,
    paymentMethod: "CASH",
    paymentAccount: "",
    workDays: [1, 2, 3, 4, 5, 6],
    shiftStart: "08:00",
    shiftEnd: "18:00",
    lateToleranceMinutes: 10,
    salesTarget: 0,
  });

  const loadData = useCallback(async () => {
    if (!shopId) return;
    setLoading(true);
    try {
      const [empList, unlinkedList] = await Promise.all([
        HrService.getEmployees({
          shopId,
          status: statusFilter || undefined,
        }),
        HrService.getUnlinkedUsers(shopId).catch(() => []),
      ]);
      setEmployees(empList);
      setUnlinkedUsers(unlinkedList);
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible de charger la liste du personnel."),
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [shopId, statusFilter, showToast]);

  const handleSyncFromUsers = async () => {
    if (!shopId) return;
    setSyncingUsers(true);
    try {
      const res = await HrService.syncFromUsers({
        shopId,
        defaultBaseSalary: 0,
      });
      showToast(
        res?.message || "Utilisateurs existants importés avec succès.",
        "success"
      );
      await loadData();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(
          err,
          "Impossible d'importer les utilisateurs existants."
        ),
        "error"
      );
    } finally {
      setSyncingUsers(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        (e.jobTitle && e.jobTitle.toLowerCase().includes(q)) ||
        (e.phone && e.phone.includes(q)) ||
        (e.email && e.email.toLowerCase().includes(q))
    );
  }, [employees, search]);

  const openCreate = () => {
    setEditing(null);
    void HrService.getUnlinkedUsers(shopId)
      .then((list) => setUnlinkedUsers(list))
      .catch(() => {});
    setForm({
      shopId,
      userId: "",
      fullName: "",
      phone: "",
      email: "",
      jobTitle: "",
      contractType: "CDI",
      hireDate: new Date().toISOString().split("T")[0],
      baseSalary: 150000,
      transportAllowance: 25000,
      housingAllowance: 0,
      paymentMethod: "CASH",
      paymentAccount: "",
      workDays: [1, 2, 3, 4, 5, 6],
      shiftStart: "08:00",
      shiftEnd: "18:00",
      lateToleranceMinutes: 10,
      salesTarget: 0,
    });
    setIsModalOpen(true);
  };

  const openEdit = (emp: HrEmployee) => {
    setEditing(emp);
    setForm({
      shopId: emp.shopId || shopId,
      userId: emp.userId || "",
      fullName: emp.fullName,
      phone: emp.phone || "",
      email: emp.email || "",
      jobTitle: emp.jobTitle || "",
      contractType: emp.contractType || "CDI",
      hireDate: emp.hireDate ? String(emp.hireDate).split("T")[0] : "",
      baseSalary: Number(emp.baseSalary || 0),
      transportAllowance: Number(emp.transportAllowance || 0),
      housingAllowance: Number(emp.housingAllowance || 0),
      paymentMethod: emp.paymentMethod || "CASH",
      paymentAccount: emp.paymentAccount || "",
      workDays: emp.workDays?.length ? emp.workDays : [1, 2, 3, 4, 5, 6],
      shiftStart: emp.shiftStart || "08:00",
      shiftEnd: emp.shiftEnd || "18:00",
      lateToleranceMinutes: Number(emp.lateToleranceMinutes ?? 10),
      salesTarget: Number(emp.salesTarget || 0),
    });
    setIsModalOpen(true);
  };

  const toggleWorkDay = (day: number) => {
    const cur = form.workDays || [];
    const next = cur.includes(day)
      ? cur.filter((d) => d !== day)
      : [...cur, day];
    setForm({ ...form, workDays: next });
  };

  const handleLinkUserChange = (userId: string) => {
    const found = unlinkedUsers.find((u) => u.id === userId);
    setForm((prev) => ({
      ...prev,
      userId,
      ...(found
        ? {
            fullName: found.name || prev.fullName,
            phone: found.phone || "",
            email: found.email || "",
          }
        : {}),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      showToast("Le nom complet est obligatoire.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const payload: CreateEmployeeDto = {
        ...form,
        shopId,
        userId: form.userId || undefined,
        phone: form.phone?.trim() || undefined,
        email: form.email?.trim() || undefined,
        jobTitle: form.jobTitle?.trim() || undefined,
        paymentAccount: form.paymentAccount?.trim() || undefined,
        hireDate: form.hireDate || undefined,
        baseSalary: Number(form.baseSalary || 0),
        transportAllowance: Number(form.transportAllowance || 0),
        housingAllowance: Number(form.housingAllowance || 0),
        lateToleranceMinutes: Number(form.lateToleranceMinutes ?? 10),
        salesTarget: form.salesTarget ? Number(form.salesTarget) : undefined,
      };

      if (editing) {
        await HrService.updateEmployee(editing.id, payload);
        showToast(`Fiche de ${form.fullName} mise à jour.`, "success");
      } else {
        await HrService.createEmployee(payload);
        showToast(`Employé ${form.fullName} ajouté à l'équipe.`, "success");
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Erreur lors de l'enregistrement de la fiche employé."),
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetDevice = async (emp: HrEmployee) => {
    setResettingId(emp.id);
    try {
      await HrService.updateEmployee(emp.id, { boundDeviceId: null });
      showToast(
        `Appareil lié réinitialisé pour ${emp.fullName}. Il pourra pointer depuis son nouveau téléphone.`,
        "success"
      );
      await loadData();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible de réinitialiser l'appareil lié."),
        "error"
      );
    } finally {
      setResettingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un employé, poste, téléphone..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-input bg-background text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-input bg-background text-xs font-bold"
          >
            <option value="ACTIVE">Actifs</option>
            <option value="">Tous les statuts</option>
            <option value="INACTIVE">Inactifs</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="h-10 px-3 rounded-xl border border-border bg-card text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualiser
          </button>
          <Button
            type="button"
            variant="outline"
            className="h-10 text-xs font-bold"
            loading={syncingUsers}
            onClick={handleSyncFromUsers}
          >
            <UserPlus className="h-4 w-4 mr-1.5 text-primary" />
            Importer les utilisateurs existants
          </Button>
          <Button variant="primary" className="h-10 text-xs font-bold" onClick={openCreate}>
            <Plus className="h-4 w-4 mr-1.5" />
            Nouvel Employé
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Chargement de l&apos;équipe...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center space-y-2">
          <Users className="h-9 w-9 mx-auto text-zinc-300 dark:text-zinc-600" />
          <p className="text-sm font-bold text-foreground">Aucun employé enregistré</p>
          <p className="text-xs text-muted-foreground">
            Créez les fiches de votre équipe pour activer le pointage, la performance et la paie.
          </p>
        </div>
      ) : (
        <>
          {/* Vue Desktop (lg+) : Tableau */}
          <div className="hidden lg:block rounded-2xl border border-border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="py-3 px-4 font-bold">Employé &amp; Poste</th>
                    <th className="py-3 px-4 font-bold">Contrat</th>
                    {isAdmin && <th className="py-3 px-4 text-right font-bold">Salaire Brut</th>}
                    <th className="py-3 px-4 font-bold">Horaires</th>
                    <th className="py-3 px-4 font-bold">Appareil lié</th>
                    <th className="py-3 px-4 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((emp) => {
                    const gross =
                      Number(emp.baseSalary || 0) +
                      Number(emp.transportAllowance || 0) +
                      Number(emp.housingAllowance || 0);
                    return (
                      <tr key={emp.id} className="hover:bg-muted/20">
                        <td className="py-3.5 px-4">
                          <p className="font-black text-foreground">{emp.fullName}</p>
                          <p className="text-xs text-muted-foreground">
                            {emp.jobTitle || "Collaborateur"} · {emp.phone || emp.email || "—"}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 text-[11px] font-bold">
                            {CONTRACT_LABELS[emp.contractType] || emp.contractType}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="py-3.5 px-4 text-right font-black text-foreground whitespace-nowrap">
                            {fmtXof(gross)}
                          </td>
                        )}
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs font-semibold text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-primary" />
                            {emp.shiftStart} – {emp.shiftEnd}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {emp.boundDeviceId ? (
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                                <Smartphone className="h-3 w-3" />
                                Lié
                              </span>
                              <button
                                type="button"
                                disabled={resettingId === emp.id}
                                onClick={() => handleResetDevice(emp)}
                                title="Réinitialiser l'appareil lié (changement de téléphone)"
                                className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-secondary hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                              >
                                <RotateCcw
                                  className={`h-3.5 w-3.5 ${
                                    resettingId === emp.id ? "animate-spin" : ""
                                  }`}
                                />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground italic">Non lié</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openEdit(emp)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border hover:border-primary text-xs font-bold text-foreground cursor-pointer"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            Modifier
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Vue Mobile & Tablette (< lg) : Cartes tactiles */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-3">
            {filtered.map((emp) => {
              const gross =
                Number(emp.baseSalary || 0) +
                Number(emp.transportAllowance || 0) +
                Number(emp.housingAllowance || 0);
              return (
                <div
                  key={emp.id}
                  className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm flex flex-col justify-between"
                >
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 font-black text-sm flex items-center justify-center shrink-0">
                          {emp.fullName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-black text-sm text-foreground truncate">
                            {emp.fullName}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {emp.jobTitle || "Collaborateur"}
                          </p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 text-[10px] font-bold shrink-0">
                        {CONTRACT_LABELS[emp.contractType] || emp.contractType}
                      </span>
                    </div>

                    <div className="text-xs text-muted-foreground space-y-0.5">
                      {emp.phone && <p>Tél : <strong className="text-foreground">{emp.phone}</strong></p>}
                      {emp.email && <p className="truncate">Email : <strong className="text-foreground">{emp.email}</strong></p>}
                    </div>

                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-muted/40 border border-border text-xs">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                          Horaires
                        </span>
                        <span className="font-bold text-foreground inline-flex items-center gap-1 mt-0.5">
                          <Clock className="h-3.5 w-3.5 text-primary" />
                          {emp.shiftStart} – {emp.shiftEnd}
                        </span>
                      </div>
                      {isAdmin ? (
                        <div>
                          <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                            Salaire Brut
                          </span>
                          <span className="font-black text-primary dark:text-blue-300 block mt-0.5">
                            {fmtXof(gross)}
                          </span>
                        </div>
                      ) : (
                        <div>
                          <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                            Appareil
                          </span>
                          <span className="font-bold text-foreground block mt-0.5">
                            {emp.boundDeviceId ? "Lié" : "Non lié"}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-3.5 py-2.5 bg-muted/30 border-t border-border flex items-center justify-between gap-2">
                    {emp.boundDeviceId ? (
                      <button
                        type="button"
                        disabled={resettingId === emp.id}
                        onClick={() => handleResetDevice(emp)}
                        className="h-9 px-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50/60 dark:bg-red-950/30 text-secondary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw
                          className={`h-3.5 w-3.5 ${
                            resettingId === emp.id ? "animate-spin" : ""
                          }`}
                        />
                        Réinit. appareil
                      </button>
                    ) : (
                      <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                        <Smartphone className="h-3.5 w-3.5" />
                        Aucun appareil lié
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(emp)}
                      className="h-9 px-3.5 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      Modifier
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Modale Création / Édition Employé */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? `Modifier — ${editing.fullName}` : "Nouvelle fiche employé"}
        size="xl"
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-3.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-primary">
              1. Identité &amp; Compte
            </h4>
            <div className="space-y-1.5">
              <label className="text-xs font-bold block">
                Lier un compte utilisateur existant
              </label>
              <select
                value={form.userId || ""}
                onChange={(e) => handleLinkUserChange(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
              >
                <option value="">— Employé autonome (sans compte app) —</option>
                {editing?.user &&
                  !unlinkedUsers.some((u) => u.id === editing.user!.id) && (
                    <option value={editing.user.id}>
                      {editing.user.name} ({editing.user.role || "Compte lié"})
                    </option>
                  )}
                {unlinkedUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} {u.role ? `(${u.role})` : ""}{" "}
                    {u.phone ? `· ${u.phone}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Nom complet *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Ex: Koné Aminata"
                className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold block">Téléphone</label>
                <input
                  type="text"
                  value={form.phone || ""}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+225 07..."
                  className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold block">Email</label>
                <input
                  type="email"
                  value={form.email || ""}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="employe@boutique.com"
                  className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold block">Poste</label>
                <input
                  type="text"
                  value={form.jobTitle || ""}
                  onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                  placeholder="Caissière"
                  className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold block">Contrat</label>
                <select
                  value={form.contractType}
                  onChange={(e) =>
                    setForm({ ...form, contractType: e.target.value as ContractType })
                  }
                  className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
                >
                  {(Object.keys(CONTRACT_LABELS) as ContractType[]).map((c) => (
                    <option key={c} value={c}>
                      {CONTRACT_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold block">Date embauche</label>
                <input
                  type="date"
                  value={form.hireDate || ""}
                  onChange={(e) => setForm({ ...form, hireDate: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-emerald-600">
              2. Rémunération &amp; Horaires
            </h4>
            {isAdmin && (
              <>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold block">Salaire base *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.baseSalary}
                      onChange={(e) =>
                        setForm({ ...form, baseSalary: Number(e.target.value) || 0 })
                      }
                      className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-bold"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold block">Transport</label>
                    <input
                      type="number"
                      min={0}
                      value={form.transportAllowance || 0}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          transportAllowance: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-bold"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold block">Logement</label>
                    <input
                      type="number"
                      min={0}
                      value={form.housingAllowance || 0}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          housingAllowance: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold block">Mode de paiement</label>
                    <select
                      value={form.paymentMethod}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          paymentMethod: e.target.value as HrPaymentMethod,
                        })
                      }
                      className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
                    >
                      {(Object.keys(PAYMENT_METHOD_LABELS) as HrPaymentMethod[]).map(
                        (pm) => (
                          <option key={pm} value={pm}>
                            {PAYMENT_METHOD_LABELS[pm]}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold block">Compte / N° Mobile Money</label>
                    <input
                      type="text"
                      value={form.paymentAccount || ""}
                      onChange={(e) =>
                        setForm({ ...form, paymentAccount: e.target.value })
                      }
                      placeholder="Ex: Wave +225 07..."
                      className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold block">Début shift</label>
                <input
                  type="time"
                  value={form.shiftStart}
                  onChange={(e) => setForm({ ...form, shiftStart: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-bold"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold block">Fin shift</label>
                <input
                  type="time"
                  value={form.shiftEnd}
                  onChange={(e) => setForm({ ...form, shiftEnd: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-bold"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold block">Tolérance (min)</label>
                <input
                  type="number"
                  min={0}
                  value={form.lateToleranceMinutes ?? 10}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lateToleranceMinutes: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-bold"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Jours travaillés</label>
              <div className="flex flex-wrap gap-1.5">
                {WORK_DAYS_OPTIONS.map((d) => {
                  const active = (form.workDays || []).includes(d.value);
                  return (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => toggleWorkDay(d.value)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? "bg-primary text-white border-primary"
                          : "bg-background text-muted-foreground border-border"
                      }`}
                    >
                      {d.short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Objectif CA mensuel (XOF)</label>
              <input
                type="number"
                min={0}
                value={form.salesTarget || 0}
                onChange={(e) =>
                  setForm({ ...form, salesTarget: Number(e.target.value) || 0 })
                }
                placeholder="Ex: 3000000"
                className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm font-bold"
              />
            </div>
          </div>

          <div className="lg:col-span-2 flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setIsModalOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" variant="primary" className="h-11" loading={submitting}>
              {editing ? "Enregistrer les modifications" : "Créer la fiche employé"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
