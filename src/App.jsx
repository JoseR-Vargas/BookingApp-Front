import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Home from './pages/Home.jsx';
import Availability from './pages/Availability.jsx';
import CancelBooking from './pages/CancelBooking.jsx';
import Login from './pages/Login.jsx';
import RequireAuth from './components/auth/RequireAuth.jsx';
import FakeCheckout from './pages/FakeCheckout.jsx';
import SaasSite from './pages/SaasSite.jsx';
import Terms from './pages/Terms.jsx';
import Privacy from './pages/Privacy.jsx';
import OwnerLogin from './pages/owner/OwnerLogin.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';
import Signup from './pages/Signup.jsx';
import Setup from './pages/Setup.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import ActivateAccount from './pages/ActivateAccount.jsx';
import TenantBrandingSync from './tenancy/TenantBrandingSync.jsx';
import TenantLayout from './tenancy/TenantLayout.jsx';
import RouteMeta from './seo/RouteMeta.jsx';

// The panel (charts + socket client) is only needed by the admin: keep it out of the public bundle.
const Admin = lazy(() => import('./pages/Admin.jsx'));
// The dashboard of the owner of the platform (spec 27) is its own chunk: no business ships it.
const OwnerBusinessesPage = lazy(() => import('./pages/owner/OwnerBusinessesPage.jsx'));

export default function App() {
  return (
    <>
      {/* Title, description, robots and canonical of the route (SPEC 45). */}
      <RouteMeta />
      <TenantBrandingSync />
      <Routes>
        {/* The root is the site of the product (spec 27); no business is served there. The default
            business answers at /n/<its slug> and keeps the plain routes below, so the links shared
            before (cancel links of sent emails, bookmarks) keep working. */}
        <Route path="/" element={<SaasSite />} />
        <Route path="/terminos" element={<Terms />} />
        <Route path="/privacidad" element={<Privacy />} />
        <Route path="/disponibilidad" element={<Availability />} />
        <Route path="/login" element={<Login />} />
        {/* Recovering the password of a business account (spec 42). */}
        <Route path="/recuperar" element={<ForgotPassword />} />
        <Route path="/restablecer" element={<ResetPassword />} />
        <Route path="/empezar" element={<Signup />} />
        {/* The link of the email that confirms the owner (spec 34). */}
        <Route path="/verificar" element={<VerifyEmail />} />
        <Route path="/saas" element={<Navigate to="/" replace />} />
        {/* The owner of the platform (spec 27): not linked from any page. */}
        <Route path="/owner" element={<OwnerLogin />} />
        <Route
          path="/owner/negocios"
          element={(
            <Suspense fallback={null}>
              <OwnerBusinessesPage />
            </Suspense>
          )}
        />
        <Route path="/owner/*" element={<Navigate to="/owner" replace />} />
        <Route path="/plan/fake-checkout" element={<FakeCheckout />} />
        <Route path="/cancelar/:token" element={<CancelBooking />} />
        <Route
          path="/admin/:section?"
          element={(
            <RequireAuth>
              <Suspense fallback={null}>
                <Admin />
              </Suspense>
            </RequireAuth>
          )}
        />

        <Route path="/n/:slug" element={<TenantLayout />}>
          <Route index element={<Home />} />
          <Route path="disponibilidad" element={<Availability />} />
          <Route path="login" element={<Login />} />
          <Route path="recuperar" element={<ForgotPassword />} />
          <Route path="restablecer" element={<ResetPassword />} />
          {/* The invitation link of a business created by the owner of the platform (spec 51). */}
          <Route path="activar" element={<ActivateAccount />} />
          <Route path="asistente" element={<RequireAuth><Setup /></RequireAuth>} />
          <Route path="cancelar/:token" element={<CancelBooking />} />
          <Route
            path="admin/:section?"
            element={(
              <RequireAuth>
                <Suspense fallback={null}>
                  <Admin />
                </Suspense>
              </RequireAuth>
            )}
          />
        </Route>

        {/* Legacy static URLs keep working (bookmarks, links shared before the migration). */}
        <Route path="/index.html" element={<Navigate to="/" replace />} />
        <Route path="/login.html" element={<Navigate to="/login" replace />} />
        <Route path="/admin.html" element={<Navigate to="/admin" replace />} />
      </Routes>
    </>
  );
}
