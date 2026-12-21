// Commanded battles: when raiders land, the player can place the army on a
// field (warriors, spearmen, archers, riders, hired mercenaries, the chief,
// palisades, towers), then fight it out: send groups where they should go,
// tell them to hold or charge, or take one fighter and fight as them. The
// fight is simulated here, step by step, the same way every time for the same
// setup and the same orders: the battle screen plays it out to watch, and the
// engine plays it again to take the result (so what you saw is what happens).
//
// The ground is where the raiders landed: a forest, a river with a ford or
// two, hills, rocks, a marsh, or open grass. Where they stand matters:
// - hills: archers on one shoot further, anyone on one hits harder, and
//   climbing up into a fight is hard going;
// - woods: slow going, and cover (arrows at anyone in the trees mostly miss);
// - a river: wading is slow and you fight badly in the water; the fords are
//   quicker, so everyone heads for them;
// - rocks: nobody walks through them, and they stop arrows;
// - mud: slow going;
// - a blow from the side hurts more, from behind more still;
// - fighters shoulder to shoulder hold better against blows from the front;
// - spearmen stop a charge (riders, brutes) dead;
// - riders hit and run: a charge strikes twice as hard, then they wheel away
//   and come again;
// - palisades catch arrows aimed at whoever is just behind them.
// The raiders come with a plan of their own (a rush, a flanking move, a
// volley first, or a wedge).
//
// Nobody fights to the last by default: each fighter has morale. It drops when
// they are hurt, when friends fall beside them, when they are hit from the
// side or behind, and when they are outnumbered; it comes back when the fight
// moves away from them, and fast near the chief. At nothing, they break and
// run for their own edge of the field. Runners caught from behind are easy
// prey; runners who reach the edge leave the fight (alive); runners who get
// clear, above all past the chief, can rally and come back. A side whose
// fighters have all fallen or run has lost.
//
// The field: x across (-HALF_W to HALF_W), z towards the camera. Our side
// deploys in z US_ZONE (in front of the camera), the raiders in THEM_ZONE.

import { mulberry32 } from "./noise";
import LEARNED_FILE from "./tactics-learned.json";

export type FighterKind =
  | "warrior"
  | "spearman"
  | "archer"
  | "rider"
  | "merc"
  | "chief"
  | "raider"
  | "brute"
  | "torch"
  | "bowman"
  | "horseman"
  | "palisade"
  | "tower"
  | "engine";
export type Side = "us" | "them";
export interface Placed {
  kind: FighterKind;
  x: number;
  z: number;
}

// hp, damage a blow, reach (beyond both bodies), walking speed (units/s),
// seconds between blows, body radius; `still`: doesn't move (palisade,
// tower); `range`: shoots arrows that far (towers, archers, bowmen), each
// doing `shot` damage; `charge`: hits twice as hard after a run-up (riders).
// Roughly, a warrior and a raider are an even match; a spearman is worth 1.5,
// an archer 1.3 (from behind a line), a rider 2, a mercenary 1.5, a brute 2,
// the chief 2.5, a torch-bearer 0.75 (fast, but they burn out quick).
export const FIGHTERS: Record<
  FighterKind,
  { hp: number; dmg: number; reach: number; speed: number; cooldown: number; radius: number; still?: boolean; range?: number; shot?: number; charge?: boolean; siege?: boolean }
> = {
  warrior: { hp: 30, dmg: 3, reach: 0.12, speed: 1.0, cooldown: 0.8, radius: 0.13 },
  spearman: { hp: 30, dmg: 4.2, reach: 0.38, speed: 0.9, cooldown: 0.8, radius: 0.13 },
  archer: { hp: 24, dmg: 1.2, reach: 0.12, speed: 0.95, cooldown: 1.0, radius: 0.12, range: 3.0, shot: 3.6 },
  rider: { hp: 45, dmg: 3.6, reach: 0.16, speed: 1.9, cooldown: 0.8, radius: 0.18, charge: true },
  merc: { hp: 39, dmg: 3.5, reach: 0.13, speed: 1.0, cooldown: 0.75, radius: 0.14 },
  chief: { hp: 66, dmg: 3.6, reach: 0.14, speed: 0.9, cooldown: 0.7, radius: 0.15 },
  raider: { hp: 30, dmg: 3, reach: 0.12, speed: 1.05, cooldown: 0.8, radius: 0.13 },
  brute: { hp: 54, dmg: 4.2, reach: 0.14, speed: 0.8, cooldown: 1.0, radius: 0.16 },
  torch: { hp: 21, dmg: 3, reach: 0.12, speed: 1.35, cooldown: 0.75, radius: 0.12 },
  bowman: { hp: 21, dmg: 1.2, reach: 0.12, speed: 0.95, cooldown: 1.2, radius: 0.12, range: 2.6, shot: 2.4 },
  horseman: { hp: 45, dmg: 3.6, reach: 0.16, speed: 1.8, cooldown: 0.85, radius: 0.18, charge: true },
  palisade: { hp: 72, dmg: 0, reach: 0, speed: 0, cooldown: 1, radius: 0.2, still: true },
  tower: { hp: 90, dmg: 0, reach: 0, speed: 0, cooldown: 1.2, radius: 0.28, still: true, range: 3.4, shot: 2.4 },
  // A siege engine (a trebuchet, later a cannon): stays where it is put,
  // throws far and hard (walls too), slowly, and the stone or ball also
  // hurts anyone close to where it lands (SPLASH).
  engine: { hp: 60, dmg: 0, reach: 0, speed: 0, cooldown: 3.4, radius: 0.24, still: true, range: 5.6, shot: 7, siege: true },
};

// What a side's shooters and engines are armed with (General mode: the
// weapon ages and studies; their side, their own ages). Bows are as above;
// crossbows and muskets reach further and hit harder, but take longer to
// load; cannon beat trebuchets.
export type ShotArms = "bow" | "crossbow" | "musket";
export type GunArms = "trebuchet" | "cannon";
export interface Arms {
  shot?: ShotArms;
  guns?: GunArms;
  // Engines hit this much harder (siege craft).
  heavy?: number;
}
export const SHOT_ARMS: Record<ShotArms, { range: number; shot: number; cooldown: number }> = {
  bow: { range: 1, shot: 1, cooldown: 1 },
  crossbow: { range: 1.15, shot: 1.4, cooldown: 1.15 },
  musket: { range: 1.3, shot: 2.2, cooldown: 1.7 },
};
export const GUN_ARMS: Record<GunArms, { range: number; shot: number; cooldown: number }> = {
  trebuchet: { range: 1, shot: 1, cooldown: 1.2 },
  cannon: { range: 1.1, shot: 1.35, cooldown: 1 },
};
// An engine's stone or ball hurts anyone within `r` of where it lands, this
// share of the blow.
export const SPLASH = { r: 0.38, share: 0.45 };
// A fighter's stats with its side's arms.
export function statsOf(setup: { arms?: { us?: Arms; them?: Arms } }, side: Side, kind: FighterKind) {
  const spec = FIGHTERS[kind];
  const arms = setup.arms?.[side];
  if (!arms) return spec;
  const k = shoots(kind) ? SHOT_ARMS[arms.shot ?? "bow"] : kind === "engine" ? GUN_ARMS[arms.guns ?? "trebuchet"] : null;
  if (!k || !spec.range) return spec;
  return { ...spec, range: spec.range * k.range, shot: (spec.shot ?? 0) * k.shot * (kind === "engine" ? (arms.heavy ?? 1) : 1), cooldown: spec.cooldown * k.cooldown };
}

// Fighters who keep their distance and shoot.
export const shoots = (kind: FighterKind) => kind === "archer" || kind === "bowman";
// Hills: archers on one shoot this much further, anyone on one hits this
// much harder, and a blow struck up at someone on one this much softer.
export const HILL = { range: 1.3, dmg: 1.2, uphill: 0.85, height: 0.32 };
// How fast you go through each kind of ground; arrows at someone in the
// woods miss this much more often; in deep water you hit this much softer.
export const GROUND = { woods: 0.65, mud: 0.5, river: 0.35, ford: 0.8, climb: 0.7, cover: 0.4, wading: 0.75 };
// A blow from the side, or from behind; standing shoulder to shoulder (at
// least `mates` friends within `near`) against blows from the front.
export const FLANK = { side: 1.3, back: 1.6, wall: 0.8, near: 0.55, mates: 2 };
// Spearmen against a charge; a rider's charge after a run of `run` units;
// after a blow, a rider wheels away for `away` seconds to charge again.
export const BRACE = 1.6;
export const CHARGE = { run: 1.0, dmg: 2, away: 0.6 };
// Our riders hold back (at most this many seconds) while the lines close.
export const RIDERS_WAIT = 3;
// Defenders holding their walls come out only for anyone this close, until
// one of them falls or `sally` seconds pass: then they all charge out.
export const HOLD_RANGE = 1.7;
export const SALLY = 15;
// The figure you fight as hits a little harder.
export const HERO = 1.2;
// Morale (0 to 100). Lost: `hurt` for a whole life's worth of wounds; `friendFell`
// when a friend falls within `near` (and `foeFell` gained when a foe does);
// `side` / `back` more for a blow from there; `outnumbered` a second while the
// foes within `close` are two or more more than the friends. Gained: `regen` a
// second with no foe within `calm`; `chief` a second near our chief (within
// `aura`), who also halves what's lost there. A broken fighter runs; once clear
// they rally at `rally`. How easily each kind breaks: `steady` (the chief never).
export const MORALE = {
  hurt: 80,
  friendFell: 16,
  foeFell: 6,
  near: 1.3,
  side: 5,
  back: 12,
  outnumbered: 7,
  close: 0.9,
  regen: 2,
  calm: 1.4,
  chief: 10,
  aura: 1.8,
  rally: 45,
  // How long after breaking before they can rally at all (seconds).
  shaken: 2,
  // A runner's speed, and how far from the middle the field's edge is.
  flee: 1.15,
  edge: 4.4,
};
export const STEADY: Record<FighterKind, number> = {
  warrior: 1,
  spearman: 0.85,
  archer: 1.1,
  rider: 0.9,
  merc: 0.85,
  chief: 0,
  raider: 1,
  brute: 0.65,
  torch: 1.35,
  bowman: 1.2,
  horseman: 0.9,
  palisade: 0,
  tower: 0,
  engine: 0,
};
const PLURAL: Record<FighterKind, string> = {
  warrior: "warriors",
  spearman: "spearmen",
  archer: "archers",
  rider: "riders",
  merc: "mercenaries",
  chief: "chief",
  raider: "raiders",
  brute: "brutes",
  torch: "torch-bearers",
  bowman: "bowmen",
  horseman: "horsemen",
  palisade: "palisades",
  tower: "towers",
  engine: "siege engines",
};
// Fighters sent somewhere fight anyone who comes this close on the way, and
// once there, anyone this close to where they stand.
export const ORDERED = { engage: 0.6, guard: 1.0, spread: 1.3 };
// Formations (ours, by order). Each: the gap between fighters and between
// ranks; how fast they go; blows from the front and arrows (times this);
// fear (times this). A shield wall is slow but hard to hurt or scare when
// shoulder to shoulder (at least `mates` of them within FLANK.near); a wedge
// drives fear into whoever it hits at a run (`drive`); loose order is quick,
// and arrows hurt it less. The chief's rally: every one
// of ours within `reach` takes heart (to at least `to`), runners turn back,
// and it can be called again after `every` seconds.
export type Formation = "line" | "wedge" | "wall" | "loose";
export const FORMS: Record<Formation, { gap: number; rank: number; pace: number; front: number; arrows: number; fear: number }> = {
  line: { gap: 0.3, rank: 0.32, pace: 1, front: 0.9, arrows: 1, fear: 0.8 },
  wedge: { gap: 0.3, rank: 0.28, pace: 1, front: 1, arrows: 1, fear: 0.9 },
  wall: { gap: 0.27, rank: 0.28, pace: 0.6, front: 0.8, arrows: 0.6, fear: 0.8 },
  loose: { gap: 0.6, rank: 0.55, pace: 1.1, front: 1, arrows: 0.6, fear: 1 },
};
export const WEDGE = { drive: 6, run: 0.4 };
export const RALLY = { reach: 2.2, to: 80, every: 20 };

