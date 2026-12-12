"use client";

// The King's throne room (General mode): the hall where the General speaks
// to the King. The camera walks in from the doors to the foot of the dais;
// the King sits back when pleased, leans forward when cross, and stands when
// furious, and his guards step forward as his anger grows. When he passes a
// sentence (the cells, or the headsman) the guards march on the General.
import { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Color, MathUtils, type Group, type PointLight } from "three";

export type ThroneMood = "pleased" | "calm" | "cross" | "furious";
export type ThroneFate = null | "cells" | "execute";

// Where the camera stands once inside, and where it starts (at the doors).
const INSIDE = { x: 0, y: 1.75, z: 3.2 };
const DOORS = { x: 0, y: 2.4, z: 15 };
const THRONE = { x: 0, y: 1.9, z: -6.2 };
export const ENTRY_SECONDS = 3.4;

const STONE = "#5b5650";
const STONE_DARK = "#3d3934";
const GOLD = "#d9a634";
const RED = "#8e1b1b";

function Pillar({ x, z, torch, fast }: { x: number; z: number; torch: boolean; fast: boolean }) {
  const light = useRef<PointLight>(null);
  const flame = useRef<Group>(null);
  const seed = useMemo(() => Math.abs(x * 13.1 + z * 7.7), [x, z]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed;
    const f = 0.85 + Math.sin(t * 9.3) * 0.08 + Math.sin(t * 23.1) * 0.05;
    if (light.current) light.current.intensity = 5.5 * f;
    if (flame.current) flame.current.scale.setScalar(0.9 + (f - 0.85) * 2.2);
  });
  const side = x > 0 ? -1 : 1;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[1.1, 0.4, 1.1]} />
        <meshStandardMaterial color={STONE_DARK} roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.2, 0]}>
        <cylinderGeometry args={[0.38, 0.44, 5.8, 10]} />
        <meshStandardMaterial color={STONE} roughness={0.85} />
      </mesh>
      <mesh position={[0, 6.2, 0]}>
        <boxGeometry args={[1.1, 0.35, 1.1]} />
        <meshStandardMaterial color={STONE_DARK} roughness={0.9} />
      </mesh>
      {torch && (
        <group position={[side * 0.55, 2.7, 0]}>
          <mesh rotation={[0, 0, side * -0.4]}>
            <cylinderGeometry args={[0.05, 0.04, 0.6, 6]} />
            <meshStandardMaterial color="#4a2f1b" />
          </mesh>
          <group ref={flame} position={[side * 0.12, 0.38, 0]}>
            <mesh>
              <coneGeometry args={[0.11, 0.32, 6]} />
              <meshBasicMaterial color="#ffb347" />
            </mesh>
            <mesh position={[0, -0.04, 0]}>
              <sphereGeometry args={[0.08, 6, 6]} />
              <meshBasicMaterial color="#fff1b8" />
            </mesh>
          </group>
          {!fast && <pointLight ref={light} position={[side * 0.2, 0.5, 0]} color="#ffa24a" distance={9} decay={1.6} intensity={5} />}
        </group>
      )}
    </group>
  );
}

function Banner({ x, color }: { x: number; color: string }) {
  return (
    <group position={[x, 5.2, -8.85]}>
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[1.5, 3.8, 0.05]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.5, 0.04]}>
        <boxGeometry args={[0.7, 0.7, 0.02]} />
        <meshStandardMaterial color={GOLD} metalness={0.4} roughness={0.5} />
      </mesh>
      <mesh position={[0, -2.05, 0]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[1.06, 1.06, 0.05]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.95, 0.05]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.05, 0.05, 1.8, 6]} />
        <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

