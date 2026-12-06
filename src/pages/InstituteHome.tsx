
import { useEffect, useRef, useState } from "react";
import {
  About,
  Courses,
  Dores,
  Evanio,
  Faq,
  Footer,
  Header,
  Hero,
  HowItWorks,
  Marquee,
  Modules,
  Objections,
  Pricing,
  PricingModal,
  Presentation,
  PublicationsMarquee,
} from "@/components";
import { useRevealAll } from "@/hooks/use-reveal";

function ScrollProgress() {
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;

    const onScroll = () => {
      cancelAnimationFrame(frame);

      frame = requestAnimationFrame(() => {
        const total =
          document.documentElement.scrollHeight - window.innerHeight;

        const next = total > 0 ? window.scrollY / total : 0;

        progressRef.current?.style.setProperty(
          "transform",
          `scaleX(${next})`,
        );
      });
    };

    onScroll();

    window.addEventListener("scroll", onScroll, {
      passive: true,
    });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-px bg-white/10"
    >
      <div
        ref={progressRef}
        className="h-full origin-left bg-[#bcb8b1]"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}

function BrandIntro() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const delay = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches
      ? 0
      : 700;

    const timeout = window.setTimeout(() => {
      setVisible(false);
    }, delay);

    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div aria-hidden="true" className="brand-intro">
      <span className="brand-intro-mark">AG</span>
      <span className="brand-intro-name">
        Instituto Acesso Global
      </span>
    </div>
  );
}

export default function InstituteHome() {
  useRevealAll();

  const [pricingModalOpen, setPricingModalOpen] = useState(false);

  const openPricing = () => setPricingModalOpen(true);

  return (
    <>
      <BrandIntro />

      <ScrollProgress />

      <Header onOpenPricing={openPricing} />

      <main>
        <Hero onOpenPricing={openPricing} />

        {/* VITRINE EM MOVIMENTO */}
        <PublicationsMarquee />

        <Presentation onOpenPricing={openPricing} />

        <Dores onOpenPricing={openPricing} />

        <Marquee tone="light" />

        <Modules onOpenPricing={openPricing} />

        <About onOpenPricing={openPricing} />

        <Pricing />

        <Evanio />

        <Courses />

        <HowItWorks onOpenPricing={openPricing} />

        <Objections onOpenPricing={openPricing} />

        <Faq onOpenPricing={openPricing} />
      </main>

      <Footer />

      <PricingModal
        open={pricingModalOpen}
        onClose={() => setPricingModalOpen(false)}
      />
    </>
  );
}