export const HALF_W = 4.2;
export const US_ZONE: [number, number] = [0.7, 3.4];
export const THEM_ZONE: [number, number] = [-3.4, -0.7];
// The most figures a side puts on the field; a bigger army fights as fewer,
// tougher figures.
export const MAX_FIGHTERS = 40;
export const DT = 0.05;
// After this long the raiders give up and run.
export const TIME_LIMIT = 120;

// How the raiders fight: all at once; out round the sides; arrows first, the
// rest waiting; or the brutes leading a wedge.
export type Tactic = "rush" | "flank" | "volley" | "wedge" | "hold";
export const TACTICS: Record<Tactic, { name: string; hint: string }> = {
  rush: { name: "All-out rush", hint: "They will charge straight at you. A solid line holds them." },
  flank: { name: "Flanking", hint: "Their fast ones will swing round your sides. Guard the edges." },
  volley: { name: "Volley first", hint: "Their bowmen will shoot first while the rest wait. Rush them, or stand behind palisades or in the trees." },
  wedge: { name: "Wedge", hint: "Their brutes lead a wedge at your middle. Spearmen stop it." },
  hold: { name: "Hold the walls", hint: "They wait behind their palisades, towers shooting. Break through, go round, or draw them out." },
};

// ---- The ground ------------------------------------------------------------------

export type Biome = "grass" | "forest" | "hills" | "river" | "marsh" | "open" | "rocky";
export const BIOMES: Record<Biome, string> = {
  grass: "Open grassland with a rise and a copse.",
  forest: "Woods: slow going, and cover from arrows.",
  hills: "Hills and boulders: take the high ground.",
  river: "A river: wading is slow, so hold the ford.",
  marsh: "A marsh: the mud bogs everyone down.",
  open: "Open ground: nowhere to hide.",
  rocky: "Rocky ground: boulders block the way and the arrows.",
};
export interface Circle {
  x: number;
  z: number;
  r: number;
}
export interface Field {
  biome: Biome;
  hills: Circle[];
  woods: Circle[];
  rocks: Circle[];
  mud: Circle[];
  // Across the middle, `half` deep each side of z; fords to wade across.
  river: { z: number; half: number; fords: { x: number; half: number }[] } | null;
}

// The ground for a battle (the same for the same seed and kind of land).
export function fieldOf(seed: number, biome: Biome = "grass"): Field {
  const rand = mulberry32(seed * 11 + 5);
  const R = (a: number, b: number) => a + rand() * (b - a);
  const n = (a: number, b: number) => Math.floor(R(a, b + 1));
  const plan: Record<Biome, { hills: [number, number]; woods: [number, number]; rocks: [number, number]; mud: [number, number]; river: number }> = {
    grass: { hills: [1, 1], woods: [1, 1], rocks: [0, 1], mud: [0, 0], river: 0.2 },
    forest: { hills: [0, 1], woods: [3, 4], rocks: [0, 1], mud: [0, 0], river: 0.1 },
    hills: { hills: [2, 3], woods: [0, 1], rocks: [2, 3], mud: [0, 0], river: 0 },
    river: { hills: [0, 1], woods: [1, 1], rocks: [0, 1], mud: [1, 2], river: 1 },
    marsh: { hills: [0, 0], woods: [1, 1], rocks: [0, 0], mud: [3, 4], river: 0.5 },
    open: { hills: [1, 1], woods: [0, 0], rocks: [1, 2], mud: [0, 0], river: 0 },
    rocky: { hills: [1, 2], woods: [0, 0], rocks: [3, 4], mud: [0, 0], river: 0 },
  };
  const p = plan[biome];
  const river =
    rand() < p.river
      ? (() => {
          const fords = rand() < 0.5 ? [{ x: R(-3, 3), half: R(0.5, 0.7) }] : [{ x: R(-3.2, -0.8), half: R(0.45, 0.6) }, { x: R(0.8, 3.2), half: R(0.45, 0.6) }];
          return { z: R(-0.15, 0.15), half: 0.32, fords };
        })()
      : null;
  const spot = (z0: number, z1: number, r0: number, r1: number): Circle => ({ x: R(-HALF_W + 0.6, HALF_W - 0.6), z: R(z0, z1), r: R(r0, r1) });
  const hills = Array.from({ length: n(...p.hills) }, () => {
    const h = spot(-1.6, 2.0, 0.8, 1.1);
    // Not in the river.
    if (river && Math.abs(h.z - river.z) < h.r + river.half) h.z = river.z + Math.sign(h.z - river.z || 1) * (h.r + river.half + 0.1);
    return h;
  });
  const woods = Array.from({ length: n(...p.woods) }, () => spot(-2.8, 2.9, biome === "forest" ? 0.75 : 0.6, biome === "forest" ? 1.15 : 0.95));
  // Rocks in the middle ground, never on a ford.
  const rocks = Array.from({ length: n(...p.rocks) }, () => spot(-0.9, 0.9, 0.2, 0.36)).filter(
    (r) => !river?.fords.some((f) => Math.abs(r.x - f.x) < f.half + r.r + 0.2),
  );
  const mud = Array.from({ length: n(...p.mud) }, () => spot(-1.8, 1.8, 0.5, 0.9));
  return { biome, hills, woods, rocks, mud, river };
}

const inCircle = (c: Circle, x: number, z: number) => Math.hypot(x - c.x, z - c.z) < c.r;
export const onHill = (field: Field, p: { x: number; z: number }) => field.hills.some((h) => inCircle(h, p.x, p.z));
export const inWoods = (field: Field, p: { x: number; z: number }) => field.woods.some((w) => inCircle(w, p.x, p.z));
// Where the river is, here: "deep", "ford" or null.
export function waterAt(field: Field, x: number, z: number): "deep" | "ford" | null {
  const r = field.river;
  if (!r || Math.abs(z - r.z) >= r.half) return null;
  return r.fords.some((f) => Math.abs(x - f.x) < f.half) ? "ford" : "deep";
}
// The ground's height: the tallest hill under this point.
export function heightAt(field: Field, x: number, z: number) {
  let h = 0;
  for (const c of field.hills) {
    const d = Math.hypot(x - c.x, z - c.z) / c.r;
    if (d < 1) h = Math.max(h, HILL.height * Math.sqrt(1 - d * d));
  }
  return h;
}
// How quickly you go here (1: open ground).
export function paceAt(field: Field, x: number, z: number) {
  const water = waterAt(field, x, z);
  let k = water === "deep" ? GROUND.river : water === "ford" ? GROUND.ford : 1;
  if (inWoods(field, { x, z })) k *= GROUND.woods;
  if (field.mud.some((m) => inCircle(m, x, z))) k *= GROUND.mud;
  return k;
}
// Somewhere a figure can be put: on the field, not in a rock or deep water.
export function canStand(field: Field, x: number, z: number) {
  return Math.abs(x) <= HALF_W && Math.abs(z) <= 4.4 && !field.rocks.some((r) => Math.hypot(x - r.x, z - r.z) < r.r + 0.08) && waterAt(field, x, z) !== "deep";
}

// The way from here to there: across a river, by the nearest ford if it
// isn't too far round.
function routeTo(field: Field, f: { x: number; z: number }, gx: number, gz: number) {
  const r = field.river;
  if (!r || Math.abs(f.z - r.z) < r.half || Math.sign(f.z - r.z) === Math.sign(gz - r.z)) return { x: gx, z: gz };
  // Where the straight line meets the river.
  const k = (r.z - f.z) / (gz - f.z || 1e-6);
  const cross = f.x + (gx - f.x) * k;
  if (r.fords.some((d) => Math.abs(cross - d.x) < d.half * 0.8)) return { x: gx, z: gz };
  const ford = [...r.fords].sort((a, b) => Math.abs(a.x - cross) - Math.abs(b.x - cross))[0];
  if (Math.abs(ford.x - cross) > 3.5) return { x: gx, z: gz };
  return { x: ford.x, z: r.z + Math.sign(f.z - r.z) * (r.half - 0.05) };
}

// ---- The fight ---------------------------------------------------------------------

