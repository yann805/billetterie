import axios, { AxiosInstance, AxiosError } from 'axios';
import type {
  ApiResponse,
  SafeUser,
  EventSummary,
  EventCategory,
  EventLabelCategory,
  SeatPlan,
  QueueJoinResult,
  QueuePosition,
  Reservation,
  PaymentInitiate,
  PaymentConfirm,
  Ticket,
  Order,
  Paginated,
  CheckinResult,
  AdminDashboard,
  Analytics,
} from './types';

const configuredApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const baseURL = configuredApiUrl
  ? (configuredApiUrl.endsWith('/api') ? configuredApiUrl : `${configuredApiUrl}/api`)
  : '/api';

export const api: AxiosInstance = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT from localStorage if present (in addition to httpOnly cookie)
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});


export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
    public details?: any,
  ) {
    super(message);
  }
}

function unwrap<T>(promise: Promise<{ data: ApiResponse<T> }>): Promise<T> {
  return promise
    .then((res) => {
      const body = res.data;
      if (body.success && body.data !== undefined) {
        return body.data;
      }
      throw new ApiError(
        body.error?.code ?? 'UNKNOWN',
        body.error?.message ?? 'Erreur inconnue',
        400,
        body.error?.details,
      );
    })
    .catch((err: AxiosError<ApiResponse<unknown>> | Error) => {
      if (err instanceof ApiError) throw err;
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      const body = axiosErr.response?.data;
      if (body?.error) {
        throw new ApiError(body.error.code, body.error.message, axiosErr.response?.status ?? 500, body.error.details);
      }
      throw new ApiError('NETWORK', err.message || 'Erreur réseau', 0);
    });
}

function unwrapPaginated<T>(promise: Promise<{ data: ApiResponse<T[]> }>): Promise<Paginated<T>> {
  return promise
    .then((res) => {
      const body = res.data;
      if (body.success) {
        return {
          data: body.data ?? [],
          page: body.meta?.page ?? 1,
          limit: body.meta?.limit ?? 20,
          total: body.meta?.total ?? 0,
          totalPages: body.meta?.totalPages ?? 0,
        };
      }
      throw new ApiError(body.error?.code ?? 'UNKNOWN', body.error?.message ?? 'Erreur', 400);
    })
    .catch((err: AxiosError<ApiResponse<unknown>> | Error) => {
      if (err instanceof ApiError) throw err;
      const axiosErr = err as AxiosError<ApiResponse<unknown>>;
      const body = axiosErr.response?.data;
      if (body?.error) {
        throw new ApiError(body.error.code, body.error.message, axiosErr.response?.status ?? 500);
      }
      throw new ApiError('NETWORK', err.message || 'Erreur réseau', 0);
    });
}

// ---- Auth -------------------------------------------------------------
export const authApi = {
  register: (data: { firstName: string; lastName: string; email: string; password: string; phone?: string }) =>
    unwrap<{ user: SafeUser; token: string }>(api.post('/auth/register', data)),
  login: (data: { email: string; password: string }) =>
    unwrap<{ user: SafeUser; token: string }>(api.post('/auth/login', data)),
  logout: () => unwrap<{ message: string }>(api.post('/auth/logout')),
  me: () => unwrap<{ user: SafeUser }>(api.get('/auth/me')),
  forgotPassword: (email: string) => unwrap<{ message: string }>(api.post('/auth/forgot-password', { email })),
  resetPassword: (data: { token: string; password: string }) =>
    unwrap<{ message: string }>(api.post('/auth/reset-password', data)),
};

// ---- Public events ----------------------------------------------------
export const eventsApi = {
  list: (params: Record<string, any> = {}) =>
    unwrapPaginated<EventSummary>(api.get('/events', { params })),
  featured: () => unwrap<EventSummary[]>(api.get('/events/featured')),
  upcoming: (limit = 6) => unwrap<EventSummary[]>(api.get('/events/upcoming', { params: { limit } })),
  categories: () => unwrap<string[]>(api.get('/events/categories')),
  get: (id: string) => unwrap<EventSummary & { categories: EventCategory[] }>(api.get(`/events/${id}`)),
  seats: (id: string) => unwrap<SeatPlan>(api.get(`/events/${id}/seats`)),
  eventCategories: (id: string) => unwrap<EventCategory[]>(api.get(`/events/${id}/categories`)),
};

