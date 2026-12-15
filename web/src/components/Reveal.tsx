"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/**
 * Fades its [data-reveal] descendants up into place, one after another (including ones added later).
 * Hidden-before-animate is handled by CSS (html.js [data-reveal]); with reduced motion they simply appear.
 */
export default function Reveal({ children, className, as: Tag = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "section" | "ul" | "ol" }) {
  const ref = useRef<HTMLElement>(null);

  // Runs after every render, and only animates elements it hasn't revealed yet, so content that
  // appears later (after an area change or a new search) is shown too instead of staying hidden.
  useGSAP(
    () => {
      const els = gsap.utils.toArray<HTMLElement>("[data-reveal]:not([data-revealed])", ref.current);
      if (els.length === 0) return;
      els.forEach((el) => el.setAttribute("data-revealed", ""));
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(els, { autoAlpha: 1 });
        return;
      }
      gsap.fromTo(
        els,
        { autoAlpha: 0, y: 14 },
        { autoAlpha: 1, y: 0, duration: 0.5, ease: "power2.out", stagger: 0.04, clearProps: "transform" },
      );
    },
    { scope: ref, dependencies: [children] },
  );

  return (
    <Tag ref={ref as never} className={className}>
      {children}
    </Tag>
  );
}