export interface BattleSetup {
  seed: number;
  ours: Placed[];
  theirs: Placed[];
  // How much tougher (hp and blows) each of our / their figures is: arms
  // (bronze, iron...) and a big army packed into fewer figures.
  usBoost: number;
  themBoost: number;
  tactic?: Tactic;
  biome?: Biome;
  // How hard each side is to break (1: as usual; less: steadier, like the
  // Roman legion).
  discipline?: { us?: number; them?: number };
  // Help arriving partway through: more of theirs over a hill, or friends
  // of ours (allies) riding in, at `at` seconds, from one side or behind.
  waves?: Wave[];
  // Their leader's title ("warlord", "colonel"...): with six or more of them,
  // one leads, tougher and never breaking, and runners rally to him. Bring
  // him down and they all lose heart.
  captain?: string;
  // A clever foe (General mode): they gang up on the wounded, shoot our
  // bowmen first, ride round for our archers and go for our chief.
  smart?: boolean;
  // What each side's shooters and engines are armed with (else bows and
  // trebuchets).
  arms?: { us?: Arms; them?: Arms };
}

// The leader of theirs (see BattleSetup.captain): this much more life, from
// this many of them, and how much heart they all lose when he falls.
export const CAPTAIN = { hp: 1.5, from: 6, fall: 45 };
// Who leads: a rider first, then the toughest, never an archer or a torch.
const LEADS: FighterKind[] = ["horseman", "brute", "merc", "raider", "spearman", "warrior", "rider"];
export function pickCaptain(fighters: { side: Side; kind: FighterKind; x: number; z: number; id: number }[]) {
  const them = fighters.filter((f) => f.side === "them" && LEADS.includes(f.kind));
  if (fighters.filter((f) => f.side === "them" && !FIGHTERS[f.kind].still).length < CAPTAIN.from || !them.length) return -1;
  const rank = (f: (typeof them)[number]) => LEADS.indexOf(f.kind) * 10 + Math.abs(f.x) + Math.abs(f.z + 2);
  return [...them].sort((a, b) => rank(a) - rank(b))[0].id;
}

export interface Wave {
  at: number;
  side: Side;
  from: "left" | "right" | "back";
  kinds: FighterKind[];
  // Who they are (allies: the kingdom's name).
  who?: string;
}
// How long before a wave arrives the horns are heard.
export const WAVE_WARN = 4;

export interface Fighter {
  id: number;
  side: Side;
  kind: FighterKind;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  cd: number;
  target: number;
  retarget: number;
  // Knocked back by a blow (units/s, fading).
  kx: number;
  kz: number;
  alive: boolean;
  // When they last struck, were last hurt, and fell (and which way they
  // face; on falling, which way the blow sent them, and how hard).
  struckAt: number;
  hurtAt: number;
  diedAt: number;
  heading: number;
  flung: number;
  moving: boolean;
  // How far they've run since their last blow (for a charge), and (riders)
  // seconds left wheeling away after a charge, to come round again.
  run: number;
  away: number;
  // Sent somewhere (ours, by order): where, and whether they're there.
  goal: { x: number; z: number } | null;
  holding: boolean;
  // Morale (0 to 100); broken and running (and since when); how long it's
  // been since any foe was close; gone from the field (ran off it, alive).
  morale: number;
  routed: boolean;
  routedAt: number;
  calm: number;
  fled: boolean;
  // The formation they were told to keep (ours), if any.
  form: Formation | null;
  // Came with a wave of allies (theirs to lose, not ours).
  ally?: boolean;
  // Leads their side (see BattleSetup.captain).
  captain?: boolean;
}

// What happened, for the battle's running story (`good`: good news for us).
export interface BattleEvent {
  t: number;
  good: boolean;
  text: string;
  // A big moment: where on the field it happened, and how hard it shakes
  // the view (shown large on screen from 0.3).
  x?: number;
  z?: number;
  shake?: number;
}

export interface Arrow {
  from: { x: number; z: number };
  side: Side;
  target: number;
  shot: number;
  lands: number;
  dmg: number;
  // Off the mark: lands this far beside the target and hits nobody.
  miss: number;
  // Stopped by a rock on the way, here.
  stop?: { x: number; z: number };
  // A musket ball or an engine's stone/ball (drawn as a ball, not an arrow);
  // an engine's also hurts those close by (SPLASH).
  ball?: boolean;
  splash?: boolean;
}

// The player's orders, each from step `at` on (the engine replays them):
// fight as one of ours, going which way (id -1: let go); send some of ours
// somewhere (they keep their places in the group); have them hold where they
// are; or let them charge (fight as they see fit).
export type Order =
  | { at: number; kind: "steer"; id: number; dx: number; dz: number }
  | { at: number; kind: "move"; ids: number[]; x: number; z: number }
  | { at: number; kind: "hold"; ids: number[] }
  | { at: number; kind: "charge"; ids: number[] }
  | { at: number; kind: "form"; ids: number[]; shape: Formation }
  | { at: number; kind: "rally" };

export interface BattleSim {
  setup: BattleSetup;
  t: number;
  steps: number;
  fighters: Fighter[];
  arrows: Arrow[];
  rand: () => number;
  over: boolean;
  won: boolean;
  field: Field;
  // Who the player is fighting as, and which way they're going.
  control: { id: number; dx: number; dz: number } | null;
  // The running story, and when each kind of news was last told.
  events: BattleEvent[];
  told: Record<string, number>;
  // When the chief last rallied our people.
  ralliedAt: number;
  // Which of the setup's waves have arrived.
  came: boolean[];
}

function addFighter(fighters: Fighter[], setup: BattleSetup, p: Placed, side: Side, ally = false) {
  const spec = FIGHTERS[p.kind];
  const boost = spec.still ? 1 : side === "us" ? setup.usBoost : setup.themBoost;
  const hp = spec.hp * Math.sqrt(boost);
  const f: Fighter = {
    id: fighters.length,
    side,
    kind: p.kind,
    x: p.x,
    z: p.z,
    hp,
    maxHp: hp,
    cd: 0.2 + (fighters.length % 5) * 0.08,
    target: -1,
    retarget: 0,
    kx: 0,
    kz: 0,
    alive: true,
    struckAt: -9,
    hurtAt: -9,
    diedAt: -1,
    heading: side === "us" ? Math.PI : 0,
    flung: 0,
    moving: false,
    run: 0,
    away: 0,
    goal: null,
    holding: false,
    morale: 100,
    routed: false,
    routedAt: -9,
    calm: 0,
    fled: false,
    form: null,
  };
  if (ally) f.ally = true;
  fighters.push(f);
  return f;
}

export function startBattle(setup: BattleSetup): BattleSim {
  const fighters: Fighter[] = [];
  setup.ours.forEach((p) => addFighter(fighters, setup, p, "us"));
  setup.theirs.forEach((p) => addFighter(fighters, setup, p, "them"));
  const events: BattleEvent[] = [];
  const lead = setup.captain ? pickCaptain(fighters) : -1;
  if (lead >= 0) {
    const c = fighters[lead];
    c.captain = true;
    c.hp *= CAPTAIN.hp;
    c.maxHp = c.hp;
    events.push({ t: 0, good: false, text: `Their ${setup.captain} leads them. Bring him down and they will break!`, x: c.x, z: c.z, shake: 0 });
  }
  return {
    setup,
    t: 0,
    steps: 0,
    fighters,
    arrows: [],
    rand: mulberry32(setup.seed),
    over: false,
    won: false,
    field: fieldOf(setup.seed, setup.biome),
    control: null,
    events,
    told: {},
    ralliedAt: -99,
    came: (setup.waves ?? []).map(() => false),
  };
}

// Where a wave comes in from, in words (we look up the field, towards them).
const waveWhere = (w: Wave) => (w.from === "back" ? (w.side === "us" ? "from behind us" : "from behind them") : `on the ${w.from}`);
// Horns before a wave, then the wave itself: on the edge of the field, in a
// loose column, heading in. Whoever they come to help takes heart; the other
// side loses some.
function waves(sim: BattleSim) {
  const list = sim.setup.waves ?? [];
  list.forEach((w, i) => {
    if (sim.came[i]) return;
    const good = w.side === "us";
    const dir = w.from === "left" ? -1 : w.from === "right" ? 1 : 0;
    const spot = { x: dir * (HALF_W - 0.4), z: w.from === "back" ? (good ? 3.8 : -3.8) : good ? 1.3 : -1.3 };
    if (sim.t >= w.at - WAVE_WARN)
      tell(sim, `wave-warn-${i}`, good, good ? `Horns ${waveWhere(w)}: ${w.who ?? "friends"} coming to help us!` : `Horns ${waveWhere(w)}: more of them are coming!`, 999, spot, 0.15);
    if (sim.t < w.at) return;
    sim.came[i] = true;
    const n = w.kinds.length;
    w.kinds.forEach((kind, j) => {
      const p: Placed =
        w.from === "back"
          ? { kind, x: (j - (n - 1) / 2) * 0.5, z: (good ? 1 : -1) * (4.3 - (j % 2) * 0.35) }
          : { kind, x: dir * (HALF_W - 0.1 - (j % 2) * 0.35), z: spot.z + (Math.floor(j / 2) - (n - 1) / 4) * 0.42 };
      const f = addFighter(sim.fighters, sim.setup, fitSpot(sim.field, p), w.side, good);
      f.heading = Math.atan2(-f.x, (good ? -1 : 1) - f.z);
      f.cd = 0.4 + (j % 4) * 0.1;
    });
    for (const f of sim.fighters) {
      if (!fighting(f)) continue;
      if (f.side === w.side) f.morale = Math.min(100, f.morale + 15);
      else shaken(sim, f, 8);
    }
    tell(sim, `wave-${i}`, good, good ? `${w.who ?? "Our friends"} ride in ${waveWhere(w)}!` : `More of them pour in ${waveWhere(w)}!`, 999, spot, 0.5);
  });
}

