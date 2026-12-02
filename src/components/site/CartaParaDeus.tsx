
import { ArrowUpRight, Heart, PenLine } from "lucide-react";
import { Link } from "react-router-dom";

export function CartaParaDeus() {
  return (
    <section className="relative overflow-hidden bg-[#e9e3d8] px-5 py-24 text-[#292720] sm:px-8 lg:py-32">
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border border-[#b8aa96]/30" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full border border-[#b8aa96]/30" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1fr_0.8fr] lg:gap-24">
        <div>
          <span className="mb-6 inline-flex items-center gap-3 text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-[#8b806d]">
            <span className="h-px w-8 bg-[#a7977e]" />
            Um espaço para o seu coração
          </span>

          <h2 className="max-w-2xl font-serif text-5xl leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl">
            Uma Carta
            <br />
            <span className="italic text-[#8b806d]">para Deus.</span>
          </h2>

          <p className="mt-8 max-w-xl text-base leading-8 text-[#696256] sm:text-lg">
            Existem sentimentos que nem sempre conseguimos colocar
            em palavras. Agradecimentos, pedidos, dúvidas, sonhos
            e aquilo que está guardado no coração.
          </p>

          <p className="mt-4 max-w-xl text-base leading-8 text-[#696256] sm:text-lg">
            Reserve um momento, escreva com sinceridade e escolha
            se deseja guardar sua carta ou compartilhá-la com o Instituto.
          </p>

          <Link
            to="/carta-para-deus"
            className="mt-10 inline-flex items-center gap-5 bg-[#292720] px-7 py-5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-[#454034]"
          >
            Escrever minha carta
            <ArrowUpRight size={17} />
          </Link>
        </div>

        <div className="relative mx-auto w-full max-w-md">
          <div className="rotate-[-3deg] border border-[#d4cbbb] bg-[#fffdf8] p-8 shadow-[0_25px_70px_rgba(54,46,34,0.12)] sm:p-12">
            <div className="mb-10 flex items-center justify-between border-b border-[#e9e3d8] pb-5">
              <span className="font-serif text-xl italic text-[#8b806d]">
                Querido Deus,
              </span>
              <Heart size={18} className="text-[#a7977e]" />
            </div>

            <div className="space-y-5 font-serif text-lg italic leading-8 text-[#918878]">
              <p>Hoje eu quero abrir meu coração...</p>
              <div className="h-px w-full bg-[#e9e3d8]" />
              <div className="h-px w-[90%] bg-[#e9e3d8]" />
              <div className="h-px w-[96%] bg-[#e9e3d8]" />
              <div className="h-px w-[72%] bg-[#e9e3d8]" />
            </div>

            <div className="mt-12 flex items-center justify-between border-t border-[#e9e3d8] pt-5">
              <span className="text-[0.6rem] uppercase tracking-[0.2em] text-[#a49a89]">
                Com sinceridade
              </span>
              <PenLine size={17} className="text-[#a7977e]" />
            </div>
          </div>

          <div className="absolute -bottom-5 -right-3 -z-0 h-full w-full rotate-[4deg] border border-[#c8bdab] bg-[#ded6c8]" />
        </div>
      </div>
    </section>
  );
}
