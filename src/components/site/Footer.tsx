
import { PackageSearch } from "lucide-react";

import {
  FaFacebook,
  FaInstagram,
  FaTiktok,
  FaYoutube,
} from "react-icons/fa";

export function Footer() {
  return (
    <footer className="bg-[#080808] px-6 py-12 text-white sm:px-10 lg:px-16 xl:px-20">
      <div className="mx-auto max-w-[1280px]">
        <div className="flex flex-col justify-between gap-10 border-b border-white/10 pb-10 md:flex-row md:items-end">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1.5">
                <img
                  src="/logo-instituto.png"
                  alt="Logo Instituto Acesso Global"
                  className="h-full w-full object-contain"
                />
              </span>

              <span className="text-sm font-medium">
                Instituto Acesso Global
              </span>
            </div>

            <p className="mt-5 max-w-[420px] text-sm leading-6 text-white/40">
              Conhecimento, discernimento e propósito para uma jornada de
              aprendizado mais profunda.
            </p>

            <div className="mt-7 flex items-center gap-3">
              <a
                href="https://www.instagram.com/evanio_vale/"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white/45 transition-all duration-300 hover:border-[#b18a4a] hover:bg-[#b18a4a] hover:text-white"
              >
                <FaInstagram className="h-4 w-4" />
              </a>

              <a
                href="https://www.youtube.com/@profetaevaniovale"
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white/45 transition-all duration-300 hover:border-[#b18a4a] hover:bg-[#b18a4a] hover:text-white"
              >
                <FaYoutube className="h-4 w-4" />
              </a>

              <a
                href="https://www.facebook.com/profeta.evanio.vale"
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white/45 transition-all duration-300 hover:border-[#b18a4a] hover:bg-[#b18a4a] hover:text-white"
              >
                <FaFacebook className="h-4 w-4" />
              </a>

              <a
                href="https://www.tiktok.com/@evanio_vale"
                target="_blank"
                rel="noreferrer"
                aria-label="TikTok"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white/45 transition-all duration-300 hover:border-[#b18a4a] hover:bg-[#b18a4a] hover:text-white"
              >
                <FaTiktok className="h-4 w-4" />
              </a>
            </div>
          </div>

          <nav
            aria-label="Links do rodapé"
            className="flex flex-wrap gap-x-7 gap-y-4"
          >
            <a
              href="#inicio"
              className="text-xs text-white/45 transition-colors hover:text-white"
            >
              Início
            </a>

            <a
              href="#instituto"
              className="text-xs text-white/45 transition-colors hover:text-white"
            >
              O Instituto
            </a>

            <a
              href="#modulos"
              className="text-xs text-white/45 transition-colors hover:text-white"
            >
              Conteúdos
            </a>

            <a
              href="#planos"
              className="text-xs text-white/45 transition-colors hover:text-white"
            >
              Planos
            </a>

            <a
              href="#evanio"
              className="text-xs text-white/45 transition-colors hover:text-white"
            >
              Evanio Vale
            </a>

            <a
              href="#faq"
              className="text-xs text-white/45 transition-colors hover:text-white"
            >
              FAQ
            </a>

            <a
              href="/rastrear"
              className="inline-flex items-center gap-2 text-xs font-semibold text-white transition-colors hover:text-[#b18a4a]"
            >
              <PackageSearch size={15} />
              Acompanhar pedido
            </a>
          </nav>
        </div>

        <div className="flex flex-col justify-between gap-4 pt-7 text-[10px] uppercase tracking-[0.18em] text-white/25 sm:flex-row sm:items-center">
          <span>
            © {new Date().getFullYear()} Instituto Acesso Global
          </span>

          <div className="flex flex-wrap items-center gap-5">
            <a
              href="/politica-de-privacidade"
              className="transition-colors hover:text-white/70"
            >
              Política de Privacidade
            </a>

            <span>Todos os direitos reservados</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