// News for the story, at most once every `every` seconds for each `key`.
function tell(sim: BattleSim, key: string, good: boolean, text: string, every = 8, at?: { x: number; z: number }, shake = 0) {
  if (sim.told[key] !== undefined && sim.t - sim.told[key] < every) return;
  sim.told[key] = sim.t;
  sim.events.push(at ? { t: sim.t, good, text, x: at.x, z: at.z, shake } : { t: sim.t, good, text });
  if (sim.events.length > 40) sim.events.shift();
}
const ours = (f: Fighter) => f.side === "us";
// Still in the fight: standing, not broken, not a wall.
export const fighting = (f: Fighter) => f.alive && !f.routed && !FIGHTERS[f.kind].still;
// Where a blow comes from, as the one struck sees it.
function quarter(from: { x: number; z: number }, target: Fighter): "front" | "side" | "back" {
  const dx = from.x - target.x;
  const dz = from.z - target.z;
  const d = Math.hypot(dx, dz) || 1;
  const facing = (Math.sin(target.heading) * dx + Math.cos(target.heading) * dz) / d;
  return facing < -0.5 ? "back" : facing < 0.5 ? "side" : "front";
}
// How much morale a fighter loses from `amount` (their kind, their side's
// discipline, and the chief or the hero beside them).
function shaken(sim: BattleSim, f: Fighter, amount: number) {
  if (FIGHTERS[f.kind].still || !f.alive || f.captain) return;
  const disc = (ours(f) ? sim.setup.discipline?.us : sim.setup.discipline?.them) ?? 1;
  const hero = sim.control?.id === f.id ? 0.4 : 1;
  const chief = ours(f) && chiefNear(sim, f) ? 0.5 : 1;
  const form = f.form && inForm(sim, f) ? FORMS[f.form].fear : 1;
  f.morale = Math.max(0, f.morale - amount * STEADY[f.kind] * disc * hero * chief * form);
}
// Our chief, or their leader, close by.
function chiefNear(sim: BattleSim, f: Fighter) {
  if (f.kind === "chief" || f.captain) return false;
  const leads = (c: Fighter) => (ours(f) ? c.kind === "chief" : !!c.captain);
  return sim.fighters.some((c) => leads(c) && c.side === f.side && fighting(c) && Math.hypot(c.x - f.x, c.z - f.z) < MORALE.aura);
}
// Someone fell: their friends nearby lose heart, their foes nearby take it.
function fallen(sim: BattleSim, f: Fighter) {
  for (const o of sim.fighters) {
    if (!o.alive || o === f || FIGHTERS[o.kind].still) continue;
    if (Math.hypot(o.x - f.x, o.z - f.z) > MORALE.near) continue;
    if (o.side === f.side) shaken(sim, o, MORALE.friendFell);
    else o.morale = Math.min(100, o.morale + MORALE.foeFell);
  }
  const fell = sim.fighters.filter((o) => !o.alive && !o.fled && !FIGHTERS[o.kind].still).length;
  if (fell === 1) tell(sim, "first", !ours(f), ours(f) ? "They draw first blood." : "First blood to us!", 999, f, 0.2);
  if (f.kind === "chief") tell(sim, "chief", false, "The chief is down!", 999, f, 0.7);
  if (f.captain) {
    for (const o of sim.fighters) if (o.side === "them" && fighting(o)) shaken(sim, o, CAPTAIN.fall);
    tell(sim, "captain", true, `Their ${sim.setup.captain ?? "leader"} falls! They lose heart.`, 999, f, 0.7);
  }
}

// Defenders come out once one of them has fallen, or they've waited long enough.
const sallied = (sim: BattleSim) => sim.t > SALLY || sim.fighters.some((f) => f.side === "them" && !f.alive && !FIGHTERS[f.kind].still);
const mobileAlive = (sim: BattleSim, side: Side) => sim.fighters.some((f) => fighting(f) && f.side === side);
const isOurs = (sim: BattleSim, id: number) => {
  const f = sim.fighters[id];
  return !!f && f.alive && f.side === "us" && !FIGHTERS[f.kind].still;
};

// Carry out one of the player's orders.
export function applyOrder(sim: BattleSim, o: Order) {
  if (o.kind === "steer") {
    if (o.id < 0) sim.control = null;
    else if (isOurs(sim, o.id)) {
      sim.control = { id: o.id, dx: Math.sign(o.dx), dz: Math.sign(o.dz) };
      // Taking a runner in hand: they turn and stand.
      const f = sim.fighters[o.id];
      if (f.routed) Object.assign(f, { routed: false, morale: Math.max(f.morale, 30) });
    }
    return;
  }
  if (o.kind === "rally") {
    rally(sim);
    return;
  }
  // (Runners don't hear orders.)
  const group = o.ids
    .slice(0, MAX_FIGHTERS * 2)
    .filter((id) => isOurs(sim, id) && !sim.fighters[id].routed)
    .map((id) => sim.fighters[id]);
  if (!group.length) return;
  if (o.kind === "charge") {
    // A wedge keeps its shape's bite as it goes in; other formations break up.
    for (const f of group) Object.assign(f, { goal: null, holding: false, form: f.form === "wedge" ? "wedge" : null });
    return;
  }
  if (o.kind === "form") {
    formUp(sim, group, o.shape);
    return;
  }
  if (o.kind === "hold") {
    for (const f of group) Object.assign(f, { goal: { x: f.x, z: f.z }, holding: true });
    return;
  }
  // Moving: each keeps their place in the group (drawn in if it's spread
  // wide), around where they were sent.
  const cx = group.reduce((s, f) => s + f.x, 0) / group.length;
  const cz = group.reduce((s, f) => s + f.z, 0) / group.length;
  const spread = Math.max(...group.map((f) => Math.hypot(f.x - cx, f.z - cz)), 0.01);
  // (A formation keeps its shape; a loose crowd is drawn in.)
  const k = group.every((f) => f.form) ? 1 : Math.min(1, ORDERED.spread / spread);
  for (const f of group) {
    let gx = Math.max(-HALF_W, Math.min(HALF_W, o.x + (f.x - cx) * k));
    let gz = Math.max(-4.2, Math.min(4.2, o.z + (f.z - cz) * k));
    if (!canStand(sim.field, gx, gz)) {
      gx = Math.max(-HALF_W, Math.min(HALF_W, o.x));
      gz = Math.max(-4.2, Math.min(4.2, o.z));
    }
    Object.assign(f, { goal: { x: gx, z: gz }, holding: false });
  }
}

// Who a fighter goes for: the nearest enemy still standing. Raiders also go
// for palisades and towers in their way; our people leave those alone. Riders
// go for archers first, if any are near.
function pickTarget(sim: BattleSim, f: Fighter) {
  let best = -1;
  let bestD = Infinity;
  const riding = FIGHTERS[f.kind].charge;
  // (A clever foe: how many of theirs are already on each of ours.)
  let ganged: Map<number, number> | undefined;
  if (sim.setup.smart && f.side === "them") {
    ganged = new Map();
    for (const m of sim.fighters) if (m.alive && m.side === f.side && m.id !== f.id && m.target >= 0) ganged.set(m.target, (ganged.get(m.target) ?? 0) + 1);
  }
  for (const o of sim.fighters) {
    if (!o.alive || o.side === f.side) continue;
    let d = Math.hypot(o.x - f.x, o.z - f.z);
    // Our people leave walls and towers alone, unless one is right in their way.
    if (f.side === "us" && FIGHTERS[o.kind].still && d > 0.6) continue;
    if (riding && shoots(o.kind)) d *= 0.7;
    // A clever foe picks its targets: the wounded (finish them), the one
    // their friends are already on (gang up), our bowmen (from range or on
    // horseback) and our chief (break our heart).
    if (sim.setup.smart && f.side === "them" && !o.routed) {
      d *= 0.65 + 0.35 * (o.hp / Math.max(1, o.maxHp));
      if (shoots(f.kind) && shoots(o.kind)) d *= 0.7;
      if (o.kind === "chief") d *= 0.85;
      const on = ganged?.get(o.id) ?? 0;
      if (on > 0 && on < 4) d *= 0.85;
    }
    // Runners are chased only when nobody still fighting is near (riders ride them down).
    if (o.routed) d = riding ? d * 1.2 : d * 2.5 + 0.5;
    if (d < bestD) {
      bestD = d;
      best = o.id;
    }
  }
  return best;
}

// How hard a melee blow lands, from where it comes: the side or the back of
// the target; shoulder to shoulder; up or down a hill; in deep water; spears
// against a charge.
function blowFactor(sim: BattleSim, from: Fighter, target: Fighter) {
  let k = 1;
  if (!FIGHTERS[target.kind].still) {
    const q = quarter(from, target);
    if (q === "back") k *= FLANK.back;
    else if (q === "side") k *= FLANK.side;
    else {
      let mates = 0;
      for (const o of sim.fighters) if (o !== target && fighting(o) && o.side === target.side && Math.hypot(o.x - target.x, o.z - target.z) < FLANK.near) mates++;
      if (mates >= FLANK.mates) k *= FLANK.wall;
      if (target.form && inForm(sim, target)) k *= FORMS[target.form].front;
    }
  }
  const up = onHill(sim.field, from);
  const down = onHill(sim.field, target);
  if (up && !down) k *= HILL.dmg;
  if (down && !up) k *= HILL.uphill;
  if (waterAt(sim.field, from.x, from.z) === "deep") k *= GROUND.wading;
  if (from.kind === "spearman" && (FIGHTERS[target.kind].charge || target.kind === "brute")) k *= BRACE;
  return k;
}

function hit(sim: BattleSim, from: { x: number; z: number }, target: Fighter, dmg: number, melee = false) {
  // Shields up, or spread out: arrows do less.
  if (!melee && target.form && inForm(sim, target)) dmg *= FORMS[target.form].arrows;
  const dealt = dmg * (0.85 + sim.rand() * 0.3);
  target.hp -= dealt;
  target.hurtAt = sim.t;
  // It hurts the heart as well as the body, more from the side or behind.
  let fear = (dealt / target.maxHp) * MORALE.hurt;
  if (melee && !FIGHTERS[target.kind].still && !target.routed) {
    const q = quarter(from, target);
    if (q !== "front") {
      fear += q === "back" ? MORALE.back : MORALE.side;
      if (q === "back") tell(sim, `behind-${target.side}`, !ours(target), ours(target) ? "They're hitting us from behind!" : "We hit them from behind!", 12);
    }
  }
  shaken(sim, target, fear);
  const dx = target.x - from.x;
  const dz = target.z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  if (!FIGHTERS[target.kind].still) {
    target.kx += (dx / d) * 0.9;
    target.kz += (dz / d) * 0.9;
  }
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    target.diedAt = sim.t;
    // They fall away from the blow: the harder it was, the further they fly.
    target.heading = Math.atan2(dx, dz);
    target.flung = Math.min(1.4, 0.25 + dealt / 5);
    if (!FIGHTERS[target.kind].still) fallen(sim, target);
  }
}

