"use client";

import { useEffect } from "react";

/**
 * Shared bits for the "liquid glass" surfaces (phone tab bar, phone menu).
 * Renders the SVG lens filter once and, on Chromium (not iPhones), adds `liquid-lens` to <html>
 * so the CSS can bend what's behind the glass. Safari would drop the whole blur if it saw that filter.
 */
export default function LiquidDefs() {
  useEffect(() => {
    const ua = navigator.userAgent;
    if (/Chrome\//.test(ua) && !/iPhone|iPad|iPod/.test(ua)) document.documentElement.classList.add("liquid-lens");
  }, []);
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <filter id="liquid-refract" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves="2" seed="11" result="noise" />
        <feGaussianBlur in="noise" stdDeviation="3" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale="64" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