// A block person: body, head, arms; a crown or a helmet and spear.
function King({ mood, fate }: { mood: ThroneMood; fate: ThroneFate }) {
  const body = useRef<Group>(null);
  const arm = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const b = body.current;
    if (!b) return;
    const stand = mood === "furious" || !!fate;
    const lean = mood === "pleased" ? -0.12 : mood === "calm" ? 0 : mood === "cross" ? 0.22 : 0.3;
    const k = 1 - Math.exp(-dt * 4);
    b.position.y = MathUtils.lerp(b.position.y, stand ? 0.55 : 0, k);
    b.position.z = MathUtils.lerp(b.position.z, stand ? 0.45 : 0, k);
    b.rotation.x = MathUtils.lerp(b.rotation.x, lean, k);
    // Breathing, and when angry a jab of the arm.
    b.scale.y = 1 + Math.sin(clock.elapsedTime * 2) * 0.012;
    if (arm.current) {
      const point = fate ? -1.5 : mood === "furious" ? -1.1 + Math.sin(clock.elapsedTime * 5) * 0.25 : mood === "cross" ? -0.5 : -0.15;
      arm.current.rotation.x = MathUtils.lerp(arm.current.rotation.x, point, k);
    }
  });
  return (
    <group position={[THRONE.x, 1.15, THRONE.z + 0.35]}>
      <group ref={body}>
        {/* Robe and ermine */}
        <mesh position={[0, 0.55, 0]}>
          <boxGeometry args={[0.95, 1.2, 0.6]} />
          <meshStandardMaterial color="#5b2a86" roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.1, 0.02]}>
          <boxGeometry args={[1.05, 0.22, 0.66]} />
          <meshStandardMaterial color="#f2eee4" roughness={0.9} />
        </mesh>
        {/* Head, beard, crown */}
        <mesh position={[0, 1.48, 0]}>
          <boxGeometry args={[0.48, 0.5, 0.46]} />
          <meshStandardMaterial color="#e0ac69" roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.3, 0.2]}>
          <boxGeometry args={[0.44, 0.3, 0.12]} />
          <meshStandardMaterial color="#9a9a9a" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.8, 0]}>
          <cylinderGeometry args={[0.28, 0.28, 0.18, 8, 1, true]} />
          <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.3} side={2} emissive={GOLD} emissiveIntensity={0.15} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[Math.sin((i / 5) * Math.PI * 2) * 0.27, 1.95, Math.cos((i / 5) * Math.PI * 2) * 0.27]}>
            <coneGeometry args={[0.06, 0.16, 4]} />
            <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.3} />
          </mesh>
        ))}
        {/* Arms: the right one points */}
        <mesh position={[-0.6, 0.7, 0.1]}>
          <boxGeometry args={[0.24, 0.8, 0.26]} />
          <meshStandardMaterial color="#5b2a86" />
        </mesh>
        <group ref={arm} position={[0.6, 1.05, 0.05]}>
          <mesh position={[0, -0.35, 0]}>
            <boxGeometry args={[0.24, 0.8, 0.26]} />
            <meshStandardMaterial color="#5b2a86" />
          </mesh>
          <mesh position={[0, -0.8, 0]}>
            <boxGeometry args={[0.2, 0.18, 0.2]} />
            <meshStandardMaterial color="#e0ac69" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function Guard({ home, out, toward, step, fate, delay }: { home: [number, number]; out: [number, number]; toward: number; step: number; fate: ThroneFate; delay: number }) {
  const g = useRef<Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame(({ clock }, dt) => {
    const me = g.current;
    if (!me) return;
    let x = MathUtils.lerp(home[0], out[0], step);
    let z = MathUtils.lerp(home[1], out[1], step);
    if (fate) {
      // March on the General (the camera), one after another.
      if (t0.current === null) t0.current = clock.elapsedTime;
      const u = MathUtils.clamp((clock.elapsedTime - t0.current - delay) / 2.6, 0, 1);
      x = MathUtils.lerp(x, x * 0.25, u);
      z = MathUtils.lerp(z, INSIDE.z - 1.6, u);
    } else t0.current = null;
    const k = 1 - Math.exp(-dt * 3);
    const moving = Math.hypot(x - me.position.x, z - me.position.z) > 0.02;
    me.position.x = MathUtils.lerp(me.position.x, x, k);
    me.position.z = MathUtils.lerp(me.position.z, z, k);
    me.position.y = moving ? Math.abs(Math.sin(clock.elapsedTime * 9)) * 0.06 : 0;
    me.rotation.y = MathUtils.lerp(me.rotation.y, fate ? Math.atan2(INSIDE.x - me.position.x, INSIDE.z - me.position.z) : toward, k);
  });
  return (
    <group ref={g} position={[home[0], 0, home[1]]}>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[0.5, 0.9, 0.34]} />
        <meshStandardMaterial color="#2f3640" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.25, 0]}>
        <boxGeometry args={[0.62, 0.8, 0.4]} />
        <meshStandardMaterial color={RED} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.27, 0.21]}>
        <boxGeometry args={[0.2, 0.36, 0.02]} />
        <meshStandardMaterial color={GOLD} />
      </mesh>
      <mesh position={[0, 1.88, 0]}>
        <boxGeometry args={[0.38, 0.4, 0.38]} />
        <meshStandardMaterial color="#e0ac69" />
      </mesh>
      <mesh position={[0, 2.06, 0]}>
        <cylinderGeometry args={[0.24, 0.26, 0.26, 8]} />
        <meshStandardMaterial color="#9aa3ad" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0.42, 1.55, 0.05]}>
        <cylinderGeometry args={[0.03, 0.03, 3.1, 6]} />
        <meshStandardMaterial color="#6b4a2b" />
      </mesh>
      <mesh position={[0.42, 3.15, 0.05]}>
        <coneGeometry args={[0.07, 0.3, 4]} />
        <meshStandardMaterial color="#c9d1d9" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  );
}

