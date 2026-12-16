
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

const testimonials = [
  { number: "01", src: "/videos/depoimento-01-novo.mp4" },
  { number: "02", src: "/videos/depoimento-02-novo.mp4" },
  { number: "03", src: "/videos/depoimento-03-novo.mp4" },
  { number: "04", src: "/videos/depoimento-04-novo.mp4" },
];

export default function Testimonials() {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const scrollTo = (index: number) => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    const cards = carousel.children;
    const target = cards[index] as HTMLElement | undefined;

    if (!target) return;

    carousel.scrollTo({
      left: target.offsetLeft - carousel.offsetLeft,
      behavior: "smooth",
    });

    setActiveIndex(index);
  };

  const handleScroll = () => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    const cards = Array.from(carousel.children) as HTMLElement[];

    let closestIndex = 0;
    let closestDistance = Infinity;

    cards.forEach((card, index) => {
      const distance = Math.abs(card.offsetLeft - carousel.scrollLeft - carousel.offsetLeft);

      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    });

    setActiveIndex(closestIndex);
  };

  return (
    <section
      id="depoimentos"
      className="relative overflow-hidden bg-[#171715] px-5 py-20 text-white sm:px-8 md:py-28"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 max-w-2xl md:mb-16">
          <p className="mb-5 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#aaa397]">
            Depoimentos dos alunos
          </p>

          <h2 className="font-display text-4xl leading-tight tracking-[-0.045em] sm:text-5xl md:text-6xl">
            A experiência de quem faz parte.
          </h2>

          <p className="mt-6 max-w-xl text-sm leading-7 text-white/55 sm:text-base">
            Mais do que aprender, é viver uma jornada de
            transformação e crescimento. Conheça os relatos
            de alunos que fazem parte do Instituto Acesso Global.
          </p>
        </div>

        {/* MOBILE: CARROSSEL */}
        <div
          ref={carouselRef}
          onScroll={handleScroll}
          className="
            -mx-5 flex gap-4 overflow-x-auto px-5 pb-5
            snap-x snap-mandatory scroll-smooth
            [scrollbar-width:none]
            [&::-webkit-scrollbar]:hidden
            sm:-mx-8 sm:px-8
            md:hidden
          "
        >
          {testimonials.map((testimonial) => (
            <article
              key={testimonial.number}
              className="w-[82vw] max-w-[360px] shrink-0 snap-start"
            >
              <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
                <video
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-video w-full object-contain"
                >
                  <source src={testimonial.src} type="video/mp4" />
                  Seu navegador não suporta a reprodução deste vídeo.
                </video>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 border-b border-white/15 pb-4">
                <span className="text-xs font-medium text-white/80">
                  Depoimento {testimonial.number}
                </span>

                <span className="text-[9px] uppercase tracking-[0.16em] text-white/35">
                  Instituto Acesso Global
                </span>
              </div>
            </article>
          ))}
        </div>

        {/* NAVEGAÇÃO MOBILE */}
        <div className="mt-5 flex items-center justify-between md:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => scrollTo(Math.max(0, activeIndex - 1))}
              disabled={activeIndex === 0}
              aria-label="Depoimento anterior"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-white transition-all hover:border-[#b18a4a] hover:bg-[#b18a4a] hover:text-black disabled:opacity-30"
            >
              <ArrowLeft size={17} />
            </button>

            <button
              type="button"
              onClick={() => scrollTo(Math.min(testimonials.length - 1, activeIndex + 1))}
              disabled={activeIndex === testimonials.length - 1}
              aria-label="Próximo depoimento"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-white transition-all hover:border-[#b18a4a] hover:bg-[#b18a4a] hover:text-black disabled:opacity-30"
            >
              <ArrowRight size={17} />
            </button>
          </div>

          <span className="font-display text-xs font-semibold tracking-[0.15em] text-white/60">
            <span className="text-[#d0ad72]">
              {String(activeIndex + 1).padStart(2, "0")}
            </span>
            {" / "}
            {String(testimonials.length).padStart(2, "0")}
          </span>
        </div>

        {/* PROGRESSO MOBILE */}
        <div className="mt-5 h-[2px] overflow-hidden bg-white/10 md:hidden">
          <div
            className="h-full bg-[#b18a4a] transition-all duration-300"
            style={{
              width: `${((activeIndex + 1) / testimonials.length) * 100}%`,
            }}
          />
        </div>

        {/* DESKTOP: GRADE ORIGINAL */}
        <div className="hidden gap-6 md:grid md:grid-cols-2 lg:grid-cols-4">
          {testimonials.map((testimonial) => (
            <article key={testimonial.number} className="group min-w-0">
              <div className="relative overflow-hidden border border-white/10 bg-black">
                <video
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-[4/5] w-full object-contain"
                >
                  <source src={testimonial.src} type="video/mp4" />
                  Seu navegador não suporta a reprodução deste vídeo.
                </video>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 border-b border-white/15 pb-4">
                <span className="text-xs font-medium text-white/80">
                  Depoimento {testimonial.number}
                </span>

                <span className="text-[9px] uppercase tracking-[0.16em] text-white/35">
                  Instituto Acesso Global
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
