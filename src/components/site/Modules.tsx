
import { useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { modules } from "@/data/site";
import { Eyebrow } from "./ui";

interface ModulesProps {
  onOpenPricing: () => void;
}

export function Modules({ onOpenPricing }: ModulesProps) {
  const carouselRef = useRef<HTMLDivElement>(null);

  const scrollModules = (direction: "left" | "right") => {
    if (!carouselRef.current) return;

    const distance = carouselRef.current.clientWidth * 0.75;

    carouselRef.current.scrollBy({
      left: direction === "right" ? distance : -distance,
      behavior: "smooth",
    });
  };

  return (
    <section
      id="modulos"
      className="relative overflow-hidden bg-[#080808] px-5 py-24 text-white sm:px-8 md:py-32 lg:px-14"
    >
      {/* DECORAÇÃO */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-20 h-[30rem] w-[30rem] rounded-full bg-[#b18a4a]/[0.07] blur-[140px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 bottom-0 h-[25rem] w-[25rem] rounded-full bg-white/[0.025] blur-[120px]"
      />

      <div className="relative z-10 mx-auto max-w-[1440px]">

        {/* CABEÇALHO */}
        <div className="reveal flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#b18a4a]" />

              <Eyebrow className="text-white/50">
                Conteúdo do Instituto
              </Eyebrow>
            </div>

            <h2 className="mt-7 font-display text-[clamp(3rem,7vw,6.5rem)] font-bold uppercase leading-[0.86] tracking-[-0.065em]">
              Uma jornada
              <span className="block text-white/40">
                de conhecimento.
              </span>
            </h2>

            <p className="mt-6 max-w-xl text-sm leading-relaxed text-white/50 md:text-base">
              Explore os sete módulos do Instituto e aprofunde seu conhecimento
              sobre vida espiritual, discernimento, propósito e liderança.
            </p>
          </div>

          {/* NAVEGAÇÃO */}
          <div className="hidden shrink-0 items-center gap-3 md:flex">
            <button
              type="button"
              onClick={() => scrollModules("left")}
              aria-label="Ver módulos anteriores"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white transition-all duration-300 hover:border-[#b18a4a] hover:bg-[#b18a4a] hover:text-black"
            >
              <ArrowLeft size={19} />
            </button>

            <button
              type="button"
              onClick={() => scrollModules("right")}
              aria-label="Ver próximos módulos"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white transition-all duration-300 hover:border-[#b18a4a] hover:bg-[#b18a4a] hover:text-black"
            >
              <ArrowRight size={19} />
            </button>
          </div>
        </div>

        {/* IDENTIFICAÇÃO DA FILEIRA */}
        <div className="mt-14 flex items-center justify-between border-b border-white/10 pb-5">
          <div className="flex items-center gap-3">
            <span className="h-5 w-[3px] bg-[#b18a4a]" />

            <h3 className="font-display text-sm font-bold uppercase tracking-[0.16em] text-white/80">
              Explore os módulos
            </h3>
          </div>

          <span className="text-[0.6rem] font-medium uppercase tracking-[0.16em] text-white/35">
            07 conteúdos
          </span>
        </div>

        {/* CARROSSEL HORIZONTAL */}
        <div
          ref={carouselRef}
          className="
            -mx-5 mt-7 flex snap-x snap-mandatory gap-5
            overflow-x-auto scroll-smooth px-5 pb-5
            [scrollbar-width:none]
            [&::-webkit-scrollbar]:hidden
            sm:-mx-8 sm:px-8
            lg:-mx-14 lg:px-14
          "
        >
          {modules.map((module) => (
            <article
              key={module.number}
              className="
                group relative w-[78vw] max-w-[340px] shrink-0
                snap-start overflow-hidden rounded-2xl
                border border-white/10 bg-[#151515]
                transition-all duration-500
                hover:-translate-y-2 hover:border-[#b18a4a]/50
                hover:shadow-[0_25px_70px_rgba(0,0,0,0.4)]
              "
            >
              {/* IMAGEM */}
              <div className="relative aspect-[16/10] overflow-hidden">
                <img
                  src={module.image}
                  alt={module.title}
                  loading="lazy"
                  className="
                    h-full w-full object-cover
                    transition-transform duration-700
                    group-hover:scale-110
                  "
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/10 to-black/10 opacity-90" />

                <div className="absolute inset-0 bg-[#b18a4a]/0 transition-colors duration-500 group-hover:bg-[#b18a4a]/[0.08]" />

                {/* NÚMERO */}
                <span className="absolute left-5 top-5 font-display text-xs font-bold tracking-[0.2em] text-white/70">
                  {module.number} / 07
                </span>

                {/* ÍCONE */}
                <span className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/20 text-xs text-white/80 backdrop-blur-md">
                  <ArrowRight size={14} />
                </span>

                {/* TÍTULO SOBRE A IMAGEM */}
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <span className="mb-2 block text-[0.55rem] font-bold uppercase tracking-[0.2em] text-[#d0ad72]">
                    Módulo {module.number}
                  </span>

                  <h4 className="font-display text-2xl font-bold uppercase leading-[0.95] tracking-[-0.04em] text-white">
                    {module.title}
                  </h4>
                </div>
              </div>

              {/* DESCRIÇÃO */}
              <div className="flex min-h-[125px] flex-col justify-between p-5">
                <p className="text-sm leading-relaxed text-white/50">
                  {module.description}
                </p>

                <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                  <span className="text-[0.55rem] font-semibold uppercase tracking-[0.16em] text-white/35">
                    Instituto Acesso Global
                  </span>

                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-white/60 transition-all duration-300 group-hover:border-[#b18a4a] group-hover:bg-[#b18a4a] group-hover:text-black">
                    <ArrowRight size={13} />
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* INDICADOR MOBILE */}
        <div className="mt-2 flex items-center justify-between md:hidden">
          <span className="text-[0.6rem] font-medium uppercase tracking-[0.15em] text-white/35">
            Deslize para explorar
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollModules("left")}
              aria-label="Ver módulos anteriores"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white transition-colors hover:bg-white/10"
            >
              <ArrowLeft size={15} />
            </button>

            <button
              type="button"
              onClick={() => scrollModules("right")}
              aria-label="Ver próximos módulos"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white transition-colors hover:bg-white/10"
            >
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {/* CTA */}
        <div className="reveal mt-24 border-t border-white/10 pt-16 md:mt-28 md:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 font-display text-[0.58rem] font-bold uppercase tracking-[0.18em] text-white/50">
              <span className="h-1.5 w-1.5 rounded-full bg-[#b18a4a]" />
              Instituto Acesso Global
            </span>

            <h3 className="mt-7 font-display text-[clamp(2.8rem,6vw,5.5rem)] font-bold uppercase leading-[0.88] tracking-[-0.065em]">
              Seu próximo passo
              <span className="block text-white/40">
                começa aqui.
              </span>
            </h3>

            <p className="mx-auto mt-6 max-w-xl text-sm leading-relaxed text-white/50 md:text-base">
              Tenha acesso aos sete módulos e desenvolva sua jornada de
              aprendizado no seu próprio ritmo.
            </p>

            <div className="mt-9 flex justify-center">
              <button
                type="button"
                onClick={onOpenPricing}
                className="
                  group inline-flex items-center gap-5 rounded-full
                  bg-white px-8 py-4
                  font-display text-[0.65rem] font-bold uppercase
                  tracking-[0.16em] text-[#080808]
                  transition-all duration-300
                  hover:-translate-y-1 hover:bg-[#b18a4a]
                "
              >
                <span>Quero fazer parte</span>

                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#080808] text-white transition-transform duration-300 group-hover:translate-x-1">
                  <ArrowRight size={15} />
                </span>
              </button>
            </div>

            <p className="mt-5 text-[0.6rem] font-medium uppercase tracking-[0.15em] text-white/30">
              Escolha seu plano e comece sua jornada
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
