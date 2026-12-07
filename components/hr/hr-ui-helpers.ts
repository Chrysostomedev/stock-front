import {
  AdvanceStatus,
  ApprovalStatus,
  AttendanceStatus,
  ContractType,
  HrPaymentMethod,
  LeaveType,
  PayslipStatus,
} from "@/types/hr.types";

export const fmtXof = (n?: number | null): string =>
  `${new Intl.NumberFormat("fr-FR").format(Math.round(Number(n) || 0))} XOF`;

export const fmtDate = (d?: string | null): string => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return d;
  }
};

export const fmtTime = (d?: string | null): string => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return d;
  }
};

export function getApiErrorMessage(err: any, fallback: string): string {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(", ");
  if (typeof msg === "string" && msg.trim()) return msg;
  if (typeof err?.message === "string" && err.message.trim()) return err.message;
  return fallback;
}

export const CONTRACT_LABELS: Record<ContractType, string> = {
  CDI: "CDI",
  CDD: "CDD",
  STAGE: "Stage",
  PRESTATAIRE: "Prestataire",
};

export const PAYMENT_METHOD_LABELS: Record<HrPaymentMethod, string> = {
  CASH: "Espèces",
  MOBILE_MONEY: "Mobile Money",
  BANK_TRANSFER: "Virement bancaire",
};

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  PAID_LEAVE: "Congé payé",
  SICK_LEAVE: "Arrêt maladie",
  UNPAID_LEAVE: "Congé sans solde",
  PERMISSION: "Permission exceptionnelle",
  UNJUSTIFIED_ABSENCE: "Absence injustifiée",
};

export const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  { label: string; className: string }
> = {
  PRESENT: {
    label: "Présent",
    className:
      "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
  },
  LATE: {
    label: "En retard",
    className:
      "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
  },
  ABSENT: {
    label: "Absent",
    className: "bg-red-50 dark:bg-red-950/60 text-secondary",
  },
  HALF_DAY: {
    label: "Demi-journée",
    className:
      "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300",
  },
  ON_LEAVE: {
    label: "En congé",
    className:
      "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300",
  },
  SUSPICIOUS: {
    label: "Anomalie",
    className:
      "bg-red-50 dark:bg-red-950 text-secondary border border-red-200 dark:border-red-800",
  },
};

export const APPROVAL_STATUS_META: Record<
  ApprovalStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "En attente",
    className:
      "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
  },
  APPROVED: {
    label: "Approuvé",
    className:
      "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
  },
  REJECTED: {
    label: "Refusé",
    className: "bg-red-50 dark:bg-red-950/60 text-secondary",
  },
};

export const ADVANCE_STATUS_META: Record<
  AdvanceStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "En attente",
    className:
      "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
  },
  APPROVED: {
    label: "Approuvée",
    className:
      "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300",
  },
  REJECTED: {
    label: "Refusée",
    className: "bg-red-50 dark:bg-red-950/60 text-secondary",
  },
  DISBURSED: {
    label: "Décaissée",
    className:
      "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
  },
  DEDUCTED: {
    label: "Déduite sur paie",
    className:
      "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300",
  },
};

export const PAYSLIP_STATUS_META: Record<
  PayslipStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: "Brouillon",
    className:
      "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300",
  },
  VALIDATED: {
    label: "Validé",
    className:
      "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300",
  },
  PAID: {
    label: "Payé",
    className:
      "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
  },
};

export const WORK_DAYS_OPTIONS = [
  { value: 1, short: "Lun" },
  { value: 2, short: "Mar" },
  { value: 3, short: "Mer" },
  { value: 4, short: "Jeu" },
  { value: 5, short: "Ven" },
  { value: 6, short: "Sam" },
  { value: 0, short: "Dim" },
];