// The camera: in through the doors, then a slow breath; closer when he is
// angry. When a sentence falls the guards come for the General: for the
// headsman they drag the view off out of the hall (the screen fades: nothing
// more is shown); for the cells, the view cuts to the dungeon, where the
// General is thrown into a cell and the barred door slams shut.
export const FATE = { seize: 2.6, dragEnd: 5.2, cut: 3, thrown: 3.8, slam: 4.7 };
const CELL = { x: 40, z: 0 };
function Camera({ skip, fate, mood }: { skip: boolean; fate: ThroneFate; mood: ThroneMood }) {
  const { camera } = useThree();
  const start = useRef<number | null>(null);
  const fateAt = useRef<number | null>(null);
  useFrame(({ clock }) => {
    if (start.current === null) start.current = clock.elapsedTime;
    const t = clock.elapsedTime - start.current;
    const u = skip ? 1 : MathUtils.smoothstep(t / ENTRY_SECONDS, 0, 1);
    const push = mood === "furious" ? 0.9 : mood === "cross" ? 0.4 : 0;
    let x = MathUtils.lerp(DOORS.x, INSIDE.x, u) + Math.sin(t * 0.3) * 0.12;
    let y = MathUtils.lerp(DOORS.y, INSIDE.y, u) + Math.sin(t * 0.5) * 0.04;
    let z = MathUtils.lerp(DOORS.z, INSIDE.z - push, u);
    let look = { x: THRONE.x, y: THRONE.y + 0.3, z: THRONE.z };
    if (fate) {
      if (fateAt.current === null) fateAt.current = clock.elapsedTime;
      const f = clock.elapsedTime - fateAt.current;
      const shake = Math.max(0, 1 - Math.abs(f - FATE.seize) / 0.8) * 0.1;
      x += (Math.random() - 0.5) * shake;
      y += (Math.random() - 0.5) * shake;
      if (fate === "execute") {
        // Seized, and dragged backwards down the hall and out of the side door.
        const d = MathUtils.smoothstep(f, FATE.seize, FATE.dragEnd);
        x += d * 5.5;
        z += d * 5;
        y -= d * 0.6;
        look = { x: THRONE.x + d * 2, y: look.y - d * 1.4, z: THRONE.z + d * 4 };
      } else if (f >= FATE.cut) {
        // The dungeon: in through the cell door, thrown to the straw, then a
        // look back at the door as it slams.
        const throwU = MathUtils.smoothstep(f, FATE.cut, FATE.thrown);
        const turn = MathUtils.smoothstep(f, FATE.thrown + 0.2, FATE.slam - 0.1);
        x = CELL.x;
        y = MathUtils.lerp(1.7, 0.55, throwU) + Math.max(0, 1 - Math.abs(f - FATE.slam) / 0.4) * (Math.random() - 0.5) * 0.08;
        z = MathUtils.lerp(CELL.z + 3, CELL.z - 0.6, throwU);
        const ahead = { x: CELL.x, y: 0.2, z: CELL.z - 4 };
        const back = { x: CELL.x + 0.3, y: 1.1, z: CELL.z + 3 };
        look = { x: MathUtils.lerp(ahead.x, back.x, turn), y: MathUtils.lerp(ahead.y, back.y, turn), z: MathUtils.lerp(ahead.z, back.z, turn) };
      }
    } else fateAt.current = null;
    camera.position.set(x, y, z);
    camera.lookAt(look.x, look.y, look.z);
  });
  return null;
}

