
const testimonials = [
  {
    number: "01",
    src: "/videos/depoimento-01-novo.mp4",
  },
  {
    number: "02",
    src: "/videos/depoimento-02-novo.mp4",
  },
  {
    number: "03",
    src: "/videos/depoimento-03-novo.mp4",
  },
  {
    number: "04",
    src: "/videos/depoimento-04-novo.mp4",
  },
];

export default function Testimonials() {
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

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {testimonials.map((testimonial) => (
            <article
              key={testimonial.number}
              className="group min-w-0"
            >
              <div className="relative overflow-hidden border border-white/10 bg-black">
                <video
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-[4/5] w-full object-contain"
                >
                  <source
                    src={testimonial.src}
                    type="video/mp4"
                  />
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
