import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  useGLTF,
  Html,
  AdaptiveDpr,
  PerformanceMonitor,
} from "@react-three/drei";
import * as T from "three";
import { cropPositions, plantIcon } from "./plantArt";
import { makeWorld } from "./world";
import { CropEffect } from "./CropEffect";
import { plotPos, groundTargets, reservedPlots } from "./layout";
import {
  useGame,
  get,
  set,
  action,
  tapPlot,
  modelUrl,
  notify,
  type Item,
} from "./state";
import { progress } from "../functions/game.js";
import Fallback from "./Fallback";
export function objectTap(name: string) {
  if (name === "Plant Store" || name === "Storage barn" || name === "Farmhouse")
    set({
      panel:
        name === "Storage barn"
          ? "Inventory"
          : name === "Farmhouse"
            ? "Settings"
            : name,
    });
  else if (name === "Water well") {
    set({ tool: "water" });
    notify("Watering can selected. Tap a crop.");
  } else notify(name);
}
export function Plant({
  id,
  stage,
  item,
}: {
  id: string;
  stage: number;
  item?: Item;
}) {
  const gltf = useGLTF(modelUrl(id, stage, item));
  const model = useMemo(() => {
    const obj = gltf.scene.clone();
    obj.traverse((v) => {
      if (v instanceof T.Mesh) {
        v.castShadow = true;
        v.receiveShadow = true;
      }
    });
    return obj;
  }, [gltf]);
  return <primitive object={model} />;
}
function Bed({ i }: { i: number }) {
  const p = useGame((s) => s.farm.plots[i]),
    now = useGame((s) => s.now),
    selected = useGame((s) => s.selected === i),
    tool = useGame((s) => s.tool),
    items = useGame((s) => s.items),
    fx = useGame((s) => s.fx),
    ref = useRef<T.Group>(null);
  const pct = p ? progress(p, now) : 0,
    stage = p ? Math.max(0, p.stages.filter((v) => pct >= v).length - 1) : 0,
    ready = p && pct === 1 && p.water >= p.needs,
    saved = useGame((s) => s.farm.layout?.[i]),
    [x, z] = saved ? [saved.x, saved.z] : plotPos(i);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.z = Math.sin(clock.elapsedTime * 1.8 + i) * 0.019;
      const elapsed = (Date.now() - (fx?.time || 0)) / 1000;
      if (fx?.index === i && elapsed < 1) {
        ref.current.rotation.z += Math.sin(elapsed * 23) * 0.12 * (1 - elapsed);
        ref.current.scale.setScalar(
          fx.type === "plant" ? 0.3 + 0.7 * elapsed : 1,
        );
      } else ref.current.scale.setScalar(1);
    }
  });
  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => {
        if (e.delta > 4) return;
        e.stopPropagation();
        tapPlot(i);
      }}
    >
      <mesh receiveShadow position-y={0.12}>
        <boxGeometry args={[2.65, 0.24, 2.72]} />
        <meshStandardMaterial
          color={
            selected
              ? "#edbf66"
              : !p && tool === "plant"
                ? "#f5dc8f"
                : "#997c52"
          }
        />
      </mesh>
      <mesh receiveShadow position-y={0.22}>
        <boxGeometry args={[2.49, 0.16, 2.55]} />
        <meshStandardMaterial color="#78523b" />
      </mesh>
      {[-0.83, -0.27, 0.27, 0.83].map((v, k) => (
        <mesh key={v} position={[v, 0.31, 0]}>
          <boxGeometry args={[0.3, 0.1, 2.38]} />
          <meshStandardMaterial color={k % 2 ? "#926543" : "#986e49"} />
        </mesh>
      ))}
      {p && (
        <group ref={ref}>
          <Suspense fallback={null}>
            {cropPositions.map(([x, z], j) => (
              <group
                key={j}
                position={[x, 0.37, z]}
                scale={1.32}
                rotation-y={((j % 2) - 0.5) * 0.5}
              >
                <Plant id={p.id} stage={stage} item={items[p.id]} />
              </group>
            ))}
          </Suspense>
        </group>
      )}
      {fx?.index === i &&
        (fx.type === "water" || fx.type === "harvest") &&
        Date.now() - fx.time < 1500 && (
          <Html
            key={fx.time}
            center
            position={[0, 1.35, 0]}
            style={{ pointerEvents: "none" }}
            zIndexRange={[5, 1]}
          >
            <CropEffect
              icon={p ? plantIcon(p.id, items[p.id]) : undefined}
              water={fx.type === "water"}
              low={get().quality === "Low"}
            />
          </Html>
        )}
      {ready && (
        <Html center position={[0, 1.7, 0]} zIndexRange={[5, 1]}>
          <button
            className="ready-pin"
            aria-label={"Harvest plot " + (i + 1)}
            onClick={() => {
              set({ selected: i });
              void action({ type: "harvest", index: i });
            }}
          >
            <img src={plantIcon(p.id, items[p.id])} alt="" />
          </button>
        </Html>
      )}
    </group>
  );
}
function Atmosphere() {
  const ref = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    ref.current?.children.forEach((v, i) => {
      const t = clock.elapsedTime * 0.37 + i * 1.7;
      v.position.set(
        Math.cos(t) * ((i % 3) + 3),
        1.5 + Math.sin(t * 2) * 0.53,
        (i % 5) + Math.sin(t) * 2,
      );
      v.rotation.y = -t;
      v.scale.x = 0.6 + Math.abs(Math.sin(t * 17)) * 0.5;
    });
  });
  return (
    <group ref={ref}>
      {Array.from({ length: 7 }, (_, i) => (
        <group key={i}>
          {[-1, 1]
            .map((d) => (
              <mesh key={d} rotation-z={d * 0.58} position-x={d * 0.065}>
                <sphereGeometry args={[1, 4, 3]} />
                <meshStandardMaterial color={i % 2 ? "#ffd665" : "#f4e2b3"} />
              </mesh>
            ))
            .map((v, j) => (
              <group key={j} scale={[0.13, 0.085, 0.045]}>
                {v}
              </group>
            ))}
        </group>
      ))}
    </group>
  );
}
function World({ controls }: { controls: React.RefObject<any> }) {
  const farm = useGame((s) => s.farm),
    quality = useGame((s) => s.quality);
  const { root, sails } = useMemo(() => makeWorld(farm.theme), [farm.theme]);
  const { camera, size, gl } = useThree();
  const sky = useRef<T.HemisphereLight>(null);
  const sunlight = useRef<T.DirectionalLight>(null),
    clouds = useRef<T.Group>(null),
    birds = useRef<T.Group>(null);
  useEffect(() => {
    const cam = camera as T.OrthographicCamera;
    cam.zoom = Math.max(
      12,
      Math.min(size.width / (size.width < 700 ? 28 : 38), size.height / 23),
    );
    cam.updateProjectionMatrix();
  }, [size, camera]);
  useEffect(() => {
    controls.current?.target.set(-0.8, 0, 0.2);
    controls.current?.update();
  }, [controls]);
  useFrame(({ clock }) => {
    const index = get().focusPlot;
    const orbit = controls.current;
    if (index !== null && orbit && farm.plots.length > index) {
      const saved = farm.layout?.[index];
      const [x, z] = saved ? [saved.x, saved.z] : plotPos(index);
      const target = new T.Vector3(x, 0.25, z);
      orbit.object.position.add(target.clone().sub(orbit.target));
      orbit.target.copy(target);
      orbit.update();
      set({ focusPlot: null });
    }
    sails.rotation.z = clock.elapsedTime * 0.25;
    const day = (1 + Math.cos(clock.elapsedTime / 110)) / 2;
    if (sunlight.current) {
      sunlight.current.intensity = 0.16 + day * 2.54;
      sunlight.current.color.setRGB(
        0.42 + day * 0.58,
        0.55 + day * 0.34,
        1 - day * 0.24,
      );
      sunlight.current.position.x = -17 + 9 * Math.sin(clock.elapsedTime / 110);
    }
    if (sky.current) {
      sky.current.intensity = 0.5 + day * 1.15;
      sky.current.color.setRGB(
        0.28 + day * 0.72,
        0.43 + day * 0.48,
        1 - day * 0.21,
      );
    }
    if (clouds.current)
      clouds.current.position.x = Math.sin(clock.elapsedTime / 42) * 13;
    if (birds.current) {
      birds.current.position.set(
        Math.sin(clock.elapsedTime * 0.11) * 16,
        9,
        -17 + Math.cos(clock.elapsedTime * 0.11) * 5,
      );
      birds.current.rotation.y = clock.elapsedTime * 0.11;
    }
  });
  useEffect(() => {
    gl.domElement.addEventListener("webglcontextlost", lost);
    function lost(e: Event) {
      e.preventDefault();
      set({ quality: "2D" });
    }
    return () => gl.domElement.removeEventListener("webglcontextlost", lost);
  }, [gl]);
  return (
    <>
      <color attach="background" args={["#b5c99a"]} />
      <fog attach="fog" args={["#c9d6a8", 63, 107]} />
      <hemisphereLight ref={sky} args={["#fff3d8", "#a1ae86", 1.65]} />
      <directionalLight
        ref={sunlight}
        position={[-17, 29, 13]}
        intensity={2.7}
        color="#fff1d4"
        castShadow={quality !== "Low"}
        shadow-mapSize-width={quality === "High" ? 4096 : 2048}
        shadow-mapSize-height={quality === "High" ? 4096 : 2048}
        shadow-camera-left={-31}
        shadow-camera-right={31}
        shadow-camera-top={29}
        shadow-camera-bottom={-29}
        shadow-bias={-0.00035}
        shadow-normalBias={0.04}
      />
      <primitive
        object={root}
        onClick={(e: any) => {
          if (e.delta > 4) return;
          const { x, z } = e.point;
          if (get().tool === "place") {
            void action({ type: "place", id: get().seed, x, z });
            return;
          }
          const target = groundTargets.find(
            (t) => Math.hypot(t.x - x, t.z - z) < t.r,
          );
          if (target) objectTap(target.name);
          else if (e.object?.userData.labels?.[e.instanceId])
            notify(e.object.userData.labels[e.instanceId]);
          else set({ selected: null });
        }}
      />
      {reservedPlots(farm.plots.length).map(i => {
        const [x,z] = plotPos(i);
        const next = i === farm.plots.length;
        return <group key={i} position={[x,0.1,z]}>
          <mesh rotation-x={-Math.PI/2} raycast={()=>null}>
            <planeGeometry args={[2.65,2.72]}/>
            <meshBasicMaterial color={next?"#f9e9a4":"#687742"} transparent opacity={next?0.45:0.15} depthWrite={false}/>
          </mesh>
          <mesh rotation-x={-Math.PI/2} position-y={0.01} raycast={()=>null}>
            <ringGeometry args={[1.78,1.87,4,1,Math.PI/4]}/>
            <meshBasicMaterial color="#fff6c9" transparent opacity={next?1:0.55}/>
          </mesh>
          {next && <Html center position={[0,0.4,0]} zIndexRange={[5,1]}>
            <button className="unlock-plot" aria-label={"Unlock plot "+(i+1)}
              onClick={()=>set({panel:"Unlock plot"})}>+</button>
          </Html>}
        </group>;
      })}
      {farm.plots.map((_, i) => (
        <Bed key={i} i={i} />
      ))}
      {farm.objects.map((o, i) => (
        <Decoration key={i} {...o} />
      ))}
      {quality !== "Low" && <Atmosphere />}
      <group ref={clouds}>
        {[-24, 3, 27].map((x, i) => (
          <group key={x} position={[x, 14 + i, -30]}>
            {[0, 1, 2].map((j) => (
              <mesh
                position={[j * 1.6, (j % 2) * 0.5, 0]}
                key={j}
                scale={[2.3, 1.15, 1.4]}
              >
                <icosahedronGeometry args={[1, 1]} />
                <meshLambertMaterial color="#f7f3dc" />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      <group ref={birds}>
        {[0, 1, 2].map((i) => (
          <group key={i} position={[i * 1.5, i * 0.3, i * 0.65]}>
            {[-1, 1].map((d) => (
              <mesh
                key={d}
                position-x={d * 0.21}
                rotation-z={d * 0.3}
                scale={[0.28, 0.05, 0.11]}
              >
                <icosahedronGeometry />
                <meshBasicMaterial color="#5c675a" />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      <OrbitControls
        ref={controls}
        makeDefault
        minZoom={9}
        maxZoom={85}
        minPolarAngle={0.4}
        maxPolarAngle={1.14}
        enableDamping
        dampingFactor={0.12}
        mouseButtons={{
          LEFT: T.MOUSE.PAN,
          MIDDLE: T.MOUSE.DOLLY,
          RIGHT: T.MOUSE.ROTATE,
        }}
      />
      <AdaptiveDpr pixelated />
      <AutoQuality />
    </>
  );
}
function AutoQuality() {
  const quality = useGame((s) => s.quality),
    adjust = useThree((s) => s.setDpr);
  if (quality !== "Auto") return null;
  return (
    <PerformanceMonitor
      onChange={({ factor }) =>
        adjust(
          Math.max(
            0.7,
            Math.min(window.devicePixelRatio, 1.6) * (0.55 + 0.45 * factor),
          ),
        )
      }
    />
  );
}
function Decoration({ x, z, id }: { x: number; z: number; id: string }) {
  const isHouse = ["greenhouse", "house", "storage"].includes(id);
  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => {
        e.stopPropagation();
        if (id === "storage") set({ panel: "Inventory" });
        else if (id === "greenhouse") set({ panel: "Plant Store" });
        else notify(get().items[id]?.name || id);
      }}
    >
      {isHouse ? (
        <>
          <mesh position-y={0.7}>
            <boxGeometry args={[1.9, 1.4, 1.6]} />
            <meshStandardMaterial color={get().items[id]?.color} />
          </mesh>
          <mesh position-y={1.7} rotation-y={Math.PI / 4}>
            <coneGeometry args={[1.6, 1, 4]} />
            <meshStandardMaterial color="#788f78" />
          </mesh>
        </>
      ) : id === "pond" ? (
        <mesh scale={[2, 0.12, 1.4]}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#72b5b1" />
        </mesh>
      ) : (
        <Plant id="sunflower" stage={3} />
      )}
    </group>
  );
}
export function Preview({
  id,
  item,
  stage = 3,
}: {
  id: string;
  item?: Item;
  stage?: number;
}) {
  return (
    <Guard fallback={<span>{item?.name}</span>}>
      <Canvas camera={{ position: [1.7, 1.5, 2.5], fov: 35 }} dpr={[1, 1.5]}>
        <ambientLight intensity={2} />
        <directionalLight position={[2, 3, 2]} intensity={2} />
        <Suspense fallback={null}>
          {id === "plots" ? (
            <group position-y={0.35}>
              <mesh>
                <boxGeometry args={[1.45, 0.2, 1.45]} />
                <meshStandardMaterial color="#785338" />
              </mesh>
              {[-0.48, -0.16, 0.16, 0.48].map((x) => (
                <mesh key={x} position={[x, 0.13, 0]}>
                  <boxGeometry args={[0.18, 0.09, 1.34]} />
                  <meshStandardMaterial color="#9b7249" />
                </mesh>
              ))}
            </group>
          ) : item?.kind === "decor" ? (
            <group scale={0.55}>
              <Decoration x={0} z={0} id={id} />
            </group>
          ) : (
            <Plant id={id} stage={stage} item={item} />
          )}
        </Suspense>
        <OrbitControls
          target={[0, 0.5, 0]}
          enablePan={false}
          enableZoom={false}
          autoRotate
        />
      </Canvas>
    </Guard>
  );
}
class Guard extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
export default function Scene() {
  const controls = useRef<any>(null),
    quality = useGame((s) => s.quality);
  const [loaded, load] = useState(false);
  useEffect(() => {
    const fn = (e: Event) => {
      const c = controls.current;
      if (!c) return;
      const cmd = (e as CustomEvent).detail;
      if (cmd === "reset") {
        c.target.set(-0.8, 0, 0.2);
        c.object.position.set(16, 25, 32);
        c.object.zoom = Math.max(
          12,
          Math.min(
            c.domElement.clientWidth /
              (c.domElement.clientWidth < 700 ? 28 : 38),
            c.domElement.clientHeight / 23,
          ),
        );
      } else
        c.object.zoom = T.MathUtils.clamp(
          c.object.zoom * (cmd === "in" ? 1.2 : 1 / 1.2),
          9,
          85,
        );
      c.object.updateProjectionMatrix();
      c.update();
    };
    window.addEventListener("farm-camera", fn);
    return () => window.removeEventListener("farm-camera", fn);
  }, []);
  const fallback = <Fallback />;
  if (quality === "2D") return fallback;
  return (
    <Guard fallback={fallback}>
      <Canvas
        orthographic
        shadows={quality !== "Low"}
        camera={{ position: [16, 25, 32], near: 0.1, far: 160, zoom: 25 }}
        dpr={quality === "Low" ? 1 : [1, quality === "High" ? 2 : 1.5]}
        onCreated={({ gl }) => {
          gl.shadowMap.type = T.PCFSoftShadowMap;
          load(true);
        }}
        fallback={fallback}
      >
        <World controls={controls} />
      </Canvas>
      {!loaded && (
        <div className="loading">
          Growing your farm… <progress />
        </div>
      )}
    </Guard>
  );
}
