import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout, RequireAuth } from './layouts/AppLayout';
import { Spinner } from './components/ui/primitives';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import NotFoundPage from './pages/NotFoundPage';

const RestaurantsPage = lazy(() => import('./pages/RestaurantsPage'));
const RestaurantDetailPage = lazy(() => import('./pages/RestaurantDetailPage'));
const ExplorePoolsPage = lazy(() => import('./pages/ExplorePoolsPage'));
const CreatePoolPage = lazy(() => import('./pages/CreatePoolPage'));
const PoolDetailPage = lazy(() => import('./pages/PoolDetailPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const PaymentPage = lazy(() => import('./pages/PaymentPage'));
const OrderTrackingPage = lazy(() => import('./pages/OrderTrackingPage'));
const OrderHistoryPage = lazy(() => import('./pages/OrderHistoryPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const JoinInvitePage = lazy(() => import('./pages/JoinInvitePage'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));

const Fallback = () => <div className="flex h-64 items-center justify-center"><Spinner className="h-7 w-7" /></div>;

export function App() {
  return (
    <Suspense fallback={<Fallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route path="/home" element={<DashboardPage />} />
            <Route path="/restaurants" element={<RestaurantsPage />} />
            <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
            <Route path="/pools" element={<ExplorePoolsPage />} />
            <Route path="/pools/new" element={<CreatePoolPage />} />
            <Route path="/pools/:id" element={<PoolDetailPage />} />
            <Route path="/pools/:id/cart" element={<PoolDetailPage initialTab="cart" />} />
            <Route path="/pools/:id/checkout" element={<CheckoutPage />} />
            <Route path="/orders" element={<OrderHistoryPage />} />
            <Route path="/orders/:id" element={<OrderTrackingPage />} />
            <Route path="/orders/:id/pay" element={<PaymentPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/join/:code" element={<JoinInvitePage />} />
            <Route element={<RequireAuth admin />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="/dashboard" element={<Navigate to="/home" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
