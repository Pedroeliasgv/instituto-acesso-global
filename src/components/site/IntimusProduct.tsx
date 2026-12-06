
import { useRef } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import intimusCover from "@/assets/intimus.jpeg";
import livroVideo from "@/assets/livro.mp4";

const products = [
  {
    id: "intimus",
    category: "Livro físico",
    title: "Intimus",
    subtitle: "10 Passos para desenvolver uma vida de intimidade com Deus",
    description:
      "Uma publicação do Instituto Acesso Global para fazer parte da sua jornada.",
    details: "178 páginas · 14 × 21 cm · Brochura",
    price: "R$ 69,90",
    image: intimusCover,
    type: "image",
    action: "Comprar livro",
    href: "/checkout",
    external: false,
  },
  {
    id: "devocional",
    category: "Ebook · Devocional",
    title: "Fé sem limites",
    description:
      "365 dias de inspiração e um convite diário para fortalecer sua caminhada com Deus.",
    details: "365 dias · Conteúdo digital · Hotmart",
    price: "Acesse pela Hotmart",
    image: livroVideo,
    type: "video",
    action: "Conhecer ebook",
    href: "https://pay.hotmart.com/A107952951N",
    external: true,
  },
];

export function IntimusProduct() {
  const trackRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (!trackRef.current) return;

    const distance = trackRef.current.clientWidth * 0.8;

    trackRef.current.scrollBy({
      left: direction === "right" ? distance : -distance,
      behavior: "smooth",
    });
  };

  return (
    <section
      id="livraria"
      className="overflow-hidden bg-[#f5f3ef] py-20 text-[#071a35] md:py-28"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
        {/* CABEÇALHO */}
        <div className="mb-9 flex items-end justify-between gap-5">
          <div>
            <span className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[#9a8061]">
              Instituto Acesso Global
            </span>

            <h2 className="mt-3 font-display text-4xl font-bold tracking-[-0.055em] sm:text-5xl md:text-6xl">
              Livraria<span className="text-[#9a8061]">.</span>
            </h2>

            <p className="mt-3 max-w-lg text-sm leading-6 text-[#071a35]/55 sm:text-base">
              Publicações e conteúdos para acompanhar sua jornada.
            </p>
          </div>

          {/* SETAS */}
          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => scroll("left")}
              aria-label="Ver produtos anteriores"
              className="grid h-11 w-11 place-items-center rounded-full border border-[#071a35]/15 transition hover:bg-[#071a35] hover:text-white"
            >
              <ArrowLeft size={18} />
            </button>

            <button
              type="button"
              onClick={() => scroll("right")}
              aria-label="Ver próximos produtos"
              className="grid h-11 w-11 place-items-center rounded-full border border-[#071a35]/15 transition hover:bg-[#071a35] hover:text-white"
            >
              <ArrowRight size={18} />
            </button>
          </div>
        </div>

        {/* VITRINE HORIZONTAL */}
        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-5 scrollbar-hide sm:gap-6"
        >
          {products.map((product) => (
            <article
              key={product.id}
              className="group relative w-[88%] min-w-[88%] snap-start overflow-hidden rounded-2xl bg-[#071a35] text-white sm:w-[72%] sm:min-w-[72%] lg:w-[calc(50%-12px)] lg:min-w-[calc(50%-12px)]"
            >
              {/* IMAGEM / VÍDEO */}
              <div className="relative aspect-[16/9] overflow-hidden bg-[#101d30]">
                {product.type === "video" ? (
                  <video
                    src={product.image}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-[#eeece7]">
                    <img
                      src={product.image}
                      alt="Capa do livro Intimus"
                      className="h-[88%] w-auto max-w-[65%] object-contain drop-shadow-[0_20px_25px_rgba(0,0,0,0.2)] transition duration-700 group-hover:scale-105"
                    />
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-[#071a35] via-[#071a35]/10 to-transparent" />

                <span className="absolute left-5 top-5 rounded-full border border-white/25 bg-black/20 px-3 py-2 text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-md">
                  {product.category}
                </span>

                <div className="absolute bottom-5 left-5 right-5 sm:bottom-7 sm:left-7">
                  <h3 className="font-display text-3xl font-bold tracking-[-0.04em] sm:text-4xl md:text-5xl">
                    {product.title}
                  </h3>

                  {product.subtitle && (
                    <p className="mt-2 max-w-xl text-sm leading-6 text-white/85 sm:text-base">
                      {product.subtitle}
                    </p>
                  )}
                </div>
              </div>

              {/* INFORMAÇÕES */}
              <div className="flex flex-col justify-between gap-6 p-5 sm:flex-row sm:items-end sm:p-7">
                <div className="max-w-md">
                  <p className="text-sm leading-6 text-white/65">
                    {product.description}
                  </p>

                  <p className="mt-3 text-[0.65rem] uppercase tracking-[0.12em] text-white/40">
                    {product.details}
                  </p>

                  <p className="mt-4 text-lg font-semibold">
                    {product.price}
                  </p>
                </div>

                {product.external ? (
                  <a
                    href={product.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center justify-between gap-5 rounded-full bg-white px-5 py-3 text-[#071a35] transition hover:bg-[#e8e5df]"
                  >
                    <span className="text-[0.65rem] font-bold uppercase tracking-[0.1em]">
                      {product.action}
                    </span>
                    <ArrowUpRight size={17} />
                  </a>
                ) : (
                  <Link
                    to={product.href}
                    className="inline-flex shrink-0 items-center justify-between gap-5 rounded-full bg-white px-5 py-3 text-[#071a35] transition hover:bg-[#e8e5df]"
                  >
                    <span className="text-[0.65rem] font-bold uppercase tracking-[0.1em]">
                      {product.action}
                    </span>
                    <ArrowUpRight size={17} />
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>

        <p className="mt-2 text-[0.65rem] uppercase tracking-[0.15em] text-[#071a35]/35 sm:hidden">
          Deslize para conhecer as publicações
        </p>
      </div>
    </section>
  );
}
