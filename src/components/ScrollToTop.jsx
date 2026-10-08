import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// ✅ Every new page opens at the top (like normal websites), not where the last page was scrolled to
export default function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