// The nearest enemy within `range` (the raiders' bowmen shoot at anything;
// our archers leave walls alone), or null.
function nearestWithin(sim: BattleSim, f: Fighter, range: number) {
  let best: Fighter | null = null;
  let bestD = range;
  for (const o of sim.fighters) {
    if (!o.alive || o.side === f.side) continue;
    // (Engines batter walls and towers too.)
    if (f.side === "us" && FIGHTERS[o.kind].still && !FIGHTERS[f.kind].siege) continue;
    const d = Math.hypot(o.x - f.x, o.z - f.z) * (o.routed ? 1.5 : 1);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

// How far `p` is from the line from `a` to `b`.
function segmentDistance(a: { x: number; z: number }, b: { x: number; z: number }, p: { x: number; z: number }) {
  const vx = b.x - a.x;
  const vz = b.z - a.z;
  const len = vx * vx + vz * vz || 1;
  const k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / len));
  return Math.hypot(a.x + vx * k - p.x, a.z + vz * k - p.z);
}

// Loose an arrow: the further, the likelier to miss; into the trees, likelier
// still; a rock in the way stops it.
function shoot(sim: BattleSim, f: Fighter, target: Fighter, dmg: number, range: number) {
  const d = Math.hypot(target.x - f.x, target.z - f.z);
  const chance = 0.08 + 0.3 * (d / range) + (inWoods(sim.field, target) ? GROUND.cover : 0);
  const miss = sim.rand() < chance ? 0.25 + sim.rand() * 0.35 : 0;
  // An engine lobs its stone over rocks; a musket ball flies fast.
  const engine = f.kind === "engine";
  const musket = shoots(f.kind) && sim.setup.arms?.[f.side]?.shot === "musket";
  const rock = engine ? undefined : sim.field.rocks.find((r) => Math.hypot(r.x - f.x, r.z - f.z) > r.r + 0.1 && segmentDistance(f, target, r) < r.r * 0.9);
  const flight = musket ? 0.08 + d / 22 : engine ? 0.4 + d / 5 : 0.25 + d / 6;
  sim.arrows.push({ from: { x: f.x, z: f.z }, side: f.side, target: target.id, shot: sim.t, lands: sim.t + flight, dmg, miss, stop: rock ? { x: rock.x, z: rock.z } : undefined, ...(engine || musket ? { ball: true } : {}), ...(engine ? { splash: true } : {}) });
  f.struckAt = sim.t;
  f.heading = Math.atan2(target.x - f.x, target.z - f.z);
}

