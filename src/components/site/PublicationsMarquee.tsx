
import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
} from "lucide-react";
import { Link } from "react-router-dom";
import intimusVideo from "@/assets/intimus.mp4";
import ebookVideo from "@/assets/livro.mp4";

const publications = [
  {
    id: "intimus",
    eyebrow: "PUBLICAÇÃO FÍSICA",
    title: "Intimus",
    subtitle: "10 Passos para desenvolver uma vida de intimidade com Deus",
    description:
      "Uma jornada de conhecimento, crescimento e transformação espiritual para quem deseja aprofundar seu relacionamento com Deus.",
    details: "178 páginas  ·  14 × 21 cm  ·  Brochura",
    price: "R$ 69,90",
    type: "book",
    action: "Comprar livro",
  },
  {
    id: "ebook",
    eyebrow: "DEVOCIONAL DIGITAL",
    title: "Fé sem Limites",
    description:
      "365 dias de intimidade com Deus. Um convite diário para fortalecer sua caminhada de fé.",
    details: "365 dias  ·  Conteúdo digital",
    price: "R$ 59,90",
    type: "ebook",
    action: "Conhecer ebook",
  },
];

export function PublicationsMarquee() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const moveCarousel = (direction: "left" | "right") => {
    const track = trackRef.current;
    if (!track) return;

    const cards = track.querySelectorAll<HTMLElement>("article");
    if (!cards.length) return;

    const nextIndex =
      direction === "right"
        ? Math.min(activeIndex + 1, cards.length - 1)
        : Math.max(activeIndex - 1, 0);

    cards[nextIndex].scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "start",
    });

    setActiveIndex(nextIndex);
  };

  return (
    <section
      id="livraria"
      className="overflow-hidden bg-[#071a35] py-20 text-white sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
        <div className="mb-10 flex items-end justify-between gap-5 sm:mb-12">
          <div>
            <span className="flex items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[#c6b18f]">
              <BookOpen size={13} />
              Instituto Acesso Global
            </span>

            <h2 className="mt-4 font-display text-4xl font-bold tracking-[-0.055em] sm:text-5xl md:text-6xl">
              Livraria<span className="text-[#c6b18f]">.</span>
            </h2>

            <p className="mt-4 max-w-lg text-sm leading-6 text-white/55 sm:text-base">
              Publicações e conteúdos especiais para acompanhar sua
              jornada de fé e conhecimento.
            </p>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => moveCarousel("left")}
              disabled={activeIndex === 0}
              aria-label="Publicação anterior"
              className="grid h-11 w-11 place-items-center rounded-full border border-white/20 transition hover:bg-white hover:text-[#071a35] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ArrowLeft size={18} />
            </button>

            <button
              type="button"
              onClick={() => moveCarousel("right")}
              disabled={activeIndex === publications.length - 1}
              aria-label="Próxima publicação"
              className="grid h-11 w-11 place-items-center rounded-full border border-white/20 transition hover:bg-white hover:text-[#071a35] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ArrowRight size={18} />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          onScroll={(event) => {
            const track = event.currentTarget;
            const cards = track.querySelectorAll<HTMLElement>("article");

            if (!cards.length) return;

            const trackLeft = track.getBoundingClientRect().left;
            let closestIndex = 0;
            let closestDistance = Infinity;

            cards.forEach((card, index) => {
              const distance = Math.abs(
                card.getBoundingClientRect().left - trackLeft,
              );

              if (distance < closestDistance) {
                closestDistance = distance;
                closestIndex = index;
              }
            });

            setActiveIndex(closestIndex);
          }}
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-6"
        >
          {publications.map((publication) => (
            <article
              key={publication.id}
              className="group w-[92%] min-w-[92%] snap-start overflow-hidden rounded-2xl border border-white/10 bg-[#102744] sm:w-[75%] sm:min-w-[75%] lg:w-[calc(50%-12px)] lg:min-w-[calc(50%-12px)]"
            >
              <div className="relative aspect-[16/9] overflow-hidden bg-[#e9e6df]">
                <video
                  src={
                    publication.type === "book"
                      ? intimusVideo
                      : ebookVideo
                  }
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  aria-label={`Apresentação de ${publication.title}`}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />

                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071a35]/90 via-[#071a35]/10 to-transparent" />

                <span className="absolute left-5 top-5 rounded-full border border-white/25 bg-black/20 px-3 py-2 text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-md">
                  {publication.eyebrow}
                </span>

                <div className="absolute bottom-5 left-5 right-5 sm:bottom-7 sm:left-7">
                  <h3 className="font-display text-3xl font-bold tracking-[-0.045em] sm:text-5xl">
                    {publication.title}
                  </h3>

                  {publication.subtitle && (
                    <p className="mt-2 max-w-lg text-sm leading-5 text-white/85 sm:text-base sm:leading-6">
                      {publication.subtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex min-h-[230px] flex-col justify-between gap-6 p-5 sm:min-h-[245px] sm:p-7">
                <div>
                  <p className="max-w-md text-sm leading-6 text-white/65">
                    {publication.description}
                  </p>

                  <p className="mt-3 text-[0.62rem] uppercase tracking-[0.12em] text-white/40">
                    {publication.details}
                  </p>

                  <p className="mt-4 text-lg font-semibold">
                    {publication.price}
                  </p>
                </div>

                {publication.type === "book" ? (
                  <Link
                    to="/checkout"
                    className="inline-flex w-fit items-center justify-between gap-6 rounded-full bg-white px-5 py-3.5 text-[#071a35] transition hover:bg-[#c6b18f]"
                  >
                    <span className="text-[0.65rem] font-bold uppercase tracking-[0.1em]">
                      {publication.action}
                    </span>
                    <ArrowUpRight size={17} />
                  </Link>
                ) : (
                  <a
                    href="https://pay.hotmart.com/A107952951N"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-fit items-center justify-between gap-6 rounded-full bg-white px-5 py-3.5 text-[#071a35] transition hover:bg-[#c6b18f]"
                  >
                    <span className="text-[0.65rem] font-bold uppercase tracking-[0.1em]">
                      {publication.action}
                    </span>
                    <ArrowUpRight size={17} />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {publications.map((publication, index) => (
              <button
                key={publication.id}
                type="button"
                onClick={() =>
                  moveCarousel(index > activeIndex ? "right" : "left")
                }
                aria-label={`Ver ${publication.title}`}
                aria-current={activeIndex === index ? "true" : undefined}
                className={`h-1 rounded-full transition-all duration-300 ${
                  activeIndex === index
                    ? "w-9 bg-[#c6b18f]"
                    : "w-4 bg-white/25"
                }`}
              />
            ))}
          </div>

          <span className="text-[0.6rem] font-medium uppercase tracking-[0.16em] text-white/35">
            {activeIndex + 1} / {publications.length}
          </span>
        </div>

        <div className="mt-5 text-[0.6rem] font-medium uppercase tracking-[0.18em] text-white/35 sm:hidden">
          Deslize para explorar as publicações
        </div>
      </div>
    </section>
  );
}
