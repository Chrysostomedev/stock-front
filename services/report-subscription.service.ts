import axiosInstance from "../core/axios";
import { ReportSubscription, ReportType } from "../types/reports";

export interface UpsertReportSubscriptionDto {
  shopId: string;
  email: string;
  reportType: ReportType;
}

export interface UpdateReportSubscriptionDto {
  email?: string;
  isActive?: boolean;
}

const ReportSubscriptionService = {
  /** POST /api/v1/report-subscriptions — Créer ou mettre à jour un abonnement (upsert) */
  async upsert(data: UpsertReportSubscriptionDto): Promise<ReportSubscription> {
    const res = await axiosInstance.post("/report-subscriptions", data);
    return res.data;
  },

  /** Alias rétrocompatible */
  async create(data: UpsertReportSubscriptionDto): Promise<ReportSubscription> {
    return this.upsert(data);
  },

  /** GET /api/v1/report-subscriptions/my — Lister mes abonnements */
  async getMy(): Promise<ReportSubscription[]> {
    const res = await axiosInstance.get("/report-subscriptions/my");
    return Array.isArray(res.data) ? res.data : [];
  },

  /** GET /api/v1/report-subscriptions/shop/:shopId — Lister tous les abonnements d'une boutique */
  async getByShop(shopId: string): Promise<ReportSubscription[]> {
    const res = await axiosInstance.get(`/report-subscriptions/shop/${shopId}`);
    return Array.isArray(res.data) ? res.data : [];
  },

  /** PATCH /api/v1/report-subscriptions/:id — Modifier l'email ou activer/désactiver */
  async update(
    id: string,
    data: UpdateReportSubscriptionDto
  ): Promise<ReportSubscription> {
    const res = await axiosInstance.patch(`/report-subscriptions/${id}`, data);
    return res.data;
  },

  /** DELETE /api/v1/report-subscriptions/:id — Supprimer un abonnement */
  async delete(id: string): Promise<{ message: string }> {
    const res = await axiosInstance.delete(`/report-subscriptions/${id}`);
    return res.data;
  },

  /** POST /api/v1/report-subscriptions/:id/send-now — Déclencher l'envoi immédiat */
  async sendNow(id: string): Promise<{ sent?: boolean; message: string }> {
    const res = await axiosInstance.post(`/report-subscriptions/${id}/send-now`);
    return res.data;
  },
};

export default ReportSubscriptionService;
