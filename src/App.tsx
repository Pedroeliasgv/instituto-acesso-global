
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import CookieConsent from "@/components/CookieConsent";

const InstituteHome = lazy(() => import("@/pages/InstituteHome"));
const Storefront = lazy(() => import("@/pages/Storefront"));
const Checkout = lazy(() => import("@/pages/Checkout"));
const Admin = lazy(() => import("@/pages/Admin"));
const NotFound = lazy(() => import("@/pages/NotFound"));
const LetterToGod = lazy(() => import("@/pages/LetterToGod"));
const TrackOrder = lazy(() => import("@/pages/TrackOrder"));
const PrivacyPolicy = lazy(() => import("@/pages/PrivacyPolicy"));

function App() {
  return (
    <>
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center bg-[#f5f3ef] text-sm text-black/45">
            Carregando...
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<InstituteHome />} />
          <Route path="/intimus" element={<Storefront />} />
          <Route path="/instituto" element={<Navigate to="/" replace />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/rastrear" element={<TrackOrder />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/carta-para-deus" element={<LetterToGod />} />
          <Route
            path="/politica-de-privacidade"
            element={<PrivacyPolicy />}
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>

      <CookieConsent />
    </>
  );
}

export default App;
