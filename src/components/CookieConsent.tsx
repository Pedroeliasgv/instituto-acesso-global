
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  getCookieConsent,
  saveCookieConsent,
  loadAdsense,
  revokeMetaConsent,
  trackMetaEvent,
  MARKETING_CONSENT_EVENT,
  type ConsentChoice,
} from "@/lib/marketing-consent";

export default function CookieConsent() {
  const location = useLocation();

  const [choice, setChoice] = useState<ConsentChoice | null>(
    () => getCookieConsent(),
  );

  const [isOpen, setIsOpen] = useState(
    () => getCookieConsent() === null,
  );

  useEffect(() => {
    if (choice === "accepted") {
      loadAdsense();
      trackMetaEvent("PageView");
    }
  }, [choice, location.pathname]);

  const handleChoice = (newChoice: ConsentChoice) => {
    const previousChoice = getCookieConsent();

    saveCookieConsent(newChoice);

    if (newChoice === "accepted") {
      setChoice("accepted");
      setIsOpen(false);

      window.dispatchEvent(
        new Event(MARKETING_CONSENT_EVENT),
      );

      return;
    }

    if (previousChoice === "accepted") {
      revokeMetaConsent();
    }

    setChoice("rejected");
    setIsOpen(false);

    if (previousChoice === "accepted") {
      window.location.reload();
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-4 left-4 z-[100] rounded-full border border-black/10 bg-white px-4 py-2.5 text-xs font-medium text-[#24231f] shadow-lg transition hover:bg-[#f5f3ef]"
        >
          Preferências de cookies
        </button>
      )}

      {isOpen && (
        <div className="fixed inset-x-0 bottom-0 z-[110] px-3 pb-3 sm:px-6 sm:pb-6">
          <section
            role="dialog"
            aria-modal="false"
            aria-labelledby="cookie-title"
            className="mx-auto max-w-3xl rounded-2xl border border-black/10 bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex flex-col gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9a8061]">
                  Privacidade
                </p>

                <h2
                  id="cookie-title"
                  className="mt-2 text-lg font-bold text-[#071a35]"
                >
                  Sua privacidade importa.
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-[#77736c]">
                  Utilizamos tecnologias essenciais para o funcionamento
                  do site. Com sua autorização, também utilizamos
                  tecnologias opcionais de publicidade e mensuração,
                  incluindo Meta Pixel e Google AdSense.
                </p>

                <p className="mt-2 text-xs leading-relaxed text-[#77736c]">
                  Você pode aceitar ou rejeitar essas tecnologias
                  opcionais. Sua escolha não interfere na compra do
                  livro e pode ser alterada posteriormente.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => handleChoice("rejected")}
                  className="rounded-xl border border-black/15 px-5 py-3 text-sm font-semibold text-[#24231f] transition hover:bg-[#f5f3ef]"
                >
                  Rejeitar opcionais
                </button>

                <button
                  type="button"
                  onClick={() => handleChoice("accepted")}
                  className="rounded-xl bg-[#071a35] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#12345c]"
                >
                  Aceitar todos
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