// One step of the fight (DT seconds).
export function stepBattle(sim: BattleSim) {
  if (sim.over) return;
  sim.t += DT;
  sim.steps++;
  if (sim.setup.waves?.length) waves(sim);
  const { fighters, field } = sim;
  const tactic = sim.setup.tactic ?? "rush";
  for (const f of fighters) {
    if (!f.alive) continue;
    const spec = statsOf(sim.setup, f.side, f.kind);
    const boost = f.side === "us" ? sim.setup.usBoost : sim.setup.themBoost;
    f.cd -= DT;
    f.moving = false;
    if (spec.still) {
      // A tower: an arrow at the nearest raider in range.
      if (!spec.range || f.cd > 0) continue;
      const mark = nearestWithin(sim, f, spec.range);
      if (mark) {
        // (An engine's crew is as well armed and drilled as the rest.)
        shoot(sim, f, mark, spec.shot! * (spec.siege ? Math.sqrt(boost) : 1), spec.range);
        f.cd = spec.cooldown;
      }
      continue;
    }
    // A step along the ground (slower in the trees, the mud, the water, and
    // up a hill).
    const move = (dx: number, dz: number, speed: number) => {
      const d = Math.hypot(dx, dz);
      if (d < 1e-6 || speed <= 0) return;
      const climbing = !onHill(field, f) && onHill(field, { x: f.x + (dx / d) * 0.05, z: f.z + (dz / d) * 0.05 });
      const step = speed * DT * paceAt(field, f.x, f.z) * (climbing ? GROUND.climb : 1) * (f.form && !f.routed ? FORMS[f.form].pace : 1);
      f.x += (dx / d) * step;
      f.z += (dz / d) * step;
      f.run += step;
      f.moving = true;
    };
    // Towards a point, by the ford if there's a river in the way.
    const walkTo = (gx: number, gz: number, speed: number, stopAt = 0) => {
      const w = routeTo(field, f, gx, gz);
      const left = Math.hypot(w.x - f.x, w.z - f.z) - stopAt;
      if (left <= 0) return;
      move(w.x - f.x, w.z - f.z, Math.min(speed, left / DT));
      f.heading = Math.atan2(w.x - f.x, w.z - f.z);
    };
    // A blow at someone in reach (a charge if they've had a run-up).
    const strike = (o: Fighter, extra = 1) => {
      f.heading = Math.atan2(o.x - f.x, o.z - f.z);
      if (f.cd > 0) return;
      const charge = spec.charge && f.run > CHARGE.run ? CHARGE.dmg : 1;
      if (charge > 1) tell(sim, `charge-${f.side}`, ours(f), ours(f) ? "Our riders crash into them!" : "Their horsemen crash into us!", 10, o, 0.6);
      if (f.kind === "spearman" && (FIGHTERS[o.kind].charge || o.kind === "brute") && o.run > CHARGE.run * 0.5)
        tell(sim, `brace-${f.side}`, ours(f), ours(f) ? "Our spears stop their charge!" : "Their spears stop our charge!", 10, f, 0.4);
      // A wedge going in at a run scares whoever it hits.
      if (f.form === "wedge" && f.run > WEDGE.run && o.alive && !o.routed) {
        shaken(sim, o, WEDGE.drive);
        tell(sim, "wedge", true, "Our wedge drives into their line!", 10, o, 0.45);
      }
      hit(sim, f, o, spec.dmg * Math.sqrt(boost) * extra * charge * blowFactor(sim, f, o), true);
      f.struckAt = sim.t;
      f.cd = spec.cooldown;
      f.run = 0;
      if (spec.charge) f.away = CHARGE.away;
    };
    const reachOf = (o: Fighter) => spec.reach + spec.radius + FIGHTERS[o.kind].radius;
    const range = spec.range ? spec.range * (onHill(field, f) ? HILL.range : 1) : 0;
    const volley = () => {
      const mark = nearestWithin(sim, f, range);
      if (!mark) return false;
      f.heading = Math.atan2(mark.x - f.x, mark.z - f.z);
      if (f.cd <= 0) {
        shoot(sim, f, mark, spec.shot! * Math.sqrt(boost) * (sim.control?.id === f.id ? HERO : 1), range);
        f.cd = spec.cooldown;
      }
      return true;
    };
    // Broken: run for our own edge of the field, away from whoever is
    // close; off the edge, they're gone from the fight (alive).
    if (f.routed && sim.control?.id !== f.id) {
      const edge = ours(f) ? MORALE.edge : -MORALE.edge;
      const foe = nearestWithin(sim, f, 1.2);
      const dx = foe ? (f.x - foe.x) * 0.6 : 0;
      const dz = Math.sign(edge - f.z) || 1;
      move(dx, dz, spec.speed * MORALE.flee);
      f.heading = Math.atan2(dx, dz);
      if (Math.abs(f.z) >= MORALE.edge) Object.assign(f, { alive: false, fled: true, diedAt: sim.t, goal: null });
      continue;
    }
    // Riders hit and run: after a charge they wheel away, then come again.
    if (f.away > 0 && sim.control?.id !== f.id) {
      f.away -= DT;
      const o = fighters[f.target] ?? nearestWithin(sim, f, 99);
      if (o) {
        const ax = f.x - o.x;
        const az = f.z - o.z;
        const inside = Math.abs(f.x + ax * 0.2) < HALF_W && Math.abs(f.z + az * 0.2) < 4.2;
        move(inside ? ax : -f.x, inside ? az : -f.z, spec.speed);
        f.heading = Math.atan2(inside ? ax : -f.x, inside ? az : -f.z);
        continue;
      }
    }
    // Fighting as this one: walk where the player says, strike (or shoot)
    // whoever is in reach.
    if (sim.control?.id === f.id) {
      const { dx, dz } = sim.control;
      if (dx || dz) {
        move(dx, dz, spec.speed * 1.15);
        f.heading = Math.atan2(dx, dz);
      }
      if (shoots(f.kind)) {
        volley();
        continue;
      }
      const near = nearestWithin(sim, f, 1);
      if (near && Math.hypot(near.x - f.x, near.z - f.z) <= reachOf(near)) strike(near, HERO);
      continue;
    }
    // Sent somewhere: go there (fighting off anyone who comes at them on the
    // way), then hold the spot (fighting anyone who comes close, shooting
    // anyone in range).
    if (f.goal) {
      const near = nearestWithin(sim, f, f.holding ? ORDERED.guard : ORDERED.engage);
      const gd = Math.hypot(f.goal.x - f.x, f.goal.z - f.z);
      if (shoots(f.kind)) {
        if (near && Math.hypot(near.x - f.x, near.z - f.z) <= reachOf(near)) strike(near);
        else if (!f.holding) {
          if (gd > 0.06) walkTo(f.goal.x, f.goal.z, spec.speed);
          else f.holding = true;
        } else if (!volley() && gd > 0.3) walkTo(f.goal.x, f.goal.z, spec.speed);
        continue;
      }
      if (near) {
        if (Math.hypot(near.x - f.x, near.z - f.z) <= reachOf(near)) strike(near);
        else walkTo(near.x, near.z, spec.speed, reachOf(near) * 0.9);
        continue;
      }
      if (gd > 0.06) walkTo(f.goal.x, f.goal.z, spec.speed);
      else {
        f.holding = true;
        // Facing the nearest raider, ready.
        const foe = nearestWithin(sim, f, 99);
        if (foe) f.heading = Math.atan2(foe.x - f.x, foe.z - f.z);
      }
      continue;
    }
    // Archers and bowmen: step back from anyone closing in (or hit them, if
    // there's no room); shoot whoever is in range; otherwise walk up until
    // someone is.
    if (shoots(f.kind)) {
      const close = nearestWithin(sim, f, 0.75);
      if (close && !FIGHTERS[close.kind].still) {
        const awayX = f.x - close.x;
        const awayZ = f.z - close.z;
        const room = canStand(field, f.x + awayX * 0.5, f.z + awayZ * 0.5);
        const touching = Math.hypot(awayX, awayZ) <= reachOf(close);
        if (room && !touching) {
          move(awayX, awayZ, spec.speed * 0.9);
          f.heading = Math.atan2(close.x - f.x, close.z - f.z);
          continue;
        }
        if (touching) {
          strike(close);
          continue;
        }
      }
      if (volley()) continue;
      // Holding the walls: bowmen stay where they are (until the sally).
      if (f.side === "them" && tactic === "hold" && !sallied(sim)) continue;
      const far = nearestWithin(sim, f, 99);
      if (far) walkTo(far.x, far.z, spec.speed);
      continue;
    }
    // The raiders' plan: in a volley, the rest wait while the bowmen shoot
    // (unless someone comes at them).
    if (f.side === "them" && tactic === "volley" && sim.t < 6 && !nearestWithin(sim, f, 1.3)) continue;
    // Holding the walls: they wait for us to come close (until they sally out).
    if (f.side === "them" && tactic === "hold" && !sallied(sim) && !nearestWithin(sim, f, HOLD_RANGE)) continue;
    // Our riders hold back until the raiders come close, then ride in as the
    // lines meet.
    if (f.side === "us" && spec.charge && sim.t < RIDERS_WAIT && !nearestWithin(sim, f, 2.6)) continue;
    f.retarget -= DT;
    if (f.target < 0 || !fighters[f.target].alive || f.retarget <= 0) {
      f.target = pickTarget(sim, f);
      f.retarget = 0.3;
    }
    if (f.target < 0) continue;
    const o = fighters[f.target];
    const d = Math.hypot(o.x - f.x, o.z - f.z);
    if (d <= reachOf(o)) {
      strike(o);
      continue;
    }
    // Flankers (in a flanking plan: the fast ones and the outer files) go
    // round the side first, until they're level with our line.
    const flanker = f.side === "them" && tactic === "flank" && (f.kind === "torch" || f.kind === "horseman" || Math.abs(f.x) > 1.6);
    const gx = flanker && f.z < o.z - 0.6 && sim.t < 20 ? Math.sign(f.x || 1) * (HALF_W - 0.2) : o.x;
    walkTo(gx, o.z, spec.speed, gx === o.x ? reachOf(o) * 0.9 : 0);
  }
  // Hearts: outnumbered up close, they waver; with the fight gone from them
  // (and above all near the chief), they steady; at nothing, they break.
  for (const f of fighters) {
    if (!f.alive || FIGHTERS[f.kind].still) continue;
    let foes = 0;
    let mates = 0;
    let foeNear = false;
    for (const o of fighters) {
      if (o === f || !fighting(o)) continue;
      const d = Math.hypot(o.x - f.x, o.z - f.z);
      if (o.side !== f.side) {
        if (d < MORALE.close) foes++;
        if (d < MORALE.calm) foeNear = true;
      } else if (d < MORALE.close) mates++;
    }
    f.calm = foeNear ? 0 : f.calm + DT;
    // Our chief steadies ours fully; their leader only helps runners near him rally.
    const chief = chiefNear(sim, f) && (ours(f) || f.routed);
    if (!f.routed && foes - mates - 1 >= 2) shaken(sim, f, MORALE.outnumbered * DT);
    if (!foeNear) f.morale = Math.min(100, f.morale + (MORALE.regen + (chief ? MORALE.chief : 0)) * DT);
    else if (chief && !f.routed) f.morale = Math.min(100, f.morale + MORALE.chief * 0.4 * DT);
    if (!f.routed && f.morale <= 0 && STEADY[f.kind] > 0 && !f.captain && sim.control?.id !== f.id) {
      Object.assign(f, { routed: true, routedAt: sim.t, goal: null, holding: false, target: -1, away: 0, form: null });
      tell(sim, `break-${f.side}-${f.kind}`, !ours(f), ours(f) ? `Our ${PLURAL[f.kind]} are breaking!` : `Their ${PLURAL[f.kind]} break and run!`);
      const side = fighters.filter((o) => o.side === f.side && !FIGHTERS[o.kind].still && o.kind !== "chief");
      const gone = side.filter((o) => o.fled || (o.alive && o.routed)).length;
      if (gone >= Math.max(2, side.length * 0.4)) tell(sim, `line-${f.side}`, !ours(f), ours(f) ? "Our line is breaking!" : "Their line is breaking!", 999, f, 0.35);
    } else if (f.routed && sim.t - f.routedAt > MORALE.shaken && f.morale >= MORALE.rally) {
      Object.assign(f, { routed: false, calm: 0 });
      if (chief && ours(f)) tell(sim, "rally", true, "The chief rallies our people!", 8, f, 0.3);
      else if (chief) tell(sim, "rally-them", false, `Their ${sim.setup.captain ?? "leader"} rallies them!`, 10, f, 0.2);
      else tell(sim, `rally-${f.side}`, ours(f), ours(f) ? "Some of ours turn and come back." : "Some of theirs turn and come back.", 10);
    }
  }
  // Arrows land (or a palisade just in front of the mark, or a rock on the
  // way, catches them).
  sim.arrows = sim.arrows.filter((a) => {
    if (sim.t < a.lands) return true;
    const target = fighters[a.target];
    // An engine's stone or ball hurts whoever is close to where it lands,
    // even when it misses its mark.
    if (a.splash && !a.stop) {
      const d = Math.hypot(target.x - a.from.x, target.z - a.from.z) || 1;
      const lx = target.x + (-(target.z - a.from.z) / d) * a.miss;
      const lz = target.z + ((target.x - a.from.x) / d) * a.miss;
      for (const o of fighters)
        if (o.alive && o !== target && o.side !== a.side && !FIGHTERS[o.kind].still && Math.hypot(o.x - lx, o.z - lz) < SPLASH.r) hit(sim, { x: lx, z: lz }, o, a.dmg * SPLASH.share);
    }
    if (!target.alive || a.miss || a.stop) return false;
    const toTarget = Math.hypot(target.x - a.from.x, target.z - a.from.z);
    const wall = fighters.find(
      (w) =>
        w.alive &&
        w.kind === "palisade" &&
        w !== target &&
        w.side === target.side &&
        Math.hypot(w.x - target.x, w.z - target.z) < 0.6 &&
        Math.hypot(w.x - a.from.x, w.z - a.from.z) < toTarget &&
        segmentDistance(a.from, target, w) < FIGHTERS.palisade.radius + 0.08,
    );
    if (wall) hit(sim, a.from, wall, a.dmg * 0.3);
    else {
      hit(sim, a.from, target, a.dmg);
      // Ours told to hold, shot at from afar with nobody to fight: say so.
      if (ours(target) && target.holding && !fighters.some((o) => o.side === "them" && fighting(o) && Math.hypot(o.x - target.x, o.z - target.z) < ORDERED.guard))
        tell(sim, "pickoff", false, "Their archers are picking off our line. Send someone at them, or charge (C)!", 15);
    }
    return false;
  });
  // Knocked back, and nobody stands inside anybody else, or a rock.
  for (const f of fighters) {
    if (!f.alive || FIGHTERS[f.kind].still) continue;
    f.x += f.kx * DT;
    f.z += f.kz * DT;
    f.kx *= 0.8;
    f.kz *= 0.8;
  }
  for (let i = 0; i < fighters.length; i++) {
    const a = fighters[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < fighters.length; j++) {
      const b = fighters[j];
      if (!b.alive) continue;
      const min = FIGHTERS[a.kind].radius + FIGHTERS[b.kind].radius;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d >= min || d < 1e-6) continue;
      const push = min - d;
      const aStill = !!FIGHTERS[a.kind].still;
      const bStill = !!FIGHTERS[b.kind].still;
      if (aStill && bStill) continue;
      const share = aStill ? 0 : bStill ? 1 : 0.5;
      a.x -= (dx / d) * push * share;
      a.z -= (dz / d) * push * share;
      b.x += (dx / d) * push * (1 - share);
      b.z += (dz / d) * push * (1 - share);
    }
  }
  for (const f of fighters) {
    if (!f.alive || FIGHTERS[f.kind].still) continue;
    for (const r of field.rocks) {
      const dx = f.x - r.x;
      const dz = f.z - r.z;
      const d = Math.hypot(dx, dz);
      const min = r.r + FIGHTERS[f.kind].radius;
      if (d < min) {
        // Slide round it.
        const k = d > 1e-6 ? min / d : 1;
        f.x = r.x + (d > 1e-6 ? dx : min) * k;
        f.z = r.z + (d > 1e-6 ? dz : 0) * k;
      }
    }
    f.x = Math.max(-HALF_W - 0.6, Math.min(HALF_W + 0.6, f.x));
    f.z = Math.max(-4.6, Math.min(4.6, f.z));
  }
  if (sim.control && !fighters[sim.control.id].alive) sim.control = null;
  const us = mobileAlive(sim, "us");
  const them = mobileAlive(sim, "them");
  if (!us || !them) {
    sim.over = true;
    sim.won = us && !them;
  } else if (sim.t >= TIME_LIMIT) {
    // Time's up: the raiders give up and run if we're still the stronger.
    const left = (side: Side) => fighters.filter((f) => fighting(f) && f.side === side).reduce((s, f) => s + f.hp, 0);
    sim.over = true;
    sim.won = left("us") >= left("them");
  }
}

export interface BattleResult {
  won: boolean;
  // Our figures that fell, by kind (the chief only gets hurt).
  fell: Partial<Record<FighterKind, number>>;
  theirsFell: number;
  // Who ran (off the field, or still running at the end), each side.
  oursFled: number;
  theirsFled: number;
  // Won: theirs still on the field, broken and running, are caught.
  theirsTaken: number;
  seconds: number;
  // Their leader fell (or was caught).
  captainDown?: boolean;
}

export function battleResult(sim: BattleSim): BattleResult {
  const fell: Partial<Record<FighterKind, number>> = {};
  const mobile = sim.fighters.filter((f) => !FIGHTERS[f.kind].still);
  for (const f of mobile) if (!f.alive && !f.fled && f.side === "us" && !f.ally) fell[f.kind] = (fell[f.kind] ?? 0) + 1;
  const ran = (side: Side) => mobile.filter((f) => f.side === side && !f.ally && (f.fled || (f.alive && f.routed))).length;
  return {
    won: sim.won,
    fell,
    theirsFell: mobile.filter((f) => !f.alive && !f.fled && f.side === "them").length,
    oursFled: ran("us"),
    theirsFled: ran("them"),
    theirsTaken: sim.won ? mobile.filter((f) => f.side === "them" && f.alive && !f.fled).length : 0,
    seconds: sim.t,
    captainDown: sim.fighters.some((f) => f.captain && (!f.alive || sim.won)),
  };
}

