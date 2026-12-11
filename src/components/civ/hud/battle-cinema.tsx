"use client";

// Film mode for a commanded battle (hud/command-battle.tsx): the camera sweeps
// in over the field as the title card comes up, the big moments (a charge
// crashing in, a leader falling) play in slow motion with the camera pushing
// in, and when it is decided the camera turns slowly round the field. A click
// or a key skips the opening; the Film button turns it all off.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { PerspectiveCamera, Vector3 } from "three";

export interface Cine {
  // Film mode is on for this battle.
  on: boolean;
  // The opening sweep (performance.now() when it began; 0: none).
  open: number;
  // A big moment in slow motion.
  moment: { x: number; z: number; start: number } | null;
  // When the fight was decided, and how.
  end: { start: number; won: boolean } | null;
  // How fast the fight runs just now (1: as set; less in slow motion).
  slow: number;
  // The fight time of the last moment (one every few seconds at most).
  last: number;
}

export const OPEN_SECONDS = 3.6;
const MOMENT_SECONDS = 1.6;
// How slow a big moment plays.
const MOMENT_SLOW = 0.2;

export const newCine = (): Cine => ({ on: false, open: 0, moment: null, end: null, slow: 1, last: -99 });

// A big moment (from the fight's events): slow motion and a push in, unless
// one has just played.
export function cineMoment(cine: Cine, t: number, x: number, z: number) {
  if (!cine.on || cine.open || cine.end || t - cine.last < 4) return false;
  cine.last = t;
  cine.moment = { x, z, start: performance.now() };
  return true;
}

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

interface Controls {
  enabled: boolean;
  target: Vector3;
  update: () => void;
}

// Inside the battle's Canvas. Runs after the view follows the fight and
// before the orbit controls, so the player can still turn it when it lets go.
export function CineCam({ cineRef }: { cineRef: React.RefObject<Cine> }) {
  const from = useRef<{ pos: Vector3; target: Vector3 } | null>(null);
  const baseFov = useRef<number | null>(null);
  const tmp = useMemo(() => new Vector3(), []);

  useFrame((st, delta) => {
    const cam = st.camera as PerspectiveCamera;
    const controls = st.controls as unknown as Controls | null;
    if (baseFov.current === null) baseFov.current = cam.fov;
    const now = performance.now();
    let fov = baseFov.current;
    cineRef.current.slow = 1;

    // The opening: from high and wide behind their line, round and down to
    // the usual view behind ours.
    if (cineRef.current.open && controls) {
      if (!from.current) from.current = { pos: cam.position.clone(), target: controls.target.clone() };
      const k = Math.min(1, (now - cineRef.current.open) / (OPEN_SECONDS * 1000));
      const e = ease(k);
      const f = from.current;
      const endX = f.pos.x - f.target.x;
      const endZ = f.pos.z - f.target.z;
      const angle = Math.atan2(endX, endZ) + 2.4 * (1 - e);
      const dist = Math.hypot(endX, endZ) + 9 * (1 - e);
      const height = f.pos.y + 7 * (1 - e) - Math.sin(e * Math.PI) * 1.5;
      // Round wherever the view is following (it drifts with the fight).
      const aim = controls.target;
      controls.enabled = k >= 1;
      cam.position.set(aim.x + Math.sin(angle) * dist, height, aim.z + Math.cos(angle) * dist);
      cam.lookAt(aim);
      fov = baseFov.current - 8 * (1 - e);
      if (k >= 1) {
        cineRef.current.open = 0;
        controls.enabled = true;
      }
    } else if (from.current && controls) {
      // Skipped: straight to the usual view.
      if (!controls.enabled) {
        const f = from.current;
        cam.position.set(controls.target.x + f.pos.x - f.target.x, f.pos.y, controls.target.z + f.pos.z - f.target.z);
        cam.lookAt(controls.target);
        controls.enabled = true;
      }
      from.current = null;
    }

    // A big moment: time slows, the view pushes in and leans toward it.
    if (cineRef.current.moment && controls) {
      const k = (now - cineRef.current.moment.start) / (MOMENT_SECONDS * 1000);
      if (k >= 1) cineRef.current.moment = null;
      else {
        const bell = Math.sin(Math.min(1, k) * Math.PI);
        cineRef.current.slow = k < 0.7 ? MOMENT_SLOW : MOMENT_SLOW + ((k - 0.7) / 0.3) * (1 - MOMENT_SLOW);
        fov = baseFov.current * (1 - 0.3 * bell);
        if (k < 0.6) {
          const m = 1 - Math.exp(-Math.min(delta, 0.1) * 3);
          tmp.set((cineRef.current.moment.x - controls.target.x) * m, 0, (cineRef.current.moment.z - controls.target.z) * m);
          controls.target.add(tmp);
          cam.position.add(tmp);
        }
      }
    }

    // Decided: the camera turns slowly round the field (lower if we lost).
    if (cineRef.current.end && controls && controls.enabled) {
      const t = (now - cineRef.current.end.start) / 1000;
      const turn = Math.min(delta, 0.1) * (cineRef.current.end.won ? 0.18 : 0.1);
      const dx = cam.position.x - controls.target.x;
      const dz = cam.position.z - controls.target.z;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      cam.position.x = controls.target.x + dx * cos - dz * sin;
      cam.position.z = controls.target.z + dx * sin + dz * cos;
      if (t < 4) cam.position.y += Math.min(delta, 0.1) * (cineRef.current.end.won ? 0.5 : -0.25);
      fov = baseFov.current - Math.min(6, t * 1.5);
    }

    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  }, -1.2);
  return null;
}

// The black bars of a film: thin through the fight, closing in for the
// opening, the big moments and the end.
export function CineBars({ wide }: { wide: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <div className={`cine-bar cine-bar-top ${wide ? "cine-bar-wide" : ""}`} />
      <div className={`cine-bar cine-bar-bottom ${wide ? "cine-bar-wide" : ""}`} />
    </div>
  );
}
