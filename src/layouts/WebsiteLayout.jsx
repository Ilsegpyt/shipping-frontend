import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import PageSkeleton from "../components/common/PageSkeleton";
import WebsiteNavbar from "../components/website/WebsiteNavbar";
import WebsiteFooter from "../components/website/WebsiteFooter";
import BackToTop from "../components/website/BackToTop";

export default function WebsiteLayout() {
  const { pathname } = useLocation();
  const variant = pathname.replace(/\/$/, "") === "/news" ? "news" : pathname.startsWith("/news/") ? "article" : pathname === "/" ? "home" : "page";
  return (
    <div className="ils-website min-h-screen">
      <WebsiteNavbar />
      <Suspense fallback={<PageSkeleton variant={variant} />}><Outlet /></Suspense>
      <WebsiteFooter />
      <BackToTop />
    </div>
  );
}
