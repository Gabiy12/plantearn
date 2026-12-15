import { lazy, Suspense, useState } from "react";
import { useGame } from "./state";
import Fallback from "./Fallback";
const Scene = lazy(() => import("./Scene"));
function hasWebGL() {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    if (!context) return false;
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
export default function Viewport() {
  const quality = useGame((s) => s.quality),
    [supported] = useState(hasWebGL);
  return quality === "2D" || !supported ? (
    <Fallback />
  ) : (
    <Suspense
      fallback={
        <div className="loading">
          Loading Willow Creek <progress />
        </div>
      }
    >
      <Scene />
    </Suspense>
  );
}
