"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { formatRM } from "@/lib/prices";

gsap.registerPlugin(useGSAP);

/** A price that counts up from zero once, then shows the exact value. */
export default function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const o = { v: 0 };
      gsap.to(o, {
        v: value,
        duration: 0.8,
        ease: "power2.out",
        onUpdate: () => {
          el.textContent = formatRM(o.v);
        },
        onComplete: () => {
          el.textContent = formatRM(value);
        },
      });
    },
    { dependencies: [value] },
  );

  return (
    <span ref={ref} className={`price ${className ?? ""}`}>
      {formatRM(value)}
    </span>
  );
}
