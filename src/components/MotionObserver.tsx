"use client";

import { useEffect } from "react";

const revealSelector = "[data-reveal], .feature-card, .release-card, .management-card, .audition-choice-card, .audition-call-card, .audition-form, .content-block, .announcement, .inner-hero, .artist-profile, .admin-card, .admin-record, .admin-metric, .audition-feedback, .admin-status, .artist-crop-backdrop";

export default function MotionObserver() {
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observed = new WeakSet<Element>();
    let intersectionObserver: IntersectionObserver | null = null;

    const reveal = (element: Element) => {
      element.classList.remove("pn-motion-pending");
      element.classList.add("pn-motion-visible");
      intersectionObserver?.unobserve(element);
    };

    if ("IntersectionObserver" in window && !reducedMotion.matches) {
      intersectionObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) reveal(entry.target);
        }
      }, { threshold: 0.08, rootMargin: "0px 0px -7% 0px" });
    }

    const prepare = (element: Element) => {
      if (observed.has(element)) return;
      observed.add(element);
      const delay = element.getAttribute("data-reveal-delay");
      if (delay && element instanceof HTMLElement) element.style.setProperty("--pn-reveal-delay", `${delay}ms`);

      if (!intersectionObserver || element.getBoundingClientRect().top < window.innerHeight * 0.9) {
        reveal(element);
        return;
      }
      element.classList.add("pn-motion-pending");
      intersectionObserver.observe(element);
    };

    const scan = (root: ParentNode) => {
      if (root instanceof Element && root.matches(revealSelector)) prepare(root);
      root.querySelectorAll(revealSelector).forEach(prepare);
    };

    scan(document);
    const mutationObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) mutation.addedNodes.forEach((node) => {
        if (node instanceof Element) scan(node);
      });
    });
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    const revealAll = () => {
      if (reducedMotion.matches) document.querySelectorAll(revealSelector).forEach(reveal);
    };
    reducedMotion.addEventListener("change", revealAll);

    return () => {
      mutationObserver.disconnect();
      intersectionObserver?.disconnect();
      reducedMotion.removeEventListener("change", revealAll);
    };
  }, []);

  return null;
}