// Carry out the orders given at this step (the battle screen and the engine
// both go through here, so they play the same fight).
// Our chief's rally (once every RALLY.every seconds, while the chief stands).
export function rallyReady(sim: BattleSim) {
  const chief = sim.fighters.find((c) => c.kind === "chief" && c.side === "us" && fighting(c));
  return !!chief && sim.t - sim.ralliedAt >= RALLY.every;
}
function rally(sim: BattleSim) {
  const chief = sim.fighters.find((c) => c.kind === "chief" && c.side === "us" && fighting(c));
  if (!chief || sim.t - sim.ralliedAt < RALLY.every) return;
  sim.ralliedAt = sim.t;
  let turned = 0;
  for (const f of sim.fighters) {
    if (f.side !== "us" || !f.alive || FIGHTERS[f.kind].still || Math.hypot(f.x - chief.x, f.z - chief.z) > RALLY.reach) continue;
    if (f.routed) {
      Object.assign(f, { routed: false });
      turned++;
    }
    f.morale = Math.max(f.morale, RALLY.to);
  }
  tell(sim, "rally", true, turned ? `The chief calls them back: ${turned} turn and fight!` : "The chief's war cry steadies our people!", 0, chief, 0.35);
}
// Ours, in a formation around where they stand, facing the enemy: the
// fighters for the front (all but archers) in front, archers behind.
function formUp(sim: BattleSim, group: Fighter[], shape: Formation) {
  const spec = FORMS[shape];
  const cx = group.reduce((n, f) => n + f.x, 0) / group.length;
  const cz = group.reduce((n, f) => n + f.z, 0) / group.length;
  // Which way is the enemy (the middle of those still fighting).
  const foes = sim.fighters.filter((f) => f.side === "them" && fighting(f));
  let fx = 0;
  let fz = -1;
  if (foes.length) {
    const ex = foes.reduce((n, f) => n + f.x, 0) / foes.length - cx;
    const ez = foes.reduce((n, f) => n + f.z, 0) / foes.length - cz;
    const d = Math.hypot(ex, ez);
    if (d > 0.01) [fx, fz] = [ex / d, ez / d];
  }
  // Across the line (to the right as they face the enemy).
  const ax = -fz;
  const az = fx;
  // The slots, as (across, ahead) pairs from the middle, front first.
  const n = group.length;
  const slots: [number, number][] = [];
  if (shape === "wedge") {
    for (let row = 0; slots.length < n; row++) for (let i = 0; i <= row && slots.length < n; i++) slots.push([(i - row / 2) * spec.gap, -row * spec.rank]);
  } else {
    const ranks = shape === "wall" ? Math.max(1, Math.ceil(n / 10)) : n > 8 ? 2 : 1;
    const per = Math.ceil(n / ranks);
    for (let r = 0; r < ranks; r++) {
      const here = Math.min(per, n - r * per);
      for (let i = 0; i < here; i++) slots.push([(i - (here - 1) / 2) * spec.gap, -r * spec.rank]);
    }
  }
  const depth = Math.min(...slots.map((p) => p[1]));
  // Front-line fighters take the front slots; across, each keeps their side.
  const order = [...group].sort((a, b) => Number(a.kind === "archer") - Number(b.kind === "archer"));
  const across = (f: Fighter) => (f.x - cx) * ax + (f.z - cz) * az;
  for (let i = 0; i < order.length; ) {
    const ahead = slots[i][1];
    let j = i;
    while (j < order.length && slots[j][1] === ahead) j++;
    const who = order.slice(i, j).sort((a, b) => across(a) - across(b));
    const row = slots.slice(i, j).sort((a, b) => a[0] - b[0]);
    who.forEach((f, k) => {
      const [u, v] = row[k];
      const w = v - depth / 2;
      let gx = Math.max(-HALF_W, Math.min(HALF_W, cx + ax * u + fx * w));
      let gz = Math.max(-4.2, Math.min(4.2, cz + az * u + fz * w));
      if (!canStand(sim.field, gx, gz)) [gx, gz] = [f.x, f.z];
      Object.assign(f, { goal: { x: gx, z: gz }, holding: true, form: shape });
    });
    i = j;
  }
}
// Standing in formation with friends close (for a shield wall's cover).
function inForm(sim: BattleSim, f: Fighter) {
  if (!f.form || f.routed) return false;
  if (f.form !== "wall") return true;
  let mates = 0;
  for (const o of sim.fighters) if (o !== f && o.form === "wall" && fighting(o) && o.side === f.side && Math.hypot(o.x - f.x, o.z - f.z) < FLANK.near) mates++;
  return mates >= FLANK.mates;
}
export function applyOrders(sim: BattleSim, orders: Order[], from: number) {
  let k = from;
  while (k < orders.length && orders[k].at <= sim.steps) applyOrder(sim, orders[k++]);
  return k;
}

// The whole fight at once (the engine's way), with the player's orders
// replayed at the very same steps.
export function runBattle(setup: BattleSetup, orders: Order[] = []): BattleResult {
  const sim = startBattle(setup);
  const plan = orders.map((o, i) => ({ o, i })).sort((a, b) => a.o.at - b.o.at || a.i - b.i).map((x) => x.o);
  let k = 0;
  while (!sim.over) {
    k = applyOrders(sim, plan, k);
    stepBattle(sim);
  }
  return battleResult(sim);
}

// ---- Setting up ------------------------------------------------------------------

export type Roster = Partial<Record<FighterKind, number>>;

// Nudged out of rocks and deep water (to the nearest spot that's fine).
function fitSpot(field: Field, p: Placed): Placed {
  if (canStand(field, p.x, p.z)) return p;
  for (let r = 0.15; r < 1.6; r += 0.15)
    for (let a = 0; a < 8; a++) {
      const x = p.x + Math.cos((a / 8) * Math.PI * 2) * r;
      const z = p.z + Math.sin((a / 8) * Math.PI * 2) * r;
      if (canStand(field, x, z)) return { ...p, x, z };
    }
  return p;
}

// How the raiders line up: a loose crowd across their side, brutes at the
// front, torch-bearers out on the flanks, bowmen at the back. `strength`
// raider-equivalents of the given kind of raid (a band is all raiders, with a
// bowman or two; a war party brings brutes and bowmen; a fire raid
// torch-bearers; an army more brutes and bowmen, and horsemen from the
// Classical era). Their plan suits who came.
// What the raiders' chiefs have learned: which plan tends to work on which
// ground, for each kind of raid and stage of history. A trainer plays
// practice battles every day (scripts/train-tactics.ts, run by a GitHub
// Action) and writes src/game/tactics-learned.json; each raid then picks its
// plan by those weights (among the plans its fighters allow). Read from the
// build, so every player, and both sides of a replay, see the same.
export type RaidPlanKind = "band" | "party" | "fire" | "army";
export interface LearnedTactics {
  trained: string | null;
  battles: number;
  // By `${biome}:${kind}:${eraBucket}`: practice battles played, the weight of
  // each plan, and its record (battles, enemy wins).
  contexts: Record<string, { games: number; weights: Partial<Record<Tactic, number>>; record: Partial<Record<Tactic, [number, number]>> }>;
}
export const LEARNED = LEARNED_FILE as unknown as LearnedTactics;
export const eraBucket = (era: number) => (era <= 1 ? "early" : era <= 3 ? "middle" : "late");
export const learnedKey = (biome: Biome, kind: RaidPlanKind, era: number) => `${biome}:${kind}:${eraBucket(era)}`;
// How many practice battles their chiefs have studied on this kind of ground.
export const studied = (biome: Biome, kind: RaidPlanKind, era: number) => LEARNED.contexts[learnedKey(biome, kind, era)]?.games ?? 0;

// One plan from those possible, by the learned weights (an even pick
// without them); `roll` is 0..1.
function pickPlan(plans: Tactic[], weights: Partial<Record<Tactic, number>> | undefined, roll: number): Tactic {
  if (!weights) return plans[Math.floor(roll * plans.length)];
  const w = plans.map((p) => Math.max(0, weights[p] ?? 1 / plans.length));
  const total = w.reduce((a, b) => a + b, 0);
  if (total <= 0) return plans[Math.floor(roll * plans.length)];
  let at = roll * total;
  for (let i = 0; i < plans.length; i++) {
    at -= w[i];
    if (at < 0) return plans[i];
  }
  return plans[plans.length - 1];
}

// `force`: play this plan if their fighters allow it (the trainer);
// `learned: false`: an even pick, ignoring what was learned.
export function enemyLineup(
  strength: number,
  kind: RaidPlanKind,
  seed: number,
  era = 0,
  biome: Biome = "grass",
  opts: { force?: Tactic; learned?: boolean } = {},
): { theirs: Placed[]; themBoost: number; tactic: Tactic } {
  const rand = mulberry32(seed * 7 + 3);
  const brutes = kind === "party" ? Math.floor(strength * 0.15) : kind === "army" ? Math.floor(strength * 0.2) : 0;
  const torches = kind === "fire" ? Math.round((strength * 0.5) / 0.75) : 0;
  const bowmen = kind === "fire" ? 0 : Math.floor(strength * (kind === "band" ? 0.1 : 0.18));
  const horsemen = kind === "army" && era >= 2 ? Math.floor(strength * 0.1) : 0;
  const raiders = Math.max(1, Math.round(strength - brutes * 2 - torches * 0.75 - bowmen * 1.3 - horsemen * 2));
  const kinds: FighterKind[] = [
    ...Array(brutes).fill("brute"),
    ...Array(raiders).fill("raider"),
    ...Array(torches).fill("torch"),
    ...Array(horsemen).fill("horseman"),
    ...Array(bowmen).fill("bowman"),
  ];
  const plans: Tactic[] = ["rush"];
  if (torches || horsemen || kinds.length >= 8) plans.push("flank");
  if (bowmen >= 2) plans.push("volley");
  if (brutes >= 2) plans.push("wedge");
  const roll = rand();
  const tactic = opts.force && plans.includes(opts.force) ? opts.force : pickPlan(plans, opts.learned === false ? undefined : LEARNED.contexts[learnedKey(biome, kind, era)]?.weights, roll);
  // A big raid fights as fewer, tougher figures.
  const scale = Math.max(1, kinds.length / MAX_FIGHTERS);
  const n = Math.min(kinds.length, MAX_FIGHTERS);
  const picked = Array.from({ length: n }, (_, i) => kinds[Math.floor(i * scale)]);
  const front = picked.filter((k) => !shoots(k));
  const back = picked.filter((k) => shoots(k));
  const perRow = Math.max(4, Math.ceil(Math.sqrt(front.length * 2.2)));
  const theirs: Placed[] = front.map((k, i) => {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    let across = (col - (Math.min(perRow, front.length - row * perRow) - 1) / 2) * 0.48;
    let depth = -1.1 - row * 0.45 - (k === "brute" ? -0.15 : 0);
    // A wedge: narrow at the front, brutes at its point.
    if (tactic === "wedge") {
      across *= 0.55 + row * 0.18;
      depth -= Math.abs(across) * 0.35;
    }
    const flank = k === "torch" || k === "horseman" ? Math.sign(across || 1) * 1.2 : 0;
    return {
      kind: k,
      x: Math.max(-HALF_W, Math.min(HALF_W, across + flank + (rand() - 0.5) * 0.18)),
      z: Math.max(THEM_ZONE[0], Math.min(THEM_ZONE[1], depth + (rand() - 0.5) * 0.15)),
    };
  });
  // The bowmen, in a loose line behind.
  back.forEach((k, i) => {
    theirs.push({ kind: k, x: Math.max(-HALF_W, Math.min(HALF_W, (i - (back.length - 1) / 2) * 0.55 + (rand() - 0.5) * 0.2)), z: Math.max(THEM_ZONE[0], -2.7 - (i % 2) * 0.35) });
  });
  const field = fieldOf(seed, biome);
  return { theirs: theirs.map((p) => fitSpot(field, p)), themBoost: scale, tactic };
}

