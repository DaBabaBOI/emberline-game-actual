"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { BUILDINGS, BUILDINGS_BY_ID, CHIEF_HP, LEADER, PLANT_COST, RELIGHT_WOOD } from "@/game/content";
import { useGame } from "@/components/civ/game-provider";
import { PixelIcon } from "@/components/civ/pixel-icon";
import { VillagerTalk } from "./villager-talk";
import { leader, leaderButtons, leaderStick, setLeaderBuild, setLeaderMenu, setLeaderView, useLeader } from "@/components/civ/world/leader";
import { band, bandLine, bandWanted, onBandLine, toggleBand } from "@/components/civ/world/band";
import { hexDistance, worldToAxial } from "@/game/hex";
import { buildingCost, canAfford, isLit, isUnlocked, placementError, plantError } from "@/game/engine";
import type { IconId } from "@/game/sprites";

// Leader mode on screen: in first person, a crosshair, what you can do right
// now (talk to a villager, strike a raider), the controls, and the job menu;
// in the build view, a way back to the chief.
export function LeaderHud() {
  const { state } = useGame();
  const { view, prompt, menu, locked, build, pops, hp, hurt, down, boat } = useLeader();
  // What the chief can build now, for the hotbar.
  const hotbar = BUILDINGS.filter((b) => b.era <= state.era && isUnlocked(state, b));
  // First person: Leader mode, or any game where the player chose to walk.
  const fp = view === "fp";
  const switchKey = state.leader ? "Tab" : "V";
  const touch = useTouchScreen();
  // Someone has run up with news (an event card): the walking hints step
  // aside, and 1, 2, 3 answer them rather than pick a building.
  const news = !!state.event;

  // 1-9 pick a building (again: put it away); the wheel runs through them all.
  useEffect(() => {
    if (!fp) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (news) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= 9 && hotbar[n - 1]) setLeaderBuild(build === hotbar[n - 1].id ? null : hotbar[n - 1].id);
    };
    const wheel = (e: WheelEvent) => {
      if (!document.pointerLockElement || !hotbar.length) return;
      const at = hotbar.findIndex((b) => b.id === build);
      const next = at < 0 ? 0 : (at + (e.deltaY > 0 ? 1 : -1) + hotbar.length) % hotbar.length;
      setLeaderBuild(hotbar[next].id);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("wheel", wheel);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("wheel", wheel);
    };
  });

  // The base game on the map: nothing here (the Walk button is in the bottom bar).
  if (!state.leader && view === "map") return null;

  if (view === "map")
    return (
      <div className="pointer-events-none fixed inset-x-0 top-[5.5rem] z-[15] flex justify-center px-3">
        <div className="pixel-panel-dark font-pixel pointer-events-auto flex items-center gap-3 px-3 py-1.5 text-xs text-white" data-testid="leader-build-view">
          <span>Build view: pick a building and place it. The chief waits where you left them (the crowned figure).</span>
          <button type="button" onClick={() => setLeaderView("fp")} className="pixel-btn bg-amber-400 px-2 py-0.5 text-[#2b2119]">
            Walk ({switchKey})
          </button>
        </div>
      </div>
    );

  const hits = state.raid?.leaderHits ?? 0;

  return (
    <>
      {/* The crosshair. */}
      <div className="pointer-events-none fixed left-1/2 top-1/2 z-[15] -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
        <span className="block h-1.5 w-1.5 rounded-full bg-white/90 shadow-[0_0_0_2px_rgba(0,0,0,0.45)]" />
      </div>

      {/* What the chief just got by hand. */}
      <div className="pointer-events-none fixed left-1/2 top-[44%] z-[15] -translate-x-1/2" aria-live="polite">
        {pops.map((p) => (
          <span key={p.id} className={"leader-pop font-pixel absolute left-3 whitespace-nowrap drop-shadow-[0_2px_0_rgba(0,0,0,0.7)] " + (p.big ? "text-lg text-amber-300" : "text-sm text-white")}>
            {p.text}
          </span>
        ))}
      </div>

      {/* A blow taken: red at the edges. Struck down: dark, then waking by the fire. */}
      {hurt > 0 && <div key={hurt} className="hurt-flash pointer-events-none fixed inset-0 z-[14]" aria-hidden="true" />}
      {down && (
        <div className="down-fade pointer-events-none fixed inset-0 z-[16] flex items-center justify-center" data-testid="chief-down">
          <p className="font-pixel max-w-md px-4 text-center text-lg text-white">
            You were struck down! Your people carried you back to the fire. Catch your breath before you fight again.
          </p>
        </div>
      )}

      {/* The chief's hearts: in a fight, or while still hurt. */}
      {(prompt?.kind === "fight" || hp < CHIEF_HP.hp) && !down && (
        <div className="pointer-events-none fixed inset-x-0 top-[64%] z-[15] flex justify-center gap-0.5" data-testid="chief-hearts" aria-label={`Health ${hp} of ${CHIEF_HP.hp}`}>
          {Array.from({ length: CHIEF_HP.hp }, (_, i) => (
            <span key={i} className={"text-lg drop-shadow-[0_2px_0_rgba(0,0,0,0.7)] " + (i < hp ? "text-red-500" : "text-white/30")}>
              ♥
            </span>
          ))}
        </div>
      )}

      {/* Raiders about: which way, and how far. */}
      {state.raid && state.raid.response !== "hide" && <RaidCompass />}

      {/* What you can do right now. */}
      {prompt && !menu && !news && (
        <div className="pointer-events-none fixed inset-x-0 top-[58%] z-[15] flex justify-center" data-testid="leader-prompt">
          <span className="pixel-panel-dark font-pixel px-3 py-1 text-sm text-white">
            <PromptText prompt={prompt} hits={hits} />
          </span>
        </div>
      )}

      {/* On a touch screen: a stick to walk, drag to look, and buttons. */}
      {touch && !menu && <TouchControls />}

      {/* Take the mouse to look around. */}
      {!locked && !menu && !touch && !news && (
        <div className="pointer-events-none fixed inset-x-0 top-[40%] z-[15] flex justify-center">
          <span className="pixel-panel-dark font-pixel px-3 py-1.5 text-sm text-white">Click the view to look around</span>
        </div>
      )}

      {/* The hotbar: what the chief can build, right here. */}
      {hotbar.length > 0 && !news && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[3.6rem] z-[15] flex justify-center px-3" data-testid="leader-hotbar">
          <div className="pixel-panel-dark pointer-events-auto flex max-w-[94vw] gap-1 overflow-x-auto p-1">
            {hotbar.map((b, i) => {
              const cost = buildingCost(state, b);
              const afford = canAfford(state, cost);
              const on = build === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setLeaderBuild(on ? null : b.id)}
                  title={`${b.name}: ${Object.entries(cost)
                    .filter(([, v]) => v)
                    .map(([k, v]) => `${v} ${k === "currency" ? "coins" : k}`)
                    .join(", ")}`}
                  className={
                    "relative flex h-11 w-11 shrink-0 items-center justify-center border-2 " +
                    (on ? "border-amber-300 bg-amber-400/30" : "border-white/15 bg-black/30") +
                    (afford ? "" : " opacity-45")
                  }
                  data-testid={`hotbar-${b.id}`}
                >
                  <PixelIcon name={b.icon as IconId} size={26} />
                  {i < 9 && <span className="font-num absolute left-0.5 top-0 text-[10px] text-white/80">{i + 1}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* What your people say as you walk (subtitles), and who walks with you. */}
      {!news && <BandSubtitle />}
      {/* The controls, and the way to the build view. */}
      <div className="pointer-events-none fixed bottom-1 left-1/2 z-[15] flex -translate-x-1/2 items-center justify-center gap-2 whitespace-nowrap px-3" data-testid="leader-controls">
        <span className={"pixel-panel-dark font-pixel hidden px-2 py-1 text-[11px] text-white/85" + (touch ? "" : " md:inline")}>
          {boat
            ? `In the canoe: WASD paddle · Shift paddle hard · E step ashore by dry land · unknown water is mapped as you go · ${switchKey} map · Esc mouse`
            : `WASD walk · Shift run · Space jump · E talk / go in / take a canoe · Click act · P plant · 1-9 build · Q put away · G your people · ${switchKey} map · Esc mouse`}
        </span>
        <button type="button" onClick={() => setLeaderView("map")} className="pixel-btn font-pixel pointer-events-auto bg-amber-400 px-3 py-1 text-sm text-[#2b2119]" data-testid="leader-to-map">
          {state.leader ? "Build view" : "Back to the map"} ({switchKey})
        </button>
      </div>

      {/* Talking with a villager (and sending them to work). */}
      {menu && <VillagerTalk key={menu.index} index={menu.index} name={menu.name} onClose={() => setLeaderMenu(null)} />}
    </>
  );
}

// What you can do with what's under the crosshair, in words.
function PromptText({ prompt, hits }: { prompt: NonNullable<ReturnType<typeof useLeader>["prompt"]>; hits: number }) {
  const { state } = useGame();
  const { build } = useLeader();
  const key = (k: string, red = false) => <span className={red ? "text-red-300" : "text-amber-300"}>{k}</span>;
  if (prompt.kind === "talk")
    return (
      <>
        {key("E")}: talk to {prompt.name}
      </>
    );
  if (prompt.kind === "fight")
    return (
      <>
        {key("Click", true)}: strike the raiders! ({hits}/{LEADER.maxHits} blows, each +{LEADER.hit} defense). They hit back: step away to catch your breath.
      </>
    );
  if (prompt.kind === "ashore")
    return (
      <>
        {key("E")}: step ashore
      </>
    );
  const tile = state.tiles[prompt.tile];
  if (!tile) return null;
  if (prompt.kind === "board")
    return (
      <>
        {key("E")}: take a canoe out from the {BUILDINGS_BY_ID[tile.building ?? "dock"]?.name ?? "dock"}
      </>
    );
  if (prompt.kind === "build") {
    const def = build ? BUILDINGS_BY_ID[build] : null;
    if (!def) return null;
    const why = placementError(state, tile, def);
    return why ? (
      <>
        {def.name}: <span className="text-red-300">{why}</span>
      </>
    ) : (
      <>
        {key("Click")}: build the {def.name} here
      </>
    );
  }
  if (prompt.kind === "building") {
    const name = BUILDINGS_BY_ID[tile.building ?? ""]?.name ?? "building";
    return tile.building === "campfire" && !isLit(state, tile) ? (
      <>
        {key("E")}: relight the fire (−{RELIGHT_WOOD} wood)
      </>
    ) : (
      <>
        {key("E")}: go into the {name}
      </>
    );
  }
  if (prompt.kind === "gather") {
    if (prompt.spent)
      return (
        <>
          <span className="text-white/70">Chopped thin: let it grow back · </span>
          {key("P")}: plant more trees here
        </>
      );
    // Blows so far at this tree or rock (every fifth brings a bonus).
    const work = state.leaderWork?.tile === prompt.tile ? state.leaderWork.hits : 0;
    const dots = (
      <span className="ml-1 tracking-tighter text-amber-300" aria-label={`${work} of ${LEADER.fellHits} blows`}>
        {"●".repeat(work)}
        <span className="text-white/30">{"●".repeat(LEADER.fellHits - work)}</span>
      </span>
    );
    return prompt.what === "wood" ? (
      <>
        {key("Click")}: chop wood (+{LEADER.wood}){dots} · {key("P")}: plant more trees here
      </>
    ) : (
      <>
        {key("Click")}: break stone (+{LEADER.stone}){dots}
      </>
    );
  }
  const why = plantError(state, tile);
  return why ? (
    <span className="text-white/70">Can&apos;t plant here: {why}</span>
  ) : (
    <>
      {key("P")}: plant a tree here (−{PLANT_COST.food} food)
    </>
  );
}

// Raiders about, in first person: an arrow at the top of the view pointing
// where they are (where our warriors meet them), and how far.
function RaidCompass() {
  const { state } = useGame();
  const raid = state.raid!;
  const target = state.tiles[raid.meetTile ?? raid.targetTile];
  const arrow = useRef<HTMLSpanElement>(null);
  const far = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!target) return;
    let raf = 0;
    const frame = () => {
      const dx = target.x - leader.x;
      const dz = target.z - leader.z;
      // The way to them, against the way we face (left is positive).
      const rel = Math.atan2(-dx, -dz) - leader.yaw;
      if (arrow.current) arrow.current.style.transform = `rotate(${-rel}rad)`;
      const here = worldToAxial(leader.x, leader.z);
      if (far.current) {
        const d = hexDistance(target, { q: here.q, r: here.r });
        far.current.textContent = d <= 1 ? "here!" : `${d} tiles`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  if (!target) return null;
  const fighting = raid.fightStart !== undefined;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[6.2rem] z-[15] flex justify-center" data-testid="raid-compass">
      <span className={"pixel-panel-dark font-pixel flex items-center gap-2 px-3 py-1 text-sm " + (fighting ? "text-red-300" : "text-amber-200")}>
        <span ref={arrow} className="inline-block text-lg leading-none" aria-hidden="true">
          ▲
        </span>
        {fighting ? "The fight is on" : raid.roman ? "The legion is coming" : "Raiders are landing"}: <span ref={far} />
      </span>
    </div>
  );
}

// What someone in the band (or a villager you pass) just said, like a film's
// subtitle, and how many walk with you.
function BandSubtitle() {
  const line = useSyncExternalStore(onBandLine, bandLine, bandLine);
  const size = useSyncExternalStore(onBandLine, () => band.size, () => 0);
  const wanted = useSyncExternalStore(onBandLine, bandWanted, () => true);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[8rem] z-[15] flex flex-col items-center gap-1 px-3" data-testid="band-subtitle">
      {line && (
        <p key={line.id} className="font-pixel max-w-[min(92vw,520px)] animate-[fadein_0.25s_ease-out] bg-black/55 px-3 py-1 text-center text-sm text-white">
          <span className="text-amber-300">{line.who}:</span> {line.text}
        </p>
      )}
      {/* Who walks with you, and the way to change it (G, or tap on a touch
          screen): so a crowd behind you is never a mystery. */}
      <button
        type="button"
        onClick={toggleBand}
        className="font-pixel pointer-events-auto bg-black/35 px-2 py-0.5 text-[11px] text-white/80 hover:bg-black/55"
        data-testid="band-size"
      >
        {size > 0 ? `${size} of your people walk with you · Send them back (G)` : wanted ? "Your people will join you as you pass · Walk alone (G)" : "Walking alone · Call your people (G)"}
      </button>
    </div>
  );
}

// A touch screen (no mouse to lock, no keys): the leader gets on-screen controls.
function useTouchScreen() {
  return useSyncExternalStore(
    (l) => {
      const m = window.matchMedia("(pointer: coarse)");
      m.addEventListener("change", l);
      return () => m.removeEventListener("change", l);
    },
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
}

// Walk with the stick (bottom left), drag anywhere else to look round, and the
// buttons (bottom right): act (chop, strike, build), use (talk, go in), plant, jump.
function TouchControls() {
  const knob = useRef<HTMLSpanElement>(null);
  const look = useRef<{ id: number; x: number; y: number } | null>(null);
  const stick = useRef<{ id: number; x: number; y: number } | null>(null);
  const R = 48;
  const moveStick = (x: number, y: number) => {
    const s = stick.current;
    if (!s) return;
    let dx = x - s.x;
    let dy = y - s.y;
    const d = Math.hypot(dx, dy);
    if (d > R) {
      dx = (dx / d) * R;
      dy = (dy / d) * R;
    }
    leaderStick.side = dx / R;
    leaderStick.ahead = -dy / R;
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const stopStick = () => {
    stick.current = null;
    leaderStick.side = 0;
    leaderStick.ahead = 0;
    if (knob.current) knob.current.style.transform = "";
  };
  useEffect(() => stopStick, []);
  const button = (label: string, run: () => void, cls = "") => (
    <button
      type="button"
      onPointerDown={(e) => {
        e.stopPropagation();
        run();
      }}
      className={"pixel-btn font-pixel pointer-events-auto select-none text-sm text-white " + cls}
    >
      {label}
    </button>
  );
  return (
    <>
      {/* Drag to look (behind everything else). */}
      <div
        className="pointer-events-auto fixed inset-x-0 bottom-44 top-24 z-[14] touch-none"
        onPointerDown={(e) => (look.current = { id: e.pointerId, x: e.clientX, y: e.clientY })}
        onPointerMove={(e) => {
          const l = look.current;
          if (!l || l.id !== e.pointerId) return;
          leader.yaw -= (e.clientX - l.x) * 0.006;
          leader.pitch = Math.max(-1.2, Math.min(1.0, leader.pitch - (e.clientY - l.y) * 0.006));
          look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => (look.current = null)}
        onPointerCancel={() => (look.current = null)}
        data-testid="leader-look-pad"
      />
      <div
        className="pointer-events-auto fixed bottom-24 left-6 z-[16] flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-white/40 bg-black/30"
        onPointerDown={(e) => {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // (No live pointer to hold: the stick still follows this one's moves.)
          }
          const r = e.currentTarget.getBoundingClientRect();
          stick.current = { id: e.pointerId, x: r.left + r.width / 2, y: r.top + r.height / 2 };
          moveStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => stick.current?.id === e.pointerId && moveStick(e.clientX, e.clientY)}
        onPointerUp={stopStick}
        onPointerCancel={stopStick}
        data-testid="leader-stick"
      >
        <span ref={knob} className="block h-12 w-12 rounded-full bg-white/70 shadow" />
      </div>
      <div className="pointer-events-none fixed bottom-24 right-4 z-[16] grid grid-cols-2 gap-2">
        {button("Use (E)", () => leaderButtons.use(), "bg-[#4a3b2e] px-3 py-3")}
        {button("Act", () => leaderButtons.act(), "bg-red-800 px-3 py-3")}
        {button("Plant", () => leaderButtons.plant(), "bg-emerald-800 px-3 py-2")}
        {button("Jump", () => leaderButtons.jump(), "bg-[#4a3b2e] px-3 py-2")}
      </div>
    </>
  );
}
