"use client";

import dynamic from "next/dynamic";
import { useReducedMotion } from "motion/react";

// WebGL gradient (shadergradient.co). Loaded only in the browser; a CSS
// gradient sits underneath so it still looks right if WebGL is unavailable.
const Canvas = dynamic(() => import("@shadergradient/react").then((m) => m.ShaderGradientCanvas), { ssr: false });
const Gradient = dynamic(() => import("@shadergradient/react").then((m) => m.ShaderGradient), { ssr: false });

export type ShaderColors = [string, string, string];
const PINK: ShaderColors = ["#ff3d96", "#e4137b", "#7ff5cf"];

export default function ShaderBg({
  calm = false,
  className = "",
  colors = PINK,
  fallback = "blob-bg",
  reflection = 0.1,
  brightness = 1.3,
}: {
  calm?: boolean;
  className?: string;
  colors?: ShaderColors;
  fallback?: string;
  reflection?: number;
  brightness?: number;
}) {
  const still = useReducedMotion();

  return (
    <div className={`absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      <div className={`${fallback} absolute inset-0`} />
      <Canvas style={{ position: "absolute", inset: 0 }} pixelDensity={1} fov={45} pointerEvents="none" lazyLoad>
        <Gradient
          control="props"
          type="plane"
          animate={still ? "off" : "on"}
          uSpeed={calm ? 0.12 : 0.22}
          uStrength={calm ? 2.4 : 3.6}
          uDensity={1.1}
          uFrequency={5.5}
          uAmplitude={0}
          positionX={0}
          positionY={0}
          positionZ={0}
          rotationX={0}
          rotationY={10}
          rotationZ={50}
          color1={colors[0]}
          color2={colors[1]}
          color3={colors[2]}
          reflection={reflection}
          cAzimuthAngle={180}
          cPolarAngle={80}
          cDistance={3.4}
          cameraZoom={9.1}
          lightType="3d"
          brightness={brightness}
          grain="off"
          grainBlending={0}
          envPreset="city"
        />
      </Canvas>
    </div>
  );
}