// A cell in the dungeon (only built when the General is thrown in one).
function Dungeon({ fast }: { fast: boolean }) {
  const door = useRef<Group>(null);
  const guard = useRef<Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame(({ clock }) => {
    if (t0.current === null) t0.current = clock.elapsedTime;
    const f = clock.elapsedTime - t0.current;
    // Swung open into the passage, then slammed shut on its hinge.
    const shut = MathUtils.smoothstep(f, FATE.slam - 0.35, FATE.slam);
    if (door.current) door.current.rotation.y = MathUtils.lerp(-1.75, 0, shut);
    if (guard.current) guard.current.position.x = MathUtils.lerp(-0.2, 0.9, MathUtils.smoothstep(f, FATE.slam, FATE.slam + 0.8));
  });
  const bars = (n: number, from: number) =>
    Array.from({ length: n }, (_, i) => (
      <mesh key={i} position={[from + i * 0.26, 1.4, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 2.8, 6]} />
        <meshStandardMaterial color="#3a3f45" metalness={0.7} roughness={0.4} />
      </mesh>
    ));
  return (
    <group position={[CELL.x, 0, CELL.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6, 10]} />
        <meshStandardMaterial color="#3b352e" roughness={1} />
      </mesh>
      <mesh position={[0, 3, -2.4]}>
        <boxGeometry args={[4, 6, 0.3]} />
        <meshStandardMaterial color="#2e2a25" roughness={1} />
      </mesh>
      {[-1.9, 1.9].map((x) => (
        <mesh key={x} position={[x, 3, 0]}>
          <boxGeometry args={[0.3, 6, 5]} />
          <meshStandardMaterial color="#2e2a25" roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, 2.9, 0.4]}>
        <boxGeometry args={[4, 0.2, 5.6]} />
        <meshStandardMaterial color="#26221e" />
      </mesh>
      {/* The straw, a chain, a slit of light */}
      <mesh position={[-0.6, 0.08, -1.4]}>
        <boxGeometry args={[1.6, 0.16, 1]} />
        <meshStandardMaterial color="#9c8442" roughness={1} />
      </mesh>
      <mesh position={[1.2, 1.6, -2.2]} rotation={[0, 0, 0.2]}>
        <torusGeometry args={[0.12, 0.03, 6, 10]} />
        <meshStandardMaterial color="#555" metalness={0.6} />
      </mesh>
      <mesh position={[0.4, 2.3, -2.24]}>
        <boxGeometry args={[0.5, 0.12, 0.02]} />
        <meshBasicMaterial color="#b9c7d6" />
      </mesh>
      {/* The bars, and the barred door that slams */}
      <group position={[0, 0, 2.2]}>
        {bars(5, -1.7)}
        {bars(2, 1.4)}
        <mesh position={[0, 2.75, 0]}>
          <boxGeometry args={[3.8, 0.1, 0.1]} />
          <meshStandardMaterial color="#3a3f45" metalness={0.7} />
        </mesh>
        {/* The door fills the gap between the fixed bars (x -0.53 to 1.27), hinged on its left */}
        <group ref={door} position={[-0.53, 0, 0.08]} rotation={[0, -1.75, 0]}>
          {bars(7, 0.13)}
          {[0.35, 1.4, 2.5].map((y) => (
            <mesh key={y} position={[0.9, y, 0]}>
              <boxGeometry args={[1.8, 0.08, 0.06]} />
              <meshStandardMaterial color="#3a3f45" metalness={0.7} />
            </mesh>
          ))}
        </group>
      </group>
      {/* The guard who threw you in, walking off down the passage */}
      <group ref={guard} position={[-0.2, 0, 3.3]}>
        <mesh position={[0, 0.85, 0]}>
          <boxGeometry args={[0.5, 1.1, 0.3]} />
          <meshStandardMaterial color="#6b1f1f" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.6, 0]}>
          <sphereGeometry args={[0.2, 10, 8]} />
          <meshStandardMaterial color="#d8a982" />
        </mesh>
        <mesh position={[0, 1.75, 0]}>
          <coneGeometry args={[0.24, 0.3, 8]} />
          <meshStandardMaterial color="#8d939a" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[0.32, 1.1, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 2.2, 5]} />
          <meshStandardMaterial color="#5a4632" />
        </mesh>
      </group>
      {/* A torch in the passage outside */}
      <mesh position={[1.4, 2.1, 3.6]}>
        <coneGeometry args={[0.1, 0.3, 6]} />
        <meshBasicMaterial color="#ffb347" />
      </mesh>
      <pointLight position={[1.2, 2.2, 3.3]} intensity={fast ? 6 : 9} distance={9} decay={1.5} color="#ff9a3c" />
    </group>
  );
}

