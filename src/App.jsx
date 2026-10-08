import { Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";

import ProtectedRoute from "./components/ProtectedRoute";
import WhatsAppButton from "./components/WhatsAppButton";
import ScrollToTop from "./components/ScrollToTop";
import NotFound from "./pages/NotFound";

import Home from "./pages/Home";
import PackagesPage from "./pages/PackagesPage";
import PackageDetails from "./pages/PackageDetails";
import BookEvent from "./pages/BookEvent";
import Payments from "./pages/Payments";
import MyPayments from "./pages/MyPayments";
import Checkout from "./pages/Checkout";
import PaymentSuccess from "./pages/PaymentSuccess";
import Profile from "./pages/Profile";
import Notifications from "./pages/Notifications";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import VerifyEmail from "./pages/VerifyEmail";
import Policy from "./pages/Policy";
import Contact from "./pages/Contact";
// ADMIN PANEL (Samiksha's design, connected to the real database)
import AdminRoute from "./admin/AdminRoute";
import AdminLayout from "./admin/AdminLayout";
import AdminDashboard from "./admin/Dashboard";
import AdminBookings from "./admin/Bookings";
import AdminCalendar from "./admin/Calendar";
import AdminCustomRequests from "./admin/CustomRequests";
import AdminPaymentsPage from "./admin/Payments";
import AdminCustomers from "./admin/Customers";
import AdminPackages from "./admin/Packages";
import AdminDesigns from "./admin/Designs";
import AdminInventory from "./admin/Inventory";
import AdminReports from "./admin/Reports";
import AdminNotifications from "./admin/Notifications";
import AdminActivityLog from "./admin/ActivityLog";


function App() {
  const location = useLocation();

  return (
    <>
    <ScrollToTop />
    <WhatsAppButton />
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname.startsWith("/admin") ? "admin" : location.pathname}>

        {/* PUBLIC */}
        <Route
          path="/"
          element={
            <PageWrapper>
              <Home />
            </PageWrapper>
          }
        />

        <Route
          path="/packages"
          element={
            <PageWrapper>
              <PackagesPage />
            </PageWrapper>
          }
        />

        <Route
          path="/package/:type"
          element={
            <PageWrapper>
              <PackageDetails />
            </PageWrapper>
          }
        />

        <Route
          path="/login"
          element={
            <PageWrapper>
              <Login />
            </PageWrapper>
          }
        />

        <Route
          path="/forgot-password"
          element={
            <PageWrapper>
              <ForgotPassword />
            </PageWrapper>
          }
        />

        <Route
          path="/verify-email"
          element={
            <PageWrapper>
              <VerifyEmail />
            </PageWrapper>
          }
        />

        <Route
          path="/signup"
          element={
            <PageWrapper>
              <Signup />
            </PageWrapper>
          }
        />

        {/* PROTECTED */}
        <Route
          path="/book"
          element={
            <ProtectedRoute>
              <PageWrapper>
                <BookEvent />
              </PageWrapper>
            </ProtectedRoute>
          }
        />

        <Route
          path="/payments"
          element={
            <ProtectedRoute>
              <PageWrapper>
                <Payments />
              </PageWrapper>
            </ProtectedRoute>
          }
        />

        <Route
          path="/my-payments"
          element={
            <ProtectedRoute>
              <PageWrapper>
                <MyPayments />
              </PageWrapper>
            </ProtectedRoute>
          }
        />

        <Route
          path="/checkout/:id"
          element={
            <ProtectedRoute>
              <Checkout />
            </ProtectedRoute>
          }
        />

        <Route
          path="/payment-success/:id"
          element={
            <ProtectedRoute>
              <PaymentSuccess />
            </ProtectedRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <PageWrapper>
                <Profile />
              </PageWrapper>
            </ProtectedRoute>
          }
        />

        <Route
          path="/notifications"
          element={
            <ProtectedRoute>
              <PageWrapper>
                <Notifications />
              </PageWrapper>
            </ProtectedRoute>
          }
        />

        <Route path="/contact" element={<Contact />} />
        <Route path="/policy/:slug" element={<Policy />} />

        {/* ✅ ADMIN ROUTES */}
        {/* ADMIN — only the admin login can open these */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="bookings" element={<AdminBookings />} />
          <Route path="calendar" element={<AdminCalendar />} />
          <Route path="custom" element={<AdminCustomRequests />} />
          <Route path="payments" element={<AdminPaymentsPage />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="packages" element={<AdminPackages />} />
          <Route path="designs" element={<AdminDesigns />} />
          <Route path="inventory" element={<AdminInventory />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="notifications" element={<AdminNotifications />} />
          <Route path="activity" element={<AdminActivityLog />} />
        </Route>

        {/* Wrong / old link */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AnimatePresence>
    </>
  );
}

export default App;

/* 🔥 PAGE TRANSITION WRAPPER */
function PageWrapper({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
    >
      {children}
    </motion.div>
  );
}
