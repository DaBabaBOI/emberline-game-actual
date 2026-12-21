"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Color, Matrix4, Object3D, Vector3, type Group, type InstancedMesh } from "three";
import { useGame } from "@/components/civ/game-provider";
import { Figures, type Agent } from "@/components/civ/world/figures";
import { useHoldWorld } from "@/components/civ/cutscene/active";
import { PixelIcon } from "@/components/civ/pixel-icon";
import { SeaBattleScene, SeaCommand } from "./sea-battle";
import { amountText, assaultRoster, assaultSetup, battleRoster, commandSetup, commanding, kingdomInfo, kingdomLoot, kingdomName, raidSpoils, seaFightNews } from "@/game/engine";
import {
  BIOMES,
  FIGHTERS,
  HALF_W,
  RALLY,
  TACTICS,
  THEM_ZONE,
  US_ZONE,
  applyOrder,
  autoLineup,
  battleResult,
  fieldOf,
  fighting as stillFighting,
  heightAt,
  inOurZone,
  pickCaptain,
  rallyReady,
  shoots,
  startBattle,
  stepBattle,
  studied,
  waterAt,
  type BattleEvent,
  type Biome,
  type BattleResult,
  type BattleSim,
  type Field as Ground,
  type Arms,
  type BattleSetup,
  type FighterKind,
  type Formation,
  type Order,
  type Placed,
} from "@/game/battle";
import { mulberry32 } from "@/game/noise";
import type { IconId } from "@/game/sprites";
import { playSfx } from "@/lib/audio";
import { prefersLessMotion, setFilm, useFilm, useGraphics } from "@/lib/graphics";
import { formatYear } from "@/game/content";
import { CineBars, CineCam, cineMoment, newCine, OPEN_SECONDS, type Cine } from "./battle-cinema";
import { currentShot, endShot } from "./letterbox";
import { cn } from "@/lib/utils";

// A commanded battle, like a tabletop: when the raiders land, the game waits
// while you set out your army on your side of the field (warriors, spearmen,
// archers, riders, mercenaries, the chief, palisades, towers) on the ground
// where they landed (woods, a river, hills, rocks, mud), then press Fight.
// In the fight, pick fighters (click one, shift-click more, or a whole group)
// and click the ground to send them there; tell them to hold or charge; or
// fight as one of them yourself; put them in a formation (line, wedge,
// shield wall, loose); have the chief rally everyone near. Space pauses (orders still work), the
// fighters' nerve shows for each side, and what happens is told as it does. The engine plays the very same fight, with
// the very same orders, to take the result.

const NAMES: Record<FighterKind, [string, string]> = {
  warrior: ["Warrior", "warriors"],
  spearman: ["Spearman", "spearmen"],
  archer: ["Archer", "archers"],
  rider: ["Rider", "riders"],
  merc: ["Mercenary", "mercenaries"],
  chief: ["Chief", "the chief"],
  raider: ["Raider", "raiders"],
  brute: ["Brute", "brutes"],
  torch: ["Torch-bearer", "torch-bearers"],
  bowman: ["Bowman", "bowmen"],
  horseman: ["Horseman", "horsemen"],
  palisade: ["Palisade", "palisades"],
  tower: ["Tower", "towers"],
  engine: ["Siege engine", "siege engines"],
};
// The names, by what a side is armed with (General mode's weapon ages).
function namesFor(arms: Arms | undefined): Record<FighterKind, [string, string]> {
  if (!arms) return NAMES;
  const shooter: [string, string] | null = arms.shot === "musket" ? ["Musketeer", "musketeers"] : arms.shot === "crossbow" ? ["Crossbowman", "crossbowmen"] : null;
  return {
    ...NAMES,
    ...(shooter ? { archer: shooter, bowman: shooter } : {}),
    engine: arms.guns === "cannon" ? ["Cannon", "cannon"] : ["Trebuchet", "trebuchets"],
  };
}
const ICONS: Partial<Record<FighterKind, IconId>> = {
  warrior: "sword",
  spearman: "spear",
  archer: "bow",
  rider: "horse",
  merc: "coin",
  chief: "crown",
  palisade: "shield",
  tower: "beacon",
  engine: "hammer",
};
const OURS: FighterKind[] = ["warrior", "spearman", "archer", "rider", "merc", "chief", "palisade", "tower", "engine"];
const MOBILE: FighterKind[] = ["warrior", "spearman", "archer", "rider", "merc", "chief"];
const STEP = 0.05;
// Formations: the key, the name, and what it's for.
const SHAPES: { shape: Formation; key: string; name: string; hint: string }[] = [
  { shape: "line", key: "1", name: "Line", hint: "A steady line: a little harder to hurt or scare from the front." },
  { shape: "wedge", key: "2", name: "Wedge", hint: "A wedge: charge with it (C) and it drives fear into whoever it hits." },
  { shape: "wall", key: "3", name: "Shield wall", hint: "Shoulder to shoulder: slow, but blows from the front, arrows and fear hurt them less." },
  { shape: "loose", key: "4", name: "Loose", hint: "Spread out: quick, and arrows hurt them less, but nobody covers anyone." },
];
// An order as given (the step it starts at is added).
type Bare<T> = T extends unknown ? Omit<T, "at"> : never;
type Given = Bare<Order>;
// The last blows play out slowly, like a film.
const SLOW_MO = 0.35;

// A raid on us, or our army attacking a people on their island.
export function CommandBattle() {
  const { state } = useGame();
  if (state.assault) return <BattleScreen key={`assault-${state.assault.tick}`} />;
  if (!commanding(state) || !state.raid) return null;
  return <BattleScreen key={state.raid.startTick} />;
}

type Phase = "deploy" | "fight" | "done";

// The light and weather a battle is fought in (only how it looks), the same
// for the same battle every time.
type Sky = {
  name: string;
  bg: string;
  fog: [number, number];
  hemi: [string, string, number];
  sun: [string, number, [number, number, number]];
  rain?: boolean;
};
const SKIES: Sky[] = [
  { name: "a clear day", bg: "#9fc7e8", fog: [14, 30], hemi: ["#e8f2ff", "#3c4a2a", 0.9], sun: ["#ffffff", 1.6, [4, 9, 5]] },
  { name: "dawn", bg: "#f0c39a", fog: [12, 28], hemi: ["#ffe2c4", "#3c3a2a", 0.8], sun: ["#ffb070", 1.55, [-8, 4, 3]] },
  { name: "dusk", bg: "#c98a7a", fog: [11, 27], hemi: ["#f6b8a0", "#2a2a3a", 0.72], sun: ["#ff8a5a", 1.35, [8, 3.5, -2]] },
  { name: "a grey sky", bg: "#aab4bd", fog: [10, 26], hemi: ["#dfe6ec", "#3c4a3a", 1.05], sun: ["#ffffff", 0.7, [2, 9, 4]] },
  { name: "rain", bg: "#7f8b96", fog: [8, 22], hemi: ["#cdd6de", "#2f3a2f", 0.95], sun: ["#dfe8f0", 0.55, [2, 9, 4]], rain: true },
  { name: "mist", bg: "#c9d3d6", fog: [5, 17], hemi: ["#eef2f2", "#4a5248", 1], sun: ["#ffffff", 0.8, [3, 9, 4]] },
];
// Mostly clear days; the rest now and then.
function skyFor(seed: number): Sky {
  const r = mulberry32(seed * 31 + 7)();
  const weights = [0.4, 0.12, 0.12, 0.13, 0.12, 0.11];
  let acc = 0;
  for (let i = 0; i < SKIES.length; i++) {
    acc += weights[i];
    if (r < acc) return SKIES[i];
  }
  return SKIES[0];
}
// A side's state a few times a second: still fighting, running, and nerve (0-100).
type Side = { fighting: number; running: number; nerve: number };
// `rally`: seconds until the chief can rally again (0: now; -1: no chief standing).
type Tally = { us: Side; them: Side; events: BattleEvent[]; t: number; rally: number };