// A clever foe reads our army before it lines up: against many bowmen it
// closes fast round the flanks; against a wall of spears it shoots first;
// against riders it comes at us head on. (A plan only, if their fighters
// can play it: see enemyLineup's `force`.)
export function counterPlan(ours: Placed[]): Tactic | undefined {
  const mobile = ours.filter((p) => !FIGHTERS[p.kind].still && p.kind !== "chief");
  if (mobile.length < 4) return undefined;
  const share = (pred: (k: FighterKind) => boolean) => mobile.filter((p) => pred(p.kind)).length / mobile.length;
  if (share(shoots) >= 0.3) return "flank";
  if (share((k) => !!FIGHTERS[k].charge) >= 0.3) return "wedge";
  if (share((k) => k === "spearman") >= 0.5) return "volley";
  return "rush";
}

// Twists, so no two big fights go the same way: more of theirs over a hill
// partway through (a relief force from behind, when we attack them), and
// friends of ours riding in when a kingdom we have a treaty with is near.
// From the Bronze Age on; seeded, so a replay sees the same.
// `more`: in a war mode, more of theirs always come (1), and on hard a second
// wave from the other side as well (2).
export function planWaves(o: { seed: number; era: number; theirs: Placed[]; attack?: "raid" | "conquer"; big: boolean; ally?: string; more?: number }): Wave[] {
  const rand = mulberry32(o.seed * 31 + 11);
  const out: Wave[] = [];
  const mobile = o.theirs.filter((p) => !FIGHTERS[p.kind].still);
  const flank = (): "left" | "right" => (rand() < 0.5 ? "left" : "right");
  const more = o.more ?? 0;
  const theirChance = more >= 1 ? 1 : o.attack === "conquer" ? 0.55 : o.attack === "raid" ? 0.35 : o.big ? 0.5 : 0.2;
  if (o.era >= 1 && mobile.length >= 5 && rand() < theirChance) {
    const pool = mobile.map((p) => p.kind).filter((k) => !shoots(k));
    const n = Math.max(3, Math.min(10, Math.round(mobile.length * (0.25 + rand() * 0.15))));
    const kinds = Array.from({ length: n }, () => pool[Math.floor(rand() * pool.length)] ?? "raider");
    const from = o.attack ? "back" : flank();
    // When more come, the first wave comes sooner, so the fight is still on.
    out.push({ at: more >= 1 ? 4 + Math.floor(rand() * 4) : 6 + Math.floor(rand() * 8), side: "them", from, kinds });
    if (more >= 2) {
      const m = Math.max(3, Math.round(n * 0.7));
      const second = Array.from({ length: m }, () => pool[Math.floor(rand() * pool.length)] ?? "raider");
      const other: Wave["from"] = from === "left" ? "right" : from === "right" ? "left" : flank();
      out.push({ at: 9 + Math.floor(rand() * 3), side: "them", from: other, kinds: second });
    }
  }
  if (o.ally && o.era >= 1 && rand() < (o.attack ? 0.3 : 0.4)) {
    const n = 3 + Math.floor(rand() * 4);
    const kinds = Array.from({ length: n }, (_, i): FighterKind => (o.era >= 2 && i % 3 === 0 ? "rider" : i % 3 === 1 ? "archer" : "spearman"));
    out.push({ at: 8 + Math.floor(rand() * 8), side: "us", from: flank(), kinds, who: o.ally });
  }
  return out;
}

// A people defending its island: their army in a line behind palisades
// across the middle of their side, bowmen behind, towers at the back
// corners. They hold the walls (`hold`).
export function defenderLineup(strength: number, seed: number, era: number, walls: number, towers: number, biome: Biome = "grass"): { theirs: Placed[]; themBoost: number; tactic: Tactic } {
  // (How they stand, not a plan: they hold the walls, so nothing learned.)
  const army = enemyLineup(strength, "army", seed, era, biome, { learned: false });
  const field = fieldOf(seed, biome);
  const fort: Placed[] = [];
  for (let i = 0; i < walls; i++) fort.push({ kind: "palisade", x: (i - (walls - 1) / 2) * 0.5, z: THEM_ZONE[1] - 0.1 });
  for (let i = 0; i < towers; i++) fort.push({ kind: "tower", x: (i % 2 ? 1 : -1) * (HALF_W - 0.7), z: THEM_ZONE[0] + 0.6 });
  // The army stands back from the walls.
  const theirs = army.theirs.map((p) => ({ ...p, z: Math.max(THEM_ZONE[0], p.z - 0.35) }));
  return { theirs: [...fort.map((p) => fitSpot(field, p)), ...theirs], themBoost: army.themBoost, tactic: "hold" };
}

// Our army set out the usual way: palisades across the front, spearmen right
// behind them, warriors and mercenaries in one wide line, archers behind them
// (up on a hill if there's one on our side), riders behind the wings, the
// chief in the middle, towers at the back corners. (The "Auto" button, and a
// start to tweak.)
export function autoLineup(roster: Roster, seed?: number, biome: Biome = "grass"): Placed[] {
  const out: Placed[] = [];
  const row = (kind: FighterKind, n: number, z: number, gap: number, cx = 0) => {
    for (let i = 0; i < n; i++) {
      const perRow = Math.max(1, Math.floor((HALF_W * 2) / gap));
      const r = Math.floor(i / perRow);
      const inRow = Math.min(perRow, n - r * perRow);
      out.push({ kind, x: cx + (i % perRow - (inRow - 1) / 2) * gap, z: z + r * 0.4 });
    }
  };
  // The fighters on foot stand together in one wide line (a narrow one gets
  // surrounded), spears at the front.
  const line = (kinds: FighterKind[], z: number, gap: number) => {
    const all = kinds.flatMap((k) => Array<FighterKind>(roster[k] ?? 0).fill(k));
    const perRow = Math.max(1, Math.floor((HALF_W * 2) / gap));
    all.forEach((kind, i) => {
      const r = Math.floor(i / perRow);
      const inRow = Math.min(perRow, all.length - r * perRow);
      // Fill from the middle out, so mixed kinds stand shoulder to shoulder.
      const col = i % perRow;
      const slot = col % 2 ? Math.ceil(col / 2) : -Math.ceil(col / 2);
      out.push({ kind, x: (slot + (inRow % 2 ? 0 : 0.5)) * gap, z: z + r * 0.4 });
    });
  };
  row("palisade", roster.palisade ?? 0, 0.95, 0.5);
  row("spearman", roster.spearman ?? 0, 1.4, 0.42);
  line(["warrior", "merc"], roster.spearman ? 1.85 : 1.45, 0.4);
  const field = seed !== undefined ? fieldOf(seed, biome) : null;
  const hill = field?.hills.find((h) => h.z + h.r * 0.5 > US_ZONE[0]);
  row("archer", roster.archer ?? 0, hill ? Math.max(US_ZONE[0] + 0.05, hill.z) : 2.6, 0.36, hill ? hill.x * 0.8 : 0);
  const riders = roster.rider ?? 0;
  for (let i = 0; i < riders; i++) out.push({ kind: "rider", x: (i % 2 ? 1 : -1) * (2.4 - Math.floor(i / 2) * 0.4), z: 2.3 + (Math.floor(i / 2) % 2) * 0.4 });
  row("chief", roster.chief ?? 0, 2.95, 0.5);
  const towers = roster.tower ?? 0;
  for (let i = 0; i < towers; i++) out.push({ kind: "tower", x: (i % 2 ? 1 : -1) * (HALF_W - 0.6 - Math.floor(i / 2) * 0.7), z: 2.6 });
  // Siege engines at the very back, spread across the middle.
  row("engine", roster.engine ?? 0, 3.25, 0.9);
  return out
    .map((p) => ({ ...p, x: Math.max(-HALF_W, Math.min(HALF_W, p.x)), z: Math.max(US_ZONE[0], Math.min(US_ZONE[1], p.z)) }))
    .map((p) => (field ? fitSpot(field, p) : p));
}

// Their siege engines (General mode), at the back of their side.
export function enemyEngines(n: number, seed: number, biome: Biome = "grass"): Placed[] {
  const field = fieldOf(seed, biome);
  return Array.from({ length: n }, (_, i) => fitSpot(field, { kind: "engine", x: (i - (n - 1) / 2) * 1.1, z: THEM_ZONE[0] + 0.15 }));
}

// Whether a placement is allowed: on our side, inside the field, not in a
// rock or the river.
export function inOurZone(x: number, z: number, field?: Field) {
  return Math.abs(x) <= HALF_W && z >= US_ZONE[0] && z <= US_ZONE[1] && (!field || canStand(field, x, z));
}
