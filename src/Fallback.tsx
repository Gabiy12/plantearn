import { useEffect, useRef, useState } from "react";
import { CropEffect } from "./CropEffect";
import { cropPositions, plantIcon } from "./plantArt";
import { designImage } from "./designs";
import { plotPos, groundTargets, reservedPlots } from "./layout";
import { get, useGame, action, set, tapPlot, notify } from "./state";
import { progress } from "../functions/game.js";
// Orthographic camera basis used by the baked meadow artwork.
const point = (x: number, z: number, y = 0) => [
  930.4296 + 33.59935 * x - 17.7506 * z,
  589.26971 + 10.13151 * x + 19.17751 * z - 31.20217 * y,
];
export default function Fallback() {
  const fx = useGame((s) => s.fx);
  const items = useGame((s) => s.items);
  const f = useGame((s) => s.farm),
    now = useGame((s) => s.now),
    tool = useGame((s) => s.tool),
    sel = useGame((s) => s.selected);
  const [view, V] = useState({ x: 0, y: 0, k: 1 }),
    drag = useRef<any>(null),
    svg = useRef<SVGSVGElement>(null);
  const focusPlot = useGame(s => s.focusPlot);
  useEffect(() => {
    // The 3D canvas also mounts its hidden HTML fallback.
    if (focusPlot === null || svg.current?.closest("canvas")) return;
    const saved = get().farm.layout?.[focusPlot];
    const [x,z] = saved ? [saved.x,saved.z] : plotPos(focusPlot);
    const [cx,cy] = point(x,z);
    V({x:900-cx, y:585-cy, k:1});
    set({focusPlot:null});
  }, [focusPlot]);
  useEffect(() => {
    const fn = (e: Event) =>
      V((v) =>
        (e as CustomEvent).detail === "reset"
          ? { x: 0, y: 0, k: 1 }
          : {
              ...v,
              k: Math.max(
                0.75,
                Math.min(
                  2.8,
                  v.k * ((e as CustomEvent).detail === "in" ? 1.2 : 1 / 1.2),
                ),
              ),
            },
      );
    window.addEventListener("farm-camera", fn);
    return () => window.removeEventListener("farm-camera", fn);
  }, []);
  const polygon = (x: number, z: number, w: number, d: number, y: number) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]
      .map(([a, b]) => point(x + (a * w) / 2, z + (b * d) / 2, y).join(","))
      .join(" ");
  return (
    <svg
      ref={svg}
      className="fallback"
      viewBox="0 0 1800 1170"
      preserveAspectRatio="xMidYMid slice"
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY, view };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !e.buttons) return;
        const r = svg.current!.getBoundingClientRect(),
          ratio = Math.min(1800 / r.width, 1170 / r.height);
        V({
          ...d.view,
          x: d.view.x + (e.clientX - d.x) * ratio,
          y: d.view.y + (e.clientY - d.y) * ratio,
        });
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onWheel={(e) =>
        V((v) => ({
          ...v,
          k: Math.max(0.75, Math.min(2.8, v.k * (e.deltaY < 0 ? 1.07 : 0.94))),
        }))
      }
    >
      <g
        transform={
          "translate(" +
          (900 + view.x) +
          " " +
          (585 + view.y) +
          ") scale(" +
          view.k +
          ") translate(-900 -585)"
        }
      >
        <image
          href={designImage(f.theme)}
          width="1800"
          height="1170"
          onClick={(e) => {
            if (tool !== "place") return;
            const mat = e.currentTarget.getScreenCTM();
            if (!mat) return;
            const v = new DOMPoint(e.clientX, e.clientY).matrixTransform(
              mat.inverse(),
            );
            const o = point(0, 0),
              a = point(1, 0),
              b = point(0, 1),
              dx = v.x - o[0],
              dy = v.y - o[1],
              ax = a[0] - o[0],
              ay = a[1] - o[1],
              bx = b[0] - o[0],
              by = b[1] - o[1],
              det = ax * by - ay * bx;
            void action({
              type: "place",
              id: get().seed,
              x: (dx * by - dy * bx) / det,
              z: (ax * dy - ay * dx) / det,
            });
          }}
        />
        {groundTargets.map((t) => {
          const [x, y] = point(t.x, t.z, 1.3);
          return (
            <ellipse
              key={t.name}
              cx={x}
              cy={y}
              rx={t.r * 38}
              ry={t.r * 26}
              fill="transparent"
              onClick={() => {
                if (t.name === "Storage barn") set({ panel: "Inventory" });
                else if (t.name === "Plant Store")
                  set({ panel: "Plant Store" });
                else if (t.name === "Water well") set({ tool: "water" });
                else notify(t.name);
              }}
            />
          );
        })}
        {reservedPlots(f.plots.length).map(i => {
          const [x,z] = plotPos(i);
          const [cx,cy] = point(x,z,0.2);
          const next = i === f.plots.length;
          return <g key={i}>
            <polygon points={polygon(x,z,2.65,2.72,0.12)}
              fill={next ? "#f9e9a477" : "#68774222"} stroke={next ? "#fff6c9" : "#f9f4ca99"}
              strokeWidth={3} strokeDasharray="10 6" pointerEvents="none"/>
            {next && <g role="button" aria-label={"Unlock plot "+(i+1)} tabIndex={0}
              style={{cursor:"pointer"}} onClick={()=>set({panel:"Unlock plot"})}
              onKeyDown={e=>{if(e.key==="Enter" || e.key===" ") set({panel:"Unlock plot"});}}>
              <circle cx={cx} cy={cy} r={27} fill="#386343" stroke="#fff6ce" strokeWidth={4}/>
              <path d={`M${cx-11} ${cy}h22 M${cx} ${cy-11}v22`} stroke="white" strokeWidth={5} strokeLinecap="round"/>
            </g>}
          </g>;
        })}
        {f.plots.map((p, i) => {
          const saved = f.layout?.[i],
            [x, z] = saved ? [saved.x, saved.z] : plotPos(i),
            pct = p ? progress(p, now) : 0,
            stage = p
              ? Math.max(0, p.stages.filter((v) => pct >= v).length - 1)
              : 0,
            [cx, cy] = point(x, z, 1.5);
          return (
            <g
              key={i}
              role="button"
              tabIndex={0}
              aria-label={"Plot " + (i + 1)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") tapPlot(i);
              }}
              onClick={() => tapPlot(i)}
              style={{ cursor: "pointer" }}
            >
              <polygon
                points={polygon(x, z, 2.7, 2.73, 0.12)}
                fill={
                  sel === i || (tool === "plant" && !p) ? "#f1cb75" : "#9f8054"
                }
              />
              <polygon points={polygon(x, z, 2.5, 2.56, 0.24)} fill="#765437" />
              {[-0.82, -0.28, 0.28, 0.82].map((k) => (
                <polygon
                  key={k}
                  points={polygon(x + k, z, 0.33, 2.38, 0.28)}
                  fill="#936a46"
                />
              ))}
              {p &&
                cropPositions.map(([dx, dz], j) => {
                  const [a, b] = point(x + dx, z + dz, 0.35),
                    s = [0.28, 0.5, 0.75, 1][stage];
                  return (
                    <g
                      key={j}
                      transform={
                        "translate(" + a + " " + b + ") scale(" + s + ")"
                      }
                    >
                      <ellipse
                        cy="1"
                        rx="14"
                        ry="5"
                        fill="#534d31"
                        opacity=".35"
                      />
                      {stage === 0 ? (
                        <ellipse cy="-3" rx="9" ry="6" fill="#bb965e" />
                      ) : (
                        <image
                          href={plantIcon(p.id, items[p.id])}
                          x="-18"
                          y="-35"
                          width="36"
                          height="36"
                        />
                      )}
                    </g>
                  );
                })}
              {fx?.index === i &&
                (fx.type === "water" || fx.type === "harvest") &&
                Date.now() - fx.time < 1500 && (
                  <g
                    key={fx.time}
                    transform={`translate(${cx - 58} ${cy - 42})`}
                    pointerEvents="none"
                  >
                    <CropEffect
                      water={fx.type === "water"}
                      icon={p ? plantIcon(p.id, items[p.id]) : undefined}
                      low
                    />
                  </g>
                )}
              {p && pct === 1 && p.water >= p.needs && (
                <g
                  onClick={(e) => {
                    e.stopPropagation();
                    set({ selected: i });
                    void action({ type: "harvest", index: i });
                  }}
                  transform={"translate(" + cx + " " + cy + ")"}
                >
                  <path
                    d="M-13 -12Q-13 -17 -8 -17H8Q13 -17 13 -12V2Q13 7 7 7H3L0 12L-4 7H-8Q-13 7 -13 2Z"
                    fill="#fff4c3"
                    stroke="#ab934f"
                    strokeWidth="1.5"
                  />
                  <image
                    href={plantIcon(p.id, items[p.id])}
                    x="-11"
                    y="-16"
                    width="22"
                    height="22"
                  />
                </g>
              )}
            </g>
          );
        })}
        {f.objects.map((o, i) => {
          const [x, y] = point(o.x, o.z);
          return (
            <g key={i} transform={"translate(" + x + " " + y + ")"}>
              <ellipse rx="18" ry="9" fill={get().items[o.id]?.color} />
              <text y="-13" textAnchor="middle" fontSize="15">
                {get().items[o.id]?.name}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
