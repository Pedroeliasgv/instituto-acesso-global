
import { useEffect } from "react";
import { ArrowDown, ArrowRight, PackageCheck } from "lucide-react";
import coverImage from "@/assets/intimus.jpeg";
import {
  trackMetaEvent,
  MARKETING_CONSENT_EVENT,
} from "@/lib/marketing-consent";

const details = [
  ["Formato", "14 × 21 cm"],
  ["Extensão", "178 páginas"],
  ["Acabamento", "Capa brochura"],
  ["Papel", "Offset 90 g/m²"],
];

export default function Storefront() {
  useEffect(() => {
    const sendViewContent = () => {
      trackMetaEvent("ViewContent", {
        content_name: "Intimus — 10 passos para ter mais intimidade com Deus",
        content_type: "product",
        value: 69.9,
        currency: "BRL",
      });
    };

    // Envia o evento somente se houver consentimento.
    sendViewContent();

    // Caso o visitante aceite os cookies durante a navegação,
    // envia o evento naquele momento.
    window.addEventListener(MARKETING_CONSENT_EVENT, sendViewContent);

    return () => {
      window.removeEventListener(
        MARKETING_CONSENT_EVENT,
        sendViewContent
      );
    };
  }, []);

  return (
    <main className="min-h-screen bg-[#f5f3ef] text-[#171715]">
      <header className="border-b border-black/10 bg-[#f5f3ef]/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <a
            href="#inicio"
            className="text-[11px] font-semibold uppercase tracking-[0.22em]"
          >
            Instituto Acesso Global
          </a>

          <a
            href="#edicao"
            className="hidden text-xs text-black/55 transition hover:text-black sm:block"
          >
            Sobre o livro
          </a>

          <a
            href="/checkout"
            className="inline-flex items-center gap-2 border border-black px-4 py-2.5 text-xs font-medium transition hover:bg-black hover:text-white"
          >
            Comprar <ArrowRight size={14} />
          </a>
        </div>
      </header>

      <section
        id="inicio"
        className="mx-auto grid min-h-[calc(100svh-73px)] max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-20"
      >
        <div className="max-w-2xl">
          <p className="mb-7 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#766e62]">
            Uma edição impressa
          </p>

          <h1 className="font-display text-[clamp(4.5rem,12vw,9.5rem)] leading-[0.78] tracking-[-0.075em]">
            Intimus<span className="text-[#8a8175]">.</span>
          </h1>

          <p className="mt-9 max-w-lg text-base leading-7 text-black/65 sm:text-lg sm:leading-8">
            Livro físico de Evanio Vale. Uma edição em formato compacto,
            pensada para acompanhar você na leitura.
          </p>

          <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:items-center">
            <a
              href="/checkout"
              className="inline-flex min-h-14 items-center justify-center gap-3 bg-[#171715] px-7 text-sm font-medium text-white transition hover:bg-[#393832]"
            >
              Comprar por R$ 69,90 <ArrowRight size={16} />
            </a>

            <span className="text-xs text-black/50">
              Frete calculado no checkout
            </span>
          </div>

          <a
            href="#edicao"
            className="mt-16 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-black/45 transition hover:text-black"
          >
            Conheça a edição <ArrowDown size={13} />
          </a>
        </div>

        <div className="relative mx-auto flex aspect-[0.84] w-full max-w-[460px] items-center justify-center bg-[#e8e5df] p-8 sm:p-12">
          <div
            aria-hidden="true"
            className="absolute inset-5 border border-black/10 sm:inset-7"
          />

          <img
            src={coverImage}
            alt="Capa do livro Intimus, de Evanio Vale"
            className="relative h-full w-full object-contain"
          />

          <span className="absolute bottom-5 right-5 text-[9px] uppercase tracking-[0.18em] text-black/40">
            Edição impressa
          </span>
        </div>
      </section>

      <section id="edicao" className="border-t border-black/10 bg-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 md:grid-cols-[0.8fr_1.2fr] md:py-24">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#766e62]">
              Detalhes da edição
            </p>

            <h2 className="mt-5 max-w-sm font-display text-4xl leading-tight tracking-[-0.04em] sm:text-5xl">
              Um livro para ter por perto.
            </h2>

            <p className="mt-5 max-w-sm text-sm leading-6 text-black/55">
              Edição física em capa brochura, com impressão em papel Offset.
            </p>
          </div>

          <dl className="grid grid-cols-2 border-l border-t border-black/10">
            {details.map(([label, value]) => (
              <div
                key={label}
                className="border-b border-r border-black/10 p-5 sm:p-8"
              >
                <dt className="text-[10px] uppercase tracking-[0.18em] text-black/45">
                  {label}
                </dt>

                <dd className="mt-3 text-sm font-medium sm:text-base">
                  {value}
                </dd>
              </div>
            ))}

            <div className="col-span-2 flex items-center justify-between gap-5 border-b border-r border-black/10 p-5 sm:p-8">
              <div className="flex items-start gap-3">
                <PackageCheck
                  size={18}
                  strokeWidth={1.4}
                  className="mt-0.5 text-black/55"
                />

                <p className="max-w-md text-xs leading-5 text-black/55">
                  O frete e as opções de entrega são apresentados no checkout
                  após informar o CEP.
                </p>
              </div>

              <a
                href="/checkout"
                className="shrink-0 text-xs underline underline-offset-4"
              >
                Continuar
              </a>
            </div>
          </dl>
        </div>
      </section>

      <footer className="bg-[#171715] px-5 py-8 text-white/45 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 text-[10px] uppercase tracking-[0.16em] sm:flex-row sm:items-center sm:justify-between">
          <span>Intimus · Evanio Vale</span>
          <span>Instituto Acesso Global</span>
        </div>
      </footer>
    </main>
  );
}
