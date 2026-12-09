export type ContractType = "CDI" | "CDD" | "STAGE" | "PRESTATAIRE";
export type EmployeeStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "TERMINATED";
export type HrPaymentMethod = "CASH" | "MOBILE_MONEY" | "BANK_TRANSFER";
export type AttendanceMode = "STATIC_GPS" | "DYNAMIC_QR" | "BOTH";
export type AttendanceAction = "AUTO" | "CHECK_IN" | "CHECK_OUT" | "BREAK_START" | "BREAK_END";
export type AttendanceStatus =
  | "PRESENT"
  | "LATE"
  | "ABSENT"
  | "HALF_DAY"
  | "ON_LEAVE"
  | "SUSPICIOUS";
export type LeaveType =
  | "PAID_LEAVE"
  | "SICK_LEAVE"
  | "UNPAID_LEAVE"
  | "PERMISSION"
  | "UNJUSTIFIED_ABSENCE";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type AdvanceStatus = "PENDING" | "APPROVED" | "REJECTED" | "DISBURSED" | "DEDUCTED";
export type PayslipStatus = "DRAFT" | "VALIDATED" | "PAID";

export interface HrEmployee {
  id: string;
  shopId: string;
  userId?: string | null;
  fullName: string;
  phone?: string | null;
  email?: string | null;
  jobTitle?: string | null;
  contractType: ContractType;
  status: EmployeeStatus;
  hireDate?: string | null;
  baseSalary: number;
  transportAllowance: number;
  housingAllowance: number;
  paymentMethod: HrPaymentMethod;
  paymentAccount?: string | null;
  workDays: number[];
  shiftStart: string;
  shiftEnd: string;
  lateToleranceMinutes: number;
  salesTarget?: number | null;
  boundDeviceId?: string | null;
  shop?: { id: string; name: string };
  user?: { id: string; name: string; email?: string; role?: string };
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateEmployeeDto {
  shopId: string;
  userId?: string;
  fullName: string;
  phone?: string;
  email?: string;
  jobTitle?: string;
  contractType?: ContractType;
  hireDate?: string;
  baseSalary: number;
  transportAllowance?: number;
  housingAllowance?: number;
  paymentMethod?: HrPaymentMethod;
  paymentAccount?: string;
  workDays?: number[];
  shiftStart?: string;
  shiftEnd?: string;
  lateToleranceMinutes?: number;
  salesTarget?: number;
}

export interface UpdateEmployeeDto extends Partial<CreateEmployeeDto> {
  status?: EmployeeStatus;
  boundDeviceId?: string | null;
}

export interface ShopAttendanceConfigDto {
  latitude?: number;
  longitude?: number;
  geofenceRadiusMeters?: number;
  attendanceMode?: AttendanceMode;
  regenerateQrSecret?: boolean;
}

export interface StaticQrResponse {
  qrPayload: string;
  gpsConfigured: boolean;
  geofenceRadiusMeters: number;
  warning?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  attendanceMode?: AttendanceMode;
}

export interface DynamicQrResponse {
  qrPayload: string;
  expiresInSeconds: number;
}

export interface AttendanceScanDto {
  qrPayload: string;
  action?: AttendanceAction;
  latitude?: number;
  longitude?: number;
  deviceId?: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  shopId: string;
  date: string;
  status: AttendanceStatus;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  breakStartAt?: string | null;
  breakEndAt?: string | null;
  lateMinutes?: number;
  workedMinutes?: number;
  distanceMeters?: number | null;
  deviceId?: string | null;
  isFlagged?: boolean;
  flagReason?: string | null;
  notes?: string | null;
  employee?: {
    id: string;
    fullName: string;
    jobTitle?: string | null;
  };
}

export interface AttendanceScanResponse {
  action: AttendanceAction | string;
  message: string;
  attendance: AttendanceRecord;
}

export interface MyAttendanceResponse {
  employeeId: string;
  fullName: string;
  summary: {
    presentDays: number;
    lateDays: number;
    totalLateMinutes: number;
    totalWorkedHours: number;
    flaggedCount?: number;
  };
  records: AttendanceRecord[];
}

export interface ShopAttendanceResponse {
  shopId: string;
  total: number;
  flaggedCount: number;
  records: AttendanceRecord[];
}

export interface RegularizeAttendanceDto {
  status?: AttendanceStatus;
  checkInAt?: string;
  checkOutAt?: string;
  isFlagged?: boolean;
  notes?: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  shopId: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  daysCount: number;
  reason?: string | null;
  status: ApprovalStatus;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  employee?: {
    id: string;
    fullName: string;
    jobTitle?: string | null;
  };
}

export interface CreateLeaveDto {
  employeeId?: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  daysCount?: number;
  reason?: string;
}

export interface SalaryAdvance {
  id: string;
  employeeId: string;
  shopId: string;
  amount: number;
  targetMonth: string;
  reason?: string | null;
  status: AdvanceStatus;
  reviewNote?: string | null;
  paymentMethod?: HrPaymentMethod | null;
  disbursedAt?: string | null;
  createdAt: string;
  employee?: {
    id: string;
    fullName: string;
    jobTitle?: string | null;
    baseSalary?: number;
  };
}

export interface CreateAdvanceDto {
  employeeId?: string;
  amount: number;
  targetMonth?: string;
  reason?: string;
}

export interface PerformanceMetrics {
  salesTotal?: number;
  salesCount?: number;
  salesTarget?: number;
  cashDiscrepancy?: number;
  totalDiscounts?: number;
  discountRatePct?: number;
  lateDays?: number;
  presentDays?: number;
  workedHours?: number;
  [key: string]: unknown;
}

export interface PerformanceRecord {
  id?: string;
  employeeId: string;
  fullName: string;
  jobTitle?: string | null;
  period: string;
  attendanceScore: number; // /25
  cashReliabilityScore: number; // /30
  salesProductivityScore: number; // /25
  managerScore: number; // /20
  totalScore: number; // /100
  managerComment?: string | null;
  metrics?: PerformanceMetrics;
}

export interface Payslip {
  id: string;
  employeeId: string;
  shopId: string;
  period: string;
  status: PayslipStatus;
  baseSalary: number;
  transportAllowance: number;
  housingAllowance: number;
  bonusAmount: number;
  overtimeAmount: number;
  grossSalary: number;
  advancesDeducted: number;
  absenceDeduction: number;
  otherDeduction: number;
  netSalary: number;
  paymentMethod?: HrPaymentMethod | null;
  paidAt?: string | null;
  notes?: string | null;
  employee?: {
    id: string;
    fullName: string;
    jobTitle?: string | null;
    email?: string | null;
    phone?: string | null;
  };
}

export interface GeneratePayrollResponse {
  count: number;
  totalGross: number;
  totalNet: number;
  payslips: Payslip[];
}

export interface UpdatePayslipDto {
  bonusAmount?: number;
  overtimeAmount?: number;
  absenceDeduction?: number;
  otherDeduction?: number;
  paymentMethod?: HrPaymentMethod;
  notes?: string;
}