// The light of the hall, redder when he is angry or a sentence falls.
function Mood({ mood, fate, fast }: { mood: ThroneMood; fate: ThroneFate; fast: boolean }) {
  const amb = useRef<import("three").HemisphereLight>(null);
  const target = useMemo(() => new Color(), []);
  useFrame((_, dt) => {
    const l = amb.current;
    if (!l) return;
    target.set(fate === "execute" ? "#ff6a5c" : fate === "cells" ? "#8a9ab4" : mood === "furious" ? "#ffb0a0" : mood === "cross" ? "#ffd8b8" : "#fff1dc");
    l.color.lerp(target, 1 - Math.exp(-dt * 2));
  });
  return (
    <>
      <hemisphereLight ref={amb} args={["#fff1dc", "#2a1d14", fast ? 1.6 : 0.75]} />
      <directionalLight position={[0, 9, 4]} intensity={fast ? 0.9 : 0.6} color="#ffe2b0" />
      {!fast && <pointLight position={[0, 4.5, THRONE.z + 1.5]} intensity={8} distance={10} color="#ffcf7a" />}
    </>
  );
}

export function ThroneRoom({ mood, fate, skip, fast }: { mood: ThroneMood; fate: ThroneFate; skip: boolean; fast: boolean }) {
  // The guards come forward as his anger grows (0: at their posts).
  const step = fate ? 1 : mood === "furious" ? 1 : mood === "cross" ? 0.45 : 0;
  const pillars = [-6, -2, 2, 6, 10];
  return (
    <Canvas dpr={fast ? 1 : [1, 1.5]} gl={{ antialias: !fast }} camera={{ position: [DOORS.x, DOORS.y, DOORS.z], fov: 48, near: 0.1, far: 80 }}>
      <color attach="background" args={["#120c08"]} />
      <fog attach="fog" args={[fate === "execute" ? "#2a0806" : "#120c08", 10, 30]} />
      <Mood mood={mood} fate={fate} fast={fast} />
      <Camera skip={skip} fate={fate} mood={mood} />
      {/* Floor, carpet, walls */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 2]}>
        <planeGeometry args={[14, 26]} />
        <meshStandardMaterial color="#4b443c" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 3.4]}>
        <planeGeometry args={[2.2, 20]} />
        <meshStandardMaterial color={RED} roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 3.4]}>
        <planeGeometry args={[1.7, 20]} />
        <meshStandardMaterial color="#a3262a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 4, -9]}>
        <boxGeometry args={[14, 8, 0.3]} />
        <meshStandardMaterial color={STONE_DARK} roughness={0.95} />
      </mesh>
      {[-7, 7].map((x) => (
        <mesh key={x} position={[x, 4, 2]}>
          <boxGeometry args={[0.3, 8, 26]} />
          <meshStandardMaterial color={STONE_DARK} roughness={0.95} />
        </mesh>
      ))}
      {/* Dais and throne */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.17 + i * 0.3, THRONE.z + 1.5 - i * 0.55]}>
          <boxGeometry args={[5 - i * 0.8, 0.3 + i * 0.3, 1.6]} />
          <meshStandardMaterial color={i === 2 ? "#6e655b" : STONE} roughness={0.9} />
        </mesh>
      ))}
      <group position={[THRONE.x, 1, THRONE.z]}>
        <mesh position={[0, 0.35, 0.1]}>
          <boxGeometry args={[1.5, 0.5, 1.1]} />
          <meshStandardMaterial color="#6b3a1e" roughness={0.6} />
        </mesh>
        <mesh position={[0, 1.6, -0.4]}>
          <boxGeometry args={[1.6, 2.6, 0.25]} />
          <meshStandardMaterial color="#6b3a1e" roughness={0.6} />
        </mesh>
        <mesh position={[0, 1.4, -0.26]}>
          <boxGeometry args={[1.1, 1.8, 0.05]} />
          <meshStandardMaterial color={RED} roughness={0.8} />
        </mesh>
        <mesh position={[0, 3, -0.4]}>
          <coneGeometry args={[0.3, 0.5, 4]} />
          <meshStandardMaterial color={GOLD} metalness={0.6} roughness={0.35} />
        </mesh>
        {[-0.8, 0.8].map((x) => (
          <mesh key={x} position={[x, 0.75, 0.1]}>
            <boxGeometry args={[0.18, 0.5, 1.1]} />
            <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.4} />
          </mesh>
        ))}
      </group>
      <King mood={mood} fate={fate} />
      <Banner x={-4} color={RED} />
      <Banner x={4} color={RED} />
      <Banner x={-1.9} color="#24427a" />
      <Banner x={1.9} color="#24427a" />
      {pillars.map((z, i) =>
        [-4.2, 4.2].map((x) => <Pillar key={`${x}${z}`} x={x} z={z} torch={!fast || i % 2 === 0} fast={fast || i > 2} />),
      )}
      {fate === "cells" && <Dungeon fast={fast} />}
      <Guard home={[-2.2, THRONE.z + 1.9]} out={[-1.3, THRONE.z + 3.6]} toward={0.4} step={step} fate={fate} delay={0} />
      <Guard home={[2.2, THRONE.z + 1.9]} out={[1.3, THRONE.z + 3.6]} toward={-0.4} step={step} fate={fate} delay={0.25} />
      <Guard home={[-3.2, 1]} out={[-1.8, 1.4]} toward={Math.PI / 2} step={step} fate={fate} delay={0.6} />
      <Guard home={[3.2, 1]} out={[1.8, 1.4]} toward={-Math.PI / 2} step={step} fate={fate} delay={0.8} />
    </Canvas>
  );
}
