export type UserRole = 'visitor' | 'customer' | 'admin' | 'superadmin' | 'agent';

export interface SafeUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  isEmailVerified: boolean;
  avatarUrl?: string;
  assignedEventIds?: string[];
  lastLoginAt?: string;
  createdAt: string;
}

export interface MediaRef {
  assetId?: string;
  url: string;
  name: string;
  mime: string;
  size: number;
  width?: number;
  height?: number;
}

export type AvailabilityStatus =
  | 'available'
  | 'coming_soon'
  | 'almost_sold_out'
  | 'sold_out'
  | 'sales_closed';

export type EventStatus =
  | 'draft'
  | 'published'
  | 'sales_open'
  | 'sales_closed'
  | 'completed'
  | 'cancelled';

export interface EventSummary {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  longDescription?: string;
  organizer: string;
  venue: string;
  city?: string;
  country?: string;
  address?: string;
  startDate: string;
  endDate: string;
  doorTime?: string;
  coverImage?: MediaRef;
  galleryImages?: MediaRef[];
  promoVideo?: MediaRef;
  presentationVideo?: MediaRef;
  currency: string;
  priceFrom: number;
  totalSeats: number;
  seatsSold: number;
  seatsAvailable: number;
  status: EventStatus;
  isFeatured: boolean;
  salesOpenAt?: string;
  salesCloseAt?: string;
  conditionsAccess?: string;
  practicalInfo?: string;
  tags?: string[];
  availability: AvailabilityStatus;
}

export interface EventCategory {
  id: string;
  name: string;
  description?: string;
  price: number;
  currency: string;
  totalSeats: number;
  seatsAvailable: number;
  color?: string;
  accessConditions?: string;
  sortOrder?: number;
}

export interface EventLabelCategory {
  id: string;
  name: string;
  eventCount: number;
}

export interface SeatRow {
  row: string;
  seats: SeatInfo[];
}

export interface SeatInfo {
  id: string;
  row: string;
  number: number;
  label: string;
  categoryId: string;
  status: 'available' | 'reserved' | 'sold' | 'blocked';
}

export interface SeatPlan {
  eventId: string;
  rows: SeatRow[];
  seatsAvailable: number;
  totalSeats: number;
}

export interface QueueJoinResult {
  sessionId: string;
  position: number;
  totalWaiting: number;
  status: 'waiting' | 'active';
}

export interface QueuePosition {
  sessionId: string;
  position: number;
  totalWaiting: number;
  ahead: number;
  status: 'waiting' | 'active' | 'expired';
  estimatedWaitSec: number;
}

export interface Reservation {
  id: string;
  reservationCode: string;
  eventId: string;
  seats: { seatId: string; label: string; price: number; categoryId: string }[];
  totalAmount: number;
  currency: string;
  status: 'active' | 'confirmed' | 'expired' | 'cancelled' | 'failed';
  expiresAt: string;
  secondsRemaining: number;
  createdAt: string;
}

export interface PaymentInitiate {
  paymentRef: string;
  orderId: string;
  amount: number;
  currency: string;
  provider: string;
  seats: number;
  status: string;
  simulator?: { message: string; hint: string };
}

export interface PaymentConfirm {
  orderId: string;
  paymentRef: string;
  status: string;
  ticketIds: string[];
  ticketCodes: string[];
  amount: number;
  currency: string;
}

export interface Ticket {
  id: string;
  ticketCode: string;
  eventName: string;
  eventDate: string;
  eventVenue: string;
  seatLabel: string;
  categoryName: string;
  price: number;
  currency: string;
  participantName: string;
  status: 'valid' | 'used' | 'cancelled' | 'refunded';
  usedAt?: string;
  orderId: string;
  qrDataUrl?: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderId: string;
  paymentRef: string;
  amount: number;
  currency: string;
  provider: string;
  status: string;
  paidAt: string;
  eventId: string;
  ticketCount: number;
}

export interface Paginated<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string; details?: any };
  meta?: { page?: number; limit?: number; total?: number; totalPages?: number; [k: string]: any };
}

export interface CheckinResult {
  result: 'valid' | 'already_used' | 'not_found' | 'cancelled' | 'unpaid' | 'wrong_event';
  message: string;
  ticket?: {
    id: string;
    ticketCode: string;
    eventName: string;
    eventDate: string;
    seatLabel: string;
    categoryName: string;
    participantName: string;
    status: string;
    usedAt?: string;
  };
}

export interface AdminDashboard {
  totals: {
    events: number;
    activeEvents: number;
    ticketsSold: number;
    pendingReservations: number;
    revenue: number;
    availableSeats: number;
  };
  salesByDay: { _id: string; count: number; revenue: number }[];
  recentSales: any[];
  popularEvents: any[];
}

export interface Analytics {
  periodDays: number;
  eventId: string | null;
  salesByHour: { hour: number; count: number; revenue: number }[];
  salesByCategory: { category: string; count: number; revenue: number }[];
  revenue: number;
  salesCount: number;
  expiredReservations: number;
  abandonmentRate: number;
  avgPurchaseSec: number;
  fillRate: number;
  checkins: number;
}
