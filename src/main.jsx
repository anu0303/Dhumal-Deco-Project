import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { BrowserRouter } from "react-router-dom";
import { loadCatalog } from "./api";

import { ToastContainer, Slide } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { CheckCircle2, AlertCircle, Info, AlertTriangle } from "lucide-react";

// Pop-up messages: clean white cards at the bottom of the screen, a coloured status icon, tap to close
const TOAST_ICONS = {
  success: <CheckCircle2 size={20} className="text-green-600" />,
  error: <AlertCircle size={20} className="text-red-600" />,
  info: <Info size={20} className="text-purple-700" />,
  warning: <AlertTriangle size={20} className="text-amber-500" />,
};

// Load the latest packages & prices (set by the admin) before showing the website
loadCatalog().then(() => {
  ReactDOM.createRoot(document.getElementById("root")).render(
    <BrowserRouter>
      <App />
      <ToastContainer
        position="bottom-center"
        autoClose={3500}
        hideProgressBar
        closeButton={false}
        newestOnTop
        limit={3}
        transition={Slide}
        icon={({ type }) => TOAST_ICONS[type] || null}
      />
    </BrowserRouter>
  );
});
