import { Routes, Route, Navigate } from 'react-router-dom';
import { PublicLayout } from './components/layout/PublicLayout';
import { DashboardLayout } from './components/layout/DashboardLayout';
import {
  RequireAuth,
  RequireCustomer,
  RequireAdmin,
  RequireAgent,
  PublicOnly,
} from './routes/guards';

import {
  Home as HomeIcon,
  CalendarDays,
  Ticket as TicketIcon,
  ShoppingCart,
  User as UserIcon,
  Settings,
  ChartNoAxesCombined,
  Users,
  ScanLine,
  ShieldCheck,
  Clapperboard,
  LayoutDashboard,
  Image as ImageIcon,
  Armchair,
  Receipt,
  History,
  Tag,
} from 'lucide-react';

// Public pages
import { HomePage } from './pages/public/HomePage';
import { EventsPage } from './pages/public/EventsPage';
import { EventDetailPage } from './pages/public/EventDetailPage';
import { CategoriesPage } from './pages/public/CategoriesPage';
import { NotFoundPage } from './pages/public/NotFoundPage';

// Auth pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';

// Customer pages
import { CustomerDashboard } from './pages/customer/CustomerDashboard';
import { MyTicketsPage } from './pages/customer/MyTicketsPage';
import { MyOrdersPage } from './pages/customer/MyOrdersPage';
import { ProfilePage } from './pages/customer/ProfilePage';
import { BuyFlowPage } from './pages/customer/BuyFlowPage';

// Admin pages
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminEventsPage } from './pages/admin/AdminEventsPage';
import { AdminEventFormPage } from './pages/admin/AdminEventFormPage';
import { AdminSeatPlanPage } from './pages/admin/AdminSeatPlanPage';
import { AdminSalesPage } from './pages/admin/AdminSalesPage';
import { AdminAgentsPage } from './pages/admin/AdminAgentsPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';

// Check-in pages
import { CheckinLoginPage } from './pages/checkin/CheckinLoginPage';
import { CheckinDashboard } from './pages/checkin/CheckinDashboard';
import { CheckinScannerPage } from './pages/checkin/CheckinScannerPage';
import { CheckinHistoryPage } from './pages/checkin/CheckinHistoryPage';

export default function App() {
  return (
    <Routes>
      {/* ===== Public space ===== */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:id" element={<EventDetailPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
      </Route>

      {/* ===== Auth (public-only) ===== */}
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
      <Route path="/forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* ===== Customer portal ===== */}
      <Route
        element={
          <RequireCustomer>
            <DashboardLayout
              brand={{ name: 'Mon espace', color: 'bg-brand-600', icon: <UserIcon className="h-4 w-4" /> }}
              brandLabel="Espace acheteur"
              navItems={[
                { to: '/dashboard', label: 'Vue d’ensemble', icon: <LayoutDashboard className="h-4 w-4" /> },
                { to: '/tickets', label: 'Mes billets', icon: <TicketIcon className="h-4 w-4" /> },
                { to: '/orders', label: 'Mes commandes', icon: <ShoppingCart className="h-4 w-4" /> },
                { to: '/profile', label: 'Mon profil', icon: <UserIcon className="h-4 w-4" /> },
              ]}
              footerNav={[
                { to: '/', label: 'Retour au site', icon: <HomeIcon className="h-4 w-4" /> },
              ]}
            />
          </RequireCustomer>
        }
      >
        <Route path="/dashboard" element={<CustomerDashboard />} />
        <Route path="/tickets" element={<MyTicketsPage />} />
        <Route path="/orders" element={<MyOrdersPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>

      {/* Purchase flow (auth required, full screen) */}
      <Route path="/events/:id/buy" element={<RequireAuth><BuyFlowPage /></RequireAuth>} />

      {/* ===== Admin portal ===== */}
      <Route path="/admin/login" element={<PublicOnly><AdminLoginPage /></PublicOnly>} />
      <Route
        element={
          <RequireAdmin>
            <DashboardLayout
              brand={{ name: 'Admin', color: 'bg-ink-800', icon: <ShieldCheck className="h-4 w-4" /> }}
              brandLabel="Espace administrateur"
              navItems={[
                { to: '/admin/dashboard', label: 'Tableau de bord', icon: <LayoutDashboard className="h-4 w-4" /> },
                { to: '/admin/events', label: 'Événements', icon: <Clapperboard className="h-4 w-4" /> },
                { to: '/admin/categories', label: 'Catégories', icon: <Tag className="h-4 w-4" /> },
                { to: '/admin/sales', label: 'Ventes', icon: <Receipt className="h-4 w-4" /> },
                { to: '/admin/agents', label: 'Agents', icon: <Users className="h-4 w-4" /> },
                { to: '/admin/analytics', label: 'Statistiques', icon: <ChartNoAxesCombined className="h-4 w-4" /> },
                { to: '/admin/users', label: 'Utilisateurs', icon: <UserIcon className="h-4 w-4" /> },
              ]}
              footerNav={[
                { to: '/', label: 'Site public', icon: <HomeIcon className="h-4 w-4" /> },
              ]}
            />
          </RequireAdmin>
        }
      >
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/events" element={<AdminEventsPage />} />
        <Route path="/admin/categories" element={<AdminCategoriesPage />} />
        <Route path="/admin/events/new" element={<AdminEventFormPage />} />
        <Route path="/admin/events/:id/edit" element={<AdminEventFormPage />} />
        <Route path="/admin/events/:id/seats" element={<AdminSeatPlanPage />} />
        <Route path="/admin/sales" element={<AdminSalesPage />} />
        <Route path="/admin/agents" element={<AdminAgentsPage />} />
        <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
      </Route>

      {/* ===== Check-in portal ===== */}
      <Route path="/check-in/login" element={<PublicOnly><CheckinLoginPage /></PublicOnly>} />
      <Route
        element={
          <RequireAgent>
            <DashboardLayout
              brand={{ name: 'Contrôle', color: 'bg-emerald-600', icon: <ScanLine className="h-4 w-4" /> }}
              brandLabel="Espace agent de contrôle"
              navItems={[
                { to: '/check-in/dashboard', label: 'Tableau de bord', icon: <LayoutDashboard className="h-4 w-4" /> },
                { to: '/check-in/scanner', label: 'Scanner QR', icon: <ScanLine className="h-4 w-4" /> },
                { to: '/check-in/history', label: 'Historique', icon: <History className="h-4 w-4" /> },
              ]}
              footerNav={[
                { to: '/', label: 'Site public', icon: <HomeIcon className="h-4 w-4" /> },
              ]}
            />
          </RequireAgent>
        }
      >
        <Route path="/check-in/dashboard" element={<CheckinDashboard />} />
        <Route path="/check-in/scanner" element={<CheckinScannerPage />} />
        <Route path="/check-in/history" element={<CheckinHistoryPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