function BattleScreen() {
  useHoldWorld();
  const { state, dispatch } = useGame();
  // Defending (raiders landed) or attacking (our army on their island).
  const assault = state.assault ?? null;
  const raid = state.raid;
  const setupFor = (placed: Placed[]) => (assault ? assaultSetup(state, assault, placed) : commandSetup(state, raid!, placed));
  const { roster } = assault ? assaultRoster(state, assault.mode) : battleRoster(state);
  // How they stand (the same lineup the fight will use), and the ground.
  const preview = useMemo(() => (assault ? assaultSetup(state, assault, []) : commandSetup(state, raid!, [])), [state, raid, assault]);
  const field = useMemo(() => fieldOf(preview.seed, preview.biome), [preview.seed, preview.biome]);
  const sky = useMemo(() => skyFor(preview.seed), [preview.seed]);
  const [placed, setPlaced] = useState<Placed[]>(() => autoLineup(roster, preview.seed, preview.biome));
  const [tool, setTool] = useState<FighterKind | "erase">("warrior");
  const [phase, setPhase] = useState<Phase>("deploy");
  // The sea battle before it (General mode), watched once.
  const seaBattle = assault ? assault.sea?.battle : raid?.seaFight?.battle;
  const [seaSeen, setSeaSeen] = useState(false);
  // How the army starts: charging, or holding where they were put.
  const [stance, setStance] = useState<"charge" | "hold">("charge");
  const [speed, setSpeed] = useState(1);
  // Paused: the fight waits (speed 0) and orders can still be given.
  const lastSpeed = useRef(1);
  const paused = speed === 0;
  const togglePause = () =>
    setSpeed((sp) => {
      if (sp === 0) return lastSpeed.current || 1;
      lastSpeed.current = sp;
      return 0;
    });
  const [result, setResult] = useState<BattleResult | null>(null);
  // Film mode: the opening sweep and title, slow motion for big moments, the
  // end's title card (all skippable, and off for less motion).
  const film = useFilm();
  const graphics = useGraphics();
  const cine = useRef<Cine>(newCine());
  const [opening, setOpening] = useState(false);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipOpening = () => {
    cine.current.open = 0;
    if (openTimer.current) clearTimeout(openTimer.current);
    setOpening(false);
  };
  const toggleFilm = () => {
    const next = !film;
    setFilm(next);
    cine.current.on = next && !prefersLessMotion();
    if (!next) {
      cine.current.moment = null;
      cine.current.end = null;
      skipOpening();
    }
  };
  const [count, setCount] = useState<Tally | null>(null);
  // Who is picked, and who the player fights as.
  const [picked, setPicked] = useState<number[]>([]);
  const [hero, setHero] = useState<{ id: number; kind: FighterKind } | null>(null);
  const pickedRef = useRef<number[]>([]);
  const sim = useRef<BattleSim | null>(null);
  const orders = useRef<Order[]>([]);
  const keys = useRef({ up: false, down: false, left: false, right: false });

  const pick = (ids: number[]) => {
    pickedRef.current = ids;
    setPicked(ids);
  };

  // The mouse is needed here (first person had it locked), and any camera
  // shot on the map behind is over.
  useEffect(() => {
    if (document.pointerLockElement) document.exitPointerLock();
    if (currentShot()) endShot();
  }, []);

  // An order: carried out now, and kept for the engine to replay.
  const give = (o: Given) => {
    const s = sim.current;
    if (!s || s.over) return;
    const order = { ...o, at: s.steps } as Order;
    applyOrder(s, order);
    orders.current.push(order);
  };
  const alive = (ids: number[]) => ids.filter((id) => sim.current?.fighters[id]?.alive);
  const ours = (kind?: FighterKind) =>
    (sim.current?.fighters ?? []).filter((f) => f.alive && f.side === "us" && !FIGHTERS[f.kind].still && (!kind || f.kind === kind)).map((f) => f.id);
  const fightAs = (id: number) => {
    const f = sim.current?.fighters[id];
    if (!f) return;
    keys.current = { up: false, down: false, left: false, right: false };
    give({ kind: "steer", id, dx: 0, dz: 0 });
    setHero({ id, kind: f.kind });
    playSfx("click");
  };
  // A few times a second (from the field): the tally, and the fallen
  // dropped from who is picked (and who you fight as).
  const tally = (c: Tally) => {
    setCount(c);
    const s = sim.current;
    if (!s) return;
    const live = pickedRef.current.filter((id) => s.fighters[id]?.alive);
    if (live.length !== pickedRef.current.length) pick(live);
    if (!s.control) setHero(null);
  };
  const letGo = () => {
    give({ kind: "steer", id: -1, dx: 0, dz: 0 });
    setHero(null);
  };
  // The chief's rally (every RALLY.every seconds).
  const rally = () => {
    const s = sim.current;
    if (!s || !rallyReady(s)) return;
    give({ kind: "rally" });
    playSfx("battle");
  };

  // Keys in the fight: WASD or arrows steer the one you fight as; F fights as
  // the one picked; H holds, C charges; Esc lets go, then unpicks.
  useEffect(() => {
    if (phase !== "fight") return;
    const map: Record<string, keyof typeof keys.current> = {
      w: "up",
      arrowup: "up",
      s: "down",
      arrowdown: "down",
      a: "left",
      arrowleft: "left",
      d: "right",
      arrowright: "right",
    };
    const update = () => {
      const s = sim.current;
      if (!s?.control) return;
      const k = keys.current;
      const dx = (k.right ? 1 : 0) - (k.left ? 1 : 0);
      const dz = (k.down ? 1 : 0) - (k.up ? 1 : 0);
      if (dx !== s.control.dx || dz !== s.control.dz) give({ kind: "steer", id: s.control.id, dx, dz });
    };
    const down = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === " ") {
        e.preventDefault();
        togglePause();
        return;
      }
      if (key === "escape") {
        if (sim.current?.control) letGo();
        else pick([]);
        return;
      }
      const k = map[key];
      if (k && sim.current?.control) {
        e.preventDefault();
        keys.current[k] = true;
        update();
        return;
      }
      const sel = alive(pickedRef.current);
      if (key === "r") {
        rally();
        return;
      }
      const shape = SHAPES.find((p) => p.key === key);
      if (shape && sel.length >= 2) give({ kind: "form", ids: sel, shape: shape.shape });
      if (key === "f" && sel.length === 1) fightAs(sel[0]);
      if (key === "h" && sel.length) give({ kind: "hold", ids: sel });
      if (key === "c" && sel.length) give({ kind: "charge", ids: sel });
    };
    const up = (e: KeyboardEvent) => {
      const k = map[e.key.toLowerCase()];
      if (!k) return;
      keys.current[k] = false;
      update();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
    // The handlers read refs; they only need setting up once a fight starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Any key skips the opening (the fight's own keys still work).
  useEffect(() => {
    if (!opening) return;
    const onKey = () => skipOpening();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [opening]);
  useEffect(() => {
    const timer = openTimer;
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  // A click on the field in the fight: on one of ours, pick them (shift: add
  // or take away); on open ground, send whoever is picked there.
  const clickFight = (x: number, z: number, shift: boolean) => {
    const s = sim.current;
    if (!s || s.over) return;
    let best = -1;
    let bestD = 0.4;
    for (const f of s.fighters) {
      if (!f.alive || f.side !== "us" || FIGHTERS[f.kind].still) continue;
      const d = Math.hypot(f.x - x, f.z - z);
      if (d < bestD) {
        bestD = d;
        best = f.id;
      }
    }
    const sel = alive(pickedRef.current);
    if (best >= 0) {
      if (shift) pick(sel.includes(best) ? sel.filter((id) => id !== best) : [...sel, best]);
      else pick(sel.length === 1 && sel[0] === best ? [] : [best]);
      playSfx("click");
      return;
    }
    if (!sel.length) return;
    give({ kind: "move", ids: sel, x, z });
    playSfx("step");
  };

  const left = (k: FighterKind) => (roster[k] ?? 0) - placed.filter((p) => p.kind === k).length;
  const mobile = placed.filter((p) => !FIGHTERS[p.kind].still).length;
  const theirCount: Partial<Record<FighterKind, number>> = {};
  for (const p of preview.theirs) theirCount[p.kind] = (theirCount[p.kind] ?? 0) + 1;
  // What each side calls its fighters (crossbowmen, musketeers, cannon...).
  const ourNames = namesFor(preview.arms?.us);
  const THEIR_NAMES = namesFor(preview.arms?.them);
  const describe = (c: Partial<Record<FighterKind, number>>, names = ourNames) =>
    (Object.entries(c) as [FighterKind, number][])
      .filter(([, n]) => n)
      .map(([k, n]) => (k === "chief" ? names.chief[1] : `${n} ${n === 1 ? names[k][0].toLowerCase() : names[k][1]}`))
      .join(", ");

  const place = (x: number, z: number) => {
    if (phase !== "deploy") return;
    if (tool === "erase") {
      erase(x, z);
      return;
    }
    if (!inOurZone(x, z, field) || left(tool) <= 0) return;
    const r = FIGHTERS[tool].radius;
    if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < r + FIGHTERS[p.kind].radius + 0.02)) return;
    setPlaced((list) => [...list, { kind: tool, x: Math.round(x * 20) / 20, z: Math.round(z * 20) / 20 }]);
  };
  const erase = (x: number, z: number) => {
    if (phase !== "deploy") return;
    let best = -1;
    let bestD = 0.35;
    placed.forEach((p, i) => {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best >= 0) setPlaced((list) => list.filter((_, i) => i !== best));
  };

  const fight = () => {
    sim.current = startBattle(setupFor(placed));
    orders.current = [];
    setPhase("fight");
    if (stance === "hold") give({ kind: "hold", ids: ours() });
    playSfx("battle");
    cine.current = { ...newCine(), on: film && !prefersLessMotion() };
    if (cine.current.on) {
      cine.current.open = performance.now();
      setOpening(true);
      playSfx("swell");
      openTimer.current = setTimeout(() => setOpening(false), OPEN_SECONDS * 1000);
    }
  };
  const finish = (s: BattleSim) => {
    setResult(battleResult(s));
    setHero(null);
    pick([]);
    setPhase("done");
    const c = cine.current;
    if (c.on) {
      c.open = 0;
      c.moment = null;
      c.end = { start: performance.now(), won: s.won };
      setOpening(false);
    }
    playSfx(s.won ? "win" : "lose");
    if (c.on) playSfx(s.won ? "triumph" : "dirge");
  };
  const skip = () => {
    const s = sim.current;
    if (!s) return;
    while (!s.over) stepBattle(s);
    finish(s);
  };

  const spoils = assault ? kingdomLoot(state, assault.kingdom) : raidSpoils(raid!);
  const fell = result ? Object.entries(result.fell).reduce((n, [k, v]) => n + (k === "chief" ? 0 : (v ?? 0)), 0) : 0;
  // What is being told, newest first (the last few seconds' news).
  const news = count ? count.events.filter((e) => count.t - e.t < 9).slice(-4).reverse() : [];
  // The latest big moment (a charge crashing in, a line breaking, the chief
  // falling), shown large in the middle for a moment.
  const moment = count ? count.events.filter((e) => (e.shake ?? 0) >= 0.3 && count.t - e.t < 2).slice(-1)[0] : undefined;
  const enemy = assault ? assault.kingdom : raid?.kingdom;
  const roman = !assault && !!raid?.roman;
  // The legion's scouts land first while the legion is still on its way.
  const scouts = !assault && !roman && !raid?.kingdom && !!state.legion;
  const theirTunic = roman || scouts ? "#b3261e" : enemy ? kingdomInfo(state, enemy).tunic : "#9b1c1c";
  const title = assault
    ? `${assault.mode === "raid" ? "Raiding" : "Conquering"} ${kingdomName(state, assault.kingdom)}`
    : roman
      ? "The Roman legion has landed!"
      : scouts
        ? "Roman scouts have landed!"
        : raid?.kingdom
        ? "An army has landed!"
        : "The raiders have landed!";
  const outcome = !result
    ? ""
    : assault
      ? result.won
        ? assault.mode === "raid"
          ? `We plunder their stores: ${amountText(state, spoils)}.`
          : "Their island is ours, and they will pay tribute."
        : "We are driven back to the boats."
      : roman
        ? result.won
          ? "The legion is beaten, and our people stand free."
          : "The legion breaks through, and the village falls."
        : result.won
          ? `They left behind ${amountText(state, spoils)}.`
          : "They will take what they came for.";
  const plan = TACTICS[preview.tactic ?? "rush"];
  const leads = !!preview.captain && pickCaptain(preview.theirs.map((p, id) => ({ ...p, id, side: "them" as const }))) >= 0;
  // How many practice battles their chiefs studied on ground like this (raids only: a people at home holds its walls).
  const lessons = assault || !raid ? 0 : studied(field.biome, raid.kingdom || raid.roman ? "army" : (raid.kind ?? "party"), state.era);
  const sel = phase === "fight" ? picked : [];
  const heroKind = hero?.kind;
  // (Read a few times a second, as the tally comes in.)
  const rallyIn = count?.rally ?? -1;
  const canRally = phase === "fight" && rallyIn === 0;
  const hasChief = (roster.chief ?? 0) > 0;
  const groups = MOBILE.filter((k) => (roster[k] ?? 0) > 0);
  const a = (word: string) => (/^[aeiou]/i.test(word) ? "an" : "a");
  // The film's title card: where, when, and who against whom.
  const isle = assault ? kingdomInfo(state, assault.kingdom).isle : null;
  const battleName = `The Battle of ${isle ? isle.name : PLACES[field.biome]}`;
  const kicker = `${formatYear(state.year)} · ${assault ? (assault.mode === "raid" ? "A raid across the sea" : "A war of conquest") : roman ? "The legion has come" : "They have landed"}`;
  const versus = `${state.nation ?? "The Emberfolk"} against ${enemy ? kingdomName(state, enemy) : roman || scouts ? "Rome" : "the raiders"}`;
  const filmOn = film && phase !== "deploy";
  const bigMoment = !!moment && (moment.shake ?? 0) >= 0.5;

  return (
    <div className="fixed inset-0 z-[65] bg-[#1b2a17]" data-testid="command-battle">
      <Canvas
        dpr={[1, 1.5]}
        shadows
        camera={{ position: [0, 6.4, 7.2], fov: 46, near: 0.1, far: 120 }}
        gl={{ antialias: true }}
        // The film look: a little more contrast and colour (left out on Fast).
        style={filmOn && graphics !== "fast" ? { filter: "contrast(1.08) saturate(1.14) brightness(0.97)" } : undefined}
      >
        <Field phase={phase} tool={tool} onPlace={place} onErase={erase} onFightClick={clickFight} era={state.era} field={field} sky={sky} rim={filmOn && graphics !== "fast"} />
        {sky.rain && <Rain />}
        <Army
          phase={phase}
          placed={placed}
          theirs={preview.theirs}
          sim={sim}
          speed={speed}
          theirTunic={theirTunic}
          roman={roman || scouts}
          era={state.era}
          arms={preview.arms}
          field={field}
          picked={pickedRef}
          onCount={tally}
          onDone={finish}
          cineRef={cine}
        />
        {phase !== "deploy" && <OrbitControls makeDefault enablePan={false} target={[0, 0, 0]} minDistance={4} maxDistance={14} maxPolarAngle={1.3} />}
        {phase !== "deploy" && <CineCam cineRef={cine} />}
      </Canvas>

      {/* The film: darker corners, black bars (wide for the big moments). */}
      {filmOn && <div className="cine-vignette pointer-events-none absolute inset-0" />}
      {filmOn && <CineBars wide={opening || bigMoment || phase === "done"} />}
      {phase === "fight" && film && bigMoment && <div key={`flash-${moment!.t}`} className="cine-flash pointer-events-none absolute inset-0" />}

      {/* Who is on the field, and the ground. */}
      <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center px-3">
        <div className="pixel-panel-dark font-pixel w-full max-w-[700px] px-4 py-2 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-base font-semibold md:text-lg">{title}</span>
            {count && (
              <span className="font-num flex items-center gap-3 text-sm" data-testid="battle-count">
                <Nerve label="Ours" side={count.us} color="text-sky-300" bar="bg-sky-400" />
                <Nerve label="Theirs" side={count.them} color="text-red-300" bar="bg-red-400" />
              </span>
            )}
          </div>
          {phase !== "fight" && (
          <>
          <p className="mt-0.5 text-xs text-white/80">
            <span className="text-red-300">Them:</span> {describe(theirCount, THEIR_NAMES)}. <span className="text-sky-300">You:</span>{" "}
            {describe(Object.fromEntries(OURS.map((k) => [k, roster[k] ?? 0])))}.
          </p>
          {assault?.sea && (
            <p className="mt-0.5 text-xs text-cyan-200" data-testid="battle-sea">
              At sea: {seaFightNews(state, assault.kingdom, assault.sea)}
            </p>
          )}
          <p className="mt-0.5 text-xs text-amber-200" data-testid="battle-plan">
            Their plan: <span className="font-semibold">{plan.name}</span>. {plan.hint}
            {lessons > 0 && <span className="text-white/60"> Their chiefs studied {lessons} practice battles on ground like this before choosing it.</span>}
            {leads && (
              <span className="text-rose-200" data-testid="battle-captain">
                {" "}
                Their {preview.captain} leads them: he wears a crown and carries their banner. He never runs, and those who flee rally to him: bring him down and they will all lose heart.
              </span>
            )}
          </p>
          <p className="mt-0.5 text-xs text-emerald-200" data-testid="battle-ground">
            The ground: {BIOMES[field.biome]} Fought in {sky.name}.
          </p>
          </>
          )}
          {phase === "deploy" && (
            <p className="mt-1 text-[11px] text-white/75">
              Click (or drag) on the blue ground to place the chosen unit · right-click to take one away. Hills give height; trees give cover from arrows but slow you; wade a river only at a ford; rocks
              block the way and arrows. Hit them from the side or behind; a tight line holds; spearmen stop a charge. Fighters have nerve: a blow from behind, friends falling
              around them or being outnumbered can make them break and run, and the chief nearby steadies them. Break their nerve and the rest may follow. In the fight, put a group in a line, a wedge, a shield wall or loose order (1 to 4), and
              have the chief rally everyone near (R).
            </p>
          )}
          {phase === "fight" && (
            <p className="mt-1 text-[11px] text-white/75" data-testid="battle-hero">
              {paused && <span className="font-semibold text-amber-300">Paused: give your orders, then press Space. </span>}
              {heroKind ? (
                <>
                  You are fighting as {heroKind === "chief" ? "the chief" : `${a(ourNames[heroKind][0])} ${ourNames[heroKind][0].toLowerCase()}`}:{" "}
                  <span className="text-amber-200">WASD or arrows to move</span>, they {shoots(heroKind) ? "shoot" : "strike"} whoever is in reach. Esc lets go.
                </>
              ) : sel.length ? (
                <>
                  {sel.length} picked: <span className="text-amber-200">click the ground to send them there</span> (they hold that spot), or Hold (H) or Charge (C)
                  {sel.length === 1 ? ", or fight as them (F)" : ", or put them in a formation (1 to 4)"}. Esc unpicks.
                </>
              ) : (
                <>Click one of your fighters (shift-click for more), or pick a group below, then click where they should go. Space pauses. Fight as someone who is running to turn them back. Drag to look around.</>
              )}
            </p>
          )}
        </div>
      </div>

      {phase === "fight" && moment && (
        <div className="pointer-events-none absolute inset-x-0 top-[38%] flex justify-center px-3" data-testid="battle-moment">
          <div
            key={`${moment.t}-${moment.text}`}
            className={cn(
              "battle-moment font-pixel text-center text-2xl font-bold tracking-wide md:text-4xl",
              film && bigMoment && "cine-moment-text",
              moment.good ? "text-amber-200" : "text-red-300",
            )}
            style={{ textShadow: "0 3px 0 #000, 0 0 18px rgba(0,0,0,0.7)" }}
          >
            {moment.text}
          </div>
        </div>
      )}

      {/* What is happening, as it happens. */}
      {phase === "fight" && news.length > 0 && (
        <div className="pointer-events-none absolute left-3 top-1/3 flex max-w-[260px] flex-col gap-1" data-testid="battle-feed">
          {news.map((e, i) => (
            <div
              key={`${e.t}-${e.text}`}
              className={cn("pixel-panel-dark font-pixel px-2 py-1 text-xs", e.good ? "text-emerald-200" : "text-red-200")}
              style={{ opacity: i === 0 ? 1 : 0.85 - i * 0.15 }}
            >
              {e.text}
            </div>
          ))}
        </div>
      )}

      {/* Deploying: the roster and the orders. */}
      {phase === "deploy" && (
        <div className="absolute inset-x-0 bottom-2 flex justify-center px-3">
          <div className="pixel-panel-dark font-pixel flex w-full max-w-[860px] flex-wrap items-center gap-1.5 p-2 text-white">
            {OURS.filter((k) => (roster[k] ?? 0) > 0).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTool(k)}
                className={cn("pixel-btn flex items-center gap-1.5 px-2 py-1 text-xs", tool === k ? "bg-amber-400 text-[#2b2119]" : "bg-[#4a3b2e]")}
                data-testid={`deploy-${k}`}
              >
                <PixelIcon name={ICONS[k]!} size={18} />
                {ourNames[k][0]}
                <span className="font-num">
                  {left(k)}/{roster[k]}
                </span>
              </button>
            ))}
            <button type="button" onClick={() => setTool("erase")} className={cn("pixel-btn px-2 py-1 text-xs", tool === "erase" ? "bg-amber-400 text-[#2b2119]" : "bg-[#4a3b2e]")}>
              Remove
            </button>
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => setStance(stance === "charge" ? "hold" : "charge")}
              className="pixel-btn bg-[#3f5a6b] px-2 py-1 text-xs"
              title="Charge: everyone goes for the raiders at once. Hold: everyone stays where you put them until you send them."
              data-testid="battle-stance"
            >
              Start: {stance === "charge" ? "Charge!" : "Hold the line"}
            </button>
            <button type="button" onClick={() => setPlaced(autoLineup(roster, preview.seed, preview.biome))} className="pixel-btn bg-[#4a3b2e] px-2 py-1 text-xs">
              Auto
            </button>
            <button type="button" onClick={() => setPlaced([])} className="pixel-btn bg-[#4a3b2e] px-2 py-1 text-xs">
              Clear
            </button>
            {assault && (
              <button type="button" onClick={() => dispatch({ type: "assaultCancel" })} className="pixel-btn bg-[#4a3b2e] px-2 py-1 text-xs" data-testid="assault-cancel">
                Call it off
              </button>
            )}
            <button
              type="button"
              onClick={() => dispatch({ type: assault ? "assaultAuto" : "autoBattle" })}
              className="pixel-btn bg-[#4a3b2e] px-2 py-1 text-xs"
              title={assault ? "Leave it to your warriors: the odds decide" : "Leave it to your warriors: the usual fight"}
            >
              Let them fight it out
            </button>
            <button
              type="button"
              disabled={mobile === 0}
              onClick={fight}
              className="pixel-btn bg-red-700 px-4 py-1.5 text-sm font-bold hover:bg-red-600 disabled:opacity-40"
              data-testid="battle-fight"
            >
              Fight!
            </button>
          </div>
        </div>
      )}

      {/* Fighting: picking groups, orders, and how fast to watch. */}
      {phase === "fight" && (
        <div className="absolute inset-x-0 bottom-2 flex justify-center px-3">
          <div className="pixel-panel-dark font-pixel flex max-w-[900px] flex-wrap items-center justify-center gap-1.5 p-2 text-xs text-white">
            <button type="button" onClick={() => pick(ours())} className="pixel-btn bg-[#4a3b2e] px-2 py-1" data-testid="pick-all">
              All
            </button>
            {groups.map((k) => (
              <button key={k} type="button" onClick={() => pick(ours(k))} className="pixel-btn flex items-center gap-1 bg-[#4a3b2e] px-2 py-1" data-testid={`pick-${k}`}>
                <PixelIcon name={ICONS[k]!} size={14} />
                {k === "chief" ? "Chief" : ourNames[k][1][0].toUpperCase() + ourNames[k][1].slice(1)}
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-white/20" />
            <button type="button" disabled={!sel.length} onClick={() => give({ kind: "hold", ids: sel })} className="pixel-btn bg-[#3f5a6b] px-2 py-1 disabled:opacity-40" data-testid="order-hold">
              Hold
            </button>
            <button type="button" disabled={!sel.length} onClick={() => give({ kind: "charge", ids: sel })} className="pixel-btn bg-red-800 px-2 py-1 disabled:opacity-40" data-testid="order-charge">
              Charge!
            </button>
            <button
              type="button"
              disabled={sel.length !== 1 && hero === null}
              onClick={() => (hero !== null ? letGo() : fightAs(sel[0]))}
              className="pixel-btn bg-amber-600 px-2 py-1 disabled:opacity-40"
              data-testid="order-fight-as"
            >
              {hero !== null ? "Let go" : "Fight as"}
            </button>
            <span className="mx-1 h-5 w-px bg-white/20" />
            {SHAPES.map((p) => (
              <button
                key={p.shape}
                type="button"
                disabled={sel.length < 2}
                onClick={() => give({ kind: "form", ids: sel, shape: p.shape })}
                className="pixel-btn bg-[#3f5a6b] px-2 py-1 disabled:opacity-40"
                title={`${p.hint} (${p.key})`}
                data-testid={`form-${p.shape}`}
              >
                {p.name}
              </button>
            ))}
            {hasChief && (
              <button
                type="button"
                disabled={!canRally}
                onClick={rally}
                className="pixel-btn bg-purple-700 px-2 py-1 disabled:opacity-40"
                title="The chief's war cry: everyone of ours near the chief takes heart, and runners turn back (R)."
                data-testid="order-rally"
              >
                {rallyIn > 0 ? `Rally in ${rallyIn}s` : "Rally! (R)"}
              </button>
            )}
            <span className="mx-1 h-5 w-px bg-white/20" />
            <button type="button" onClick={togglePause} className={cn("pixel-btn px-2 py-1", paused ? "bg-amber-400 text-[#2b2119]" : "bg-[#4a3b2e]")} data-testid="battle-pause" title="Pause (Space): orders still work">
              {paused ? "▶ Go on" : "❚❚ Pause"}
            </button>
            {[0.5, 1, 2, 4].map((s) => (
              <button key={s} type="button" onClick={() => setSpeed(s)} className={cn("pixel-btn px-2 py-1", speed === s ? "bg-amber-400 text-[#2b2119]" : "bg-[#4a3b2e]")}>
                {s === 0.5 ? "½" : s}×
              </button>
            ))}
            <button
              type="button"
              onClick={toggleFilm}
              className={cn("pixel-btn px-2 py-1", film ? "bg-amber-400 text-[#2b2119]" : "bg-[#4a3b2e]")}
              title="Film mode: the camera sweeps in, big moments play in slow motion, and the end gets a title card"
              data-testid="battle-film"
            >
              Film {film ? "on" : "off"}
            </button>
            <button type="button" onClick={skip} className="pixel-btn bg-[#4a3b2e] px-2 py-1" data-testid="battle-skip">
              Skip to the end
            </button>
          </div>
        </div>
      )}

      {/* How it went. */}
      {phase === "done" && result && (
        <div className={cn("absolute inset-0 flex flex-col items-center justify-center p-3", film ? "bg-black/10" : "bg-black/30")}>
          {film && (
            <div className={cn("cine-end-title font-pixel mb-4 text-center text-5xl font-bold md:text-7xl", result.won ? "text-amber-300" : "text-red-400")} data-testid="battle-end-title">
              {result.won ? "Victory" : "Defeat"}
              <div className="cine-end-sub mt-1 text-sm font-normal tracking-[0.35em] text-white/85 md:text-base">{battleName}</div>
            </div>
          )}
          <div className={cn("pixel-panel w-full max-w-[420px] p-4 text-center", film && "cine-end-panel")} data-testid="battle-done">
            <div className={cn("font-pixel text-3xl font-bold", result.won ? "text-amber-600" : "text-red-700")}>{result.won ? "Victory!" : "The line broke"}</div>
            <p className="mt-1 text-sm">
              {fell} of ours fell{result.oursFled ? `, ${result.oursFled} ran` : ""} · {result.theirsFell} of theirs fell{result.theirsFled ? `, ${result.theirsFled} ran` : ""}
              {result.fell.chief ? " · the chief was wounded" : ""}
            </p>
            <p className="mt-1 text-sm">{outcome}</p>
            <button
              type="button"
              autoFocus
              onClick={() => dispatch(assault ? { type: "assaultBattle", placements: placed, orders: orders.current } : { type: "commandBattle", placements: placed, orders: orders.current })}
              className="pixel-btn font-pixel mt-3 bg-amber-400 px-4 py-1.5 text-sm font-semibold text-[#2b2119]"
              data-testid="battle-continue"
            >
              Continue
            </button>
          </div>
        </div>
      )}
      {/* The film's opening: the title over the camera's sweep. */}
      {opening && (
        <div className="absolute inset-0 z-20 cursor-pointer" onClick={skipOpening} role="button" aria-label="Skip the opening" data-testid="battle-opening">
          <div className="cine-open-bar absolute inset-x-0 top-0 h-[15vh] bg-black" />
          <div className="cine-open-bar absolute inset-x-0 bottom-0 h-[15vh] bg-black" />
          <div className="absolute inset-x-0 top-[36%] px-3 text-center [text-shadow:0_3px_8px_rgba(0,0,0,0.85)]">
            <div className="cine-open-kicker font-pixel text-xs uppercase tracking-[0.45em] text-amber-300 md:text-sm">{kicker}</div>
            <div className="cine-open-title font-pixel mt-2 text-4xl font-bold text-white md:text-6xl">{battleName}</div>
            <div className="cine-open-sub mt-2 text-sm tracking-[0.25em] text-white/85 md:text-base">{versus}</div>
          </div>
          <span className="absolute bottom-[16vh] right-3 text-[11px] text-white/70">Click or press a key to skip</span>
        </div>
      )}
      {/* Our landing's sea battle, commanded round by round. */}
      {assault?.seaPlay && (
        <SeaCommand
          play={assault.seaPlay}
          title={`Sea battle off ${kingdomName(state, assault.kingdom).replace(/^the /, "")}`}
          onOrder={(order) => dispatch({ type: "seaOrder", order })}
          onAuto={() => dispatch({ type: "seaAuto" })}
        />
      )}
      {seaBattle && !seaSeen && !assault?.seaPlay && (
        <SeaBattleScene
          battle={seaBattle}
          startDone={!!assault?.sea?.commanded}
          title={assault ? `Sea battle off ${kingdomName(state, assault.kingdom).replace(/^the /, "")}` : raid?.kingdom ? `Sea battle: ${kingdomName(state, raid.kingdom).replace(/^the /, "")}'s fleet` : "Sea battle"}
          onDone={() => setSeaSeen(true)}
        />
      )}
    </div>
  );
}

// The film's names for the ground a battle is fought on.
const PLACES: Record<Biome, string> = {
  grass: "the Long Field",
  forest: "the Dark Wood",
  hills: "the Windy Hills",
  river: "the Ford",
  marsh: "the Black Marsh",
  open: "the Open Plain",
  rocky: "the Broken Rocks",
};

// The field: grass with what the land is like where they landed (hills,
// woods, a river and its fords, rocks, mud), our side lit blue (where we may
// deploy), theirs red. Clicks and drags on it place (or take away) units; in
// the fight a click picks fighters or sends them.
function Field({
  phase,
  tool,
  onPlace,
  onErase,
  onFightClick,
  era,
  field,
  sky,
  rim = false,
}: {
  phase: Phase;
  tool: FighterKind | "erase";
  onPlace: (x: number, z: number) => void;
  onErase: (x: number, z: number) => void;
  onFightClick: (x: number, z: number, shift: boolean) => void;
  era: number;
  field: Ground;
  sky: Sky;
  // Film mode: a warm light from behind their line, rimming the fighters.
  rim?: boolean;
}) {
  const down = useRef(false);
  const grass = ["#6f9e45", "#7aa24c", "#8a9a50", "#5f8a3e", "#6a6a5a", "#4f9a5a"][Math.min(era, 5)];
  const at = (e: ThreeEvent<PointerEvent>) => ({ x: e.point.x, z: e.point.z });
  // Trees in each wood, the same every time.
  const trees = useMemo(() => {
    const out: { x: number; z: number; h: number }[] = [];
    field.woods.forEach((w, i) => {
      const rand = mulberry32(i * 97 + Math.round(w.x * 100) + Math.round(w.z * 1000));
      const n = Math.max(4, Math.round(w.r * w.r * 9));
      for (let k = 0; k < n; k++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * (w.r - 0.1);
        out.push({ x: w.x + Math.cos(a) * r, z: w.z + Math.sin(a) * r, h: 0.4 + rand() * 0.22 });
      }
    });
    return out;
  }, [field]);
  const trunks = useRef<InstancedMesh>(null);
  const crowns = useRef<InstancedMesh>(null);
  useEffect(() => {
    const o = new Object3D();
    trees.forEach((t, i) => {
      const y = heightAt(field, t.x, t.z);
      o.position.set(t.x, y + t.h * 0.25, t.z);
      o.scale.set(1, t.h, 1);
      o.updateMatrix();
      trunks.current?.setMatrixAt(i, o.matrix);
      o.position.set(t.x, y + t.h * 0.75, t.z);
      o.scale.set(t.h, t.h, t.h);
      o.updateMatrix();
      crowns.current?.setMatrixAt(i, o.matrix);
    });
    for (const m of [trunks.current, crowns.current]) if (m) m.instanceMatrix.needsUpdate = true;
  }, [trees, field]);
  const river = field.river;
  return (
    <>
      <color attach="background" args={[sky.bg]} />
      <fog attach="fog" args={[sky.bg, ...sky.fog]} />
      <hemisphereLight args={sky.hemi} />
      <directionalLight position={sky.sun[2]} color={sky.sun[0]} intensity={sky.sun[1]} castShadow shadow-mapSize={[1024, 1024]} />
      {rim && <directionalLight position={[-sky.sun[2][0], 2.5, -Math.abs(sky.sun[2][2]) - 6]} color="#ffb068" intensity={0.7} />}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onPointerDown={(e) => {
          if (phase !== "deploy") return;
          e.stopPropagation();
          if (e.button === 2) {
            onErase(e.point.x, e.point.z);
            return;
          }
          down.current = true;
          const p = at(e);
          onPlace(p.x, p.z);
        }}
        onPointerMove={(e) => {
          if (!down.current || phase !== "deploy" || tool === "erase") return;
          const p = at(e);
          onPlace(p.x, p.z);
        }}
        onPointerUp={() => (down.current = false)}
        onPointerLeave={() => (down.current = false)}
        onClick={(e) => {
          // A click (not a drag to look around) in the fight.
          if (phase !== "fight" || e.delta > 6) return;
          onFightClick(e.point.x, e.point.z, e.nativeEvent.shiftKey);
        }}
        onContextMenu={(e) => {
          e.nativeEvent.preventDefault();
          // Right-click in the fight: send whoever is picked there.
          if (phase === "fight") onFightClick(e.point.x, e.point.z, false);
        }}
      >
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color={grass} />
      </mesh>
      {/* Hills (clicks go through them to the ground). */}
      {field.hills.map((h, i) => (
        <mesh key={`h${i}`} position={[h.x, 0, h.z]} scale={[1, 0.32 / h.r, 1]} receiveShadow castShadow raycast={() => null}>
          <sphereGeometry args={[h.r, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={grass} flatShading />
        </mesh>
      ))}
      {/* The woods' floor. */}
      {field.woods.map((w, i) => (
        <mesh key={`w${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[w.x, 0.005, w.z]} raycast={() => null}>
          <circleGeometry args={[w.r, 24]} />
          <meshStandardMaterial color="#4c7a35" roughness={1} />
        </mesh>
      ))}
      {/* Mud. */}
      {field.mud.map((m, i) => (
        <mesh key={`m${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[m.x, 0.008, m.z]} raycast={() => null}>
          <circleGeometry args={[m.r, 20]} />
          <meshStandardMaterial color="#6b4f2e" roughness={1} />
        </mesh>
      ))}
      {/* The river, its sandy banks, and the fords (shallow, with stepping stones). */}
      {river && (
        <group raycast={() => null}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, river.z]} raycast={() => null}>
            <planeGeometry args={[HALF_W * 2 + 6, river.half * 2 + 0.16]} />
            <meshStandardMaterial color="#cdb889" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, river.z]} raycast={() => null}>
            <planeGeometry args={[HALF_W * 2 + 6, river.half * 2]} />
            <meshStandardMaterial color="#2f7fc1" transparent opacity={0.9} metalness={0.2} roughness={0.3} />
          </mesh>
          {river.fords.map((f, i) => (
            <group key={`f${i}`}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[f.x, 0.016, river.z]} raycast={() => null}>
                <planeGeometry args={[f.half * 2, river.half * 2]} />
                <meshStandardMaterial color="#8fc0dc" transparent opacity={0.92} />
              </mesh>
              {[-0.5, 0, 0.5].map((k) => (
                <mesh key={k} position={[f.x + k * f.half, 0.03, river.z + k * 0.12]} raycast={() => null}>
                  <dodecahedronGeometry args={[0.06, 0]} />
                  <meshStandardMaterial color="#9a958e" flatShading />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}
      {/* Rocks. */}
      {field.rocks.map((r, i) => (
        <mesh key={`r${i}`} position={[r.x, r.r * 0.45, r.z]} scale={[1, 0.8, 1]} castShadow raycast={() => null}>
          <dodecahedronGeometry args={[r.r, 0]} />
          <meshStandardMaterial color="#8f8a84" flatShading />
        </mesh>
      ))}
      {/* Woods. */}
      <instancedMesh key={`t${trees.length}`} ref={trunks} args={[undefined, undefined, Math.max(1, trees.length)]} castShadow raycast={() => null}>
        <cylinderGeometry args={[0.035, 0.05, 0.5, 6]} />
        <meshStandardMaterial color="#6b4423" />
      </instancedMesh>
      <instancedMesh key={`c${trees.length}`} ref={crowns} args={[undefined, undefined, Math.max(1, trees.length)]} castShadow raycast={() => null}>
        <coneGeometry args={[0.2, 0.55, 7]} />
        {/* A little see-through, so nobody is lost in the trees. */}
        <meshStandardMaterial color="#3f7a35" flatShading transparent opacity={0.82} />
      </instancedMesh>
      {/* Our side, and theirs. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, (US_ZONE[0] + US_ZONE[1]) / 2]} raycast={() => null}>
        <planeGeometry args={[HALF_W * 2, US_ZONE[1] - US_ZONE[0]]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={phase === "deploy" ? 0.2 : 0.04} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, (THEM_ZONE[0] + THEM_ZONE[1]) / 2]} raycast={() => null}>
        <planeGeometry args={[HALF_W * 2, THEM_ZONE[1] - THEM_ZONE[0]]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={phase === "deploy" ? 0.14 : 0.04} depthWrite={false} />
      </mesh>
    </>
  );
}

// The view shakes for a big moment (a charge crashing in, the chief falling):
// a little jolt that dies away, taken off again before the camera is moved
// by the mouse, so it never drifts.
function Shake({ amountRef }: { amountRef: React.RefObject<number> }) {
  const off = useMemo(() => new Vector3(), []);
  useFrame(({ camera }) => {
    camera.position.sub(off);
    off.set(0, 0, 0);
  }, -2);
  useFrame(({ camera, clock }, delta) => {
    const a = Math.min(1, amountRef.current);
    if (a <= 0.002) return;
    const t = clock.elapsedTime * 38;
    off.set(Math.sin(t * 1.3) * a * 0.13, Math.sin(t * 1.7 + 1) * a * 0.1, Math.cos(t * 1.1) * a * 0.13);
    camera.position.add(off);
    amountRef.current = Math.max(0, amountRef.current - delta * 2.4);
  });
  return null;
}

// The view follows the fight: the middle of everyone still fighting, drifting
// there slowly (you can still turn and zoom as you like).
function Follow({ focusRef }: { focusRef: React.RefObject<{ x: number; z: number } | null> }) {
  useFrame((st, delta) => {
    const controls = st.controls as unknown as { target: Vector3 } | null;
    const f = focusRef.current;
    if (!controls?.target || !f) return;
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 1.2);
    const dx = (f.x - controls.target.x) * k;
    const dz = (f.z - controls.target.z) * k;
    controls.target.set(controls.target.x + dx, controls.target.y, controls.target.z + dz);
    st.camera.position.set(st.camera.position.x + dx, st.camera.position.y, st.camera.position.z + dz);
  }, -1.5);
  return null;
}

// Dust kicked up: by riders and anyone charging, where someone falls, and in
// a burst for a big moment. Each puff swells, rises a little and is gone.
type Puff = { x: number; y: number; z: number; born: number; life: number; size: number; dx: number; dz: number };
const MAX_PUFFS = 160;
const MAX_SPARKS = 120;
function Dust({ puffsRef, sim, color }: { puffsRef: React.RefObject<Puff[]>; sim: React.RefObject<BattleSim | null>; color: string }) {
  const mesh = useRef<InstancedMesh>(null);
  const o = useMemo(() => new Object3D(), []);
  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const t = sim.current?.t ?? 0;
    puffsRef.current = puffsRef.current.filter((p) => t - p.born < p.life && t >= p.born);
    let n = 0;
    for (const p of puffsRef.current) {
      const k = (t - p.born) / p.life;
      const fade = k > 0.6 ? (1 - k) / 0.4 : 1;
      o.position.set(p.x + p.dx * k, p.y + 0.05 + k * 0.22, p.z + p.dz * k);
      o.rotation.set(p.born * 3, p.born * 5, 0);
      o.scale.setScalar(p.size * (0.35 + Math.sqrt(k) * 0.9) * fade);
      o.updateMatrix();
      m.setMatrixAt(n++, o.matrix);
      if (n >= MAX_PUFFS) break;
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX_PUFFS]} frustumCulled={false} raycast={() => null}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color={color} flatShading transparent opacity={0.5} depthWrite={false} />
    </instancedMesh>
  );
}

// Arrows that missed, stuck in the ground where they fell: the field fills
// up with them as the fight goes on.
type Stuck = { x: number; y: number; z: number; yaw: number; tilt: number };
const MAX_STUCK = 90;
function StuckArrows({ stuckRef }: { stuckRef: React.RefObject<Stuck[]> }) {
  const shafts = useRef<InstancedMesh>(null);
  const flights = useRef<InstancedMesh>(null);
  const tmp = useMemo(() => ({ a: new Object3D(), p: new Object3D(), out: new Matrix4() }), []);
  const drawn = useRef(-1);
  useFrame(() => {
    const list = stuckRef.current.slice(-MAX_STUCK);
    if (list.length === drawn.current || !shafts.current || !flights.current) return;
    drawn.current = list.length;
    const { a, p, out } = tmp;
    list.forEach((s, i) => {
      a.position.set(s.x, s.y, s.z);
      a.rotation.set(s.tilt, s.yaw, 0, "YXZ");
      a.updateMatrix();
      // Half in the ground: the shaft points back up the way it came.
      p.position.set(0, 0, -0.12);
      p.rotation.set(0, 0, 0);
      p.scale.set(1, 1, 1);
      p.updateMatrix();
      out.multiplyMatrices(a.matrix, p.matrix);
      shafts.current!.setMatrixAt(i, out);
      p.position.set(0, 0, -0.24);
      p.updateMatrix();
      out.multiplyMatrices(a.matrix, p.matrix);
      flights.current!.setMatrixAt(i, out);
    });
    for (const m of [shafts.current, flights.current]) {
      m.count = list.length;
      m.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <>
      <instancedMesh ref={shafts} args={[undefined, undefined, MAX_STUCK]} frustumCulled={false} raycast={() => null}>
        <boxGeometry args={[0.02, 0.02, 0.26]} />
        <meshStandardMaterial color="#e6d6ad" />
      </instancedMesh>
      <instancedMesh ref={flights} args={[undefined, undefined, MAX_STUCK]} frustumCulled={false} raycast={() => null}>
        <boxGeometry args={[0.06, 0.008, 0.06]} />
        <meshStandardMaterial color="#d7263d" />
      </instancedMesh>
    </>
  );
}

// Rain over the field: thin streaks falling, slanting in the wind.
const DROPS = 360;
function Rain() {
  const mesh = useRef<InstancedMesh>(null);
  const dropsRef = useRef<{ x: number; z: number; y: number; v: number }[] | null>(null);
  const o = useMemo(() => new Object3D(), []);
  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m) return;
    if (!dropsRef.current) {
      const rand = mulberry32(11);
      dropsRef.current = Array.from({ length: DROPS }, () => ({ x: (rand() - 0.5) * 16, z: (rand() - 0.5) * 14, y: rand() * 7, v: 7 + rand() * 3 }));
    }
    const drops = dropsRef.current;
    const dt = Math.min(delta, 0.1);
    drops.forEach((d, i) => {
      d.y -= d.v * dt;
      d.x += 1.2 * dt;
      if (d.y < 0) {
        d.y += 7;
        d.x -= 8.4 * (7 / d.v) * 0.17;
      }
      if (d.x > 8) d.x -= 16;
      o.position.set(d.x, d.y, d.z);
      o.rotation.set(0, 0, 0.16);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, DROPS]} frustumCulled={false} raycast={() => null}>
      <boxGeometry args={[0.012, 0.3, 0.012]} />
      <meshBasicMaterial color="#dbe7f2" transparent opacity={0.45} depthWrite={false} />
    </instancedMesh>
  );
}

// A war banner on a pole, its cloth rippling in the wind (three pieces, each
// swinging a little after the one before).
const Banner = ({ color, gold = false, refFn, position }: { color: string; gold?: boolean; refFn?: (g: Group | null) => void; position?: [number, number, number] }) => {
  const cloth = useRef<(Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    cloth.current.forEach((g, i) => {
      if (g) g.rotation.y = Math.sin(t * 3.2 - i * 0.9) * (0.25 + i * 0.12);
    });
  });
  return (
    <group ref={refFn} position={position}>
      <mesh castShadow position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.014, 0.018, 1, 5]} />
        <meshStandardMaterial color="#5a3a1e" />
      </mesh>
      {gold ? (
        // An eagle on top: the legion's standard.
        <mesh position={[0, 1.04, 0]}>
          <octahedronGeometry args={[0.07, 0]} />
          <meshStandardMaterial color="#e3b341" metalness={0.6} roughness={0.35} flatShading />
        </mesh>
      ) : (
        <mesh position={[0, 1.02, 0]}>
          <coneGeometry args={[0.03, 0.07, 4]} />
          <meshStandardMaterial color="#9ca3af" flatShading />
        </mesh>
      )}
      <group position={[0, 0.88, 0]}>
        <group ref={(g) => void (cloth.current[0] = g)}>
          <mesh position={[0.06, 0, 0]}>
            <boxGeometry args={[0.12, 0.2, 0.01]} />
            <meshStandardMaterial color={color} flatShading />
          </mesh>
          <group position={[0.12, 0, 0]} ref={(g) => void (cloth.current[1] = g)}>
            <mesh position={[0.06, 0, 0]}>
              <boxGeometry args={[0.12, 0.19, 0.01]} />
              <meshStandardMaterial color={color} flatShading />
            </mesh>
            <group position={[0.12, 0, 0]} ref={(g) => void (cloth.current[2] = g)}>
              <mesh position={[0.05, -0.01, 0]}>
                <boxGeometry args={[0.1, 0.16, 0.01]} />
                <meshStandardMaterial color={color} flatShading />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};

const SKINS = ["#e0ac69", "#c68642", "#f1c7a0", "#8d5524", "#f5d0b0"];
// Someone on horseback sits this high above the ground (their horse below).
const SADDLE = 0.13;
const MOUNT = 1.3;

// A horse for each rider (drawn under them): body, neck, head, tail and four
// legs that gallop while moving, all from one instanced box.
type Mount = { x: number; y: number; z: number; heading: number; moving: boolean; phase: number; fallen: number; ours: boolean };
const HORSE_PARTS: { size: [number, number, number]; at: [number, number, number]; tilt: number; leg?: number }[] = [
  { size: [0.12, 0.13, 0.4], at: [0, 0.26, 0], tilt: 0 },
  { size: [0.08, 0.2, 0.08], at: [0, 0.37, 0.17], tilt: 0.55 },
  { size: [0.07, 0.07, 0.17], at: [0, 0.46, 0.25], tilt: 0 },
  { size: [0.03, 0.15, 0.03], at: [0, 0.26, -0.22], tilt: -0.5 },
  { size: [0.04, 0.2, 0.04], at: [-0.045, 0.1, 0.14], tilt: 0, leg: 0 },
  { size: [0.04, 0.2, 0.04], at: [0.045, 0.1, 0.14], tilt: 0, leg: 1 },
  { size: [0.04, 0.2, 0.04], at: [-0.045, 0.1, -0.14], tilt: 0, leg: 1 },
  { size: [0.04, 0.2, 0.04], at: [0.045, 0.1, -0.14], tilt: 0, leg: 0 },
];
function Horses({ mounts, max }: { mounts: React.RefObject<Mount[]>; max: number }) {
  const mesh = useRef<InstancedMesh>(null);
  const tmp = useMemo(() => ({ horse: new Object3D(), part: new Object3D(), out: new Matrix4(), colour: new Color() }), []);
  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const list = (mounts.current ?? []).slice(0, Math.floor(max / HORSE_PARTS.length));
    const t = clock.elapsedTime;
    const { horse, part, out, colour } = tmp;
    let n = 0;
    for (const h of list) {
      horse.position.set(h.x, h.y, h.z);
      horse.rotation.set(0, h.heading, (h.fallen * Math.PI) / 2, "YXZ");
      horse.scale.setScalar(MOUNT);
      horse.updateMatrix();
      const gallop = h.moving ? Math.sin(t * 13 + h.phase) * 0.7 : 0;
      for (const p of HORSE_PARTS) {
        part.position.set(p.at[0], p.at[1] + (p.leg === undefined && h.moving ? Math.abs(gallop) * 0.02 : 0), p.at[2]);
        part.rotation.set(p.leg === undefined ? p.tilt : gallop * (p.leg ? 1 : -1), 0, 0);
        part.scale.set(...p.size);
        part.updateMatrix();
        out.multiplyMatrices(horse.matrix, part.matrix);
        m.setMatrixAt(n, out);
        m.setColorAt(n, colour.set(h.ours ? "#8a5a33" : "#3b2a20"));
        n++;
      }
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, max]} castShadow frustumCulled={false} raycast={() => null}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#ffffff" />
    </instancedMesh>
  );
}

// Life bars over the wounded, facing the camera: blue ours, red theirs, pale
// when their nerve is about to go.
type Bar = { x: number; y: number; z: number; k: number; ours: boolean; shaky: boolean };
function Bars({ bars, max }: { bars: React.RefObject<Bar[]>; max: number }) {
  const mesh = useRef<InstancedMesh>(null);
  const tmp = useMemo(() => ({ o: new Object3D(), colour: new Color() }), []);
  useFrame(({ camera }) => {
    const m = mesh.current;
    if (!m) return;
    const { o, colour } = tmp;
    const list = (bars.current ?? []).slice(0, max);
    list.forEach((b, i) => {
      o.position.set(b.x, b.y, b.z);
      o.quaternion.copy(camera.quaternion);
      o.scale.set(0.3 * b.k, 0.035, 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, colour.set(b.shaky ? "#e7e5e4" : b.ours ? "#38bdf8" : "#f87171"));
    });
    m.count = list.length;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, max]} frustumCulled={false} raycast={() => null}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color="#ffffff" depthWrite={false} />
    </instancedMesh>
  );
}

// Flat rings and markers on the ground, as many as needed (the rest hidden).
function Marks({ marks, max, color, inner, outer, opacity = 0.9 }: { marks: React.RefObject<{ x: number; y: number; z: number; s?: number }[]>; max: number; color: string; inner: number; outer: number; opacity?: number }) {
  const mesh = useRef<InstancedMesh>(null);
  const o = useMemo(() => new Object3D(), []);
  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const list = (marks.current ?? []).slice(0, max);
    list.forEach((p, i) => {
      o.position.set(p.x, p.y + 0.025, p.z);
      o.rotation.set(-Math.PI / 2, 0, clock.elapsedTime * 1.5);
      o.scale.setScalar(p.s ?? 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.count = list.length;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, max]} frustumCulled={false} raycast={() => null}>
      <ringGeometry args={[inner, outer, 20]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
    </instancedMesh>
  );
}

// Everyone on the field: before the fight where they were put, then as the
// fight plays out (stepped here, as fast as chosen). The fallen go flying
// from the blow that felled them; every hit throws a spark; the last blows
// play out slowly.
function Army({
  phase,
  placed,
  theirs,
  sim,
  speed,
  theirTunic,
  roman = false,
  era,
  arms,
  field,
  picked,
  onCount,
  onDone,
  cineRef,
}: {
  phase: Phase;
  placed: Placed[];
  theirs: Placed[];
  sim: React.RefObject<BattleSim | null>;
  speed: number;
  theirTunic: string;
  // The Roman legion: helmets, shields and swords.
  roman?: boolean;
  era: number;
  // What each side's shooters and engines carry (General mode).
  arms?: BattleSetup["arms"];
  field: Ground;
  picked: React.RefObject<number[]>;
  onCount: (c: Tally) => void;
  onDone: (s: BattleSim) => void;
  // Film mode: slow motion for the big moments.
  cineRef: React.RefObject<Cine>;
}) {
  const clubs = useRef<Agent[]>([]);
  const spears = useRef<Agent[]>([]);
  const bows = useRef<Agent[]>([]);
  const riders = useRef<Agent[]>([]);
  const mercs = useRef<Agent[]>([]);
  const chiefs = useRef<Agent[]>([]);
  const raiders = useRef<Agent[]>([]);
  const bowmen = useRef<Agent[]>([]);
  const horsemen = useRef<Agent[]>([]);
  const mounts = useRef<Mount[]>([]);
  const pickedMarks = useRef<{ x: number; y: number; z: number; s?: number }[]>([]);
  const heroMarks = useRef<{ x: number; y: number; z: number; s?: number }[]>([]);
  const goalMarks = useRef<{ x: number; y: number; z: number; s?: number }[]>([]);
  const runMarks = useRef<{ x: number; y: number; z: number; s?: number }[]>([]);
  const bars = useRef<Bar[]>([]);
  const sparks = useRef<InstancedMesh>(null);
  const statics = useRef<(Group | null)[]>([]);
  const arrows = useRef<(Group | null)[]>([]);
  const acc = useRef(0);
  const counted = useRef(0);
  const ended = useRef(false);
  const spark = useMemo(() => new Object3D(), []);
  const maxStatics = 28;
  const maxArrows = 80;
  // The show: dust, arrows left in the ground, the view's shake, banners,
  // and the sounds of the fight (a few at a time, so it never turns to noise).
  const puffs = useRef<Puff[]>([]);
  const stuck = useRef<Stuck[]>([]);
  const shake = useRef(0);
  const focus = useRef<{ x: number; z: number } | null>(null);
  const lastDust = useRef(new Map<number, number>());
  const inFlight = useRef(new Map<object, Stuck | null>());
  const heard = useRef({ t: 0, events: 0, clash: 0, arrow: 0, fall: 0 });
  const ourBanner = useRef<Group | null>(null);
  const theirBanner = useRef<Group | null>(null);
  const bearer = useRef<{ sim: BattleSim | null; id: number }>({ sim: null, id: -1 });
  const dustColor = field.biome === "marsh" ? "#8a7b5c" : field.biome === "forest" ? "#a89a74" : "#d4c39a";
  const ground = (x: number, z: number) => heightAt(field, x, z) - (waterAt(field, x, z) === "deep" ? 0.07 : waterAt(field, x, z) === "ford" ? 0.02 : 0);

  useFrame(({ clock }, delta) => {
    const s = sim.current;
    const fighting = phase !== "deploy" && s;
    if (fighting && phase === "fight" && !s.over) {
      const left = (side: "us" | "them") => s.fighters.filter((f) => stillFighting(f) && f.side === side).length;
      const slow = Math.min(left("us"), left("them")) <= 1 ? SLOW_MO : 1;
      acc.current += Math.min(delta, 0.1) * speed * Math.min(slow, cineRef.current.slow);
      while (acc.current >= STEP && !s.over) {
        stepBattle(s);
        acc.current -= STEP;
      }
      if (s.over && !ended.current) {
        ended.current = true;
        onDone(s);
      }
    }
    const t = s?.t ?? 0;
    if (s && fighting) {
      const h = heard.current;
      const now = performance.now();
      const since = s.t < h.t ? -1 : h.t;
      const puff = (x: number, z: number, size: number, life = 0.8, spread = 0.25) => {
        const a = Math.random() * Math.PI * 2;
        puffs.current.push({ x, y: ground(x, z), z, born: s.t, life, size, dx: Math.cos(a) * spread, dz: Math.sin(a) * spread });
        if (puffs.current.length > MAX_PUFFS) puffs.current.shift();
      };
      let blows = 0;
      let shots = 0;
      let falls = 0;
      for (const f of s.fighters) {
        if (FIGHTERS[f.kind].still) continue;
        if (f.struckAt > since && f.struckAt <= s.t) {
          if (shoots(f.kind)) shots++;
          else blows++;
        }
        if (!f.alive && f.diedAt > since && f.diedAt <= s.t) {
          falls++;
          for (let i = 0; i < 3; i++) puff(f.x, f.z, 0.14, 0.9, 0.35);
        }
        // Riders, and anyone charging or running, kick up dust as they go.
        if (f.alive && f.moving && !f.fled && (FIGHTERS[f.kind].charge || f.run > 0.5 || f.routed)) {
          const last = lastDust.current.get(f.id) ?? -9;
          if (s.t - last > (FIGHTERS[f.kind].charge ? 0.1 : 0.18) || last > s.t) {
            lastDust.current.set(f.id, s.t);
            puff(f.x - Math.sin(f.heading) * 0.12, f.z - Math.cos(f.heading) * 0.12, FIGHTERS[f.kind].charge ? 0.11 : 0.07, 0.7, 0.12);
          }
        }
      }
      // Big moments: the view jolts, the dust flies, a roar goes up.
      for (const e of s.events.slice(Math.min(h.events, s.events.length))) {
        if (e.t <= since || e.shake === undefined || e.x === undefined || e.z === undefined) continue;
        shake.current = Math.max(shake.current, e.shake);
        for (let i = 0; i < Math.round(4 + e.shake * 10); i++) puff(e.x + (Math.random() - 0.5) * 0.5, e.z + (Math.random() - 0.5) * 0.5, 0.12 + e.shake * 0.1, 1.1, 0.5);
        if (e.shake >= 0.3) playSfx("shout");
        if (e.shake >= 0.5) playSfx("battle");
        // Film mode: the biggest ones play in slow motion.
        if (e.shake >= 0.5 && cineMoment(cineRef.current, s.t, e.x, e.z)) playSfx("boom");
      }
      h.events = s.events.length;
      if (blows && now - h.clash > 90) {
        h.clash = now;
        playSfx("clash");
      }
      if (shots && now - h.arrow > 160) {
        h.arrow = now;
        playSfx("arrow");
      }
      if (falls && now - h.fall > 200) {
        h.fall = now;
        playSfx("hurt");
      }
      h.t = s.t;
      // Where the fight is: the middle of everyone still fighting (kept on the field).
      const busy = s.fighters.filter((f) => stillFighting(f));
      if (busy.length) {
        const cx = busy.reduce((n, f) => n + f.x, 0) / busy.length;
        const cz = busy.reduce((n, f) => n + f.z, 0) / busy.length;
        focus.current = { x: Math.max(-2.2, Math.min(2.2, cx)), z: Math.max(-2.4, Math.min(1.6, cz)) };
      }
    }
    // Who to draw: the fight's figures, or (deploying) where they were put.
    const list = fighting
      ? s.fighters
      : [
          ...placed.map((p, i) => ({ id: i, side: "us" as const, kind: p.kind, x: p.x, z: p.z, alive: true, heading: Math.PI, moving: false, struckAt: -9, hurtAt: -9, diedAt: -1, flung: 0, goal: null, holding: false })),
          ...theirs.map((p, i) => ({ id: 1000 + i, side: "them" as const, kind: p.kind, x: p.x, z: p.z, alive: true, heading: 0, moving: false, struckAt: -9, hurtAt: -9, diedAt: -1, flung: 0, goal: null, holding: false })),
        ];
    const won = s?.over ? s.won : null;
    const out = {
      club: [] as Agent[],
      spear: [] as Agent[],
      bow: [] as Agent[],
      rider: [] as Agent[],
      merc: [] as Agent[],
      chief: [] as Agent[],
      raider: [] as Agent[],
      bowman: [] as Agent[],
      horseman: [] as Agent[],
    };
    const horses: Mount[] = [];
    const goals: { x: number; y: number; z: number; s?: number }[] = [];
    const runs: { x: number; y: number; z: number; s?: number }[] = [];
    const hurtBars: Bar[] = [];
    let si = 0;
    let sparked = 0;
    for (const f of list) {
      const spec = FIGHTERS[f.kind];
      if (spec.still) {
        const g = statics.current[si++];
        if (!g) continue;
        const y = ground(f.x, f.z);
        g.visible = true;
        // Broken down: it sinks and tips over.
        const broken = !f.alive ? Math.min(1, (t - f.diedAt) / 0.5) : 0;
        g.position.set(f.x, y - broken * 0.15, f.z);
        // (An engine faces the other side.)
        g.rotation.set(broken * 1.2, f.kind === "engine" && f.side === "them" ? Math.PI : 0, 0);
        for (const c of g.children) {
          c.visible = c.name === f.kind;
          // A trebuchet, or a cannon once that side has them.
          if (c.name === "engine") for (const e of c.children) e.visible = e.name === (arms?.[f.side]?.guns ?? "trebuchet");
        }
        continue;
      }
      // Run off the field: gone (alive, home again), not lying there.
      if ("fled" in f && f.fled) continue;
      const running = "routed" in f && f.routed && f.alive;
      const us = f.side === "us";
      const riding = !!spec.charge;
      // Felled: flung away from the blow, tumbling, then down.
      const k = f.alive ? 0 : Math.min(1, (t - f.diedAt) / 0.5);
      const fly = f.flung * (1 - (1 - k) * (1 - k));
      const x = f.x + Math.sin(f.heading) * fly;
      const z = f.z + Math.cos(f.heading) * fly;
      const lift = Math.sin(k * Math.PI) * f.flung * 0.45;
      // A shot is quicker to draw than a blow.
      const blowTime = shoots(f.kind) ? 0.6 : 0.45;
      const strike = t - f.struckAt < blowTime ? (t - f.struckAt) / blowTime : undefined;
      const fallen = f.alive ? 0 : Math.min(1, (t - f.diedAt) / 0.45);
      const lead = "captain" in f && !!f.captain;
      const big = (f.kind === "brute" ? 1.75 : f.kind === "chief" ? 1.6 : f.kind === "torch" ? 1.3 : f.kind === "merc" ? 1.55 : 1.45) * (lead ? 1.15 : 1);
      // Allies who rode in to help wear their own kingdom's teal.
      const tunic = "ally" in f && f.ally
        ? "#0f766e"
        : us
        ? ({ chief: "#7c3aed", spearman: "#3f5f8a", archer: "#2f6b4f", rider: "#4b5e9a", merc: "#8a6d2b" } as Record<string, string>)[f.kind] ?? "#5b6f8a"
        : f.kind === "torch"
          ? "#c2410c"
          : f.kind === "brute"
            ? "#5a1414"
            : f.kind === "bowman"
              ? "#6b2a2a"
              : theirTunic;
      const y = ground(x, z) + lift;
      const agent: Agent = {
        x,
        y: y + (riding && !fallen ? SADDLE * MOUNT : 0),
        z,
        heading: f.heading + (f.alive ? 0 : k * f.flung * 5),
        moving: f.alive && f.moving && !riding,
        scale: big,
        tunic,
        skin: SKINS[f.id % SKINS.length],
        hair: f.kind === "merc" ? "#5a3a1a" : "#2b1b10",
        phase: f.id * 0.7,
        strike: f.alive ? strike : undefined,
        fallen,
        crown: f.kind === "chief" || lead,
        cheer: f.alive && won !== null && (us ? won : !won),
        riding: riding && !fallen,
      };
      if (riding) horses.push({ x: f.x, y: ground(f.x, f.z), z: f.z, heading: f.heading, moving: f.alive && f.moving, phase: f.id * 0.9, fallen, ours: us });
      // A spark where a blow or an arrow just landed.
      const hurt = t - f.hurtAt;
      // A burst of bits flying out from where a blow or an arrow just landed.
      if (fighting && hurt < 0.22 && sparks.current && sparked < MAX_SPARKS - 3) {
        const g = 1 - hurt / 0.22;
        for (let j = 0; j < 3; j++) {
          const a = f.id * 2.4 + j * 2.1 + Math.floor(f.hurtAt * 10);
          const reach = (1 - g) * 0.22;
          spark.position.set(f.x + Math.cos(a) * reach, y + 0.42 * big * 0.75 + (1 - g) * 0.12 - (1 - g) * (1 - g) * 0.2, f.z + Math.sin(a) * reach);
          spark.rotation.set(t * 9 + j, t * 7, 0);
          spark.scale.setScalar((j === 0 ? 0.06 : 0.035) + g * 0.07);
          spark.updateMatrix();
          sparks.current.setMatrixAt(sparked++, spark.matrix);
        }
      }
      // Over the wounded: how much life is left (pale when their nerve is going).
      if (fighting && "hp" in f && f.alive && f.hp < f.maxHp && !running)
        hurtBars.push({ x, y: agent.y + 0.6 * big, z, k: Math.max(0.05, f.hp / f.maxHp), ours: us, shaky: f.morale < 35 });
      if (running) runs.push({ x: f.x, y: ground(f.x, f.z), z: f.z, s: riding ? 1.4 : 1 });
      if (f.alive && us && f.goal && !f.holding) goals.push({ x: f.goal.x, y: ground(f.goal.x, f.goal.z), z: f.goal.z, s: 0.6 });
      const group: keyof typeof out = us
        ? f.kind === "spearman"
          ? "spear"
          : f.kind === "archer"
            ? "bow"
            : f.kind === "rider"
              ? "rider"
              : f.kind === "merc"
                ? "merc"
                : f.kind === "chief"
                  ? "chief"
                  : "club"
        : f.kind === "bowman"
          ? "bowman"
          : f.kind === "horseman"
            ? "horseman"
            : "raider";
      out[group].push(agent);
    }
    if (sparks.current) {
      sparks.current.count = sparked;
      sparks.current.instanceMatrix.needsUpdate = true;
    }
    for (let i = si; i < maxStatics; i++) if (statics.current[i]) statics.current[i]!.visible = false;
    clubs.current = out.club;
    spears.current = out.spear;
    bows.current = out.bow;
    riders.current = out.rider;
    mercs.current = out.merc;
    chiefs.current = out.chief;
    raiders.current = out.raider;
    bowmen.current = out.bowman;
    horsemen.current = out.horseman;
    mounts.current = horses;
    goalMarks.current = goals;
    runMarks.current = runs;
    bars.current = hurtBars;
    // Banners: our chief carries ours; one of theirs (their biggest, or the
    // one in the middle) carries theirs. A banner goes down with its bearer.
    if (s && bearer.current.sim !== s) {
      const them = s.fighters.filter((f) => f.side === "them" && !FIGHTERS[f.kind].still);
      const cx = them.reduce((n, f) => n + f.x, 0) / Math.max(1, them.length);
      const cz = them.reduce((n, f) => n + f.z, 0) / Math.max(1, them.length);
      const pick = them.find((f) => f.captain) ?? them.find((f) => f.kind === "brute") ?? [...them].sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz))[0];
      bearer.current = { sim: s, id: pick ? pick.id : -1 };
    }
    const carry = (g: Group | null, f: { x: number; z: number; alive: boolean; diedAt: number; heading: number; kind: FighterKind; fled?: boolean } | undefined) => {
      if (!g) return;
      if (!f || f.fled) {
        g.visible = false;
        return;
      }
      g.visible = true;
      const down = f.alive ? 0 : Math.min(1, (t - f.diedAt) / 0.6);
      const back = 0.1;
      const lift = FIGHTERS[f.kind].charge ? 0.28 : 0.08;
      g.position.set(f.x - Math.sin(f.heading) * back, ground(f.x, f.z) + lift * (1 - down), f.z - Math.cos(f.heading) * back);
      g.rotation.set(down * 1.45, f.heading + Math.PI / 2, 0, "YXZ");
    };
    if (s) {
      carry(ourBanner.current, s.fighters.find((f) => f.kind === "chief" && f.side === "us"));
      carry(theirBanner.current, s.fighters[bearer.current.id]);
    } else {
      carry(ourBanner.current, undefined);
      carry(theirBanner.current, undefined);
    }
    // Rings: who is picked, and (gold) who you fight as.
    const at = (id: number) => {
      const f = s?.fighters[id];
      return f && f.alive ? [{ x: f.x, y: ground(f.x, f.z), z: f.z, s: FIGHTERS[f.kind].charge ? 1.4 : 1 }] : [];
    };
    pickedMarks.current = s ? (picked.current ?? []).flatMap(at) : [];
    heroMarks.current = s?.control ? at(s.control.id) : [];
    // Arrows in flight, on an arc from the bow (or tower) to their mark (or
    // just beside it, when they miss, or the rock that stops them).
    const flying = s?.arrows ?? [];
    if (s) {
      const now = new Set<object>(flying);
      for (const [a, at] of inFlight.current) {
        if (now.has(a)) continue;
        inFlight.current.delete(a);
        if (at) {
          stuck.current.push(at);
          if (stuck.current.length > MAX_STUCK) stuck.current.shift();
        }
      }
    }
    arrows.current.forEach((m, i) => {
      if (!m) return;
      const a = flying[i];
      if (!a || !s) {
        m.visible = false;
        return;
      }
      const target = s.fighters[a.target];
      const k = Math.min(1, (t - a.shot) / Math.max(0.01, a.lands - a.shot));
      const dx = target.x - a.from.x;
      const dz = target.z - a.from.z;
      const d = Math.hypot(dx, dz) || 1;
      const ex = a.stop ? a.stop.x : target.x + (-dz / d) * a.miss;
      const ez = a.stop ? a.stop.z : target.z + (dx / d) * a.miss;
      const lift = 0.25 + d * 0.18;
      const y0 = ground(a.from.x, a.from.z) + 0.6;
      const y1 = ground(ex, ez) + (a.miss ? 0.05 : a.stop ? 0.2 : 0.4);
      const y = y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * lift;
      // Pointing along the arc: up at first, down as it falls.
      const slope = (y1 - y0) / d + (Math.cos(k * Math.PI) * Math.PI * lift) / d;
      m.visible = true;
      // A musket ball or an engine's stone flies as a ball, not an arrow.
      m.children.forEach((c, j) => (c.visible = a.ball ? j === 3 : j < 3));
      // Where it ends up if it misses: stuck in the ground, leaning back the way it came.
      if (a.ball) inFlight.current.set(a, null);
      else if (a.miss || a.stop) {
        const yaw = Math.atan2(ex - a.from.x, ez - a.from.z);
        inFlight.current.set(a, { x: ex, y: ground(ex, ez) + (a.stop ? 0.12 : 0.02), z: ez, yaw, tilt: 0.6 + Math.min(0.5, d * 0.06) });
      } else inFlight.current.set(a, null);
      m.position.set(a.from.x + (ex - a.from.x) * k, y, a.from.z + (ez - a.from.z) * k);
      m.rotation.set(-Math.atan(slope), Math.atan2(ex - a.from.x, ez - a.from.z), 0, "YXZ");
    });
    // The tally, a few times a second (paused too, so orders show at once).
    if (s && clock.elapsedTime - counted.current > 0.25) {
      counted.current = clock.elapsedTime;
      const side = (who: "us" | "them"): Side => {
        const mine = s.fighters.filter((f) => f.alive && f.side === who && !FIGHTERS[f.kind].still);
        const steady = mine.filter((f) => !f.routed);
        const nerve = steady.length ? steady.reduce((n, f) => n + Math.max(0, f.morale), 0) / steady.length : 0;
        return { fighting: steady.length, running: mine.length - steady.length, nerve };
      };
      const rally = rallyReady(s) ? 0 : s.fighters.some((c) => c.kind === "chief" && c.side === "us" && stillFighting(c)) ? Math.max(1, Math.ceil(RALLY.every - (t - s.ralliedAt))) : -1;
      onCount({ us: side("us"), them: side("them"), events: [...s.events], t, rally });
    }
  });

  return (
    <>
      <Figures agents={clubs} max={56} weapon={era >= 2 ? "sword" : "club"} colorKey="club" />
      <Figures agents={spears} max={56} weapon="spear" colorKey="spear" />
      <Figures agents={bows} max={56} weapon={arms?.us?.shot === "musket" ? "gun" : "bow"} colorKey="bow" />
      <Figures agents={riders} max={56} weapon={era >= 2 ? "sword" : "spear"} colorKey="rider" />
      <Figures agents={mercs} max={56} weapon="sword" colorKey="merc" />
      <Figures agents={chiefs} max={2} weapon="sword" colorKey="chief" />
      <Figures agents={raiders} max={56} weapon={roman ? "sword" : "club"} gear={roman ? "roman" : undefined} colorKey={roman ? "roman" : "raider"} />
      <Figures agents={bowmen} max={56} weapon={arms?.them?.shot === "musket" ? "gun" : "bow"} colorKey="bowman" />
      <Figures agents={horsemen} max={56} weapon="club" colorKey="horseman" />
      <Horses mounts={mounts} max={HORSE_PARTS.length * 44} />
      <Marks marks={pickedMarks} max={56} color="#67e8f9" inner={0.19} outer={0.24} />
      <Marks marks={heroMarks} max={1} color="#fcd34d" inner={0.2} outer={0.28} />
      <Marks marks={goalMarks} max={56} color="#67e8f9" inner={0.05} outer={0.1} opacity={0.6} />
      {/* Running away: a pale ring (ours can be turned back by fighting as them). */}
      <Marks marks={runMarks} max={88} color="#f5f5f4" inner={0.15} outer={0.19} opacity={0.75} />
      <Bars bars={bars} max={88} />
      <Shake amountRef={shake} />
      {phase !== "deploy" && <Follow focusRef={focus} />}
      <Dust puffsRef={puffs} sim={sim} color={dustColor} />
      <StuckArrows stuckRef={stuck} />
      <Banner refFn={(g) => void (ourBanner.current = g)} color="#7c3aed" />
      <Banner refFn={(g) => void (theirBanner.current = g)} color={roman ? "#b91c1c" : theirTunic} gold={roman} />
      {/* Their camp, behind their lines. */}
      <Banner position={[-HALF_W + 0.4, ground(-HALF_W + 0.4, THEM_ZONE[0] - 0.35), THEM_ZONE[0] - 0.35]} color={roman ? "#b91c1c" : theirTunic} gold={roman} />
      <Banner position={[HALF_W - 0.4, ground(HALF_W - 0.4, THEM_ZONE[0] - 0.35), THEM_ZONE[0] - 0.35]} color={roman ? "#b91c1c" : theirTunic} gold={roman} />
      <instancedMesh ref={sparks} args={[undefined, undefined, MAX_SPARKS]} frustumCulled={false} raycast={() => null}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#fff3b0" />
      </instancedMesh>
      {Array.from({ length: maxStatics }, (_, i) => (
        <group key={i} ref={(g) => void (statics.current[i] = g)} visible={false}>
          {/* A palisade: three sharpened stakes, lashed. */}
          <group name="palisade">
            {[-0.13, 0, 0.13].map((x) => (
              <group key={x} position={[x, 0, 0]}>
                <mesh castShadow position={[0, 0.22, 0]}>
                  <cylinderGeometry args={[0.04, 0.045, 0.44, 6]} />
                  <meshStandardMaterial color="#7a4a24" />
                </mesh>
                <mesh castShadow position={[0, 0.49, 0]}>
                  <coneGeometry args={[0.04, 0.1, 6]} />
                  <meshStandardMaterial color="#a8763e" />
                </mesh>
              </group>
            ))}
            <mesh position={[0, 0.3, 0]}>
              <boxGeometry args={[0.34, 0.03, 0.05]} />
              <meshStandardMaterial color="#4f8a2c" />
            </mesh>
          </group>
          {/* A watch tower: four legs, a platform, a roof. */}
          <group name="tower">
            {[
              [-0.15, -0.15],
              [0.15, -0.15],
              [-0.15, 0.15],
              [0.15, 0.15],
            ].map(([x, z]) => (
              <mesh key={`${x}${z}`} castShadow position={[x, 0.45, z]}>
                <boxGeometry args={[0.05, 0.9, 0.05]} />
                <meshStandardMaterial color="#6b4423" />
              </mesh>
            ))}
            <mesh castShadow position={[0, 0.92, 0]}>
              <boxGeometry args={[0.44, 0.06, 0.44]} />
              <meshStandardMaterial color="#8a5a2e" />
            </mesh>
            <mesh castShadow position={[0, 1.28, 0]}>
              <coneGeometry args={[0.36, 0.3, 4]} />
              <meshStandardMaterial color="#9b1c1c" flatShading />
            </mesh>
          </group>
          {/* A siege engine: a trebuchet (its arm cocked back), or a cannon on its carriage. */}
          <group name="engine">
            <group name="trebuchet">
              {[-0.13, 0.13].map((x) => (
                <mesh key={x} castShadow position={[x, 0.3, 0]} rotation={[0, 0, x > 0 ? -0.12 : 0.12]}>
                  <boxGeometry args={[0.04, 0.6, 0.06]} />
                  <meshStandardMaterial color="#6b4423" />
                </mesh>
              ))}
              <mesh castShadow position={[0, 0.03, 0]}>
                <boxGeometry args={[0.36, 0.06, 0.5]} />
                <meshStandardMaterial color="#5a3a1c" />
              </mesh>
              <mesh castShadow position={[0, 0.48, 0.08]} rotation={[-0.9, 0, 0]}>
                <boxGeometry args={[0.035, 0.035, 0.75]} />
                <meshStandardMaterial color="#8a5a2e" />
              </mesh>
              <mesh castShadow position={[0, 0.35, -0.12]}>
                <boxGeometry args={[0.14, 0.14, 0.14]} />
                <meshStandardMaterial color="#6e6a64" />
              </mesh>
            </group>
            <group name="cannon">
              {[-0.12, 0.12].map((x) => (
                <mesh key={x} castShadow position={[x, 0.09, 0.02]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.09, 0.09, 0.03, 10]} />
                  <meshStandardMaterial color="#5a3a1c" />
                </mesh>
              ))}
              <mesh castShadow position={[0, 0.07, 0.08]}>
                <boxGeometry args={[0.16, 0.06, 0.34]} />
                <meshStandardMaterial color="#6b4423" />
              </mesh>
              {/* The barrel points at their side (towards -z). */}
              <mesh castShadow position={[0, 0.16, -0.06]} rotation={[Math.PI / 2 - 0.15, 0, 0]}>
                <cylinderGeometry args={[0.045, 0.06, 0.42, 10]} />
                <meshStandardMaterial color="#2f2f33" metalness={0.6} roughness={0.4} />
              </mesh>
            </group>
          </group>
        </group>
      ))}
      {/* Arrows: a pale shaft with red feathers, big enough to follow. */}
      {Array.from({ length: maxArrows }, (_, i) => (
        <group key={i} ref={(g) => void (arrows.current[i] = g)} visible={false}>
          <mesh>
            <boxGeometry args={[0.022, 0.022, 0.36]} />
            <meshStandardMaterial color="#f1e2bd" emissive="#3a2a10" />
          </mesh>
          <mesh position={[0, 0, -0.16]}>
            <boxGeometry args={[0.07, 0.008, 0.07]} />
            <meshStandardMaterial color="#d7263d" />
          </mesh>
          <mesh position={[0, 0, 0.19]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.025, 0.06, 4]} />
            <meshStandardMaterial color="#5f656b" />
          </mesh>
          <mesh visible={false}>
            <sphereGeometry args={[0.05, 8, 6]} />
            <meshStandardMaterial color="#26262a" metalness={0.5} />
          </mesh>
        </group>
      ))}
    </>
  );
}

// A side in the header: how many still fight (and how many run), and their
// nerve as a small bar.
function Nerve({ label, side, color, bar }: { label: string; side: Side; color: string; bar: string }) {
  return (
    <span className="flex items-center gap-1.5" title={`${label}: nerve ${Math.round(side.nerve)} of 100`}>
      <span className={color}>
        {label} {side.fighting}
        {side.running > 0 && <span className="text-white/60"> ({side.running} running)</span>}
      </span>
      <span className="h-1.5 w-12 overflow-hidden rounded-sm bg-white/15">
        <span className={cn("block h-full transition-all", bar, side.nerve < 35 && "animate-pulse")} style={{ width: `${Math.min(100, side.nerve)}%` }} />
      </span>
    </span>
  );
}