// ---- Queue ------------------------------------------------------------
export const queueApi = {
  join: (eventId: string) => unwrap<QueueJoinResult>(api.post('/queue/join', { eventId })),
  position: (sessionId: string, eventId: string) =>
    unwrap<QueuePosition>(api.get('/queue/position', { params: { sessionId, eventId } })),
  leave: (sessionId: string, eventId: string) =>
    unwrap<{ message: string }>(api.post('/queue/leave', { sessionId, eventId })),
};

// ---- Reservations -----------------------------------------------------
export const reservationApi = {
  create: (data: { eventId: string; seatIds: string[]; queueSessionId?: string }) =>
    unwrap<Reservation>(api.post('/reservations', data)),
  get: (code: string) => unwrap<Reservation>(api.get(`/reservations/${code}`)),
  cancel: (code: string) => unwrap<{ message: string }>(api.delete(`/reservations/${code}`)),
};

// ---- Payments ---------------------------------------------------------
export const paymentApi = {
  initiate: (reservationCode: string, provider = 'simulator') =>
    unwrap<PaymentInitiate>(api.post('/payments/initiate', { reservationCode, provider })),
  confirm: (paymentRef: string, otp = '0000') =>
    unwrap<PaymentConfirm>(api.post('/payments/confirm', { paymentRef, otp })),
};

// ---- Tickets ----------------------------------------------------------
export const ticketApi = {
  myTickets: (params: Record<string, any> = {}) =>
    unwrapPaginated<Ticket>(api.get('/tickets/my-tickets', { params })),
  get: (id: string) => unwrap<Ticket>(api.get(`/tickets/${id}`)),
  pdfUrl: (id: string) => `${baseURL}/tickets/${id}/pdf`,
};

// ---- Customer portal --------------------------------------------------
export const meApi = {
  dashboard: () =>
    unwrap<{ ticketsCount: number; ordersCount: number; totalSpent: number; upcomingTickets: Ticket[] }>(
      api.get('/me/dashboard'),
    ),
  orders: (params: Record<string, any> = {}) => unwrapPaginated<Order>(api.get('/me/orders', { params })),
  reservations: () => unwrap<any[]>(api.get('/me/reservations')),
  updateProfile: (data: { firstName?: string; lastName?: string; phone?: string }) =>
    unwrap<SafeUser>(api.put('/me/profile', data)),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    unwrap<{ message: string }>(api.put('/me/password', data)),
};

