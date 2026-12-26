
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
  Modules,
  Objections,
  Pricing,
  PricingModal,
  PublicationsMarquee,
} from "@/components";
import Testimonials from "@/components/Testimonials";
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
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const timeout = window.setTimeout(
      () => setVisible(false),
      reducedMotion ? 0 : 1500,
    );

    return () => window.clearTimeout(timeout);
  }, []);

  if (!visible) return null;

  return (
    <div aria-hidden="true" className="brand-intro">
      <div className="brand-intro-content">
        <img
          src="/logo-instituto.png"
          alt=""
          className="brand-intro-logo"
        />

        <span className="brand-intro-name">
          Instituto Acesso Global
        </span>

        <div className="brand-intro-loader">
          <div className="brand-intro-loader-progress" />
        </div>
      </div>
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

        <PublicationsMarquee />

        <Dores onOpenPricing={openPricing} />

        <Modules onOpenPricing={openPricing} />

        <Testimonials />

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
