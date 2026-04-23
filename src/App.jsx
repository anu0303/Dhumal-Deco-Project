import { Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";

import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import PackagesPage from "./pages/PackagesPage";
import PackageDetails from "./pages/PackageDetails";
import BookEvent from "./pages/BookEvent";
import Payments from "./pages/Payments";
import Profile from "./pages/Profile";
import Notifications from "./pages/Notifications";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Contact from "./pages/Contact";


function App() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>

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

      </Routes>
    </AnimatePresence>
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