// ---- Admin ------------------------------------------------------------
export const adminApi = {
  dashboard: () => unwrap<AdminDashboard>(api.get('/admin/dashboard')),
  analytics: (params: Record<string, any> = {}) => unwrap<Analytics>(api.get('/admin/analytics', { params })),
  events: (params: Record<string, any> = {}) => unwrapPaginated<any>(api.get('/admin/events', { params })),
  getEvent: (id: string) => unwrap<any>(api.get(`/admin/events/${id}`)),
  createEvent: (data: any) => unwrap<any>(api.post('/admin/events', data)),
  updateEvent: (id: string, data: any) => unwrap<any>(api.put(`/admin/events/${id}`, data)),
  deleteEvent: (id: string) => unwrap<any>(api.delete(`/admin/events/${id}`)),
  publishEvent: (id: string) => unwrap<any>(api.post(`/admin/events/${id}/publish`)),
  unpublishEvent: (id: string) => unwrap<any>(api.post(`/admin/events/${id}/unpublish`)),
  openSales: (id: string) => unwrap<any>(api.post(`/admin/events/${id}/open-sales`)),
  closeSales: (id: string) => unwrap<any>(api.post(`/admin/events/${id}/close-sales`)),
  toggleFeatured: (id: string) => unwrap<any>(api.post(`/admin/events/${id}/toggle-featured`)),
  eventLabels: () => unwrap<EventLabelCategory[]>(api.get('/admin/categories')),
  createEventLabel: (name: string) => unwrap<EventLabelCategory>(api.post('/admin/categories', { name })),
  updateEventLabel: (id: string, name: string) =>
    unwrap<EventLabelCategory>(api.put(`/admin/categories/${id}`, { name })),
  deleteEventLabel: (id: string) => unwrap<{ message: string }>(api.delete(`/admin/categories/${id}`)),
  // categories
  listCategories: (eventId: string) => unwrap<EventCategory[]>(api.get(`/admin/events/${eventId}/categories`)),
  createCategory: (eventId: string, data: any) => unwrap<EventCategory>(api.post(`/admin/events/${eventId}/categories`, data)),
  updateCategory: (eventId: string, catId: string, data: any) => unwrap<EventCategory>(api.put(`/admin/events/${eventId}/categories/${catId}`, data)),
  deleteCategory: (eventId: string, catId: string) => unwrap<any>(api.delete(`/admin/events/${eventId}/categories/${catId}`)),
  // seats
  getSeatPlan: (eventId: string) => unwrap<any>(api.get(`/admin/events/${eventId}/seats`)),
  generateSeatPlan: (eventId: string, data: any) => unwrap<any>(api.post(`/admin/events/${eventId}/seats`, data)),
  toggleBlocked: (eventId: string, seatIds: string[], blocked: boolean) =>
    unwrap<any>(api.patch(`/admin/events/${eventId}/seats/block`, { seatIds, blocked })),
  // sales
  sales: (params: Record<string, any> = {}) => unwrapPaginated<any>(api.get('/admin/sales', { params })),
  reservations: (params: Record<string, any> = {}) => unwrapPaginated<any>(api.get('/admin/reservations', { params })),
  salesCsvUrl: (eventId?: string) => `${baseURL}/admin/sales/report.csv${eventId ? `?eventId=${eventId}` : ''}`,
  eventReportPdfUrl: (eventId: string) => `${baseURL}/admin/events/${eventId}/report.pdf`,
  // agents
  agents: () => unwrap<any[]>(api.get('/admin/agents')),
  createAgent: (data: any) => unwrap<SafeUser>(api.post('/admin/agents', data)),
  assignAgent: (id: string, eventIds: string[]) => unwrap<SafeUser>(api.put(`/admin/agents/${id}/assign`, { eventIds })),
  toggleAgent: (id: string) => unwrap<SafeUser>(api.post(`/admin/agents/${id}/toggle`)),
  // users
  users: (params: Record<string, any> = {}) => unwrapPaginated<any>(api.get('/admin/users', { params })),
  // media
  mediaUploadUrl: (eventId: string) => `${baseURL}/admin/events/${eventId}/media`,
};

// ---- Check-in (agent) -------------------------------------------------
export const checkinApi = {
  events: () => unwrap<any[]>(api.get('/checkin/events')),
  dashboard: () =>
    unwrap<{ assignedEvents: number; validatedTotal: number; recentCheckins: any[]; resultsBreakdown: Record<string, number> }>(
      api.get('/checkin/dashboard'),
    ),
  history: (params: Record<string, any> = {}) => unwrap<any>(api.get('/checkin/history', { params })),
  validate: (data: { token?: string; ticketCode?: string; eventId: string }) =>
    unwrap<CheckinResult>(api.post('/checkin/validate', data)),
};

// ---- Media upload helper ----------------------------------------------
export function uploadMedia(eventId: string, file: File): Promise<any> {
  const form = new FormData();
  form.append('file', file);
  return api
    .post(adminApi.mediaUploadUrl(eventId), form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      withCredentials: true,
    })
    .then((res) => {
      const body = res.data;
      if (body.success) return body.data;
      throw new ApiError(body.error?.code ?? 'UPLOAD_ERROR', body.error?.message ?? 'Échec du téléversement', 400);
    });
}
