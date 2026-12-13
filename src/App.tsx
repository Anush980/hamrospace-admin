import { lazy } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { Spinner } from '@/components/ui/States';
import { useAuth } from '@/context/AuthContext';
const Amenities = lazy(() => import('@/pages/Amenities'));
const Bookings = lazy(() => import('@/pages/Bookings'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const ListingDetail = lazy(() => import('@/pages/ListingDetail'));
const Listings = lazy(() => import('@/pages/Listings'));
import Login from '@/pages/Login';
import NotFound from '@/pages/NotFound';
const Reviews = lazy(() => import('@/pages/Reviews'));
const Settings = lazy(() => import('@/pages/Settings'));
const Users = lazy(() => import('@/pages/Users'));

/** Everything except /login needs a signed-in administrator. */
function RequireAdmin() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }
  if (status === 'anon') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAdmin />}>
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="listings" element={<Listings />} />
          <Route path="listings/:id" element={<ListingDetail />} />
          <Route path="users" element={<Users />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="amenities" element={<Amenities />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
