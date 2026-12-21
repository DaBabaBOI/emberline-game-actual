import {
  AFTER_TUTORIAL_RESERVE,
  RAW_FOOD,
  DROP,
  GRIEF,
  HOMELESS,
  PEOPLE_NAMES,
  formatYear,
  XP,
  chiefTitle,
  xpToReach,
  RAID_KINDS,
  RAID_RESPONSE,
  SPOILS,
  STRIKE,
  POWS,
  WATCH_FIRE,
  EVENT_GAP,
  RAID_GAP,
  SMALL_MOMENTS,
  FAMINE,
  COLLAPSE,
  ERA_DEADLINE,
  LEFT_BEHIND_WARN,
  ANCIENT_DEADLINE,
  CLASSICAL_POPULATION,
  WATER,
  TOWN,
  DROUGHT,
  CARAVAN,
  ROADS_COINS,
  IRON_STRENGTH,
  IRON_CHARCOAL,
  JADE_ROAD,
  ERA_INTROS,
  WEAR,
  DISCOVERIES,
  HEALED,
  LANDMARKS,
  LANDMARK,
  KINGDOMS,
  REALMS,
  DIPLOMACY,
  SHIP,
  KINGDOM_RAID,
  INDUSTRIAL_POPULATION,
  FUTURE_POPULATION,
  CARBON,
  LAST,
  GENERAL,
  LATE,
  COUP,
  PACTS,
  NAVAL,
  FREE,
  POWER,
  SMOG,
  STATION,
  CLIMATE,
  HOSPITAL,
  CASTLE,
  KNIGHTS,
  FARMING,
  LEARNING,
  PLAGUE,
  DISASTERS,
  DISASTER_HITS,
  STONE_BUILDINGS,
  WOOD_BUILDINGS,
  TUTORIAL_START_FOOD,
  ROMAN_LEGION,
  FORESTER_GROWTH,
  FORESTER_REACH,
  GRANARY_KEEPS,
  SMITHY_CHARCOAL,
  QUARRY_DUST,
  QUARRY_CUT,
  SPARKS,
  FARM_RAIN,
  FIRE_SCARE,
  GATHERING,
  WALL_DEFENSE,
  CLEAR_LAND,
  WALLS,
  MIN_SUSTAINABILITY_FOR_BEST_ENDING,
  NEXT_ERA_POPULATION,
  IMPROVE,
  KARDASHEV,
  TIPPING,
  NUCLEAR,
  AUTOMATION,
  REWILDING,
  OCEAN,
  MINERAL_X,
  SPACE,
  MP,
  TRADE,
  WORK,
  BELIEFS,
  SETTLERS,
  FALLOW,
  SCRAP,
  CONNECTIONS,
  CONQUEST,
  SELL,
  DRINKING,
  STREET,
  INVENTED,
  LAST_TUTORIAL,
  HISTORY,
  HUNTERS,
  GROWTH_PRESSURE,
  DISEASE,
  CAMPFIRE_BURN_TICKS,
  RELIGHT_WOOD,
  LESSONS,
  LESSON_GAP,
  QUIET_GAP,
  PLANT_COST,
  SELECTIVE_FLOOR,
  TICK_SECONDS,
  GENTLE,
  FIRE_RISK,
  LAND,
  GRACE_AFTER_TUTORIAL,
  BUILDINGS_BY_ID,
  DIFFICULTIES,
  ERAS,
  EVENTS,
  TRAIN_COST,
  TREE,
  TREE_BY_ID,
  SPEARMAN_STRENGTH,
  ARCHER,
  RIDER,
  MERCS,
  TRANSPORT,
  PORT,
  WARSHIP,
  ADVANCEMENT_GOALS,
  AFTER_STEPS,
  KNOWLEDGE_MILESTONES,
  CAVE_PAINTINGS_KNOWLEDGE,
  TEACHING,
  SCOUT_KNOWLEDGE,
  SCOUT_TRIP,
  CANOE,
  REBELLION,
  TUTORIAL,
  TUTORIAL_FAREWELL,
  WARRIORS_PER_CAMP,
  ERA_MAKEOVER,
  UPGRADES,
  LEADER,
  CHIEF_HP,
  TEMPERS,
  KINGDOM_ARMY,
  RUINS_FINDS,
  CONTACT,
  RUINS_DIG,
} from "./content";
import { cureHint, diseaseName, isCalm, maybeOutbreak, sickShare, stepDisease } from "./disease";
import { hexDistance } from "./hex";
import { generateMap, ISLANDS, isLand, revealAround, riverPath, terrainHeight } from "./map";
import { mulberry32 } from "./noise";
import { FLEETS, SEA_WEATHER, seaBattle, type FleetKind, type SeaBattle, type SeaOrder, type SeaWeather } from "./sea";
import { COUNCIL, LAWS, leanOn } from "./council";
import { ECONOMY, FORTUNES, INCOME, LEVELS, economyEffects, economyMood, hasEconomy, incomeOf, levelFor, startingLuck, unpaid, wageBill } from "./economy";
import { FIGHTERS, MAX_FIGHTERS, counterPlan, defenderLineup, enemyEngines, enemyLineup, fieldOf, inOurZone, planWaves, runBattle, type Arms, type BattleSetup, type Biome, type Order, type Placed, type Roster } from "./battle";
import { sealMatches, sealOf } from "./seal";
import { isSwearing } from "./swears";
import { farRealm, farRealmId, farRealmIndex, generateWorld, growWorld, homeName, isleById, islandOfKingdom, islesNear, kingdomIdOf } from "./world";
import { cameosFor, EGGS, GOLDEN_DEER_FOOD, LITERACY_BUILDINGS, NAME_EGGS, nameEggMeters, nameEggOf, nameEggRaiders, type EggId } from "./easter";
import type { IconId } from "./sprites";
import type {
  BoostKey,
  EconomySystem,
  IncomeLevel,
  LawId,
  Wage,
  Goal,
  TallyKey,
  TreeNode,
  Debrief,
  DisasterKind,
  Stats,
  BuildingDef,
  CultureId,
  DifficultyId,
  GameState,
  SeaFight,
  KingdomId,
  LandmarkId,
  MeterKey,
  Meters,
  Raid,
  Battle,
  RaidKind,
  RaidResponse,
  Resources,
  Temper,
  Tile,
} from "./types";

export const SAVE_VERSION = 6;
const BASE_HOUSING = 8;
// Food eaten per second by each person and each warrior.
export const FOOD_PER_PERSON = 0.15; // 1 food every 10 ticks
export const FOOD_PER_WARRIOR = 0.12;
// Food from each animal the hunters bring back.
export const HUNT_FOOD = 4;
// The most the tribe can grow in one tick (people).
export const GROWTH_CAP = 0.35;
// Raids grow by one raider every this many ticks (on top of the tribe's size).
export const RAID_GROWTH_TICKS = 300;

export type Action =
  | { type: "tick" }
  | { type: "setSpeed"; speed: GameState["speed"] }
  // Build to Last's guided start: step `from` is done (-1 skips it all).
  | { type: "lastStep"; from: number }
  | { type: "place"; tileId: number; buildingId: string }
  // Plan a building (or cancel the plan on that tile); "unplanAll" clears them all.
  | { type: "plan"; tileId: number; buildingId: string }
  | { type: "unplanAll" }
  | { type: "scout"; tileId?: number }
  | { type: "research"; nodeId: string }
  | { type: "resolveEvent"; choice: number }
  | { type: "skipTutorial" }
  | { type: "train"; kind?: "warrior" | "archer" | "rider" }
  | { type: "hireMercs" }
  | { type: "setEconomy"; system: EconomySystem }
  | { type: "setWage"; wage: Wage }
  | { type: "openPort"; kingdom: KingdomId }
  | { type: "assault"; kingdom: KingdomId; mode: "raid" | "conquer" }
  | { type: "assaultBattle"; placements: Placed[]; orders?: Order[] }
  | { type: "assaultAuto" }
  | { type: "assaultCancel" }
  | { type: "buildWarship" }
  | { type: "joinCouncil" }
  | { type: "leaveCouncil" }
  | { type: "councilVote"; yes: boolean }
  | { type: "hunt"; animal: string }
  | { type: "easterEgg"; id: EggId }
  | { type: "setPopLimit"; limit: number | null }
  | { type: "sendSettlers" }
  | { type: "showHint"; id: string }
  | { type: "dismissHint" }
  | { type: "demolish"; tileId: number }
  | { type: "devGrant" }
  | { type: "devArmy" }
  | { type: "devPeople" }
  | { type: "devFiresOut" }
  | { type: "devGrief" }
  | { type: "devNearlyBehind" }
  | { type: "dropPerson"; tileId: number | null }
  | { type: "devFogBack" }
  | { type: "devXp" }
  | { type: "devOres" }
  | { type: "devTired" }
  | { type: "devFullStores" }
  | { type: "seeTech"; ids: string[] }
  | { type: "devTireFields" }
  | { type: "restField"; tileId: number }
  | { type: "devConnections" }
  | { type: "launch"; project: string }
  | { type: "devTipping"; when: "soon" | "now" | "end" }
  | { type: "devTypeOne" }
  | { type: "devEnding"; kind: "ark" | "fallen" }
  // The final cutscene has played.
  | { type: "seenEnding" }
  // The name egg's card has been read.
  | { type: "seeNameEgg" }
  // The weapon ages: pay the armourers to hurry the next one; the new age's card is read.
  | { type: "fundArmourers" }
  | { type: "rushArmourers" }
  | { type: "seaOrder"; order: SeaOrder }
  | { type: "seaAuto" }
  | { type: "seeAge" }
  // Leader mode: send a villager to work at a building; strike a raider.
  | { type: "leaderAssign"; tileId: number; who: string }
  | { type: "leaderStrike" }
  | { type: "leaderGather"; tileId: number }
  // Multiplayer: gifts and raids between players.
  | { type: "trade"; get: "food" | "wood" | "stone" }
  | { type: "sell"; give: "food" | "wood" | "stone" }
  | { type: "mpGiftOut"; resources: Partial<Resources>; to: string }
  | { type: "mpGiftIn"; resources: Partial<Resources>; from: string }
  | { type: "mpRaidOut"; warriors: number; to: string }
  | { type: "mpRaidIn"; warriors: number; from: string; seat: number }
  | { type: "mpLoot"; resources: Partial<Resources>; from: string }
  | { type: "raidResponse"; choice: RaidResponse }
  // After beating raiders: burn their camp (go), or let them go.
  | { type: "strikeBack"; go: boolean }
  // Prisoners of war: ransom them, put them to work, or set them free.
  | { type: "pows"; choice: "ransom" | "work" | "free" }
  | { type: "declareWar"; kingdom: KingdomId }
  | { type: "garrison"; kingdom: KingdomId; change: 1 | -1 }
  | { type: "calmLand"; kingdom: KingdomId }
  | { type: "relieveSiege"; kingdom: KingdomId }
  | { type: "plotChoice"; choice: "warn" | "join" | "stay" | "answer" | "ignore" }
  | { type: "conspire"; id: string }
  | { type: "swayTroops" }
  | { type: "strikeCoup" }
  | { type: "coupSeen" }
  | { type: "askKing" }
  | { type: "buySiege" }
  | { type: "drillArmy" }
  | { type: "kingWords"; text: string; tone?: KingTone }
  | { type: "kingSentence"; kind: "cells" | "execute" | "swore" }
  | { type: "petition"; id: string; quality: number }
  | { type: "study"; id: string }
  | { type: "buyArms"; id: string }
  // A commanded battle: where the player put the army (the fight is played
  // out from that), or leave it to the warriors after all.
  | { type: "commandBattle"; placements: Placed[]; orders?: Order[] }
  | { type: "autoBattle" }
  | { type: "devRaidKind"; kind: RaidKind }
  | { type: "setKeeper"; tileId: number; on: boolean }
  | { type: "devMoment"; id?: string }
  | { type: "devStarve" }
  | { type: "famineRelief"; kind: FamineRelief }
  | { type: "devCollapse" }
  | { type: "caravan" }
  | { type: "repair"; tileId: number }
  | { type: "devWear" }
  | { type: "dismissCutscene" }
  | { type: "devCutscene"; id: string }
  | { type: "devDisaster"; kind: DisasterKind }
  | { type: "chooseLandmark"; kind: LandmarkId }
  | { type: "buildStage" }
  | { type: "gift"; kingdom: KingdomId }
  | { type: "treaty"; kingdom: KingdomId }
  | { type: "raidKingdom"; kingdom: KingdomId }
  | { type: "conquer"; kingdom: KingdomId }
  | { type: "clearArea"; tileId: number }
  | { type: "ship"; tileId?: number }
  // First contact with a people (an endless world), and searching old ruins.
  | { type: "contact"; choice: "gifts" | "stories" | "spears" | "ignore" }
  | { type: "ruins"; choice: "careful" | "dig" | "honour" }
  | { type: "harbour"; closed: boolean }
  | { type: "canoe"; tileId?: number }
  | { type: "crushRebels" }
  | { type: "meetDemands" }
  | { type: "devRebellion"; when: "soon" | "now" }
  | { type: "devLandmark" }
  | { type: "devPlague"; when: "soon" | "now" | "end" }
  | { type: "devClimate"; when: "soon" | "now" | "end" }
  | { type: "devCarbon"; by: number }
  | { type: "devShipBack" }
  | { type: "devMood"; kingdom: KingdomId; by: number }
  | { type: "devBeatLegion" }
  | { type: "devDrought"; when: "soon" | "now" | "end" }
  | { type: "devCaravanBack" }
  | { type: "devOutbreak" }
  | { type: "devRaid" }
  | { type: "devRomans" }
  | { type: "dismissDebrief" }
  | { type: "advanceEra" }
  | { type: "enterEra" }
  | { type: "devFinishEra" }
  | { type: "dismissLesson" }
  | { type: "devLesson"; id?: string }
  | { type: "setLogging"; tileId: number; mode: "clear" | "selective" }
  | { type: "plant"; tileId: number }
  | { type: "upgrade"; tileId: number }
  | { type: "improve"; tileId: number }
  | { type: "relight"; tileId: number }
  | { type: "devEra"; era: number }
  | { type: "devReveal" }
  | { type: "devEvent"; id: string }
  | { type: "devCutHills" }
  | { type: "devGoals" }
  | { type: "devSparks" }
  | { type: "devClearForest" }
  | { type: "endCoach" }
  | { type: "leaderDown" }
  // The chief out in a canoe (first person): sea seen for the first time, and dry land stepped onto.
  | { type: "chiefSees"; tiles: number[] }
  | { type: "chiefLands"; tile: number };

export interface NewGameOptions {
  dev?: boolean;
  // Start with the tutorial already done (multiplayer; the tutorial also has its own Skip).
  skipTutorial?: boolean;
  // Realistic time (a joke): when the real-time calendar starts (ms since 1970).
  realTimeFrom?: number;
  startEra?: number;
  nation?: string;
  // The name egg the last new game used (the same one again is cursed).
  lastNameEgg?: string | null;
  // Speedrun: a real-time timer, no tutorial, no Elder Ama, no secret names.
  speedrun?: boolean;
  // Leader mode: walk the island in first person.
  leader?: boolean;
  // Multiplayer: everyone in a room plays the same island (the room's seed).
  seed?: number;
  // "Build to Last": start in the Industrial era with three big problems.
  // "General": a war for a king. "Free": independence after the Middle Ages.
  mode?: "last" | "general" | "free";
  mp?: GameState["mp"];
}

export const DEFAULT_NATION = "The Emberfolk";

// Tidy a player-typed name: trimmed, single-spaced, at most 24 characters.
export function cleanNation(name: string | undefined) {
  const clean = (name ?? "").replace(/\s+/g, " ").trim().slice(0, 24);
  return clean || DEFAULT_NATION;
}

export function newGame(
  culture: CultureId,
  difficulty: DifficultyId,
  options: NewGameOptions = {},
): GameState {
  const seed = options.seed ?? Math.floor(Math.random() * 1e9);
  // A new endless world every game; multiplayer and Build to Last keep the
  // classic map, where everyone needs the same geography.
  const classic = !!(options.mp || options.mode);
  const made: { tiles: Tile[]; startTile: number; world?: GameState["world"] } = classic ? generateMap(seed) : generateWorld(seed);
  const { tiles, startTile, world } = made;
  // A name egg (not in multiplayer): blessed, or cursed if it was used last time too.
  const eggId = options.mp || options.speedrun ? null : nameEggOf(options.nation);
  const nameEgg = eggId ? { id: eggId, cursed: options.lastNameEgg === eggId } : undefined;
  const state: GameState = {
    version: SAVE_VERSION,
    phase: "playing",
    lostTo: null,
    seed,
    culture,
    difficulty,
    nation: cleanNation(options.nation),
    tiles,
    startTile,
    ...(world ? { world } : {}),
    era: 0,
    year: ERAS[0].startYear,
    tick: 0,
    speed: 1,
    resources: { food: 60, wood: 35, stone: 0, knowledge: 0, currency: 0 },
    population: 8,
    famineTicks: 0,
    unrestTicks: 0,
    collapseTicks: 0,
    strainTicks: 0,
    forestBaseline: 0,
    soldiers: 0,
    spearmen: 0,
    raid: null,
    nextRaidTick: 110,
    meters: { food: 60, shelter: 70, happiness: 60, literacy: 0, energy: 0, sustainability: 100 },
    modifiers: { sustainability: 0, happiness: 0 },
    researched: ["fire"],
    secretsFound: [],
    flags: { rocket: false, scouted: false },
    scoutsSent: 0,
    dev: Boolean(options.dev),
    ...(options.realTimeFrom ? { realTimeFrom: options.realTimeFrom } : {}),
    ...(options.mp ? { mp: options.mp } : {}),
    tutorialStep: 0,
    event: null,
    nextEventTick: 90,
    // Team cameos (easter eggs): their joke, newest first, after the opening line.
    log: [
      ...(nameEgg ? [nameEgg.cursed ? NAME_EGGS[nameEgg.id].curse : NAME_EGGS[nameEgg.id].blessing] : []),
      ...cameosFor(options.nation).map((m) => m.joke).reverse(),
      `${cleanNation(options.nation)} gather on the shores of ${world ? homeName(world.seed) : "Westmarch"}.`,
    ],
    ...(nameEgg ? { nameEgg } : {}),
    ...(options.speedrun && !options.dev && options.mode !== "general" && options.mode !== "free" ? { speedrun: { start: Date.now(), splits: [] } } : {}),
    ...(options.leader ? { leader: true } : {}),
  };
  state.forestBaseline = forestGrowthNearHome(state);
  // Elder Ama hands over what each tutorial step needs when it starts (see
  // advanceTutorial), so there's never a big pile; the reserve comes at the end.
  state.resources = tutorialBudget(state, [0]);
  state.resources.food += TUTORIAL_START_FOOD;
  const started = options.dev
    ? applyDevStart(state, options.startEra ?? 0)
    : options.mode === "last"
      ? applyLastStart(state)
      : options.mode === "general"
        ? applyGeneralStart(state)
        : options.mode === "free"
          ? applyFreeStart(state)
          : state;
  if (options.mode && !options.dev) return { ...started, meters: computeMeters(started) };
  if ((options.skipTutorial || options.speedrun) && !options.dev) return reducer({ ...started, meters: computeMeters(started) }, { type: "skipTutorial" });
  return { ...started, meters: computeMeters(started) };
}

// A town laid out in districts so it reads at a glance: homes and services
// in the middle with room between them, farms on a ring further out, and
// industry together on one side, away from the homes (where the wind takes
// the smoke). Buildings that fit nowhere are left out.
function layTown(state: GameState, town: string[]): GameState {
  let next = state;
  const home = state.tiles[state.startTile];
  const district = (id: string) => (["factory", "coalplant", "quarry", "woodcutter"].includes(id) ? "industry" : id === "farm" ? "farm" : "town");
  const ring: Record<string, [number, number]> = { town: [1, 2], farm: [2, 4], industry: [3, 4] };
  const side = Math.atan2(1, 1);
  const crowd = (t: Tile, tiles: Tile[]) => tiles.filter((n) => n.building && hexDistance(n, t) === 1).length;
  for (const id of town) {
    const def = BUILDINGS_BY_ID[id];
    if (!def) continue;
    const kind = district(id);
    const [near, far] = ring[kind];
    const score = (t: Tile) => {
      const d = hexDistance(t, home);
      const outside = d < near ? near - d : d > far ? d - far : 0;
      // Industry clusters to one side of the town; everything else keeps away from it.
      const angle = Math.atan2(t.z - home.z, t.x - home.x);
      const off = Math.abs(Math.atan2(Math.sin(angle - side), Math.cos(angle - side)));
      const lean = kind === "industry" ? off : kind === "farm" ? Math.max(0, 1.2 - off) : 0;
      // Homes and services want space around them; industry may sit close together.
      const room = kind === "industry" ? 0 : crowd(t, next.tiles) * 1.5;
      return outside * 3 + lean + room + d * 0.1;
    };
    // The town was already standing: it costs nothing to lay out.
    const free = { ...next, resources: { food: 1e9, wood: 1e9, stone: 1e9, knowledge: 1e9, currency: 1e9 } };
    const spot = next.tiles.filter((t) => t.revealed && !placementError(free, t, def)).sort((a, b) => score(a) - score(b))[0];
    if (spot) next = { ...next, tiles: next.tiles.map((t) => (t.id === spot.id ? { ...t, building: id } : t)) };
  }
  return next;
}

// "Build to Last": the Industrial era in LAST.startYear, with a small working
// town already standing (coal plant and smoky factory included), everything
// from the earlier eras learned, and three big problems to solve. No tutorial,
// no lessons, no raids: just the problems.
function applyLastStart(state: GameState): GameState {
  const researched = [...TREE.filter((n) => !n.comingSoon && !n.secret && n.era < 4).map((n) => n.id), ...LAST.known];
  const home = state.tiles[state.startTile];
  // The whole island is known: nothing to explore in this mode.
  for (const t of state.tiles) if (t.island === home.island || hexDistance(t, home) <= 6) t.revealed = true;
  let next: GameState = {
    ...devJumpToEra(state, 4),
    mode: "last",
    // Paused until the player has read the three problems (LastIntro).
    speed: 0,
    year: LAST.startYear,
    tutorialStep: TUTORIAL.length,
    researched: Array.from(new Set([...state.researched, ...researched])),
    resources: { ...LAST.resources },
    population: LAST.population,
    carbon: CARBON.start,
    nextRaidTick: Number.MAX_SAFE_INTEGER,
    lessonsSeen: LESSONS.map((l) => l.id),
    lastHeld: 0,
    // A calm start: nothing happens for a while, and nobody starts out sick.
    nextEventTick: LAST.calm,
    nextMomentTick: LAST.calm,
    calmUntil: LAST.calm,
    sick: 0,
    lastTrack: [],
    lastStep: 0,
    lastNews: HISTORY.filter((h) => h.year <= LAST.startYear).length,
    log: [`${state.nation ?? DEFAULT_NATION}, ${LAST.startYear}, the age of coal. Build your town, then make it last.`],
  };
  next = layTown(next, LAST.town);
  // The town was already here: its buildings and people are not "firsts" that
  // teach us anything new, so they pay no Knowledge.
  // The same for XP: the 60 people were already here, not born this game.
  return {
    ...next,
    milestones: milestonesReached(next).map(([id]) => id),
    seenTech: newResearch(next).map((n) => n.id),
    kingdoms: undefined,
    climate: undefined,
    tipping: undefined,
    stats: { ...(next.stats ?? emptyStats()), peakPopulation: Math.max(next.stats?.peakPopulation ?? 0, LAST.population) },
  };
}

// A mode that starts in a town that was already standing: the land around
// it known, every earlier advancement learned, no tutorial or lessons, and a
// short calm before anything happens.
function standingTown(state: GameState, era: number, year: number, extra: string[], town: string[], start: Partial<GameState>): GameState {
  const researched = [...TREE.filter((n) => !n.comingSoon && !n.secret && n.era < era).map((n) => n.id), ...extra];
  const home = state.tiles[state.startTile];
  for (const t of state.tiles) if (t.island === home.island || hexDistance(t, home) <= 6) t.revealed = true;
  const next = layTown(
    {
      ...devJumpToEra(state, era),
      // Paused until the player has read what the game is about (ModeIntro).
      speed: 0,
      year,
      tutorialStep: TUTORIAL.length,
      researched: Array.from(new Set([...state.researched, ...researched])),
      lessonsSeen: LESSONS.map((l) => l.id),
      plagueDone: true,
      nextEventTick: 220,
      nextMomentTick: 220,
      calmUntil: 220,
      sick: 0,
      ...start,
    },
    town,
  );
  return {
    ...next,
    milestones: milestonesReached(next).map(([id]) => id),
    seenTech: newResearch(next).map((n) => n.id),
    stats: { ...(next.stats ?? emptyStats()), peakPopulation: Math.max(next.stats?.peakPopulation ?? 0, next.population) },
  };
}

// General mode: a fortress town in the Middle Ages, a war chest, and a king
// with orders (GENERAL).
function applyGeneralStart(state: GameState): GameState {
  const king = GENERAL.kings[Math.abs(state.seed) % GENERAL.kings.length];
  // A General has the King's maps: no fog, the whole world is known.
  for (const t of state.tiles) t.revealed = true;
  return standingTown(state, 3, GENERAL.startYear, ["castles", "knights", "diplomacy", "navigation"], GENERAL.town, {
    mode: "general",
    resources: { ...GENERAL.resources },
    population: GENERAL.population,
    soldiers: GENERAL.soldiers,
    spearmen: GENERAL.soldiers,
    nextRaidTick: GENERAL.firstRaid,
    // The town keeps to its homes, so the General can think about the war
    // (lift the limit in the town's settings to grow).
    popLimit: GENERAL.popLimit,
    general: { king, favour: GENERAL.favour.start, order: 0, war: [], paidAt: 0, askedAt: -1e6, won: 0, lost: 0, raidsWon: 0, defended: 0, siege: 0, foughtAt: 0 },
    log: [`${GENERAL.startYear}. King ${king} has made you his General. Win his wars, and keep his favour.`],
  });
}

// Independence: a well-run city in FREE.startYear, free of the old Crown,
// which wants it back (FREE).
function applyFreeStart(state: GameState): GameState {
  const started = standingTown(state, 4, FREE.startYear, [], FREE.town, {
    mode: "free",
    resources: { ...FREE.resources },
    population: FREE.population,
    soldiers: FREE.soldiers,
    spearmen: FREE.soldiers,
    nextRaidTick: FREE.firstArmy,
    free: { beaten: 0, recognised: false, held: 0 },
    log: [`${FREE.startYear}. ${state.nation ?? DEFAULT_NATION} declare themselves free of the Crown. The Crown wants its colony back.`],
  });
  const kingdoms = started.kingdoms ? { ...started.kingdoms, [FREE.crown]: { ...started.kingdoms[FREE.crown], mood: FREE.crownMood } } : started.kingdoms;
  return { ...started, kingdoms };
}

// ---- General mode: the king's war ----

export type GeneralOrder = { id: (typeof GENERAL.orders)[number]["id"] | NonNullable<NonNullable<GameState["general"]>["mission"]>["kind"] | "explore"; title: string; text: string; reward: number; kingdom?: KingdomId };
// The King's order now: the set ones first, then without end, the nearest far
// realm still free (or, with none left, to wait for weapons that reach more).
export function generalOrder(state: GameState): GeneralOrder | null {
  const g = state.general;
  if (!g) return null;
  const set = GENERAL.orders[g.order];
  if (set) return set;
  if (g.mission) return missionOrder(state, g.mission);
  const free = (Object.keys(state.kingdoms ?? {}) as KingdomId[])
    .filter((id) => !state.kingdoms![id].conquered)
    .sort((a, b) => kingdomInfo(state, a).ring - kingdomInfo(state, b).ring || a.localeCompare(b, undefined, { numeric: true }));
  if (!free.length) return { id: "explore", title: "Find new lands", text: `"Every kingdom we know is mine. Push the armourers: bigger ships will find me more."`, reward: 120 };
  const target = free[0];
  const ring = kingdomInfo(state, target).ring;
  const name = kingdomName(state, target);
  return { id: "realm", title: `Conquer ${name}`, text: `"${capital(name)} must kneel to me next. Declare war and take them."`, reward: 200 + 80 * ring, kingdom: target };
}

// Whether the king's current order is done.
function orderDone(state: GameState): boolean {
  const g = state.general;
  const o = generalOrder(state);
  if (!g || !o) return false;
  switch (o.id) {
    case "army":
      return state.soldiers >= 20;
    case "fleet":
      return warshipsOf(state) >= 2;
    case "declare":
      return g.war.includes("steppe") || !!state.kingdoms?.steppe?.conquered;
    case "raid":
      return g.raidsWon >= 1;
    case "steppe":
      return !!state.kingdoms?.steppe?.conquered;
    case "defend":
      return g.defended >= 1;
    case "reach":
      return !!state.kingdoms?.reach?.conquered;
    case "realm":
      return !!(o.kingdom && state.kingdoms?.[o.kingdom]?.conquered);
    case "explore":
      return Object.values(state.kingdoms ?? {}).some((k) => !k.conquered);
    default:
      return !!g.mission && missionDone(state, g.mission);
  }
}

// The king hears how a battle went: his favour, and when we last fought.
type GeneralNews = "raidWon" | "raidLost" | "defended" | "defendLost" | "conquered" | "conquestLost";
// Orders done so far are paid and the next one given, at once (the game may be
// paused: a war declared and a raid won before the clock moves must count for
// the right orders).
function advanceOrders(state: GameState): GameState {
  let next = state;
  for (let i = 0; i < GENERAL.orders.length; i++) {
    const gen = next.general;
    if (!gen || next.finished || !orderDone(next)) return next;
    const o = generalOrder(next)!;
    // Each order counts its own battles.
    const marshal = o.id === "reach";
    // The reward: more when he is pleased with us (and if we talked him into more).
    const reward = orderReward(next);
    const g2 = {
      ...gen,
      order: gen.order + 1,
      favour: marshal ? 100 : clampFavour(gen.favour + tempered(next, GENERAL.favour.order)),
      raidsWon: 0,
      defended: 0,
      orderSince: next.tick,
      extended: false,
      orderBonus: undefined,
    };
    // The late game: his next mission (never the same kind twice running).
    if (g2.order >= GENERAL.orders.length) {
      const last = gen.mission?.kind ?? gen.lastMission;
      Object.assign(g2, { mission: pickMission({ ...next, general: g2 }, last), lastMission: last });
    }
    const after = { ...next, general: g2 };
    next = {
      ...after,
      resources: gain(next.resources, { currency: reward }),
      log: [
        marshal
          ? `The Eastern Reach has fallen. King ${gen.king} makes you his Lord Marshal and sends ${reward} ${coinName(next)}. But the world is wide: next, ${generalOrder(after)?.title.toLowerCase()}.`
          : `Order done: ${o.title}. King ${gen.king} sends ${reward} ${coinName(next)}. Next: ${generalOrder(after)?.title}.`,
        ...next.log,
      ].slice(0, 30),
    };
  }
  return next;
}

// How much stronger enemy armies come in General mode: each kingdom we have
// taken makes the rest arm harder (more so on harder games).
export function generalThreat(state: GameState): number {
  if (state.mode !== "general") return 1;
  const taken = Object.values(state.kingdoms ?? {}).filter((k) => k.conquered).length;
  return (1 + taken * kingMood(state).raidMore) * (1 + GENERAL.foes.grow * foeAge(state));
}

// ---- The enemy's armourers (General mode) ----
// The enemy kingdoms reach new weapon ages too, as time goes on: their
// armies grow, and each of their fighters fights harder.
export const foeAge = (state: GameState) => (state.mode === "general" ? (state.general?.foeAge ?? 0) : 0);
// How hard each of their fighters is in a battle (our side's is usBoost).
export function foeArms(state: GameState) {
  if (state.mode !== "general") return 1;
  const F = GENERAL.foes;
  return (F.start[state.difficulty] ?? F.start.normal) * (1 + F.perAge * foeAge(state));
}
// ...and on the battlefield (see GENERAL.foes.field).
export const foeField = (state: GameState, landing = false) =>
  state.mode === "general" ? foeArms(state) * ((landing ? GENERAL.foes.landing : GENERAL.foes.field)[state.difficulty] ?? 1) : 1;
// ---- What the armies carry into battle (General mode) ----
// Our shooters and engines, by our weapon age and war studies: crossbows
// (the first age, or the armoury's), muskets (gunpowder, or the age of
// muskets); cannon instead of trebuchets (gunpowder, or bombards).
export function ourArms(state: GameState): Arms | undefined {
  if (state.mode !== "general") return undefined;
  const age = weaponAge(state);
  const powder = studied(state, "gunpowder");
  return {
    shot: powder || age >= 5 ? "musket" : age >= 1 || state.general?.arms?.includes("crossbows") ? "crossbow" : "bow",
    guns: powder || age >= 3 ? "cannon" : "trebuchet",
    heavy: studied(state, "siegecraft") ? 1.5 : 1,
  };
}
// Theirs, by their own weapon age.
export function foeKit(state: GameState): Arms | undefined {
  if (state.mode !== "general") return undefined;
  const age = foeAge(state);
  return { shot: age >= 5 ? "musket" : age >= 1 ? "crossbow" : "bow", guns: age >= 3 ? "cannon" : "trebuchet" };
}
// Field guns that go with the army anywhere: one from the bombards (or
// gunpowder), two from field cannon, one more for gunpowder.
export function fieldGuns(state: GameState) {
  if (state.mode !== "general") return 0;
  const age = weaponAge(state);
  return Math.min(3, (age >= 6 ? 2 : age >= 3 ? 1 : 0) + (studied(state, "gunpowder") ? 1 : 0));
}
// Their engines: behind their walls once they have trebuchets, more later;
// a landing army brings guns once they have muskets.
export function foeEngines(state: GameState, landing: boolean) {
  if (state.mode !== "general") return 0;
  const age = foeAge(state);
  return landing ? (age >= 8 ? 2 : age >= 5 ? 1 : 0) : age >= 2 ? Math.min(3, 1 + Math.floor((age - 2) / 2)) : 0;
}

// Enemy fighters killed (General mode keeps count, for the end).
export function slew(state: GameState, n: number): GameState {
  const g = state.general;
  if (!g || state.mode !== "general" || !(n > 0)) return state;
  return { ...state, general: { ...g, killed: (g.killed ?? 0) + Math.round(n) } };
}
// Their armourers at work, a tick at a time: quicker while they are far
// behind ours, and never more than a little ahead.
function updateFoes(state: GameState, gen: NonNullable<GameState["general"]>): { gen: NonNullable<GameState["general"]>; log: string[] } {
  const F = GENERAL.foes;
  const ours = weaponAge(state);
  // Older saves: they start an age behind ours.
  const age = gen.foeAge ?? Math.max(0, ours - 1);
  const most = ours + (F.ahead[state.difficulty] ?? 1);
  if (age >= most) return { gen: gen.foeAge === undefined ? { ...gen, foeAge: age, foeWork: 0 } : gen, log: [] };
  const work = (gen.foeWork ?? 0) + (ours - age >= F.behind ? 2 : 1);
  if (work < (F.every[state.difficulty] ?? F.every.normal)) return { gen: { ...gen, foeAge: age, foeWork: work }, log: [] };
  const next = age + 1;
  return {
    gen: { ...gen, foeAge: next, foeWork: 0 },
    log: [`Our spies report: the enemy kingdoms now fight with ${weaponAgeName(next).toLowerCase()}. Their armies are stronger than before${next > ours ? ", and better armed than ours" : ""}.`],
  };
}

// What the current order pays when done: its reward, by how pleased the King
// is with us, plus what we talked him into.
export function orderReward(state: GameState): number {
  const o = generalOrder(state);
  const g = state.general;
  if (!o || !g) return 0;
  const times = GENERAL.rewardFor.find((r) => g.favour >= r.from)?.times ?? 1;
  return Math.round(o.reward * times * (1 + (g.orderBonus ?? 0)));
}
// How long we have for the current order (ticks), and how long is left
// (null: no deadline, as for finding new lands).
export function orderDue(state: GameState): number {
  const g = state.general;
  const L = GENERAL.late;
  return Math.max(L.least, Math.round(GENERAL.deadline * kingMood(state).deadline * Math.pow(L.again, g?.late ?? 0)));
}
export function orderDueIn(state: GameState): number | null {
  const g = state.general;
  const o = generalOrder(state);
  if (!g || !o || o.id === "explore" || state.mode !== "general") return null;
  return Math.max(0, (g.orderSince ?? state.tick) + orderDue(state) - state.tick);
}

const LOSS_WORDS: Partial<Record<GeneralNews, [string, string]>> = {
  raidLost: ["The General's raid was beaten back", "Beaten back? My soldiers bleed and you bring me nothing!"],
  defendLost: ["Enemy raiders beat the General's army at home and took coin from the war chest", "They walked into my land and robbed my war chest. Where were you, General?"],
  conquestLost: ["The General's invasion of an enemy kingdom failed", "A whole invasion, wasted! Do you know what that army cost me?"],
};

function generalHears(before: GameState, news: GeneralNews): GameState {
  // Orders already done are settled first, so this battle counts for the next.
  const state = before.general ? advanceOrders(before) : before;
  const g = state.general;
  if (!g || state.finished) return state;
  const F = GENERAL.favour;
  const said = { raidWon: F.won, raidLost: F.lost, defended: F.defended, defendLost: F.defendLost, conquered: F.conquered, conquestLost: F.conquestLost }[news];
  // Royal heralds sing our victories at court.
  const change = said > 0 && studied(state, "heralds") ? said * 1.5 : said;
  const won = news === "raidWon" || news === "defended" || news === "conquered";
  // A defeat: he lets us know, on screen, in his own words.
  const loss = LOSS_WORDS[news];
  const gen = loss ? rebuke(state, g, change, loss[0], loss[1]) : { ...g, favour: clampFavour(g.favour + tempered(state, change)) };
  // On harder games, the kingdoms gang up: take one, and the next unfriendly
  // one (no treaty) declares war on us.
  let joined: KingdomId | undefined;
  if (news === "conquered" && kingMood(state).raidMore >= 0.08) {
    joined = (Object.keys(state.kingdoms ?? {}) as KingdomId[])
      .filter((id) => {
        const k = state.kingdoms![id];
        return !k.conquered && !k.treaty && !gen.war.includes(id) && k.mood < DIPLOMACY.hostile + 25;
      })
      .sort((a, b) => kingdomInfo(state, a).ring - kingdomInfo(state, b).ring || a.localeCompare(b, undefined, { numeric: true }))[0];
  }
  return {
    ...state,
    ...(joined ? { log: [`Afraid they are next, ${kingdomName(state, joined)} declares war on us!`, ...state.log].slice(0, 30) } : {}),
    general: {
      ...gen,
      won: g.won + (won ? 1 : 0),
      lost: g.lost + (won ? 0 : 1),
      raidsWon: g.raidsWon + (news === "raidWon" ? 1 : 0),
      defended: g.defended + (news === "defended" ? 1 : 0),
      foughtAt: state.tick,
      drill: Math.min(100, (g.drill ?? 0) + (won ? GENERAL.drill.won * drillTeach(state) : 0)),
      war: joined ? [...gen.war, joined] : gen.war,
    },
  };
}

// The era's money, in a sentence ("florins").
export const coinName = (state: GameState) => ERAS[state.era].currency.toLowerCase();
// What the king pays us now, by his favour.
// Displeased, he pays half; furious, nothing at all.
// How hard he is (difficulty) and our title at court change it too.
export const kingsPay = (favour: number, state?: GameState) =>
  favour < GENERAL.temper.nothing
    ? 0
    : Math.round(
        (GENERAL.pay.base + GENERAL.pay.perFavour * favour) *
          (favour < GENERAL.temper.stingy ? 0.5 : 1) *
          (state ? kingMood(state).pay * (1 + GENERAL.titlePay * (state.general?.title ?? 0)) : 1),
      );
// What he would give if we asked now (0: he says no), and why not.
export function askKingError(state: GameState): string | null {
  const g = state.general;
  if (!g) return "Not now";
  if (state.tick < g.askedAt + GENERAL.ask.every) return "He will not hear of money again so soon";
  if (g.favour < 25) return "He is too displeased with you to give more";
  return null;
}
export const kingsGrant = (state: GameState) => Math.round(Math.min(GENERAL.ask.most, (state.general?.favour ?? 0) * 2.2));

export const siegeCost = (state: GameState) => warCost(state, GENERAL.siege.cost);
export function siegeError(state: GameState): string | null {
  if (!state.general) return "Not now";
  if (state.general.siege >= siegeMost(state)) return `We have ${siegeMost(state)} already`;
  if (!canAfford(state, siegeCost(state))) return "Not enough to pay for it";
  return null;
}
// How much stronger siege engines make a conquest.
export const siegeBoost = (state: GameState) => 1 + (state.general?.siege ?? 0) * GENERAL.siege.boost * (studied(state, "siegecraft") ? 1.5 : 1);
export const siegeMost = (state: GameState) => (studied(state, "siegecraft") ? 6 : GENERAL.siege.most);

// The army's drill: its rank (0: Recruits ... 4: Elite) and name.
export const drillRank = (state: GameState) => Math.min(GENERAL.drill.ranks.length - 1, Math.floor((state.general?.drill ?? 0) / GENERAL.drill.per));
export const drillName = (state: GameState) => GENERAL.drill.ranks[drillRank(state)];
export const drillCost = (state: GameState) => ({ currency: GENERAL.drill.cost.base + GENERAL.drill.cost.perSoldier * state.soldiers });
export function drillError(state: GameState): string | null {
  const g = state.general;
  if (!g) return "Not now";
  if (!state.soldiers) return "We have no soldiers to drill";
  if ((g.drill ?? 0) >= 100) return "They are as good as soldiers get";
  if (state.tick < (g.drilledAt ?? -1e6) + GENERAL.drill.every) return "They are still sore from the last drill";
  if (!canAfford(state, drillCost(state))) return "Not enough to pay for it";
  return null;
}
export const armoury = (id: string) => GENERAL.armoury.find((a) => a.id === id);
export function armsError(state: GameState, id: string): string | null {
  const g = state.general;
  const a = armoury(id);
  if (!g || !a) return "Not now";
  if (g.arms?.includes(id)) return "The army has it";
  if (!countBuildings(state).smithy) return "Needs a Smithy";
  if (a.needs && !g.arms?.includes(a.needs)) return `Needs ${armoury(a.needs)?.name ?? a.needs} first`;
  if (!canAfford(state, warCost(state, a.cost))) return "Not enough to pay for it";
  return null;
}
// How much stronger (1: as usual) and how much steadier (1: as usual; less:
// harder to break) drill and the armoury make our army. General mode only.
export function generalStrength(state: GameState) {
  const g = state.general;
  if (!g || state.mode !== "general") return 1;
  const arms = (g.arms ?? []).reduce((m, id) => m + (armoury(id)?.strength ?? 0), 0);
  const learnt = (studied(state, "tactics") ? 0.1 : 0) + (studied(state, "gunpowder") ? 0.25 : 0);
  return (1 + drillRank(state) * GENERAL.drill.strength) * (1 + arms) * (1 + learnt);
}
export function generalNerve(state: GameState) {
  const g = state.general;
  if (!g || state.mode !== "general") return 1;
  const arms = (g.arms ?? []).reduce((m, id) => m + (armoury(id)?.nerve ?? 0), 0);
  return Math.max(0.45, (1 - drillRank(state) * GENERAL.drill.nerve) * (1 - arms));
}
// Soldiers who walk off: every kind loses its share.
function loseSoldiers(state: GameState, gone: number): GameState {
  const left = Math.max(0, state.soldiers - gone);
  const f = state.soldiers ? left / state.soldiers : 0;
  return { ...state, soldiers: left, spearmen: Math.round(spearmenOf(state) * f), archers: Math.round(archersOf(state) * f), riders: Math.round(ridersOf(state) * f) };
}
// What the soldiers' wages come to each payday.
export const upkeepOf = (state: GameState) =>
  state.mode === "general" ? Math.round(state.soldiers * GENERAL.upkeep.perSoldier * kingMood(state).wages * (studied(state, "supply") ? 0.6 : 1)) : 0;

// General mode's war studies.
export const studied = (state: GameState, id: string) => state.mode === "general" && !!state.general?.studied?.includes(id);
export const warStudy = (id: string) => GENERAL.studies.find((x) => x.id === id);
export function studyError(state: GameState, id: string): string | null {
  const g = state.general;
  const x = warStudy(id);
  if (!g || !x) return "Not now";
  if (g.studied?.includes(id)) return "Done";
  if (x.needs && !g.studied?.includes(x.needs)) return `Needs ${warStudy(x.needs)?.name ?? x.needs} first`;
  if (state.resources.currency < x.cost) return "Not enough to pay for it";
  return null;
}
// How much more drill teaches (Drillmasters).
const drillTeach = (state: GameState) => (studied(state, "drillmasters") ? 1.5 : 1);

export function declareWarError(state: GameState, kingdom: KingdomId): string | null {
  const g = state.general;
  const k = state.kingdoms?.[kingdom];
  if (!g || !k) return "Not now";
  if (k.conquered) return "It is ours already";
  if (g.war.includes(kingdom)) return "We are already at war with them";
  return null;
}

function updateGeneral(state: GameState): GameState {
  const g = state.general;
  if (state.mode !== "general" || !g || state.phase !== "playing" || state.finished || state.debrief) return state;
  const plotted = updateConspiracy(state);
  if (plotted.phase !== "playing" || !plotted.general) return plotted;
  let next = plotted;
  let gen = plotted.general;
  const log: string[] = [];
  // At war, they stay hostile until one of us wins.
  if (gen.war.length && next.kingdoms) {
    const kingdoms = { ...next.kingdoms };
    for (const id of gen.war) if (kingdoms[id] && !kingdoms[id].conquered && kingdoms[id].mood > DIPLOMACY.hostile - 20) kingdoms[id] = { ...kingdoms[id], mood: DIPLOMACY.hostile - 20, treaty: false };
    next = { ...next, kingdoms };
  }
  // Enemy kingdoms band together against us, and keep their oaths.
  if (next.kingdoms) {
    const pacts = swearPacts(next, gen);
    next = pacts.state;
    gen = pacts.gen;
    log.push(...pacts.log);
  }
  // Their armourers.
  {
    const foes = updateFoes(next, gen);
    gen = foes.gen;
    log.push(...foes.log);
  }
  // Payday.
  if (next.tick >= gen.paidAt + GENERAL.payday) {
    const pay = gen.favour > 0 ? kingsPay(gen.favour, next) : 0;
    gen = { ...gen, paidAt: next.tick };
    next = { ...next, resources: gain(next.resources, { currency: pay }) };
    log.push(
      pay === 0
        ? `King ${gen.king} sends nothing for the war this time. "Not one more coin until you win me something."`
        : `King ${gen.king} sends ${pay} ${coinName(next)} for the war${gen.favour >= 70 ? ", with his thanks" : gen.favour < GENERAL.temper.stingy ? ", half what he used to, and a cold letter" : ""}.`,
    );
    // The soldiers' wages. Short of coin, they lose heart, and some walk off.
    const wages = upkeepOf(next);
    if (wages > 0) {
      const purse = Math.floor(next.resources.currency);
      if (purse >= wages) {
        next = { ...next, resources: spend(next.resources, { currency: wages }) };
        log.push(`Wages for ${next.soldiers} soldiers: ${wages} ${coinName(next)}.`);
      } else {
        const gone = Math.max(1, Math.round(next.soldiers * GENERAL.upkeep.desert));
        gen = rebuke(next, { ...gen, drill: Math.max(0, (gen.drill ?? 0) - GENERAL.upkeep.unpaidDrill) }, -3, `The General could not pay the soldiers, and ${gone} deserted`, "My soldiers, deserting for want of pay? You were given gold, General. Where did it go?");
        next = loseSoldiers({ ...next, resources: { ...next.resources, currency: 0 } }, gone);
        log.push(`We could not pay the soldiers in full. ${gone} desert, and the rest grumble.`);
      }
    }
    // A demanding King: his treasurer takes his share of a full war chest.
    const keep = GENERAL.titheOver;
    const tithe = Math.floor(Math.max(0, next.resources.currency - keep) * kingMood(next).tithe);
    if (tithe > 0) {
      next = { ...next, resources: spend(next.resources, { currency: tithe }) };
      log.push(`King ${gen.king}'s treasurer takes the crown's share of the war chest: ${tithe} ${coinName(next)}.`);
    }
  }
  // Sitting idle drains his patience (sooner and faster on harder games).
  const mood = kingMood(next);
  if (next.tick > gen.foughtAt + GENERAL.idle.after / mood.anger) {
    const before = gen.favour;
    gen = { ...gen, favour: Math.max(0, gen.favour - GENERAL.idle.drain * mood.anger) };
    if (Math.floor(before / 10) !== Math.floor(gen.favour / 10)) {
      log.push(`King ${gen.king} grows impatient: "Where are my victories, General?"`);
      gen = rebuke(next, gen, 0, "The General has not fought a battle for a long time", "Where are my victories, General? My enemies sleep soundly while you sit in camp.");
    }
  }
  // His orders come with a deadline: late, and he is angry, and the next is due sooner.
  if (gen.orderSince === undefined) gen = { ...gen, orderSince: next.tick };
  else {
    const left = orderDueIn({ ...next, general: gen });
    const o = generalOrder(next);
    if (left === 0 && o) {
      gen = rebuke(next, { ...gen, late: (gen.late ?? 0) + 1, orderSince: next.tick, extended: false }, GENERAL.late.favour, `The General missed your deadline for the order "${o.title}"`, `"${o.title}" is still not done? You try my patience, General. You have less time now.`);
      log.push(`You missed King ${gen.king}'s deadline: "${o.title}". He is angry, and gives you less time now.`);
    }
  }
  next = { ...next, general: gen, log: log.length ? [...log.reverse(), ...next.log].slice(0, 30) : next.log };
  // His orders, one after another.
  next = advanceOrders(updateLate(next));
  if (next.finished) return next;
  gen = next.general!;
  // Close to the end of his patience, he says so (once, until it recovers).
  if (gen.favour < GENERAL.temper.threat && !gen.threatened && gen.favour > 0) {
    next = { ...next, general: { ...gen, threatened: true }, log: [`King ${gen.king} speaks of the dungeon, and of the headsman. Win him a battle, fast, and mind your words.`, ...next.log].slice(0, 30) };
  } else if (gen.threatened && gen.favour >= GENERAL.temper.threat + 10) next = { ...next, general: { ...gen, threatened: false } };
  gen = next.general!;
  // Out of all patience: the cells (the third time, for good).
  if (gen.favour <= 0) {
    const cellsWhy = `King ${gen.king} has lost all patience with you.`;
    const jail = jailed(next, cellsWhy);
    if (jail.phase !== "playing" || !jail.general) return jail;
    return { ...jail, general: rebuke(jail, jail.general, 0, "You lost all patience with the General and threw them in the cells for a while", "Guards! Take the General to the cells. Perhaps a few days in the dark will teach some respect.") };
  }
  return next;
}

// ---- Enemy alliances (General mode) ----

// The kingdom sworn to stand with this one against us (still free), if any.
// The empire this kingdom bows to (still free), if any.
export function overlordOf(state: GameState, id: KingdomId): KingdomId | undefined {
  const lord = state.kingdoms?.[id]?.vassalOf;
  const k = lord ? state.kingdoms?.[lord] : undefined;
  return lord && k && !k.conquered && !state.kingdoms![id]?.conquered ? lord : undefined;
}
export function pactOf(state: GameState, id: KingdomId): KingdomId | undefined {
  const other = state.kingdoms?.[id]?.pact;
  const k = other ? state.kingdoms?.[other] : undefined;
  return other && k && !k.conquered && !state.kingdoms![id]?.conquered ? other : undefined;
}

// Now and then two unfriendly kingdoms swear an alliance against us; an
// alliance whose other half has fallen is over; and when we are at war with
// one, its ally keeps its oath and declares war on us too.
function swearPacts(state: GameState, g: General): { state: GameState; gen: General; log: string[] } {
  const log: string[] = [];
  const kingdoms = { ...state.kingdoms! };
  const ids = Object.keys(kingdoms) as KingdomId[];
  let gen = g;
  for (const id of ids) {
    const other = kingdoms[id].pact;
    if (other && (kingdoms[id].conquered || !kingdoms[other] || kingdoms[other].conquered || kingdoms[id].treaty)) kingdoms[id] = { ...kingdoms[id], pact: undefined };
    const lord = kingdoms[id].vassalOf;
    if (lord && (!kingdoms[lord] || kingdoms[lord].conquered)) kingdoms[id] = { ...kingdoms[id], vassalOf: undefined };
  }
  if (state.tick >= (gen.pactAt ?? PACTS.first)) {
    gen = { ...gen, pactAt: state.tick + Math.round(PACTS.every * kingMood(state).raidGap) };
    const rand = mulberry32(state.seed + state.tick * 17);
    const free = ids
      .filter((id) => !kingdoms[id].conquered && !kingdoms[id].treaty && !kingdoms[id].pact && kingdoms[id].mood < DIPLOMACY.friendly)
      .sort((a, b) => kingdomInfo(state, a).ring - kingdomInfo(state, b).ring || a.localeCompare(b, undefined, { numeric: true }));
    if (free.length >= 2) {
      const a = free[Math.floor(rand() * Math.min(3, free.length))];
      const rest = free.filter((id) => id !== a);
      const b = rest[Math.floor(rand() * Math.min(3, rest.length))];
      kingdoms[a] = { ...kingdoms[a], pact: b };
      kingdoms[b] = { ...kingdoms[b], pact: a };
      log.push(`${capital(kingdomName(state, a))} and ${kingdomName(state, b)} swear an alliance against us: war with one is war with both, and each sends men to help the other.`);
    }
  }
  for (const id of gen.war) {
    const other = kingdoms[id]?.pact;
    if (!other || kingdoms[id].conquered || kingdoms[other]?.conquered || gen.war.includes(other)) continue;
    gen = { ...gen, war: [...gen.war, other] };
    kingdoms[other] = { ...kingdoms[other], treaty: false, port: false, mood: Math.min(kingdoms[other].mood, DIPLOMACY.hostile - 20) };
    log.push(`${capital(kingdomName(state, other))} keeps its oath to ${kingdomName(state, id)} and declares war on us!`);
  }
  // An empire fights for the lands that bow to it.
  for (const id of gen.war) {
    const lord = kingdoms[id]?.vassalOf;
    if (!lord || kingdoms[id].conquered || !kingdoms[lord] || kingdoms[lord].conquered || gen.war.includes(lord)) continue;
    gen = { ...gen, war: [...gen.war, lord] };
    kingdoms[lord] = { ...kingdoms[lord], treaty: false, port: false, mood: Math.min(kingdoms[lord].mood, DIPLOMACY.hostile - 20) };
    log.push(`${capital(kingdomName(state, lord))} goes to war for ${kingdomName(state, id)}, which bows to it!`);
  }
  return { state: { ...state, kingdoms }, gen, log };
}

// ---- The late game (General mode): once the King's set orders are done ----

export type MissionKind = NonNullable<General["mission"]>["kind"];
type Mission = NonNullable<General["mission"]>;
export const lateGame = (state: GameState) => state.mode === "general" && !!state.general && state.general.order >= GENERAL.orders.length;
const freeIds = (state: GameState) => (Object.keys(state.kingdoms ?? {}) as KingdomId[]).filter((id) => !state.kingdoms![id].conquered);
const ourLands = (state: GameState) => (Object.keys(state.kingdoms ?? {}) as KingdomId[]).filter((id) => state.kingdoms![id].conquered);
const byRing = (state: GameState) => (a: KingdomId, b: KingdomId) => kingdomInfo(state, a).ring - kingdomInfo(state, b).ring || a.localeCompare(b, undefined, { numeric: true });
const nameOf = (state: GameState, id: KingdomId) => capital(kingdomName(state, id));
export const dukeOf = (n: number) => LATE.dukes[n % LATE.dukes.length];

// What the King asks for now: the nearest free kingdom to conquer, or one of
// the other kinds of mission, never the same kind twice running.
function pickMission(state: GameState, last?: string): Mission | undefined {
  const g = state.general!;
  const rand = mulberry32(state.seed + state.tick * 29 + g.order * 7);
  const free = freeIds(state).sort(byRing(state));
  const war = free.filter((id) => g.war.includes(id));
  const calm = free.filter((id) => !g.war.includes(id) && !state.kingdoms![id].treaty && state.kingdoms![id].mood > DIPLOMACY.hostile && id !== g.rival);
  const options: { m: Mission; w: number }[] = [];
  const target = free.find((id) => !state.kingdoms![id].treaty) ?? free[0];
  if (target) options.push({ m: { kind: "realm", kingdom: target, base: 0, need: 1 }, w: 3 });
  if (war.length) options.push({ m: { kind: "hold", base: g.defended, need: 2 }, w: 2 });
  if (war.length) options.push({ m: { kind: "raids", base: g.raidsWon, need: 2 }, w: 2 });
  if (warshipsOf(state) >= 2 && war.length) options.push({ m: { kind: "sea", base: g.sunk ?? 0, need: 3 + Math.floor(state.era / 2) }, w: 2 });
  if (war.length) options.push({ m: { kind: "rescue", kingdom: war[Math.floor(rand() * war.length)], base: 0, need: 1 }, w: 2 });
  if (calm.length && state.researched.includes("diplomacy") && free.length >= 3) options.push({ m: { kind: "treaty", kingdom: calm[0], base: 0, need: 1 }, w: 1.5 });
  const fresh = options.filter((o) => o.m.kind !== last);
  const pool = fresh.length ? fresh : options;
  if (!pool.length) return undefined;
  let r = rand() * pool.reduce((s, o) => s + o.w, 0);
  for (const o of pool) if ((r -= o.w) <= 0) return o.m;
  return pool[pool.length - 1].m;
}

function missionOrder(state: GameState, m: Mission): GeneralOrder {
  const name = m.kingdom ? kingdomName(state, m.kingdom) : "";
  const g = state.general!;
  const done = m.kind === "hold" ? g.defended - m.base : m.kind === "raids" ? g.raidsWon - m.base : m.kind === "sea" ? (g.sunk ?? 0) - m.base : 0;
  const count = m.need > 1 ? ` (${Math.max(0, Math.min(m.need, done))}/${m.need})` : "";
  const ring = m.kingdom ? kingdomInfo(state, m.kingdom).ring : 1;
  const rival = g.rival ? kingdomName(state, g.rival) : "the enemy";
  const reward = m.kind === "realm" ? 200 + 80 * ring : LATE.rewards[m.kind] ?? 200;
  switch (m.kind) {
    case "realm":
      return { id: "realm", title: `Conquer ${name}`, text: `"${capital(name)} must kneel to me next. Declare war and take them."`, reward, kingdom: m.kingdom };
    case "hold":
      return { id: "hold", title: `Beat back ${m.need} landings${count}`, text: `"They will come for my shores now. Throw ${m.need} of their landings back into the sea."`, reward };
    case "raids":
      return { id: "raids", title: `Win ${m.need} raids${count}`, text: `"Bleed them, General. Burn their stores and bring me their gold: win me ${m.need} raids."`, reward };
    case "sea":
      return { id: "sea", title: `Sink ${m.need} enemy ships${count}`, text: `"Their fleets laugh at me from the water. Send ${m.need} of their ships to the bottom."`, reward };
    case "rescue":
      return { id: "rescue", title: `Rescue my envoys from ${name}`, text: `"${capital(name)} holds my envoys in chains. Raid them and bring my people home."`, reward, kingdom: m.kingdom };
    case "treaty":
      return { id: "treaty", title: `Make peace with ${name}`, text: `"I cannot fight the whole world at once. Win ${name} over with gifts and sign a treaty."`, reward, kingdom: m.kingdom };
    case "rebels":
      return m.retake
        ? { id: "rebels", title: `Take back ${name}`, text: `"${capital(rival)} has taken ${name} from me! Take it back, General, before the rest of the world thinks me weak."`, reward, kingdom: m.kingdom }
        : { id: "rebels", title: `Crush the rebels in ${name}`, text: `"${capital(name)} has risen against me! Take it back, and make an example of them."`, reward, kingdom: m.kingdom };
    case "relieve":
      return { id: "relieve", title: `Break the siege of ${name}`, text: `"${capital(rival)} besieges my lands in ${name}! March, and relieve them before they fall."`, reward, kingdom: m.kingdom };
  }
}

function missionDone(state: GameState, m: Mission): boolean {
  const g = state.general!;
  const k = m.kingdom ? state.kingdoms?.[m.kingdom] : undefined;
  switch (m.kind) {
    case "realm":
    case "rebels":
      return !!k?.conquered;
    case "hold":
      return g.defended - m.base >= m.need;
    case "raids":
      return g.raidsWon - m.base >= m.need;
    case "sea":
      return (g.sunk ?? 0) - m.base >= m.need;
    case "rescue":
      return !!m.done || !!k?.conquered;
    case "treaty":
      return !!k?.treaty;
    case "relieve":
      return !!k?.conquered && !k.siege;
  }
}

// A mission that can no longer be done (the kingdom now at war with us,
// or the land fallen): the King thinks again.
function missionVoid(state: GameState, m: Mission): boolean {
  const g = state.general!;
  const k = m.kingdom ? state.kingdoms?.[m.kingdom] : undefined;
  if (m.kingdom && !k) return true;
  if (m.kind === "treaty") return g.war.includes(m.kingdom!) || !!k?.conquered;
  if (m.kind === "rescue") return !g.war.includes(m.kingdom!) && !k?.conquered;
  if (m.kind === "relieve") return !k?.conquered;
  if (m.kind === "hold" || m.kind === "raids") return !g.war.some((id) => !state.kingdoms?.[id]?.conquered);
  return false;
}

// An urgent mission (rebels, a siege): set aside whatever he asked before.
function urgent(state: GameState, gen: General, m: Mission): General {
  return { ...gen, mission: m, orderSince: state.tick, extended: false, orderBonus: undefined, lastMission: gen.mission?.kind ?? gen.lastMission };
}

// Unrest in a conquered land, per tick: up with time (the more lands we
// hold, the faster), down with soldiers posted there.
export function unrestRate(state: GameState, id: KingdomId) {
  const U = LATE.unrest;
  const lands = ourLands(state).length;
  return U.rate * (1 + U.perLand * Math.max(0, lands - 1)) * (U.diff[state.difficulty] ?? 1) - U.perGuard * (state.kingdoms?.[id]?.garrison ?? 0);
}
export const garrisoned = (state: GameState) => Object.values(state.kingdoms ?? {}).reduce((s, k) => s + (k.conquered ? (k.garrison ?? 0) : 0), 0);
export function garrisonError(state: GameState, id: KingdomId, change: 1 | -1): string | null {
  const k = state.kingdoms?.[id];
  if (!k?.conquered || !lateGame(state)) return "Not now";
  if (state.raid || state.legion || state.assault) return "Not during a battle";
  if (change > 0 && state.soldiers < LATE.unrest.step + 5) return "Not enough soldiers to spare";
  if (change < 0 && (k.garrison ?? 0) < LATE.unrest.step) return "No soldiers there";
  return null;
}
export const calmCost = (state: GameState) => LATE.unrest.calmCost + LATE.unrest.calmPerEra * state.era;
export function calmError(state: GameState, id: KingdomId): string | null {
  const k = state.kingdoms?.[id];
  if (!k?.conquered || !lateGame(state)) return "Not now";
  if ((k.unrest ?? 0) < 10) return "They are quiet";
  if (state.resources.currency < calmCost(state)) return "Not enough to pay for it";
  return null;
}
// A siege of one of our lands: relieved by our army, in one battle.
export function relieveError(state: GameState, id: KingdomId): string | null {
  const k = state.kingdoms?.[id];
  if (!k?.siege) return "No siege there";
  if (state.raid || state.legion) return "We are under attack ourselves";
  if (state.assault) return "Our warriors are already at sea";
  if (recoveringFor(state) > 0) return `Our warriors are still recovering (${Math.ceil(recoveringFor(state) * tickSeconds(state))} s)`;
  if (state.soldiers < CONQUEST.minWarriors) return `Need at least ${CONQUEST.minWarriors} warriors`;
  return null;
}
export function relieveOdds(state: GameState, id: KingdomId) {
  const s = state.kingdoms?.[id]?.siege;
  const strength = conquestStrength(state);
  if (!s || !strength) return 0;
  const need = (s.force * LATE.rival.relieve * DIFFICULTIES[state.difficulty].raiders) / strength;
  return Math.max(0, Math.min(1, (1.25 - need) / 0.5));
}
export const plotChoiceError = (state: GameState, choice: string) => {
  const g = state.general;
  if (!g) return "Not now";
  if (choice === "answer") return !g.accused ? "Not now" : state.resources.currency < answerCost(state) ? "Not enough to pay for it" : null;
  if (choice === "ignore") return g.accused ? null : "Not now";
  return g.plot ? null : "Not now";
};
export const answerCost = (state: GameState) => LATE.plot.answer + LATE.plot.answerPerEra * state.era;
// What holds the army back for now (a storm, fever, the King's summons).
export const haltOf = (state: GameState) => (state.general?.halt && state.tick < state.general.halt.until ? state.general.halt : undefined);

// A new King on the throne (a coup): how he feels about us, and he starts
// with none of the old one's grudges.
function newKing(gen: General, duke: number, favour: number): General {
  return { ...gen, king: dukeOf(duke).king, favour, rudeRun: 0, sweet: 0, kindWords: 0, threatened: false, petitioned: {}, told: gen.won, cells: gen.cells };
}

function freshDuke(gen: General, rand: () => number): number {
  const used = gen.dukesUsed ?? [];
  const left = LATE.dukes.map((_, i) => i).filter((i) => !used.includes(i) && LATE.dukes[i].king !== gen.king);
  return left.length ? left[Math.floor(rand() * left.length)] : Math.floor(rand() * LATE.dukes.length);
}

// Everything the late game brings, each tick: missions, unrest and
// rebellions, the rival empire and its sieges, plots at court, coups
// abroad, and storms, fevers and summons that hold the army back.
function updateLate(state: GameState): GameState {
  if (!lateGame(state) || !state.kingdoms) return state;
  let gen = state.general!;
  let next = state;
  const log: string[] = [];
  const t = state.tick;
  const rand = mulberry32(state.seed + t * 41);
  if (gen.lateAt === undefined) {
    gen = { ...gen, lateAt: t, rivalAt: t + LATE.rival.first, plotAt: t + LATE.plot.first, coupAt: t + LATE.coupAbroad.first, eventAt: t + LATE.events.first };
    log.push(`The King's first war is won, but holding an empire is harder than taking one. Conquered lands will grow restless, rivals will rise, and the court is full of plots.`);
  }
  // The mission: given when there is none, and changed when it can't be done.
  if (!gen.mission || missionVoid({ ...next, general: gen }, gen.mission)) {
    const was = gen.mission;
    const m = pickMission({ ...next, general: gen }, was?.kind ?? gen.lastMission);
    if (m || was) {
      gen = { ...gen, mission: m, lastMission: was?.kind ?? gen.lastMission, orderSince: t, extended: false };
      if (was && m) log.push(`King ${gen.king} thinks again. New orders: ${missionOrder({ ...next, general: gen }, m).title.replace(/ \(\d+\/\d+\)$/, "")}.`);
    }
  }
  const kingdoms = { ...next.kingdoms! };
  // Unrest in our lands; at 100 they rise.
  for (const id of ourLands(next)) {
    const k = kingdoms[id];
    const unrest = Math.max(0, Math.min(100, (k.unrest ?? 0) + unrestRate(next, id)));
    if (unrest >= 100) {
      const lost = k.garrison ?? 0;
      kingdoms[id] = { ...k, conquered: false, rebel: true, unrest: 0, warned: false, garrison: 0, siege: undefined, treaty: false, mood: DIPLOMACY.hostile - 20, hurt: LATE.unrest.rebelHurt, vassalOf: undefined };
      if (!gen.war.includes(id)) gen = { ...gen, war: [...gen.war, id] };
      const island = kingdomInfo(next, id).island;
      if (island >= 0) next = { ...next, outposts: (next.outposts ?? []).filter((o) => o !== island) };
      gen = rebuke(next, urgent(next, gen, { kind: "rebels", kingdom: id, base: 0, need: 1 }), -6, `The General let ${kingdomName(next, id)} rise in rebellion`, `${nameOf(next, id)} in revolt? You were meant to hold it, General, not hand it back!`);
      log.push(`${nameOf(next, id)} rises in rebellion and throws off the King's rule!${lost ? ` The ${lost} soldiers posted there are cut down.` : ""} Take it back.`);
    } else if (unrest >= LATE.unrest.warn && !k.warned) {
      kingdoms[id] = { ...k, unrest, warned: true };
      log.push(`${nameOf(next, id)} is close to revolt. Post soldiers there or pay to calm them, or it will rise.`);
    } else kingdoms[id] = { ...k, unrest, warned: unrest < LATE.unrest.warn - 20 ? false : k.warned };
  }
  next = { ...next, kingdoms };
  // Sieges: at the end, the garrison holds, or the land falls.
  for (const id of ourLands(next)) {
    const k = next.kingdoms![id];
    if (!k.siege || t < k.siege.until) continue;
    const holds = rand() < Math.min(0.9, ((k.garrison ?? 0) * LATE.rival.guard) / Math.max(1, k.siege.force));
    const by = k.siege.by;
    if (holds) {
      next = { ...next, kingdoms: { ...next.kingdoms!, [id]: { ...k, siege: undefined } } };
      log.push(`The soldiers posted in ${kingdomName(next, id)} held the walls: ${kingdomName(next, by)} gives up the siege.`);
    } else {
      const lost = k.garrison ?? 0;
      next = { ...next, kingdoms: { ...next.kingdoms!, [id]: { ...k, conquered: false, siege: undefined, garrison: 0, unrest: 0, warned: false, vassalOf: by, mood: DIPLOMACY.hostile - 20, hurt: 0.2 } } };
      if (!gen.war.includes(id)) gen = { ...gen, war: [...gen.war, id] };
      const island = kingdomInfo(next, id).island;
      if (island >= 0) next = { ...next, outposts: (next.outposts ?? []).filter((o) => o !== island) };
      gen = rebuke(next, urgent(next, gen, { kind: "rebels", kingdom: id, base: 0, need: 1, retake: true }), -8, `The General let ${kingdomName(next, by)} take ${kingdomName(next, id)} by siege`, `You let them starve ${kingdomName(next, id)} into surrender while you sat in camp? Take it back!`);
      log.push(`${nameOf(next, id)} falls to ${kingdomName(next, by)}'s siege${lost ? `, and the ${lost} soldiers posted there with it` : ""}. It bows to them now.`);
    }
  }
  // The rival empire.
  if (t >= (gen.rivalAt ?? Infinity)) {
    gen = { ...gen, rivalAt: t + Math.round(LATE.rival.every * (0.8 + rand() * 0.4) * kingMood(next).raidGap), rivalTurn: (gen.rivalTurn ?? 0) + 1 };
    const free = freeIds(next);
    let rival = gen.rival && free.includes(gen.rival) ? gen.rival : undefined;
    if (!rival && free.length >= 2) {
      rival = [...free].sort((a, b) => kingdomDefense(next, b) - kingdomDefense(next, a))[0];
      gen = { ...gen, rival };
      log.push(`${nameOf(next, rival)} grows into a rival empire. It will bend the weak to its will, and it wants our lands.`);
    } else if (rival) {
      const kingdoms2 = { ...next.kingdoms! };
      const r = kingdoms2[rival];
      const prey = free.filter((id) => id !== rival && kingdoms2[id].vassalOf !== rival && !kingdoms2[id].treaty).sort((a, b) => kingdomDefense(next, a) - kingdomDefense(next, b));
      const sieges = ourLands(next).filter((id) => !kingdoms2[id].siege);
      const besieged = ourLands(next).some((id) => kingdoms2[id].siege);
      if (sieges.length && !besieged && ((gen.rivalTurn ?? 0) % 2 === 0 || !prey.length)) {
        const target = sieges.sort((a, b) => (kingdoms2[a].garrison ?? 0) - (kingdoms2[b].garrison ?? 0))[0];
        const force = Math.max(6, Math.round(kingdomArmy(next, rival) * LATE.rival.force));
        kingdoms2[target] = { ...kingdoms2[target], siege: { by: rival, until: t + LATE.rival.siegeTicks, force } };
        if (!gen.war.includes(rival)) {
          gen = { ...gen, war: [...gen.war, rival] };
          kingdoms2[rival] = { ...r, treaty: false, port: false, mood: Math.min(r.mood, DIPLOMACY.hostile - 20) };
        }
        gen = urgent(next, gen, { kind: "relieve", kingdom: target, base: 0, need: 1 });
        log.push(`${nameOf(next, rival)} lays siege to ${kingdomName(next, target)} with ${force} soldiers! Relieve it from the war council, or hope the soldiers posted there hold.`);
      } else if (prey.length) {
        const v = prey[0];
        kingdoms2[v] = { ...kingdoms2[v], vassalOf: rival, pact: undefined };
        kingdoms2[rival] = { ...kingdoms2[rival], might: Math.min(LATE.rival.maxMight, (r.might ?? 0) + LATE.rival.might) };
        log.push(`${nameOf(next, v)} bows to ${kingdomName(next, rival)}. The rival empire grows stronger, and fights for its new subjects.`);
      }
      next = { ...next, kingdoms: kingdoms2 };
    }
  }
  // Plots at court: a Duke plots against the King, or accuses us of it.
  if (!gen.plot && !gen.accused && t >= (gen.plotAt ?? Infinity)) {
    const duke = freshDuke(gen, rand);
    const turn = (gen.plotTurn ?? 0) + 1;
    gen = { ...gen, plotAt: t + Math.round(LATE.plot.every * (0.8 + rand() * 0.4)), plotTurn: turn, dukesUsed: [...(gen.dukesUsed ?? []), duke] };
    if (turn % 3 === 2) {
      gen = { ...gen, accused: { duke, until: t + LATE.plot.ticks } };
      log.push(`${dukeOf(duke).duke} whispers to King ${gen.king} that you plot against him. Answer the charges, or the King may believe it.`);
    } else {
      gen = { ...gen, plot: { duke, until: t + LATE.plot.ticks } };
      log.push(`A secret letter: ${dukeOf(duke).duke} plots to seize the throne from King ${gen.king}, and wants your army behind him. Warn the King, join the plot, or stay out of it.`);
    }
  }
  if (gen.accused && t >= gen.accused.until) {
    const d = dukeOf(gen.accused.duke).duke;
    gen = rebuke(next, { ...gen, accused: undefined }, -12, `${d} accused the General of plotting, and the General never answered`, `${d} tells me you plot against me, and you do not even deny it?`);
    log.push(`You never answered the charges of ${d}. King ${gen.king} believes some of it.`);
  }
  if (gen.plot && t >= gen.plot.until) {
    const r = settlePlot(next, gen, "stay", rand);
    gen = r.gen;
    log.push(r.line);
  }
  // Coups abroad: a new ruler makes peace with us, or a warlord makes war.
  if (t >= (gen.coupAt ?? Infinity)) {
    gen = { ...gen, coupAt: t + Math.round(LATE.coupAbroad.every * (0.8 + rand() * 0.4)) };
    const free = freeIds(next).filter((id) => id !== gen.rival);
    if (free.length) {
      const id = free[Math.floor(rand() * free.length)];
      const kingdoms3 = { ...next.kingdoms! };
      const k = kingdoms3[id];
      const atWar = gen.war.includes(id);
      const peace = atWar ? rand() < 0.5 : rand() < 0.3;
      const partner = k.pact;
      if (partner && kingdoms3[partner]) kingdoms3[partner] = { ...kingdoms3[partner], pact: undefined };
      if (peace) {
        kingdoms3[id] = { ...k, mood: Math.max(k.mood + 40, 0), pact: undefined, vassalOf: undefined, rebel: false };
        gen = { ...gen, war: gen.war.filter((w) => w !== id) };
        log.push(`A coup in ${kingdomName(next, id)}! The new ruler wants no war with us${atWar ? " and makes peace" : ""}${partner ? `, and breaks the alliance with ${kingdomName(next, partner)}` : ""}${k.vassalOf ? `, and no longer bows to ${kingdomName(next, k.vassalOf)}` : ""}.`);
      } else {
        kingdoms3[id] = { ...k, mood: Math.min(k.mood - 40, DIPLOMACY.hostile - 20), pact: undefined, treaty: false, port: false, hurt: 0, might: Math.min(LATE.rival.maxMight, (k.might ?? 0) + 0.15) };
        if (!gen.war.includes(id)) gen = { ...gen, war: [...gen.war, id] };
        log.push(`A coup in ${kingdomName(next, id)}! A warlord seizes power, rebuilds their army${partner ? `, throws over the alliance with ${kingdomName(next, partner)}` : ""}, and declares war on us.`);
      }
      next = { ...next, kingdoms: kingdoms3 };
    }
  }
  // Things that hold the army back for a while.
  if (t >= (gen.eventAt ?? Infinity)) {
    gen = { ...gen, eventAt: t + Math.round(LATE.events.every * (0.8 + rand() * 0.4)) };
    const kinds = ["storms", "fever", "summons", ...((gen.drill ?? 0) < 40 && next.soldiers >= 10 ? ["mutiny"] : [])].filter((k) => k !== gen.lastEvent);
    const kind = kinds[Math.floor(rand() * kinds.length)];
    gen = { ...gen, lastEvent: kind };
    if (kind === "storms") {
      gen = { ...gen, halt: { until: t + 60, why: "Winter storms: no fleet can sail" } };
      log.push("Winter storms close the sea. No fleet of ours can sail for a while (about 90 seconds).");
    } else if (kind === "fever") {
      const gone = Math.max(1, Math.round(next.soldiers * 0.1));
      next = loseSoldiers(next, gone);
      gen = { ...gen, halt: { until: t + 40, why: "Camp fever: the army is too sick to march" } };
      log.push(`Camp fever! ${gone} soldiers die, and the army is too sick to march for a while.`);
    } else if (kind === "summons") {
      gen = { ...gen, favour: clampFavour(gen.favour + 3), halt: { until: t + 40, why: "The King has summoned you to court" } };
      log.push(`King ${gen.king} summons you to court for a feast and a long talk on strategy. No attacks until you are back.`);
    } else {
      const gone = Math.max(1, Math.round(next.soldiers * 0.06));
      next = loseSoldiers(next, gone);
      gen = { ...gen, drill: Math.max(0, (gen.drill ?? 0) - 10), halt: { until: t + 30, why: "Mutiny in the camp" } };
      log.push(`Mutiny! Poorly drilled soldiers refuse to march: ${gone} desert before order is restored. Drill the army.`);
    }
  }
  if (gen.halt && t >= gen.halt.until) gen = { ...gen, halt: undefined };
  return { ...next, general: gen, log: log.length ? [...log.reverse(), ...next.log].slice(0, 30) : next.log };
}

// The Duke's plot, settled: we warn the King, join it, or stay out (or let
// the time run out).
function settlePlot(state: GameState, g: General, choice: "warn" | "join" | "stay", rand: () => number): { gen: General; line: string; dead?: boolean; coins?: number } {
  const P = LATE.plot;
  const d = dukeOf(g.plot!.duke);
  const gen = { ...g, plot: undefined };
  if (choice === "warn") {
    if (rand() < (studied(state, "spies") ? P.warnSpies : P.warn)) {
      const coins = P.reward + 50 * state.era;
      return { gen: { ...gen, favour: clampFavour(gen.favour + tempered(state, 12)) }, coins, line: `You warn King ${g.king}. ${d.duke} is seized with the letters on him, and hanged. The King thanks you with ${coins} ${coinName(state)}.` };
    }
    return { gen: rebuke(state, gen, -6, `The General accused ${d.duke} of plotting, with no proof`, `You accuse my own Duke, and bring me no proof? I have no time for gossip, General.`), line: `You warn King ${g.king}, but ${d.duke} has burned the letters. The King thinks you a gossip.` };
  }
  if (choice === "join") {
    if (rand() < Math.min(0.75, P.join + (gen.drill ?? 0) / 400)) {
      return { gen: newKing(gen, g.plot!.duke, 85), line: `Your army marches on the palace. King ${g.king} flees, and ${d.duke} is crowned ${d.king}. The new ruler remembers who helped.` };
    }
    return { gen, dead: true, line: `The plot is betrayed. ${d.duke} is taken in the night, and under torture names you. King ${g.king}'s guards are already at your tent.` };
  }
  if (rand() < P.coup) return { gen: newKing(gen, g.plot!.duke, 45), line: `A coup! ${d.duke} seizes the throne, and King ${g.king} flees. ${d.king} does not trust a General who stood by and did nothing.` };
  if (rand() < 0.5) return { gen: rebuke(state, gen, -8, `The plot of ${d.duke} failed, and the General knew of it and said nothing`, `You knew of the Duke's plot, and you said nothing to me? Whose general are you?`), line: `The plot of ${d.duke} fails and ends on the gallows, but someone whispers that you knew. King ${g.king} is cold with you.` };
  return { gen, line: `The plot of ${d.duke} fails and ends on the gallows. Nobody knows you had the letter.` };
}

// Our choices in the late game.
function lateAction(state: GameState, action: { type: "garrison"; kingdom: KingdomId; change: 1 | -1 } | { type: "calmLand"; kingdom: KingdomId } | { type: "relieveSiege"; kingdom: KingdomId } | { type: "plotChoice"; choice: "warn" | "join" | "stay" | "answer" | "ignore" }): GameState {
  const g = state.general;
  if (!g) return state;
  const say = (s: GameState, line: string) => ({ ...s, log: [line, ...s.log].slice(0, 30) });
  switch (action.type) {
    case "garrison": {
      if (garrisonError(state, action.kingdom, action.change)) return state;
      const k = state.kingdoms![action.kingdom];
      const step = LATE.unrest.step;
      const moved = action.change > 0 ? loseSoldiers(state, step) : { ...state, soldiers: state.soldiers + step };
      const garrison = (k.garrison ?? 0) + action.change * step;
      return say({ ...moved, kingdoms: { ...state.kingdoms!, [action.kingdom]: { ...k, garrison } } }, action.change > 0 ? `${step} soldiers march to hold ${kingdomName(state, action.kingdom)} (${garrison} there now).` : `${step} soldiers come home from ${kingdomName(state, action.kingdom)} (${garrison} left there).`);
    }
    case "calmLand": {
      if (calmError(state, action.kingdom)) return state;
      const k = state.kingdoms![action.kingdom];
      return say({ ...state, resources: spend(state.resources, { currency: calmCost(state) }), kingdoms: { ...state.kingdoms!, [action.kingdom]: { ...k, unrest: Math.max(0, (k.unrest ?? 0) - LATE.unrest.calm) } } }, `We pay ${kingdomName(state, action.kingdom)}'s lords and feed their poor. The unrest there dies down for now.`);
    }
    case "relieveSiege": {
      if (relieveError(state, action.kingdom)) return state;
      const k = state.kingdoms![action.kingdom];
      const s = k.siege!;
      const luck = 0.75 + mulberry32(state.seed + state.tick * 79)() * 0.5;
      const won = conquestStrength(state) * luck >= s.force * LATE.rival.relieve * DIFFICULTIES[state.difficulty].raiders;
      const fell = surgeons(state, Math.min(state.soldiers, Math.max(1, Math.round(state.soldiers * (won ? 0.12 : 0.25)))));
      const counted = bumpStats(state, (st) => {
        st.deaths.battle += fell;
      });
      const kingdoms = { ...state.kingdoms! };
      if (won) {
        kingdoms[action.kingdom] = { ...k, siege: undefined };
        const r = kingdoms[s.by];
        if (r) kingdoms[s.by] = { ...r, hurt: Math.min(0.6, (r.hurt ?? 0) + LATE.rival.hurt) };
      }
      const after = { ...loseSoldiers(counted, fell), kingdoms, raidedTick: state.tick };
      const heard = generalHears(after, won ? "defended" : "defendLost");
      return withMeters(
        say(
          heard,
          won
            ? `We march to ${kingdomName(state, action.kingdom)} and break ${kingdomName(state, s.by)}'s siege! ${fell} of ours fell, and their army limps home.`
            : `We could not break the siege of ${kingdomName(state, action.kingdom)}: ${fell} of ours fell. The walls still hold, for now.`,
        ),
      );
    }
    case "plotChoice": {
      if (plotChoiceError(state, action.choice)) return state;
      if (action.choice === "answer") {
        const d = dukeOf(g.accused!.duke).duke;
        return withMeters(say({ ...state, resources: spend(state.resources, { currency: answerCost(state) }), general: { ...g, accused: undefined, favour: clampFavour(g.favour + tempered(state, 2)) } }, `You answer the charges of ${d} before the court, with witnesses and gifts. King ${g.king} believes you.`));
      }
      if (action.choice === "ignore") return withMeters(say({ ...state, general: { ...g, accused: { ...g.accused!, until: state.tick } } }, "You let the charges stand."));
      const r = settlePlot(state, g, action.choice, mulberry32(state.seed + state.tick * 83));
      const next = { ...state, general: r.gen, resources: r.coins ? gain(state.resources, { currency: r.coins }) : state.resources };
      return withMeters(r.dead ? executed({ ...next, general: { ...next.general!, crime: "plot" } }, r.line) : say(next, r.line));
    }
  }
}

// ---- Our own coup against the King (General mode) ----

type Conspiracy = NonNullable<General["conspiracy"]>;
const noPlot: Conspiracy = { support: 0, suspicion: 0, allies: [] };
export const conspiracyOf = (state: GameState): Conspiracy => state.general?.conspiracy ?? noPlot;
export const coupAlly = (id: string) => COUP.allies.find((a) => a.id === id);
const coupPrice = (state: GameState, base: number) => Math.round(base * (1 + COUP.perEra * Math.max(0, state.era - 3)));
export const allyCost = (state: GameState, id: string) => coupPrice(state, coupAlly(id)?.cost ?? 0);
export const swayCost = (state: GameState) => coupPrice(state, COUP.sway.cost);
function plotting(state: GameState): string | null {
  const g = state.general;
  if (state.mode !== "general" || !g || state.phase !== "playing" || state.finished || g.crowned) return "Not now";
  if (state.raid || state.legion || state.assault) return "Not during a battle";
  return null;
}
export function conspireError(state: GameState, id: string): string | null {
  const a = coupAlly(id);
  const c = conspiracyOf(state);
  if (!a) return "Not now";
  const no = plotting(state);
  if (no) return no;
  if (c.allies.includes(id)) return "With us already";
  if ((c.refused?.[id] ?? -Infinity) > state.tick) return "Won't hear us yet";
  if (a.drill && (state.general!.drill ?? 0) < a.drill) return `Drill the army to ${a.drill} first`;
  if (state.resources.currency < allyCost(state, id)) return "Not enough coin";
  return null;
}
export function swayError(state: GameState): string | null {
  const no = plotting(state);
  if (no) return no;
  if (state.soldiers < 10) return "Too few soldiers";
  if (state.tick < (conspiracyOf(state).swayedAt ?? -Infinity) + COUP.sway.wait) return "The talk needs time to spread";
  if (state.resources.currency < swayCost(state)) return "Not enough coin";
  return null;
}
// The royal guard, and how we'd fare against it now.
export function royalGuard(state: GameState) {
  const c = conspiracyOf(state);
  return Math.round((COUP.guard + COUP.guardPerEra * state.era) * (COUP.guardDiff[state.difficulty] ?? 1) * (c.allies.includes("captain") ? 0.5 : 1));
}
function coupStrength(state: GameState) {
  const c = conspiracyOf(state);
  const drill = state.general?.drill ?? 0;
  return state.soldiers * (1 + drill / 200) * (0.5 + c.support / 100) * (c.allies.includes("duke") ? 1.2 : 1) * armsFactor(state);
}
export function coupOdds(state: GameState) {
  const c = conspiracyOf(state);
  const ratio = coupStrength(state) / Math.max(1, royalGuard(state));
  return Math.max(0.05, Math.min(0.95, 0.5 + (ratio - 1) * 0.5 + (c.allies.includes("archbishop") ? 0.05 : 0) + (c.allies.includes("treasurer") ? 0.05 : 0)));
}
export function coupError(state: GameState): string | null {
  const no = plotting(state);
  if (no) return no;
  if (conspiracyOf(state).support < COUP.ready) return `Need ${COUP.ready}% support (${Math.round(conspiracyOf(state).support)}% now)`;
  if (state.soldiers < 10) return "Too few soldiers";
  return null;
}

// Each tick: suspicion fades (faster when he is pleased with us), he notices
// when it runs high, and his spies may find us out.
function updateConspiracy(state: GameState): GameState {
  const g = state.general;
  const c = g?.conspiracy;
  if (!g || !c || g.crowned || (c.suspicion <= 0 && c.support <= 0)) return state;
  const suspicion = Math.max(0, c.suspicion - COUP.fade - (COUP.fadeFavour * g.favour) / 100);
  let next: GameState = { ...state, general: { ...g, conspiracy: { ...c, suspicion } } };
  if (suspicion >= COUP.warn && !c.noticed) {
    const gen = rebuke(next, { ...next.general!, conspiracy: { ...c, suspicion, noticed: true } }, -3, "There are whispers that the General is disloyal", "I hear whispers about you, General. I hope for your sake they are only whispers.");
    next = { ...next, general: gen, log: [`King ${g.king} watches you closely. Someone has been talking.`, ...next.log].slice(0, 30) };
  } else if (suspicion < COUP.warn - 15 && c.noticed) next = { ...next, general: { ...next.general!, conspiracy: { ...next.general!.conspiracy!, noticed: false } } };
  const over = Math.max(0, suspicion - COUP.safe) / 100;
  const chance = over * over * COUP.find * (studied(state, "spies") ? 0.5 : 1);
  if (chance > 0 && mulberry32(state.seed + state.tick * 89)() < chance) {
    if (suspicion >= COUP.sure) {
      const dead = { ...next, general: { ...next.general!, crime: "conspiracy" as const } };
      return executed(dead, `King ${g.king}'s spies bring him your letters to the conspirators. There is no trial. You are executed for treason.`);
    }
    const caught = { ...next, general: { ...next.general!, conspiracy: { ...noPlot, refused: c.refused } } };
    return jailed(caught, `King ${g.king}'s spies found letters that point to you. He cannot prove it, but your friends at court are arrested and you are thrown in the cells.`);
  }
  return next;
}

// The coup: a fight from the palace gates to the throne room, in three rounds.
function strikeCoup(state: GameState): GameState {
  const g = state.general!;
  const c = conspiracyOf(state);
  const rand = mulberry32(state.seed + state.tick * 97);
  const won = rand() < coupOdds(state);
  const guard = royalGuard(state);
  const start = state.soldiers;
  const has = (id: string) => c.allies.includes(id);
  const fell = Math.min(start - 1, Math.max(1, Math.round(start * (won ? 0.12 + rand() * 0.08 : 0.3 + rand() * 0.15))));
  const steps = [0.35, 0.7, 1];
  const texts = won
    ? [
        has("captain") ? "At the gates: the Captain's men open them and stand aside. Only half the guard fights." : "At the gates: we storm them before the guard can bar them.",
        has("duke") ? "In the halls: the Duke's knights ride in behind us, and the guard falls back." : "In the halls: we fight through room after room. The guard falls back.",
        `The throne room: King ${g.king} has fled. ${has("archbishop") ? "The Archbishop sets the crown on your head." : "You take the crown from the empty throne."}`,
      ]
    : [
        has("captain") ? "At the gates: the Captain's men stand aside, but the rest of the guard is waiting." : "At the gates: the guard was warned. They hold the walls.",
        "In the halls: we fight on, but our men fall in every doorway.",
        `The throne room: King ${g.king}'s guards close around us. It is over.`,
      ];
  const rounds = steps.map((f, i) => ({
    text: texts[i],
    ours: Math.max(1, start - Math.round(fell * f)),
    theirs: won ? Math.max(0, Math.round(guard * (1 - f))) : Math.max(1, Math.round(guard * (1 - f * 0.35))),
  }));
  const after = loseSoldiers(
    bumpStats(state, (st) => {
      st.deaths.battle += fell;
    }),
    fell,
  );
  if (!won) {
    const lost = { ...after, general: { ...after.general!, coup: { won, rounds }, crime: "coup" as const } };
    return executed(lost, `Your coup failed. King ${g.king}'s guards take you in the throne room, and you are executed for treason.`);
  }
  const done: GameState = {
    ...after,
    finished: true,
    general: { ...after.general!, coup: { won, rounds }, crowned: true, favour: 100, conspiracy: undefined, plot: undefined, accused: undefined },
    log: [`The coup has won! King ${g.king} has fled, and you sit on the throne. The kingdom and its war are yours to rule.`, ...after.log].slice(0, 30),
  };
  return { ...done, debrief: makeDebrief(done, "final") };
}

function coupAction(state: GameState, action: { type: "conspire"; id: string } | { type: "swayTroops" } | { type: "strikeCoup" } | { type: "coupSeen" }): GameState {
  const g = state.general;
  if (!g) return state;
  const c = conspiracyOf(state);
  const say = (s: GameState, line: string) => ({ ...s, log: [line, ...s.log].slice(0, 30) });
  switch (action.type) {
    case "conspire": {
      if (conspireError(state, action.id)) return state;
      const a = coupAlly(action.id)!;
      const paid = { ...state, resources: spend(state.resources, { currency: allyCost(state, action.id) }) };
      const yes = mulberry32(state.seed + state.tick * 91 + a.cost)() < Math.min(0.95, a.chance + (studied(state, "spies") ? 0.1 : 0));
      if (yes)
        return say(
          { ...paid, general: { ...g, conspiracy: { ...c, allies: [...c.allies, a.id], support: Math.min(100, c.support + a.support), suspicion: Math.min(100, c.suspicion + a.suspicion) } } },
          `In secret, ${a.name.charAt(0).toLowerCase()}${a.name.slice(1)} ${a.id === "officers" ? "swear" : "swears"} to stand with you when you strike.`,
        );
      return say(
        { ...paid, general: { ...g, conspiracy: { ...c, suspicion: Math.min(100, c.suspicion + a.suspicion * COUP.refused), refused: { ...(c.refused ?? {}), [a.id]: state.tick + COUP.refuseWait } } } },
        `${a.name} ${a.id === "officers" ? "take" : "takes"} your gold but will not join you. Will they keep quiet?`,
      );
    }
    case "swayTroops": {
      if (swayError(state)) return state;
      return say(
        { ...state, resources: spend(state.resources, { currency: swayCost(state) }), general: { ...g, conspiracy: { ...c, support: Math.min(100, c.support + COUP.sway.support), suspicion: Math.min(100, c.suspicion + COUP.sway.suspicion), swayedAt: state.tick } } },
        "A little extra in the soldiers' pay, and talk around the fires of a better ruler. The army leans your way.",
      );
    }
    case "strikeCoup":
      return coupError(state) ? state : withMeters(strikeCoup(state));
    case "coupSeen":
      return g.coup ? { ...state, general: { ...g, coup: { ...g.coup, seen: true } } } : state;
  }
}

// ---- What we say to the King ----

// How hard this King is (by difficulty), and favour changes through his
// temper: losses hurt more on harder games, gains please him less.
export const kingMood = (state: GameState) => GENERAL.moods[state.difficulty] ?? GENERAL.moods.normal;
export const tempered = (state: GameState, change: number) => (change < 0 ? change * kingMood(state).anger : change * kingMood(state).grace);
const clampFavour = (f: number) => Math.max(0, Math.min(100, f));

// Something he didn't like: favour lost (through his temper), and a line of
// his on screen (the game asks Gemini for his own words for it).
type General = NonNullable<GameState["general"]>;
function rebuke(state: GameState, gen: General, change: number, why: string, line: string): General {
  const lost = tempered(state, change);
  return { ...gen, favour: clampFavour(gen.favour + lost), rebuke: { n: (gen.rebuke?.n ?? 0) + 1, why, line, change: Math.round(lost) } };
}

// How the General spoke to the King: swearing, insulting, insolent (defiant,
// mocking), rude (demanding), flattering, respectful, boasting, or nothing
// in particular.
export type KingTone = "curse" | "insult" | "insolent" | "rude" | "flatter" | "respect" | "boast" | "plain";
const INSULTS = ["fool", "foolish", "idiot", "idiotic", "stupid", "coward", "cowardly", "fat", "useless", "pathetic", "dumb", "loser", "hate", "old man", "tyrant", "traitor", "clown", "moron", "worthless", "bald", "ugly", "incompetent", "trash", "suck", "sucks", "bad king", "terrible", "awful", "noob", "nub", "bozo", "dummy", "weak", "weakling", "lame", "cringe", "stinky", "smelly", "stink", "stinks", "liar", "fraud", "worst", "garbage", "rubbish", "donkey", "pig", "rat", "snake", "peasant", "baby", "crybaby", "brainless", "nobody likes", "die", "go die", "drop dead", "shut up", "screw you", "get lost", "dimwit", "buffoon", "oaf", "toad", "worm", "fake king", "puppet", "nonsense", "ridiculous", "pointless", "silly", "absurd", "senile", "waste of time", "mad", "insane", "crazy", "dumbest", "stupidest", "joke of a"];
const INSOLENT = ["make me", "i refuse", "i won't", "i wont", "i will not", "whatever", "go away", "leave me alone", "do it yourself", "fight it yourself", "i quit", "fire me", "dismiss me", "put me in", "throw me in", "lock me up", "execute me", "kill me", "behead me", "dungeon", "dungeons", "so what", "who cares", "i don't care", "i dont care", "don't care", "dont care", "not my problem", "boring", "you can't", "you cant", "try me", "i'm the real king", "im the real king", "i should be king", "overthrow", "rebel", "rebellion", "your crown", "step down", "lol", "lmao", "bruh", "cry about it", "skill issue", "deal with it", "ok boomer", "nobody asked", "when i feel like it", "if i feel like it", "when i want", "in my own time", "maybe later", "i'll think about it", "ill think about it", "you wish", "dream on", "no way", "not happening", "as if", "not a chance", "why should i", "not my king", "you're not my", "youre not my", "i do what i want", "i'll do what i want", "ill do what i want"];
const SHORT_NO = ["no", "nope", "nah", "never", "meh", "naw"];
const FLATTER = ["greatest", "wisest", "wise", "mighty", "mightiest", "magnificent", "glorious", "handsome", "brilliant", "genius", "best king", "legendary", "noble", "beloved", "gracious", "your wisdom", "amazing", "awesome", "the best", "great king", "long live", "finest", "splendid", "majestic", "kindest", "bravest", "fearless", "admire", "honoured to serve", "honored to serve", "an honour", "an honor", "radiant", "best ruler", "golden", "beard is", "your beard", "most excellent", "excellent majesty", "incredible", "you are right", "you're right", "as you command", "as you wish"];
export function kingTone(text: string): KingTone {
  if (isSwearing(text)) return "curse";
  const t = ` ${text.toLowerCase().replace(/[^a-z' ]+/g, " ").replace(/\s+/g, " ")} `;
  const has = (words: string[]) => words.some((w) => t.includes(` ${w} `));
  const words = t.trim().split(" ").filter(Boolean);
  // An insult aimed at the enemy ("their king is a coward") is not one at him,
  // but one at his orders or plans is ("that is a foolish order"). ("Them"
  // is not the enemy: "raise them" means his soldiers.)
  const atHim = has(["you", "you're", "youre", "your", "ur", "u", "majesty", "sire", "thee", "thou", "order", "orders", "command", "commands", "plan", "plans", "idea", "ideas", "decision", "decree", "reign", "crown", "throne"]);
  const atThem = has(["enemy", "enemies", "they", "they're", "theyre", "their", "steppe", "reach", "raiders", "foe", "foes"]);
  if (has(INSULTS) && (atHim || !atThem)) return "insult";
  // Words that are only an insult when aimed at him ("you are bad").
  if (has(["you", "you're", "youre", "ur", "u", "king"]) && has(["bad", "so bad", "horrible", "annoying", "lazy", "slow", "boring", "mean", "evil", "greedy", "old", "nothing", "a joke", "joke"]) && !atThem) return "insult";
  if (has(INSOLENT) || (words.length <= 3 && has(SHORT_NO))) return "insolent";
  if (has(["give me", "pay me", "more money", "more gold", "more coins", "more florins", "i want", "i demand", "you owe", "hurry up", "now now", "gimme"])) return "rude";
  if (has(FLATTER)) return "flatter";
  if (has(["won", "victory", "victories", "beat", "smashed", "crushed", "conquered", "bravely", "triumph", "routed"])) return "boast";
  if (has(["majesty", "my king", "my lord", "sire", "honour", "honor", "serve", "loyal", "thank", "thanks", "please", "humbly", "grace", "glory", "forgive", "sorry", "apologise", "apologize"])) return "respect";
  return "plain";
}

// Executed on the spot (swearing at him, or insulting him when he is sick of us).
function executed(state: GameState, line: string): GameState {
  const g = state.general!;
  const lost: GameState = { ...state, phase: "gameover", lostTo: "treason", general: { ...g, favour: 0 }, log: [line, ...state.log].slice(0, 30) };
  return { ...lost, debrief: makeDebrief(lost, "loss") };
}

// Thrown in the cells: favour, drill and some soldiers lost, this payday's
// pay kept. Only the third time are the cells where you stay: the first two
// times you are let out, and his temper has cooled a little (favour never
// stays below a little above the line where an insult means the headsman).
export function jailed(state: GameState, why: string): GameState {
  const g = state.general;
  if (!g || state.phase !== "playing" || state.finished) return state;
  const cells = (g.cells ?? 0) + 1;
  if (cells >= 3) {
    const lost: GameState = {
      ...state,
      phase: "gameover",
      lostTo: "dungeon",
      general: { ...g, cells, favour: 0 },
      log: [`${why} The third time in the cells, King ${g.king} has the key thrown away. A new general takes your place.`, ...state.log].slice(0, 30),
    };
    return { ...lost, debrief: makeDebrief(lost, "loss") };
  }
  const C = GENERAL.cells;
  const gone = state.soldiers ? Math.max(1, Math.round(state.soldiers * C.desert)) : 0;
  const after = loseSoldiers(state, gone);
  const floor = Math.min(60, kingMood(state).treason + C.floor);
  return {
    ...after,
    general: {
      ...g,
      cells,
      rudeRun: 0,
      sweet: 0,
      threatened: false,
      favour: clampFavour(Math.max(floor, g.favour + tempered(state, C.favour))),
      drill: Math.max(0, (g.drill ?? 0) - C.drill),
      paidAt: state.tick,
    },
    log: [
      `${why} Guards drag you to the cells. You are let out days later: the King keeps this payday's pay, the army has lost its edge${gone ? `, and ${gone} soldier${gone === 1 ? "" : "s"} went home` : ""}. ${cells === 2 ? "Once more, and you stay there." : "The third time, you stay there."}`.trim(),
      ...state.log,
    ].slice(0, 30),
  };
}

// The King orders it in his own words (what Gemini has him say): "cells"
// carries it out; "execute" too when he is truly sick of us (otherwise his
// anger cools to the cells); "swore": the General swore at him.
export function kingSentence(state: GameState, kind: "cells" | "execute" | "swore"): GameState {
  const g = state.general;
  if (state.mode !== "general" || !g || state.phase !== "playing" || state.finished) return state;
  if (kind === "swore") return executed(state, `You swore at King ${g.king}. "Guards! Off with the General's head!" You are executed for treason.`);
  if (kind === "execute" && g.favour < kingMood(state).treason * 1.5)
    return executed(state, `King ${g.king} calls for the headsman, and this time he means it. You are executed for treason.`);
  return jailed(state, kind === "execute" ? `King ${g.king} calls for the headsman, then thinks better of it.` : `King ${g.king} has had enough of you.`);
}

// Whether a sentence his AI orders ("Guards, to the cells!") is carried out.
// Only for real insolence or an insult (never a question or a little
// rudeness), and only when the game itself sees him pushed that far: at
// least two such lines in a row (this one counted, in `heard`), or his favour
// already below the line where an insult means the headsman before you spoke
// (`before`). One sharp word at a fair favour is never the cells, however
// foul his mood.
export function kingMayPunish(before: GameState, heard: GameState, tone: KingTone): boolean {
  const g = heard.general;
  if (!g || !before.general || (tone !== "insult" && tone !== "insolent")) return false;
  const run = heard.tick - (g.rudeAt ?? -1e6) <= GENERAL.words.runFor ? (g.rudeRun ?? 0) : 0;
  return run >= 2 || before.general.favour < kingMood(before).treason;
}

// His favour after our words. Swearing: executed. An insult when he is
// already sick of us: executed. Insults, insolence and rudeness cost more
// each time in a row, and enough of them in a row land you in the cells.
// Respect and real victories please him; flattery pleases him most, but
// too much of it in a while annoys him.
// `judged`: how his AI judged the words (it reads them as a person would);
// without it (offline), the game's own reading of them. Swearing is always
// caught by the game itself.
export function kingHears(state: GameState, text: string, judged?: KingTone): GameState {
  const g = state.general;
  if (state.mode !== "general" || !g || state.phase !== "playing" || state.finished) return state;
  const W = GENERAL.words;
  const mood = kingMood(state);
  const tone: KingTone = isSwearing(text) ? "curse" : (judged ?? kingTone(text));
  if (tone === "curse") return executed(state, `You swore at King ${g.king}. "Guards! Off with the General's head!" You are executed for treason.`);
  if (tone === "insult" && g.favour < mood.treason) return executed(state, `You insulted King ${g.king} to his face, and he is sick of you. Guards! He has you executed for treason.`);
  const bad = tone === "insult" || tone === "insolent" || tone === "rude";
  if (bad) {
    const run = (state.tick - (g.rudeAt ?? -1e6) <= W.runFor ? (g.rudeRun ?? 0) : 0) + 1;
    const base = tone === "insult" ? W.insult : tone === "insolent" ? W.insolent : W.rude;
    const change = tempered(state, base * Math.min(W.runMost, 1 + W.run * (run - 1)));
    const angry = { ...state, general: { ...g, rudeRun: run, rudeAt: state.tick, favour: clampFavour(g.favour + change) } };
    const line =
      tone === "insult"
        ? `King ${g.king} goes red: "Watch your tongue, General."`
        : tone === "insolent"
          ? `King ${g.king} glares: "You forget who you speak to, General."`
          : `King ${g.king} frowns at your tone.`;
    const said = { ...angry, log: [`${line} (favour ${Math.round(change)}${run > 1 ? `, ${run} in a row` : ""})`, ...state.log].slice(0, 30) };
    if (tone !== "rude" && run >= mood.cells) return jailed(said, `"Enough!" King ${g.king} has heard ${run} insolent answers in a row.`);
    if (said.general!.favour <= 0) return jailed(said, `King ${g.king} has lost all patience with you.`);
    return said;
  }
  // Kind words: at most W.most favour in a while.
  const fresh = state.tick >= (g.kindSince ?? -1e6) + W.every;
  const given = fresh ? 0 : (g.kindWords ?? 0);
  const sweet = (fresh ? 0 : (g.sweet ?? 0)) + (tone === "flatter" ? 1 : 0);
  const recentWin = g.won > (g.told ?? 0) && state.tick - g.foughtAt < 900;
  let change = 0;
  let line = "";
  if (tone === "flatter") {
    if (sweet > W.sweetMost) {
      change = tempered(state, W.tooSweet);
      line = `King ${g.king} waves you off: "Enough honey, General. Do you take me for a fool?"`;
    } else {
      change = tempered(state, W.flatter[Math.min(sweet - 1, W.flatter.length - 1)] * (g.favour < 25 ? 0.5 : 1));
      line = sweet === W.sweetMost ? `King ${g.king} smiles, but he has heard enough sweet words for now.` : `King ${g.king} beams at your praise.`;
    }
  } else if (tone === "respect") {
    change = tempered(state, W.respect);
    line = `King ${g.king} nods at your respect.`;
  } else if (tone === "boast") {
    change = tempered(state, recentWin ? W.boast : W.emptyBoast);
    line = recentWin ? `King ${g.king} is glad to hear of your victory.` : `King ${g.king} has heard no news of these victories.`;
  }
  if (change > 0) change = Math.max(0, Math.min(change, W.most - given));
  const calmer = { ...g, rudeRun: tone === "plain" ? (g.rudeRun ?? 0) : Math.max(0, (g.rudeRun ?? 0) - 1), sweet, kindSince: fresh ? state.tick : (g.kindSince ?? state.tick), kindWords: change > 0 ? given + change : given };
  if (!change) return { ...state, general: calmer, log: line && tone === "flatter" ? [line, ...state.log].slice(0, 30) : state.log };
  return {
    ...state,
    general: { ...calmer, favour: clampFavour(g.favour + change), told: tone === "boast" && recentWin ? g.won : g.told },
    log: [`${line} (favour ${change > 0 ? "+" : ""}${Math.round(change * 10) / 10})`, ...state.log].slice(0, 30),
  };
}

// ---- Petitions: what we ask him for in an audience ----

export const petitionOf = (id: string) => GENERAL.petitions.find((p) => p.id === id);
export const titleName = (state: GameState) => {
  const t = state.general?.title ?? 0;
  return t > 0 ? GENERAL.titles[Math.min(t, GENERAL.titles.length) - 1] : null;
};
// A kingdom we could ally with by marriage: met, not ours, not at war with
// us, no treaty yet, and not the one he has ordered us to take.
export function allianceTarget(state: GameState): KingdomId | null {
  const g = state.general;
  if (!g) return null;
  const o = generalOrder(state);
  const ids = (Object.keys(state.kingdoms ?? {}) as KingdomId[]).filter((id) => {
    const k = state.kingdoms![id];
    // (While his set orders last, the Steppe and the Reach are his targets.)
    const target = id === o?.kingdom || (g.order < GENERAL.orders.length && (id === "steppe" || id === "reach"));
    return !k.conquered && !k.treaty && !g.war.includes(id) && !target;
  });
  return ids.sort((a, b) => kingdomInfo(state, a).ring - kingdomInfo(state, b).ring || a.localeCompare(b, undefined, { numeric: true }))[0] ?? null;
}
export function petitionError(state: GameState, id: string): string | null {
  const g = state.general;
  const p = petitionOf(id);
  if (!g || !p || state.mode !== "general") return "Not now";
  const last = g.petitioned?.[id];
  if (p.every && last !== undefined && state.tick < last + p.every) return "You asked him that not long ago";
  switch (id) {
    case "gold":
      return g.favour < 15 ? "He is too angry to hear of gold" : null;
    case "troops":
      return state.soldiers >= warriorCap(state) ? "No room for more soldiers (build a War Camp)" : g.favour < 20 ? "He is too angry to lend you men" : null;
    case "time":
      return orderDueIn(state) === null ? "This order has no deadline" : g.extended ? "You already asked for more time for this order" : null;
    case "reward":
      return !generalOrder(state) || generalOrder(state)!.id === "explore" ? "Not for this order" : g.orderBonus !== undefined ? "You already asked about this order's reward" : null;
    case "victory":
      return g.won <= (g.told ?? 0) ? "No new victory to tell him of" : state.tick - g.foughtAt > 900 ? "That news is old now" : null;
    case "mercy":
      return g.favour >= 45 ? "He is not angry enough with you to need it" : null;
    case "title":
      return (g.title ?? 0) >= GENERAL.titles.length
        ? "You have the highest title"
        : g.won < 3 * ((g.title ?? 0) + 1)
          ? `Win ${3 * ((g.title ?? 0) + 1)} battles for him first`
          : g.favour < 65
            ? "He must be pleased with you first (favour 65)"
            : null;
    case "alliance":
      return allianceTarget(state) ? null : "No kingdom to ally with";
  }
  return null;
}

// How well the General argued, as the game itself judges it (when the King's
// AI can't): rude is 0, a plain ask 1; respect and good reasons add 1 each.
export function petitionQuality(state: GameState, id: string, text: string): number {
  const tone = kingTone(text);
  if (tone === "curse" || tone === "insult" || tone === "insolent" || tone === "rude") return 0;
  const words = text.trim().split(/\s+/).length;
  let q = 1;
  if (tone === "respect" || tone === "flatter" || /majesty|sire|my king|my lord|please|humbly/i.test(text)) q++;
  const reasons = /because|since|so that|so we|so i|need|to win|to beat|to take|to crush|enemy|enemies|army|soldiers|kingdom|victory|won|for you|for the crown|for the realm|your glory|promise|swear|i will/i;
  if (words >= 7 && reasons.test(text)) q++;
  if (id === "mercy" && /sorry|forgive|apolog|mercy|beg|promise|never again/i.test(text)) q++;
  if (state.general && state.general.favour < 25 && id !== "mercy") q--;
  return Math.max(0, Math.min(3, q));
}

// The King answers a petition (q: how well it was argued, 0-3).
export function petition(state: GameState, id: string, quality: number): GameState {
  const g0 = state.general;
  const p = petitionOf(id);
  if (!g0 || !p || petitionError(state, id) || state.phase !== "playing" || state.finished) return state;
  const q = Math.max(0, Math.min(3, Math.round(quality)));
  const g: General = { ...g0, petitioned: { ...(g0.petitioned ?? {}), [id]: state.tick } };
  const coins = coinName(state);
  const say = (next: GameState, line: string) => ({ ...next, log: [line, ...next.log].slice(0, 30) });
  const annoyed = (line: string) => say({ ...state, general: { ...g, favour: clampFavour(g.favour + tempered(state, -3)) } }, `${line} (favour ${Math.round(tempered(state, -3))})`);
  switch (id) {
    case "gold": {
      if (!q) return annoyed(`King ${g.king} will not give you a coin for asking like that.`);
      const gold = Math.round(kingsGrant(state) * p.gets[q] * kingMood(state).pay);
      return say({ ...state, general: g, resources: gain(state.resources, { currency: gold }) }, `King ${g.king} grants you ${gold} ${coins}${q === 3 ? ", impressed by your case" : q === 1 ? ", grudgingly" : ""}.`);
    }
    case "troops": {
      if (!q) return annoyed(`King ${g.king} keeps his guard for himself.`);
      const n = Math.min(p.gets[q], warriorCap(state) - state.soldiers);
      return say({ ...state, general: g, soldiers: state.soldiers + n, spearmen: spearmenOf(state) + n }, `King ${g.king} lends you ${n} soldiers of his own guard.`);
    }
    case "time": {
      const due = orderDue(state);
      const more = Math.round(due * p.gets[q]);
      if (!q) return annoyed(`King ${g.king} gives you no more time. "Do it, General."`);
      return say({ ...state, general: { ...g, extended: true, orderSince: (g.orderSince ?? state.tick) + more } }, `King ${g.king} gives you more time for his order.`);
    }
    case "reward": {
      if (!q) return annoyed(`King ${g.king} is offended: "You will do it for your King, not for coin."`);
      return say({ ...state, general: { ...g, orderBonus: p.gets[q] } }, `King ${g.king} raises the reward for his order by ${Math.round(p.gets[q] * 100)}%.`);
    }
    case "victory": {
      if (!q) return annoyed(`King ${g.king} does not like how you tell it.`);
      const gold = Math.round(p.gets[q] * kingMood(state).grace);
      const up = tempered(state, q * 2);
      return say(
        { ...state, general: { ...g, told: g.won, favour: clampFavour(g.favour + up) }, resources: gain(state.resources, { currency: gold }) },
        `King ${g.king} rewards the news with ${gold} ${coins} (favour +${Math.round(up)}).`,
      );
    }
    case "mercy": {
      if (!q) return annoyed(`King ${g.king} is not moved.`);
      const up = tempered(state, p.gets[q]);
      return say({ ...state, general: { ...g, favour: clampFavour(g.favour + up), rudeRun: 0 } }, `King ${g.king} softens and forgives you, a little (favour +${Math.round(up)}).`);
    }
    case "title": {
      if (q < 2) return q ? say({ ...state, general: g }, `King ${g.king}: "Not yet, General. Win me more."`) : annoyed(`King ${g.king}: "A title? For that tongue?"`);
      const title = (g.title ?? 0) + 1;
      return say({ ...state, general: { ...g, title, favour: clampFavour(g.favour + tempered(state, 3)) } }, `King ${g.king} names you ${GENERAL.titles[title - 1]}! He pays you ${Math.round(GENERAL.titlePay * 100)}% more.`);
    }
    case "alliance": {
      const id2 = allianceTarget(state);
      if (!id2) return state;
      if (!q) return annoyed(`King ${g.king} will not hear of it.`);
      const k = state.kingdoms![id2];
      const name = kingdomName(state, id2);
      if (q === 1) return say({ ...state, general: g, kingdoms: { ...state.kingdoms!, [id2]: { ...k, mood: Math.min(100, k.mood + p.gets[1]) } } }, `King ${g.king} sends gifts to ${name}, but no more than that.`);
      return say(
        { ...state, general: { ...g, favour: clampFavour(g.favour + tempered(state, 2)) }, kingdoms: { ...state.kingdoms!, [id2]: { ...k, treaty: true, mood: Math.max(k.mood, 60) } } },
        `A royal marriage! ${capital(name)} is our ally now: a treaty, and no war with them while it holds.`,
      );
    }
  }
  return state;
}

// ---- Independence: the Crown's armies, recognition, and a free people ----

export function freeGoals(state: GameState) {
  const f = state.free ?? { beaten: 0, recognised: false, held: 0 };
  const steppe = state.kingdoms?.steppe;
  const pop = Math.floor(state.population);
  const happy = Math.round(state.meters.happiness);
  return [
    { id: "crown", title: "Hold our freedom", how: `Beat ${FREE.beat} of the Crown's armies when they land: build War Camps and train soldiers, and warships meet them at sea. Then the Crown gives up.`, done: f.recognised, status: f.recognised ? "The Crown recognises us" : `${f.beaten}/${FREE.beat} armies beaten` },
    { id: "friends", title: "A friend abroad", how: "Make the Silk Steppe friendly (gifts, caravans, a port) and sign a treaty with them.", done: !!steppe?.treaty, status: steppe?.treaty ? "Treaty signed" : `The Steppe is ${moodOf(steppe?.mood ?? 0)}` },
    { id: "people", title: `A free people of ${FREE.people}`, how: `Grow to ${FREE.people} people with happiness ${FREE.happy} or more: homes, food, and a reason to be glad.`, done: pop >= FREE.people && happy >= FREE.happy, status: `${pop}/${FREE.people} people · happiness ${happy}` },
  ];
}

function updateFree(state: GameState): GameState {
  const f = state.free;
  if (state.mode !== "free" || !f || state.phase !== "playing" || state.finished || state.debrief) return state;
  let next = state;
  // Until it gives up, the Crown stays hostile.
  const crown = next.kingdoms?.[FREE.crown];
  if (crown && !f.recognised && !crown.conquered && crown.mood > FREE.crownMood + 20) next = { ...next, kingdoms: { ...next.kingdoms!, [FREE.crown]: { ...crown, mood: FREE.crownMood + 20, treaty: false } } };
  const solved = freeGoals(next).every((g) => g.done);
  const held = solved ? f.held + 1 : Math.max(0, f.held - 3);
  next = { ...next, free: { ...f, held } };
  if (held < FREE.hold) return next;
  const done = { ...next, finished: true, log: [`${next.nation ?? "Our people"} are free, recognised, and thriving. Independence is won.`, ...next.log].slice(0, 30) };
  return { ...done, debrief: makeDebrief(done, "final") };
}

// An army of the Crown was beaten: after FREE.beat, it gives up and recognises us.
function crownBeaten(state: GameState, raid: Raid): GameState {
  const f = state.free;
  if (state.mode !== "free" || !f || f.recognised || raid.kingdom !== FREE.crown) return state;
  const beaten = f.beaten + 1;
  if (beaten < FREE.beat) return { ...state, free: { ...f, beaten }, log: [`That is ${beaten} of the Crown's armies beaten. ${FREE.beat - beaten} more, and they will have to let us go.`, ...state.log].slice(0, 30) };
  const crown = state.kingdoms?.[FREE.crown];
  return {
    ...state,
    free: { ...f, beaten, recognised: true },
    kingdoms: crown ? { ...state.kingdoms!, [FREE.crown]: { ...crown, mood: 0, treaty: true } } : state.kingdoms,
    revenge: state.revenge?.kingdom === FREE.crown ? null : state.revenge,
    modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + 10 },
    log: [`The Crown gives up! It signs a treaty and recognises ${state.nation ?? "us"} as a free nation. The bells ring all day.`, ...state.log].slice(0, 30),
  };
}

// Build to Last: the three big problems, how each is going, and whether it's solved.
export function lastProblems(state: GameState) {
  const flow = carbonFlow(state) * 40;
  const share = cleanPowerShare(state);
  const cover = powerCover(state);
  const pop = Math.floor(state.population);
  const forest = forestCover(state);
  const m = state.meters;
  const air = {
    id: "air",
    title: "Clear the air",
    how: "Once your power is clean, close the coal plants and smoky factories. Forests and parks pull carbon back out of the air.",
    done: flow <= 0,
    status: flow <= 0 ? `Carbon falling (${flow.toFixed(1)} ppm/min)` : `Carbon rising ${flow.toFixed(1)} ppm/min`,
  };
  const power = {
    id: "power",
    title: "Clean power",
    how: `Hydropower (${INVENTED.hydropower}) and Wind Power (${INVENTED.renewables}) are on their way. Research them when they arrive, build dams and wind farms, and switch off coal.`,
    done: share >= LAST.cleanShare && cover >= 1,
    status: `${Math.round(share * 100)}% clean of ${Math.round(LAST.cleanShare * 100)}%${cover < 1 ? `, grid short (${Math.round(cover * 100)}%)` : ""}`,
  };
  const people = {
    id: "people",
    title: `Home and food for ${LAST.people}`,
    how: "Build Town Houses and Apartments for room and more Farmland for food, and a Temple or parks to keep people happy. Keep a third of the land as forest.",
    done: pop >= LAST.people && m.food >= LAST.meter && m.shelter >= LAST.meter && forest >= LAST.forest,
    status: `${pop}/${LAST.people} people · food ${Math.round(m.food)} · homes ${Math.round(m.shelter)} · forest ${Math.round(forest * 100)}%/${Math.round(LAST.forest * 100)}%`,
  };
  // In the order history makes easiest: people first, power once it's invented, then the air.
  return [people, power, air];
}

// All three solved, held for LAST.hold ticks in a row: the story ends well.
// Hunters only hunt when the tribe needs the food; otherwise they help gather
// wood (and the wild herds get a rest).
function updateHunters(state: GameState): GameState {
  const camps = countBuildings(state).gatherer ?? 0;
  const helping = state.huntersHelping ?? false;
  // How long the stored food would last, in ticks of eating.
  const stored = state.resources.food / Math.max(consumption(state), 0.1);
  // Not during the tutorial, while the stores are still filling up.
  const want = camps > 0 && state.tutorialStep >= TUTORIAL.length && (helping ? stored >= HUNTERS.huntBelow : stored >= HUNTERS.helpAbove);
  if (want === helping) return state;
  const line = want
    ? "Plenty of food in the stores: the hunters leave the herds alone and gather wood instead."
    : "Food is running lower: the hunters go back out after the herds.";
  return { ...state, huntersHelping: want, log: [line, ...state.log].slice(0, 30) };
}

// Advancements that have just become researchable (prerequisites done, and
// invented, in Build to Last) and that the player hasn't looked at yet.
export function newResearch(state: GameState): TreeNode[] {
  const seen = state.seenTech ?? [];
  return TREE.filter(
    (n) =>
      n.era <= state.era &&
      !n.secret &&
      !n.comingSoon &&
      !(state.mode === "last" && (n.era < 4 || LAST.hiddenTech.includes(n.id))) &&
      !state.researched.includes(n.id) &&
      !seen.includes(n.id) &&
      n.requires.every((r) => state.researched.includes(r)) &&
      notInventedYet(state, n.id) === null,
  );
}

// Someone got better: the first time,
// and then now and again, a short scene of them getting up from bed.
function maybeHealedScene(before: GameState, after: GameState): GameState {
  if (after.mode === "last" || after.dev || after.cutscene || after.event || after.lesson) return after;
  // A whole person more is over it (recovered people become immune), or the outbreak just ended.
  const recovered =
    (before.sick ?? 0) > 0 && (Math.floor(after.immune ?? 0) > Math.floor(before.immune ?? 0) || (after.sick ?? 0) === 0);
  if (!recovered || after.raid || after.tick - (after.healedAt ?? -Infinity) < HEALED.gap) return after;
  // The scene shows remedies and care: only once the tribe has them (Herbalism).
  if (!after.researched.includes("herbalism") && !countBuildings(after).healer) return after;
  return { ...after, cutscene: "healed", healedAt: after.tick, lastBigTick: after.tick };
}

// Build to Last's guided start: move on from step `from` (if we're on it).
function lastStepDone(state: GameState, from: number): GameState {
  if (state.lastStep !== from) return state;
  const step = from + 1;
  const end = step >= LAST_TUTORIAL.length;
  return {
    ...state,
    lastStep: step,
    log: end ? ["Your turn now. Click a problem at the top any time to see how to solve it.", ...state.log].slice(0, 30) : state.log,
  };
}

// The one problem to look at now: the first unsolved one, in order.
export function lastFocus(state: GameState) {
  return lastProblems(state).find((p) => !p.done) ?? null;
}

// Build to Last follows real history: the year this advancement was first made
// to work, if it hasn't come yet (other modes: never).
export function notInventedYet(state: GameState, id: string): number | null {
  if (state.mode !== "last") return null;
  const year = INVENTED[id];
  return year && state.year < year ? year : null;
}

function updateLast(state: GameState): GameState {
  if (state.mode !== "last" || state.phase !== "playing" || state.finished || state.debrief) return state;
  // The guide's building steps: done once that building stands.
  const guideBuild = LAST_TUTORIAL[state.lastStep ?? LAST_TUTORIAL.length]?.build;
  if (guideBuild && (countBuildings(state)[guideBuild] ?? 0) > 0) state = lastStepDone(state, state.lastStep!);
  // The graph: carbon, clean power and people every few ticks.
  if (state.tick % LAST.trackEvery === 0) {
    const point = { year: Math.round(state.year), ppm: Math.round(state.carbon ?? CARBON.start), clean: Math.round(cleanPowerShare(state) * 100), people: Math.floor(state.population) };
    state = { ...state, lastTrack: [...(state.lastTrack ?? []), point] };
  }
  // Real history, as the years go by.
  const news = state.lastNews ?? 0;
  if (HISTORY[news] && state.year >= HISTORY[news].year) {
    state = { ...state, lastNews: news + 1, log: [`${HISTORY[news].year}, in the real world: ${HISTORY[news].text}`, ...state.log].slice(0, 30) };
  }
  const solved = lastProblems(state).every((p) => p.done);
  // A short slip only sets the clock back a little; it doesn't start it over.
  const held = solved ? (state.lastHeld ?? 0) + 1 : Math.max(0, (state.lastHeld ?? 0) - 3);
  if (held < LAST.hold) return held === state.lastHeld ? state : { ...state, lastHeld: held };
  const done = { ...state, lastHeld: held, finished: true, log: [`${state.nation ?? "Our people"} built something that lasts: clean air, clean power, and a home for everyone.`, ...state.log].slice(0, 30) };
  return { ...done, debrief: makeDebrief(done, "final") };
}

// Dev mode: skip ahead for testing. Lots of resources, the map revealed, and
// every playable advancement of the earlier eras already researched.
function applyDevStart(state: GameState, era: number): GameState {
  const researched = TREE.filter((n) => !n.comingSoon && !n.secret && n.era < Math.max(1, era)).map(
    (n) => n.id,
  );
  giveStartingWoodcutter(state.tiles, state.tiles[state.startTile]);
  // A lit campfire too, so testers aren't racing unrest from the first second.
  const firePit = giveStartingCampfire(state.tiles, state.tiles[state.startTile]);
  return {
    ...devJumpToEra(state, era),
    fires: firePit !== null ? { [firePit]: 9999 } : {},
    tutorialStep: TUTORIAL.length,
    researched: Array.from(new Set([...state.researched, ...researched])),
    resources: { food: 999, wood: 999, stone: 999, knowledge: 999, currency: 999 },
    population: 8,
    log: [`Dev mode: started in the ${ERAS[era].name}.`, ...state.log],
  };
}

function devJumpToEra(state: GameState, era: number): GameState {
  // Past the Ancient era, the Roman legion is already beaten; past the
  // Classical era, the drought is over.
  return withKingdoms({
    ...state,
    era,
    year: ERAS[era].startYear,
    eraStartTick: state.tick,
    legionDone: state.legionDone || era >= 2,
    droughtDone: state.droughtDone || era >= 3,
    plagueDone: state.plagueDone || era >= 4,
    climateDone: state.climateDone || era >= 5,
  });
}

// The Medieval era's two kingdoms, as they first feel about us.
function withKingdoms(state: GameState): GameState {
  // In an endless world, peoples become kingdoms when we find them (explored).
  if (state.world || state.era < 3 || state.kingdoms) return state;
  return {
    ...state,
    kingdoms: {
      steppe: { mood: KINGDOMS.steppe.start, treaty: false },
      reach: { mood: KINGDOMS.reach.start, treaty: false },
    },
  };
}

// A wildfire burns the forest nearest the village: trees are lost, the ground
// is charred (it heals over time) and buildings caught in it are destroyed.
// The last woodcutter always survives so the player can't be locked out.
function burnForest(
  state: GameState,
  radius: number,
): { tiles: Tile[]; message: string; deaths: number; victims: number[] } {
  // Fires start in the trees next to a campfire when there is one, else near the village.
  const campfires = litFires(state);
  const from = campfires.length
    ? campfires[Math.floor(mulberry32(state.seed + state.tick * 19)() * campfires.length)]
    : state.tiles[state.startTile];
  const forests = state.tiles
    .filter((t) => t.revealed && t.terrain === "forest" && t.growth > 0.2 && !t.building)
    .sort((a, b) => hexDistance(a, from) - hexDistance(b, from));
  const center = forests[Math.floor(mulberry32(state.seed + state.tick * 17)() * Math.min(3, forests.length))];
  if (!center) return { tiles: state.tiles, message: "The fire burned out on its own.", deaths: 0, victims: [] };

  let woodcuttersLeft = countBuildings(state).woodcutter ?? 0;
  const lost: string[] = [];
  let burntForest = 0;
  const tiles = state.tiles.map((t) => {
    if (hexDistance(t, center) > radius || !isLand(t.terrain) || t.terrain === "mountain") return t;
    let building = t.building;
    if (building && !(building === "woodcutter" && woodcuttersLeft <= 1)) {
      if (building === "woodcutter") woodcuttersLeft--;
      lost.push(BUILDINGS_BY_ID[building].name);
      building = null;
    }
    if (t.terrain === "forest") burntForest++;
    return {
      ...t,
      building,
      scorch: 1,
      growth: t.terrain === "forest" ? 0.02 : t.growth,
    };
  });
  // People working near the burning land get caught: roughly one for every
  // burnt tile that sits close to a building.
  const built = state.tiles.filter((t) => t.building);
  const nearPeople = tiles
    .filter((t) => t.scorch === 1 && hexDistance(t, center) <= radius && built.some((b) => hexDistance(b, t) <= 2))
    .sort((a, b) => hexDistance(a, center) - hexDistance(b, center));
  const deaths =
    radius === 0 || nearPeople.length === 0
      ? 0
      : Math.max(
          0,
          Math.min(
            Math.floor(state.population) - 1,
            Math.ceil(state.population * FIRE_DEATH_SHARE),
            Math.max(1, Math.round(nearPeople.length * 0.4)),
          ),
        );
  const message =
    radius === 0
      ? "The fire was stopped at the forest's edge."
      : `The fire burned ${burntForest} forest tile${burntForest === 1 ? "" : "s"}` +
        (lost.length ? ` and destroyed: ${lost.join(", ")}` : "") +
        (deaths ? `. ${deaths} ${deaths === 1 ? "person" : "people"} died in the flames.` : ".");
  const victims = Array.from({ length: Math.min(deaths, 6) }, (_, i) => nearPeople[i % nearPeople.length].id);
  return { tiles, message, deaths, victims };
}

// Some events should be rarer than others (weights are relative).
// ---- The land -------------------------------------------------------------

function forestGrowthNearHome(state: GameState) {
  const home = state.tiles[state.startTile];
  let total = 0;
  for (const t of state.tiles) {
    if (t.terrain === "forest" && !t.building && hexDistance(t, home) <= LAND.radius) total += t.growth;
  }
  return total;
}

// 0–1: how much of the forest around the village is still standing.
export function forestCover(state: GameState) {
  if (state.forestBaseline <= 0) return 1;
  return Math.min(1, forestGrowthNearHome(state) / state.forestBaseline);
}

// 0–1: how worn out the land is after staying unsustainable for a while.
// It builds up over `strainTicks` below `strainLevel`, and bites harder the lower
// Sustainability sinks: a little just under 40, fully by `strainLevel - strainDepth`.
export function landStrain(state: GameState) {
  const time = Math.min(1, state.strainTicks / LAND.strainTicks);
  const depth = Math.min(1, Math.max(0, (LAND.strainLevel - state.meters.sustainability) / LAND.strainDepth));
  return time * depth;
}

export const treesNear = (state: GameState, tile: Tile) =>
  state.tiles.filter(
    (t) =>
      t.terrain === "forest" &&
      !t.building &&
      t.growth > 0.05 &&
      hexDistance(t, tile) <= LAND.woodcutterReach &&
      !state.protectedTiles?.includes(t.id),
  );

// The biggest forest tiles near the village (for grove events).
function oldestForest(state: GameState, n: number) {
  const home = state.tiles[state.startTile];
  return state.tiles
    .filter(
      (t) =>
        t.terrain === "forest" &&
        !t.building &&
        t.revealed &&
        hexDistance(t, home) <= LAND.radius &&
        !state.protectedTiles?.includes(t.id),
    )
    .sort((a, b) => b.growth - a.growth || hexDistance(a, home) - hexDistance(b, home))
    .slice(0, n);
}

// 0–1: a woodcutter with no trees left nearby makes no wood.
export function loggingMode(state: GameState, tile: Tile) {
  return state.logging?.[tile.id] ?? "clear";
}

// 0–1: how much of its full output a woodcutter makes. Clear-cutting takes every
// tree; selective logging only thins the bigger trees, for exactly half the wood
// clear-cutting would get from the same forest. The forest grows back faster
// than that, so it lasts. With no tree above SELECTIVE_FLOOR it waits for them.
export function woodcutterYield(state: GameState, tile: Tile) {
  const trees = treesNear(state, tile);
  const clear = Math.min(1, trees.reduce((sum, t) => sum + t.growth, 0) / 2);
  if (loggingMode(state, tile) === "selective") {
    return trees.some((t) => t.growth > SELECTIVE_FLOOR + 0.02) ? clear * 0.5 : 0;
  }
  return clear;
}

export const PLANT_TOOL = "__plant";
export const CLEAR_TOOL = "__clear";

// The Clear land tool: the forest tiles it would clear around `tile` (the tile
// and the forest touching it, never the protected grove or anything built on).
export function clearArea(state: GameState, tile: Tile): Tile[] {
  if (tile.terrain !== "forest" || tile.building || !tile.revealed) return [];
  return state.tiles.filter(
    (t) => t.terrain === "forest" && !t.building && t.revealed && hexDistance(t, tile) <= 1 && !(state.protectedTiles ?? []).includes(t.id),
  );
}

export function clearAreaError(state: GameState, tile: Tile): string | null {
  if (state.tutorialStep < TUTORIAL.length) return "Not during the tutorial";
  if (!tile.revealed) return "Unexplored";
  if (tile.terrain !== "forest") return "Click a forest";
  if (tile.building) return "Something is built here";
  if ((state.protectedTiles ?? []).includes(tile.id)) return "This old grove is protected";
  return null;
}
// Picking where to send scouts or a canoe.
export const SCOUT_TOOL = "__scout";
export const CANOE_TOOL = "__canoe";
export const SHIP_TOOL = "__ship";

// How far into the fog a tile is: hexes to the nearest known land.
function fogDepth(state: GameState, tile: Tile) {
  let best = Infinity;
  for (const t of state.tiles) if (t.revealed && isLand(t.terrain)) best = Math.min(best, hexDistance(t, tile));
  return best;
}

// Why scouts can't go there (null: they can).
export function scoutTargetError(state: GameState, tile: Tile): string | null {
  // Anywhere in the fog (scouts walk the land and look out over the water;
  // whether it is land or sea isn't known until they're back).
  if (tile.revealed) return "We know this place already: pick a spot in the fog";
  if (fogDepth(state, tile) > SCOUT_TRIP.reach) return `Too far into the unknown: at most ${SCOUT_TRIP.reach} tiles from known land`;
  return null;
}

export function scoutTicks(state: GameState, tile: Tile) {
  return SCOUT_TRIP.ticks + SCOUT_TRIP.perHex * Math.max(0, fogDepth(state, tile) - 1);
}

function nearestDock(state: GameState, tile: Tile) {
  return state.tiles
    .filter((t) => t.building === "dock")
    .sort((a, b) => hexDistance(a, tile) - hexDistance(b, tile))[0];
}

// Why a canoe can't go there (null: it can).
export function canoeTargetError(state: GameState, tile: Tile): string | null {
  const dock = nearestDock(state, tile);
  if (!dock) return "Build a Canoe Dock first";
  const home = state.tiles[state.startTile].island;
  // (Only land we can see: what lies under the fog stays unknown.)
  if (tile.revealed && isLand(tile.terrain) && tile.island === home) return "Canoes go by sea: pick open water or another island";
  if (hexDistance(dock, tile) > canoeReach(state)) return `Too far to paddle: at most ${canoeReach(state)} tiles from a dock`;
  return null;
}

// How far a canoe paddles from its dock (further in an endless world, where
// the next island is further off; a dock on an island we hold goes on from there).
export function canoeReach(state: GameState) {
  return state.world ? 22 : CANOE.reach;
}

export function canoeTicks(state: GameState, tile: Tile) {
  const dock = nearestDock(state, tile);
  const ticks = Math.max(CANOE.ticks, Math.round(10 + CANOE.perHex * (dock ? hexDistance(dock, tile) : 8)));
  // Star Charts: they steer straight, day and night.
  return state.researched.includes("starcharts") ? Math.round(ticks * 0.7) : ticks;
}

// Improving a building with stone and ores: its level (1 as built) and how
// much more it makes for it (output, or room in a home).
export function levelOf(tile: Tile) {
  return Math.max(1, tile.level ?? 1);
}
export function improveFactor(tile: Tile) {
  return 1 + IMPROVE.boost * (levelOf(tile) - 1);
}
// How many people a home holds: an improved one has a little more room
// (rounded down).
export function homeRoom(tile: Tile) {
  return tile.building ? Math.floor((BUILDINGS_BY_ID[tile.building]?.housing ?? 0) * improveFactor(tile)) : 0;
}
// The next level this building can be improved to, what it costs, and (when the
// ore isn't known yet) the advancement it waits for. Null: can't be improved.
export function improveNext(state: GameState, tile: Tile) {
  if (!tile.building || !IMPROVE.buildings.includes(tile.building)) return null;
  const tier = IMPROVE.tiers.find((t) => t.level === levelOf(tile) + 1);
  if (!tier) return null;
  const cost: Partial<Resources> = { stone: IMPROVE.stone[tier.level] };
  if (IMPROVE.currency[tier.level]) cost.currency = IMPROVE.currency[tier.level];
  const known = state.researched.includes(tier.requires);
  return { ...tier, cost, needs: known ? null : TREE_BY_ID[tier.requires]?.name ?? tier.requires };
}

// What a building can be upgraded into in the current era (e.g. Hut → House).
export function upgradeFor(state: GameState, buildingId: string): BuildingDef | null {
  const next = UPGRADES[buildingId] ? BUILDINGS_BY_ID[UPGRADES[buildingId]] : null;
  return next && isUnlocked(state, next) ? next : null;
}

// A new era rebuilds older homes and teaching buildings as this era's, free
// (ERA_MAKEOVER), keeping how far each was improved. Returns the new tiles and
// a line for the log ("6 Wooden Houses became Mud-brick Houses, ...").
function eraMakeover(state: GameState, era: number): { tiles: Tile[]; changed: number[]; text: string | null } {
  const swaps = ERA_MAKEOVER[era] ?? {};
  const counts: Record<string, number> = {};
  const changed: number[] = [];
  const tiles = state.tiles.map((t) => {
    const to = t.building ? swaps[t.building] : undefined;
    const def = to ? BUILDINGS_BY_ID[to] : undefined;
    // Rebuilt where it stands, even on ground the new kind couldn't be placed
    // on fresh (a wooden house on the beach or a hill becomes brick too).
    if (!def) return t;
    const key = `${t.building}>${to}`;
    counts[key] = (counts[key] ?? 0) + 1;
    changed.push(t.id);
    return { ...t, building: to!, worn: 0 };
  });
  const many = (name: string) => (name.endsWith("s") ? name : /[^aeiou]y$/.test(name) ? `${name.slice(0, -1)}ies` : `${name}s`);
  const article = (name: string) => (/^([AEIO]|U(?!ni))/.test(name) ? "an" : "a");
  const parts = Object.entries(counts).map(([key, n]) => {
    const from = BUILDINGS_BY_ID[key.split(">")[0]].name;
    const to = BUILDINGS_BY_ID[key.split(">")[1]].name;
    return n === 1 ? `${article(from)} ${from} became ${article(to)} ${to}` : `${n} ${many(from)} became ${many(to)}`;
  });
  return { tiles, changed, text: parts.length ? `The town rebuilt for the new age: ${parts.join(", ")}.` : null };
}

// Where saplings can go: open grass or steppe, or forest that has been thinned.
export function plantError(state: GameState, tile: Tile): string | null {
  if (tutorialLocked(state, "plant")) return "Unlocks after the tutorial";
  if (!state.researched.includes("early-farming")) return "Learn Early Farming first";
  if (!tile.revealed) return "Unexplored";
  if (tile.building) return "Something is built here";
  if (tile.terrain === "forest" && tile.growth >= 0.6) return "The forest here is already healthy";
  if (tile.terrain !== "grass" && tile.terrain !== "steppe" && tile.terrain !== "forest") return "Trees won't grow here";
  if (!canAfford(state, PLANT_COST)) return "Not enough food";
  return null;
}

// How likely a wildfire is: every campfire close to trees adds risk.
export function fireRisk(state: GameState) {
  let risk = 0;
  for (const fire of litFires(state)) {
    for (const t of state.tiles) {
      if (t.terrain !== "forest" || t.growth < 0.3) continue;
      const d = hexDistance(t, fire);
      if (d === 1) risk += 1;
      else if (d === 2) risk += 0.5;
    }
  }
  return risk;
}

// The river card comes once, before anything is built on the river.
function riverChoicePossible(state: GameState) {
  const c = countBuildings(state);
  return !state.riverChoice && !c.aqueduct && !c.watermill;
}

function pickEvent(roll: number, state: GameState) {
  const wildfire = Math.min(FIRE_RISK.max, FIRE_RISK.base + FIRE_RISK.perForestTile * fireRisk(state));
  // Never the same card twice in a row.
  // The old grove only comes up once, and only while there is old forest to protect.
  const grovePossible = !(state.protectedTiles ?? []).length && oldestForest(state, 4).length >= 2;
  const weights = EVENTS.map((e) =>
    e.id === state.lastEvent ||
    (e.era ?? 0) > state.era ||
    (e.until !== undefined && state.era > e.until) ||
    (e.id === "sacred-grove" && !grovePossible) ||
    (e.id === "river-spirits" && !riverChoicePossible(state)) ||
    // A kingdom we conquered sends no more envoys, demands or pleas (and, in an
    // endless world, the classic kingdoms' cards never come: they are not there).
    e.choices.some((c) => Object.keys(c.effect.mood ?? {}).some((k) => state.world || state.kingdoms?.[k as KingdomId]?.conquered))
      ? 0
      : e.id === "wildfire"
        ? wildfire
        : 1,
  );
  let r = roll * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < EVENTS.length; i++) {
    r -= weights[i];
    if (r <= 0) return EVENTS[i];
  }
  return EVENTS[EVENTS.length - 1];
}

// Scouting is meant to be hard-won: each trip costs a lot more than the last.
// Every Transport advancement makes it 20% cheaper.
// Every Transport advancement makes travel 20% cheaper (scouts and caravans).
function travelDiscount(state: GameState) {
  const transport = state.researched.filter((id) => TREE_BY_ID[id]?.branch === "transport").length;
  return Math.pow(0.8, transport);
}

export function scoutCost(state: GameState): Partial<Resources> {
  const n = state.scoutsSent;
  // Suveer's blessing: scouts go for free (cursed: they cost double).
  const egg = state.nameEgg?.id === "suveer" ? (state.nameEgg.cursed ? 2 : 0) : 1;
  const discount = travelDiscount(state) * egg;
  return {
    food: Math.round((25 + n * 20) * discount),
    wood: Math.round((10 + n * 10) * discount),
  };
}

export function countBuildings(state: GameState) {
  const counts: Record<string, number> = {};
  for (const t of state.tiles) if (t.building) counts[t.building] = (counts[t.building] ?? 0) + 1;
  return counts;
}

export function buildingCost(state: GameState, def: BuildingDef): Partial<Resources> {
  const base = def.landmark && state.landmark?.kind !== def.id ? sumCosts(LANDMARKS[def.id as LandmarkId].stages) : def.cost;
  // General mode: the war's buildings are paid from the war chest.
  if (state.mode === "general") return warCost(state, base);
  if (state.culture !== "builders") return base;
  return Object.fromEntries(
    Object.entries(base).map(([k, v]) => [k, Math.ceil((v ?? 0) * 0.8)]),
  );
}

function sumCosts(costs: Partial<Resources>[]): Partial<Resources> {
  const out: Partial<Resources> = {};
  for (const c of costs) for (const [k, v] of Object.entries(c)) out[k as keyof Resources] = (out[k as keyof Resources] ?? 0) + (v ?? 0);
  return out;
}

export function canAfford(state: GameState, cost: Partial<Resources>) {
  return Object.entries(cost).every(
    ([k, v]) => state.resources[k as keyof Resources] >= (v ?? 0),
  );
}

export function isUnlocked(state: GameState, def: BuildingDef) {
  if (tutorialLocked(state, def.id)) return false;
  // General mode: the General builds for the war, not the town.
  if (state.mode === "general") return GENERAL.builds.includes(def.id) && def.era <= state.era;
  if (def.landmark) return state.era >= 3 || state.landmark?.kind === def.id;
  return def.era <= state.era && (!def.requires || state.researched.includes(def.requires));
}

export function placementError(state: GameState, tile: Tile, def: BuildingDef): string | null {
  if (state.scrap?.[tile.id]) return "Clear the scrap pile first (Sell tool)";
  if (state.tutorialStep < TUTORIAL.length && (countBuildings(state)[def.id] ?? 0) >= 1) {
    return "Only one of each during the tutorial";
  }
  if (!tile.revealed) return "Unexplored";
  if (tile.building) return "Already built here";
  if (state.protectedTiles?.includes(tile.id)) return "The old grove is protected";
  const home = state.tiles[state.startTile].island;
  if (tile.island >= 0 && tile.island !== home) {
    const kingdom = kingdomOfIsland(state, tile.island);
    if (kingdom && !state.kingdoms?.[kingdom]?.conquered) return `This land belongs to ${kingdomName(state, kingdom)}`;
    if (!kingdom && !(state.outposts ?? []).includes(tile.island)) return "Our canoes and ships haven't reached this island";
  } else if (def.id === "tradingpost") return "Only on an island our ships have found";
  if (def.unique && (countBuildings(state)[def.id] ?? 0) >= 1) return "There is only one";
  const ploughed = def.id === "farm" && tile.terrain === "forest" && state.researched.includes("heavy-plough");
  const onBank = !!def.riverTerrain?.includes(tile.terrain) && touchesRiver(state, tile);
  if (clearsForest(state, tile, def.id) && (state.protectedTiles ?? []).includes(tile.id)) return "This old grove is protected";
  if (!def.terrain.includes(tile.terrain) && !ploughed && !onBank && !clearsForest(state, tile, def.id))
    return def.riverTerrain ? `Needs ${def.terrain.join(" / ")}, or the river bank` : `Needs ${def.terrain.join(" / ")}`;
  if (def.needsWaterNeighbor) {
    const touchesWater = state.tiles.some(
      (t) => !isLand(t.terrain) && hexDistance(t, tile) === 1,
    );
    if (!touchesWater) return "Must touch water";
  }
  if (def.id === "aqueduct") {
    // It starts at fresh water, or joins an aqueduct that already carries some.
    const joins = linkedAqueducts(state).some((t) => hexDistance(t, tile) === 1);
    if (!joins && !touchesFreshWater(state, tile)) {
      const seaside = state.tiles.some((t) => (t.terrain === "shallow" || t.terrain === "deep") && hexDistance(t, tile) === 1);
      return seaside
        ? "Sea water is salty: start at the river, a marsh or a mountain spring, or join another aqueduct"
        : "Must touch fresh water (river, marsh or mountain spring) or another aqueduct";
    }
  } else if (def.needsRiver && !touchesRiver(state, tile)) return "Must touch the river";
  if (state.riverChoice === "honour" && (def.id === "aqueduct" || def.id === "watermill")) return "We promised to honour the river";
  if (!canAfford(state, buildingCost(state, def))) return "Not enough resources";
  return null;
}

// How many people live in this home. Families spread out across the homes
// one at a time (so 8 people in 3 huts is 3, 3, 2); anyone left over when
// every home is full sleeps in the open camp (BASE_HOUSING).
export function residents(state: GameState, tile: Tile): { living: number; room: number } | null {
  const room = homeRoom(tile);
  if (!room) return null;
  const homes = state.tiles
    .map((t) => ({ id: t.id, cap: homeRoom(t), living: 0 }))
    .filter((h) => h.cap > 0);
  let left = Math.min(Math.floor(state.population), homes.reduce((sum, h) => sum + h.cap, 0));
  while (left > 0) {
    for (const h of homes) {
      if (left > 0 && h.living < h.cap) {
        h.living++;
        left--;
      }
    }
  }
  return { living: homes.find((h) => h.id === tile.id)?.living ?? 0, room };
}

// How many people have no roof over their heads, and what it costs in happiness.
export function homelessCount(state: GameState) {
  return Math.max(0, Math.floor(state.population) - housingCapacity(state));
}
export function homelessMood(state: GameState) {
  if (state.tutorialStep < TUTORIAL.length) return 0;
  return Math.min(HOMELESS.maxMood, homelessCount(state) * HOMELESS.mood);
}

export function housingCapacity(state: GameState) {
  let room = 0;
  for (const t of state.tiles) {
    const housing = homeRoom(t);
    // Hard mode: a broken-down home only holds half its people.
    room += (t.worn ?? 0) >= 1 ? Math.floor(housing / 2) : housing;
  }
  // Advancements (Reinforced Concrete, High-rises): every home holds more.
  return BASE_HOUSING + Math.floor((room + streetRoom(state)) * (1 + boostOf(state, "housing")));
}

// The wild only has so much to give. The first gatherer camp gets a full
// camp's food; every extra camp adds only `extraCamp` (25%) of one. Every camp
// makes the same share of that, so this returns each camp's fraction.
export function gathererShare(state: GameState, camps = countBuildings(state).gatherer ?? 0): number {
  if (camps <= 1) return 1;
  return (1 + GATHERING.extraCamp * (camps - 1)) / camps;
}

// Extra Elder's Huts and schools teach only half as much each (every one of
// that kind makes the same average share).
export function teachingShare(state: GameState, building: string): number {
  if (!TEACHING.buildings.includes(building)) return 1;
  const n = countBuildings(state)[building] ?? 0;
  return n <= 1 ? 1 : (1 + TEACHING.extra * (n - 1)) / n;
}

// What placing another gatherer would do, for the placement card.
export function gatherNote(state: GameState): string | null {
  const camps = countBuildings(state).gatherer ?? 0;
  if (camps === 0) return null;
  const notes = [
    `The wild is already being gathered: this camp adds only ${Math.round(GATHERING.extraCamp * 100)}% of a full camp's food.`,
  ];
  if (camps >= GATHERING.freeCamps)
    notes.push(`One camp too many for the wild: −${GATHERING.sustainPerExtra} Sustainability.`);
  return notes.join(" ");
}

// A gatherer camp right next to a lit campfire: the smoke and noise scare off the game.
export function scaredByFire(state: GameState, tile: Tile, building = tile.building): boolean {
  if (building !== "gatherer") return false;
  return state.tiles.some((t) => t.id !== tile.id && isLit(state, t) && hexDistance(t, tile) <= FIRE_SCARE.range);
}

// What a campfire or gatherer placed here would do to the game nearby, for the placement card.
// Tiles next to a lit campfire that its sparks could catch: grass, and wooden houses.
function sparkTargets(state: GameState, fire: Tile) {
  return state.tiles.filter(
    (t) =>
      hexDistance(t, fire) === 1 &&
      !state.protectedTiles?.includes(t.id) &&
      (t.building === "hut" || (!t.building && (t.terrain === "grass" || t.terrain === "steppe"))),
  );
}

// Now and then a campfire throws sparks: dry grass next to it scorches, and a
// wooden house next to it can catch fire and burn down.
function sparks(state: GameState): GameState {
  if (state.tutorialStep < TUTORIAL.length) return state;
  const rand = mulberry32(state.seed + state.tick * 61);
  const damp = state.researched.includes("firekeeping") ? SPARKS.firekeeping : 1;
  for (const fire of litFires(state)) {
    const near = sparkTargets(state, fire);
    const houses = near.filter((t) => t.building === "hut");
    const chance = damp * (SPARKS.perHouse * houses.length + SPARKS.perGrass * (near.length - houses.length));
    if (!near.length || rand() >= chance) continue;
    // Houses catch more easily than grass; one big moment at a time.
    const pool = houses.length && quietEnough(state) && rand() < (SPARKS.perHouse * houses.length) / (chance / damp) ? houses : near.filter((t) => !t.building);
    const hit = pool[Math.floor(rand() * pool.length)];
    if (!hit) continue;
    const burnsHouse = hit.building === "hut";
    return {
      ...state,
      tiles: state.tiles.map((t) => (t.id === hit.id ? { ...t, building: burnsHouse ? null : t.building, scorch: 1 } : t)),
      lastBigTick: burnsHouse ? state.tick : state.lastBigTick,
      log: [
        burnsHouse
          ? "Sparks from the campfire set a wooden house alight. It burned down."
          : "Grass caught fire! A spark from the campfire burned the grass beside it black. Keep a gap between fires and houses.",
        ...state.log,
      ].slice(0, 30),
    };
  }
  return state;
}

// What placing a wooden house or a campfire here risks from sparks, for the placement card.
export function sparkNote(state: GameState, tile: Tile, building: string): string | null {
  if (building === "hut") {
    const fire = state.tiles.some((t) => t.building === "campfire" && hexDistance(t, tile) === 1);
    return fire ? "Right next to a campfire: sparks could set this wooden house alight." : null;
  }
  if (building === "campfire") {
    const n = state.tiles.filter((t) => t.building === "hut" && hexDistance(t, tile) === 1).length;
    return n ? `Sparks could set ${n} wooden house${n === 1 ? "" : "s"} next to it alight.` : null;
  }
  return null;
}

export function fireScareNote(state: GameState, tile: Tile, building: string): string | null {
  const loss = Math.round(FIRE_SCARE.foodLoss * 100);
  if (building === "campfire") {
    const hit = state.tiles.filter(
      (t) => t.building === "gatherer" && hexDistance(t, tile) <= FIRE_SCARE.range,
    ).length;
    return hit
      ? `Smoke and noise would scare the animals away from ${hit} gatherer camp${hit === 1 ? "" : "s"} next to it (${loss}% less food).`
      : null;
  }
  return scaredByFire(state, tile, building)
    ? `A campfire next to it scares off the animals: this camp would make ${loss}% less food.`
    : null;
}

// How much rain falls, from forest cover: forests bring rain. Fields grow this share.
// In the great drought it all but stops; standing forest still holds a little.
export function rainfall(state: GameState): number {
  if (inDrought(state)) return DROUGHT.rain + DROUGHT.forestRain * forestCover(state);
  return FARM_RAIN.minRain + (1 - FARM_RAIN.minRain) * forestCover(state);
}

// ---- Classical era: water, towns, trade, the drought -------------------------

export function touchesRiver(state: GameState, tile: Tile) {
  return state.tiles.some((t) => t.terrain === "river" && hexDistance(t, tile) === 1);
}

// Why a building can't be planned here: anything but not being able to afford
// it yet (plans wait for that), or another plan already on the tile.
export function planError(state: GameState, tile: Tile, def: BuildingDef): string | null {
  if ((state.plans ?? []).some((p) => p.tile === tile.id)) return "Already planned here";
  const why = placementError(state, tile, def);
  return why === "Not enough resources" ? null : why;
}

// Build what was planned, oldest first, as soon as it can be afforded. A plan
// that can no longer go there (the tile was built on, burned...) is dropped;
// one we can't afford yet waits, and so do the plans after it, so they go up
// in the order they were laid out.
function buildPlans(state: GameState): GameState {
  let next = state;
  for (const plan of state.plans ?? []) {
    const def = BUILDINGS_BY_ID[plan.building];
    const tile = next.tiles[plan.tile];
    const why = def && tile ? placementError(next, tile, def) : "gone";
    if (why === "Not enough resources") break;
    next = { ...next, plans: (next.plans ?? []).filter((p) => p.tile !== plan.tile) };
    if (!why) next = reducer(next, { type: "place", tileId: plan.tile, buildingId: plan.building });
  }
  return next;
}

// Fresh water an aqueduct can start from: the river, a marsh, or a spring at
// the foot of a mountain. Never the sea: it is salty.
export function touchesFreshWater(state: GameState, tile: Tile) {
  return state.tiles.some((t) => (t.terrain === "river" || t.terrain === "marsh" || t.terrain === "mountain") && hexDistance(t, tile) === 1);
}

// A short walk from the river (for everyday water in the Stone and Ancient Ages).
export function nearRiver(state: GameState, tile: Tile) {
  return state.tiles.some((t) => t.terrain === "river" && hexDistance(t, tile) <= DRINKING.near);
}

// The drought is on (after the warning, before the rains return).
export function inDrought(state: GameState) {
  const d = state.drought;
  return !!d && state.tick >= d.startTick && state.tick < d.endTick;
}

// ---- Connections -----------------------------------------------------------

// Aqueducts carry river water: one touching the river, and every aqueduct
// joined to it in a chain of touching tiles. Only these bring water.
export function linkedAqueducts(state: GameState): Tile[] {
  const all = state.tiles.filter((t) => t.building === "aqueduct");
  const linked = all.filter((t) => touchesFreshWater(state, t));
  const seen = new Set(linked.map((t) => t.id));
  for (let i = 0; i < linked.length; i++)
    for (const t of all)
      if (!seen.has(t.id) && hexDistance(t, linked[i]) === 1) {
        seen.add(t.id);
        linked.push(t);
      }
  return linked;
}

// What a building here gets from the buildings it touches (CONNECTIONS).
export function connections(state: GameState, tile: Tile, building = tile.building) {
  const next = state.tiles.filter((t) => t.building && t.id !== tile.id && hexDistance(t, tile) === 1);
  const out: { with: string[]; bonus: number; room?: number; why: string }[] = [];
  for (const c of CONNECTIONS) {
    if (c.building !== building) continue;
    const touching = next.filter((t) => c.to.includes(t.building!));
    if (!touching.length) continue;
    out.push({ with: [...new Set(touching.map((t) => t.building!))], bonus: Math.min(c.max, c.bonus * touching.length), why: c.why });
  }
  if (building && STREET.homes.includes(building)) {
    const homes = next.filter((t) => STREET.homes.includes(t.building!));
    const room = Math.max(1, Math.round(homeRoom({ ...tile, building }) * STREET.share));
    if (homes.length >= STREET.touching) out.push({ with: [...new Set(homes.map((t) => t.building!))], bonus: 0, room, why: STREET.why });
  }
  return out;
}

// Homes in a street (STREET): the extra room they hold between them.
function streetRoom(state: GameState) {
  return state.tiles
    .filter((t) => t.building && STREET.homes.includes(t.building) && (t.worn ?? 0) < 1)
    .reduce((sum, t) => sum + (connections(state, t).find((c) => c.room)?.room ?? 0), 0);
}

export function connectionBonus(state: GameState, tile: Tile) {
  return connections(state, tile).reduce((sum, c) => sum + c.bonus, 0);
}

// For the placement card: what this building would connect to here.
export function connectionNote(state: GameState, tile: Tile, building: string): string | null {
  const parts = connections(state, tile, building).map(
    (c) => `${c.with.map((id) => BUILDINGS_BY_ID[id]?.name ?? id).join(" and ")} next door: ${c.room ? `+${c.room} room` : `+${Math.round(c.bonus * 100)}%`} (${c.why})`,
  );
  // And what it would do for its neighbours.
  const helps = [...new Set(state.tiles
    .filter((t) => t.building && hexDistance(t, tile) === 1 && CONNECTIONS.some((c) => c.building === t.building && c.to.includes(building)))
    .map((t) => BUILDINGS_BY_ID[t.building!]?.name ?? t.building!))];
  if (helps.length) parts.push(`Helps the ${helps.join(" and ")} next door`);
  if (clearsForest(state, tile, building)) parts.push(`Fells the trees here first: +${clearLandWood(tile)} wood, −${CLEAR_LAND.sustainability} Sustainability`);
  if (building === "walls") {
    const guarded = burnable(state).filter((t) => hexDistance(t, tile) <= WALLS.reach).length;
    parts.push(guarded ? `Guards ${guarded} building${guarded === 1 ? "" : "s"} from raiders' torches` : "Nothing to guard here yet: build walls next to the buildings you want to keep safe");
  }
  if (everydayWater(state) && BUILDINGS_BY_ID[building]?.housing && nearRiver(state, tile)) parts.push("Near the river: its people always have water");
  // A home that turns the homes beside it into a street.
  if (STREET.homes.includes(building)) {
    const isHome = (t: Tile) => !!t.building && STREET.homes.includes(t.building) && t.id !== tile.id;
    const joins = state.tiles.filter((t) => isHome(t) && hexDistance(t, tile) === 1 && state.tiles.filter((o) => isHome(o) && o.id !== t.id && hexDistance(o, t) === 1).length + 1 === STREET.touching);
    if (joins.length) parts.push(`Makes a street with the home${joins.length > 1 ? "s" : ""} next door: they hold more people`);
  }
  if (building === "aqueduct" && !touchesRiver(state, tile) && linkedAqueducts(state).some((t) => hexDistance(t, tile) === 1))
    parts.push(`Joins the aqueduct next to it and carries the river water further (+${WATER.chainPeople} people with water)`);
  return parts.length ? `Connects: ${parts.join(". ")}.` : null;
}

// Pairs of touching buildings that help each other, for drawing the links.
export function connectedPairs(state: GameState): [Tile, Tile, "water" | "path" | "wall"][] {
  const out: [Tile, Tile, "water" | "path" | "wall"][] = [];
  const linked = linkedAqueducts(state);
  for (let i = 0; i < linked.length; i++)
    for (let j = i + 1; j < linked.length; j++) if (hexDistance(linked[i], linked[j]) === 1) out.push([linked[i], linked[j], "water"]);
  const built = state.tiles.filter((t) => t.building);
  for (const a of built)
    for (const c of CONNECTIONS)
      if (c.building === a.building)
        for (const b of built)
          if (c.to.includes(b.building!) && hexDistance(a, b) === 1 && !out.some(([x, y]) => (x.id === b.id && y.id === a.id) || (x.id === a.id && y.id === b.id)))
            out.push([a, b, "path"]);
  // Stone walls next to each other join into one wall.
  const wallTiles = built.filter((t) => t.building === "walls");
  for (let i = 0; i < wallTiles.length; i++)
    for (let j = i + 1; j < wallTiles.length; j++) if (hexDistance(wallTiles[i], wallTiles[j]) === 1) out.push([wallTiles[i], wallTiles[j], "wall"]);
  // Streets: a path between touching homes when one of them is in a street.
  const homes = built.filter((t) => STREET.homes.includes(t.building!));
  for (let i = 0; i < homes.length; i++)
    for (let j = i + 1; j < homes.length; j++)
      if (hexDistance(homes[i], homes[j]) === 1 && [homes[i], homes[j]].some((h) => connections(state, h).some((c) => c.room)))
        out.push([homes[i], homes[j], "path"]);
  return out;
}

// Where a building reaches, for the map while placing it: `harm` areas are
// tinted red, the rest green, and the buildings it affects (`hits`) stronger.
export function effectAreas(building: string): { range: number; harm: boolean; hits: string[] }[] {
  const homes = ["hut", "house", "townhouse", "apartments"];
  const out: { range: number; harm: boolean; hits: string[] }[] = [];
  const def = BUILDINGS_BY_ID[building];
  if (building === "quarry") out.push({ range: QUARRY_DUST.range, harm: true, hits: QUARRY_DUST.hits });
  if (building === "campfire") out.push({ range: FIRE_SCARE.range, harm: true, hits: ["gatherer", "hut", "house"] });
  if (def?.smog) out.push({ range: SMOG.range, harm: true, hits: homes });
  if (building === "aqueduct") out.push({ range: WATER.aqueductReach, harm: false, hits: ["farm"] });
  // What a wall guards from raiders' torches.
  if (building === "walls")
    out.push({ range: WALLS.reach, harm: false, hits: Object.keys(BUILDINGS_BY_ID).filter((id) => !["campfire", "warcamp", "quarry", "walls", "watchfire"].includes(id)) });
  if (building === "watermill") out.push({ range: WATER.millReach, harm: false, hits: ["farm"] });
  if (building === "windmill") out.push({ range: FARMING.windmillReach, harm: false, hits: ["farm"] });
  if (building === "park") out.push({ range: SMOG.parkRange, harm: false, hits: homes });
  const partners = new Set<string>();
  for (const c of CONNECTIONS) {
    if (c.building === building) c.to.forEach((id) => partners.add(id));
    if (c.to.includes(building)) partners.add(c.building);
  }
  if (partners.size) out.push({ range: 1, harm: false, hits: [...partners] });
  return out;
}

// Is this tile within reach of a building of this kind?
function near(state: GameState, tile: Tile, building: string, reach: number) {
  return state.tiles.some((t) => t.building === building && hexDistance(t, tile) <= reach);
}

// A field's soil: fresh, tired (farmed too long without rest), resting
// fallow, or rotated in turn (Three-Field Rotation, never tires).
export function soilOf(state: GameState, tile: Tile): "fresh" | "tired" | "resting" | "rotation" | null {
  if (tile.building !== "farm") return null;
  // General mode: the King's stewards keep the fields.
  if (state.mode === "general") return "fresh";
  if (state.researched.includes("three-field")) return "rotation";
  if (state.tick < (state.fallow?.[tile.id] ?? -1)) return "resting";
  // The Stone Age's first fields are new, rich land: soil only tires from the
  // Ancient era, and each new era starts the count again.
  if (state.era === 0) return "fresh";
  const sown = Math.max(state.sown?.[tile.id] ?? -Infinity, state.eraStartTick ?? -Infinity);
  return Number.isFinite(sown) && state.tick - sown >= FALLOW.tiredAfter ? "tired" : "fresh";
}

// How much a field grows: rain, canals, aqueducts and mills, and seed grain eaten in a famine.
export function farmFactor(state: GameState, tile: Tile) {
  const canal = state.tiles.some((t) => t.building === "canal" && hexDistance(t, tile) === 1) ? 1.5 : 1;
  const watered = linkedAqueducts(state).some((t) => hexDistance(t, tile) <= WATER.aqueductReach);
  const mill = near(state, tile, "watermill", WATER.millReach) ? 1 + WATER.millFarm : 1;
  // In the drought, a field an aqueduct waters still gets most of its water.
  const water = watered && inDrought(state) ? Math.max(rainfall(state), DROUGHT.aqueductFarm) : rainfall(state);
  // A flood leaves rich silt behind: the field grows more for a while.
  const silt = state.tick < (state.silt?.[tile.id] ?? 0) ? 1 + DISASTER_HITS.flood.silt : 1;
  const wind = near(state, tile, "windmill", FARMING.windmillReach) ? 1 + FARMING.windmill : 1;
  const plough = (state.researched.includes("heavy-plough") ? FARMING.plough : 1) * (state.researched.includes("three-field") ? FARMING.rotation : 1);
  const soil = soilOf(state, tile);
  const rest = soil === "resting" ? 0 : soil === "tired" ? FALLOW.tiredYield : 1;
  return rest * canal * mill * wind * plough * silt * (watered ? 1 + WATER.aqueductFarm : 1) * water * (seedEaten(state) ? 1 - FAMINE.seed.farmLoss : 1);
}

// Stone and Ancient Ages: people drink every day (DRINKING), from the springs,
// homes beside the river and, with Pottery, water carried in jars.
export function everydayWater(state: GameState) {
  return state.mode !== "last" && state.era <= DRINKING.untilEra;
}

// Pottery & Storage (an Ancient advancement) would carry water for more: only
// worth suggesting once it can be researched.
const potteryHelps = (state: GameState) =>
  !state.researched.includes("pottery") && state.era >= (TREE.find((n) => n.id === "pottery")?.era ?? 1);

// How many people have water: every day in the Stone and Ancient Ages; later
// only the drought tests it (springs, wells and aqueducts).
export function waterSupply(state: GameState) {
  if (everydayWater(state)) {
    const riverside = state.tiles.filter((t) => homeRoom(t) > 0 && nearRiver(state, t)).reduce((sum, t) => sum + homeRoom(t), 0);
    return WATER.base + riverside + (state.researched.includes("pottery") ? DRINKING.pots : 0) + (countBuildings(state).well ?? 0) * WATER.well;
  }
  const c = countBuildings(state);
  const linked = linkedAqueducts(state);
  // Aqueducts joined in a chain bring a little more water each.
  const chained = linked.filter((a) => linked.some((b) => b.id !== a.id && hexDistance(a, b) === 1)).length;
  const well = WATER.well + (state.researched.includes("hydraulics") ? WATER.deepWell : 0);
  return WATER.base + (c.well ?? 0) * well + linked.length * WATER.aqueduct + chained * WATER.chainPeople;
}

// How much a town with no water at all loses in happiness.
const thirstMood = (state: GameState) => (everydayWater(state) ? DRINKING.thirstMood : DROUGHT.thirstMood);

// Share of the town with no water: every day in the Stone and Ancient Ages
// (after the tutorial), later only in the drought.
export function thirstShare(state: GameState) {
  if (state.population <= 0) return 0;
  if (everydayWater(state)) {
    if (state.tutorialStep < TUTORIAL.length) return 0;
  } else if (!inDrought(state)) return 0;
  return Math.max(0, 1 - waterSupply(state) / state.population);
}

// Share of the town with clean streets (latrines and baths). Only matters once
// there are Town Houses: that's when a village becomes a crowded town.
export function sanitation(state: GameState) {
  const c = countBuildings(state);
  if (!c.townhouse) return 1;
  return Math.min(1, ((c.latrine ?? 0) * TOWN.latrine + (c.baths ?? 0) * TOWN.baths) / Math.max(1, state.population));
}

// What a Classical water or town building placed here would do, for the placement card.
export function townNote(state: GameState, tile: Tile, building: string): string | null {
  const counts = countBuildings(state);
  const fields = (reach: number) => state.tiles.filter((t) => t.building === "farm" && hexDistance(t, tile) <= reach).length;
  switch (building) {
    case "aqueduct": {
      const n = fields(WATER.aqueductReach);
      return n
        ? `Waters ${n} field${n === 1 ? "" : "s"} within ${WATER.aqueductReach} tiles (+${WATER.aqueductFarm * 100}%, and they keep most of their harvest in a drought).`
        : `No fields within ${WATER.aqueductReach} tiles to water. It still brings water to ${WATER.aqueduct} people.`;
    }
    case "watermill": {
      const n = fields(WATER.millReach);
      return `Grinds grain for ${n} field${n === 1 ? "" : "s"} within ${WATER.millReach} tiles.`;
    }
    case "farm":
      return linkedAqueducts(state).some((t) => hexDistance(t, tile) <= WATER.aqueductReach) ? "An aqueduct waters this field: +20%, and it keeps most of its harvest in a drought." : null;
    case "well":
      return (counts.well ?? 0) >= WATER.wellsFree
        ? `Already ${counts.well} wells: each one past ${WATER.wellsFree} dries out the land (−${WATER.wellSustain} Sustainability).`
        : null;
    case "townhouse": {
      const clean = (counts.latrine ?? 0) * TOWN.latrine + (counts.baths ?? 0) * TOWN.baths;
      return clean < state.population ? "Not enough latrines for everyone: in a packed town sickness spreads faster." : null;
    }
    default:
      return null;
  }
}

// ---- Hard mode: wear and repairs ---------------------------------------------

export function wearsOut(state: GameState) {
  return state.difficulty === "hard";
}

// How much of its output a building still makes: full until it's `slows` worn,
// then less and less, nothing once broken.
export function wearFactor(tile: Tile) {
  const w = tile.worn ?? 0;
  if (w >= 1) return 0;
  return w <= WEAR.slows ? 1 : 1 - (w - WEAR.slows) / (1 - WEAR.slows);
}

export function repairCost(state: GameState, tile: Tile): Partial<Resources> {
  const def = BUILDINGS_BY_ID[tile.building ?? ""];
  if (!def) return {};
  const cost = buildingCost(state, def);
  return Object.fromEntries(
    Object.entries(cost).map(([k, v]) => [k, Math.max(1, Math.ceil((v ?? 0) * WEAR.repairShare * Math.max(0.3, tile.worn ?? 0)))]),
  );
}

// Every building wears a little each tick (Hard only).
function wearBuildings(state: GameState): GameState {
  if (!wearsOut(state) || state.tutorialStep < TUTORIAL.length) return state;
  let broke: string | null = null;
  const tiles = state.tiles.map((t) => {
    if (!t.building || t.building === "campfire") return t;
    const rate = WEAR.perTick * (WEAR.busyBuildings.includes(t.building) ? WEAR.busy : WEAR.sturdyBuildings.includes(t.building) ? WEAR.sturdy : 1);
    const worn = Math.min(1, (t.worn ?? 0) + rate);
    if (worn >= 1 && (t.worn ?? 0) < 1) broke = BUILDINGS_BY_ID[t.building].name;
    return { ...t, worn };
  });
  return {
    ...state,
    tiles,
    log: broke ? [`A ${broke} has broken down. Click it to repair it.`, ...state.log].slice(0, 30) : state.log,
  };
}

// Caravans can leave from each Market once Silk Road Contact is known.
// ---- Medieval era: landmark, kingdoms, ships and outposts, the Black Death ---

// The classic map's two kingdoms: their island, temper and colours.
const CLASSIC_KINGDOMS: Record<string, { island: number; temper: Temper; sail: string; stripe: string; tunic: string }> = {
  steppe: { island: 1, temper: "traders", sail: "#2a9d8f", stripe: "#e9c46a", tunic: "#2a7d73" },
  reach: { island: 2, temper: "proud", sail: "#5b2a86", stripe: "#c9a227", tunic: "#4b2470" },
};

export interface KingdomInfo {
  id: KingdomId;
  // "the Silk Steppe", "the Velmari".
  name: string;
  blurb: string;
  island: number;
  // Where their island is (its middle) and what it is called.
  isle: { name: string; x: number; z: number } | null;
  temper: Temper;
  // Rings of islands out from home (further peoples are stronger and richer).
  ring: number;
  start: number;
  sail: string;
  stripe: string;
  tunic: string;
}

// Who a kingdom is: the classic map's two, or a people of the endless world.
export function kingdomInfo(state: GameState, id: KingdomId): KingdomInfo {
  const classic = CLASSIC_KINGDOMS[id];
  if (classic) {
    const isle = ISLANDS[classic.island];
    // Independence: the Eastern Reach is the old Crown.
    const crown = state.mode === "free" && id === FREE.crown;
    return { id, name: crown ? FREE.crownName : KINGDOMS[id].name, blurb: crown ? FREE.crownBlurb : KINGDOMS[id].blurb, isle: { name: isle.name, x: isle.x, z: isle.z }, ring: 1, start: KINGDOMS[id].start, ...classic };
  }
  const far = farRealmIndex(id);
  if (far !== null) {
    const f = farRealm(state.seed, far);
    return {
      id,
      name: f.name,
      blurb: `${TEMPERS[f.temper].blurb} They live ${f.land}.`,
      island: -1,
      isle: null,
      temper: f.temper,
      ring: realmRing(far),
      start: TEMPERS[f.temper].start,
      sail: f.sail,
      stripe: f.stripe,
      tunic: f.tunic,
    };
  }
  const island = islandOfKingdom(id) ?? -1;
  const isle = state.world ? isleById(state.world.seed, island) : null;
  const people = isle?.people;
  const temper = people?.temper ?? "proud";
  return {
    id,
    name: people?.name ?? "a people from far away",
    blurb: TEMPERS[temper].blurb,
    island,
    isle: isle ? { name: isle.name, x: isle.x, z: isle.z } : null,
    temper,
    ring: isle?.ring ?? 1,
    start: TEMPERS[temper].start,
    sail: people?.sail ?? "#8a8a8a",
    stripe: people?.stripe ?? "#3d3d3d",
    tunic: people?.tunic ?? "#5a5a5a",
  };
}

export const kingdomName = (state: GameState, id: KingdomId) => kingdomInfo(state, id).name;
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

// ---- The far realms and the weapon ages (REALMS) ----

// Where the far realms and weapon ages play: the main game from the Middle
// Ages, and General mode.
export const realmsOn = (state: GameState) => !state.mp && !state.speedrun && (state.mode === "general" || (!state.mode && state.era >= 3));
export const weaponAge = (state: GameState) => state.realms?.age ?? 0;
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const roman = (n: number) => (n <= 10 ? ROMAN[n] : String(n));
export function weaponAgeName(age: number) {
  const list = REALMS.ages;
  return age < list.length ? list[age].name : `${list[list.length - 1].name} Mk ${roman(age - list.length + 2)}`;
}
export function weaponAgeDetail(age: number) {
  const list = REALMS.ages;
  return age < list.length ? list[age].detail : "Bigger, faster, further: the armourers never stop.";
}
// The armourers' work for the age after this one.
// (Quicker in General mode, where war is the whole game.)
export const ageNeed = (age: number, state?: GameState) =>
  state?.mode === "general" ? GENERAL.ageTicks.base + GENERAL.ageTicks.per * age : REALMS.ageTicks.base + REALMS.ageTicks.per * age;
export const fundCost = (state: GameState) => ({ currency: REALMS.fund.coins + REALMS.fund.perAge * weaponAge(state) });
// How much work one payment buys.
export const fundTicks = (state: GameState) => (state.mode === "general" ? GENERAL.fundTicks : REALMS.fund.ticks);
export function fundError(state: GameState): string | null {
  if (!realmsOn(state) || !state.realms) return "Not yet";
  if (!canAfford(state, fundCost(state))) return "Not enough to pay for it";
  return null;
}
// Paying for all the work left at once: the next weapon age right now.
export function rushCost(state: GameState) {
  const r = state.realms;
  if (!r) return { currency: 0 };
  const left = Math.max(0, ageNeed(r.age, state) - r.work);
  return { currency: Math.max(1, Math.ceil(left / fundTicks(state))) * fundCost(state).currency };
}
export function rushError(state: GameState): string | null {
  if (!realmsOn(state) || !state.realms) return "Not yet";
  if (!canAfford(state, rushCost(state))) return "Not enough to pay for it";
  return null;
}
// How much harder our army fights for its weapons.
export const weaponBoost = (state: GameState) => (realmsOn(state) ? 1 + REALMS.strength * weaponAge(state) : 1);
// How far out the n-th far realm is: the first ones near, the rest a ring
// further for each weapon age that found them.
function realmRing(n: number) {
  return n < REALMS.known ? REALMS.firstRing : REALMS.firstRing + 1 + Math.floor((n - REALMS.known) / REALMS.perAge);
}
// Learn of the next `count` far realms.
function findRealms(state: GameState, count: number): { state: GameState; found: KingdomId[] } {
  const realms = state.realms ?? { age: 0, work: 0, found: 0 };
  const found: KingdomId[] = [];
  const kingdoms = { ...(state.kingdoms ?? {}) };
  for (let i = 0; i < count; i++) {
    const id = farRealmId(realms.found + i);
    found.push(id);
    // Too far to hate us yet: even a warlike realm starts out wary.
    kingdoms[id] = { mood: Math.max(DIPLOMACY.hostile + 10, TEMPERS[farRealm(state.seed, realms.found + i).temper].start), treaty: false, met: state.tick };
  }
  return { state: { ...state, kingdoms, realms: { ...realms, found: realms.found + count } }, found };
}
// The armourers at work: a new weapon age now and then, and with it, more of
// the world within reach.
function updateRealms(state: GameState): GameState {
  if (!realmsOn(state) || state.phase !== "playing" || state.finished) return state;
  if (!state.realms) {
    // The classic map's own two kingdoms come first (the far realms never take their place).
    const { state: next, found } = findRealms({ ...withKingdoms(state), realms: { age: 0, work: 0, found: 0 } }, REALMS.known);
    return { ...next, log: [`Travellers tell of far realms across the sea: ${found.map((id) => kingdomName(next, id)).join(", ")}.`, ...next.log].slice(0, 30) };
  }
  const r = state.realms;
  const work = r.work + 1;
  if (work < ageNeed(r.age, state)) return { ...state, realms: { ...r, work } };
  return newAge(state);
}
function newAge(state: GameState): GameState {
  const r = state.realms!;
  const age = r.age + 1;
  const { state: next, found } = findRealms({ ...state, realms: { ...r, age, work: 0 } }, REALMS.perAge);
  const names = found.map((id) => kingdomName(next, id));
  return {
    ...next,
    ageNews: { age, found, tick: state.tick },
    log: [`A new weapon age: ${weaponAgeName(age)}! ${weaponAgeDetail(age)} Our ships now reach ${names.join(" and ")}.`, ...next.log].slice(0, 30),
  };
}

// Whose island this is (null: nobody's, or ours).
export function kingdomOfIsland(state: GameState, island: number): KingdomId | null {
  if (!state.world) return island === 1 ? "steppe" : island === 2 ? "reach" : null;
  return island > 0 && isleById(state.world.seed, island)?.kind === "tribe" ? kingdomIdOf(island) : null;
}

// A kingdom's army: how many warriors it keeps (growing for a while after we
// meet them, smaller after our raids), and how hard they fight all together
// (armed as well as anyone could be in this era).
export function kingdomArmy(state: GameState, id: KingdomId) {
  const info = kingdomInfo(state, id);
  const k = state.kingdoms?.[id];
  const A = KINGDOM_ARMY;
  const since = state.tick - (k?.met ?? state.eraStartTick ?? 0);
  const grown = Math.max(0, Math.min(1, since / A.growTicks));
  return Math.max(3, Math.round((A.base + A.perEra * state.era) * TEMPERS[info.temper].army * (1 + A.ring * (info.ring - 1)) * (1 + A.grow * grown) * (1 - (k?.hurt ?? 0)) * (1 + (k?.might ?? 0)) * generalThreat(state)));
}
export function kingdomDefense(state: GameState, id: KingdomId) {
  // Spies (General mode) find their weak points; a sworn ally sends men.
  return Math.round(kingdomArmy(state, id) * KINGDOM_ARMY.arms[Math.min(state.era, KINGDOM_ARMY.arms.length - 1)] * (studied(state, "spies") ? 0.88 : 1) * (pactOf(state, id) || overlordOf(state, id) ? 1 + PACTS.help : 1));
}
// Naval doctrine (General mode): warships fight twice as hard in our attacks.
const navyFactor = (state: GameState) => (studied(state, "navy") ? 2 : 1);

// What happened at sea before our landing, in a line.
export function seaFightNews(state: GameState, id: KingdomId, f: SeaFight) {
  const ship = (n: number) => `${n} ${warshipName(state).toLowerCase()}${n === 1 ? "" : "s"}`;
  const name = kingdomName(state, id);
  const fleet = (n: number) => `${name}'s fleet (${n} ${f.battle ? FLEETS[f.battle.kind].ships : "warships"})`;
  const weather = f.battle && f.battle.weather !== "calm" ? `, ${SEA_WEATHER[f.battle.weather].name.toLowerCase()}` : "";
  if (!f.ours) return `${capital(fleet(f.theirs))} fell on our landing boats with no ships of ours to guard them${f.drowned ? `: about ${Math.round(f.drowned * 100)}% of our warriors drowned` : ""}.`;
  if (!f.theirs) return `${capital(name)} has no fleet left: our ${ship(f.ours)} shelled their defenders before we landed.`;
  const won = (f.battle ? f.battle.edge > 0.5 : f.sunk > f.lost) || f.shell > 0;
  const taken = f.battle?.taken ? ` (${f.battle.taken} boarded and taken)` : "";
  return won
    ? `Sea battle${weather}: our ${ship(f.ours)} beat ${fleet(f.theirs)}: ${f.sunk} of theirs sank${f.lost ? `, we lost ${f.lost}${taken}` : ""}${f.shell >= 0.03 ? `, and our guns shelled their defenders (${Math.round(f.shell * 100)}% weaker)` : ""}${f.drowned ? `; about ${Math.round(f.drowned * 100)}% of our warriors drowned` : ""}.`
    : `Sea battle${weather}: ${fleet(f.theirs)} beat ours: we lost ${f.lost} of ${f.ours}${taken}${f.sunk ? ` and sank ${f.sunk}` : ""}${f.drowned ? `, and about ${Math.round(f.drowned * 100)}% of our warriors drowned` : ""}.`;
}

// Each kingdom keeps its own kind of fleet: traders and fishers sail fast
// raiders, proud peoples heavy warships, warlike ones love fire ships.
export function fleetKind(state: GameState, id: KingdomId): FleetKind {
  const temper = kingdomInfo(state, id).temper;
  const pick = Math.abs([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, state.seed)) % 3;
  const by: Record<string, FleetKind[]> = { traders: ["light", "mixed", "light"], peaceful: ["light", "mixed", "mixed"], proud: ["heavy", "mixed", "heavy"], warlike: ["fire", "heavy", "fire"] };
  return (by[temper] ?? ["mixed", "mixed", "mixed"])[pick];
}

// How many warships a kingdom keeps (General mode; none elsewhere), less the
// ones we sank and they have not yet rebuilt. They build to match our fleet.
export function kingdomFleet(state: GameState, id: KingdomId) {
  const k = state.kingdoms?.[id];
  if (state.mode !== "general" || !k || k.conquered) return 0;
  const info = kingdomInfo(state, id);
  const d = state.difficulty;
  const size = FLEETS[fleetKind(state, id)].size * (NAVAL.size[d] ?? 1);
  const kept = (NAVAL.base + NAVAL.perEra * state.era) * (1 + NAVAL.ring * (info.ring - 1)) * TEMPERS[info.temper].army * generalThreat(state) * size;
  const matched = warshipsOf(state) * (NAVAL.match[d] ?? 1) * FLEETS[fleetKind(state, id)].size;
  const sunk = Math.max(0, (k.sunk ?? 0) - Math.floor((state.tick - (k.sunkAt ?? state.tick)) / (NAVAL.rebuild[d] ?? 90)));
  return Math.max(0, Math.round(Math.max(kept, matched)) - sunk);
}

// Our warships against theirs, fought out in rounds (sea.ts). `coast`: near
// their shore (our landing) or ours (their invasion).
// What a sea battle is fought with (all but the dice): our ships and theirs,
// their kind of fleet, the weather, help that may come, the forts.
export type SeaInput = Omit<Parameters<typeof seaBattle>[0], "rand" | "orders" | "command">;
export function seaInput(state: GameState, id: KingdomId, rand: () => number, coast: "theirs" | "ours" = "theirs"): SeaInput {
  const ours = warshipsOf(state);
  const theirs = kingdomFleet(state, id);
  const kind = fleetKind(state, id);
  const roll = rand();
  const weather: SeaWeather = roll < 0.3 ? "calm" : roll < 0.45 ? "windUs" : roll < 0.6 ? "windThem" : roll < 0.8 ? "fog" : "storm";
  const ally = pactOf(state, id);
  const counts = countBuildings(state);
  return {
    ours,
    theirs,
    kind,
    weather,
    ourGuns: (navyFactor(state) > 1 ? NAVAL.doctrine : 1) / (NAVAL.guns[state.difficulty] ?? 1),
    coast,
    help: ally ? Math.round(kingdomFleet(state, ally) / 2) : Math.round(theirs * 0.4),
    helpName: ally ? `Ships of their ally, ${kingdomName(state, ally)},` : "Ships they held back in harbour",
    fortThem: coast === "theirs" ? 1 + Math.floor(state.era / 2) : 0,
    fortUs: coast === "ours" && ((counts.castle ?? 0) > 0 || (counts.walls ?? 0) > 0) ? 1 + Math.floor(state.era / 2) : 0,
    enemy: capital(kingdomName(state, id)),
    ship: warshipName(state).toLowerCase(),
  };
}
const fightOf = (input: SeaInput, battle: SeaBattle): SeaFight & { edge: number; transports: number } =>
  !input.ours && !input.theirs
    ? { ours: 0, theirs: 0, sunk: 0, lost: 0, shell: 0, drowned: 0, edge: 0, transports: 0 }
    : { ours: input.ours, theirs: battle.theirs, sunk: battle.sunk, lost: battle.lost, shell: battle.shell, drowned: battle.drowned, edge: battle.edge, transports: battle.transports, battle };
// Fought by our captains, start to end.
export function seaFight(state: GameState, id: KingdomId, rand: () => number, coast: "theirs" | "ours" = "theirs"): SeaFight & { edge: number; transports: number } {
  const input = seaInput(state, id, rand, coast);
  return fightOf(input, seaBattle({ ...input, rand }));
}
// Our landing's sea battle, commanded round by round (assault.seaPlay):
// replayed from its seed with the orders given so far.
export function seaPlayed(play: { seed: number; input: SeaInput; orders: SeaOrder[] }, command = true) {
  return seaBattle({ ...play.input, rand: mulberry32(play.seed), orders: play.orders, command });
}
// The sea battle is over: ships lost and sunk, and the landing goes ahead.
function seaSettled(state: GameState, input: SeaInput, battle: SeaBattle): GameState {
  const a = state.assault;
  if (!a) return state;
  const fought = fightOf(input, battle);
  // (Ships we boarded and took sail home with us.)
  const at = sinkTheirs({ ...state, warships: Math.max(0, warshipsOf(state) - input.ours + (battle.left ?? input.ours - fought.lost)) }, a.kingdom, fought.sunk);
  return {
    ...at,
    assault: { ...a, seaPlay: undefined, sea: { ours: fought.ours, theirs: fought.theirs, sunk: fought.sunk, lost: fought.lost, shell: fought.shell, drowned: fought.drowned, battle: fought.battle, commanded: true } },
    log: [seaFightNews(state, a.kingdom, fought), ...state.log].slice(0, 30),
  };
}

// Their ships that went down: they take a while to rebuild.
function sinkTheirs(state: GameState, id: KingdomId, sunk: number): GameState {
  if (!sunk || !state.kingdoms?.[id]) return state;
  const k = state.kingdoms[id];
  const left = Math.max(0, (k.sunk ?? 0) - Math.floor((state.tick - (k.sunkAt ?? state.tick)) / (NAVAL.rebuild[state.difficulty] ?? 90)));
  return { ...state, general: state.general ? { ...state.general, sunk: (state.general.sunk ?? 0) + sunk } : state.general, kingdoms: { ...state.kingdoms, [id]: { ...k, sunk: left + sunk, sunkAt: state.tick } } };
}
// Field surgeons (General mode): a third fewer of ours die in our attacks.
const surgeons = (state: GameState, fell: number) => (studied(state, "surgeons") ? Math.round(fell * (2 / 3)) : fell);
// What a raid party meets: the warriors guarding their stores.
export function kingdomRaidDefense(state: GameState, id: KingdomId) {
  return Math.max(2, Math.round(kingdomDefense(state, id) * KINGDOM_ARMY.raidShare));
}
// What a won raid brings home: more in later eras and from further away.
export function kingdomLoot(state: GameState, id: KingdomId): Partial<Resources> {
  const info = kingdomInfo(state, id);
  const worth = (KINGDOM_ARMY.lootBase + KINGDOM_ARMY.lootPerEra * state.era) * (1 + KINGDOM_ARMY.ring * (info.ring - 1));
  return Object.fromEntries(Object.entries(TEMPERS[info.temper].loot).map(([r, share]) => [r, Math.round(worth * (share ?? 0))]));
}

// Our landmark: every stage paid for and the masons done.
export function landmarkDone(state: GameState) {
  const l = state.landmark;
  return !!l && l.stage >= 3 && state.tick >= l.readyTick;
}

// Is this building's bonus on? A landmark being built in stages only counts
// once it's finished; one bought whole in the Medieval era counts at once.
export function landmarkWorking(state: GameState, id: string) {
  if (!BUILDINGS_BY_ID[id]?.landmark) return false;
  if (!state.tiles.some((t) => t.building === id)) return false;
  return state.landmark?.kind !== id || landmarkDone(state);
}

// The next stage's cost (null when all three are paid for or it isn't placed).
export function nextStageCost(state: GameState): Partial<Resources> | null {
  const l = state.landmark;
  if (!l || l.stage < 1 || l.stage >= 3) return null;
  return buildingCost(state, { ...BUILDINGS_BY_ID[l.kind], cost: LANDMARKS[l.kind].stages[l.stage] });
}

export function stageError(state: GameState): string | null {
  const cost = nextStageCost(state);
  if (!cost) return "Nothing left to build";
  if (state.tick < (state.landmark?.readyTick ?? 0)) return "The masons are still at work";
  if (!canAfford(state, cost)) return "Not enough resources";
  return null;
}

export type Mood = "friendly" | "wary" | "hostile";
export function moodOf(mood: number): Mood {
  return mood >= DIPLOMACY.friendly ? "friendly" : mood <= DIPLOMACY.hostile ? "hostile" : "wary";
}

// The classic kingdoms' parts, played in an endless world by the peoples we
// know: "steppe" by the friendliest, "reach" by the one that likes us least.
function standIn(state: GameState, role: KingdomId): KingdomId | null {
  if (!state.world || state.kingdoms?.[role]) return state.kingdoms?.[role] ? role : null;
  const known = Object.entries(state.kingdoms ?? {}).filter(([, k]) => !k.conquered);
  if (!known.length) return null;
  const sorted = known.sort((a, b) => b[1].mood - a[1].mood);
  return role === "steppe" ? sorted[0][0] : role === "reach" ? sorted[sorted.length - 1][0] : null;
}

function changeMood(state: GameState, change: Partial<Record<KingdomId, number>>): GameState {
  if (!state.kingdoms) return state;
  const kingdoms = { ...state.kingdoms };
  for (const [role, by] of Object.entries(change) as [KingdomId, number][]) {
    const id = standIn(state, role);
    const k = id ? kingdoms[id] : undefined;
    if (!id || !k || by === undefined) continue;
    const mood = Math.max(-100, Math.min(100, k.mood + by));
    // A treaty breaks if relations turn sour.
    kingdoms[id] = { ...k, mood, treaty: k.treaty && mood >= 0 };
  }
  return { ...state, kingdoms };
}

export function giftCost(state: GameState, kingdom: KingdomId): Partial<Resources> {
  const sent = tallyOf(state, "gifts");
  const proud = kingdomInfo(state, kingdom).temper === "proud" || kingdomInfo(state, kingdom).temper === "warlike";
  // Before coins, gifts are food and furs (well, wood).
  if (state.era === 0) return { food: 20 + Math.min(4, sent) * 8 + (proud ? 6 : 0), wood: 10 };
  return { currency: DIPLOMACY.gift.coins + Math.min(4, sent) * DIPLOMACY.gift.more + (proud ? 10 : 0) };
}

export function giftError(state: GameState, kingdom: KingdomId): string | null {
  const k = state.kingdoms?.[kingdom];
  if (!k) return "Not yet";
  if (k.conquered) return "It is ours now";
  if (state.tick < (k.giftTick ?? -Infinity) + DIPLOMACY.gift.wait) return "Our envoy is still on the way";
  if (!canAfford(state, giftCost(state, kingdom))) return state.era === 0 ? "Not enough food and wood" : "Not enough coins";
  return null;
}

export function treatyError(state: GameState, kingdom: KingdomId): string | null {
  const k = state.kingdoms?.[kingdom];
  if (!k) return "Not yet";
  if (k.conquered) return "It is ours now";
  if (k.treaty) return "We already have a treaty";
  if (state.general?.war.includes(kingdom)) return "We are at war with them";
  if (state.mode === "free" && kingdom === FREE.crown && !state.free?.recognised) return "The Crown will not sign until it gives up";
  if (!state.researched.includes("diplomacy")) return "Learn Diplomacy first";
  if (moodOf(k.mood) !== "friendly") return "They must be friendly first";
  if (!canAfford(state, { currency: DIPLOMACY.treaty.coins })) return "Not enough coins";
  return null;
}

// ---- Raiding a kingdom ----

// How many warriors a raid sends, and how hard they fight together.
export function raidParty(state: GameState) {
  const sent = Math.floor(state.soldiers * KINGDOM_RAID.share);
  const perWarrior = state.soldiers ? armyPower(state) / state.soldiers : 0;
  // Our warships sail with them.
  return { sent, strength: sent * perWarrior + warshipsOf(state) * WARSHIP.raid * navyFactor(state) * armsFactor(state) };
}

// The chance (0-1) that a raid on this kingdom succeeds, given the luck roll.
export function raidOdds(state: GameState, kingdom: KingdomId) {
  const { strength } = raidParty(state);
  if (!strength) return 0;
  const need = (kingdomRaidDefense(state, kingdom) * foeArms(state) * DIFFICULTIES[state.difficulty].raiders) / strength;
  return Math.max(0, Math.min(1, (1.25 - need) / 0.5));
}

// Conquest: the whole army against the kingdom (CONQUEST).
function conquestStrength(state: GameState) {
  return (armyPower(state) + mercPower(state) + warshipsOf(state) * WARSHIP.raid * navyFactor(state) * armsFactor(state)) * siegeBoost(state);
}

export function conquestOdds(state: GameState, kingdom: KingdomId) {
  const strength = conquestStrength(state);
  if (!strength) return 0;
  const need = (kingdomDefense(state, kingdom) * foeArms(state) * DIFFICULTIES[state.difficulty].raiders) / strength;
  return Math.max(0, Math.min(1, (1.25 - need) / 0.5));
}

export function conquestError(state: GameState, kingdom: KingdomId): string | null {
  const k = state.kingdoms?.[kingdom];
  if (!k) return "Not yet";
  if (k.conquered) return "It is ours already";
  if (state.plague) return "Not while the plague is coming";
  if (state.raid || state.legion) return "We are under attack ourselves";
  if (state.assault) return "Our warriors are already at sea";
  if (haltOf(state)) return haltOf(state)!.why;
  if (k.treaty) return "We have a treaty with them";
  if (state.general && !state.general.war.includes(kingdom)) return "Declare war on them first";
  if (recoveringFor(state) > 0) return `Our warriors are still recovering (${Math.ceil(recoveringFor(state) * tickSeconds(state))} s)`;
  if (state.soldiers < CONQUEST.minWarriors) return `Need at least ${CONQUEST.minWarriors} warriors`;
  return null;
}

function conquer(state: GameState, kingdom: KingdomId, fought?: { won: boolean; fell: number; slain?: number }): GameState {
  const strength = conquestStrength(state);
  const luck = 0.75 + mulberry32(state.seed + state.tick * 73)() * 0.5;
  const won = fought ? fought.won : strength * luck >= kingdomDefense(state, kingdom) * foeArms(state) * DIFFICULTIES[state.difficulty].raiders;
  const fell = surgeons(state, fought ? Math.min(state.soldiers, fought.fell) : Math.min(state.soldiers, Math.max(1, Math.round(state.soldiers * (won ? CONQUEST.losses.won : CONQUEST.losses.lost)))));
  const name = kingdomName(state, kingdom);
  const counted = bumpStats(state, (st) => {
    st.deaths.battle += fell;
  });
  const soldiers = state.soldiers - fell;
  const kingdoms = { ...state.kingdoms! };
  if (won) {
    kingdoms[kingdom] = { ...kingdoms[kingdom], conquered: true, treaty: false, mood: 0, unrest: kingdoms[kingdom].rebel || kingdoms[kingdom].vassalOf ? LATE.unrest.retaken : 0, warned: false, garrison: 0, rebel: false, vassalOf: undefined, siege: undefined, might: 0 };
    // The other kingdom fears we are next.
    for (const id of Object.keys(kingdoms) as KingdomId[])
      if (id !== kingdom && !kingdoms[id].conquered) kingdoms[id] = { ...kingdoms[id], treaty: false, mood: Math.max(-100, kingdoms[id].mood + CONQUEST.fear) };
  } else kingdoms[kingdom] = { ...kingdoms[kingdom], treaty: false, mood: Math.max(-100, Math.min(DIPLOMACY.hostile - 10, kingdoms[kingdom].mood + KINGDOM_RAID.mood)), hurt: Math.min(0.6, (kingdoms[kingdom].hurt ?? 0) + KINGDOM_ARMY.hurt / 2) };
  const island = kingdomInfo(state, kingdom).island;
  const heard = slew(generalHears(counted, won ? "conquered" : "conquestLost"), fought ? (fought.slain ?? 0) : kingdomDefense(state, kingdom) * (won ? 0.5 : 0.2));
  return withMeters({
    ...heard,
    // The siege engines are used up at their walls, win or lose.
    general: heard.general ? { ...heard.general, siege: 0 } : heard.general,
    soldiers,
    spearmen: Math.min(spearmenOf(state), soldiers),
    kingdoms,
    outposts: won && island >= 0 && !(state.outposts ?? []).includes(island) ? [...(state.outposts ?? []), island] : state.outposts,
    revenge: won ? (state.revenge?.kingdom === kingdom ? null : state.revenge) : { kingdom, tick: state.tick + KINGDOM_RAID.revengeTicks },
    nextRaidTick: won ? state.nextRaidTick : Math.min(state.nextRaidTick, state.tick + KINGDOM_RAID.revengeTicks),
    raidedTick: state.tick,
    // Their land revealed: it is ours to see now.
    tiles: won && island >= 0 ? state.tiles.map((t) => (t.island === island && !t.revealed ? { ...t, revealed: true } : t)) : state.tiles,
    modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + CONQUEST.happiness },
    log: [
      won
        ? `We conquered ${name}! ${island >= 0 ? "Their island is ours to build on and they" : "Their far lands are ours now and"} pay tribute every day. ${fell} of our warriors fell, and our people mourn them. The others fear we are next.`
        : `Our army could not take ${name}: ${fell} warriors fell, though they hurt the defenders too. Now they are coming for revenge.`,
      ...state.log,
    ].slice(0, 30),
  });
}

// ---- Assaults: raiding or conquering a people, fought out on their island ----

// The ground on their island: what most of it is (forest, hills, a river...).
function islandBiome(state: GameState, kingdom: KingdomId): Biome {
  const island = kingdomInfo(state, kingdom).island;
  const land = state.tiles.filter((t) => t.island === island && isLand(t.terrain));
  if (!land.length) return (["grass", "forest", "hills", "open", "rocky"] as Biome[])[Math.abs(hashString(kingdom)) % 5];
  const share = (...terrains: string[]) => land.filter((t) => terrains.includes(t.terrain)).length / land.length;
  if (share("river") > 0.05) return "river";
  if (share("marsh") > 0.15) return "marsh";
  if (share("forest") > 0.35) return "forest";
  if (share("mountain") > 0.15) return "rocky";
  if (share("hills") > 0.2) return "hills";
  if (share("beach", "steppe") > 0.4) return "open";
  return "grass";
}
function hashString(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}
// Who sails: for a raid, the raiding party (a share of the warriors, each
// kind in proportion); for a conquest, everyone, and the mercenaries. Walls
// and towers stay at home.
export function assaultRoster(state: GameState, mode: "raid" | "conquer"): { roster: Roster; usBoost: number; scale: number; share: number } {
  const base = battleRoster(state);
  const share = mode === "raid" ? KINGDOM_RAID.share : 1;
  const roster: Roster = {};
  for (const k of ["warrior", "spearman", "archer", "rider", "merc"] as const) {
    const n = Math.round((base.roster[k] ?? 0) * (k === "merc" && mode === "raid" ? 0 : share));
    if (n) roster[k] = n;
  }
  // Some drowned when their fleet beat ours at sea.
  const drowned = state.assault?.sea?.drowned ?? 0;
  if (drowned) for (const k of ["warrior", "spearman", "archer", "rider", "merc"] as const) if (roster[k]) roster[k] = Math.max(0, Math.round(roster[k]! * (1 - drowned)));
  roster.chief = 1;
  // Siege engines help at their walls: in General mode they are on the
  // field (with the field guns), elsewhere they make the army stronger.
  const general = state.mode === "general";
  const engines = general ? Math.min(4, fieldGuns(state) + (mode === "conquer" ? (state.general?.siege ?? 0) : 0)) : 0;
  if (engines) roster.engine = engines;
  return { roster, usBoost: base.usBoost * (mode === "conquer" && !general ? siegeBoost(state) : 1), scale: base.scale, share };
}
// Their side: how strong (as the dice would have it), their walls and towers.
export function assaultSetup(state: GameState, assault: { kingdom: KingdomId; mode: "raid" | "conquer"; tick: number }, placements: Placed[]): BattleSetup {
  const { roster, usBoost } = assaultRoster(state, assault.mode);
  const seed = state.seed + assault.tick * 17 + Math.abs(hashString(assault.kingdom)) % 1000;
  const biome = islandBiome(state, assault.kingdom);
  const field = fieldOf(seed, biome);
  const left: Roster = { ...roster };
  const ours: Placed[] = [];
  for (const p of placements) {
    if (!left[p.kind] || !inOurZone(p.x, p.z, field)) continue;
    left[p.kind] = (left[p.kind] ?? 0) - 1;
    ours.push({ kind: p.kind, x: p.x, z: p.z });
  }
  const conquest = assault.mode === "conquer";
  const strength = (conquest ? kingdomDefense(state, assault.kingdom) : kingdomRaidDefense(state, assault.kingdom)) * DIFFICULTIES[state.difficulty].raiders;
  const lined = defenderLineup(Math.max(2, Math.round(strength)), seed, state.era, conquest ? 4 + state.era : 2 + Math.floor(state.era / 2), conquest ? Math.min(4, 1 + Math.floor(state.era / 2)) : 0, biome);
  const { themBoost, tactic } = lined;
  const theirs = conquest ? [...lined.theirs, ...enemyEngines(foeEngines(state, false), seed, biome)] : lined.theirs;
  const waves = planWaves({ seed, era: state.era, theirs, attack: assault.mode, big: true, ally: allyName(state, assault.kingdom), more: moreWaves(state) });
  // Our ships shelled them from the bay before we landed.
  const shell = state.assault?.sea?.shell ?? 0;
  const arms = state.mode === "general" ? { us: ourArms(state), them: foeKit(state) } : undefined;
  return { seed, ours, theirs, usBoost, themBoost: themBoost * foeField(state) * (1 - shell), tactic, biome, waves, captain: captainTitle(state.era), discipline: ourNerve(state), smart: state.mode === "general", arms };
}
export const assaulting = (state: GameState) => !!state.assault;

export function kingdomRaidError(state: GameState, kingdom: KingdomId): string | null {
  const k = state.kingdoms?.[kingdom];
  if (!k) return "Not yet";
  if (k.conquered) return "It is ours already";
  if (state.plague) return "Not while the plague is coming";
  if (state.raid || state.legion) return "We are under attack ourselves";
  if (haltOf(state)) return haltOf(state)!.why;
  if (k.treaty) return "We have a treaty with them";
  if (state.general && !state.general.war.includes(kingdom)) return "Declare war on them first";
  if (recoveringFor(state) > 0) return `Our warriors are still recovering (${Math.ceil(recoveringFor(state) * tickSeconds(state))} s)`;
  if (raidParty(state).sent < KINGDOM_RAID.minWarriors) return `Need at least ${Math.ceil(KINGDOM_RAID.minWarriors / KINGDOM_RAID.share)} warriors`;
  return null;
}

// `fought`: how it went on the battlefield (else a roll of the dice).
function raidKingdom(state: GameState, kingdom: KingdomId, fought?: { won: boolean; fell: number; slain?: number }): GameState {
  const { sent, strength } = raidParty(state);
  const luck = 0.75 + mulberry32(state.seed + state.tick * 71)() * 0.5;
  const won = fought ? fought.won : strength * luck >= kingdomRaidDefense(state, kingdom) * foeArms(state) * DIFFICULTIES[state.difficulty].raiders;
  const fell = surgeons(state, fought ? Math.min(state.soldiers, fought.fell) : Math.min(state.soldiers, Math.max(1, Math.round(sent * (won ? KINGDOM_RAID.losses.won : KINGDOM_RAID.losses.lost)))));
  const loot = won ? kingdomLoot(state, kingdom) : {};
  const name = kingdomName(state, kingdom);
  const counted = bumpStats(state, (st) => {
    st.deaths.battle += fell;
  });
  const k = state.kingdoms![kingdom];
  const soldiers = state.soldiers - fell;
  const next: GameState = {
    ...counted,
    soldiers,
    spearmen: Math.min(spearmenOf(state), soldiers),
    resources: Object.fromEntries(
      Object.entries(state.resources).map(([r, v]) => [r, v + (loot[r as keyof Resources] ?? 0)]),
    ) as unknown as Resources,
    kingdoms: {
      ...state.kingdoms!,
      // A won raid costs them warriors too: easier to raid or conquer for a while.
      [kingdom]: { ...k, treaty: false, mood: Math.max(-100, Math.min(DIPLOMACY.hostile - 10, k.mood + KINGDOM_RAID.mood)), hurt: won ? Math.min(0.6, (k.hurt ?? 0) + KINGDOM_ARMY.hurt) : k.hurt },
    },
    revenge: { kingdom, tick: state.tick + KINGDOM_RAID.revengeTicks },
    nextRaidTick: Math.min(state.nextRaidTick, state.tick + KINGDOM_RAID.revengeTicks),
    raidedTick: state.tick,
    modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + (won ? 6 : -8) },
    log: [
      won
        ? `Our warriors raided ${name} and came back with ${Object.entries(loot)
            .map(([r, v]) => `${v} ${r === "currency" ? "coins" : r}`)
            .join(", ")}, and their army is weaker for a while. ${fell} fell. ${capital(name)} will want revenge.`
        : `Our raid on ${name} failed: ${fell} of ${sent} warriors fell. Now their army is coming for revenge.`,
      ...state.log,
    ].slice(0, 30),
  };
  const m = next.general?.mission;
  const freed = won && m?.kind === "rescue" && m.kingdom === kingdom ? { ...next, general: { ...next.general!, mission: { ...m, done: true } }, log: [`Our raiders broke into ${name}'s dungeons and freed the King's envoys!`, ...next.log].slice(0, 30) } : next;
  return withMeters(slew(generalHears(freed, won ? "raidWon" : "raidLost"), fought ? (fought.slain ?? 0) : kingdomRaidDefense(state, kingdom) * (won ? 0.5 : 0.2)));
}

// Where ships sail from: a Shipyard, or the Grand Harbour once finished.
export function hasPort(state: GameState) {
  return (countBuildings(state).shipyard ?? 0) > 0 || landmarkWorking(state, "harbour");
}

export function shipCost(state: GameState): Partial<Resources> {
  const half = landmarkWorking(state, "harbour") ? 0.5 : 1;
  return Object.fromEntries(Object.entries(SHIP.cost).map(([k, v]) => [k, Math.round((v ?? 0) * half * travelDiscount(state))]));
}

export function shipTicks(state: GameState) {
  return Math.round(SHIP.ticks * (landmarkWorking(state, "harbour") ? 0.7 : 1));
}

export function shipError(state: GameState): string | null {
  if (!state.researched.includes("navigation")) return "Learn Ocean Ships first";
  if (!hasPort(state)) return "Build a Shipyard first";
  if (state.plague?.closed) return "The harbour is closed";
  const ports = (countBuildings(state).shipyard ?? 0) + (landmarkWorking(state, "harbour") ? 1 : 0);
  if ((state.ships ?? []).length >= ports) return "Every ship is at sea";
  if (!canAfford(state, shipCost(state))) return "Not enough food and wood";
  return null;
}

// Canoes: one per Canoe Dock. A trip needs a canoe cut from a big tree.
export function bigTree(state: GameState): Tile | null {
  const home = state.tiles[state.startTile];
  return (
    state.tiles
      .filter((t) => t.terrain === "forest" && !t.building && t.island === home.island && t.growth >= CANOE.bigTree && !state.protectedTiles?.includes(t.id))
      .sort((a, b) => hexDistance(a, home) - hexDistance(b, home) || b.growth - a.growth)[0] ?? null
  );
}

export function canoeError(state: GameState): string | null {
  const docks = countBuildings(state).dock ?? 0;
  if (!docks) return "Build a Canoe Dock first";
  if (state.plague?.closed) return "The harbour is closed";
  if ((state.canoes ?? []).length >= docks) return "Every canoe is out";
  if (!bigTree(state)) return "No big trees left to make a canoe";
  if (!canAfford(state, CANOE.cost)) return "Not enough wood and food";
  return null;
}

// What the next canoe will do: find the Southern Isles, then fish the open sea.
export function canoeTrip(state: GameState): "explore" | "fish" {
  if (state.world) return "fish";
  const isles = state.tiles.some((t) => t.island === CANOE.island);
  return isles && !(state.outposts ?? []).includes(CANOE.island) && !(state.canoes ?? []).some((c) => c.kind === "explore") ? "explore" : "fish";
}

function returnCanoes(state: GameState): GameState {
  const due = (state.canoes ?? []).filter((c) => state.tick >= c.back);
  if (!due.length) return state;
  let next: GameState = { ...state, canoes: (state.canoes ?? []).filter((c) => state.tick < c.back) };
  for (const c of due) {
    // A canoe sent somewhere maps the sea (and any land) around it.
    if (c.tile !== undefined && next.tiles[c.tile]) {
      const tiles = next.tiles.map((t) => ({ ...t }));
      const before = tiles.filter((t) => t.revealed).length;
      revealAround(tiles, tiles[c.tile], CANOE.sees + (next.researched.includes("starcharts") ? 1 : 0));
      const mapped = tiles.filter((t) => t.revealed).length - before;
      next = { ...next, tiles, log: mapped ? [`The canoe mapped ${mapped} new tiles around where it went.`, ...next.log].slice(0, 30) : next.log };
    }
    if (next.world && c.tile !== undefined) next = hearRumours(next, next.tiles[c.tile], 32, "Our canoe");
    if (next.world && c.tile !== undefined && landNear(next, next.tiles[c.tile])) {
      next = landfall(next, next.tiles[c.tile], "canoe");
    } else if (c.kind === "explore" && !next.world && !(next.outposts ?? []).includes(CANOE.island)) {
      const tiles = next.tiles.map((t) => (t.island === CANOE.island ? { ...t, revealed: true } : t));
      next = {
        ...next,
        tiles,
        outposts: [...(next.outposts ?? []), CANOE.island],
        log: [`Our canoe reached the ${ISLANDS[CANOE.island]?.name ?? "isles"}! It is home now: we can build anything there, but small islands are fragile.`, ...next.log].slice(0, 30),
      };
    } else {
      next = {
        ...next,
        resources: { ...next.resources, food: next.resources.food + CANOE.fish },
        log: [`A canoe came back from the open sea with fish (+${CANOE.fish} food).`, ...next.log].slice(0, 30),
      };
    }
  }
  return next;
}

// Where the next ship will go: islands to settle first, then the kingdoms' coasts.
export function nextVoyage(state: GameState): { island: number; kind: "outpost" | "coast" } | null {
  const land = (i: number) => state.tiles.filter((t) => t.island === i);
  const known = (i: number) => land(i).some((t) => t.revealed);
  const order: [number, "outpost" | "coast"][] = [
    [3, "outpost"],
    [2, "coast"],
    [1, "coast"],
    [4, "outpost"],
  ];
  for (const [i, kind] of order) {
    if (!land(i).length) continue;
    if (kind === "outpost" ? !(state.outposts ?? []).includes(i) : !known(i)) return { island: i, kind };
  }
  return null;
}

// Ships come home: they find an island, meet a kingdom or bring back trade.
function returnShips(state: GameState): GameState {
  const due = (state.ships ?? []).filter((s) => state.tick >= s.back);
  if (!due.length) return state;
  let next: GameState = { ...state, ships: (state.ships ?? []).filter((s) => state.tick < s.back) };
  for (let n = 0; n < due.length; n++) {
    if (next.world) {
      next = shipBack(next, due[n], n);
      continue;
    }
    const voyage = nextVoyage(next);
    const say = (line: string) => ({ ...next, log: [line, ...next.log].slice(0, 30) });
    if (voyage) {
      const tiles = next.tiles.map((t) => (t.island === voyage.island && voyage.kind === "outpost" ? { ...t, revealed: true } : t));
      // A coast: the shore the ships saw.
      if (voyage.kind === "coast") {
        const coast = tiles.filter((t) => t.island === voyage.island && t.terrain === "beach");
        for (const c of coast) revealAround(tiles, c, 1);
      }
      next = { ...next, tiles };
      const name = ISLANDS[voyage.island]?.name ?? "an island";
      if (voyage.kind === "outpost") {
        next = { ...say(`Our ship found ${name}! It is home now: we can build anything there, a Trading Post too.`), outposts: [...(next.outposts ?? []), voyage.island] };
      } else {
        const kingdom = kingdomOfIsland(next, voyage.island)!;
        next = changeMood(say(`Our ship reached the coast of ${kingdomName(next, kingdom)}. They welcomed our sailors.`), { [kingdom]: SHIP.meetMood });
      }
    } else {
      // Trade: silver, and a little goodwill with the kingdom they traded with.
      const kingdom: KingdomId = (next.tick + n) % 2 ? "steppe" : "reach";
      next = changeMood(
        {
          ...say(`A ship came back from ${kingdomName(next, kingdom)} with silver and cloth (+${SHIP.coins} coins).`),
          resources: { ...next.resources, currency: next.resources.currency + SHIP.coins },
        },
        { [kingdom]: SHIP.mood },
      );
    }
  }
  // Ships bring sickness home as well as goods.
  const roll = mulberry32(state.seed + state.tick * 53)();
  return maybeOutbreak(next, isCalm(next) ? 0 : CARAVAN.sickness * (state.researched.includes("quarantine") ? 0.4 : 1), roll, "A ship brought it from overseas.");
}

// ---- Exploring an endless world ----

// How far ships sail from a port (canoes: CANOE.reach from a dock), and how
// much of the sea around where they went they map.
export const SHIP_REACH = 34;
const SHIP_SEES = 6;

// The nearest land (not our home island) within two tiles of a spot: where a
// boat sent there comes ashore.
export function landNear(state: GameState, at: Tile | undefined): Tile | null {
  if (!at) return null;
  const home = state.tiles[state.startTile].island;
  let best: Tile | null = null;
  for (const t of state.tiles) {
    if (!isLand(t.terrain) || t.island < 0 || t.island === home) continue;
    const d = hexDistance(t, at);
    if (d <= 2 && (!best || d < hexDistance(best, at))) best = t;
  }
  return best;
}

// What kind of island this is, in an endless world.
export function isleKind(state: GameState, island: number) {
  return state.world ? (isleById(state.world.seed, island)?.kind ?? null) : null;
}

// A boat comes ashore by `at`: a wild island becomes ours to build on, the
// first to land among old ruins finds what was left there, and a people's
// coast is a friendly visit.
function landfall(state: GameState, at: Tile, by: "canoe" | "ship" | "chief"): GameState {
  const land = landNear(state, at);
  if (!land || !state.world) return state;
  const isle = isleById(state.world.seed, land.island);
  if (!isle) return state;
  const say = (s: GameState, line: string) => ({ ...s, log: [line, ...s.log].slice(0, 30) });
  const kingdom = kingdomOfIsland(state, land.island);
  if (kingdom) {
    if (!state.kingdoms?.[kingdom] || state.kingdoms[kingdom].conquered) return state;
    const fed = { ...state, resources: { ...state.resources, food: state.resources.food + 10 } };
    const line =
      by === "chief"
        ? `You paddled to the coast of ${kingdomName(state, kingdom)} yourself. They were honoured, and sent you home with food (+10 food).`
        : `Our ${by} landed on the coast of ${kingdomName(state, kingdom)}. They traded a little and sent our sailors home with food (+10 food).`;
    return changeMood(say(fed, line), { [kingdom]: SHIP.meetMood / 2 });
  }
  let next = state;
  if (!(next.outposts ?? []).includes(isle.id)) {
    const tiles = next.tiles.map((t) => (t.island === isle.id && !t.revealed ? { ...t, revealed: true } : t));
    next = say(
      { ...next, tiles, outposts: [...(next.outposts ?? []), isle.id] },
      `${by === "chief" ? "You stepped ashore on" : `Our ${by} reached`} ${isle.name}! It is ours now: we can build anything there${by !== "ship" ? ", but small islands are fragile" : ""}.`,
    );
  }
  if (isle.kind === "ruins" && !(next.ruinsFound ?? []).includes(isle.id)) next = { ...next, ruinsSearch: { island: isle.id, tick: next.tick } };
  return next;
}

// What the old ruins on an island hold (the same for the same island).
export function ruinsFind(state: GameState, island: number) {
  return RUINS_FINDS[Math.floor(mulberry32((state.world?.seed ?? state.seed) + island * 31)() * RUINS_FINDS.length)];
}

// A ship sent somewhere in an endless world: it maps the sea around the spot,
// and lands if there is land. One sent nowhere in particular trades with a
// people that likes us (coins and goodwill), or fishes.
function shipBack(state: GameState, ship: { tile?: number }, n: number): GameState {
  const say = (s: GameState, line: string) => ({ ...s, log: [line, ...s.log].slice(0, 30) });
  const at = ship.tile !== undefined ? state.tiles[ship.tile] : undefined;
  if (at) {
    const tiles = state.tiles.map((t) => ({ ...t }));
    const before = tiles.filter((t) => t.revealed).length;
    revealAround(tiles, tiles[at.id], SHIP_SEES + (state.researched.includes("starcharts") ? 1 : 0));
    const mapped = tiles.filter((t) => t.revealed).length - before;
    let next: GameState = say({ ...state, tiles }, mapped ? `Our ship came back and mapped ${mapped} new tiles of the sea.` : "Our ship came back: nothing new out there.");
    if (landNear(next, next.tiles[at.id])) next = landfall(next, next.tiles[at.id], "ship");
    return hearRumours(next, next.tiles[at.id], 48, "Our ship");
  }
  const friends = Object.entries(state.kingdoms ?? {}).filter(([, k]) => !k.conquered && moodOf(k.mood) !== "hostile");
  if (!friends.length) return say({ ...state, resources: { ...state.resources, food: state.resources.food + CANOE.fish } }, `A ship came back with a hold full of fish (+${CANOE.fish} food).`);
  const [kingdom] = friends[(state.tick + n) % friends.length];
  return changeMood(
    say({ ...state, resources: { ...state.resources, currency: state.resources.currency + SHIP.coins } }, `A ship came back from ${kingdomName(state, kingdom)} with silver and cloth (+${SHIP.coins} coins).`),
    { [kingdom]: SHIP.mood },
  );
}

// Why a ship can't sail there (null: it can).
export function shipTargetError(state: GameState, tile: Tile): string | null {
  if (!state.world) return null;
  const ports = state.tiles.filter((t) => t.building === "shipyard" || t.building === "harbour");
  if (!ports.length) return "Build a Shipyard first";
  if (tile.revealed && isLand(tile.terrain) && tile.island === state.tiles[state.startTile].island) return "Ships sail the sea: pick open water or another island";
  if (Math.min(...ports.map((p) => hexDistance(p, tile))) > SHIP_REACH) return `Too far: at most ${SHIP_REACH} tiles from a port`;
  return null;
}

// Rumours of land: a boat or scouts back from near an island nobody has seen
// yet tell of it (smoke from a people's fires, or birds over an empty island),
// and a marker in the fog shows roughly where. One at a time, nearest first.
function hearRumours(state: GameState, at: { x: number; z: number }, range: number, who: string): GameState {
  if (!state.world) return state;
  const seen = new Set<number>();
  for (const t of state.tiles) if (t.revealed && t.island > 0) seen.add(t.island);
  const heard = new Set((state.rumours ?? []).map((r) => r.island));
  const isle = islesNear(state.world.seed, at.x, at.z, range).find((i) => i.id !== 0 && !seen.has(i.id) && !heard.has(i.id));
  if (!isle) return state;
  const r = mulberry32(state.world.seed + isle.id * 7)();
  const what = isle.kind === "tribe" ? "smoke" : "birds";
  const dir = compass(isle.x - at.x, isle.z - at.z);
  return {
    ...state,
    rumours: [...(state.rumours ?? []), { island: isle.id, x: isle.x + (r - 0.5) * 8, z: isle.z + (((r * 7) % 1) - 0.5) * 8, what }],
    log: [`${who} saw ${what === "smoke" ? "smoke rising" : "seabirds circling"} far to the ${dir}: there must be land there${what === "smoke" ? ", and people" : ""}. It is marked on the map.`, ...state.log].slice(0, 30),
  };
}

// "north-east": which way a step of (dx, dz) points on the map (north is -z).
function compass(dx: number, dz: number) {
  const names = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
  return names[(Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8];
}

// Something new was seen (an endless world): the world grows past it, the
// land of islands that are ours is known, and any people we see for the first
// time becomes a kingdom we can deal with (and asks how we come: contact).
function explored(prev: GameState, next: GameState): GameState {
  let fresh = false;
  for (let i = 0; i < next.tiles.length; i++)
    if (next.tiles[i].revealed && !prev.tiles[i]?.revealed) {
      fresh = true;
      break;
    }
  if (!fresh || !next.world) return next;
  let state = next;
  const ours = new Set(state.outposts ?? []);
  for (let round = 0; round < 4; round++) {
    const grown = growWorld(state.tiles, state.world!);
    if (!grown) break;
    for (const t of grown.tiles) if (ours.has(t.island)) t.revealed = true;
    state = { ...state, tiles: [...state.tiles, ...grown.tiles], world: { ...state.world!, chunks: [...state.world!.chunks, ...grown.chunks] } };
    if (!grown.tiles.some((t) => t.revealed)) break;
  }
  const seen = new Set<number>();
  for (const t of state.tiles) if (t.revealed && t.island > 0) seen.add(t.island);
  if (state.rumours?.some((r) => seen.has(r.island))) state = { ...state, rumours: state.rumours.filter((r) => !seen.has(r.island)) };
  for (const island of seen) {
    const id = kingdomOfIsland(state, island);
    if (!id || state.kingdoms?.[id]) continue;
    const info = kingdomInfo(state, id);
    state = {
      ...state,
      kingdoms: { ...(state.kingdoms ?? {}), [id]: { mood: info.start, treaty: false, met: state.tick } },
      // Only one first meeting at a time; any other waits in the log.
      contact: state.contact ?? { kingdom: id, tick: state.tick },
      log: [`We have found ${info.name} of ${info.isle?.name ?? "a far island"}! ${info.blurb}`, ...state.log].slice(0, 30),
    };
  }
  return state;
}

// Moods drift back toward neutral; a treaty holds a kingdom friendly.
function updateKingdoms(state: GameState): GameState {
  if (!state.kingdoms) return state;
  const kingdoms = { ...state.kingdoms };
  for (const id of Object.keys(kingdoms) as KingdomId[]) {
    const k = kingdoms[id];
    const drift = Math.sign(k.mood) * Math.min(Math.abs(k.mood), DIPLOMACY.drift);
    kingdoms[id] = { ...k, mood: k.treaty ? Math.max(DIPLOMACY.treatyFloor, k.mood - drift) : k.mood - drift, ...(k.hurt ? { hurt: Math.max(0, k.hurt - KINGDOM_ARMY.heal) } : {}) };
  }
  return { ...state, kingdoms };
}

// Kingdoms at war with us (their armies raid us in the Medieval era).
export function hostileKingdoms(state: GameState): KingdomId[] {
  return (Object.keys(state.kingdoms ?? {}) as KingdomId[]).filter((id) => !state.kingdoms![id].conquered && moodOf(state.kingdoms![id].mood) === "hostile");
}

// Is the Black Death here (after the warning, before it ends)?
export function inPlague(state: GameState) {
  const p = state.plague;
  return !!p && state.tick >= p.startTick && state.tick < p.endTick;
}

// How ready the town is for the plague, part by part (0 to PLAGUE.maxProtection in all).
export function plagueProtection(state: GameState): { label: string; value: number }[] {
  const P = PLAGUE.protection;
  const p = state.plague;
  const c = countBuildings(state);
  const parts: { label: string; value: number }[] = [];
  if (state.researched.includes("quarantine")) parts.push({ label: "Quarantine", value: P.quarantine });
  if (p?.closed) {
    const early = (p.closedTick ?? 0) <= p.startTick;
    parts.push({ label: early ? "Harbour closed in time" : "Harbour closed late", value: early ? P.closedEarly : P.closedLate });
  } else {
    const links = (c.shipyard ?? 0) + (c.tradingpost ?? 0) + (landmarkWorking(state, "harbour") ? 2 : 0) + (c.market ?? 0);
    if (links) parts.push({ label: `Harbour open: ${links} port${links === 1 ? "" : "s"} and markets`, value: -Math.min(0.2, links * PLAGUE.openRisk) });
  }
  if (c.townhouse || c.latrine) parts.push({ label: `Clean streets (${Math.round(sanitation(state) * 100)}%)`, value: P.sanitation * sanitation(state) });
  const healers = Math.min(P.healersMax, c.healer ?? 0);
  if (healers) parts.push({ label: `${healers} Healer's Hut${healers === 1 ? "" : "s"}`, value: healers * P.healer });
  if (landmarkWorking(state, "cathedral")) parts.push({ label: "Cathedral caring for the sick", value: P.cathedral });
  return parts;
}

// How ready the town is, all parts together. Below 0 when an open harbour
// brings in more than the town has done to prepare.
export function plagueShield(state: GameState) {
  return Math.max(-0.2, Math.min(PLAGUE.maxProtection, plagueProtection(state).reduce((s, p) => s + p.value, 0)));
}

// The share of the town the plague would take over its whole course, at this
// level of readiness (PLAGUE.deaths: nothing ready -> fully ready).
export function plagueToll(state: GameState) {
  const [unready, ready] = PLAGUE.deaths[state.difficulty];
  return Math.max(0, Math.min(0.9, unready + ((ready - unready) * plagueShield(state)) / PLAGUE.maxProtection));
}

// The Black Death: the elders hear of it when the year comes; it arrives by ship
// a few minutes later; the town that comes through it has come through the
// Middle Ages (the final debrief). No raids meanwhile.
function updatePlague(state: GameState): GameState {
  if (state.era !== 3 || state.plagueDone || state.phase !== "playing") return state;
  const p = state.plague;
  if (!p) {
    if (state.year < PLAGUE.warnYear || state.raid) return state;
    const start = state.tick + PLAGUE.warnTicks;
    return {
      ...state,
      plague: { warnTick: state.tick, startTick: start, endTick: start + PLAGUE.ticks, closed: false, deaths: 0 },
      nextRaidTick: Number.MAX_SAFE_INTEGER,
      lastBigTick: state.tick,
      log: [
        "Sailors bring terrible news: a great sickness is spreading from port to port across the sea. It travels with the ships. Close the harbour? Build healers and latrines, learn Quarantine!",
        ...state.log,
      ].slice(0, 30),
    };
  }
  if (state.tick < p.startTick) return state;
  if (state.tick === p.startTick) {
    return { ...state, sick: 0, log: ["The Black Death has reached us. People fall sick with fever and dark swellings.", ...state.log].slice(0, 30) };
  }
  if (state.tick >= p.endTick) {
    const done: GameState = {
      ...state,
      plague: null,
      plagueDone: true,
      sick: 0,
      nextRaidTick: state.tick + RAID_GAP.base,
      log: [
        `The great sickness has passed. It took ${Math.round(p.deaths)} lives. ${state.nation ?? "Your people"} came through the Black Death. Next: learn Steam & Coal and grow to ${INDUSTRIAL_POPULATION} people to enter the Industrial era.`,
        ...state.log,
      ].slice(0, 30),
    };
    return done;
  }
  const shield = plagueShield(state);
  // A steady rate that adds up to plagueToll() by the end.
  const rate = 1 - (1 - plagueToll(state)) ** (1 / PLAGUE.ticks);
  const died = Math.min(state.population - 1, state.population * rate);
  const counted = bumpStats(state, (st) => {
    st.deaths.plague = (st.deaths.plague ?? 0) + died;
  });
  return {
    ...counted,
    population: state.population - died,
    // Many are sick at once: they can't work.
    sick: (state.population - died) * PLAGUE.sickShare * (1 - shield),
    plague: { ...p, deaths: p.deaths + died },
  };
}

// ---- Industrial & Modern era: power, carbon, smog, the climate crisis ------

const HOMES = ["hut", "house", "townhouse", "apartments"];

// The power a building adds to the grid (+) or needs from it (-). Factories
// only need it once Electricity drives their machines.
// What the researched advancements add up to for one thing (see BoostKey):
// a fraction for most (0.25 = 25% more), meter points for happiness and health.
const BOOSTED = TREE.filter((n) => n.boost);
export function boostOf(state: GameState, key: BoostKey): number {
  let sum = 0;
  for (const n of BOOSTED) if (n.boost![key] && state.researched.includes(n.id)) sum += n.boost![key]!;
  return sum;
}

export function powerOf(state: GameState, building: string): number {
  const def = BUILDINGS_BY_ID[building];
  const raw = powerBase(state, building);
  // Advancements: clean plants make more; everything that uses power needs less.
  if (raw > 0 && !def?.carbon) return raw * (1 + boostOf(state, "cleanPower"));
  if (raw < 0) return raw * Math.max(0.3, 1 + boostOf(state, "demand"));
  return raw;
}

function powerBase(state: GameState, building: string): number {
  // Mineral X-7 (Future): everything that needs power needs a quarter less.
  const need = state.researched.includes("mineral-x") ? 1 - MINERAL_X.saving : 1;
  if (building === "factory") return state.researched.includes("electricity") ? -POWER.factoryNeed * need : 0;
  const power = BUILDINGS_BY_ID[building]?.power ?? 0;
  // Plutonium breeders: each nuclear plant makes half as much again.
  if (building === "nuclear" && state.researched.includes("plutonium")) return power * NUCLEAR.breeder;
  return power < 0 ? power * need : power;
}

// Power beamed down from orbit (the Solar Power Satellite).
function orbitPower(state: GameState) {
  return spaceDone(state, "solarsat") ? SPACE.solarPower : 0;
}

export function spaceDone(state: GameState, project: string) {
  return (state.space ?? []).includes(project);
}

// Why a space project can't be launched yet (beyond its cost): the ones it
// builds on, or, for the Ark, a land in balance.
export function launchError(state: GameState, project: string): string | null {
  const p = SPACE.projects.find((x) => x.id === project);
  if (!p) return "Unknown";
  const missing = p.needs.filter((n) => !spaceDone(state, n));
  if (missing.length) return `First launch ${missing.map((n) => SPACE.projects.find((x) => x.id === n)?.name ?? n).join(" and ")}`;
  if (p.id === "ark" && !state.typeOne && !state.finished) return "First reach Type I: clean power for the whole planet";
  if (p.minSustain && state.meters.sustainability < p.minSustain) return `Needs Sustainability ${p.minSustain} or more (now ${Math.round(state.meters.sustainability)})`;
  return null;
}

function gridTiles(state: GameState) {
  return state.tiles.filter((t) => t.building && !isFlooded(state, t) && wearFactor(t) > 0);
}

// Wind and solar farms side by side share one line to town (CONNECTIONS).
const rowPower = (state: GameState, t: Tile) => (t.building === "windfarm" || t.building === "solarfarm" ? 1 + connectionBonus(state, t) : 1);

export function powerSupply(state: GameState) {
  return gridTiles(state).reduce((sum, t) => sum + Math.max(0, powerOf(state, t.building!)) * wearFactor(t) * rowPower(state, t), 0) + orbitPower(state);
}

export function powerDemand(state: GameState) {
  return gridTiles(state).reduce((sum, t) => sum + Math.max(0, -powerOf(state, t.building!)), 0);
}

// 0-1: how much of what is needed the grid covers.
export function powerCover(state: GameState) {
  const need = powerDemand(state);
  return need <= 0 ? 1 : Math.min(1, powerSupply(state) / need);
}

// 0-1: the share of our power that comes without carbon.
export function cleanPowerShare(state: GameState) {
  const supply = powerSupply(state);
  return supply <= 0 ? 0 : cleanPower(state) / supply;
}

// Power made without carbon: water, wind, sun, nuclear, fusion and orbit.
export function cleanPower(state: GameState) {
  return (
    gridTiles(state)
      .filter((t) => powerOf(state, t.building!) > 0 && !BUILDINGS_BY_ID[t.building!].carbon)
      .reduce((sum, t) => sum + powerOf(state, t.building!) * wearFactor(t) * rowPower(state, t), 0) + orbitPower(state)
  );
}

// The Kardashev rating (scaled for the game): KARDASHEV.start, climbing to 1
// (Type I) as clean power grows to KARDASHEV.clean.
export function kardashev(state: GameState) {
  return KARDASHEV.start + (1 - KARDASHEV.start) * Math.min(1, cleanPower(state) / KARDASHEV.clean);
}

// Degrees C warmer than before industry.
export function warming(state: GameState) {
  return Math.max(0, ((state.carbon ?? CARBON.start) - CARBON.start) * CARBON.warmingPerPpm);
}

// ppm a tick: every chimney adds, standing forest takes a little back (twice
// as much with Rewilding), and air capture plants take more back.
export function carbonFlow(state: GameState) {
  const added = state.tiles.reduce((sum, t) => sum + (t.building ? (BUILDINGS_BY_ID[t.building].carbon ?? 0) : 0), 0);
  return added * Math.max(0.2, 1 + boostOf(state, "carbon")) - forestSink(state) - carbonCaptured(state);
}

export function forestSink(state: GameState) {
  return CARBON.forestSink * forestCover(state) * (state.researched.includes("rewilding") ? REWILDING.sink : 1) * (1 + boostOf(state, "sink"));
}

// Air capture plants work as well as the grid covers them, and much less on
// coal power (burning carbon to catch carbon).
export function carbonCaptured(state: GameState) {
  const plants = gridTiles(state).filter((t) => BUILDINGS_BY_ID[t.building!].captures);
  if (!plants.length) return 0;
  const clean = cleanPowerShare(state);
  const worth = powerCover(state) * (clean + 0.3 * (1 - clean));
  return plants.reduce((sum, t) => sum + (BUILDINGS_BY_ID[t.building!].captures ?? 0) * wearFactor(t), 0) * worth;
}

function updateCarbon(state: GameState): GameState {
  if (state.era < 4 && state.carbon === undefined) return state;
  const carbon = Math.max(CARBON.start, (state.carbon ?? CARBON.start) + carbonFlow(state));
  return { ...state, carbon };
}

// Smog over the town: each smoky building spreads its smog over the homes
// within range (half with Clean Air Laws); a home near a park breathes clean
// air. The average per home.
export function smogIndex(state: GameState) {
  const homes = state.tiles.filter((t) => t.building && HOMES.includes(t.building));
  if (!homes.length) return 0;
  const smoky = state.tiles.filter((t) => t.building && BUILDINGS_BY_ID[t.building].smog);
  if (!smoky.length) return 0;
  const parks = state.tiles.filter((t) => t.building === "park");
  const laws = state.researched.includes("cleanair") ? SMOG.cleanAir : 1;
  let total = 0;
  for (const h of homes) {
    if (parks.some((p) => hexDistance(p, h) <= SMOG.parkRange)) continue;
    for (const f of smoky) if (hexDistance(f, h) <= SMOG.range) total += BUILDINGS_BY_ID[f.building!].smog! * laws;
  }
  return Math.min(SMOG.max, (total / homes.length) * Math.max(0.1, 1 + boostOf(state, "smog")));
}

// The climate tipping point (Future & Space): TIPPING.afterTicks into the era,
// the scientists warn that the frozen north is thawing. The air has
// TIPPING.ticks to get back down to TIPPING.safe ppm. If it gets there, the
// climate holds; if time runs out first, it tips, for good.
function updateTipping(state: GameState): GameState {
  if (state.era !== 5 || state.tippingDone || state.phase !== "playing") return state;
  const carbon = state.carbon ?? CARBON.start;
  const t = state.tipping;
  if (!t) {
    if (state.tick - (state.eraStartTick ?? 0) < TIPPING.afterTicks || state.raid || state.event) return state;
    // Clean enough already: the permafrost holds.
    if (carbon <= TIPPING.safe) {
      return addXp(
        {
          ...state,
          tippingDone: true,
          log: [`The scientists checked the frozen north: our air is clean enough (${Math.round(carbon)} ppm). The climate holds.`, ...state.log].slice(0, 30),
        },
        XP.era,
      );
    }
    return {
      ...state,
      tipping: { warnTick: state.tick, endTick: state.tick + TIPPING.ticks, startCarbon: carbon },
      lastBigTick: state.tick,
      log: [
        `The scientists warn: the frozen north is thawing. Get the air from ${Math.round(carbon)} back down to ${TIPPING.safe} ppm, or the climate will tip and keep warming on its own. Capture carbon, plant forest, and stop burning coal!`,
        ...state.log,
      ].slice(0, 30),
    };
  }
  if (carbon <= TIPPING.safe) {
    return addXp(
      {
        ...state,
        tipping: null,
        tippingDone: true,
        modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + 10 },
        log: [`We did it: the air is down to ${Math.round(carbon)} ppm, and the frozen north holds. The climate will not tip.`, ...state.log].slice(0, 30),
      },
      XP.era,
    );
  }
  if (state.tick < t.endTick) return state;
  const rand = mulberry32(state.seed + state.tick * 89);
  const stormy = disasterActive(state) ? state : startDisaster(state, "storm", rand, 0);
  return {
    ...stormy,
    tipping: null,
    tippingDone: true,
    tipped: true,
    log: [
      `Too late: the air is still at ${Math.round(carbon)} ppm. The frozen north is thawing for good, and the climate has tipped: hotter summers, failing harvests, and the land pays.`,
      ...stormy.log,
    ].slice(0, 30),
  };
}

// The tipping point's countdown is on.
export function tippingActive(state: GameState) {
  return !!state.tipping && !state.tippingDone;
}

// The end of the story: Type I on the Kardashev scale, once the tipping point
// is decided, with the land still healthy.
export function typeOneReady(state: GameState) {
  return (
    state.era === 5 &&
    !!state.tippingDone &&
    kardashev(state) >= 1 &&
    state.meters.sustainability >= KARDASHEV.minLand &&
    state.phase === "playing"
  );
}

// Type I is the last milestone before the stars: the story ends when the
// Ember Ark launches (see the "launch" action).
function reachTypeOne(state: GameState): GameState {
  if (state.typeOne || !typeOneReady(state)) return state;
  return addXp(
    {
      ...state,
      typeOne: true,
      log: [
        `Type I! ${state.nation ?? "Our people"} power the whole planet cleanly, and the land is still healthy. One journey is left: build the Ember Ark (Space) and send an ember of our people to the stars.`,
        ...state.log,
      ].slice(0, 30),
    },
    XP.research,
  );
}

// The Ark has launched: the end of the story, with its cutscene and the final debrief.
function launchArk(state: GameState): GameState {
  const done: GameState = {
    ...state,
    finished: true,
    ending: "ark",
    endingSeen: false,
    log: [`The Ember Ark has launched. ${state.nation ?? "Our people"} carry an ember of the first fire to the stars.`, ...state.log].slice(0, 30),
  };
  return { ...done, debrief: makeDebrief(done, "final") };
}

// Work and rest: the jobs in town against the people free to do them.
export function workload(state: GameState) {
  let needed = 0;
  for (const t of state.tiles) {
    if (!t.building || (t.worn ?? 0) >= 1) continue;
    const def = BUILDINGS_BY_ID[t.building];
    if (!def?.produces || !Object.values(def.produces).some((v) => (v ?? 0) > 0)) continue;
    needed += WORK.big.includes(t.building) ? WORK.bigCrew : WORK.crew;
  }
  // Robots take on the work (Future: Automation).
  if (state.researched.includes("automation")) needed = Math.ceil(needed / 2);
  needed = Math.ceil(needed);
  const workers = Math.max(0, Math.floor(state.population - state.soldiers * (1 - WORK.soldierHelp) - (state.sick ?? 0)));
  return { needed, workers, ratio: workers > 0 ? needed / workers : needed > 0 ? 9 : 0 };
}

// How much less tired people make (0 to WORK.outputLoss, halved by Rest Days).
function fatigueLoss(state: GameState) {
  return ((state.fatigue ?? 0) / 100) * WORK.outputLoss * (state.researched.includes("restdays") ? 0.5 : 1);
}

export function fatigueMood(state: GameState) {
  return Math.round(((state.fatigue ?? 0) / 100) * WORK.mood);
}

function updateFatigue(state: GameState): GameState {
  if (state.tutorialStep < TUTORIAL.length) return state;
  const { ratio } = workload(state);
  const now = state.fatigue ?? 0;
  const rest = WORK.rest * (state.researched.includes("restdays") ? 2 : 1);
  const next = ratio > 1 ? Math.min(100, now + WORK.rise * (ratio - 1)) : Math.max(0, now - rest);
  return next === now ? state : { ...state, fatigue: next };
}

// Automation without a fair share of the work: people lose their jobs and
// their sense of purpose.
export function automationMood(state: GameState) {
  return state.researched.includes("automation") && !state.researched.includes("purpose") ? AUTOMATION.mood : 0;
}

// Is the climate crisis striking now (after the warning, before it's over)?
export function inClimateCrisis(state: GameState) {
  const c = state.climate;
  return !!c && state.tick >= c.startTick && state.tick < c.endTick;
}

// How ready the town is for the crisis, part by part.
export function climateReadiness(state: GameState): { label: string; value: number }[] {
  const R = CLIMATE.ready;
  const c = countBuildings(state);
  const parts: { label: string; value: number }[] = [];
  const walls = Math.min(R.seawallsMax, c.seawall ?? 0);
  if (walls) parts.push({ label: `${walls} Sea Wall${walls === 1 ? "" : "s"} against the floods`, value: walls * R.seawall });
  const hospitals = Math.min(R.hospitalsMax, c.hospital ?? 0);
  if (hospitals) parts.push({ label: `${hospitals} Hospital${hospitals === 1 ? "" : "s"}${powerCover(state) < 1 ? " (short of power)" : ""}`, value: hospitals * R.hospital * powerCover(state) });
  const parks = Math.min(R.parksMax, c.park ?? 0);
  if (parks) parts.push({ label: `${parks} City Park${parks === 1 ? "" : "s"} for shade`, value: parks * R.park });
  const clean = cleanPowerShare(state);
  if (clean > 0) parts.push({ label: `${Math.round(clean * 100)}% clean power`, value: clean * R.cleanPower });
  parts.push({ label: `Forest standing: ${Math.round(forestCover(state) * 100)}%`, value: forestCover(state) * R.forest });
  return parts;
}

export function climateShield(state: GameState) {
  return Math.min(CLIMATE.maxReady, climateReadiness(state).reduce((sum, p) => sum + p.value, 0));
}

// The share of the town the crisis would take at this warming, before readiness.
export function climateBase(state: GameState) {
  const w = warming(state);
  const table = CLIMATE.deaths;
  if (w <= table[0][0]) return table[0][1] * (w / table[0][0]);
  for (let i = 1; i < table.length; i++) {
    const [w0, d0] = table[i - 1];
    const [w1, d1] = table[i];
    if (w <= w1) return d0 + ((d1 - d0) * (w - w0)) / (w1 - w0);
  }
  return table[table.length - 1][1];
}

export function climateToll(state: GameState) {
  return climateBase(state) * (1 - climateShield(state));
}

// The climate crisis: warned of when the year comes; then heatwaves, storms and
// coastal floods together. The town that comes through it can enter the
// Future (or, until that era exists, has finished the game).
function updateClimate(state: GameState): GameState {
  if (state.era !== 4 || state.climateDone || state.phase !== "playing") return state;
  const c = state.climate;
  if (!c) {
    if (state.year < CLIMATE.warnYear || state.raid) return state;
    const start = state.tick + CLIMATE.warnTicks;
    return {
      ...state,
      climate: { warnTick: state.tick, startTick: start, endTick: start + CLIMATE.ticks, deaths: 0 },
      nextRaidTick: Number.MAX_SAFE_INTEGER,
      lastBigTick: state.tick,
      log: [
        `The scientists warn: the world is ${warming(state).toFixed(1)} °C warmer, and the heat, storms and floods they feared are coming together. Build sea walls, hospitals and parks, and switch to clean power!`,
        ...state.log,
      ].slice(0, 30),
    };
  }
  if (state.tick < c.startTick) return state;
  const rand = mulberry32(state.seed + state.tick * 83);
  if (state.tick === c.startTick) {
    // The sea comes in first.
    const flooded = startDisaster({ ...state, disaster: null }, "flood", rand, 0);
    return { ...flooded, log: ["The climate crisis is here: a heatwave, and the sea is coming over the low land.", ...flooded.log].slice(0, 30) };
  }
  // A great storm midway through.
  if (state.tick === c.startTick + Math.round(CLIMATE.ticks / 2) && !disasterActive(state)) return startDisaster(state, "storm", rand, 0);
  if (state.tick >= c.endTick) {
    return {
      ...state,
      climate: null,
      climateDone: true,
      nextRaidTick: state.tick + RAID_GAP.base,
      log: [
        `The worst has passed. The crisis took ${Math.round(c.deaths)} lives. ${state.nation ?? "Your people"} came through. Next: learn Computers and grow to ${FUTURE_POPULATION} people to enter the Future.`,
        ...state.log,
      ].slice(0, 30),
    };
  }
  const rate = 1 - (1 - climateToll(state)) ** (1 / CLIMATE.ticks);
  const died = Math.min(state.population - 1, state.population * rate);
  const counted = bumpStats(state, (st) => {
    st.deaths.climate = (st.deaths.climate ?? 0) + died;
  });
  return { ...counted, population: state.population - died, climate: { ...c, deaths: c.deaths + died } };
}

export function caravanCost(state: GameState): Partial<Resources> {
  const d = travelDiscount(state);
  return { food: Math.round((CARAVAN.cost.food ?? 0) * d), wood: Math.round((CARAVAN.cost.wood ?? 0) * d) };
}

export function caravanError(state: GameState): string | null {
  if (!state.researched.includes("barter-roads")) return "Research Silk Road Contact first";
  const markets = countBuildings(state).market ?? 0;
  if (!markets) return "Build a Market first";
  if ((state.caravans ?? []).length >= markets) return "Every Market's caravan is already out";
  if (state.plague?.closed) return "The harbour and the roads are closed";
  if (state.world && !caravanPartner(state)) return "Find a people to trade with first (explore by canoe or ship)";
  if (!canAfford(state, caravanCost(state))) return "Not enough food and wood";
  return null;
}

// Who our caravans trade with: the Silk Steppe, or in an endless world the
// friendliest people we know who aren't at war with us.
export function caravanPartner(state: GameState): KingdomId | null {
  if (!state.world) return "steppe";
  const id = standIn(state, "steppe");
  return id && moodOf(state.kingdoms![id].mood) !== "hostile" ? id : null;
}

// The forest a new field would clear: the nearest unbuilt, unprotected forest tile in reach.
export function forestToClear(state: GameState, tile: Tile): Tile | null {
  const kept = state.protectedTiles ?? [];
  return (
    state.tiles
      .filter((t) => t.terrain === "forest" && !t.building && !kept.includes(t.id) && hexDistance(t, tile) <= FARM_RAIN.clearRange)
      .sort((a, b) => hexDistance(a, tile) - hexDistance(b, tile) || b.growth - a.growth)[0] ?? null
  );
}

// A food building with a quarry close by: its crops or berries are under dust.
export function dusty(state: GameState, tile: Tile, building = tile.building): boolean {
  if (!building || !QUARRY_DUST.hits.includes(building)) return false;
  return state.tiles.some(
    (t) => t.building === "quarry" && t.id !== tile.id && hexDistance(t, tile) <= QUARRY_DUST.range,
  );
}

// What placing `building` on `tile` would do with dust, for the placement card.
export function dustNote(state: GameState, tile: Tile, building: string): string | null {
  const loss = Math.round(QUARRY_DUST.foodLoss * 100);
  if (building === "quarry") {
    const hit = state.tiles.filter(
      (t) => t.building && QUARRY_DUST.hits.includes(t.building) && hexDistance(t, tile) <= QUARRY_DUST.range,
    ).length;
    return hit ? `Dust would cut the food of ${hit} building${hit === 1 ? "" : "s"} nearby by ${loss}%.` : null;
  }
  return dusty(state, tile, building) ? `A quarry nearby: this would make ${loss}% less food.` : null;
}

// How much harm placing `building` here would do (what the placement card warns
// about): quarry dust on food buildings, a fire scaring a gatherer's game, a
// field clearing forest. The tutorial hand and guided steps avoid it.
export function placementHarm(state: GameState, tile: Tile, building: string): number {
  let harm = 0;
  if (building === "quarry")
    harm += 5 * state.tiles.filter((t) => t.building && QUARRY_DUST.hits.includes(t.building) && hexDistance(t, tile) <= QUARRY_DUST.range).length;
  if (dusty(state, tile, building)) harm += 5;
  if (scaredByFire(state, tile, building)) harm += 4;
  if (building === "campfire")
    harm += 4 * state.tiles.filter((t) => t.building === "gatherer" && hexDistance(t, tile) <= FIRE_SCARE.range).length;
  if (building === "farm" && forestToClear(state, tile)) harm += 2;
  if (sparkNote(state, tile, building)) harm += 3;
  // Smoke: a coal plant or factory by people's homes, or a home by the smoke.
  const homes = ["hut", "house", "townhouse", "apartments"];
  if (BUILDINGS_BY_ID[building]?.smog)
    harm += 5 * state.tiles.filter((t) => t.building && homes.includes(t.building) && hexDistance(t, tile) <= SMOG.range).length;
  if (homes.includes(building) && state.tiles.some((t) => t.building && BUILDINGS_BY_ID[t.building]?.smog && hexDistance(t, tile) <= SMOG.range)) harm += 5;
  return harm;
}

// Buildings on our overseas outposts.
export function overseasBuildings(state: GameState) {
  const home = state.tiles[state.startTile]?.island ?? 0;
  return state.tiles.filter((t) => t.building && t.island >= 0 && t.island !== home).length;
}

export function production(state: GameState): Resources {
  // No base Knowledge: it comes from milestones, teaching buildings and literacy.
  const out: Resources = { food: 0, wood: 0, stone: 0, knowledge: 0, currency: 0 };
  const closed = !!state.plague?.closed;
  // Industrial: electric factories (as well as the grid covers them), and
  // railway stations that carry goods to markets, factories and trading posts.
  const electric = state.researched.includes("electricity") ? 1 + POWER.factoryBoost * powerCover(state) : 1;
  const rail = 1 + STATION.boost * Math.min(STATION.max, countBuildings(state).station ?? 0);
  for (const tile of state.tiles) {
    if (!tile.building) continue;
    // Under flood water nothing works until it goes down.
    if (isFlooded(state, tile)) continue;
    // Hard mode: a worn building makes less, a broken one nothing.
    const worn = wearFactor(tile);
    if (worn <= 0) continue;
    const def = BUILDINGS_BY_ID[tile.building];
    // A landmark gives nothing until it's finished.
    if (def.landmark && !landmarkWorking(state, tile.building)) continue;
    // A closed harbour: no sea trade.
    if (closed && (tile.building === "harbour" || tile.building === "tradingpost")) continue;
    const factor =
      tile.building === "woodcutter"
        ? woodcutterYield(state, tile)
        : tile.building === "farm"
          ? farmFactor(state, tile)
          : // The drought dries up the wild plants and the grass for the herds.
            (tile.building === "gatherer" || tile.building === "pen") && inDrought(state)
            ? DROUGHT.wild
            : 1;
    const dust = (dusty(state, tile) ? 1 - QUARRY_DUST.foodLoss : 1) * (scaredByFire(state, tile) ? 1 - FIRE_SCARE.foodLoss : 1);
    // Gatherer camps share what the wild can give.
    const share =
      (tile.building === "gatherer" ? gathererShare(state) : teachingShare(state, tile.building)) *
      (state.tick < (state.helpers?.[tile.id] ?? 0) ? 1 + DROP.helpBoost : 1);
    // An improved building (stone, bronze, iron, steel) makes more from the same land.
    const better = improveFactor(tile);
    const boost =
      (tile.building === "factory" ? electric : 1) *
      (["market", "factory", "tradingpost"].includes(tile.building) ? rail : 1) *
      // Future: what needs power works as well as the grid covers it; robots
      // help on farms, in factories, quarries and the woods; weather
      // satellites help the fields.
      (def.era >= 5 && (def.power ?? 0) < 0 ? powerCover(state) : 1) *
      (state.researched.includes("automation") && AUTOMATION.buildings.includes(tile.building) ? 1 + AUTOMATION.boost : 1) *
      (tile.building === "farm" && spaceDone(state, "satellites") ? 1 + SPACE.fieldBoost : 1) *
      (tile.building === "farm" && spaceDone(state, "mars") ? 1 + SPACE.marsField : 1) *
      // Small advancements: seed saving for fields, baskets for gatherers.
      (tile.building === "farm" && state.researched.includes("seedsaving") ? 1.1 : 1) *
      (tile.building === "gatherer" && state.researched.includes("basketry") ? 1.2 : 1) *
      // Touching the right neighbours (CONNECTIONS).
      (1 + connectionBonus(state, tile));
    // Hunters with nothing to hunt for gather wood at their camp instead; the
    // gathering of wild plants goes on.
    const resting = tile.building === "gatherer" && state.huntersHelping;
    // Time lost walking to work from the nearest home (TRANSPORT).
    const walk = commuteLoss(state, tile);
    if (resting) out.wood += HUNTERS.wood * factor * share * boost * worn * better;
    for (const [k, v] of Object.entries(def.produces ?? {}))
      // Costs (a bathhouse burning wood) don't shrink as it wears; output does.
      out[k as keyof Resources] += (v ?? 0) * factor * share * boost * (k === "food" ? dust * (resting ? HUNTERS.foodKept : 1) : 1) * ((v ?? 0) > 0 ? worn * better * (1 - walk) : 1);
    if (def.depositBonus && tile.deposit === def.depositBonus.deposit) {
      for (const [k, v] of Object.entries(def.depositBonus.amount))
        out[k as keyof Resources] += (v ?? 0) * share;
    }
    if (tile.building === "fishing") {
      const fishNearby = state.tiles.some(
        (t) => t.deposit === "fish" && hexDistance(t, tile) === 1,
      );
      if (fishNearby) out.food += 0.4;
    }
  }
  // The Grand Harbour: fish sell well.
  if (landmarkWorking(state, "harbour") && !closed) out.food += (countBuildings(state).fishing ?? 0) * 0.4 * (LANDMARK.harbourFish - 1);
  // Bronze tools: each smithy (up to three) makes every worker 20% better.
  const smithies = countBuildings(state).smithy ?? 0;
  // Guild Halls train better smiths: each makes the tools 10% better.
  const guilds = smithies ? Math.min(3, countBuildings(state).guildhall ?? 0) : 0;
  // Factories make better tools again: +10% each (up to three).
  const factories = Math.min(3, countBuildings(state).factory ?? 0);
  const tools = (1 + 0.2 * Math.min(3, smithies)) * (1 + LEARNING.guildTools * guilds) * (1 + 0.1 * factories);
  out.food *= tools;
  out.wood *= tools;
  // ...but every smithy burns wood for charcoal, all the time (more for iron).
  out.wood -= smithies * SMITHY_CHARCOAL * (state.researched.includes("legions") ? IRON_CHARCOAL : 1);
  // Worn-out land gives smaller harvests.
  out.food *= 1 - 0.4 * landStrain(state);
  // The sick can't work (but they still eat).
  const workforce = 1 - 0.8 * sickShare(state);
  out.food *= workforce;
  out.wood *= workforce;
  const counts = countBuildings(state);
  out.currency += state.population * 0.02;
  out.knowledge += state.meters.literacy * 0.001;

  if (state.researched.includes("spears")) out.food *= 1.15;
  if (state.culture === "farmers") out.food *= 1.25;
  if (state.culture === "mariners") out.food += (counts.fishing ?? 0) * 0.45;
  if (state.culture === "scholars") out.knowledge *= 1.5;
  if (state.culture === "traders") out.currency *= 1.5;
  // Treaties: trade every day with a friendly kingdom (not while the harbour is closed).
  // (More under the Council's Open Trade; less under its sanctions.)
  const treatyTrade = DIPLOMACY.treaty.trade * (councilBound(state) && lawInForce(state, "trade") ? COUNCIL.trade : 1) * (sanctioned(state) ? COUNCIL.sanction : 1);
  if (!closed) for (const k of Object.values(state.kingdoms ?? {})) if (k.treaty) out.currency += treatyTrade;
  // Our ports on friendly islands: trade whenever our ships dock.
  if (!closed) for (const k of Object.values(state.kingdoms ?? {})) if (k.port && !k.conquered) out.currency += PORT.trade * (sanctioned(state) ? COUNCIL.sanction : 1);
  // Conquered kingdoms pay tribute.
  for (const k of Object.values(state.kingdoms ?? {}))
    if (k.conquered) {
      out.currency += CONQUEST.tribute.currency;
      out.food += CONQUEST.tribute.food;
    }
  if (state.researched.includes("printing")) out.knowledge *= LEARNING.printingKnowledge;
  if (state.researched.includes("computers")) out.knowledge *= 1.3;
  // Multiplayer: the match's speed.
  if (state.mp) out.knowledge *= MP.pace[state.mp.speed];
  // Tired from overwork: less of everything they make.
  const tired = 1 - fatigueLoss(state);
  if (tired < 1) for (const k of Object.keys(out) as (keyof Resources)[]) if (out[k] > 0) out[k] *= tired;
  if (spaceDone(state, "telescope")) out.knowledge *= 1 + SPACE.knowledgeBoost;
  if (spaceDone(state, "probe")) out.knowledge *= 1 + SPACE.probeBoost;
  if (spaceDone(state, "asteroids")) out.stone += SPACE.asteroidStone;
  // The climate tipped: for good, hotter summers and droughts cut harvests.
  if (state.tipped) out.food *= 1 - TIPPING.food;
  // The climate crisis: heat and storms ruin crops, the warmer the worse.
  if (inClimateCrisis(state)) out.food *= Math.max(0.3, 1 - CLIMATE.cropLoss * warming(state));
  if (state.researched.includes("roads")) out.currency *= ROADS_COINS;
  // The many smaller Industrial advancements.
  const more: [keyof Resources, BoostKey][] = [["food", "food"], ["wood", "wood"], ["stone", "stone"], ["knowledge", "knowledge"], ["currency", "coins"]];
  for (const [r, key] of more) if (out[r] > 0) out[r] *= 1 + boostOf(state, key);
  // The economy: how work is organised and paid (see economy.ts), and the
  // day's wages, paid from the day's money.
  const eco = economyEffects(state);
  if (out.food > 0) out.food *= eco.food;
  if (out.wood > 0) out.wood *= eco.goods;
  if (out.stone > 0) out.stone *= eco.goods;
  if (out.knowledge > 0) out.knowledge *= eco.knowledge;
  if (out.currency > 0) out.currency *= eco.coins;
  out.currency -= eco.bill;
  return out;
}

// The day's production before wages (what income per person counts).
export function grossProduction(state: GameState): Resources {
  const prod = production(state);
  return { ...prod, currency: prod.currency + economyEffects(state).bill };
}

// Income per person a day, and what goes into it (see economy.ts).
export const incomeNow = (state: GameState) => incomeOf(state, grossProduction(state));

export function consumption(state: GameState) {
  return (
    (state.population * FOOD_PER_PERSON + state.soldiers * FOOD_PER_WARRIOR * (state.researched.includes("knights") ? KNIGHTS.food : 1)) *
    DIFFICULTIES[state.difficulty].consumption *
    (eatingRaw(state) ? RAW_FOOD : 1) *
    // A high-income town eats (and uses) more.
    (state.income?.level === "high" && hasEconomy(state) ? INCOME.high.eat : 1)
  );
}

// No lit fire (after the tutorial): nothing can be cooked, so food goes less far.
// With Warm Clothes, families cook at small hearths in their homes instead.
export function eatingRaw(state: GameState) {
  return state.tutorialStep >= TUTORIAL.length && !state.researched.includes("hide-clothing") && !state.tiles.some((t) => isLit(state, t));
}

// Every game starts with one woodcutter already working, so the player can
// never end up with no wood and no way to get more.
// A wildfire never kills more than this share of the tribe at once.
const FIRE_DEATH_SHARE = 0.25;

// Exactly what the tutorial makes the player buy, so they never have to wait.
export function tutorialBudget(state: GameState, steps = TUTORIAL.map((_, i) => i)): Resources {
  const total: Resources = { food: 0, wood: 0, stone: 0, knowledge: 0, currency: 0 };
  const add = (cost: Partial<Resources>) => {
    for (const [k, v] of Object.entries(cost)) total[k as keyof Resources] += v ?? 0;
  };
  for (const id of steps.flatMap((i) => TUTORIAL[i]?.buys ?? [])) {
    if (id === "scout") add(scoutCost(state));
    else if (id === "train") add(TRAIN_COST);
    else if (BUILDINGS_BY_ID[id]) add(buildingCost(state, BUILDINGS_BY_ID[id]));
    else if (TREE_BY_ID[id]) add({ knowledge: TREE_BY_ID[id].cost });
  }
  return total;
}

// A campfire on the nearest open grass; returns its tile id (or null).
function giveStartingCampfire(tiles: Tile[], home: Tile) {
  const pit = tiles
    .filter((t) => t.revealed && t.terrain === "grass" && !t.building)
    .sort((a, b) => hexDistance(a, home) - hexDistance(b, home))[0];
  if (!pit) return null;
  pit.building = "campfire";
  return pit.id;
}

// Games that skip the tutorial get their woodcutter for free, so wood can never run dry for good.
function giveStartingWoodcutter(tiles: Tile[], home: Tile) {
  const forest = tiles
    .filter((t) => t.terrain === "forest" && t.island === home.island)
    .sort((a, b) => hexDistance(a, home) - hexDistance(b, home))[0];
  if (!forest) return;
  forest.building = "woodcutter";
  revealAround(tiles, forest, 2);
}

export function demolishRefund(def: BuildingDef): Partial<Resources> {
  return Object.fromEntries(
    Object.entries(def.cost).map(([k, v]) => [k, Math.floor((v ?? 0) / 2)]),
  );
}

// From the Industrial era, a sold building leaves scrap to clear instead of coins back.
export function scrapEra(state: GameState) {
  return state.era >= SCRAP.fromEra;
}

// What clearing a building's scrap would salvage.
export function salvageOf(state: GameState, def: BuildingDef): Partial<Resources> {
  const share = state.researched.includes("recycling") ? SCRAP.recycled : SCRAP.salvage;
  return Object.fromEntries(Object.entries(def.cost).map(([k, v]) => [k, Math.floor((v ?? 0) * share)]));
}

// What clearing a scrap pile costs: the work, unless we recycle.
export function scrapClearCost(state: GameState): Partial<Resources> {
  return state.researched.includes("recycling") ? {} : SCRAP.clearCost;
}

export function demolishError(state: GameState, tile: Tile): string | null {
  if (!tile.building && state.scrap?.[tile.id]) return canAfford(state, scrapClearCost(state)) ? null : "Not enough coins to clear the scrap";
  // An empty forest can be cleared back to grassland (not the protected grove).
  if (!tile.building && tile.terrain === "forest") return (state.protectedTiles ?? []).includes(tile.id) ? "This old grove is protected" : null;
  if (!tile.building) return "Nothing to sell";
  if (BUILDINGS_BY_ID[tile.building]?.landmark) return "A landmark stays for good";
  if (tile.building === "woodcutter" && (countBuildings(state).woodcutter ?? 0) <= 1) {
    return "You need at least one woodcutter";
  }
  return null;
}

export const DEMOLISH_TOOL = "__demolish";

// A building that needs open grass, placed on forest: the trees are felled
// first (fields need the Heavy Plough for that).
export function clearsForest(state: GameState, tile: Tile, building: string) {
  const def = BUILDINGS_BY_ID[building];
  return !!def && building !== "farm" && tile.terrain === "forest" && !tile.building && def.terrain.includes("grass") && !def.terrain.includes("forest");
}

// The wood from clearing a forest tile: more from a grown forest than saplings.
export function clearLandWood(tile: Tile) {
  return Math.max(1, Math.round(CLEAR_LAND.wood * Math.min(1, Math.max(0.15, tile.growth))));
}

// During the tutorial only what it has introduced so far can be used.
export function tutorialLocked(state: GameState, id: string) {
  if (state.tutorialStep >= TUTORIAL.length) return false;
  return !TUTORIAL.slice(0, state.tutorialStep + 1).some((step) => step.unlocks.includes(id));
}

export const NO_FIRE_PENALTY = 15;
// Below this happiness the tribe starts to fall apart (see unrestLimit).
export const UNREST_LEVEL = 15;

// Game ticks → real seconds at 1× speed, for text shown to the player.
export function secs(ticks: number) {
  return Math.ceil(ticks * TICK_SECONDS);
}

// A per-tick amount → per real second at 1× speed.
export function perSecond(perTick: number) {
  return perTick / TICK_SECONDS;
}

// Real seconds per tick right now: First-time mode starts with a slower clock.
export function tickSeconds(state: GameState) {
  return state.difficulty === "first" && state.tick < GENTLE.slowTicks ? TICK_SECONDS * GENTLE.slowFactor : TICK_SECONDS;
}

// First-time mode spaces events and raids further apart for its first stretch.
function gapFactor(state: GameState) {
  return state.difficulty === "first" && state.tick < GENTLE.calmUntil ? GENTLE.gapFactor : 1;
}

export interface Warning {
  id: "fire" | "food" | "wood" | "famine" | "tired" | "unrest" | "collapse" | "behind" | "land" | "sick" | "rain" | "wear" | "roof" | `hostile-${string}` | "soil" | "deadline" | "water";
  icon: IconId;
  text: string;
  // Ticks left on the countdown in the text; "{secs}" in the text is where it goes.
  countdown?: number;
  severe: boolean;
}

// Ticks left before the tribe falls behind the rest of the world (null when the
// clock isn't running: the tutorial, the Ancient era before the legion, the
// Classical era, or already ready to go). The Stone Age clock starts when the
// tutorial ends; the Ancient one when the Roman legion is beaten.
export function behindTicksLeft(state: GameState): number | null {
  if (state.phase !== "playing" || state.debrief || state.tutorialStep < TUTORIAL.length) return null;
  // Realistic time: the next era is tens of thousands of real years away, so
  // there is no deadline.
  if (state.realTimeFrom) return null;
  if (readyForNextEra(state)) return null;
  if (state.era === 0) {
    const deadline = ERA_DEADLINE[state.difficulty] ?? ERA_DEADLINE.normal;
    return deadline - (state.tick - (state.eraStartTick ?? 0));
  }
  if (state.era === 1 && state.legionBeatenTick !== undefined) {
    const deadline = ANCIENT_DEADLINE[state.difficulty] ?? ANCIENT_DEADLINE.normal;
    return deadline - (state.tick - state.legionBeatenTick);
  }
  return null;
}

// The Stone Age year at a given tick: from its start year to the Ancient era's
// start year over the deadline, counted from the end of the tutorial (it holds
// still during the tutorial).
export function stoneAgeYear(state: GameState, tick: number) {
  if (state.eraStartTick === undefined) return state.year;
  const deadline = ERA_DEADLINE[state.difficulty] ?? ERA_DEADLINE.normal;
  const progress = Math.min(1, Math.max(0, (tick - state.eraStartTick) / deadline));
  return ERAS[0].startYear + (ERAS[1].startYear - ERAS[0].startYear) * progress;
}

// The year at the next tick. The Stone Age follows its deadline; so does the
// Ancient era once the legion is beaten (reaching the Classical era's first year
// exactly as the world moves on). Otherwise a fixed number of years a tick,
// slowing down over the last YEAR_EASE years and settling one year before the
// next era's first year (entering an era sets the year to its start, so going
// past it would make the calendar jump back). The top bar rolls the year
// towards this between ticks.
const YEAR_EASE = 50;
export function nextYear(state: GameState): number {
  const tick = state.tick + 1;
  if (state.era === 0) return stoneAgeYear(state, tick);
  if (state.era === 1 && state.legionBeatenTick !== undefined) {
    const from = state.legionBeatenYear ?? state.year;
    const deadline = ANCIENT_DEADLINE[state.difficulty] ?? ANCIENT_DEADLINE.normal;
    const progress = Math.min(1, Math.max(0, (tick - state.legionBeatenTick) / deadline));
    return from + (ERAS[2].startYear - from) * progress;
  }
  // Build to Last: years go by steadily, right up to the deadline.
  if (state.mode === "last") return state.year + LAST.yearsPerTick;
  // General mode: a general's career, a year every half minute or so, and
  // the calendar never stops (there is no next era to wait for).
  if (state.mode === "general") return state.year + GENERAL.yearsPerTick;
  const next = ERAS[state.era + 1];
  const perTick = ERAS[state.era].yearsPerTick;
  if (!next) return state.year + perTick;
  const last = next.startYear - 1;
  const left = last - state.year;
  if (left <= 0) return state.year;
  return Math.min(last, state.year + perTick * Math.max(0.05, Math.min(1, left / YEAR_EASE)));
}

export function warnings(state: GameState): Warning[] {
  // General mode: only the war's warnings (a hostile kingdom).
  if (state.mode === "general") return townWarnings(state).filter((w) => w.id.startsWith("hostile-"));
  return townWarnings(state);
}
function townWarnings(state: GameState): Warning[] {
  // During the tutorial Elder Ama explains what to do; warnings would only nag.
  // The same during Build to Last's guide.
  if (state.tutorialStep < TUTORIAL.length) return [];
  if (state.mode === "last" && (state.lastStep ?? LAST_TUTORIAL.length) < LAST_TUTORIAL.length) return [];
  const out: Warning[] = [];
  const prod = production(state);
  const netFood = prod.food - consumption(state);
  const famineLimit = DIFFICULTIES[state.difficulty].famineLimit;

  // Build to Last: the deadline is coming.
  if (state.mode === "last" && state.year >= LAST.warnFrom && !state.finished)
    out.push({
      id: "deadline",
      icon: "warning",
      text: `Only ${Math.max(0, Math.ceil(LAST.deadline - state.year))} years left until ${LAST.deadline}. Solve all three problems and hold them, or the town won't last.`,
      severe: state.year >= LAST.deadline - 10,
    });
  const tired = state.tiles.filter((t) => soilOf(state, t) === "tired").length;
  if (tired)
    out.push({
      id: "soil",
      icon: "wheat",
      text: `${tired} field${tired === 1 ? " has" : "s have"} tired soil and grow${tired === 1 ? "s" : ""} half the food (orange flags). Click one and let it rest, or learn Three-Field Rotation.`,
      severe: false,
    });
  if (state.famineTicks > 0) {
    out.push({
      id: "famine",
      icon: "skull",
      text: "Your people are starving: about one dies every 10 s, and those we can't feed leave. The tribe is lost in {secs}s unless you find food.",
      countdown: Math.max(0, famineLimit - state.famineTicks) / (inDrought(state) ? FAMINE.droughtClock : 1),
      severe: true,
    });
  } else if (netFood < 0 && state.resources.food / -netFood < 45) {
    out.push({
      id: "food",
      icon: "meat",
      text: "Food is running low: about {secs}s left. Build gatherers or farms.",
      countdown: state.resources.food / -netFood,
      severe: state.resources.food / -netFood < 20,
    });
  }

  // Overworked: more jobs than hands.
  if ((state.fatigue ?? 0) >= WORK.warnAt) {
    const w = workload(state);
    out.push({
      id: "tired",
      icon: "sad",
      text: `Your people are worn out: ${w.needed} jobs, ${w.workers} people free to work (the sick can't; warriors help half the time). They make ${Math.round(fatigueLoss(state) * 100)}% less and are unhappier. Grow the town, train fewer warriors, remove buildings you don't need, or learn Rest Days.`,
      severe: (state.fatigue ?? 0) >= 70,
    });
  }

  // Stone and Ancient Ages: people need water every day.
  if (everydayWater(state)) {
    const dry = Math.floor(state.population) - waterSupply(state);
    if (dry > 0)
      out.push({
        id: "water",
        icon: "drop",
        text: `${dry} ${dry === 1 ? "person has" : "people have"} no water nearby: build homes beside the river${potteryHelps(state) ? ", or research Pottery & Storage to carry water in jars" : ""}. Thirsty people are unhappy and fall sick.`,
        severe: dry >= state.population / 3,
      });
  }

  // People with no roof over their heads: say why, if a home was just lost.
  const homeless = homelessCount(state);
  if (homeless > 0) {
    const lost = state.homeLost && state.tick - state.homeLost.tick < 120 ? state.homeLost : null;
    out.push({
      id: "roof",
      icon: "hut",
      text: `${lost ? `We lost a ${lost.name}. ` : ""}${homeless} ${homeless === 1 ? "person has" : "people have"} no roof over their heads: build homes. Sleeping out in the cold makes people unhappy (−${homelessMood(state)} happiness) and sick.`,
      severe: !!lost || state.meters.shelter < 30,
    });
  }

  if (state.unrestTicks > 0) {
    const unrestLimit = DIFFICULTIES[state.difficulty].unrestLimit;
    out.push({
      id: "unrest",
      icon: "sad",
      text: "Your people are miserable! They will leave in {secs}s unless you cheer them up.",
      countdown: Math.max(0, unrestLimit - state.unrestTicks),
      severe: true,
    });
  }

  // A kingdom at war with us sends its armies.
  for (const id of hostileKingdoms(state)) {
    out.push({
      id: `hostile-${id}`,
      icon: "crown",
      text:
        state.mode === "free" && id === FREE.crown
          ? `${capital(kingdomName(state, id))} wants us back: its armies will land. Beat ${FREE.beat} of them and it will give up.`
          : state.general?.war.includes(id)
            ? `We are at war with ${kingdomName(state, id)}: its armies will come. Keep soldiers home, and warships to meet them at sea.`
            : `${capital(kingdomName(state, id))} is hostile: its armies will attack. Send them gifts, or build up our defense.`,
      severe: false,
    });
  }

  const behind = behindTicksLeft(state);
  if (behind !== null && behind <= LEFT_BEHIND_WARN) {
    out.push({
      id: "behind",
      icon: "warning",
      text:
        state.era === 0
          ? `The world is moving on: other peoples have learned to farm. Reach the Ancient era before ${formatYear(ERAS[1].startYear)} (in {secs}s) or be left behind.`
          : `The world is moving on: other peoples trade with coins and build towns. Reach the Classical era before ${formatYear(ERAS[2].startYear)} (in {secs}s) or be left behind.`,
      countdown: Math.max(0, behind),
      severe: true,
    });
  }

  if ((state.collapseTicks ?? 0) > 0) {
    out.push({
      id: "collapse",
      icon: "leaf",
      text: `The land is collapsing! Sustainability is below ${COLLAPSE.level}. Plant trees, log selectively and stop clearing forest, or your people must leave in {secs}s.`,
      countdown: Math.max(0, COLLAPSE.ticks - (state.collapseTicks ?? 0)),
      severe: true,
    });
  }

  if ((state.sick ?? 0) >= 0.5) {
    const n = Math.round(state.sick ?? 0);
    out.push({
      id: "sick",
      icon: "ill",
      text:
        diseaseName(state) === "curse"
          ? `A curse from the gods: ${n} of your people lie with fever and coughing and can't work. The elders have no cure. Research Herbalism.`
          : `${n} people are sick with fever and can't work. ${cureHint(state)} and stop the spread.`,
      severe: sickShare(state) > 0.2,
    });
  }

  const trend = sustainabilityTrend(state);
  if (trend <= -4 && state.strainTicks === 0) {
    out.push({
      id: "land",
      icon: "leaf",
      text: `The land is getting worse: Sustainability fell ${Math.round(-trend)} in the last minute. Click the leaf meter to see why.`,
      severe: false,
    });
  }

  if (state.strainTicks > 0 && landStrain(state) > 0) {
    // Name what is costing the land the most, so the fix is clear.
    const worst = sustainabilityBreakdown(state)
      .filter((p) => p.value < 0)
      .sort((a, b) => a.value - b.value)[0];
    const cause = worst ? ` The biggest cost: ${worst.label.toLowerCase()} (${Math.round(worst.value)}).` : "";
    out.push({
      id: "land",
      icon: "leaf",
      text:
        (landStrain(state) >= 1
          ? "The land is exhausted: forests have stopped growing back and harvests are shrinking."
          : "The land is wearing out: forests grow back slower and harvests shrink.") + cause,
      severe: landStrain(state) > 0.5,
    });
  }

  if (wearsOut(state)) {
    const worn = state.tiles.filter((t) => t.building && (t.worn ?? 0) >= WEAR.warnAt);
    const broken = worn.filter((t) => (t.worn ?? 0) >= 1).length;
    if (worn.length) {
      out.push({
        id: "wear",
        icon: "hammer",
        text: `${worn.length} building${worn.length === 1 ? "" : "s"} need${worn.length === 1 ? "s" : ""} repair${broken ? ` (${broken} broken down and making nothing)` : ""}. Click one to repair it.`,
        severe: broken > 0,
      });
    }
  }

  if (state.resources.wood < 8) {
    out.push({
      id: "wood",
      icon: "log",
      text:
        prod.wood < 0
          ? "Wood is running out and your fires are burning it faster than you cut it."
          : "Wood is low. Wait for your woodcutters before building more.",
      severe: state.resources.wood < 2,
    });
  }

  // (In the great drought its own banner says so.)
  if ((countBuildings(state).farm ?? 0) > 0 && rainfall(state) < FARM_RAIN.warnBelow && !inDrought(state)) {
    out.push({
      id: "rain",
      icon: "wheat",
      text: `The rains are failing: fields grow only ${Math.round(rainfall(state) * 100)}%. Forests bring rain, so plant saplings.`,
      severe: rainfall(state) < 0.65,
    });
  }

  if (hasLitFire(state) && coldShare(state) > 0.05) {
    const cold = Math.round(coldShare(state) * state.population);
    out.push({
      id: "fire",
      icon: "flame",
      text: state.researched.includes("hide-clothing")
        ? `${cold} people are cold and becoming unhappy. Each fire warms ${GROWTH_PRESSURE.peoplePerFire}; each Livestock Pen clothes ${GROWTH_PRESSURE.peoplePerPen}.`
        : `Not enough campfires: ${cold} people are cold and becoming unhappy. Each fire warms ${GROWTH_PRESSURE.peoplePerFire}.`,
      severe: false,
    });
  }

  if (!hasLitFire(state) && coldShare(state) > 0.05 && state.researched.includes("hide-clothing")) {
    const cold = Math.round(coldShare(state) * state.population);
    out.push({
      id: "fire",
      icon: "sheep",
      text: `${cold} people have no warm clothes. Each Livestock Pen clothes ${GROWTH_PRESSURE.peoplePerPen} (or light a campfire).`,
      severe: false,
    });
  } else if (!hasLitFire(state) && coldShare(state) > 0.05) {
    const noCampfire = (countBuildings(state).campfire ?? 0) === 0;
    out.push({
      id: "fire",
      icon: "flame",
      text: noCampfire
        ? `No campfire! Your people are cold (−${NO_FIRE_PENALTY} happiness) and eat their food raw (${Math.round((RAW_FOOD - 1) * 100)}% more food).`
        : `Your campfire has gone out. Click it to relight it (${RELIGHT_WOOD} wood). Your people are cold (−${NO_FIRE_PENALTY} happiness) and eat their food raw (${Math.round((RAW_FOOD - 1) * 100)}% more food).`,
      severe: true,
    });
  }
  return out;
}

// A fire only counts if there's wood to keep it burning.
export function hasLitFire(state: GameState) {
  return litFires(state).length > 0;
}

export interface SustainPart {
  label: string;
  value: number;
  hint: string;
  // What to do about it, with this town's numbers (shown by "What should I fix?").
  fix?: string;
}

// Everything that pushes Sustainability up or down, so the player can see
// exactly what their choices are costing the land. computeMeters sums these.
export function sustainabilityBreakdown(state: GameState): SustainPart[] {
  const counts = countBuildings(state);
  const lit = litFires(state).length;
  const cover = forestCover(state);
  const dugTotal = state.tiles.reduce((sum, t) => sum + (t.dug ?? 0), 0);
  const cutHills = state.tiles.filter((t) => (t.dug ?? 0) > 0).length;
  // For the fixes: thin forest near home, clear-cutting woodcutters, fires
  // beyond what keeps everyone warm.
  const home = state.tiles[state.startTile];
  const thin = state.tiles.filter((t) => t.terrain === "forest" && !t.building && t.growth < 0.6 && hexDistance(t, home) <= LAND.radius).length;
  const clearCutters = state.tiles.filter((t) => t.building === "woodcutter" && loggingMode(state, t) === "clear").length;
  const pensWarm = state.researched.includes("hide-clothing") ? (counts.pen ?? 0) * GROWTH_PRESSURE.peoplePerPen : 0;
  const firesNeeded = Math.max(1, Math.ceil(Math.max(0, state.population - pensWarm - (counts.townhouse ?? 0) * TOWN.warmth) / GROWTH_PRESSURE.peoplePerFire));
  const spareFires = Math.max(0, lit - firesNeeded);
  const forestFix = [
    thin
      ? state.researched.includes("early-farming")
        ? `Plant saplings on the ${thin} thinned patch${thin === 1 ? "" : "es"} of forest near the village (Plant button, ${PLANT_COST.food} food each).`
        : `Learn Early Farming, then plant saplings on the ${thin} thinned patch${thin === 1 ? "" : "es"} of forest near the village.`
      : "",
    clearCutters ? `Switch ${clearCutters} woodcutter${clearCutters === 1 ? "" : "s"} to selective logging (click a Woodcutter): half the wood, but the forest keeps up.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const parts: SustainPart[] = [
    {
      label: `Forest standing: ${Math.round(cover * 100)}%`,
      value: -(1 - cover) * 85,
      hint: "Woodcutters fell trees faster than they grow back. Selective logging and replanting help.",
      fix: forestFix || "Leave the forest to grow back: it takes a few minutes.",
    },
    {
      label: `Smoke from ${lit} fire${lit === 1 ? "" : "s"}`,
      value: -lit * 2,
      hint: "Every fire burns wood and fills the air with smoke.",
      fix: spareFires
        ? `Let ${spareFires} fire${spareFires === 1 ? "" : "s"} go out (click a fire to send its keeper away): ${firesNeeded} keep${firesNeeded === 1 ? "s" : ""} everyone warm.`
        : state.researched.includes("hide-clothing")
          ? "Every fire is needed for warmth. Livestock Pens (with Warm Clothes) keep people warm without one."
          : "Every fire is needed for warmth. Learn Warm Clothes so Livestock Pens can keep people warm instead.",
    },
    {
      label: `${cutHills} hillside${cutHills === 1 ? "" : "s"} cut away by quarries`,
      value: -((counts.quarry ?? 0) * QUARRY_CUT.perQuarry + dugTotal * QUARRY_CUT.perHill),
      hint: "Quarries cut the hill down for good: the scar stays even after the quarry is gone. Their dust also smothers nearby crops.",
      fix: counts.quarry
        ? `Demolish quarries you no longer need (${counts.quarry} working). The cut hills stay, but they stop getting worse.`
        : "The cut hills never grow back. Build fewer quarries in future.",
    },
    {
      label: `${counts.gatherer ?? 0} gatherer camp${counts.gatherer === 1 ? "" : "s"} hunting the wild`,
      value: -Math.max(0, (counts.gatherer ?? 0) - GATHERING.freeCamps) * GATHERING.sustainPerExtra,
      hint: `The wild can feed ${GATHERING.freeCamps} camps. Past that, animals are hunted faster than they can have young, and there are fewer each year.`,
      fix: `Demolish ${Math.max(0, (counts.gatherer ?? 0) - GATHERING.freeCamps)} Gatherer's Camp${(counts.gatherer ?? 0) - GATHERING.freeCamps === 1 ? "" : "s"} (keep ${GATHERING.freeCamps}) and get food from fields or fishing instead.`,
    },
    {
      label: `${counts.watchfire ?? 0} watch tower${counts.watchfire === 1 ? "" : "s"}`,
      value: -(counts.watchfire ?? 0) * WATCH_FIRE.smoke,
      hint: "Each watch tower is built from the biggest logs in the forest.",
      fix: "Keep one watch tower at most: the second adds little.",
    },
    {
      label: `${counts.farm ?? 0} field${counts.farm === 1 ? "" : "s"} cleared${state.researched.includes("three-field") ? " (resting in turn)" : ""}`,
      value: -(counts.farm ?? 0) * (state.researched.includes("three-field") ? FARMING.rotationStrain : 1),
      hint: "Farmland replaces wild land.",
      fix: state.researched.includes("three-field")
        ? "Fields are resting in turn already. Fewer, better-watered fields (wells, aqueducts) cost the land less."
        : (TREE_BY_ID["three-field"]?.era ?? 99) <= state.era
          ? "Learn Three-Field Rotation (Advancements): resting fields in turn halves their cost to the land."
          : "Each field takes wild land. Grow food with fewer fields: fishing, and keep forest near them so the rain keeps up.",
    },
    {
      label: `${counts.pen ?? 0} livestock pen${counts.pen === 1 ? "" : "s"} grazing`,
      value: -(counts.pen ?? 0) * 2,
      hint: "Grazing animals wear down the grass around them.",
      fix: "Demolish pens you don't need for food or warm clothes.",
    },
    {
      label: `${counts.smithy ?? 0} smith${counts.smithy === 1 ? "y" : "ies"} burning charcoal`,
      value: -(counts.smithy ?? 0) * 4,
      hint: "Smelting bronze burns wood all the time and fills the air with smoke.",
      fix: "Keep a single smithy: once your warriors are armed, more only burn wood.",
    },
    {
      label: `${counts.canal ?? 0} canal${counts.canal === 1 ? "" : "s"} salting the soil`,
      value: -(counts.canal ?? 0) * 3,
      hint: "Irrigation water leaves salt behind as it dries.",
      fix: "Demolish canals that no longer water many fields.",
    },
    {
      label: `${counts.house ?? 0} brick house${counts.house === 1 ? "" : "s"}`,
      value: -(counts.house ?? 0) * 1,
      hint: "Bricks are fired in kilns that burn wood.",
      fix: "Each brick house costs a little: build Town Houses (more people per building) instead of many brick houses.",
    },
    {
      label: `${counts.well ?? 0} wells drawing down the ground water`,
      value: -Math.max(0, (counts.well ?? 0) - WATER.wellsFree) * WATER.wellSustain,
      hint: `The ground can feed ${WATER.wellsFree} wells. Past that, the water under the ground sinks and the land around dries out.`,
      fix: `Demolish ${Math.max(0, (counts.well ?? 0) - WATER.wellsFree)} well${(counts.well ?? 0) - WATER.wellsFree === 1 ? "" : "s"} (keep ${WATER.wellsFree}); an aqueduct brings more water without draining the ground.`,
    },
    {
      label: `${(counts.aqueduct ?? 0) + (counts.watermill ?? 0)} aqueduct${(counts.aqueduct ?? 0) + (counts.watermill ?? 0) === 1 ? "" : "s"} and mills on the river`,
      value: -((counts.aqueduct ?? 0) * 3 + (counts.watermill ?? 0) * 2),
      hint: "Every aqueduct takes water from the river, and every mill dams it. Fish and marshes downstream suffer.",
      fix: "Demolish mills and aqueducts that serve few fields or homes.",
    },
    {
      label: `${counts.latrine ?? 0} latrine${counts.latrine === 1 ? "" : "s"} draining into the river`,
      value: -(counts.latrine ?? 0) * 1,
      hint: "The drains keep the streets clean, but the waste ends up downstream.",
      fix: "A small cost worth paying while it keeps the town healthy. Keep just enough latrines.",
    },
    {
      label: `${counts.baths ?? 0} bathhouse${counts.baths === 1 ? "" : "s"} heating water`,
      value: -(counts.baths ?? 0) * 2,
      hint: "Bathhouses burn wood all day to heat their pools.",
      fix: "Keep one bathhouse; a second adds little health.",
    },
    {
      label: `${overseasBuildings(state)} building${overseasBuildings(state) === 1 ? "" : "s"} on small islands`,
      value: -overseasBuildings(state) * CANOE.fragile,
      hint: "Small islands have little forest and few animals: what is cleared there grows back slowly.",
      fix: "Build less on the small islands: demolish outposts you can do without.",
    },
    {
      label: `${counts.temple ?? 0} temple${counts.temple === 1 ? "" : "s"} of cut stone`,
      value: -(counts.temple ?? 0) * BELIEFS.templeSustain,
      hint: "Stone for the walls and columns is cut from the hills.",
      fix: "Keep to the temples you have: each one cuts more of the hills.",
    },
    {
      label: "The river is honoured",
      value: state.riverChoice === "honour" ? BELIEFS.riverSustain : 0,
      hint: "No mills or aqueducts on it, by the people's choice: the fish and marshes downstream thrive.",
    },
    {
      label: `Carbon in the air: ${Math.round(state.carbon ?? CARBON.start)} ppm (+${warming(state).toFixed(1)} °C)`,
      value: -warming(state) * 12,
      hint: "Coal plants, factories and steam trains put carbon into the air, and it stays there, warming the whole world. Standing forest takes a little back.",
    },
    {
      label: `${(counts.coalplant ?? 0) + (counts.factory ?? 0)} coal plant${(counts.coalplant ?? 0) + (counts.factory ?? 0) === 1 ? "" : "s"} and factories`,
      value: -((counts.coalplant ?? 0) * 3 + (counts.factory ?? 0) * 2),
      hint: "Coal is dug from the hills and its ash and smoke settle on the land and the rivers.",
    },
    {
      label: `${counts.hydrodam ?? 0} dam on the river`,
      value: -(counts.hydrodam ?? 0) * 4,
      hint: "The dam floods the valley behind it and stops the fish swimming upriver.",
    },
    {
      label: `${counts.park ?? 0} city park${counts.park === 1 ? "" : "s"}`,
      value: Math.min(3, counts.park ?? 0) * 1,
      hint: "Trees and grass in town give a little back to the land.",
    },
    {
      label: `Nuclear waste from ${counts.nuclear ?? 0} plant${counts.nuclear === 1 ? "" : "s"}`,
      value: -(counts.nuclear ?? 0) * (BUILDINGS_BY_ID.nuclear?.waste ?? 0) * (state.researched.includes("plutonium") ? NUCLEAR.breeder : 1),
      hint: "Spent fuel stays dangerous for thousands of years and has to be guarded all that time.",
      fix: "Fewer nuclear plants: wind, sun, water and (later) fusion leave no waste like it.",
    },
    {
      label: `${Math.min(OCEAN.max, counts.oceancleaner ?? 0)} ocean clean-up${counts.oceancleaner === 1 ? "" : "s"}`,
      value: Math.min(OCEAN.max, counts.oceancleaner ?? 0) * OCEAN.sustain * powerCover(state),
      hint: `Plastic and lost nets swept out of the sea: +${OCEAN.sustain} each, up to ${OCEAN.max}.`,
    },
    {
      label: "The climate tipped",
      value: state.tipped ? -TIPPING.sustain : 0,
      hint: "The frozen north thawed and keeps warming the world on its own. This can't be undone.",
    },
    {
      label: "A rich town's footprint",
      value: state.income?.level === "high" && hasEconomy(state) ? -INCOME.high.footprint : 0,
      hint: "High-income towns use more of everything, and the land feels it.",
      fix: "Plant trees, use clean energy, and waste less.",
    },
    {
      label: "Recent events",
      value: state.modifiers.sustainability,
      hint: "Fires and choices you made in events. This fades over time.",
      fix: "Nothing to do: this fades by itself.",
    },
  ];
  // Only what is actually costing (or helping) the land right now.
  return parts.filter((p) => Math.abs(p.value) >= 0.5);
}

// Why every other meter is where it is: the parts computeMeters adds up, each
// with a hint, and for those that are holding the meter back, what to do about
// it (`fix`) and roughly how much that would add (`gain`). The meter panels
// show these; "What should I fix?" lists the three biggest gains.
export type MeterPart = SustainPart & { gain?: number };

export function meterBreakdown(state: GameState, key: MeterKey): MeterPart[] {
  if (key === "sustainability") {
    return [
      { label: "Untouched land", value: 100, hint: "Every island starts at 100." },
      ...sustainabilityBreakdown(state).map((p) => ({ ...p, gain: p.fix && p.value < 0 ? -p.value : undefined })),
    ];
  }
  const counts = countBuildings(state);
  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  // "Build a School: …", or "Learn Writing, then build a School: …", or
  // nothing when it doesn't exist in this era yet.
  const a = (name: string) => (/land$/.test(name) ? name : `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`);
  const build = (id: string, why: string) => {
    const def = BUILDINGS_BY_ID[id];
    if (!def) return undefined;
    if (isUnlocked(state, def)) return `Build ${a(def.name)}: ${why}`;
    if (def.era <= state.era && def.requires && !state.researched.includes(def.requires)) {
      return `Learn ${TREE_BY_ID[def.requires]?.name ?? def.requires} (Advancements), then build ${a(def.name)}: ${why}`;
    }
    return undefined;
  };
  // The first of these that can be built now; failing that, the first that
  // can be learned.
  const buildFirst = (options: [string, string][]) => {
    const now = options.find(([id]) => BUILDINGS_BY_ID[id] && isUnlocked(state, BUILDINGS_BY_ID[id]));
    if (now) return build(...now);
    for (const o of options) {
      const fix = build(...o);
      if (fix) return fix;
    }
    return undefined;
  };
  const lit = litFires(state).length;
  const fireBoost = state.researched.includes("firekeeping") ? 1.5 : 1;
  let parts: MeterPart[] = [];

  if (key === "food") {
    const made = production(state).food;
    const eaten = Math.max(consumption(state), 0.1);
    const ratio = made / eaten;
    const stockDays = state.resources.food / eaten;
    const making = ratio * 45;
    const stored = Math.min(10, stockDays / 4);
    const foodFix = buildFirst([
      ["fishing", "steady food that doesn't clear land."],
      ["farm", "lots of food, but it clears forest."],
      ...((counts.gatherer ?? 0) < GATHERING.freeCamps ? [["gatherer", "wild food near the forest."] as [string, string]] : []),
    ]);
    parts = [
      {
        label: `Making ${made.toFixed(1)} food for every ${eaten.toFixed(1)} eaten`,
        value: making,
        hint: "45 means just enough. Making twice what you eat gives about 90.",
        fix: foodFix,
        gain: foodFix ? Math.max(0, 90 - making) : undefined,
      },
      {
        label: `${Math.floor(state.resources.food)} food in store`,
        value: stored,
        hint: "A full store adds a little (up to +10).",
      },
    ];
    if (state.resources.food <= 0) {
      parts.push({
        label: "The stores are empty",
        value: Math.min(0, 5 - (making + stored)),
        hint: "With nothing stored, this meter can't go above 5.",
        fix: "Get food in now: famine relief, or a Gatherer's Camp or Fishing Spot.",
        gain: Math.max(0, making + stored - 5),
      });
    }
    const thirst = thirstShare(state);
    if (thirst > 0) {
      const before = Math.min(making + stored, state.resources.food <= 0 ? Math.min(making + stored, 5) : making + stored);
      parts.push({
        label: `${Math.round(thirst * 100)}% without water${everydayWater(state) ? "" : " in the drought"}`,
        value: -before * 0.3 * thirst,
        hint: "In the drought, only springs, wells and aqueducts keep water flowing.",
        fix: buildFirst([
          ["aqueduct", "water for the whole town."],
          ["well", "water for more people."],
        ]),
        gain: before * 0.3 * thirst,
      });
    }
  }

  if (key === "shelter") {
    const room = housingCapacity(state);
    const homes = Math.min(1.1, room / Math.max(1, state.population)) * 70;
    const homeless = homelessCount(state);
    const healers = counts.healer ?? 0;
    const water = Math.min(15, (counts.well ?? 0) * 3 + (counts.aqueduct ?? 0) * 6);
    const clean = sanitation(state);
    const homeFix = buildFirst([
      ["townhouse", "room for many people."],
      ["house", "room for more people."],
      ["hut", "room for more people."],
    ]);
    parts = [
      {
        label: `Room for ${room} of ${state.population} people`,
        value: homes,
        hint: "Up to 77 when everyone has a roof and there is a little room to spare.",
        fix: homeless > 0 ? homeFix?.replace(":", ` (${plural(homeless, "person", "people")} sleeping outside):`) : homes < 77 ? homeFix : undefined,
        gain: homeFix ? 77 - homes : undefined,
      },
      {
        label: plural(healers, "healer"),
        value: healers * 12,
        hint: "Each Healer's Hut adds 12.",
        fix: healers === 0 ? build("healer", "+12, and the sick get better faster.") : undefined,
        gain: healers === 0 ? 12 : undefined,
      },
      {
        label: "Clean water",
        value: water,
        hint: "Wells (+3 each) and aqueducts (+6) keep people healthy, up to +15.",
        fix: water < 15 ? build("well", `+3 (up to +15).`) : undefined,
        gain: water < 15 ? Math.min(3, 15 - water) : undefined,
      },
    ];
    if (clean < 1) {
      const dirty = Math.ceil(state.population * (1 - clean));
      const latrines = Math.ceil(dirty / TOWN.latrine);
      parts.push({
        label: `Dirty streets (${Math.round((1 - clean) * 100)}% of the town)`,
        value: -(1 - clean) * 12,
        hint: "A crowded town needs latrines and bathhouses.",
        fix: build("latrine", `${plural(latrines, "more latrine")} would keep every street clean.`),
        gain: (1 - clean) * 12,
      });
    }
  }

  if (key === "energy") {
    const townhouses = counts.townhouse ?? 0;
    const windmills = counts.windmill ?? 0;
    parts = [
      {
        label: `${plural(lit, "fire")} burning${fireBoost > 1 ? " (Firekeeping: ×1.5)" : ""}`,
        value: lit * 20 * fireBoost,
        hint: "Every lit fire gives energy, but burns wood and adds smoke (−2 Sustainability).",
        fix: "Light another fire, or relight one that went out (it costs wood and adds smoke).",
        gain: 20 * fireBoost,
      },
      {
        label: plural(townhouses, "town house"),
        value: townhouses * 10,
        hint: "Shared hearths: +10 each.",
        fix: build("townhouse", "+10, and room for many people."),
        gain: 10,
      },
      {
        label: plural(windmills, "windmill"),
        value: windmills * FARMING.windmillEnergy,
        hint: `Wind power: +${FARMING.windmillEnergy} each, with no smoke.`,
        fix: build("windmill", `+${FARMING.windmillEnergy} with no smoke.`),
        gain: FARMING.windmillEnergy,
      },
    ];
  }

  if (key === "literacy") {
    const each = (id: string, per: number, label: string, many?: string) => {
      const n = counts[id] ?? 0;
      const fix = build(id, `+${per}.`);
      return { label: plural(n, label, many), value: n * per, hint: `+${per} each.`, fix, gain: fix ? per : undefined };
    };
    const learned = state.researched.length - 1;
    parts = [
      each("elder", 12, "elder"),
      each("school", 15, "school"),
      each("academy", 15, "academy", "academies"),
      each("university", LEARNING.universityLiteracy, "university", "universities"),
      {
        label: "Great Library",
        value: landmarkWorking(state, "library") ? LANDMARK.libraryLiteracy : 0,
        hint: `The landmark adds ${LANDMARK.libraryLiteracy} once finished.`,
      },
      each("temple", BELIEFS.templeLiteracy, "temple"),
      {
        label: "Printing",
        value: state.researched.includes("printing") ? LEARNING.printingLiteracy : 0,
        hint: `Books for everyone: +${LEARNING.printingLiteracy}.`,
      },
      {
        label: "Shorter Work Week",
        value: state.researched.includes("purpose") ? AUTOMATION.literacy : 0,
        hint: `Time to learn: +${AUTOMATION.literacy}.`,
      },
      {
        label: `${plural(learned, "advancement")} learned`,
        value: learned * 2,
        hint: "+2 for each advancement.",
        fix: "Research another advancement: +2.",
        gain: 2,
      },
    ];
  }

  if (key === "happiness") {
    const m = computeMeters(state);
    const cold = state.tutorialStep < TUTORIAL.length ? 0 : NO_FIRE_PENALTY * coldShare(state);
    const sick = sickShare(state);
    const thirst = thirstShare(state);
    const roof = homelessMood(state);
    const baths = Math.min(2, counts.baths ?? 0);
    const guilds = Math.min(2, counts.guildhall ?? 0);
    parts = [
      {
        label: `Food & Water (${m.food}) × 0.35`,
        value: m.food * 0.35,
        hint: "A well-fed tribe is a happy one.",
        fix: m.food < 70 ? "Raise Food & Water: click that meter to see how." : undefined,
        gain: m.food < 70 ? (100 - m.food) * 0.35 : undefined,
      },
      {
        label: `Shelter & Health (${m.shelter}) × 0.35`,
        value: m.shelter * 0.35,
        hint: "Homes, healers and clean water.",
        fix: m.shelter < 70 ? "Raise Shelter & Health: click that meter to see how." : undefined,
        gain: m.shelter < 70 ? (100 - m.shelter) * 0.35 : undefined,
      },
      {
        label: `${plural(lit, "fire")} to gather round`,
        value: Math.min(3, lit) * 6,
        hint: "+6 for each fire, up to 3 fires.",
        fix: lit < 3 ? "Light another fire to gather round (+6; it adds smoke)." : undefined,
        gain: lit < 3 ? 6 : undefined,
      },
      {
        label: "An elder to tell the stories",
        value: counts.elder ? 5 : 0,
        hint: "+5 with an Elder's Hut.",
        fix: counts.elder ? undefined : build("elder", "+5."),
        gain: counts.elder ? undefined : 5,
      },
      {
        label: `Cold: ${Math.round(coldShare(state) * 100)}% with no fire${state.era >= 4 ? ", warm clothes or heated home" : state.researched.includes("hide-clothing") ? " or warm clothes" : ""}`,
        value: -cold,
        hint: `Each fire warms ${GROWTH_PRESSURE.peoplePerFire} people; pens (with Warm Clothes) and Town Houses warm people too.`,
        fix: "Light another fire, or keep people warm with pens and Warm Clothes.",
      },
      {
        label: `Land health (Sustainability ${m.sustainability})`,
        value: -(100 - m.sustainability) * 0.15,
        hint: "People notice when the forest and the animals disappear.",
        fix: "Raise Sustainability: click that meter and press What should I fix?",
      },
      {
        label: `${state.sick ?? 0} sick`,
        value: -sick * 30,
        hint: "Sickness spreads in crowded, dirty, roofless places.",
        fix: build("healer", "the sick get better faster.") ?? "Keep people housed and the streets clean so it can't spread.",
      },
      {
        label: "Famine",
        value: state.famineTicks > 0 ? -FAMINE.happiness : 0,
        hint: "Starving people are desperate.",
        fix: "Get food in now: see the famine card.",
      },
      {
        label: `${plural(homelessCount(state), "person", "people")} with no roof`,
        value: -roof,
        hint: "Sleeping outside makes people unhappy and sick.",
        fix: buildFirst([
          ["townhouse", "room for many people."],
          ["house", "room for more people."],
          ["hut", "room for more people."],
        ]) ?? "Build more homes.",
      },
      {
        label: `${Math.round(thirst * 100)}% thirsty`,
        value: -thirst * thirstMood(state),
        hint: everydayWater(state) ? "Everyone needs water every day." : "In the drought, water is everything.",
        fix: everydayWater(state)
          ? `Build homes beside the river: their people always have water.${potteryHelps(state) ? " Pottery & Storage jars carry water for more." : ""}`
          : build("well", "water for more people."),
      },
      { label: plural(baths, "bathhouse"), value: baths * TOWN.bathsMood, hint: `+${TOWN.bathsMood} each, up to 2.` },
      {
        label: plural(Math.min(BELIEFS.max, counts.shrine ?? 0), "shrine"),
        value: Math.min(BELIEFS.max, counts.shrine ?? 0) * BELIEFS.shrineMood,
        hint: `+${BELIEFS.shrineMood} each, up to ${BELIEFS.max}, and a festival every year.`,
        fix: (counts.shrine ?? 0) < BELIEFS.max ? build("shrine", `+${BELIEFS.shrineMood}, and a festival every year.`) : undefined,
        gain: (counts.shrine ?? 0) < BELIEFS.max && build("shrine", "") ? BELIEFS.shrineMood : undefined,
      },
      {
        label: plural(Math.min(BELIEFS.max, counts.temple ?? 0), "temple"),
        value: Math.min(BELIEFS.max, counts.temple ?? 0) * BELIEFS.templeMood,
        hint: `+${BELIEFS.templeMood} each, up to ${BELIEFS.max}.`,
        fix: (counts.temple ?? 0) < BELIEFS.max ? build("temple", `+${BELIEFS.templeMood} happiness and +${BELIEFS.templeLiteracy} literacy.`) : undefined,
        gain: (counts.temple ?? 0) < BELIEFS.max && build("temple", "") ? BELIEFS.templeMood : undefined,
      },
      {
        label: "The cathedral",
        value: landmarkWorking(state, "cathedral") ? LANDMARK.cathedralMood : 0,
        hint: `The finished landmark adds ${LANDMARK.cathedralMood}.`,
      },
      {
        label: `${plural(guilds, "guildhall")} squeezing the workers`,
        value: -guilds * LEARNING.guildMood,
        hint: `Guilds make better tools but cost ${LEARNING.guildMood} happiness each (up to 2).`,
        fix: "Demolish guildhalls you can do without.",
      },
      {
        label: "Smog over the homes",
        value: -SMOG.mood * smogIndex(state),
        hint: "Smoke from coal plants, factories and stations drifts over the homes nearby.",
        fix: "Build City Parks near the homes, learn Clean Air Laws, or move smoky buildings away from homes.",
      },
      {
        label: "Dark, cold flats",
        value: -(counts.apartments ? POWER.darkFlatsMood * (1 - powerCover(state)) : 0),
        hint: "Apartment blocks without enough power.",
        fix: "Build more power plants so the grid covers what it needs.",
      },
      {
        label: "Tired from overwork",
        value: -fatigueMood(state),
        hint: "More jobs than people to do them. Warriors and the sick don't work.",
        fix: "Grow the town, sell buildings you can do without, or learn Rest Days. Tiredness fades once there are enough hands.",
      },
      {
        label: "Jobs lost to robots",
        value: -automationMood(state),
        hint: "Automation took much of the work, and with it many people's sense of purpose.",
        fix: "Learn the Shorter Work Week (Advancements): the work is shared out, and people use their time to learn and make.",
      },
      {
        label: "Recent events",
        value: state.modifiers.happiness,
        hint: "Choices in events, discoveries and losses. This fades over time.",
      },
    ];
    const grief = Math.round(state.grief ?? 0);
    if (grief > 0) {
      parts.push({
        label: "Grieving",
        value: -grief,
        hint: "Someone was dropped into a fire or the sea. It fades slowly, and comes off even a full meter.",
        fix: "Nothing to do but wait (and never do it again).",
      });
    }
  }

  // Only what counts right now; a cost always offers its fix.
  return parts
    .filter((p) => Math.abs(p.value) >= 0.5 || (p.gain ?? 0) >= 1)
    .map((p) => (p.value <= -0.5 && p.fix && p.gain === undefined ? { ...p, gain: -p.value } : p));
}

// The three changes that would raise a meter most, each with what to do. A
// meter can't go past 100, so neither can what a fix adds.
export function meterFixes(state: GameState, key: MeterKey): (MeterPart & { gain: number })[] {
  const room = 100 - computeMeters(state)[key];
  return meterBreakdown(state, key)
    .map((p) => ({ ...p, gain: Math.min(room, p.gain ?? 0) }))
    .filter((p) => p.fix && p.gain >= 1)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 3);
}

// How much Sustainability changed over roughly the last minute of play.
export function sustainabilityTrend(state: GameState) {
  const trail = state.sustainTrail ?? [];
  if (trail.length < 2) return 0;
  return state.meters.sustainability - trail[0];
}

// Share of the tribe with no fire to warm them (each fire warms peoplePerFire).
// Warm clothes (pens) and Town Houses (shared walls and hearths) warm people too.
export function coldShare(state: GameState) {
  const counts = countBuildings(state);
  const pens = state.researched.includes("hide-clothing") ? counts.pen ?? 0 : 0;
  // Apartment blocks and arcologies are heated from the grid: their own
  // people stay warm as well as the power covers them.
  const heated = state.tiles.reduce((sum, t) => sum + (t.building === "apartments" || t.building === "arcology" ? homeRoom(t) : 0), 0);
  const warmed =
    litFires(state).length * GROWTH_PRESSURE.peoplePerFire +
    pens * GROWTH_PRESSURE.peoplePerPen +
    (counts.townhouse ?? 0) * TOWN.warmth +
    heated * powerCover(state);
  return state.population > 0 ? Math.max(0, 1 - warmed / state.population) : 0;
}

// Food lost to rot each second: stores above foodKeeps slowly go bad.
export function foodKeeps(state: GameState) {
  return GROWTH_PRESSURE.foodKeeps + (countBuildings(state).granary ?? 0) * GRANARY_KEEPS * (state.researched.includes("kilns") ? 1.5 : 1);
}

export function foodSpoiling(state: GameState) {
  // Smoking Food: smoked fish and meat keep much longer.
  return Math.max(0, state.resources.food - foodKeeps(state)) * GROWTH_PRESSURE.foodRots * (state.researched.includes("smoking") ? 0.6 : 1);
}

export function isLit(state: GameState, tile: Tile) {
  return tile.building === "campfire" && (state.fires?.[tile.id] ?? 0) > 0;
}

// Does someone tend this campfire (add wood when it burns out)? Yes unless
// the player sent the keeper away.
export function tended(state: GameState, tile: Tile) {
  return tile.building === "campfire" && !(state.untended ?? []).includes(tile.id);
}

// Keepers add wood to their fires as they burn out (1 wood each, like
// relighting), as long as there is wood and no storm is putting them out.
function keepFires(state: GameState): GameState {
  if (state.tutorialStep < TUTORIAL.length) return state;
  if (state.disaster?.kind === "storm" && disasterActive(state)) return state;
  let next = state;
  for (const t of state.tiles) {
    if (!tended(next, t) || isLit(next, t) || next.resources.wood < RELIGHT_WOOD) continue;
    next = addTally(
      {
        ...next,
        fires: { ...next.fires, [t.id]: burnTicks(next) },
        resources: { ...next.resources, wood: next.resources.wood - RELIGHT_WOOD },
      },
      "relights",
      1,
    );
  }
  return next;
}

export function litFires(state: GameState) {
  return state.tiles.filter((t) => isLit(state, t));
}

export function burnTicks(state: GameState) {
  return Math.round(CAMPFIRE_BURN_TICKS * (state.researched.includes("firekeeping") ? 1.5 : 1));
}

// ---- Getting around (TRANSPORT) ----

// The ways of getting around we have, and how far people walk for free and
// what each tile further costs.
export function transportNow(state: GameState) {
  const have = TRANSPORT.steps.filter((s) => state.researched.includes(s.needs));
  return {
    have,
    next: TRANSPORT.steps.find((s) => !state.researched.includes(s.needs)) ?? null,
    free: TRANSPORT.free + have.reduce((n, s) => n + s.free, 0),
    perTile: Math.max(TRANSPORT.floor, TRANSPORT.perTile - have.reduce((n, s) => n + s.perTile, 0)),
  };
}
const HOME_KINDS = new Set(Object.values(BUILDINGS_BY_ID).filter((b) => (b.housing ?? 0) > 0).map((b) => b.id));
// The homes, stations and riverside tiles, worked out once for each map
// (the tiles only change when something is built, cleared or found).
const commuteMaps = new WeakMap<Tile[], { homes: Tile[]; stations: Tile[]; riverside: Set<number> }>();
function commuteMap(state: GameState) {
  let m = commuteMaps.get(state.tiles);
  if (!m) {
    const rivers = state.tiles.filter((t) => t.terrain === "river");
    const riverside = new Set<number>();
    for (const t of state.tiles) if (t.building && rivers.some((r) => hexDistance(r, t) <= 1)) riverside.add(t.id);
    m = { homes: state.tiles.filter((t) => t.building && HOME_KINDS.has(t.building)), stations: state.tiles.filter((t) => t.building === "station"), riverside };
    commuteMaps.set(state.tiles, m);
  }
  return m;
}
// How far a building's workers walk: to the nearest home (or the camp's fire).
export function commuteOf(state: GameState, tile: Tile) {
  let best = hexDistance(tile, state.tiles[state.startTile]);
  for (const t of commuteMap(state).homes) best = Math.min(best, hexDistance(t, tile));
  return best;
}
// The share of what a workplace makes that is lost to the walk there (none in
// the Stone Age, for homes, landmarks and anything making nothing).
export function commuteLoss(state: GameState, tile: Tile) {
  if (state.era < TRANSPORT.era || state.tutorialStep < TUTORIAL.length || state.mode === "last" || !tile.building) return 0;
  const def = BUILDINGS_BY_ID[tile.building];
  if (!def || def.landmark || (def.housing ?? 0) > 0 || !Object.values(def.produces ?? {}).some((v) => (v ?? 0) > 0)) return 0;
  const t = transportNow(state);
  if (t.free >= 99) return 0;
  let free = t.free;
  // Boats on the river, trains from a station.
  const map = commuteMap(state);
  if (state.researched.includes(TRANSPORT.river.needs) && map.riverside.has(tile.id)) free += TRANSPORT.river.free;
  if (map.stations.some((n) => hexDistance(n, tile) <= TRANSPORT.station)) return 0;
  return Math.min(TRANSPORT.max, Math.max(0, (commuteOf(state, tile) - free) * t.perTile));
}

// ---- Ports and warships ----

// A people turned hostile shuts our port on their island.
function closeHostilePorts(state: GameState): GameState {
  const shut = Object.entries(state.kingdoms ?? {}).filter(([, k]) => k.port && (k.conquered || moodOf(k.mood) === "hostile"));
  if (!shut.length) return state;
  const kingdoms = { ...state.kingdoms! };
  for (const [id, k] of shut) kingdoms[id] = { ...k, port: false };
  const lines = shut.filter(([, k]) => !k.conquered).map(([id]) => `${kingdomName(state, id)} turned against us and closed our port on their island.`);
  return { ...state, kingdoms, log: [...lines, ...state.log].slice(0, 30) };
}

export function portError(state: GameState, kingdom: KingdomId): string | null {
  const k = state.kingdoms?.[kingdom];
  if (!k) return "Not yet";
  if (k.conquered) return "It is ours already";
  if (k.port) return "We have a port there";
  const counts = countBuildings(state);
  if (!counts.dock && !counts.shipyard) return "Build a Canoe Dock or a Shipyard first";
  if (moodOf(k.mood) !== "friendly") return "They must be friendly first";
  if (!canAfford(state, PORT.cost)) return "Not enough to pay for it";
  return null;
}
export const warshipsOf = (state: GameState) => state.warships ?? 0;
export const warshipName = (state: GameState) => WARSHIP.names[Math.min(WARSHIP.names.length - 1, state.era)];
export function warshipCap(state: GameState) {
  const counts = countBuildings(state);
  return (counts.dock ?? 0) * WARSHIP.perDock + (counts.shipyard ?? 0) * WARSHIP.perShipyard;
}
export const warshipCost = (state: GameState) => warCost(state, { wood: WARSHIP.cost.wood, currency: Math.round(WARSHIP.cost.currency * (1 + state.era * 0.5)) });
export function warshipError(state: GameState) {
  if (state.tutorialStep < TUTORIAL.length || state.mode === "last" || state.mp) return "Not now";
  if (state.era < 1) return "Warships come in the Ancient era";
  if (warshipCap(state) === 0) return "Build a Canoe Dock or a Shipyard first";
  if (warshipsOf(state) >= warshipCap(state)) return "No room: each Canoe Dock keeps one warship, each Shipyard two";
  if (!canAfford(state, warshipCost(state))) return "Not enough to pay for it";
  return null;
}

// What training each kind of fighter costs, and why it can't be trained now.
export type TrainKind = "warrior" | "archer" | "rider";
export function trainCost(kind: TrainKind, state?: GameState): Partial<Resources> {
  const cost = kind === "archer" ? ARCHER.cost : kind === "rider" ? RIDER.cost : TRAIN_COST;
  return state ? warCost(state, cost) : cost;
}
// In General mode the war is paid from the war chest: what the army needs
// (food, timber, iron) is bought with coin, so its costs are in coin.
export function warCost(state: GameState, cost: Partial<Resources>): Partial<Resources> {
  if (state.mode !== "general") return cost;
  const W = GENERAL.coinFor;
  return { currency: Math.round((cost.currency ?? 0) + (cost.food ?? 0) * W.food + (cost.wood ?? 0) * W.wood + (cost.stone ?? 0) * W.stone + (cost.knowledge ?? 0) * W.knowledge) };
}
export function trainError(state: GameState, kind: TrainKind) {
  if (kind === "archer" && !state.researched.includes("archery")) return "Learn Archery first";
  if (kind === "rider" && !state.researched.includes("horseback")) return "Learn Horse Riding first";
  if (warriorCap(state) === 0) return "Build a War Camp first";
  if (state.soldiers >= warriorCap(state)) return "The War Camps are full";
  if (!canAfford(state, trainCost(kind, state))) return "Not enough to pay for it";
  return null;
}

// Room for warriors at home (those away striking back keep their places).
export function warriorCap(state: GameState) {
  const counts = countBuildings(state);
  const room = ((counts.warcamp ?? 0) * WARRIORS_PER_CAMP + (counts.castle ?? 0) * CASTLE.warriors) * (studied(state, "barracks") ? 1.5 : 1);
  return Math.max(0, Math.floor(room) - (state.strike?.sent ?? 0));
}

// Warriors carrying spears (older saves are converted when loaded).
export function spearmenOf(state: GameState): number {
  const n = state.spearmen ?? 0;
  return Math.max(0, Math.min(state.soldiers, n));
}
// Archers and riders: their own shares of the warriors.
export function archersOf(state: GameState): number {
  return Math.max(0, Math.min(state.soldiers - spearmenOf(state), state.archers ?? 0));
}
export function ridersOf(state: GameState): number {
  return Math.max(0, Math.min(state.soldiers - spearmenOf(state) - archersOf(state), state.riders ?? 0));
}
// Warriors with nothing but a club (or whatever the era's plain weapon is).
export function plainWarriors(state: GameState) {
  return state.soldiers - spearmenOf(state) - archersOf(state) - ridersOf(state);
}
// Mercenaries still with us.
export function mercsOf(state: GameState): number {
  return state.mercs && state.tick < state.mercs.until ? state.mercs.count : 0;
}
// The price of a band of mercenaries (coin, dearer each era).
export function mercCost(state: GameState) {
  return { currency: Math.round(MERCS.band * MERCS.cost * (1 + state.era * 0.75)) };
}
export function mercError(state: GameState) {
  if (state.mode === "last" || state.mp) return "Not in this game";
  // A General with the King's purse may hire twice as many.
  const most = MERCS.most * (state.mode === "general" ? 2 : 1);
  if (mercsOf(state) + MERCS.band > most) return `At most ${most} mercenaries at once`;
  if (!canAfford(state, mercCost(state))) return `Costs ${mercCost(state).currency} ${ERAS[state.era].currency.toLowerCase()}`;
  return null;
}

// What the warriors are worth together (arms included; `walled`: archers
// shoot from behind walls), not counting mercenaries.
export function armyPower(state: GameState, walled = false) {
  const archers = archersOf(state);
  return (
    (plainWarriors(state) + spearmenOf(state) * SPEARMAN_STRENGTH + archers * (walled ? ARCHER.walled : ARCHER.strength) + ridersOf(state) * RIDER.strength) *
    armsFactor(state)
  );
}
export function mercPower(state: GameState) {
  return mercsOf(state) * MERCS.strength * armsFactor(state);
}

// How hard each warrior fights: bronze doubles it, iron triples it.
function armsFactor(state: GameState) {
  return baseArms(state) * generalStrength(state) * weaponBoost(state);
}
function baseArms(state: GameState) {
  if (state.researched.includes("tanks")) return 5;
  if (state.researched.includes("knights")) return KNIGHTS.strength;
  return state.researched.includes("legions") ? IRON_STRENGTH : state.researched.includes("bronze-arms") ? 2 : 1;
}

export function defenseStrength(state: GameState) {
  const counts = countBuildings(state);
  const walled = (counts.walls ?? 0) > 0 || (counts.castle ?? 0) > 0;
  return (
    Math.round((armyPower(state, walled) + mercPower(state)) * 10) / 10 +
    ((counts.warcamp ?? 0) > 0 ? 1 : 0) +
    (counts.walls ?? 0) * WALL_DEFENSE +
    (counts.castle ?? 0) * CASTLE.defense +
    watchDefense(state) +
    // Leader mode: the chief fighting in the line.
    (state.raid?.leaderHits ?? 0) * LEADER.hit
  );
}

// Lookouts in the watch towers add a little defense (up to WATCH_FIRE.maxDefense).
export function watchDefense(state: GameState) {
  return Math.min(WATCH_FIRE.maxDefense, (countBuildings(state).watchfire ?? 0) * WATCH_FIRE.defense);
}

// Where the defense number comes from, in words: "4 warriors × 1.5 (spears) + 1 war camp".
export function defenseBreakdown(state: GameState): string {
  const arms = armsFactor(state);
  const spears = spearmenOf(state);
  const archers = archersOf(state);
  const riders = ridersOf(state);
  const plain = plainWarriors(state);
  const counts = countBuildings(state);
  const walled = (counts.walls ?? 0) > 0 || (counts.castle ?? 0) > 0;
  const parts: string[] = [];
  if (plain || (!spears && !archers && !riders)) parts.push(`${plain} warrior${plain === 1 ? "" : "s"}`);
  if (spears) parts.push(`${spears} spear${spears === 1 ? "man" : "men"} × ${SPEARMAN_STRENGTH}`);
  if (archers) parts.push(`${archers} archer${archers === 1 ? "" : "s"} × ${walled ? ARCHER.walled : ARCHER.strength}${walled ? " (behind walls)" : ""}`);
  if (riders) parts.push(`${riders} rider${riders === 1 ? "" : "s"} × ${RIDER.strength}`);
  if (mercsOf(state)) parts.push(`${mercsOf(state)} mercenar${mercsOf(state) === 1 ? "y" : "ies"} × ${MERCS.strength}`);
  let text = parts.join(" + ");
  if (arms > 1) text = `(${text}) × ${arms} ${arms === KNIGHTS.strength ? "knights" : arms === IRON_STRENGTH ? "iron" : "bronze"}`;
  if ((counts.warcamp ?? 0) > 0) text += " + 1 war camp";
  if (counts.walls) text += ` + ${counts.walls * WALL_DEFENSE} walls`;
  if (counts.castle) text += ` + ${counts.castle * CASTLE.defense} castle${counts.castle === 1 ? "" : "s"}`;
  if (watchDefense(state)) text += ` + ${watchDefense(state)} watch tower${watchDefense(state) === 1 ? "" : "s"}`;
  return text;
}

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

// The seed grain was eaten in a famine: fields grow less until it is replaced.
export function seedEaten(state: GameState) {
  return state.tick < (state.seedEatenUntil ?? 0);
}

export type FamineRelief = "forage" | "pen" | "seed";

// What the tribe can do in a famine right now, and why not when it can't.
export function famineOptions(state: GameState): { id: FamineRelief; label: string; note: string; ok: boolean }[] {
  const counts = countBuildings(state);
  const forageWait = (state.forageReadyAt ?? 0) - state.tick;
  return [
    {
      id: "forage",
      label: `Forage (+${FAMINE.forage.food} food)`,
      note: forageWait > 0 ? `The forest is picked bare (${secs(forageWait)}s)` : "Strips the nearby forest",
      ok: forageWait <= 0 && foragePatch(state).length > 0,
    },
    {
      id: "pen",
      label: `Slaughter a herd (+${FAMINE.pen.food} food)`,
      note: counts.pen ? "A Livestock Pen is lost" : "Needs a Livestock Pen",
      ok: !!counts.pen,
    },
    {
      id: "seed",
      label: `Eat the seed grain (+${FAMINE.seed.food} food)`,
      note: seedEaten(state) ? "Already eaten" : counts.farm ? `Fields grow half as much for ${secs(FAMINE.seed.ticks)}s` : "Needs Farmland",
      ok: !!counts.farm && !seedEaten(state),
    },
  ];
}

// The forest tiles nearest home that foragers would strip.
function foragePatch(state: GameState): Tile[] {
  const home = state.tiles[state.startTile];
  const kept = state.protectedTiles ?? [];
  return state.tiles
    .filter((t) => t.terrain === "forest" && !t.building && !kept.includes(t.id) && t.growth > 0.2 && hexDistance(t, home) <= LAND.radius)
    .sort((a, b) => hexDistance(a, home) - hexDistance(b, home))
    .slice(0, FAMINE.forage.tiles);
}

// The Food & Water meter is not the stored food: it says whether the tribe makes
// enough to eat. Explained on hover so the two numbers aren't confused.
export function foodMeterNote(state: GameState): string {
  const made = production(state).food;
  const eaten = Math.max(consumption(state), 0.1);
  const ratio = made / eaten;
  const now =
    ratio < 0.9
      ? "You make less food than you eat, so the store is shrinking."
      : ratio <= 1.1
        ? "You make about as much food as you eat."
        : "You make more food than you eat.";
  return `${now} 45 means just enough. Stored food (top bar) adds only a little.`;
}

export function computeMeters(state: GameState): Meters {
  const counts = countBuildings(state);
  const prod = production(state);
  const cons = consumption(state);
  const stockDays = state.resources.food / Math.max(cons, 0.1);

  // Mostly "do we make enough for everyone?", so it drops as the tribe grows.
  // 45 means "just enough"; you need about twice what you eat to reach 100.
  let food = (prod.food / Math.max(cons, 0.1)) * 45 + Math.min(10, stockDays / 4);
  if (state.resources.food <= 0) food = Math.min(food, 5);
  // Food & Water: in the drought, people without water count too.
  const thirst = thirstShare(state);
  food *= 1 - 0.3 * thirst;

  const shelter =
    Math.min(1.1, housingCapacity(state) / Math.max(1, state.population)) * 70 +
    (counts.healer ?? 0) * 12 +
    // Clean water keeps people healthy; dirty, crowded streets don't.
    Math.min(15, (counts.well ?? 0) * 3 + (counts.aqueduct ?? 0) * 6) -
    (1 - sanitation(state)) * 12 +
    boostOf(state, "health");

  const fireBoost = state.researched.includes("firekeeping") ? 1.5 : 1;
  const lit = litFires(state).length;
  // From the Industrial era, the power grid: how much of what's needed it covers.
  const energy =
    state.era >= 4 && (powerDemand(state) > 0 || powerSupply(state) > 0)
      ? powerCover(state) * 100
      : lit * 20 * fireBoost + (counts.townhouse ?? 0) * 10 + (counts.windmill ?? 0) * FARMING.windmillEnergy;

  // How healthy the land is (see sustainabilityBreakdown for the parts).
  const sustainability = 100 + sustainabilityBreakdown(state).reduce((sum, p) => sum + p.value, 0);

  const literacy =
    (counts.elder ?? 0) * 12 +
    (counts.school ?? 0) * 15 +
    (counts.academy ?? 0) * 15 +
    (counts.university ?? 0) * LEARNING.universityLiteracy +
    (landmarkWorking(state, "library") ? LANDMARK.libraryLiteracy : 0) +
    (state.researched.includes("printing") ? LEARNING.printingLiteracy : 0) +
    Math.min(BELIEFS.max, counts.temple ?? 0) * BELIEFS.templeLiteracy +
    (state.researched.includes("purpose") ? AUTOMATION.literacy : 0) +
    (state.researched.length - 1) * 2;

  const happiness =
    boostOf(state, "happiness") +
    clamp(food) * 0.35 +
    clamp(shelter) * 0.35 +
    Math.min(3, lit) * 6 +
    (counts.elder ? 5 : 0) -
    // No cold penalty while the tutorial is still teaching you to light a fire.
    (state.tutorialStep < TUTORIAL.length ? 0 : NO_FIRE_PENALTY * coldShare(state)) -
    (100 - clamp(sustainability)) * 0.15 -
    sickShare(state) * 30 -
    (state.famineTicks > 0 ? FAMINE.happiness : 0) -
    homelessMood(state) -
    thirst * thirstMood(state) +
    Math.min(2, counts.baths ?? 0) * TOWN.bathsMood +
    Math.min(BELIEFS.max, counts.shrine ?? 0) * BELIEFS.shrineMood +
    Math.min(BELIEFS.max, counts.temple ?? 0) * BELIEFS.templeMood +
    (landmarkWorking(state, "cathedral") ? LANDMARK.cathedralMood : 0) -
    Math.min(2, counts.guildhall ?? 0) * LEARNING.guildMood -
    SMOG.mood * smogIndex(state) -
    (counts.apartments ? POWER.darkFlatsMood * (1 - powerCover(state)) : 0) -
    automationMood(state) -
    fatigueMood(state) +
    economyMood(state) +
    state.modifiers.happiness;

  // Name eggs (blessings and curses) last the whole game.
  return nameEggMeters(state.nameEgg, {
    food: clamp(food),
    shelter: clamp(shelter),
    // Grief comes off after the cap, so a happy tribe still feels it.
    happiness: Math.max(0, clamp(happiness) - Math.round(state.grief ?? 0)),
    literacy: clamp(literacy),
    energy: clamp(energy),
    sustainability: clamp(sustainability),
  });
}

function checkSecrets(state: GameState): GameState {
  const counts = countBuildings(state);
  if (!state.secretsFound.includes("far-shores") && tallyOf(state, "ships") >= SHIP.secret) {
    return {
      ...state,
      secretsFound: [...state.secretsFound, "far-shores"],
      cutscene: "far-shores",
      researched: [...state.researched, "far-shores"],
      resources: { ...state.resources, knowledge: state.resources.knowledge + SHIP.secretKnowledge },
      modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + SHIP.secretHappiness },
      log: ["Secret discovered: Far Shores! Our ships have sailed further than anyone before.", ...state.log].slice(0, 30),
    };
  }
  if (!state.secretsFound.includes("silk-secret") && tallyOf(state, "caravans") >= JADE_ROAD.caravans) {
    return {
      ...state,
      secretsFound: [...state.secretsFound, "silk-secret"],
      cutscene: "silk-secret",
      researched: [...state.researched, "silk-secret"],
      resources: { ...state.resources, knowledge: state.resources.knowledge + JADE_ROAD.knowledge },
      modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + JADE_ROAD.happiness },
      log: ["Secret discovered: the Jade Road! Our caravans found the way to the far east.", ...state.log].slice(0, 30),
    };
  }
  if (!state.secretsFound.includes("cave-paintings") && (counts.elder ?? 0) >= 2) {
    return {
      ...state,
      secretsFound: [...state.secretsFound, "cave-paintings"],
      cutscene: "cave-paintings",
      researched: [...state.researched, "cave-paintings"],
      resources: { ...state.resources, knowledge: state.resources.knowledge + CAVE_PAINTINGS_KNOWLEDGE },
      modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + 10 },
      log: ["Secret discovered: Cave Paintings!", ...state.log].slice(0, 30),
    };
  }
  return state;
}

// When has the moment for each elder lesson come?
function lessonReady(id: string, state: GameState) {
  const huts = countBuildings(state).hut ?? 0;
  switch (id) {
    case "forest":
      return forestCover(state) < 0.9;
    case "overhunting":
      return (countBuildings(state).gatherer ?? 0) > GATHERING.freeCamps;
    case "rain":
      return rainfall(state) < FARM_RAIN.warnBelow && (countBuildings(state).farm ?? 0) > 0;
    case "wildlife":
      return forestCover(state) < 0.7;
    case "smoke":
      return litFires(state).length >= 3;
    case "rot":
      return foodSpoiling(state) > 0.2;
    case "crowding":
      return (state.sick ?? 0) >= 1;
    case "growth":
      return huts >= 3;
    case "exhausted":
      return state.strainTicks > 0;
    case "restore":
      return (state.planted ?? 0) > 0;
    case "charcoal":
      return (countBuildings(state).smithy ?? 0) > 0;
    case "salt":
      return (countBuildings(state).canal ?? 0) > 0;
    case "stewardship":
      return (countBuildings(state).forester ?? 0) > 0;
    case "writing":
      return (countBuildings(state).school ?? 0) > 0;
    case "clothes":
      return state.researched.includes("hide-clothing");
    case "grazing":
      return (countBuildings(state).pen ?? 0) >= 3;
    case "water":
      return (countBuildings(state).well ?? 0) > 0;
    case "sanitation":
      return (countBuildings(state).townhouse ?? 0) > 0 && sanitation(state) < 0.5;
    case "river":
      return (countBuildings(state).aqueduct ?? 0) + (countBuildings(state).watermill ?? 0) > 0;
    case "towns":
      return (countBuildings(state).townhouse ?? 0) >= 2;
    case "trade":
      return tallyOf(state, "caravans") > 0 && !(state.caravans ?? []).length;
    case "drought":
      return !!state.drought;
    case "disasters":
      return tallyOf(state, "disasters") > 0 && !state.disaster;
    case "slopes":
      return tallyOf(state, "landslides") > 0 && !state.disaster;
    case "clearing":
      return state.researched.includes("heavy-plough") && forestCover(state) < 0.75;
    case "peace":
      return state.era >= 3 && Object.values(state.kingdoms ?? {}).some((k) => k.treaty || moodOf(k.mood) === "hostile");
    case "oceans":
      return tallyOf(state, "ships") > 0 && !(state.ships ?? []).length;
    case "plague":
      return inPlague(state);
    default:
      return false;
  }
}

// Every milestone reached for the first time: [id, what happened, Knowledge].
function milestonesReached(state: GameState): [string, string, number][] {
  const M = KNOWLEDGE_MILESTONES;
  const out: [string, string, number][] = [];
  for (const [id, n] of Object.entries(countBuildings(state)))
    if (n > 0 && BUILDINGS_BY_ID[id]) out.push([`build-${id}`, `our first ${BUILDINGS_BY_ID[id].name}`, M.firstBuilding]);
  for (const p of M.population)
    if (state.population >= p) out.push([`pop-${p}`, `our tribe has grown to ${p} people`, M.populationReward]);
  if ((state.stats?.raidsWon ?? 0) > 0) out.push(["raid", "we held off raiders", M.firstRaidWon]);
  if ((state.planted ?? 0) > 0) out.push(["plant", "we planted our first saplings", M.firstPlanted]);
  return out;
}

// Where Knowledge comes from, for the "How to get Knowledge" panel: what
// teaches every day (per tick), and the one-time firsts still to come.
export function knowledgeSources(state: GameState) {
  const counts = countBuildings(state);
  const bonus = state.culture === "scholars" ? 1.5 : 1;
  const daily: { label: string; perTick: number }[] = [];
  for (const [id, n] of Object.entries(counts)) {
    const k = BUILDINGS_BY_ID[id]?.produces?.knowledge ?? 0;
    if (k > 0 && n > 0)
      daily.push({ label: `${n} ${BUILDINGS_BY_ID[id].name}${n > 1 ? "s" : ""}`, perTick: k * n * teachingShare(state, id) * bonus });
  }
  daily.push({ label: `Literacy ${state.meters.literacy}`, perTick: state.meters.literacy * 0.001 * bonus });
  const M = KNOWLEDGE_MILESTONES;
  const done = state.milestones ?? [];
  // Milestones get the Scholars bonus; scouting, caravans and levels don't.
  const firsts: { label: string; gain: number }[] = [];
  const milestone = (label: string, gain: number) => firsts.push({ label, gain: Math.round(gain * bonus) });
  const unbuilt = Object.values(BUILDINGS_BY_ID).filter(
    (d) => isUnlocked(state, d) && !counts[d.id] && !done.includes(`build-${d.id}`),
  );
  if (unbuilt.length)
    milestone(`Build your first ${unbuilt.slice(0, 3).map((d) => d.name).join(", ")}${unbuilt.length > 3 ? "..." : ""} (each new kind)`, M.firstBuilding);
  for (const p of M.population) if (!done.includes(`pop-${p}`)) milestone(`Grow to ${p} people`, M.populationReward);
  if (!done.includes("raid")) milestone("Drive off raiders for the first time", M.firstRaidWon);
  if (!done.includes("plant") && state.researched.includes("early-farming")) milestone("Plant your first saplings", M.firstPlanted);
  const trips = Math.max(0, SCOUT_KNOWLEDGE.trips - state.scoutsSent);
  if (trips) firsts.push({ label: `Send scouts (${trips} more trip${trips === 1 ? "" : "s"} teach us; big ones +2)`, gain: 1 });
  // Caravans to the Silk Steppe bring new ideas home (Classical era).
  if (state.researched.includes("barter-roads")) firsts.push({ label: "Each caravan that comes home", gain: CARAVAN.knowledge });
  firsts.push({ label: "Each new chief level", gain: XP.levelKnowledge });
  return { daily, firsts };
}

// Pay out Knowledge for new milestones, once each.
function knowledgeMilestones(state: GameState): GameState {
  // Build to Last: Knowledge comes from the University and schools, not firsts.
  if (state.mode === "last") return state;
  const done = state.milestones ?? [];
  const fresh = milestonesReached(state).filter(([id]) => !done.includes(id));
  if (!fresh.length) return state;
  const bonus = state.culture === "scholars" ? 1.5 : 1;
  const gain = Math.round(fresh.reduce((sum, [, , k]) => sum + k, 0) * bonus);
  // Several at once (e.g. after the tutorial): one short line, not a list.
  const what = fresh.length > 2 ? `${fresh.length} firsts for our tribe` : fresh.map(([, text]) => text).join(", ");
  return {
    ...state,
    milestones: [...done, ...fresh.map(([id]) => id)],
    resources: { ...state.resources, knowledge: state.resources.knowledge + gain },
    log: [`Milestone: ${what}. We learned from ${fresh.length > 1 ? "them" : "it"} (+${gain} Knowledge).`, ...state.log].slice(0, 30),
  };
}

// ---- Advancement goals ------------------------------------------------------

// How many times something has happened this game (some come from other counters).
export function tallyOf(state: GameState, key: TallyKey): number {
  if (key === "scouts") return state.scoutsSent;
  if (key === "planted") return state.planted ?? 0;
  if (key === "raidsWon") return state.stats?.raidsWon ?? 0;
  return state.tally?.[key] ?? 0;
}

function addTally(state: GameState, key: TallyKey, n: number): GameState {
  if (n <= 0) return state;
  return { ...state, tally: { ...state.tally, [key]: (state.tally?.[key] ?? 0) + n } };
}

// An advancement you could work toward now: everything it needs is researched.
export function reachable(state: GameState, node: TreeNode): boolean {
  return (
    !node.secret &&
    !node.comingSoon &&
    !state.researched.includes(node.id) &&
    node.requires.every((r) => state.researched.includes(r))
  );
}

// Remember each goal's starting count the moment its advancement becomes reachable.
function snapshotGoals(state: GameState): GameState {
  const start = state.goalStart ?? {};
  const fresh = TREE.filter((n) => ADVANCEMENT_GOALS[n.id] && !start[n.id] && reachable(state, n));
  if (!fresh.length) return state;
  const next = { ...start };
  for (const n of fresh) {
    const snap: Partial<Record<TallyKey, number>> = {};
    for (const g of ADVANCEMENT_GOALS[n.id]) if (g.key) snap[g.key] = tallyOf(state, g.key);
    next[n.id] = snap;
  }
  return { ...state, goalStart: next };
}

function goalHave(state: GameState, nodeId: string, g: Goal): number {
  switch (g.kind) {
    case "tally": {
      // Victories count whenever they happened: raids stop once the legion is on its way.
      if (g.key === "raidsWon") return tallyOf(state, "raidsWon");
      const start = state.goalStart?.[nodeId]?.[g.key!];
      // Not reachable yet: nothing counts.
      return start === undefined ? 0 : tallyOf(state, g.key!) - start;
    }
    case "have":
      // Suveer's blessing: schools and the like are never needed.
      if (state.nameEgg?.id === "suveer" && !state.nameEgg.cursed && LITERACY_BUILDINGS.includes(g.building!)) return g.amount;
      return countBuildings(state)[g.building!] ?? 0;
    case "population":
      return Math.floor(state.population);
    case "stored":
      return Math.floor(state.resources[g.resource!]);
    case "berryCamp":
      return state.tiles.some((t) => t.building === "gatherer" && t.deposit === "berries") ? 1 : 0;
  }
}

// Each goal of an advancement with how far along it is.
export function goalProgress(state: GameState, nodeId: string) {
  return (ADVANCEMENT_GOALS[nodeId] ?? []).map((g) => {
    const have = Math.min(g.amount, Math.max(0, Math.floor(goalHave(state, nodeId, g))));
    return { label: g.label, have, need: g.amount, done: have >= g.amount };
  });
}

export function goalsMet(state: GameState, nodeId: string): boolean {
  // Build to Last keeps it simple: advancements only cost Knowledge.
  if (state.devGoals || state.mode === "last") return true;
  return goalProgress(state, nodeId).every((g) => g.done);
}

// ---- The guided step after an advancement ---------------------------------

function coachCount(state: GameState, node: string): number {
  const step = AFTER_STEPS[node];
  return step?.build ? countBuildings(state)[step.build] ?? 0 : 0;
}

// A build step is done once one more of that building stands.
function advanceCoach(state: GameState): GameState {
  const c = state.coach;
  if (!c) return state;
  const step = AFTER_STEPS[c.node];
  if (step?.build && coachCount(state, c.node) > c.from) return farewellAfterCoach({ ...state, coach: null }, c.node);
  return state;
}

// What an advancement costs: the Great Library makes each one 10% cheaper.
export function researchCost(state: GameState, node: TreeNode) {
  return landmarkWorking(state, "library") ? Math.ceil(node.cost * LANDMARK.libraryDiscount) : node.cost;
}

// Advancements the tribe could research right now with the Knowledge it has.
export function affordableResearch(state: GameState) {
  if (state.tutorialStep < TUTORIAL.length) return [];
  return TREE.filter(
    (n) =>
      !n.secret &&
      !n.comingSoon &&
      !state.researched.includes(n.id) &&
      n.requires.every((r) => state.researched.includes(r)) &&
      state.resources.knowledge >= researchCost(state, n) &&
      goalsMet(state, n.id) &&
      notInventedYet(state, n.id) === null,
  );
}

// When Knowledge first covers an advancement, Elder Ama says so (once each).
function knowledgeReady(state: GameState): GameState {
  // Build to Last keeps quiet: the Advancements button shows what's new.
  if (state.mode === "last") return state;
  const told = state.knowledgeNotified ?? [];
  const fresh = affordableResearch(state)
    .filter((n) => !told.includes(n.id))
    .sort((a, b) => a.cost - b.cost);
  if (!fresh.length) return state;
  const node = fresh[0];
  return {
    ...state,
    knowledgeNotified: [...told, ...fresh.map((n) => n.id)],
    log: [
      state.mode
        ? `Your scholars: "We know enough for ${node.name} now. Open Advancements to research it."`
        : `Elder Ama: "We have learned enough for ${node.name}. Open Advancements to spend our Knowledge."`,
      ...state.log,
    ].slice(0, 30),
  };
}

// One big moment at a time: nothing new starts within QUIET_GAP of the last.
export function quietEnough(state: GameState): boolean {
  return state.tick - (state.lastBigTick ?? -Infinity) >= QUIET_GAP * (firstStoneAge(state) ? GENTLE.quietFactor : 1);
}

// First-time mode, still in the Stone Age: the calmest stretch of all.
export function firstStoneAge(state: GameState) {
  return state.difficulty === "first" && state.era === 0;
}

// Show the next elder lesson whose moment has come: one at a time, spaced out,
// never during the tutorial or an event.
export function lessonDue(state: GameState): GameState {
  if (state.tutorialStep < TUTORIAL.length || state.lesson || state.event || state.phase !== "playing") return state;
  const lessonGap = LESSON_GAP * (firstStoneAge(state) ? GENTLE.lessonFactor : 1);
  if (state.tick - (state.lessonTick ?? -lessonGap) < lessonGap) return state;
  if (!quietEnough(state)) return state;
  const seen = state.lessonsSeen ?? [];
  const next = LESSONS.find((l) => !seen.includes(l.id) && lessonReady(l.id, state));
  if (!next) return state;
  return { ...state, lesson: next.id, lessonsSeen: [...seen, next.id], lessonTick: state.tick, lastBigTick: state.tick };
}

// ---- Debrief ---------------------------------------------------------------

export function emptyStats(): Stats {
  return {
    peakPopulation: 0,
    built: 0,
    raidsWon: 0,
    raidsLost: 0,
    lowLandTicks: 0,
    deaths: { famine: 0, disease: 0, fire: 0, battle: 0 },
  };
}

// Copy the running totals, let `change` edit the copy, and store it.
function bumpStats(state: GameState, change: (st: Stats) => void): GameState {
  const base = state.stats ?? emptyStats();
  const st: Stats = { ...base, deaths: { ...base.deaths } };
  change(st);
  return { ...state, stats: st };
}

// Ready to leave this era. Stone Age: Agriculture and 12 people. Ancient era:
// the Roman legion beaten, Coinage and 40 people.
// Population control: is there room under the chief's limit?
export function belowLimit(state: GameState, population: number) {
  return state.popLimit == null || population <= state.popLimit;
}

// How many people the next era asks for (null when it doesn't ask).
export function nextEraPopulation(state: GameState): number | null {
  if (state.era === 0) return NEXT_ERA_POPULATION;
  if (state.era === 1) return CLASSICAL_POPULATION;
  return null;
}

// How many would leave with "Send settlers" right now (0: too few to spare).
export function settlersReady(state: GameState) {
  return Math.max(0, Math.min(SETTLERS.size, Math.floor(state.population) - SETTLERS.keep));
}

// What a group of settlers takes with them.
export function settlersCost(n: number) {
  return { food: SETTLERS.food * n, wood: SETTLERS.wood * n };
}

export function settlersAffordable(state: GameState) {
  const cost = settlersCost(settlersReady(state));
  return state.resources.food >= cost.food && state.resources.wood >= cost.wood;
}

export function readyForNextEra(state: GameState) {
  if (state.phase !== "playing" || state.debrief) return false;
  // Build to Last stays in the Industrial era: the three problems are the goal.
  if (state.mode === "last") return false;
  if (state.era === 0) return state.researched.includes("agriculture") && state.population >= NEXT_ERA_POPULATION;
  if (state.era === 1)
    return !!state.legionDone && state.researched.includes("coinage") && state.population >= CLASSICAL_POPULATION;
  if (state.era === 2) return !!state.droughtDone && landmarkDone(state);
  if (state.era === 3) return !!state.plagueDone && state.researched.includes("steam") && state.population >= INDUSTRIAL_POPULATION;
  if (state.era === 4) return !!state.climateDone && state.researched.includes("computers") && state.population >= FUTURE_POPULATION;
  return false;
}

// How the land came through: the best ending needs it to still be healthy.
export function endingTier(sustainability: number): Debrief["tier"] {
  if (sustainability >= MIN_SUSTAINABILITY_FOR_BEST_ENDING) return "thriving";
  if (sustainability >= 35) return "costly";
  return "stripped";
}

export function makeDebrief(state: GameState, kind: Debrief["kind"]): Debrief {
  // Recompute so the verdict matches the land as it is right now.
  const meters = computeMeters(state);
  return {
    kind,
    era: state.era,
    tick: state.tick,
    year: state.year,
    meters,
    forestLeft: forestCover(state),
    stats: {
      ...(state.stats ?? emptyStats()),
      peakPopulation: Math.max(state.stats?.peakPopulation ?? 0, state.population),
    },
    researched: state.researched.filter((id) => !TREE_BY_ID[id]?.secret).length - 1,
    planted: state.planted ?? 0,
    lessons: state.lessonsSeen ?? [],
    tier: kind === "loss" ? "lost" : endingTier(meters.sustainability),
    ...(kind === "final" ? { kardashev: kardashev(state), tipped: !!state.tipped } : {}),
  };
}

function advanceTutorial(state: GameState): GameState {
  const step = TUTORIAL[state.tutorialStep];
  if (!step) return state;
  const counts = countBuildings(state);
  const done =
    step.done === "scout"
      ? state.flags.scouted
      : step.done === "train"
        ? state.soldiers > 0
        : state.researched.includes(step.done) || (counts[step.done] ?? 0) > 0;
  if (!done) return state;
  const next = { ...state, tutorialStep: state.tutorialStep + 1 };
  // The next step's supplies (or, at the end, the small reserve to start with).
  const gift =
    next.tutorialStep < TUTORIAL.length
      ? tutorialBudget(next, [next.tutorialStep])
      : { ...AFTER_TUTORIAL_RESERVE, food: (AFTER_TUTORIAL_RESERVE.food ?? 0) - TUTORIAL_START_FOOD };
  const resources = { ...next.resources };
  for (const [k, v] of Object.entries(gift)) resources[k as keyof Resources] += v ?? 0;
  if (next.tutorialStep < TUTORIAL.length) return { ...next, resources };
  // The tutorial ends on Early Farming: Elder Ama walks them through placing
  // Farmland (the coach), then says goodbye (see farewellAfterCoach). A War
  // Camp with one warrior is handed over, so raids can be learned by playing.
  const tiles = state.tiles.map((t) => ({ ...t }));
  const soldiers = countBuildings(state).warcamp ? state.soldiers : giveWarCamp(tiles, state);
  const coach = AFTER_STEPS[step.done] ? { node: step.done, from: coachCount(state, step.done) } : null;
  // ...and what the coached building costs, so they never wait for it.
  const build = coach ? AFTER_STEPS[coach.node].build : undefined;
  if (build) {
    for (const [k, v] of Object.entries(buildingCost(next, BUILDINGS_BY_ID[build]))) resources[k as keyof Resources] += v ?? 0;
  }
  return startGrace({
    ...next,
    tiles,
    soldiers,
    resources,
    coach,
    ...(coach ? {} : { lesson: TUTORIAL_FAREWELL.id, lessonTick: state.tick }),
  });
}

// Right after the tutorial's last coached step, Elder Ama says goodbye.
function farewellAfterCoach(state: GameState, node: string): GameState {
  if (node !== TUTORIAL[TUTORIAL.length - 1].done || (state.lessonsSeen ?? []).includes(TUTORIAL_FAREWELL.id)) return state;
  return {
    ...state,
    lesson: TUTORIAL_FAREWELL.id,
    lessonTick: state.tick,
    lessonsSeen: [...(state.lessonsSeen ?? []), TUTORIAL_FAREWELL.id],
  };
}

// A War Camp near home with one trained warrior (the tutorial ends with one, so
// the first raid isn't a free win for the raiders). Returns the warriors after.
function giveWarCamp(tiles: Tile[], state: GameState): number {
  const home = tiles[state.startTile];
  const camp = BUILDINGS_BY_ID.warcamp;
  const spot = tiles
    .filter((t) => t.revealed && camp.terrain.includes(t.terrain) && !t.building)
    .sort((a, b) => hexDistance(a, home) - hexDistance(b, home))[0];
  if (!spot) return state.soldiers;
  spot.building = "warcamp";
  return Math.max(state.soldiers, 1);
}

// The world's troubles start a little after the tutorial ends, not during it.
function startGrace(state: GameState): GameState {
  return {
    ...state,
    nextEventTick: Math.max(state.nextEventTick, state.tick + GRACE_AFTER_TUTORIAL.event * gapFactor(state)),
    nextRaidTick: Math.max(state.nextRaidTick, state.tick + GRACE_AFTER_TUTORIAL.raid * gapFactor(state)),
    calmUntil: state.tick + GRACE_AFTER_TUTORIAL.disease * gapFactor(state),
    nextMomentTick: state.tick + SMALL_MOMENTS.firstAfter,
    nextDisasterTick: state.tick + Math.round(DISASTERS.firstAfter * gapFactor(state)),
    eraStartTick: state.tick,
  };
}

function tick(state: GameState): GameState {
  // An event card, or a Council vote, waits for the player.
  if (state.phase !== "playing" || state.event || state.council?.vote || state.assault) return state;
  return noteLostHomes(state, tickOnce(state));
}

// A home burned, wrecked or broken down this tick: remember which, so the
// warning about people with no roof can say what happened.
function noteLostHomes(before: GameState, after: GameState): GameState {
  if (housingCapacity(after) >= housingCapacity(before)) return after;
  const gone = before.tiles.find((t, i) => {
    const room = t.building ? BUILDINGS_BY_ID[t.building]?.housing ?? 0 : 0;
    const now = after.tiles[i];
    return room > 0 && (now.building !== t.building || (now.worn ?? 0) >= 1) ;
  });
  return gone ? { ...after, homeLost: { name: BUILDINGS_BY_ID[gone.building!].name, tick: after.tick } } : after;
}

function tickOnce(state: GameState): GameState {
  // General mode is the war and nothing else: the king's stewards feed and
  // house the town, so it never starves, sickens, riots or wears out the land.
  const general = state.mode === "general";
  const prod = production(state);
  const cons = general ? 0 : consumption(state);

  const rot = Math.min(foodSpoiling(state), Math.max(0, state.resources.food + prod.food - cons));
  state = addTally(state, "rotted", rot);
  state = addTally(state, "wood", Math.max(0, prod.wood));
  state = addTally(state, "stone", Math.max(0, prod.stone));
  if (hasLitFire(state)) state = addTally(state, "fireLit", TICK_SECONDS);
  const resources: Resources = {
    food: Math.max(0, state.resources.food + prod.food - cons - (general ? 0 : foodSpoiling(state))),
    wood: Math.max(0, state.resources.wood + prod.wood),
    stone: state.resources.stone + prod.stone,
    knowledge: state.resources.knowledge + prod.knowledge,
    currency: Math.max(0, state.resources.currency + prod.currency),
  };

  let population = state.population;
  let famineTicks = state.famineTicks;
  const capacity = housingCapacity(state);
  // Slow, steady growth: the tribe doesn't outgrow its food overnight.
  const growth = state.culture === "farmers" ? 0.015 : 0.01;

  let starved = 0;
  if (general) {
    famineTicks = 0;
  } else if (resources.food <= 0) {
    const before = population;
    population = Math.max(1, population - FAMINE.deathsPerTick);
    starved = before - population;
    // Those the town can't feed at all leave to look for food elsewhere, so a big
    // town shrinks to fit its food instead of starving to the last person.
    const unfed = Math.max(0, (cons - prod.food) / (FOOD_PER_PERSON * DIFFICULTIES[state.difficulty].consumption));
    population = Math.max(1, population - unfed * FAMINE.leaveShare);
    // In the great drought people ration what little there is: the famine clock
    // runs at half speed (they still die of hunger).
    famineTicks += inDrought(state) ? FAMINE.droughtClock : 1;
  } else {
    // Once there is food again, the danger passes twice as fast as it came.
    famineTicks = Math.max(0, famineTicks - 2);
    // The tribe only grows when it makes at least as much food as it eats: stored
    // food alone would let it grow into a famine.
    // ...and only up to the limit the chief has set, if any.
    if (state.meters.food > 45 && prod.food >= cons && state.meters.shelter > 40 && population < capacity * 1.15 && belowLimit(state, population)) {
      // Never more than GROWTH_CAP a tick: a big town doesn't double in two minutes.
      population += Math.min(GROWTH_CAP, Math.max(0.08, population * growth));
      if (state.popLimit != null) population = Math.min(population, Math.max(state.popLimit, state.population));
    }
  }

  // Unrest only builds up once the tutorial is over, so new players get a fair start.
  const inTutorial = state.tutorialStep < TUTORIAL.length;
  const unrestTicks =
    state.meters.happiness < UNREST_LEVEL && !inTutorial && !isCalm(state) && !general
      ? state.unrestTicks + 1
      : Math.max(0, state.unrestTicks - 2);

  // The land can give out too, but never while a new player is still learning.
  const collapseTicks =
    state.meters.sustainability < COLLAPSE.level && !inTutorial && !isCalm(state) && !general
      ? (state.collapseTicks ?? 0) + 1
      : Math.max(0, (state.collapseTicks ?? 0) - 2);

  const strainTicks =
    state.meters.sustainability < LAND.strainLevel && !general
      ? state.strainTicks + 1
      : Math.max(0, state.strainTicks - 2);

  const modifiers = {
    sustainability: state.modifiers.sustainability * 0.995,
    happiness: state.modifiers.happiness * 0.993,
  };
  const grief = Math.max(0, (state.grief ?? 0) - GRIEF.happiness / GRIEF.ticks);

  // Campfires burn down; one going out is worth telling the player about.
  // (General mode: the King's stewards keep them lit.)
  let fires = state.fires;
  let burnedOut = false;
  if (fires && !general && Object.values(fires).some((v) => v > 0)) {
    fires = Object.fromEntries(
      Object.entries(fires).map(([id, v]) => {
        if (v === 1 && state.tiles[Number(id)]?.building === "campfire") burnedOut = true;
        return [id, Math.max(0, v - 1)];
      }),
    );
  }

  let next: GameState = {
    ...state,
    fires,
    log: burnedOut
      ? [`A campfire burned out. Click it to relight it (${RELIGHT_WOOD} wood).`, ...state.log].slice(0, 30)
      : state.log,
    tick: state.tick + 1,
    // The Stone Age calendar runs at the pace of the "left behind" deadline, so it
    // never stalls and reaches 3,000 BCE just as the world moves on. Later eras:
    // time can't run past the start of the next era until the player gets there.
    year: nextYear(state),
    resources,
    population,
    famineTicks,
    unrestTicks,
    collapseTicks,
    strainTicks,
    modifiers,
    grief,
  };

  next = keepFires(next);
  // "A campfire burned out" only if one is still out after the keepers' turn.
  const justOut = state.tiles.filter((t) => t.building === "campfire" && state.fires?.[t.id] === 1);
  if (burnedOut && justOut.every((t) => isLit(next, t))) next = { ...next, log: next.log.slice(1) };
  // General mode: the land stays as it is (the King's foresters keep it).
  if (next.tick % 3 === 0 && !general) next = growForests(next);
  if (!general) {
    next = wearBuildings(next);
    next = cutHills(next);
    next = sparks(next);
  }
  // No raids or events while a new player is still learning.
  // Build to Last keeps to its three problems: no disasters, rebellions or kingdoms.
  const last = next.mode === "last";
  if (!inTutorial) next = last ? next : general ? updateRaids(updatePows(next)) : updateTipping(updateClimate(updateRebellion(updatePlague(updateDisasters(updateDrought(updateLegion(updateRaids(updatePows(updateStrike(next))))))))));
  next = updateLast(next);
  next = updateFree(updateGeneral(next));
  next = updateHunters(next);
  next = updateCarbon(next);
  if (!general) next = updateFatigue(next);
  if ((next.tradePrice ?? 1) > 1) next = { ...next, tradePrice: Math.max(1, (next.tradePrice ?? 1) - TRADE.ease) };
  if ((next.sellPrice ?? 1) < 1) next = { ...next, sellPrice: Math.min(1, (next.sellPrice ?? 1) + TRADE.ease) };
  next = reachTypeOne(next);
  next = returnCaravans(next);
  next = mapTheWay(next);
  next = returnScouts(next);
  next = returnCanoes(next);
  next = last ? next : returnShips(updateKingdoms(next));
  if (!general) next = updateEconomy(next);
  next = updateRealms(next);
  if (!general) next = updateCouncil(next);
  next = closeHostilePorts(next);
  next = finishStage(next);
  // The final battle ends the story (won or lost): nothing else happens today.
  if (next.phase !== "playing" || next.debrief) return { ...next, meters: computeMeters(next) };

  if (famineTicks >= DIFFICULTIES[state.difficulty].famineLimit) {
    const lost: GameState = { ...next, phase: "gameover", lostTo: "famine", log: ["Famine has wiped out the tribe.", ...next.log] };
    return { ...lost, debrief: makeDebrief(lost, "loss") };
  }
  if (unrestTicks >= DIFFICULTIES[state.difficulty].unrestLimit) {
    const lost: GameState = { ...next, phase: "gameover", lostTo: "unrest", log: ["Your people lost hope and left.", ...next.log] };
    return { ...lost, debrief: makeDebrief(lost, "loss") };
  }
  // Build to Last: not made to last by the deadline.
  if (next.mode === "last" && !next.finished && next.year >= LAST.deadline) {
    const lost: GameState = { ...next, phase: "gameover", lostTo: "time", log: [`${LAST.deadline} came, and the town still wasn't built to last.`, ...next.log] };
    return { ...lost, debrief: makeDebrief(lost, "loss") };
  }
  const behind = behindTicksLeft(next);
  if (behind !== null && behind <= 0) {
    const lost: GameState = { ...next, phase: "gameover", lostTo: "behind", log: ["The world moved on without us.", ...next.log] };
    return { ...lost, debrief: makeDebrief(lost, "loss") };
  }
  if (collapseTicks >= COLLAPSE.ticks) {
    const lost: GameState = { ...next, phase: "gameover", lostTo: "collapse", log: ["The land gave out, and your people had to leave.", ...next.log] };
    return { ...lost, debrief: makeDebrief(lost, "loss") };
  }

  if (!inTutorial && !last && !general && next.tick >= next.nextEventTick && quietEnough(next)) {
    const rand = mulberry32(next.seed + next.tick);
    const event = pickEvent(rand(), next);
    next = { ...next, event, lastEvent: event.id, lastBigTick: next.tick, nextEventTick: next.tick + Math.round((EVENT_GAP.base + Math.floor(rand() * EVENT_GAP.spread)) * gapFactor(next)) };
  }

  if (!inTutorial && !last && !general) next = smallMoment(next);
  if (!last && !general) next = festival(next);

  const beforeDisease = next.population;
  // Crowded towns without latrines, and people drinking dirty water in the
  // drought, spread sickness faster.
  const dirt = 1 + TOWN.dirty * (1 - sanitation(next)) + thirstShare(next) + SMOG.sickness * smogIndex(next);
  // People sleeping out in the cold fall sick. The player's doing, so it
  // doesn't wait for a quiet moment (only for the calm start).
  const homeless = general ? 0 : homelessCount(next);
  if (homeless > 0 && !inPlague(next) && !isCalm(next) && !(next.sick ?? 0)) {
    const sickened = maybeOutbreak(next, homeless * HOMELESS.outbreak, mulberry32(next.seed + next.tick * 37)(), "People sleeping out in the cold fell sick.");
    if (sickened !== next) next = { ...sickened, lastBigTick: next.tick };
  }
  if (!inPlague(next) && !general) {
    const before = next;
    next = stepDisease(next, housingCapacity(next), mulberry32(next.seed + next.tick * 31), dirt, bathsRecover(next));
    next = maybeHealedScene(before, next);
  }
  next = bumpStats(next, (st) => {
    st.peakPopulation = Math.max(st.peakPopulation, next.population);
    st.deaths.famine += starved;
    st.deaths.disease += Math.max(0, beforeDisease - next.population);
    if (state.meters.sustainability < MIN_SUSTAINABILITY_FOR_BEST_ENDING) st.lowLandTicks += 1;
  });
  // Remember Sustainability every 5 ticks for the trend (about the last minute).
  if (next.tick % 5 === 0) {
    next = { ...next, sustainTrail: [...(next.sustainTrail ?? []), next.meters.sustainability].slice(-8) };
  }
  next = returnFromFog(next);
  next = checkSecrets(next);
  next = lessonDue(next);
  next = knowledgeMilestones(next);
  next = snapshotGoals(next);
  next = knowledgeReady(next);
  next = advanceTutorial(next);
  return { ...next, meters: computeMeters(next) };
}

// Small moments: a little something every 30-60 s, chosen from what fits the
// island right now. They only add a log line (a toast) and a small effect.
interface Moment {
  id: string;
  when: (s: GameState) => boolean;
  apply: (s: GameState) => GameState;
  text: string;
  // Where on the map it happens (shown there for a few seconds).
  where: (s: GameState) => Tile | undefined;
  // Rare moments only come up this share of the times they could (never
  // skipped when the dev panel asks for one).
  rare?: number;
}

// Places for a moment to happen, nearest the village first.
const nearHome = (s: GameState, ok: (t: Tile) => boolean) => {
  const home = s.tiles[s.startTile];
  return s.tiles.filter((t) => t.revealed && ok(t)).sort((a, b) => hexDistance(a, home) - hexDistance(b, home));
};
// One of the nearest few, so it isn't always the same spot.
const pick = (s: GameState, list: Tile[]) => list[Math.floor(s.tick / 3) % Math.min(4, list.length)];
const isTrees = (t: Tile) => t.terrain === "forest" && !t.building && t.growth > 0.5;
// The middle of the forest: the tile with the most trees round it (nearest the
// village among those), so birds circling it stay over the forest.
const deepForest = (s: GameState) => {
  const trees = s.tiles.filter((t) => t.revealed && isTrees(t));
  const home = s.tiles[s.startTile];
  const around = (t: Tile) => trees.filter((u) => hexDistance(u, t) === 1).length;
  return trees
    .map((t) => ({ t, n: around(t), d: hexDistance(t, home) }))
    .sort((a, b) => b.n - a.n || a.d - b.d)[0]?.t;
};
const bareLand = (s: GameState) => pick(s, nearHome(s, (t) => (t.terrain === "grass" || t.terrain === "steppe") && !t.building && hexDistance(t, s.tiles[s.startTile]) >= 2));
const aBuilding = (s: GameState, ids: string[]) => pick(s, nearHome(s, (t) => !!t.building && ids.includes(t.building)));

const addFood = (s: GameState, n: number) => ({ ...s, resources: { ...s.resources, food: Math.max(0, s.resources.food + n) } });
const addMood = (s: GameState, n: number) => ({ ...s, modifiers: { ...s.modifiers, happiness: s.modifiers.happiness + n } });

const untendedFires = (s: GameState) => litFires(s).filter((t) => !tended(s, t));

const MOMENTS: Moment[] = [
  {
    id: "berries",
    when: () => true,
    apply: (s) => addFood(s, 5),
    text: "The children found a patch of berries (+5 food).",
    where: (s) => pick(s, nearHome(s, (t) => !t.building && (t.deposit === "berries" || t.terrain === "grass" || t.terrain === "forest"))),
  },
  {
    id: "baby",
    when: (s) => s.meters.food >= 45 && s.population < housingCapacity(s) && belowLimit(s, s.population + 1),
    apply: (s) => ({ ...s, population: s.population + 1 }),
    text: "A baby was born (+1 person).",
    where: (s) => aBuilding(s, ["hut", "house", "townhouse"]) ?? s.tiles[s.startTile],
  },
  {
    id: "gust",
    // Only a fire nobody tends: a keeper would just relight it.
    when: (s) => litFires(s).length >= 2 && untendedFires(s).length > 0,
    apply: (s) => {
      const fire = untendedFires(s)[Math.floor(s.tick / 7) % untendedFires(s).length];
      return { ...s, fires: { ...s.fires, [fire.id]: 0 } };
    },
    text: "A gust of wind blew out a campfire. Click it to relight it.",
    // The fire that went out (the same one apply() picks).
    where: (s) => untendedFires(s)[Math.floor(s.tick / 7) % untendedFires(s).length],
  },
  {
    // Only when the land is well watered (rainfall comes from the forests).
    id: "grow",
    when: (s) => (countBuildings(s).farm ?? 0) > 0 && rainfall(s) >= 0.8,
    apply: (s) => addFood(s, 2 * (countBuildings(s).farm ?? 0)),
    text: "Good growing weather: the crops shot up (+2 food for each field). The forests nearby help keep the land moist.",
    where: (s) => aBuilding(s, ["farm"]),
  },
  { id: "story", when: (s) => litFires(s).length > 0, apply: (s) => addMood(s, 5), text: "A storyteller kept everyone up late by the fire. Spirits are high.", where: (s) => litFires(s)[0] },
  { id: "smoke", when: (s) => litFires(s).length >= 3, apply: (s) => addMood(s, -4), text: "Smoke hung over the village all day. People are coughing.", where: (s) => s.tiles[s.startTile] },
  {
    id: "birds",
    when: (s) => forestCover(s) >= 0.8,
    apply: (s) => ({ ...s, modifiers: { ...s.modifiers, sustainability: s.modifiers.sustainability + 2 } }),
    text: "Birds are nesting in the old forest again (+2 Sustainability for a while).",
    where: deepForest,
  },
  {
    id: "mice",
    when: (s) => s.resources.food > 60 && !countBuildings(s).granary,
    apply: (s) => addFood(s, -Math.round(s.resources.food * 0.1)),
    text: "Mice got into the food stores and spoiled some of it. A granary would keep it safe.",
    where: (s) => aBuilding(s, ["hut", "house", "gatherer", "farm"]) ?? s.tiles[s.startTile],
  },
  { id: "dust", when: (s) => forestCover(s) < 0.5, apply: (s) => addMood(s, -3), text: "Wind blew dust off the bare land where the forest used to be.", where: bareLand },
  {
    // An easter egg: now and then (not every time it could), and only once a game.
    id: "bottle",
    when: (s) => !s.secretsFound.includes("egg-bottle") && nearHome(s, (t) => t.terrain === "beach" && !t.building).length > 0,
    rare: 0.1,
    apply: (s) => {
      const found = findEgg(s, "bottle");
      // The moment adds its own line; keep just one.
      return { ...found, log: s.log };
    },
    text: EGGS.bottle.text,
    where: (s) => nearHome(s, (t) => t.terrain === "beach" && !t.building)[0],
  },
];

// An easter egg found: counted once with the secrets, its line in the log, and
// its small reward (the first time only). Fireworks can go off again and again.
function findEgg(state: GameState, id: EggId): GameState {
  const egg = EGGS[id];
  const key = `egg-${id}`;
  const first = !state.secretsFound.includes(key);
  return {
    ...state,
    secretsFound: first ? [...state.secretsFound, key] : state.secretsFound,
    resources: first && egg.knowledge ? { ...state.resources, knowledge: state.resources.knowledge + egg.knowledge } : state.resources,
    modifiers: first && egg.mood ? { ...state.modifiers, happiness: state.modifiers.happiness + egg.mood } : state.modifiers,
    log: [egg.text, ...state.log].slice(0, 30),
  };
}

// Beliefs: once a year (BELIEFS.festival.every ticks) a village with a shrine
// holds a festival: a feast that cheers everyone up but eats into the stores.
// Too little food: the festival is put off and people are a little let down.
function festival(state: GameState): GameState {
  if (!countBuildings(state).shrine || state.tutorialStep < TUTORIAL.length) return state;
  const due = state.nextFestivalTick ?? state.tick + BELIEFS.festival.every;
  if (state.tick < due) return state.nextFestivalTick === undefined ? { ...state, nextFestivalTick: due } : state;
  if (state.event || state.raid || state.legion) return { ...state, nextFestivalTick: state.tick + 10 };
  const next = state.tick + BELIEFS.festival.every;
  const f = BELIEFS.festival;
  if (state.resources.food < f.food * 2) {
    return { ...state, nextFestivalTick: next, modifiers: { ...state.modifiers, happiness: state.modifiers.happiness - 2 }, log: ["Too little food for this year's festival. People are a little let down.", ...state.log].slice(0, 30) };
  }
  return {
    ...state,
    nextFestivalTick: next,
    resources: { ...state.resources, food: state.resources.food - f.food },
    modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + f.mood },
    log: [`The yearly festival at the shrine: music, dancing and a feast (+${f.mood} happiness, −${f.food} food).`, ...state.log].slice(0, 30),
  };
}

// Dev: `force` picks which moment (if it can happen right now).
export const MOMENT_IDS = () => MOMENTS.map((m) => m.id);

export function smallMoment(state: GameState, force?: string): GameState {
  const due = state.nextMomentTick ?? state.tick + SMALL_MOMENTS.firstAfter;
  if (state.tick < due) return state.nextMomentTick === undefined ? { ...state, nextMomentTick: due } : state;
  // Never over an event card, a raid or the legion: try again a little later.
  if (state.event || state.raid || state.legion) return { ...state, nextMomentTick: state.tick + 5 };
  const rand = mulberry32(state.seed + state.tick * 61);
  const last = state.lastMoment;
  const lucky = mulberry32(state.seed + state.tick * 13)();
  const options = MOMENTS.filter((m) => (force ? m.id === force : m.id !== last && (!m.rare || lucky < m.rare)) && m.when(state));
  const next = state.tick + Math.round((SMALL_MOMENTS.base + Math.floor(rand() * SMALL_MOMENTS.spread)) * (firstStoneAge(state) ? GENTLE.momentFactor : 1));
  if (!options.length) return { ...state, nextMomentTick: next };
  const moment = options[Math.floor(rand() * options.length)];
  // Where it happens is worked out before it happens (a gust picks a lit fire).
  const spot = moment.where(state) ?? state.tiles[state.startTile];
  const after = moment.apply(state);
  return {
    ...after,
    nextMomentTick: next,
    lastMoment: moment.id,
    moment: { id: moment.id, tick: state.tick, tile: spot.id },
    log: [moment.text, ...after.log].slice(0, 30),
  };
}

// The height of a tile once a quarry has cut part of it away.
export function cutHeight(tile: Tile): number {
  return terrainHeight(tile.terrain) * (1 - QUARRY_CUT.depth * (tile.dug ?? 0));
}

// Every working quarry cuts a little more of its hill away, for good.
function cutHills(state: GameState): GameState {
  if (!state.tiles.some((t) => t.building === "quarry" && (t.dug ?? 0) < 1)) return state;
  const tiles = state.tiles.map((t) => {
    if (t.building !== "quarry" || (t.dug ?? 0) >= 1) return t;
    const cut = { ...t, dug: Math.min(1, (t.dug ?? 0) + QUARRY_CUT.perTick) };
    return { ...cut, height: cutHeight(cut) };
  });
  return { ...state, tiles };
}

// Young and cut-over trees grow back, burnt ground heals, and woodcutters fell
// the trees around them.
function growForests(state: GameState): GameState {
  const woodcutters = state.tiles.filter((t) => t.building === "woodcutter");
  const changes = new Map<number, Partial<Tile>>();
  // Exhausted land stops growing back.
  const strain = landStrain(state);

  for (const t of state.tiles) {
    if (t.scorch > 0) {
      changes.set(t.id, { scorch: Math.max(0, t.scorch - 0.01) });
    }
    // Earthquake cracks and landslide rubble fade slowly (about 15 minutes).
    if ((t.cracked ?? 0) > 0) changes.set(t.id, { ...changes.get(t.id), cracked: Math.max(0, (t.cracked ?? 0) - 0.005) });
    if ((t.ruin ?? 0) > 0) changes.set(t.id, { ...changes.get(t.id), ruin: t.building ? 0 : Math.max(0, (t.ruin ?? 0) - 0.005) });
    if ((t.rubble ?? 0) > 0) changes.set(t.id, { ...changes.get(t.id), rubble: Math.max(0, (t.rubble ?? 0) - 0.005) });
    if (t.terrain === "forest" && t.growth < 1 && t.scorch < 0.4) {
      if (strain < 1)
        changes.set(t.id, {
          ...changes.get(t.id),
          growth: Math.min(1, t.growth + 0.06 * (1 - strain) * (state.researched.includes("rewilding") ? REWILDING.growth : 1)),
        });
    }
    // Forests only grow back where they already stood; they don't take over new land.
  }

  // Foresters tend the thinnest forest near them (this runs every 3 ticks).
  for (const f of state.tiles.filter((t) => t.building === "forester")) {
    const tended = state.tiles
      .filter(
        (t) =>
          t.terrain === "forest" &&
          !t.building &&
          hexDistance(t, f) <= FORESTER_REACH &&
          (changes.get(t.id)?.growth ?? t.growth) < 0.9,
      )
      .sort((a, b) => (changes.get(a.id)?.growth ?? a.growth) - (changes.get(b.id)?.growth ?? b.growth))[0];
    if (tended) {
      const g = changes.get(tended.id)?.growth ?? tended.growth;
      changes.set(tended.id, { ...changes.get(tended.id), growth: Math.min(1, g + FORESTER_GROWTH) });
    }
  }

  // Woodcutters fell the trees they turn into wood (this runs every 3 ticks),
  // biggest trees first. Too many woodcutters on one patch strip it bare.
  for (const w of woodcutters) {
    let need = ((BUILDINGS_BY_ID.woodcutter.produces?.wood ?? 0) * 3 * woodcutterYield(state, w)) / LAND.woodPerGrowth;
    const trees = treesNear(state, w)
      .map((t) => ({ t, growth: changes.get(t.id)?.growth ?? t.growth }))
      .sort((a, b) => b.growth - a.growth);
    for (const { t, growth } of trees) {
      if (need <= 0) break;
      const take = Math.min(need, growth - (loggingMode(state, w) === "selective" ? SELECTIVE_FLOOR : 0.02));
      if (take <= 0) continue;
      need -= take;
      changes.set(t.id, { ...changes.get(t.id), growth: growth - take });
    }
  }

  if (changes.size === 0) return state;
  return {
    ...state,
    tiles: state.tiles.map((t) => (changes.has(t.id) ? { ...t, ...changes.get(t.id) } : t)),
  };
}

// Where raiders come ashore, and where the warriors meet them.
function pickLanding(state: GameState, rand: () => number) {
  const home = state.tiles[state.startTile];
  const shores = state.tiles.filter((t) => {
    if (t.terrain !== "shallow") return false;
    const d = hexDistance(t, home);
    return d >= 7 && d <= 11;
  });
  if (shores.length === 0) return null;
  const from = shores[Math.floor(rand() * shores.length)];
  // The warriors meet them at the edge of our land, on the way in from the
  // shore: the fight stays out of the village and can be watched.
  const open = state.tiles.filter((t) => isLand(t.terrain) && t.terrain !== "mountain" && t.revealed && !t.building);
  const built = state.tiles.filter((t) => t.building);
  // With walls, the fight is at the wall: open ground just outside one.
  const walls = built.filter((t) => t.building === "walls");
  const atWall = open.filter((t) => walls.some((w) => hexDistance(w, t) === 1));
  const edge = atWall.length
    ? atWall
    : open.filter((t) => hexDistance(t, home) >= 3 && !built.some((b) => hexDistance(b, t) <= 1));
  // The wall facing the shore they landed on; else the edge of our land.
  const k = atWall.length ? 0 : 0.15;
  const mx = from.x + (home.x - from.x) * k;
  const mz = from.z + (home.z - from.z) * k;
  const meet = (edge.length ? edge : open).reduce((best, t) =>
    Math.hypot(t.x - mx, t.z - mz) < Math.hypot(best.x - mx, best.z - mz) ? t : best,
  );
  return { from, meet, home };
}

export function legionSize(state: GameState) {
  return Math.max(
    4,
    Math.round((ROMAN_LEGION.base + state.population / ROMAN_LEGION.perPeople) * DIFFICULTIES[state.difficulty].raiders),
  );
}

// The legion: scouts see it coming, then it lands like a raid, only much bigger.
function updateLegion(state: GameState): GameState {
  if (state.era !== 1 || state.legionDone || state.phase !== "playing") return state;
  if (!state.legion && state.year >= ROMAN_LEGION.warningYear) {
    const size = legionSize(state);
    return {
      ...state,
      legion: { size, arriveTick: state.tick + ROMAN_LEGION.warningTicks },
      // No ordinary raids while the legion is coming.
      nextRaidTick: Number.MAX_SAFE_INTEGER,
      log: [`Scouts report a Roman legion of ${size} marching toward us!`, ...state.log].slice(0, 30),
    };
  }
  // The vanguard: Roman scouts land first to test our defences.
  if (state.legion && !state.legion.vanguard && !state.raid && state.tick >= state.legion.arriveTick - ROMAN_LEGION.vanguard) {
    const landing = pickLanding(state, mulberry32(state.seed + state.tick * 59));
    if (landing) {
      return {
        ...state,
        legion: { ...state.legion, vanguard: true },
        raid: {
          strength: ROMAN_LEGION.vanguardSize,
          kind: "band",
          fromTile: landing.from.id,
          targetTile: landing.home.id,
          meetTile: landing.meet.id,
          startTick: state.tick,
          arriveTick: state.tick + 12,
        },
        log: ["Roman scouts have landed to test our defences! The legion is not far behind.", ...state.log].slice(0, 30),
      };
    }
  }
  if (state.legion && !state.raid && state.tick >= state.legion.arriveTick) {
    const landing = pickLanding(state, mulberry32(state.seed + state.tick * 53));
    if (!landing) return state;
    const { size } = state.legion;
    return {
      ...state,
      raid: {
        strength: size * ROMAN_LEGION.strengthEach,
        legion: size,
        roman: true,
        fromTile: landing.from.id,
        targetTile: landing.home.id,
        meetTile: landing.meet.id,
        startTick: state.tick,
        arriveTick: state.tick + 12,
      },
      log: ["The Roman legion has landed!", ...state.log].slice(0, 30),
    };
  }
  return state;
}

// ---- Natural disasters -------------------------------------------------------

const hexNeighbors = (state: GameState, tile: Tile) => state.tiles.filter((t) => hexDistance(t, tile) === 1);

// Under flood water right now.
export function isFlooded(state: GameState, tile: Tile) {
  const d = state.disaster;
  return !!d && d.kind === "flood" && state.tick >= d.startTick && state.tick < d.endTick && d.tiles.includes(tile.id);
}

// The disaster is striking right now (after its warning, before it's over).
export function disasterActive(state: GameState) {
  const d = state.disaster;
  return !!d && state.tick >= d.startTick && state.tick < d.endTick;
}

// Low land by the river or the sea near the village that a flood would cover.
// Standing forest soaks up the rain: the more forest, the fewer tiles go under.
function floodTiles(state: GameState): number[] {
  const home = state.tiles[state.startTile];
  const low = ["grass", "steppe", "beach", "marsh", "forest"];
  const byWater = state.tiles.filter(
    (t) =>
      t.revealed &&
      low.includes(t.terrain) &&
      hexDistance(t, home) <= DISASTER_HITS.flood.radius &&
      state.tiles.some((n) => (n.terrain === "river" || n.terrain === "shallow") && hexDistance(n, t) === 1),
  );
  // The climate crisis sends a bigger flood, the warmer the world.
  const crisis = state.climate ? 1 + warming(state) : 1;
  const n = Math.max(3, Math.min(DISASTER_HITS.flood.tiles * crisis, Math.round(DISASTER_HITS.flood.tiles * crisis * (1.3 - forestCover(state)))));
  // Sea walls keep the water off the low land behind them.
  const walls = state.tiles.filter((t) => t.building === "seawall");
  return byWater
    .filter((t) => !walls.some((w) => hexDistance(w, t) <= 2))
    .sort((a, b) => hexDistance(a, home) - hexDistance(b, home))
    .slice(0, n)
    .map((t) => t.id);
}

// Hills whose trees have been cut (or that quarries have cut into), with
// buildings below them: a landslide waiting to happen.
export function riskySlopes(state: GameState): Tile[] {
  const home = state.tiles[state.startTile];
  const bare = (t: Tile) => (t.terrain === "forest" && t.growth < 0.3) || (t.dug ?? 0) > 0.3;
  return state.tiles.filter((t) => {
    if ((t.terrain !== "hills" && t.terrain !== "mountain") || !t.revealed || hexDistance(t, home) > DISASTER_HITS.slide.radius) return false;
    const around = hexNeighbors(state, t);
    const stripped = around.filter(bare).length + ((t.dug ?? 0) > 0.3 ? 2 : 0);
    return stripped >= DISASTER_HITS.slide.bare && around.some((n) => n.building && n.terrain !== "hills" && n.terrain !== "mountain");
  });
}

// Warn of a disaster now; it strikes after its warning.
function startDisaster(state: GameState, kind: DisasterKind, rand: () => number, warn = DISASTERS.kinds[kind].warn): GameState {
  const home = state.tiles[state.startTile];
  let tiles: number[] = [];
  if (kind === "flood") tiles = floodTiles(state);
  if (kind === "landslide") {
    const slopes = riskySlopes(state);
    if (!slopes.length) return state;
    tiles = [slopes[Math.floor(rand() * slopes.length)].id];
  }
  if (kind === "earthquake") {
    const near = state.tiles.filter((t) => isLand(t.terrain) && hexDistance(t, home) <= 3);
    tiles = [near[Math.floor(rand() * near.length)].id];
  }
  const k = DISASTERS.kinds[kind];
  return {
    ...state,
    disaster: { kind, warnTick: state.tick, startTick: state.tick + warn, endTick: state.tick + warn + k.ticks, tiles },
    lastBigTick: state.tick,
    log: [k.warning, ...state.log].slice(0, 30),
  };
}

// Take buildings down: returns the new tiles and what was lost.
function wreck(state: GameState, ids: number[], mark: Partial<Tile>) {
  const lost = ids.map((id) => BUILDINGS_BY_ID[state.tiles[id].building!].name);
  const tiles = state.tiles.map((t) => (ids.includes(t.id) ? { ...t, building: null, ...mark } : t));
  return { tiles, lost };
}

// The disaster strikes.
function strike(state: GameState, rand: () => number): GameState {
  const d = state.disaster!;
  const H = DISASTER_HITS;
  const say = (line: string, s: GameState) => ({ ...s, log: [line, ...s.log].slice(0, 30) });
  const hurt = (s: GameState, n: number) =>
    n <= 0
      ? s
      : bumpStats({ ...s, population: Math.max(1, s.population - n) }, (st) => {
          st.deaths.disaster = (st.deaths.disaster ?? 0) + n;
        });
  let next = addTally(state, "disasters", 1);
  const listOf = (lost: string[]) => (lost.length ? lost.join(", ") : "");

  if (d.kind === "storm") {
    // Every fire goes out; wooden buildings with no forest to break the wind may be wrecked.
    const exposed = state.tiles.filter(
      (t) =>
        t.building &&
        WOOD_BUILDINGS.includes(t.building) &&
        !(t.building === "woodcutter" && (countBuildings(state).woodcutter ?? 0) <= 1) &&
        hexNeighbors(state, t).filter((n) => n.terrain === "forest" && n.growth > 0.5).length < H.storm.shelter,
    );
    const hit = exposed.filter(() => rand() < H.storm.wreck).slice(0, H.storm.max).map((t) => t.id);
    const { tiles, lost } = wreck(next, hit, { scorch: 0 });
    next = { ...next, tiles, fires: Object.fromEntries(Object.keys(state.fires ?? {}).map((id) => [id, 0])) };
    return say(
      `The storm blew out every campfire${lost.length ? ` and wrecked: ${listOf(lost)}` : ", but the buildings held"}. Forest around a building shelters it from the wind.`,
      next,
    );
  }
  if (d.kind === "flood") {
    const homes = d.tiles.filter((id) => BUILDINGS_BY_ID[state.tiles[id].building ?? ""]?.housing).length;
    next = homes ? { ...next, sick: (next.sick ?? 0) + H.flood.sickness } : next;
    return say(
      `The flood covered ${d.tiles.length} tiles by the water. Buildings there have stopped working until it goes down${homes ? ", and the damp homes are making people sick" : ""}.`,
      next,
    );
  }
  if (d.kind === "earthquake") {
    const centre = state.tiles[d.tiles[0]];
    const shaken = state.tiles.filter(
      (t) =>
        t.building &&
        hexDistance(t, centre) <= H.quake.radius &&
        !(t.building === "woodcutter" && (countBuildings(state).woodcutter ?? 0) <= 1),
    );
    const hit = shaken.filter((t) => rand() < (STONE_BUILDINGS.includes(t.building!) ? H.quake.stone : H.quake.wood)).slice(0, H.quake.max).map((t) => t.id);
    const homesLost = hit.filter((id) => BUILDINGS_BY_ID[state.tiles[id].building!].housing).length;
    const { tiles, lost } = wreck(next, hit, { cracked: 1, ruin: 1 });
    const cracks = new Set(state.tiles.filter((t) => isLand(t.terrain) && hexDistance(t, centre) <= 2 && rand() < 0.5).map((t) => t.id));
    next = { ...next, quakeAt: centre.id, tiles: tiles.map((t) => (cracks.has(t.id) || t.id === centre.id ? { ...t, cracked: 1 } : t)) };
    const deaths = Math.min(homesLost * H.quake.deaths, Math.floor(state.population) - 1);
    next = hurt(next, deaths);
    return say(
      `The ground shook! ${lost.length ? `Collapsed: ${listOf(lost)}.` : "Everything is still standing."}${deaths ? ` ${deaths} ${deaths === 1 ? "person was" : "people were"} killed.` : ""} Brick and stone crack more easily than wood.`,
      next,
    );
  }
  // Landslide: the stripped hill comes down on what's below it.
  const slope = state.tiles[d.tiles[0]];
  const below = hexNeighbors(state, slope)
    .filter((t) => t.building && t.terrain !== "hills" && t.terrain !== "mountain" && !(t.building === "woodcutter" && (countBuildings(state).woodcutter ?? 0) <= 1))
    .slice(0, 2)
    .map((t) => t.id);
  const { tiles, lost } = wreck(next, below, { rubble: 1 });
  next = addTally({ ...next, tiles: tiles.map((t) => (t.id === slope.id ? { ...t, rubble: 1 } : t)) }, "landslides", 1);
  next = hurt(next, Math.min(below.length, Math.floor(state.population) - 1));
  return say(
    `The bare hillside gave way! ${lost.length ? `Buried: ${listOf(lost)}.` : ""} With no roots to hold it, the soil slid down.`,
    next,
  );
}

// Storms, floods, earthquakes and landslides: one now and then after the
// tutorial, never over a raid, the legion or the drought.
function updateDisasters(state: GameState): GameState {
  if (state.phase !== "playing") return state;
  const d = state.disaster;
  const rand = mulberry32(state.seed + state.tick * 71);
  if (!d) {
    if (state.nextDisasterTick === undefined) return { ...state, nextDisasterTick: state.tick + DISASTERS.firstAfter };
    if (state.tick < state.nextDisasterTick || state.raid || state.legion || state.drought || state.climate || state.event || !quietEnough(state) || isCalm(state) || firstStoneAge(state))
      return state;
    const weights: [DisasterKind, number][] = [
      ["storm", DISASTERS.kinds.storm.weight],
      ["flood", floodTiles(state).length ? DISASTERS.kinds.flood.weight : 0],
      ["earthquake", DISASTERS.kinds.earthquake.weight],
      ["landslide", Math.min(3, riskySlopes(state).length * 1.5)],
    ];
    let r = rand() * weights.reduce((s, [, w]) => s + w, 0);
    const kind = weights.find(([, w]) => (r -= w) <= 0)?.[0] ?? "storm";
    return startDisaster(state, kind, rand);
  }
  if (state.tick === d.startTick) return strike(state, rand);
  if (state.tick >= d.endTick) {
    // After a flood, the fields it covered grow more for a while.
    const silt =
      d.kind === "flood"
        ? { ...state.silt, ...Object.fromEntries(d.tiles.map((id) => [id, state.tick + DISASTER_HITS.flood.siltTicks])) }
        : state.silt;
    return {
      ...state,
      disaster: null,
      silt,
      nextDisasterTick: state.tick + Math.round((DISASTERS.gap + rand() * DISASTERS.spread) * gapFactor(state)),
      log: d.kind === "flood" ? ["The water has gone down, leaving rich silt on the fields.", ...state.log].slice(0, 30) : state.log,
    };
  }
  return state;
}

// Bathhouses help the sick get better (extra share recovering each tick).
function bathsRecover(state: GameState) {
  const hospitals = Math.min(HOSPITAL.max, countBuildings(state).hospital ?? 0) * HOSPITAL.recover * powerCover(state);
  if (landmarkWorking(state, "cathedral")) return bathsCare(state) + LANDMARK.cathedralRecover + hospitals;
  return bathsCare(state) + hospitals;
}

function bathsCare(state: GameState) {
  return Math.min(2, countBuildings(state).baths ?? 0) * TOWN.bathsRecover;
}

// The great drought: the elders warn of it when the year comes, it starts a few
// minutes later, and the town that holds on until the rains return has come
// through the Classical era (the final debrief). No raids meanwhile: one big
// thing at a time.
function updateDrought(state: GameState): GameState {
  if (state.era !== 2 || state.droughtDone || state.phase !== "playing") return state;
  const d = state.drought;
  if (!d) {
    if (state.year < DROUGHT.warnYear || state.raid) return state;
    const start = state.tick + DROUGHT.warnTicks;
    return {
      ...state,
      drought: { warnTick: state.tick, startTick: start, endTick: start + DROUGHT.ticks },
      nextRaidTick: Number.MAX_SAFE_INTEGER,
      lastBigTick: state.tick,
      log: [
        "The elders read the signs: the springs are low and the winter was dry. A great drought is coming. Dig wells, fill the granaries, keep the forests standing!",
        ...state.log,
      ].slice(0, 30),
    };
  }
  if (state.tick === d.startTick) {
    return { ...state, log: ["The rains have failed. The great drought has begun.", ...state.log].slice(0, 30) };
  }
  if (state.tick >= d.endTick) {
    const done: GameState = {
      ...state,
      drought: null,
      droughtDone: true,
      nextRaidTick: state.tick + RAID_GAP.base,
      log: [
        `The rains have come back! ${state.nation ?? "Your people"} came through the great drought. Now choose a great landmark to build: it will carry the town into the Middle Ages.`,
        ...state.log,
      ].slice(0, 30),
    };
    return done;
  }
  return state;
}

// The masons finish a landmark stage.
function finishStage(state: GameState): GameState {
  const l = state.landmark;
  if (!l || l.stage < 1 || state.tick !== l.readyTick) return state;
  const name = LANDMARKS[l.kind].name;
  const line =
    l.stage >= 3
      ? `The ${name} is finished! ${LANDMARKS[l.kind].bonus} ${state.era === 2 ? "Our people are ready for the Middle Ages." : ""}`
      : `Stage ${l.stage} of the ${name} is done. Click it to start stage ${l.stage + 1}.`;
  return { ...state, lastBigTick: l.stage >= 3 ? state.tick : state.lastBigTick, log: [line.trim(), ...state.log].slice(0, 30) };
}

// Caravans come home from the Silk Steppe with coins and new ideas, and now and
// then with sickness.
function returnCaravans(state: GameState): GameState {
  const due = (state.caravans ?? []).filter((c) => state.tick >= c.back);
  if (!due.length) return state;
  let next: GameState = {
    ...state,
    caravans: (state.caravans ?? []).filter((c) => state.tick < c.back),
    kingdoms: changeMood(state, { steppe: DIPLOMACY.caravanMood * due.length }).kingdoms,
    // (In an endless world, the friendliest people we know.)
    resources: {
      ...state.resources,
      currency: state.resources.currency + due.length * CARAVAN.coins,
      knowledge: state.resources.knowledge + due.length * CARAVAN.knowledge,
    },
    log: [
      `A caravan came back from ${kingdomName(state, caravanPartner(state) ?? "steppe")} with silver and new ideas (+${CARAVAN.coins} coins, +${CARAVAN.knowledge} Knowledge).`,
      ...state.log,
    ].slice(0, 30),
  };
  const roll = mulberry32(state.seed + state.tick * 47)();
  next = maybeOutbreak(next, isCalm(next) ? 0 : CARAVAN.sickness, roll, "The caravan brought it back from the steppe.");
  return next;
}

// The final battle: hold and the story ends well; fall and the village is taken.
// `fought` is the battle the player commanded; without it, defense against attack decides.
function resolveLegion(state: GameState, fought?: { won: boolean; lost: number; theirsLost: number; note: string }) {
  const raid = state.raid!;
  const defense = defenseStrength(state);
  const size = raid.legion ?? Math.round(raid.strength / 2);
  const won = fought ? fought.won : defense >= raid.strength;
  const lostWarriors = fought
    ? Math.min(state.soldiers, fought.lost)
    : won
      ? Math.min(state.soldiers, Math.ceil(state.soldiers / 3))
      : state.soldiers;
  const battle = {
    tick: state.tick,
    tile: raid.meetTile ?? raid.targetTile,
    fromTile: raid.fromTile,
    warriors: state.soldiers,
    raiders: size,
    warriorsLost: lostWarriors,
    raidersLost: fought ? Math.min(size, fought.theirsLost) : won ? Math.max(1, Math.ceil(size * 0.6)) : Math.floor(defense / 4),
    won,
    roman: true,
  };
  const counted = bumpStats(state, (st) => {
    if (won) st.raidsWon += 1;
    else st.raidsLost += 1;
    st.deaths.battle += lostWarriors;
  });
  const after: GameState = {
    ...counted,
    raid: null,
    legion: null,
    legionDone: true,
    battle,
    soldiers: state.soldiers - lostWarriors,
  };
  if (won) {
    // The Ancient era goes on: next comes Coinage, a bigger town and the Classical
    // era, with the "left behind" clock running from now. Raids start again.
    return {
      ...after,
      legionBeatenTick: state.tick,
      legionBeatenYear: state.year,
      nextRaidTick: state.tick + Math.round(RAID_GAP.base * gapFactor(state)),
      log: [
        `${fought?.note ?? ""}The Roman legion is beaten! ${state.nation ?? "Your people"} stand free. Next: learn Coinage and grow to ${CLASSICAL_POPULATION} people to enter the Classical era.`,
        ...state.log,
      ].slice(0, 30),
    };
  }
  const lost: GameState = {
    ...after,
    phase: "gameover",
    lostTo: "conquest",
    log: [`${fought?.note ?? ""}The legion broke through. The village has fallen.`, ...state.log].slice(0, 30),
  };
  return { ...lost, debrief: makeDebrief(lost, "loss") };
}

// Where a picked-up person lands decides what happens to them. The 3D scene uses
// this too, so what you see matches the rules.
export type DropOutcome = "land" | "help" | "relight" | "fire" | "shallow" | "deep" | "fog" | "mountain";

export function dropOutcome(state: GameState, tile: Tile | null | undefined): DropOutcome {
  if (!tile || tile.terrain === "deep") return "deep";
  // A river is a cold dunk too.
  if (tile.terrain === "shallow" || tile.terrain === "river") return "shallow";
  if (!tile.revealed) return "fog";
  if (tile.building === "campfire") return isLit(state, tile) ? "fire" : "relight";
  if (tile.terrain === "mountain") return "mountain";
  if (tile.building && BUILDINGS_BY_ID[tile.building]?.produces) return "help";
  return "land";
}

function personName(state: GameState, salt: number) {
  return PEOPLE_NAMES[Math.floor(mulberry32(state.seed + state.tick * 13 + salt)() * PEOPLE_NAMES.length)];
}

// A death by the player's hand: the whole tribe grieves (see GRIEF).
const SHAKEN = `The tribe is shaken (−${GRIEF.happiness} happiness, fading over ${Math.round(secs(GRIEF.ticks) / 60)} minutes).`;
function grieve(state: GameState): GameState {
  return { ...state, grief: Math.min(GRIEF.max, (state.grief ?? 0) + GRIEF.happiness) };
}

// What the rebels want for going home: coins and food for each of them.
export function rebelDemands(state: GameState): Partial<Resources> {
  const n = state.rebellion?.rebels ?? 0;
  return { currency: REBELLION.demand.currency * n, food: REBELLION.demand.food * n };
}

// The chance our warriors put a rebellion down (their strength against ours).
export function crushOdds(state: GameState) {
  const ours = defenseStrength(state);
  const theirs = (state.rebellion?.rebels ?? 0) * REBELLION.strength;
  return ours <= 0 ? 0 : ours / (ours + theirs);
}

function endRebellion(state: GameState, line: string): GameState {
  return { ...state, rebellion: null, rebellionCalm: state.tick + REBELLION.cooldown, log: [line, ...state.log].slice(0, 30) };
}

// Unhappy people in the Middle Ages may rise up: unrest brews, then rebels
// take up arms, and left alone they sack the stores and leave.
function updateRebellion(state: GameState): GameState {
  const r = state.rebellion;
  if (!r) {
    if (state.era < REBELLION.era || state.meters.happiness >= REBELLION.mood || isCalm(state)) return state;
    if (state.tick < (state.rebellionCalm ?? 0) || !quietEnough(state) || state.raid || state.legion) return state;
    return {
      ...state,
      lastBigTick: state.tick,
      rebellion: { stage: "brewing", riseTick: state.tick + REBELLION.warnTicks, rebels: 0, tile: state.startTile, sackTick: 0 },
      log: [`Unrest in the streets! If happiness stays under ${REBELLION.mood}, people will rise up in ${secs(REBELLION.warnTicks)} s.`, ...state.log].slice(0, 30),
    };
  }
  if (r.stage === "brewing") {
    if (state.meters.happiness >= REBELLION.mood) return { ...endRebellion(state, "The unrest has died down: people are happier again."), rebellionCalm: state.tick + REBELLION.cooldown / 2 };
    if (state.tick < r.riseTick) return state;
    const pop = Math.floor(state.population);
    const rebels = Math.min(pop - 1, Math.max(REBELLION.min, Math.round(pop * REBELLION.share)));
    if (rebels < 1) return endRebellion(state, "The unrest has died down.");
    const home = state.tiles[state.startTile];
    // They gather at a building near the middle of the town.
    const spot =
      state.tiles
        .filter((t) => t.building && t.island === home.island && t.building !== "warcamp")
        .sort((a, b) => hexDistance(a, home) - hexDistance(b, home))[1] ?? home;
    return {
      ...state,
      population: state.population - rebels,
      rebellion: { stage: "risen", riseTick: r.riseTick, rebels, tile: spot.id, sackTick: state.tick + REBELLION.sackTicks },
      log: [`Rebellion! ${rebels} of our people have taken up arms. Crush them, or meet their demands.`, ...state.log].slice(0, 30),
    };
  }
  if (state.tick < r.sackTick) return state;
  const sacked = {
    ...state.resources,
    food: state.resources.food * (1 - REBELLION.sack),
    currency: state.resources.currency * (1 - REBELLION.sack),
  };
  return endRebellion({ ...state, resources: sacked }, `The rebels sacked the stores (${Math.round(REBELLION.sack * 100)}% of our food and coins) and left for good.`);
}

// Scouts back from a trip: the land around where they went is mapped.
function scoutsReturn(state: GameState, tileId: number): GameState {
  const tiles = state.tiles.map((t) => ({ ...t }));
  revealAround(tiles, tiles[tileId], state.culture === "mariners" ? 5 : 4);
  // A trip that maps a lot of new land teaches more than a short one.
  const newLand = tiles.filter((t, i) => t.revealed && !state.tiles[i].revealed && isLand(t.terrain)).length;
  // Only the first few trips teach much: after that the land nearby is known.
  const learned = state.scoutsSent >= SCOUT_KNOWLEDGE.trips ? 0 : newLand >= SCOUT_KNOWLEDGE.bigTrip ? 2 : 1;
  // From the far shore, scouts may spot land across the water.
  const back = (s: GameState) => hearRumours(s, tiles[tileId], 40, "The scouts");
  return back({
    ...state,
    tiles,
    scouting: undefined,
    scoutsSent: state.scoutsSent + 1,
    resources: { ...state.resources, knowledge: state.resources.knowledge + learned },
    log: [`The scouts are back: they mapped ${newLand} tiles of new land${learned ? ` (+${learned} Knowledge)` : ""}.`, ...state.log].slice(0, 30),
  });
}
// Scouts, canoes and ships map the way as they go: the tiles either side of
// their path out (a tile or so wide) come out of the fog as they pass, so you
// can follow them across the map. Only the way out: coming back, they retrace it.
const WAY_WIDE = 1.45; // tile spacing is about 1.73: a tile either side
function mapTheWay(state: GameState): GameState {
  const trips: { from: Tile; to: Tile; frac: number }[] = [];
  const out = (start: number, back: number) => Math.min(1, (2 * (state.tick - start)) / Math.max(1, back - start));
  const s = state.scouting;
  if (s && s.start !== undefined && state.tiles[s.tile]) trips.push({ from: state.tiles[s.from ?? state.startTile], to: state.tiles[s.tile], frac: out(s.start, s.back) });
  for (const c of state.canoes ?? [])
    if (c.tile !== undefined && state.tiles[c.tile]) trips.push({ from: state.tiles[c.dock ?? state.startTile] ?? state.tiles[state.startTile], to: state.tiles[c.tile], frac: out(c.start, c.back) });
  for (const sh of state.ships ?? [])
    if (sh.tile !== undefined && state.tiles[sh.tile]) trips.push({ from: state.tiles[state.startTile], to: state.tiles[sh.tile], frac: out(sh.start, sh.back) });
  if (!trips.length) return state;
  let changed = false;
  const tiles = state.tiles.map((t) => {
    if (t.revealed) return t;
    for (const { from, to, frac } of trips) {
      // How far this tile is from the stretch travelled so far.
      const ex = (to.x - from.x) * frac;
      const ez = (to.z - from.z) * frac;
      const len = ex * ex + ez * ez;
      const k = len ? Math.max(0, Math.min(1, ((t.x - from.x) * ex + (t.z - from.z) * ez) / len)) : 0;
      if (Math.hypot(t.x - (from.x + ex * k), t.z - (from.z + ez * k)) <= WAY_WIDE) {
        changed = true;
        return { ...t, revealed: true };
      }
    }
    return t;
  });
  return changed ? { ...state, tiles } : state;
}

const returnScouts = (state: GameState) => (state.scouting && state.tick >= state.scouting.back ? scoutsReturn(state, state.scouting.tile) : state);

function dropPerson(state: GameState, tileId: number | null): GameState {
  if (state.phase !== "playing" || state.tutorialStep < TUTORIAL.length) return state;
  const tile = tileId === null ? null : state.tiles[tileId];
  const outcome = dropOutcome(state, tile);
  const name = personName(state, (tileId ?? 0) + state.log.length);
  const say = (line: string) => [line, ...state.log].slice(0, 30);
  const lose = (s: GameState, cause: "fire" | "accident") =>
    bumpStats({ ...s, population: Math.max(1, s.population - 1) }, (st) => {
      st.deaths[cause] = (st.deaths[cause] ?? 0) + 1;
    });
  switch (outcome) {
    case "fire":
      return withMeters(grieve(lose({ ...state, log: say(`${name} was dropped into the fire and didn't come out. ${SHAKEN}`) }, "fire")));
    case "deep":
      return withMeters(grieve(lose({ ...state, log: say(`${name} was dropped into the sea and swept away. ${SHAKEN}`) }, "accident")));
    case "fog":
      return withMeters({
        ...state,
        population: Math.max(1, state.population - 1),
        inFog: [...(state.inFog ?? []), { name, back: state.tick + DROP.fogTicks }],
        log: say(`${name} wandered off into the unknown...`),
      });
    case "shallow":
      return withMeters({
        ...state,
        sick: (state.sick ?? 0) + 1,
        log: say(tile?.terrain === "river" ? `${name} fell in the river and caught a cold.` : `${name} got soaked in the sea and caught a cold.`),
      });
    case "mountain":
      return withMeters({ ...state, sick: (state.sick ?? 0) + 1, log: say(`${name} tumbled down the mountain. Bruised, but alive.`) });
    case "relight":
      return withMeters({ ...state, fires: { ...state.fires, [tile!.id]: burnTicks(state) }, log: say(`${name} blew on the cold embers and the fire caught!`) });
    case "help":
      return withMeters({
        ...state,
        helpers: { ...state.helpers, [tile!.id]: state.tick + DROP.helpTicks },
        log: say(`${name} pitches in at the ${BUILDINGS_BY_ID[tile!.building!].name} (+${DROP.helpBoost * 100}% for ${secs(DROP.helpTicks)} s).`),
      });
    default:
      return state;
  }
}

// People who wandered into the fog come back (or don't).
function returnFromFog(state: GameState): GameState {
  const due = (state.inFog ?? []).filter((p) => state.tick >= p.back);
  if (!due.length) return state;
  let next: GameState = { ...state, inFog: (state.inFog ?? []).filter((p) => state.tick < p.back) };
  for (const p of due) {
    const rand = mulberry32(state.seed + p.back * 17);
    if (rand() < DROP.fogLuck) {
      const tiles = next.tiles.map((t) => ({ ...t }));
      const home = tiles[next.startTile];
      const unknown = tiles
        .filter((t) => !t.revealed && isLand(t.terrain))
        .sort((a, b) => hexDistance(a, home) - hexDistance(b, home))[0];
      if (unknown) revealAround(tiles, unknown, DROP.fogReveal);
      next = {
        ...next,
        tiles,
        population: next.population + 1,
        log: [`${p.name} came back from the fog with news of new land!`, ...next.log].slice(0, 30),
      };
    } else {
      next = bumpStats({ ...next, log: [`${p.name} never came back from the fog.`, ...next.log].slice(0, 30) }, (st) => {
        st.deaths.accident = (st.deaths.accident ?? 0) + 1;
      });
    }
  }
  return next;
}

// Buildings a fire raid could set alight (not fires, pens of stone or the camp).
// Buildings raiders could set alight (behind the walls or not).
function burnableAll(state: GameState): Tile[] {
  return state.tiles.filter((t) => t.building && !["campfire", "warcamp", "quarry", "walls", "watchfire"].includes(t.building));
}

// Behind the walls: within WALLS.reach of a Stone Wall.
export function behindWalls(state: GameState, tile: Tile) {
  return state.tiles.some((w) => w.building === "walls" && hexDistance(w, tile) <= WALLS.reach);
}

// What raiders can burn: only what stands outside the walls.
function burnable(state: GameState): Tile[] {
  return burnableAll(state).filter((t) => !behindWalls(state, t));
}

// The share of the town behind walls (0–1): that much of the stores is guarded.
export function walledShare(state: GameState) {
  const all = burnableAll(state);
  return all.length ? all.filter((t) => behindWalls(state, t)).length / all.length : 0;
}

// What raiders take: a share of food and wood, and for a fire raid one building
// (the one nearest where they landed).
function plunder(state: GameState, raid: Raid, share: { food: number; wood: number }): Partial<GameState> {
  // General mode: the town is the King's to keep; raiders take from the war chest.
  if (state.mode === "general") return { resources: { ...state.resources, currency: state.resources.currency * (1 - GENERAL.plunder) } };
  // Walls keep raiders out of the stores behind them.
  const guard = 1 - walledShare(state) * WALLS.shield;
  const resources = {
    ...state.resources,
    food: state.resources.food * (1 - share.food * guard),
    wood: state.resources.wood * (1 - share.wood * guard),
  };
  if (!RAID_KINDS[raid.kind ?? "party"].burns) return { resources };
  const from = state.tiles[raid.fromTile];
  const target = burnable(state).sort((a, b) => hexDistance(a, from) - hexDistance(b, from))[0];
  if (!target) return { resources };
  return { resources, tiles: state.tiles.map((t) => (t.id === target.id ? { ...t, building: null, scorch: 1 } : t)) };
}

function plunderText(state: GameState, raid: Raid): string {
  if (state.mode === "general") return `The raiders broke into the army's stores and took ${Math.round(state.resources.currency * GENERAL.plunder)} ${coinName(state)} from the war chest.`;
  const kind = raid.kind ?? "party";
  const from = state.tiles[raid.fromTile];
  const burnt = RAID_KINDS[kind].burns ? burnable(state).sort((a, b) => hexDistance(a, from) - hexDistance(b, from))[0] : null;
  const what = burnt ? ` They set fire to a ${BUILDINGS_BY_ID[burnt.building!].name}.` : "";
  if (kind === "band") return `The raiders made off with our wood.${what}`;
  if (kind === "fire") return `Raiders ran through the village with torches!${what}`;
  return `Raiders plundered the village! Food and wood stolen.${what}`;
}

// Everyone hid in the houses: nobody dies, but the raiders take what they find.
function raidHide(state: GameState, raid: Raid): GameState {
  return {
    ...state,
    ...plunder(state, raid, RAID_KINDS[raid.kind ?? "party"].hide),
    raid: null,
    modifiers: { ...state.modifiers, happiness: state.modifiers.happiness - RAID_RESPONSE.hideMood },
    log: [hideText(state, raid), ...state.log].slice(0, 30),
  };
}

function hideText(state: GameState, raid: Raid): string {
  if (state.mode === "general") return `The army stayed behind the walls. The raiders took ${Math.round(state.resources.currency * GENERAL.plunder)} ${coinName(state)} from the war chest and left.`;
  const kind = raid.kind ?? "party";
  if (RAID_KINDS[kind].burns) {
    const from = state.tiles[raid.fromTile];
    const burnt = burnable(state).sort((a, b) => hexDistance(a, from) - hexDistance(b, from))[0];
    return burnt
      ? `We hid in the houses. Nobody was hurt, but the raiders burned a ${BUILDINGS_BY_ID[burnt.building!].name}.`
      : "We hid in the houses. The raiders found nothing to burn and left.";
  }
  return kind === "band"
    ? "We hid in the houses. Nobody was hurt, but they took some of our wood."
    : "We hid in the houses. Nobody was hurt, but they took some food and wood.";
}

// The price of buying the raiders off.
export function tributeCost(raid: Raid) {
  return raid.strength * RAID_RESPONSE.tributePerRaider;
}

// The same tribute paid in shells or coins.
export function tributeCoins(raid: Raid) {
  return raid.strength * RAID_RESPONSE.coinsPerRaider;
}

// What one lot of shells or coins buys from the traders right now.
export function tradeOffer(state: GameState, get: "food" | "wood" | "stone") {
  return Math.max(1, Math.round(TRADE[get] / (state.tradePrice ?? 1)));
}

// Selling: how much of a good the traders want, and the coins they pay for it.
export function sellOffer(state: GameState, give: "food" | "wood" | "stone") {
  return { amount: SELL[give], coins: Math.max(1, Math.round(TRADE.lot * (state.sellPrice ?? 1))) };
}

// How a fight with raiders goes with the warriors we have now: the result
// once it is decided, and, while it is on, what the 3D scene plays out (so the
// fight starts the moment the two sides meet; training a warrior mid-fight
// still changes the outcome).
function raidBattle(state: GameState, raid: Raid): Battle {
  const won = defenseStrength(state) >= raid.strength * (raid.kingdom ? foeArms(state) : 1);
  return {
    tick: state.tick,
    start: raid.fightStart ?? state.tick,
    tile: raid.meetTile ?? raid.targetTile,
    fromTile: raid.fromTile,
    warriors: state.soldiers,
    raiders: raid.strength,
    warriorsLost: won ? Math.min(state.soldiers, Math.floor(raid.strength / 3)) : Math.min(state.soldiers, raid.strength),
    raidersLost: won
      ? Math.min(raid.strength, Math.max(1, Math.ceil(raid.strength * 0.6)))
      : Math.min(raid.strength - 1, Math.floor(defenseStrength(state) / 2)),
    won,
    rival: raid.rival,
  };
}

// The fight to show in 3D: the one going on, or the last one for a few
// seconds after it is decided (the losers running off).
export function shownBattle(state: GameState): Battle | null {
  const raid = state.raid;
  if (raid && !raid.roman && raid.fightStart !== undefined && raid.response !== "command") return { ...raidBattle(state, raid), live: true };
  const b = state.battle;
  return b && state.tick - b.tick < 4 ? b : null;
}

// What beaten raiders leave behind.
export function raidSpoils(raid: Raid): Partial<Resources> {
  const per = SPOILS[raid.kind ?? "party"];
  return Object.fromEntries(Object.entries(per).map(([r, v]) => [r, Math.round((v ?? 0) * raid.strength)])) as Partial<Resources>;
}

function gain(resources: Resources, add: Partial<Resources>): Resources {
  return Object.fromEntries(Object.entries(resources).map(([r, v]) => [r, v + (add[r as keyof Resources] ?? 0)])) as unknown as Resources;
}

// "12 food, 8 wood and 6 shells".
export function amountText(state: GameState, amounts: Partial<Resources>) {
  const parts = Object.entries(amounts)
    .filter(([, v]) => v)
    .map(([r, v]) => `${v} ${r === "currency" ? ERAS[state.era].currency.toLowerCase() : r}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : (parts[0] ?? "nothing");
}

// Striking back: every warrior goes (those with spears too), and how hard they
// hit the raiders' camp.
export function strikeParty(state: GameState) {
  const sent = state.soldiers;
  const spears = spearmenOf(state);
  return { sent, spears, power: Math.round((sent - spears + spears * SPEARMAN_STRENGTH) * armsFactor(state)) };
}

export function strikeError(state: GameState): string | null {
  const offer = state.strikeOffer;
  if (!offer || state.tick > offer.until) return "The raiders are long gone.";
  if (state.raid || state.strike) return "Not now.";
  if (state.soldiers < STRIKE.minWarriors) return `Needs at least ${STRIKE.minWarriors} warriors.`;
  return null;
}

// The offer runs out; and the warriors who struck back come home: how it went.
function updateStrike(state: GameState): GameState {
  let next = state;
  if (next.strikeOffer && next.tick > next.strikeOffer.until) next = { ...next, strikeOffer: null };
  const strike = next.strike;
  if (!strike || next.tick < strike.back) return next;
  const luck = 0.75 + mulberry32(next.seed + strike.start * 53)() * 0.5;
  const power = (strike.sent - strike.spears + strike.spears * SPEARMAN_STRENGTH) * armsFactor(next);
  const camp = strike.strength * STRIKE.camp;
  const won = power * luck >= camp;
  const fell = Math.min(strike.sent, Math.max(won ? 0 : 1, Math.round(strike.sent * (won ? STRIKE.losses.won : STRIKE.losses.lost))));
  const home = strike.sent - fell;
  const spearsHome = Math.min(strike.spears, home);
  const loot: Partial<Resources> = won
    ? Object.fromEntries(Object.entries(STRIKE.loot).map(([r, v]) => [r, Math.round(v * strike.strength)]))
    : {};
  const counted = bumpStats(next, (st) => {
    if (won) st.raidsWon += 1;
    st.deaths.battle += fell;
  });
  return withMeters({
    ...counted,
    strike: null,
    soldiers: next.soldiers + home,
    spearmen: spearmenOf(next) + spearsHome,
    resources: gain(next.resources, loot),
    nextRaidTick: next.nextRaidTick + (won ? STRIKE.peace : -STRIKE.angry),
    modifiers: { ...next.modifiers, happiness: next.modifiers.happiness + (won ? STRIKE.happiness : -STRIKE.sadness) },
    log: [
      won
        ? `Our warriors burned the raiders' camp and came home with ${amountText(next, loot)}!${fell ? ` ${fell} fell.` : " All came home."} The raiders will keep away a good while.`
        : `The raiders' camp held: ${fell} of our ${strike.sent} warriors fell. The rest made it home, and the raiders will be back sooner, angry.`,
      ...next.log,
    ].slice(0, 30),
  });
}

// The village held: `losses` warriors fell (`spears` of them spearmen).
// What the raiders left behind, and (raiders from the sea) a chance to strike back.
function raidWon(state: GameState, raid: Raid, losses: number, spears: number, showFight: boolean, how = "", taken?: number): GameState {
  const won = bumpStats(state, (st) => {
    st.raidsWon += 1;
    st.deaths.battle += losses;
  });
  const spoils = raidSpoils(raid);
  const soldiers = state.soldiers - losses;
  // No striking back while the Roman legion is on its way: its scouts have no camp
  // to burn, and the warriors must be home when it lands.
  const offer = !raid.kingdom && !raid.rival && !state.legion && state.era <= 2 && soldiers >= STRIKE.minWarriors;
  const next: GameState = {
    ...won,
    raid: null,
    battle: showFight ? { ...raidBattle(state, raid), spoils } : null,
    soldiers,
    spearmen: Math.min(soldiers, Math.max(0, spearmenOf(state) - spears)),
    resources: gain(state.resources, spoils),
    strikeOffer: offer ? { until: state.tick + STRIKE.offerTicks, strength: raid.strength, fromTile: raid.fromTile } : null,
    kingdoms: raid.kingdom ? changeMood(state, { [raid.kingdom]: DIPLOMACY.raidWonMood }).kingdoms : state.kingdoms,
    modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + 6 },
    log: [`${how}Raiders driven off!${losses ? ` ${losses} warrior${losses > 1 ? "s" : ""} fell.` : ""} They left behind ${amountText(state, spoils)}.`, ...state.log].slice(0, 30),
  };
  const caught = taken ?? Math.round(raid.strength * POWS.caught * (0.7 + mulberry32(state.seed + raid.startTick * 37)() * 0.6));
  const heard = crownBeaten(generalHears(next, "defended"), raid);
  return raid.rival ? next : takePrisoners(heard, caught, raid.kingdom, raid.kingdom ? kingdomName(state, raid.kingdom) : "raiders");
}

// A won fight where their leader fell or was caught: his purse and fine arms.
function captainSpoils(state: GameState, result: { won: boolean; captainDown?: boolean }, setup: BattleSetup): GameState {
  if (!result.won || !result.captainDown || !setup.captain) return state;
  const coins = 20 + state.era * 20;
  return {
    ...state,
    resources: { ...state.resources, currency: state.resources.currency + coins },
    log: [`Their ${setup.captain} is down: his purse and fine arms are ours (+${coins} ${ERAS[state.era].currency.toLowerCase()}).`, ...state.log].slice(0, 30),
  };
}

// Prisoners of war (Medieval on): those caught after a fight we won.
export function powsOn(state: GameState) {
  return state.era >= POWS.era && !state.mp;
}
// Prisoners from a won fight: the broken ones still on the field, some of the
// wounded among the fallen, and a few of those who ran, as many as they stand for.
export function caughtIn(result: { theirsTaken: number; theirsFell: number; theirsFled: number }, scale: number) {
  return Math.round((result.theirsTaken + result.theirsFell * 0.3 + Math.max(0, result.theirsFled - result.theirsTaken) * 0.2) * scale);
}
function takePrisoners(state: GameState, count: number, kingdom: KingdomId | undefined, from: string): GameState {
  if (!powsOn(state) || count <= 0) return state;
  const held = state.pows && !state.pows.workUntil ? state.pows : null;
  // More from the same people join those held; from someone else, a new lot.
  const same = held && held.kingdom === kingdom;
  const pows = { count: (same ? held.count : 0) + count, kingdom, from, at: state.tick };
  return {
    ...state,
    pows: held && !same ? { ...pows, count: held.count + count, kingdom: undefined, from: "several enemies" } : pows,
    log: [`We took ${count} prisoner${count === 1 ? "" : "s"}. Decide what to do with them: they eat while we hold them.`, ...state.log].slice(0, 30),
  };
}
// What a ransom brings (only a kingdom pays to have its people back).
export function powRansom(state: GameState) {
  const p = state.pows;
  if (!p?.kingdom || p.workUntil) return 0;
  return p.count * POWS.ransom[Math.min(state.era, POWS.ransom.length - 1)];
}
// Held prisoners eat; put to work they make wood and stone, now and then one
// slips away, and when their time is done they go home.
function updatePows(state: GameState): GameState {
  const p = state.pows;
  if (!p) return state;
  if (!p.workUntil) {
    const food = p.count * POWS.upkeep;
    if (state.resources.food >= food) return { ...state, resources: { ...state.resources, food: state.resources.food - food } };
    // Nothing left to feed them: they have to be let go.
    return { ...state, pows: null, log: [`We had no food for the prisoners, so we let them go.`, ...state.log].slice(0, 30) };
  }
  if (state.tick >= p.workUntil) return { ...state, pows: null, log: [`The prisoners' work is done, and they have been sent home.`, ...state.log].slice(0, 30) };
  const run = mulberry32(state.seed + state.tick * 41)() < POWS.escape * p.count ? 1 : 0;
  const made = { wood: p.count * POWS.work.wood, stone: p.count * POWS.work.stone };
  const count = p.count - run;
  return {
    ...state,
    resources: gain(state.resources, made),
    pows: count > 0 ? { ...p, count } : null,
    log: run ? [`A prisoner slipped away in the night.`, ...state.log].slice(0, 30) : state.log,
  };
}

// The raiders broke through: `losses` warriors fell (`spears` of them
// spearmen), and they take what they came for.
function raidLost(state: GameState, raid: Raid, losses: number, spears: number, showFight: boolean, how = ""): GameState {
  const lost = bumpStats(state, (st) => {
    st.raidsLost += 1;
    st.deaths.battle += losses;
  });
  const soldiers = Math.max(0, state.soldiers - losses);
  return {
    ...generalHears(lost, "defendLost"),
    raid: null,
    battle: showFight ? raidBattle(state, raid) : null,
    soldiers,
    spearmen: Math.min(soldiers, Math.max(0, spearmenOf(state) - spears)),
    ...plunder(state, raid, RAID_KINDS[raid.kind ?? "party"].steal),
    modifiers: { ...state.modifiers, happiness: state.modifiers.happiness - 12 },
    log: [how + plunderText(state, raid), ...state.log].slice(0, 30),
  };
}

// A commanded battle: who can take the field (all the warriors, the chief,
// a palisade piece for every wall section, a tower for every watch tower and
// castle), and how tough each figure is (arms; a big army fights as fewer,
// tougher figures).
export function battleRoster(state: GameState): { roster: Roster; usBoost: number; scale: number } {
  const counts = countBuildings(state);
  const spears = spearmenOf(state);
  const scale = Math.max(1, (state.soldiers + mercsOf(state)) / (MAX_FIGHTERS - 1));
  const roster: Roster = {
    warrior: Math.round(plainWarriors(state) / scale),
    spearman: Math.round(spears / scale),
    archer: Math.round(archersOf(state) / scale),
    rider: Math.round(ridersOf(state) / scale),
    merc: Math.round(mercsOf(state) / scale),
    chief: 1,
    palisade: Math.min(12, (counts.walls ?? 0) * 3),
    tower: Math.min(4, (counts.watchfire ?? 0) + (counts.castle ?? 0) * 2),
    engine: fieldGuns(state),
  };
  return { roster, usBoost: armsFactor(state) * scale, scale };
}

// A drilled, well-armed General's army breaks less easily.
// How long our warriors rest after an attack before the next (ticks left).
// In General mode war is the whole game, so they are back on their feet
// sooner (a little slower on harder difficulty).
const GENERAL_REST: Record<string, number> = { first: 30, easy: 40, normal: 55, hard: 75 };
export function recoveringFor(state: GameState) {
  const wait = state.mode === "general" ? (GENERAL_REST[state.difficulty] ?? 55) : KINGDOM_RAID.wait;
  return Math.max(0, Math.ceil((state.raidedTick ?? -Infinity) + wait - state.tick));
}

// In General mode more of theirs always pour in partway through a battle,
// and on hard a second wave from the other side too.
const moreWaves = (state: GameState) => (state.mode === "general" ? (state.difficulty === "hard" ? 2 : 1) : 0);
const ourNerve = (state: GameState) => (generalNerve(state) < 1 ? { us: generalNerve(state) } : undefined);

// Commanding is possible against raiders, armies and the Roman legion (not a
// rival player's raid: multiplayer keeps its own clock, so there the legion is
// settled by defense against attack).
export function canCommand(state: GameState, raid: Raid | null = state.raid) {
  return !!raid && !raid.rival && !state.mp;
}

// The battle the player commands: the army where they put it (only what they
// have, only on our side of the field), the raiders as they line up.
export function commandSetup(state: GameState, raid: Raid, placements: Placed[]): BattleSetup {
  const { roster, usBoost } = battleRoster(state);
  const left: Roster = { ...roster };
  const ours: Placed[] = [];
  const seed = state.seed + raid.startTick * 13;
  const biome = battleBiome(state, raid);
  const field = fieldOf(seed, biome);
  for (const p of placements) {
    if (!left[p.kind] || !inOurZone(p.x, p.z, field)) continue;
    left[p.kind] = (left[p.kind] ?? 0) - 1;
    ours.push({ kind: p.kind, x: p.x, z: p.z });
  }
  // The legion fights like an army: in ranks, with its strongest at the front.
  const kind = raid.kingdom || raid.roman ? "army" : (raid.kind ?? "party");
  const smart = state.mode === "general";
  const lined = enemyLineup(raid.strength, kind, seed, state.era, biome, smart ? { force: counterPlan(ours) } : {});
  const { themBoost, tactic } = lined;
  // A kingdom's landing army brings its guns once it has them.
  const theirs = raid.kingdom ? [...lined.theirs, ...enemyEngines(foeEngines(state, true), seed, biome)] : lined.theirs;
  const arms = state.mode === "general" ? { us: ourArms(state), them: foeKit(state) } : undefined;
  const waves = planWaves({ seed, era: state.era, theirs, big: kind === "army" || raid.strength >= 10, ally: allyName(state, raid.kingdom), more: moreWaves(state) });
  // Roman soldiers are drilled: better arms, and they hold their nerve where
  // raiders break and run.
  if (raid.roman) return { seed, ours, theirs, usBoost, themBoost: themBoost * 1.2, tactic, biome, discipline: { ...ourNerve(state), them: 0.6 }, waves, captain: "centurion", smart };
  return { seed, ours, theirs, usBoost, themBoost: themBoost * foeField(state, true), tactic, biome, waves, captain: captainTitle(state.era), discipline: ourNerve(state), smart, arms };
}

// What their leader in a battle is called, by era.
function captainTitle(era: number) {
  return ["warlord", "warlord", "war chief", "knight-captain", "colonel", "commander"][Math.min(5, Math.max(0, era))];
}

// A kingdom with a treaty with us (not the one we're fighting) that may send
// help to a battle.
function allyName(state: GameState, not?: KingdomId | null): string | undefined {
  const k = Object.entries(state.kingdoms ?? {}).find(([id, k]) => k.treaty && !k.conquered && id !== not);
  return k ? `Warriors of ${kingdomName(state, k[0] as KingdomId)}` : undefined;
}

// The ground a battle is fought on: what the land is like where our warriors
// meet the raiders (a river nearby, forest, hills, marsh, open shore...).
export function battleBiome(state: GameState, raid: Raid): Biome {
  const at = state.tiles[raid.meetTile ?? raid.targetTile];
  if (!at) return "grass";
  const near = state.tiles.filter((t) => hexDistance(t, at) <= 2);
  const count = (...terrains: string[]) => near.filter((t) => terrains.includes(t.terrain)).length;
  if (at.terrain === "river" || count("river") >= 2) return "river";
  if (at.terrain === "marsh" || count("marsh") >= 3) return "marsh";
  if (at.terrain === "forest" || count("forest") >= 5) return "forest";
  if (count("mountain") >= 2) return "rocky";
  if (at.terrain === "hills" || count("hills", "mountain") >= 3) return "hills";
  if (at.terrain === "beach" || at.terrain === "steppe" || count("beach", "shallow", "deep") >= 6) return "open";
  return "grass";
}

// The game waits while the player commands a battle.
export function commanding(state: GameState) {
  return state.raid?.response === "command" && state.raid.fightStart !== undefined;
}

function updateRaids(state: GameState): GameState {
  const { raid } = state;
  if (raid?.roman) {
    if (state.tick < raid.arriveTick) return state;
    // They are here: you command the battle against them (where you can). Left
    // to the warriors, or where you can't command, defense against attack decides.
    if (raid.fightStart === undefined && canCommand(state, raid)) return { ...state, raid: { ...raid, response: "command", fightStart: state.tick } };
    if (raid.response === "command") return state;
    return resolveLegion(state);
  }
  if (raid && state.tick >= raid.arriveTick) {
    // They are here. Hiding or tribute was settled when chosen; otherwise we fight,
    // and the fight takes a few seconds (training a warrior can still tip it).
    if (raid.response === "hide") return raidHide(state, raid);
    if (raid.fightStart === undefined) {
      // Not answered by the time they land: you command the battle (where
      // you can), as if you'd chosen to.
      const commanded = raid.response === "command" || (!raid.response && canCommand(state, raid));
      return { ...state, raid: { ...raid, response: commanded ? "command" : "fight", fightStart: state.tick } };
    }
    // Commanded: the battle screen is up, and plays out what the player sets.
    if (raid.response === "command") return state;
    if (state.tick < raid.fightStart + RAID_RESPONSE.fightTicks) return state;
    const defense = defenseStrength(state);
    if (defense >= raid.strength * (raid.kingdom ? foeArms(state) : 1)) return slew(raidWon(state, raid, Math.min(state.soldiers, Math.floor(raid.strength / 3)), 0, true), raid.strength * 0.45);
    // The line broke: the mercenaries run for it too.
    return slew(raidLost({ ...state, mercs: null }, raid, Math.min(state.soldiers, raid.strength), 0, true), raid.strength * 0.15);
  }

  if (!raid && state.tick >= state.nextRaidTick && quietEnough(state) && !firstStoneAge(state)) {
    const rand = mulberry32(state.seed + state.tick * 31);
    // In the Middle Ages, only a hostile kingdom sends an army; at peace, nobody
    // comes. A kingdom we raided comes for revenge, hostile or not by now.
    const revenge = state.revenge && state.tick >= state.revenge.tick && !state.kingdoms?.[state.revenge.kingdom]?.conquered ? state.revenge.kingdom : undefined;
    // In an endless world, a hostile people we know may come in any era (about
    // half the raids, before the Middle Ages; the rest are raiders from the fog).
    const known = state.world && state.era < 3 && rand() < 0.5 ? hostileKingdoms(state) : [];
    // Under the Council's Peace at Sea, members don't raid us.
    const shielded = (k: KingdomId) => councilBound(state) && lawInForce(state, "peace") && councilMembers(state).includes(k);
    const enemies = (revenge ? [revenge] : state.era >= 3 ? hostileKingdoms(state) : known).filter((k) => !shielded(k));
    if (state.era >= 3 && !enemies.length) return { ...state, nextRaidTick: state.tick + 60 };
    const from_ = enemies.length ? enemies[Math.floor(rand() * enemies.length)] : undefined;
    const home = state.tiles[state.startTile];
    const shores = state.tiles.filter((t) => {
      if (t.terrain !== "shallow") return false;
      const d = hexDistance(t, home);
      return d >= 7 && d <= 11;
    });
    if (shores.length === 0) return { ...state, nextRaidTick: state.tick + 60 };
    // A kingdom's army lands on the shore that faces its island.
    const isle = from_ ? kingdomInfo(state, from_).isle : null;
    const landing = isle
      ? [...shores].sort((a, b) => Math.hypot(a.x - isle.x, a.z - isle.z) - Math.hypot(b.x - isle.x, b.z - isle.z)).slice(0, 4)
      : shores;
    const from = landing[Math.floor(rand() * landing.length)];
    // The warriors meet them most of the way to the village, on open ground.
    const mx = from.x + (home.x - from.x) * 0.7;
    const mz = from.z + (home.z - from.z) * 0.7;
    const meet = state.tiles
      .filter((t) => isLand(t.terrain) && t.terrain !== "mountain" && t.revealed && !t.building)
      .reduce((best, t) =>
        Math.hypot(t.x - mx, t.z - mz) < Math.hypot(best.x - mx, best.z - mz) ? t : best,
      );
    // The first raid is always a small band; later ones vary. Fire raids need
    // something to burn.
    const roll = rand();
    const kind: RaidKind = state.devNextRaid
      ? state.devNextRaid
      : !state.raidsSeen
        ? "band"
        : roll < 0.3
          ? "band"
          : roll < 0.7 || burnable(state).length === 0
            ? "party"
            : "fire";
    const allied = from_ ? pactOf(state, from_) : undefined;
    const allyNews = allied && state.general?.war.includes(allied) ? [`Soldiers of ${kingdomName(state, allied)} sail with ${kingdomName(state, from_!)}'s army.`] : [];
    const strength = nameEggRaiders(
      state.nameEgg,
      Math.max(
        2,
        Math.round(
          // (General and Independence start late in history: their enemies
          // come as big as they would by then.)
          (2 + (state.tick + (state.mode === "general" ? GENERAL.raidHeadStart : state.mode === "free" ? FREE.raidHeadStart : 0)) / RAID_GROWTH_TICKS + state.population / GROWTH_PRESSURE.raidersPerPeople) *
            (state.mode === "free" && from_ === FREE.crown ? FREE.crownArmy : 1) *
            DIFFICULTIES[state.difficulty].raiders *
            RAID_KINDS[kind].size *
            (revenge ? KINGDOM_RAID.revengeSize : 1) *
            // A kingdom's army is as big as it keeps (a warlike people's is bigger).
            (from_ ? TEMPERS[kingdomInfo(state, from_).temper].army : 1) *
            // General mode: every kingdom we take makes the rest arm harder.
            generalThreat(state) *
            // ...and a sworn ally at war with us sends its men along.
            (allyNews.length ? 1 + PACTS.help : 1),
        ),
      ),
    );
    const early = ((countBuildings(state).watchfire ?? 0) > 0 ? WATCH_FIRE.warnTicks : 0) + (state.researched.includes("townwatch") ? 6 : 0);
    // Our warships meet them at sea first: some go down before they land,
    // and against a big fleet we may lose a ship.
    // In General mode their own fleet escorts them: the better fleet wins,
    // and only what gets past their warships can sink their transports.
    const fleet = warshipsOf(state);
    const escort = from_ && state.mode === "general" && (fleet || kingdomFleet(state, from_)) ? seaFight(state, from_, rand, "ours") : null;
    const escorted = !!escort;
    const sunk = escorted
      ? Math.min(Math.floor(strength * WARSHIP.maxSink), Math.round(strength * escort!.transports))
      : fleet
        ? Math.min(Math.floor(strength * WARSHIP.maxSink), Math.round(strength * WARSHIP.sink * fleet))
        : 0;
    const shipLost = escorted ? escort!.lost : fleet && strength > fleet * WARSHIP.outgunned && rand() < WARSHIP.lose ? 1 : 0;
    const ships = (n: number) => (n === 1 ? warshipName(state).toLowerCase() : `${n} ${warshipName(state).toLowerCase()}s`);
    const kindName = escort?.battle ? FLEETS[escort.battle.kind].ships : "warships";
    const seaNews = escorted
      ? [
          fleet
            ? `Sea battle off our coast: our ${ships(fleet)} met their ${kindName} (${escort!.theirs} ships)${escort!.battle && escort!.battle.weather !== "calm" ? ` in ${SEA_WEATHER[escort!.battle.weather].name.toLowerCase()}` : ""}: ${escort!.sunk ? `we sank ${escort!.sunk}, ` : ""}${sunk ? `${sunk} of their soldiers went down before they could land` : "their transports slipped past"}${shipLost ? `, but we lost ${shipLost === 1 ? "a ship" : `${shipLost} ships`}` : ""}.`
            : `Their ${kindName} (${escort!.theirs} ships) guard the landing, and we have none to meet them at sea.`,
        ]
      : fleet
        ? [`Our ${ships(fleet)} met them at sea: ${sunk ? `${sunk} of them went down before they could land` : "they slipped past"}${shipLost ? ", but we lost a ship" : ""}.`]
        : [];
    return {
      ...(escort?.sunk ? sinkTheirs(state, from_!, escort.sunk) : state),
      warships: fleet - shipLost,
      raid: {
        seaFight: fleet || escort?.battle ? { sunk, lost: shipLost, battle: escort?.battle } : undefined,
        strength: strength - sunk,
        kind,
        fromTile: from.id,
        targetTile: home.id,
        meetTile: meet.id,
        startTick: state.tick,
        arriveTick: state.tick + 12 + early,
        kingdom: from_,
      },
      raidsSeen: (state.raidsSeen ?? 0) + 1,
      devNextRaid: undefined,
      strikeOffer: null,
      revenge: revenge ? null : state.revenge,
      nextRaidTick: state.tick + Math.round((RAID_GAP.base + Math.floor(rand() * RAID_GAP.spread)) * gapFactor(state) * (state.mode === "general" ? kingMood(state).raidGap : 1)),
      lastBigTick: state.tick,
      log: [
        ...allyNews,
        ...seaNews,
        from_
          ? `An army of ${kingdomName(state, from_)} (${strength - sunk}) is landing on the shore! ${revenge ? "They have come for revenge." : "They are at war with us."}${early ? " The lookouts in the watch tower saw them early." : ""}`
          : `${RAID_KINDS[kind].name} of ${strength - sunk} raiders is landing on the shore!${early ? " The lookouts in the watch tower saw them early." : ""}`,
        ...state.log,
      ].slice(0, 30),
    };
  }
  return state;
}

// "30 food and 20 wood".
function costLine(r: Partial<Resources>) {
  return Object.entries(r)
    .filter(([, v]) => v)
    .map(([k, v]) => `${v} ${k === "currency" ? "coins" : k}`)
    .join(" and ");
}

function spend(resources: Resources, cost: Partial<Resources>): Resources {
  const out = { ...resources };
  for (const [k, v] of Object.entries(cost)) out[k as keyof Resources] -= v ?? 0;
  return out;
}

function withMeters(state: GameState): GameState {
  const next = advanceTutorial(checkSecrets(state));
  return { ...next, meters: computeMeters(next) };
}

// Every action, then check whether the guided after-step has been done.
export function reducer(state: GameState, action: Action): GameState {
  let next = fitTroops(reduce(state, action));
  if (next.world && next.tiles !== state.tiles) next = explored(state, next);
  // Build to Last's guide moves on the moment its building is placed (not at
  // the next tick), so the hand never points at a spot for a second one.
  const guideBuild = next.mode === "last" ? LAST_TUTORIAL[next.lastStep ?? LAST_TUTORIAL.length]?.build : undefined;
  if (action.type === "place" && guideBuild && action.buildingId === guideBuild && next !== state) next = lastStepDone(next, next.lastStep!);
  if (next.speedrun && !next.speedrun.end) next = speedrunStep(state, next);
  return awardXp(state, next.coach ? advanceCoach(next) : next);
}

// The economy, each tick (from the Ancient era): when money first comes in,
// how rich we are and how lucky the island is; inequality drifting where the
// system and wages pull it; free markets booming and busting; wages going
// unpaid when the money runs out; every so often, the income level checked
// (and a reward the first time a level is reached); the island's luck
// turning; and, when poor and unhappy, families leaving.
const LEVEL_RANK: Record<IncomeLevel, number> = { low: 0, middle: 1, high: 2 };
function luckWords(luck: number) {
  return luck >= 1.12 ? "Our island is rich: good soil, ores and fish." : luck <= 0.9 ? "Our island is poor in the things others want to buy." : "Our island has its fair share of good things.";
}
function updateEconomy(state: GameState): GameState {
  if (!hasEconomy(state) || state.tutorialStep < TUTORIAL.length) return state;
  let next = state;
  const log: string[] = [];
  if (!next.income) {
    const home = next.tiles[next.startTile];
    const deposits = next.tiles.filter((t) => t.deposit && t.revealed && hexDistance(t, home) <= 5).length;
    const luck = startingLuck(next.seed, deposits);
    const first: GameState = { ...next, income: { level: "low", luck, since: next.tick, streak: 0, reached: [], nextLuck: next.tick + INCOME.luck.every, perPerson: 0 } };
    const { perPerson } = incomeNow(first);
    const level = levelFor(first, perPerson);
    next = { ...first, income: { ...first.income!, level, perPerson, reached: [level] } };
    log.push(`Money has come to the island. ${luckWords(luck)} We are a ${LEVELS[level].name.toLowerCase()} people (${perPerson} a person a day). Open Economy to choose how work is organised and paid.`);
  }
  const eco = next.economy;
  if (eco) {
    const target = Math.max(0, Math.min(100, ECONOMY.systems[eco.system].pull + ECONOMY.wages[eco.wage].pull));
    const inequality = Math.round((eco.inequality + (target - eco.inequality) * ECONOMY.inequality.pace) * 100) / 100;
    let cycle = eco.cycle && next.tick < eco.cycle.until ? eco.cycle : null;
    let nextCycle = eco.nextCycle;
    if (eco.system === "free" && next.tick >= nextCycle) {
      const boom = mulberry32(next.seed + next.tick * 17)() < 0.55;
      cycle = { kind: boom ? "boom" : "bust", until: next.tick + ECONOMY.cycle.length };
      nextCycle = next.tick + ECONOMY.cycle.every;
      log.push(boom ? "A boom! Trade is roaring: much more money for a while." : "A bust: the markets crashed. Less money and hard times for a while.");
    }
    const owed = unpaid(next);
    if (owed && !eco.unpaid) log.push(`We can't pay the wages (${Math.ceil(wageBill(next) * 10)} a day)! People are angry and work badly until there's money again: lower the wages, or earn more.`);
    if (!owed && eco.unpaid) log.push("Wages are being paid again.");
    next = { ...next, economy: { ...eco, inequality, cycle, nextCycle, unpaid: owed } };
  }
  let inc = next.income!;
  if (next.tick % INCOME.check === 0) {
    const { perPerson } = incomeNow(next);
    const want = levelFor(next, perPerson);
    let { level, streak, reached } = inc;
    let resources = next.resources;
    streak = want === level ? 0 : streak + 1;
    if (streak >= INCOME.hold) {
      const up = LEVEL_RANK[want] > LEVEL_RANK[level];
      const reward = !reached.includes(want) ? INCOME.rewards[want] : undefined;
      if (reward) resources = gain(resources, reward);
      if (!reached.includes(want)) reached = [...reached, want];
      log.push(
        up
          ? `We are now a ${LEVELS[want].name.toLowerCase()} people (${perPerson} a person a day)!${reward ? ` +${amountText(next, reward)}.` : ""} New challenges and a new goal: see Economy.`
          : `Hard times: we have slipped back to ${LEVELS[want].name.toLowerCase()} (${perPerson} a person a day).`,
      );
      level = want;
      streak = 0;
    }
    inc = { ...inc, level, streak, reached, perPerson, since: level !== inc.level ? next.tick : inc.since };
    next = { ...next, resources, income: inc };
  }
  if (next.tick >= inc.nextLuck) {
    const rand = mulberry32(next.seed + next.tick * 23);
    if (rand() < 0.45) {
      const good = rand() < 0.5;
      const list = good ? FORTUNES.good : FORTUNES.bad;
      const luck = Math.round(Math.max(INCOME.luck.min, Math.min(INCOME.luck.max, inc.luck + (good ? 1 : -1) * INCOME.luck.shift)) * 100) / 100;
      log.push(`${list[Math.floor(rand() * list.length)]} (The island's luck: ${good ? "better" : "worse"}.)`);
      inc = { ...inc, luck };
    }
    next = { ...next, income: { ...inc, nextLuck: next.tick + INCOME.luck.every } };
  }
  if (inc.level === "low" && next.meters.happiness < INCOME.low.leaveBelow && next.tick % INCOME.low.leaveEvery === 0 && next.population > 8) {
    next = { ...next, population: next.population - 1 };
    log.push("A family left the island to look for work: we are poor, and people are unhappy.");
  }
  return log.length ? { ...next, log: [...log.reverse(), ...next.log].slice(0, 30) } : next;
}

// ---- The Council of Islands (council.ts) ----

// Who sits on the council: every people we know that we haven't conquered.
export function councilMembers(state: GameState): KingdomId[] {
  return Object.entries(state.kingdoms ?? {})
    .filter(([, k]) => !k.conquered)
    .map(([id]) => id);
}
// Whether a resolution is in force now, and whether its laws bind us.
export const lawInForce = (state: GameState, id: LawId) => !!state.council?.laws.some((l) => l.id === id && state.tick < l.until);
export const councilBound = (state: GameState) => !!state.council?.joined;
// So low a standing that members cut their trade with us.
export const sanctioned = (state: GameState) => councilBound(state) && (state.council?.standing ?? 0) <= COUNCIL.shunned;

// Raiding or conquering a member under Peace at Sea breaks it.
function breakPeace(state: GameState, kingdom: KingdomId): GameState {
  const c = state.council;
  if (!c?.joined || !lawInForce(state, "peace") || !councilMembers(state).includes(kingdom)) return state;
  return {
    ...state,
    council: { ...c, laws: c.laws.map((l) => (l.id === "peace" ? { ...l, broken: true } : l)) },
    log: ["We broke the Council's Peace at Sea! Every member will remember it.", ...state.log].slice(0, 30),
  };
}

// Whether we kept a resolution, judged when it ends.
function lawKept(state: GameState, id: LawId) {
  if (id === "forests") return state.meters.sustainability >= 50;
  if (id === "schools") return state.meters.literacy >= 40;
  if (id === "wages") return !hasEconomy(state) || (!!state.economy && state.economy.wage !== "low" && !state.economy.unpaid);
  return true;
}

// A resolution passed: in force from now; the Aid Fund pays out (or asks).
function passLaw(state: GameState, law: LawId): GameState {
  const c = state.council!;
  let next: GameState = { ...state, council: { ...c, laws: [...c.laws.filter((l) => l.id !== law), { id: law, until: state.tick + LAWS[law].ticks }] } };
  if (law === "aid" && c.joined && hasEconomy(state)) {
    const level = state.income?.level;
    const k = 1 + state.era * 0.5;
    if (level === "low") {
      const aid = { currency: Math.round(COUNCIL.aid.coins * k), food: Math.round(COUNCIL.aid.food * k) };
      next = { ...next, resources: gain(next.resources, aid), log: [`The Aid Fund helps us: +${amountText(next, aid)}.`, ...next.log].slice(0, 30) };
    } else if (level === "high") {
      const give = { currency: Math.round(COUNCIL.give * k) };
      if (canAfford(next, give)) next = { ...next, resources: spend(next.resources, give), log: [`We gave ${amountText(next, give)} to the Aid Fund, to help poorer peoples.`, ...next.log].slice(0, 30) };
      else
        next = {
          ...next,
          council: { ...next.council!, laws: next.council!.laws.map((l) => (l.id === "aid" ? { ...l, broken: true } : l)) },
          log: ["We couldn't pay our share into the Aid Fund.", ...next.log].slice(0, 30),
        };
    }
  }
  return next;
}

// The council each tick: it forms once we know enough peoples; resolutions
// that end are judged (kept or broken); and each session, members vote on a
// new one (we vote too, if we joined: the game waits for us). Standing warms
// or cools every member, and a low-income member gets a little aid.
function updateCouncil(state: GameState): GameState {
  if (!state.kingdoms || state.era < COUNCIL.era || state.mp || state.mode === "last" || state.tutorialStep < TUTORIAL.length) return state;
  let next = state;
  const log: string[] = [];
  if (!next.council) {
    if (councilMembers(next).length < COUNCIL.peoples) return state;
    next = { ...next, council: { joined: false, next: next.tick + COUNCIL.first, laws: [], standing: 0, vote: null } };
    log.push("The peoples of the sea have formed a Council of Islands, to keep the peace and work together, a little like the United Nations. Open Council to join them.");
  }
  let c = next.council!;
  for (const law of c.laws.filter((l) => next.tick >= l.until)) {
    if (!c.joined) continue;
    const kept = !law.broken && lawKept(next, law.id);
    const all = Object.fromEntries(councilMembers(next).map((id) => [id, kept ? COUNCIL.mood.kept : COUNCIL.mood.broken]));
    next = changeMood(next, all);
    c = { ...c, standing: Math.max(-100, Math.min(100, c.standing + (kept ? COUNCIL.kept : COUNCIL.broken))) };
    log.push(kept ? `${LAWS[law.id].name} has ended, and we kept it. Our standing on the Council rises.` : `${LAWS[law.id].name} has ended, and we broke it. Our standing on the Council falls.`);
  }
  c = { ...c, laws: c.laws.filter((l) => next.tick < l.until) };
  if (next.tick >= c.next && !c.vote) {
    const rand = mulberry32(next.seed + next.tick * 41);
    const members = councilMembers(next);
    // A resolution not already in force (one for this era).
    const open = (Object.keys(LAWS) as LawId[]).filter((id) => LAWS[id].era <= next.era && !c.laws.some((l) => l.id === id) && (id !== "wages" || hasEconomy(next)));
    if (open.length && members.length) {
      const law = open[Math.floor(rand() * open.length)];
      const votes = Object.fromEntries(members.map((id) => [id, rand() < 0.56 + leanOn(law, kingdomInfo(next, id).temper, next.kingdoms![id].mood)]));
      if (c.joined) c = { ...c, vote: { law, votes } };
      else {
        const yes = Object.values(votes).filter(Boolean).length;
        const passed = yes > members.length - yes;
        log.push(`The Council of Islands voted on ${LAWS[law].name} without us: ${passed ? "it passed" : "it failed"}.`);
        if (passed) c = { ...c, laws: [...c.laws, { id: law, until: next.tick + LAWS[law].ticks }] };
      }
    }
    if (c.joined) {
      const drift = c.standing >= COUNCIL.respected ? COUNCIL.mood.respected : c.standing <= COUNCIL.shunned ? COUNCIL.mood.shunned : 0;
      if (drift) next = changeMood(next, Object.fromEntries(members.map((id) => [id, drift])));
      if (drift < 0) log.push("Our standing on the Council is so low that its members cut their trade with us.");
      if (next.income?.level === "low" && hasEconomy(next)) {
        const aid = { food: Math.round(COUNCIL.aid.session * (1 + next.era * 0.5)) };
        next = { ...next, resources: gain(next.resources, aid) };
        log.push(`The Council sends aid to poorer members: +${amountText(next, aid)}.`);
      }
    }
    c = { ...c, next: next.tick + COUNCIL.every };
  }
  next = { ...next, council: c };
  return log.length ? { ...next, log: [...log.reverse(), ...next.log].slice(0, 30) } : next;
}

// Fewer warriors than archers, riders and spearmen together (some fell, or
// sailed off to fight): the riders go first, then the archers, then spears.
// Mercenaries whose time is up go home.
function fitTroops(state: GameState): GameState {
  let next = state;
  const typed = (next.spearmen ?? 0) + (next.archers ?? 0) + (next.riders ?? 0);
  if (typed > next.soldiers) {
    let over = typed - next.soldiers;
    const riders = Math.max(0, (next.riders ?? 0) - over);
    over -= (next.riders ?? 0) - riders;
    const archers = Math.max(0, (next.archers ?? 0) - over);
    over -= (next.archers ?? 0) - archers;
    next = { ...next, riders, archers, spearmen: Math.max(0, (next.spearmen ?? 0) - over) };
  }
  // Once we know spears, every warrior on foot carries one: no arming them one by one.
  if (next.researched.includes("spears")) {
    const unarmed = next.soldiers - (next.spearmen ?? 0) - (next.archers ?? 0) - (next.riders ?? 0);
    if (unarmed > 0) next = { ...next, spearmen: (next.spearmen ?? 0) + unarmed };
  }
  if (next.mercs && next.tick >= next.mercs.until && next.raid?.fightStart === undefined) {
    next = { ...next, mercs: null, log: [`The mercenaries' time is up: they take their pay and go.`, ...next.log].slice(0, 30) };
  }
  if (next.mercs && next.mercs.count <= 0) next = { ...next, mercs: null };
  return next;
}

// A speedrun: a split each time an era starts, the clock stops when the story
// is told (the Ark, or a town built to last), and no Elder Ama lessons or
// discovery scenes to wait through. Dev tools void the run.
function speedrunStep(prev: GameState, next: GameState): GameState {
  const run = next.speedrun!;
  const now = Date.now();
  let speedrun = run;
  if ((next.dev || next.devGoals) && !run.invalid) speedrun = { ...speedrun, invalid: "dev tools were used" };
  if (next.era > prev.era) speedrun = { ...speedrun, splits: [...speedrun.splits, { era: next.era, ms: now - run.start }] };
  if (next.finished && !prev.finished) speedrun = { ...speedrun, end: now };
  const quiet = next.lesson || next.cutscene ? { lesson: null, cutscene: null } : {};
  return speedrun === run && !next.lesson && !next.cutscene ? next : { ...next, ...quiet, speedrun };
}

// How long a speedrun has taken (ms), or took.
export function speedrunTime(state: GameState, now = Date.now()) {
  const run = state.speedrun;
  return run ? (run.end ?? now) - run.start : 0;
}

// Chief XP for what just happened: compare the state before and after an action.
function awardXp(prev: GameState, next: GameState): GameState {
  // Build to Last has no chief levels.
  if (next.mode === "last") return next;
  if (next === prev || next.phase !== "playing") return next;
  let gain = 0;
  const a = prev.stats ?? { built: 0, peakPopulation: 0, raidsWon: 0 };
  const b = next.stats ?? a;
  const built = b.built - a.built;
  if (built > 0) {
    gain += built * XP.build;
    const before = countBuildings(prev);
    const after = countBuildings(next);
    gain += Object.keys(after).filter((id) => !before[id]).length * XP.firstBuild;
  }
  gain += Math.max(0, Math.floor(b.peakPopulation) - Math.floor(a.peakPopulation)) * XP.person;
  gain += Math.max(0, next.researched.length - prev.researched.length) * XP.research;
  gain += Math.max(0, b.raidsWon - a.raidsWon) * XP.raidWon;
  gain += Math.max(0, (next.planted ?? 0) - (prev.planted ?? 0)) * XP.plant;
  gain += Math.max(0, next.era - prev.era) * XP.era * (next.mp ? MP.eraXp : 1);
  if (next.droughtDone && !prev.droughtDone) gain += XP.drought;
  if (next.plagueDone && !prev.plagueDone) gain += XP.drought;
  if (landmarkDone(next) && !landmarkDone(prev)) gain += XP.drought / 2;
  if (next.tick !== prev.tick && next.tick % XP.minuteTicks === 0 && next.tutorialStep >= TUTORIAL.length) {
    if (next.meters.food >= 45) gain += XP.fedMinute;
    if (next.meters.sustainability >= MIN_SUSTAINABILITY_FOR_BEST_ENDING) gain += XP.healthyMinute;
    // Multiplayer: a damaged land costs XP every minute.
    if (next.mp && next.meters.sustainability < MP.drainBelow) gain -= MP.drain;
  }
  if (gain < 0) return { ...next, xp: Math.max(0, (next.xp ?? 0) + gain) };
  return gain > 0 ? addXp(next, gain) : next;
}

// Add XP and level up as many times as it covers.
function addXp(state: GameState, gain: number): GameState {
  const xp = (state.xp ?? 0) + gain;
  let level = state.chiefLevel ?? 1;
  let knowledge = state.resources.knowledge;
  const log = [...state.log];
  while (xp >= xpToReach(level + 1)) {
    level += 1;
    knowledge += XP.levelKnowledge;
    log.unshift(`Chief level ${level}: ${chiefTitle(level)}! (+${XP.levelKnowledge} Knowledge)`);
  }
  return { ...state, xp, chiefLevel: level, resources: { ...state.resources, knowledge }, log: log.slice(0, 30) };
}

// The one thing to aim for right now, in a line (null while the tutorial or a
// guided step is already telling the player what to do).
// The steps behind the current goal, for the goal line's "How to get there":
// each with whether it is done, so the player sees exactly what is missing.
export function goalSteps(state: GameState): { text: string; done: boolean }[] | null {
  if (state.mode === "last" || state.tutorialStep < TUTORIAL.length || !currentGoal(state)) return null;
  const c = countBuildings(state);
  const pop = Math.floor(state.population);
  const research = (id: string) => {
    const node = TREE_BY_ID[id];
    const goals = goalProgress(state, id).map((g) => ({ text: `${g.label}: ${Math.floor(g.have)}/${g.need}`, done: g.done }));
    const k = Math.floor(state.resources.knowledge);
    return [
      ...goals,
      { text: `${node.cost} Knowledge (you have ${k})`, done: k >= node.cost },
      { text: `Research ${node.name} in Advancements`, done: state.researched.includes(id) },
    ];
  };
  if (state.era === 0)
    return state.researched.includes("agriculture")
      ? [{ text: `Grow to ${NEXT_ERA_POPULATION} people: homes, food and water for everyone (${pop}/${NEXT_ERA_POPULATION})`, done: pop >= NEXT_ERA_POPULATION }]
      : research("agriculture");
  if (state.era === 1 && !state.legionDone) {
    const defense = defenseStrength(state);
    const size = state.legion?.size ?? legionSize(state);
    return [
      // The legion wins unless our defense matches its whole attack, not just its head count.
      { text: `Defense ${defense} against a legion attack of about ${size * ROMAN_LEGION.strengthEach}`, done: defense >= size * ROMAN_LEGION.strengthEach },
      { text: "Train warriors at the War Camp (Train button)", done: state.soldiers >= Math.min(warriorCap(state), 6) },
      { text: "Learn Hunting Spears and Bronze Weapons: each warrior fights harder", done: state.researched.includes("spears") && state.researched.includes("bronze-arms") },
      { text: "Build Stone Walls: +4 defense each, and they guard what stands behind them", done: (c.walls ?? 0) > 0 },
      { text: "Keep food stored so the town holds out", done: state.resources.food >= 100 },
    ];
  }
  if (state.era === 1)
    return state.researched.includes("coinage")
      ? [{ text: `Grow to ${CLASSICAL_POPULATION} people (${pop}/${CLASSICAL_POPULATION})`, done: pop >= CLASSICAL_POPULATION }]
      : research("coinage");
  if (state.era === 2 && !state.droughtDone) {
    const water = waterSupply(state);
    return [
      { text: `Water for everyone in a dry year: Wells and Aqueducts from the river (${Math.min(pop, water)}/${pop})`, done: water >= pop },
      { text: "Granaries to store food for the dry years", done: (c.granary ?? 0) >= 2 },
      { text: "Fields beside an aqueduct keep most of their harvest in a drought", done: linkedAqueducts(state).length > 0 && (c.farm ?? 0) > 0 },
      { text: "Keep the forest standing: trees bring the rain back", done: forestCover(state) >= 0.5 },
    ];
  }
  if (state.era === 3 && !state.plagueDone) {
    const P = PLAGUE.protection;
    const pct = (v: number) => `+${Math.round(v * 100)}%`;
    const healers = Math.min(P.healersMax, c.healer ?? 0);
    const clean = c.townhouse || c.latrine ? sanitation(state) : 0;
    return [
      { text: `Learn Quarantine: keep the sick apart (${pct(P.quarantine)})`, done: state.researched.includes("quarantine") },
      { text: `Build Healer's Huts: ${healers}/${P.healersMax} (${pct(P.healer)} each)`, done: healers >= P.healersMax },
      { text: `Clean streets: Public Latrines and Bathhouses for everyone (${Math.round(clean * 100)}%, up to ${pct(P.sanitation)})`, done: clean >= 0.9 },
      { text: `When the news comes, close the harbour at once (${pct(P.closedEarly)})`, done: !!state.plague?.closed },
      { text: `A Cathedral to care for the sick (${pct(P.cathedral)})`, done: landmarkWorking(state, "cathedral") },
      { text: "A strong town: everyone housed, fed and happy enough to work", done: housingCapacity(state) >= pop && state.meters.happiness >= 50 && state.meters.food >= 50 },
    ];
  }
  if (state.era === 4) return climateReadiness(state).map((p) => ({ text: p.label, done: p.value > 0 }));
  return null;
}

export function currentGoal(state: GameState): string | null {
  if (state.mode === "last") {
    const p = lastProblems(state);
    const left = p.filter((x) => !x.done);
    return left.length
      ? `First focus: ${left[0].title}. ${3 - left.length}/3 problems settled.`
      : `All three solved! Hold them for ${Math.max(0, Math.ceil(secs(LAST.hold - (state.lastHeld ?? 0))))}s.`;
  }
  if (state.tutorialStep < TUTORIAL.length || state.coach || state.phase !== "playing" || state.debrief) return null;
  const pop = Math.floor(state.population);
  if (state.era === 0) {
    if (!state.researched.includes("agriculture")) {
      const cost = TREE_BY_ID.agriculture.cost;
      const open = goalProgress(state, "agriculture").find((g) => g.have < g.need);
      const k = Math.floor(state.resources.knowledge);
      const parts = [open ? `${open.label} (${Math.floor(open.have)}/${open.need})` : null, k < cost ? `${k}/${cost} Knowledge` : null]
        .filter(Boolean)
        .join(", ");
      // Short of Knowledge: point to what teaches every day (players get stuck here).
      const huts = countBuildings(state).elder ?? 0;
      const tip =
        k >= cost
          ? ""
          : !state.researched.includes("storytelling")
            ? " Tip: learn Storytelling, then build an Elder's Hut: it teaches every day."
            : huts < 2
              ? ` Tip: ${huts ? "another" : "an"} Elder's Hut teaches every day.`
              : "";
      return parts
        ? `Goal: learn Agriculture to reach the Ancient era. Still needed: ${parts}.${tip}`
        : "Goal: Agriculture is ready. Open Advancements and research it.";
    }
    if (pop < NEXT_ERA_POPULATION) return `Goal: grow to ${NEXT_ERA_POPULATION} people to enter the Ancient era (${pop}/${NEXT_ERA_POPULATION}).`;
    return null;
  }
  if (state.era === 1 && !state.legionDone) {
    if (state.legion || state.raid?.roman) return "Goal: hold off the Roman legion!";
    return `Goal: get ready for Rome. Their legion lands around ${formatYear(ROMAN_LEGION.warningYear)}. Our defense: ${defenseStrength(state)}.`;
  }
  if (state.era === 1) {
    if (!state.researched.includes("coinage")) {
      const cost = TREE_BY_ID.coinage.cost;
      const open = goalProgress(state, "coinage").find((g) => g.have < g.need);
      const k = Math.floor(state.resources.knowledge);
      const parts = [open ? `${open.label} (${Math.floor(open.have)}/${open.need})` : null, k < cost ? `${k}/${cost} Knowledge` : null]
        .filter(Boolean)
        .join(", ");
      return parts
        ? `Goal: learn Coinage to reach the Classical era. Still needed: ${parts}.`
        : "Goal: Coinage is ready. Open Advancements and research it.";
    }
    if (pop < CLASSICAL_POPULATION) return `Goal: grow to ${CLASSICAL_POPULATION} people to enter the Classical era (${pop}/${CLASSICAL_POPULATION}).`;
    return null;
  }
  if (state.era === 2 && !state.droughtDone) {
    const water = `Water for ${Math.min(pop, waterSupply(state))} of ${pop} people`;
    const granaries = countBuildings(state).granary ?? 0;
    if (!state.drought)
      return `Goal: build a town that can last a drought. ${water} in a dry year, ${granaries} granar${granaries === 1 ? "y" : "ies"}.`;
    if (!inDrought(state)) return `Goal: the drought is coming! ${water}. Dig wells and fill the granaries.`;
    return `Goal: hold on until the rains come back. ${water}.`;
  }
  if (state.era === 2) {
    const l = state.landmark;
    if (!l) return "Goal: choose a great landmark to build. It will carry the town into the Middle Ages.";
    const name = LANDMARKS[l.kind].name;
    if (l.stage === 0) return `Goal: place the ${name} (pick it in the build bar).`;
    if (state.tick < l.readyTick) return `Goal: the masons are building stage ${l.stage} of 3 of the ${name} (${secs(l.readyTick - state.tick)} s).`;
    if (l.stage < 3) return `Goal: click the ${name} and pay for stage ${l.stage + 1} of 3.`;
    return null;
  }
  if (state.era === 3 && !state.plagueDone) {
    const shield = Math.round(plagueShield(state) * 100);
    if (!state.plague) {
      const hostile = hostileKingdoms(state);
      return `Goal: build a strong, healthy town before the great sickness comes (around ${formatYear(PLAGUE.arriveYear)}). Readiness ${shield}%.${hostile.length ? ` ${capital(kingdomName(state, hostile[0]))} is hostile!` : ""}`;
    }
    if (!inPlague(state)) return `Goal: the Black Death is coming by ship! Readiness ${shield}%. Close the harbour? Learn Quarantine, build healers and latrines.`;
    return `Goal: hold on until the sickness passes. Readiness ${shield}%. Lives lost: ${Math.round(state.plague.deaths)}.`;
  }
  if (state.era === 3) {
    const needs = [
      !state.researched.includes("steam") ? "learn Steam & Coal" : null,
      pop < INDUSTRIAL_POPULATION ? `grow to ${INDUSTRIAL_POPULATION} people (${pop}/${INDUSTRIAL_POPULATION})` : null,
    ].filter(Boolean);
    return needs.length ? `Goal: ${needs.join(" and ")} to enter the Industrial era.` : null;
  }
  if (state.era === 4 && !state.climateDone) {
    const shield = Math.round(climateShield(state) * 100);
    const air = `Carbon ${Math.round(state.carbon ?? CARBON.start)} ppm, +${warming(state).toFixed(1)} °C. Readiness ${shield}%.`;
    if (!state.climate) return `Goal: grow into a city without wrecking the climate. ${air} Power: ${Math.round(powerCover(state) * 100)}% covered.`;
    if (!inClimateCrisis(state)) return `Goal: the climate crisis is coming! ${air} Build sea walls, hospitals and parks; switch to clean power.`;
    return `Goal: hold on through the crisis. ${air} Lives lost: ${Math.round(state.climate.deaths)}.`;
  }
  if (state.era === 4) {
    const needs = [
      !state.researched.includes("computers") ? "learn Computers" : null,
      pop < FUTURE_POPULATION ? `grow to ${FUTURE_POPULATION} people (${pop}/${FUTURE_POPULATION})` : null,
    ].filter(Boolean);
    return needs.length ? `Goal: ${needs.join(" and ")} to enter the Future.` : null;
  }
  if (state.era === 5) {
    const k = kardashev(state).toFixed(2);
    const clean = `${Math.round(cleanPower(state))}/${KARDASHEV.clean} clean power`;
    if (state.tipping)
      return `Goal: carbon down to ${TIPPING.safe} ppm before the climate tips (now ${Math.round(state.carbon ?? CARBON.start)}). Air capture, forest and no coal help.`;
    if (state.finished) return `The Ember Ark is on its way to the stars. Keep the planet thriving: land health ${state.meters.sustainability}.`;
    if (state.typeOne) {
      const left = SPACE.projects.filter((p) => !spaceDone(state, p.id)).length;
      const land = state.meters.sustainability < 80 ? ` Land health 80+ (now ${state.meters.sustainability}).` : "";
      return `Goal: the stars. Launch the Ember Ark from the Launch Site (Space)${left > 1 ? `, after the ${left - 1} launch${left - 1 === 1 ? "" : "es"} before it` : ""}.${land}`;
    }
    const land = state.meters.sustainability < KARDASHEV.minLand ? ` and land health ${KARDASHEV.minLand}+ (now ${state.meters.sustainability})` : "";
    return `Goal: Type I on the Kardashev scale (now ${k}): ${clean}${land}.${state.tippingDone ? "" : " The tipping point is coming."}`;
  }
  return `Goal: keep the town thriving. Land health: ${state.meters.sustainability}.`;
}

function reduce(state: GameState, action: Action): GameState {
  const next = step(state, action);
  // The clock is held during the tutorial, so check progress after every action too.
  return action.type !== "tick" && next !== state ? advanceTutorial(next) : next;
}

function step(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "tick":
      return buildPlans(tick(state));

    case "plan": {
      const plans = state.plans ?? [];
      const def = BUILDINGS_BY_ID[action.buildingId];
      const tile = state.tiles[action.tileId];
      if (!def || !tile || !isUnlocked(state, def)) return state;
      if (plans.some((p) => p.tile === tile.id)) return { ...state, plans: plans.filter((p) => p.tile !== tile.id) };
      const why = planError(state, tile, def);
      if (why) return { ...state, log: [`Can't plan a ${def.name} there: ${why}.`, ...state.log].slice(0, 30) };
      return { ...state, plans: [...plans, { tile: tile.id, building: def.id }] };
    }

    case "unplanAll":
      return { ...state, plans: [] };

    case "setSpeed":
      // Build to Last's guide: its last step is to speed up time.
      if (state.mode === "last" && LAST_TUTORIAL[state.lastStep ?? -1]?.id === "speed" && action.speed >= 2) return lastStepDone({ ...state, speed: action.speed }, state.lastStep!);
      return { ...state, speed: action.speed };

    case "lastStep":
      return action.from < 0 ? { ...state, lastStep: LAST_TUTORIAL.length } : lastStepDone(state, action.from);

    case "place": {
      const def = BUILDINGS_BY_ID[action.buildingId];
      const tile = state.tiles[action.tileId];
      if (!def || !tile || !isUnlocked(state, def)) return state;
      const why = placementError(state, tile, def);
      // A click that can't build says why.
      if (why) return { ...state, log: [`Can't build a ${def.name} there: ${why}.`, ...state.log].slice(0, 30) };
      // A new field clears the nearest patch of forest for good.
      const cleared = def.id === "farm" ? forestToClear(state, tile) : null;
      const ploughed = def.id === "farm" && tile.terrain === "forest";
      // Other buildings on forest: the trees are felled for the space.
      const felled = clearsForest(state, tile, def.id);
      const tiles = state.tiles.map((t) =>
        t.id === tile.id
          ? // Building on burnt ground clears the ashes.
            { ...t, building: def.id, worn: 0, level: undefined, scorch: 0, ...(ploughed || felled ? { terrain: "grass" as const, height: terrainHeight("grass"), growth: 0 } : {}) }
          : t.id === cleared?.id
            ? { ...t, terrain: "grass" as const, height: terrainHeight("grass"), growth: 0 }
            : t,
      );
      // Building never uncovers the clouds: only scouts reveal new land.
      // Our landmark: placing it pays for stage 1, then the masons get to work.
      const landmark =
        def.landmark && state.landmark?.kind === def.id && state.landmark.stage === 0
          ? { ...state.landmark, stage: 1, tile: tile.id, readyTick: state.tick + LANDMARK.stageTicks }
          : state.landmark;
      // A castle worries the Eastern Reach.
      const worried = def.id === "castle" ? changeMood(state, { reach: DIPLOMACY.castleMood }) : state;
      // A new field starts with fresh soil.
      const sown = def.id === "farm" ? { ...state.sown, [tile.id]: state.tick } : state.sown;
      // The first canoe dock: the fishers already tell of land across the water.
      const told = def.id === "dock" && !(countBuildings(state).dock ?? 0) ? (s: GameState) => hearRumours(s, tile, 70, "Our fishers") : (s: GameState) => s;
      return withMeters(told({
        ...worried,
        landmark,
        sown,
        tiles,
        fires: def.id === "campfire" ? { ...state.fires, [tile.id]: burnTicks(state) } : state.fires,
        resources: felled
          ? { ...spend(state.resources, buildingCost(state, def)), wood: spend(state.resources, buildingCost(state, def)).wood + clearLandWood(tile) }
          : spend(state.resources, buildingCost(state, def)),
        modifiers: felled ? { ...worried.modifiers, sustainability: worried.modifiers.sustainability - CLEAR_LAND.sustainability } : worried.modifiers,
        log: [
          ploughed
            ? `Ploughed the forest into Farmland.`
            : felled
              ? `Felled the trees and built ${def.name} (+${clearLandWood(tile)} wood).`
            : cleared
              ? `Built ${def.name}, clearing the forest beside it.`
              : landmark !== state.landmark
                ? `Work on the ${def.name} has begun (stage 1 of 3).`
                : `Built a ${def.name}.`,
          ...state.log,
        ].slice(0, 30),
        stats: { ...(state.stats ?? emptyStats()), built: (state.stats?.built ?? 0) + 1 },
      }));
    }

    case "scout": {
      const cost = scoutCost(state);
      if (tutorialLocked(state, "scout") || !canAfford(state, cost) || state.scouting) return state;
      let target: Tile;
      if (action.tileId !== undefined) {
        // Where the player picked on the map.
        const picked = state.tiles[action.tileId];
        if (!picked || scoutTargetError(state, picked)) return state;
        target = picked;
      } else {
        const frontier = state.tiles.filter(
          (t) =>
            !t.revealed &&
            state.tiles.some((n) => n.revealed && isLand(n.terrain) && hexDistance(n, t) === 1),
        );
        if (frontier.length === 0) return state;
        const rand = mulberry32(state.seed + state.tick * 7 + state.log.length);
        target = frontier[Math.floor(rand() * frontier.length)];
      }
      const trip = scoutTicks(state, target);
      const sent: GameState = { ...state, resources: spend(state.resources, cost), flags: { ...state.flags, scouted: true } };
      // In the tutorial the clock is still, so the trip is over at once.
      if (state.tutorialStep < TUTORIAL.length) return withMeters(scoutsReturn(sent, target.id));
      return withMeters({
        ...sent,
        scouting: { tile: target.id, back: state.tick + trip, start: state.tick, from: state.startTile },
        log: [`Scouts set out to explore. They will be back in ${secs(trip)} s.`, ...state.log].slice(0, 30),
      });
    }

    case "research": {
      const node = TREE_BY_ID[action.nodeId];
      if (
        tutorialLocked(state, "advancements") ||
        !node ||
        node.comingSoon ||
        node.secret ||
        state.researched.includes(node.id) ||
        !node.requires.every((r) => state.researched.includes(r)) ||
        state.resources.knowledge < researchCost(state, node) ||
        !goalsMet(state, node.id) ||
        notInventedYet(state, node.id) !== null
      )
        return state;
      // Elder Ama walks you through what it unlocks (the opening tutorial covers its own).
      const inTut = state.tutorialStep < TUTORIAL.length;
      const coach = AFTER_STEPS[node.id] && !inTut ? { node: node.id, from: coachCount(state, node.id) } : state.coach ?? null;
      return withMeters({
        ...snapshotGoals({ ...state, researched: [...state.researched, node.id] }),
        coach,
        // A short scene of the moment it was discovered (see DISCOVERIES).
        // Build to Last keeps text short: no discovery scenes.
        cutscene: DISCOVERIES[node.id] && state.mode !== "last" ? node.id : state.cutscene ?? null,
        researched: [...state.researched, node.id],
        flags: { ...state.flags, rocket: state.flags.rocket || node.id === "rocketry" },
        resources: { ...state.resources, knowledge: state.resources.knowledge - researchCost(state, node) },
        log: [`Discovered ${node.name}!`, ...state.log].slice(0, 30),
      });
    }

    case "resolveEvent": {
      const choice = state.event?.choices[action.choice];
      if (!choice) return state;
      const { effect } = choice;
      const resources = { ...state.resources };
      for (const [k, v] of Object.entries(effect.resources ?? {}))
        resources[k as keyof Resources] = Math.max(0, resources[k as keyof Resources] + (v ?? 0));
      // A gamble is rolled now: it either happens or it doesn't.
      const gamble = effect.gamble;
      const unlucky = gamble ? mulberry32(state.seed + state.tick * 43)() < gamble.chance : false;
      if (gamble && unlucky) {
        for (const [k, v] of Object.entries(gamble.resources ?? {}))
          resources[k as keyof Resources] = Math.max(0, resources[k as keyof Resources] + (v ?? 0));
      }
      // An unlucky gamble can make the fire bigger than the choice meant.
      const burnRadius = gamble && unlucky && gamble.burn !== undefined ? gamble.burn : effect.burn;
      const burned = burnRadius !== undefined ? burnForest(state, burnRadius) : null;
      const cleared = effect.clearForest ? oldestForest(state, effect.clearForest).map((t) => t.id) : [];
      const guarded = effect.protectForest ? oldestForest(state, effect.protectForest).map((t) => t.id) : [];
      const baseTiles = burned?.tiles ?? state.tiles;
      const counted = burned?.deaths
        ? bumpStats(state, (st) => {
            st.deaths.fire += burned.deaths;
          })
        : state;
      const resolved = withMeters({
        ...counted,
        tiles: cleared.length
          ? baseTiles.map((t) => (cleared.includes(t.id) ? { ...t, growth: 0.02 } : t))
          : baseTiles,
        protectedTiles: guarded.length ? [...(state.protectedTiles ?? []), ...guarded] : state.protectedTiles,
        riverChoice: effect.river ?? state.riverChoice,
        nextRaidTick: state.nextRaidTick - (effect.raidSooner ?? 0),
        kingdoms: effect.mood ? changeMood(state, effect.mood).kingdoms : state.kingdoms,
        event: null,
        resources,
        population: Math.max(1, state.population + (effect.population ?? 0) - (burned?.deaths ?? 0)),
        fireVictims: burned?.victims.length
          ? burned.victims.map((tile) => ({ tile, tick: state.tick }))
          : state.fireVictims,
        modifiers: {
          sustainability: state.modifiers.sustainability + (effect.sustainability ?? 0),
          happiness:
            state.modifiers.happiness + (effect.happiness ?? 0) + (gamble && unlucky ? gamble.happiness ?? 0 : 0),
        },
        log: [
          ...(gamble ? [unlucky ? gamble.message : gamble.safeMessage] : []),
          ...(burned ? [burned.message] : []),
          ...(guarded.length ? ["The old grove is protected. No woodcutter may touch it."] : []),
          `${state.event?.title}: ${choice.label}`,
          ...state.log,
        ].slice(0, 30),
      });
      // Newcomers sometimes carry sickness with them; some choices risk it too.
      const roll = mulberry32(state.seed + state.tick * 41)();
      if (state.event?.id === "wanderers" && (effect.population ?? 0) > 0) {
        return maybeOutbreak(resolved, DISEASE.wanderers, roll, "The wanderers brought it with them.");
      }
      if (effect.sickness) return maybeOutbreak(resolved, effect.sickness, roll, "It came from the smoke and the filth.");
      return resolved;
    }

    case "skipTutorial": {
      // Skipping players still get everything the tutorial would have given:
      // a woodcutter, a lit campfire, a Wooden House, a gatherer, a war camp
      // with a warrior, Early Farming and a field. The tutorial's buildings are
      // handed over, so its budget isn't: only the after-tutorial reserve is left.
      const skipped = startGrace({
        ...state,
        tutorialStep: TUTORIAL.length,
        researched: state.researched.includes("early-farming") ? state.researched : [...state.researched, "early-farming"],
        resources: {
          ...state.resources,
          food: AFTER_TUTORIAL_RESERVE.food ?? 0,
          wood: AFTER_TUTORIAL_RESERVE.wood ?? 0,
        },
      });
      const counts = countBuildings(state);
      const tiles = state.tiles.map((t) => ({ ...t }));
      if (!counts.woodcutter) giveStartingWoodcutter(tiles, tiles[state.startTile]);
      const pit = counts.campfire ? null : giveStartingCampfire(tiles, tiles[state.startTile]);
      if (!counts.gatherer) {
        const home = tiles[state.startTile];
        // Not right next to a campfire: the smoke would scare the game away.
        const nearFire = (t: Tile) =>
          tiles.some((f) => f.building === "campfire" && hexDistance(f, t) <= FIRE_SCARE.range);
        const spot = tiles
          .filter((t) => t.revealed && (t.terrain === "grass" || t.terrain === "forest") && !t.building && !nearFire(t))
          .sort((a, b) => hexDistance(a, home) - (a.deposit === "berries" ? 2 : 0) - (hexDistance(b, home) - (b.deposit === "berries" ? 2 : 0)))[0];
        if (spot) spot.building = "gatherer";
      }
      // ...and the War Camp with one trained warrior, so the first raid isn't a free win for the raiders.
      const soldiers = counts.warcamp ? state.soldiers : giveWarCamp(tiles, state);
      // A Wooden House (not beside the fire: sparks) and a field on open grass.
      const home = tiles[state.startTile];
      const free = (t: Tile, terrain: string[]) => t.revealed && terrain.includes(t.terrain) && !t.building;
      const byHome = (a: Tile, b: Tile) => hexDistance(a, home) - hexDistance(b, home);
      const clearOfFire = (t: Tile) => !tiles.some((f) => f.building === "campfire" && hexDistance(f, t) <= 1);
      if (!counts.hut) {
        // Beside the river if one is close, as the tutorial teaches: its people always have water.
        const riverside = (t: Tile) => tiles.some((r) => r.terrain === "river" && hexDistance(r, t) === 1);
        const spot = tiles
          .filter((t) => free(t, BUILDINGS_BY_ID.hut.terrain) && clearOfFire(t))
          .sort((a, b) => byHome(a, b) - (riverside(a) ? 3 : 0) + (riverside(b) ? 3 : 0))[0];
        if (spot) spot.building = "hut";
      }
      if (!counts.farm) {
        const spot = tiles.filter((t) => free(t, ["grass"]) && clearOfFire(t)).sort(byHome)[0];
        if (spot) spot.building = "farm";
      }
      const fires = pit !== null ? { ...state.fires, [pit]: burnTicks(state) } : state.fires;
      return withMeters({ ...skipped, tiles, fires, soldiers });
    }

    case "train": {
      const kind = action.kind ?? "warrior";
      if (tutorialLocked(state, "train") || state.soldiers >= warriorCap(state) || trainError(state, kind)) return state;
      const cost = trainCost(kind, state);
      // A raw recruit dilutes the army's drill (General mode).
      const g = state.general;
      const general = g && g.drill ? { general: { ...g, drill: (g.drill * state.soldiers) / (state.soldiers + 1) } } : {};
      return withMeters({
        ...addTally(state, "trained", 1),
        ...general,
        soldiers: state.soldiers + 1,
        // After Hunting Spears, new warriors carry spears.
        spearmen: spearmenOf(state) + (kind === "warrior" && state.researched.includes("spears") ? 1 : 0),
        archers: archersOf(state) + (kind === "archer" ? 1 : 0),
        riders: ridersOf(state) + (kind === "rider" ? 1 : 0),
        resources: spend(state.resources, cost),
      });
    }

    case "setEconomy": {
      if (!hasEconomy(state) || state.economy?.system === action.system) return state;
      const prev = state.economy;
      const sys = ECONOMY.systems[action.system];
      return withMeters({
        ...state,
        economy: {
          system: action.system,
          wage: prev?.wage ?? "fair",
          inequality: prev?.inequality ?? 25,
          // The first choice is just how things are; a change takes getting used to.
          changed: prev ? state.tick : -1e6,
          cycle: null,
          nextCycle: state.tick + ECONOMY.cycle.every,
        },
        log: [`${prev ? "We changed how we work" : "We chose how we work"}: ${sys.name} (${sys.real.toLowerCase()}).`, ...state.log].slice(0, 30),
      });
    }

    case "setWage": {
      if (!state.economy || !hasEconomy(state) || state.economy.wage === action.wage) return state;
      return withMeters({
        ...state,
        economy: { ...state.economy, wage: action.wage },
        log: [`Wages are now ${ECONOMY.wages[action.wage].name.toLowerCase()}.`, ...state.log].slice(0, 30),
      });
    }

    case "hireMercs": {
      if (mercError(state)) return state;
      const count = mercsOf(state) + MERCS.band;
      return withMeters({
        ...state,
        resources: spend(state.resources, mercCost(state)),
        mercs: { count, until: state.tick + MERCS.ticks },
        log: [`${MERCS.band} mercenaries take your coin: they will stand with you for ${secs(MERCS.ticks)} s.`, ...state.log].slice(0, 30),
      });
    }

    case "demolish": {
      const tile = state.tiles[action.tileId];
      if (!tile || demolishError(state, tile)) return state;
      // A scrap pile: clear it and salvage what we can.
      if (!tile.building && state.scrap?.[tile.id]) {
        const got = state.scrap[tile.id];
        const resources = { ...state.resources };
        for (const [k, v] of Object.entries(scrapClearCost(state))) resources[k as keyof Resources] -= v ?? 0;
        for (const [k, v] of Object.entries(got)) resources[k as keyof Resources] += v ?? 0;
        const scrap = { ...state.scrap };
        delete scrap[tile.id];
        const what = Object.entries(got).filter(([, v]) => (v ?? 0) > 0).map(([k, v]) => `${v} ${k === "currency" ? "coins" : k}`).join(", ");
        return withMeters({ ...state, scrap, resources, log: [`Cleared a scrap pile and salvaged ${what || "a little"}.`, ...state.log].slice(0, 30) });
      }
      // A forest with nothing on it: fell the trees, leaving grassland to build on.
      if (!tile.building && tile.terrain === "forest") {
        const wood = clearLandWood(tile);
        return withMeters({
          ...state,
          tiles: state.tiles.map((t) => (t.id === tile.id ? { ...t, terrain: "grass" as const, height: terrainHeight("grass"), growth: 0 } : t)),
          resources: { ...state.resources, wood: state.resources.wood + wood },
          modifiers: { ...state.modifiers, sustainability: state.modifiers.sustainability - CLEAR_LAND.sustainability },
          log: [`Cleared the trees for open land (+${wood} wood).`, ...state.log].slice(0, 30),
        });
      }
      const def = BUILDINGS_BY_ID[tile.building!];
      // Industrial era on: no coins back now, a scrap pile to clear instead.
      if (scrapEra(state)) {
        return withMeters({
          ...state,
          tiles: state.tiles.map((t) => (t.id === tile.id ? { ...t, building: null } : t)),
          scrap: { ...state.scrap, [tile.id]: salvageOf(state, def) },
          log: [`Took down a ${def.name}. It left a scrap pile: click it with Sell to clear it and salvage what we can.`, ...state.log].slice(0, 30),
        });
      }
      const refund = demolishRefund(def);
      const resources = { ...state.resources };
      for (const [k, v] of Object.entries(refund)) resources[k as keyof Resources] += v ?? 0;
      return withMeters({
        ...state,
        tiles: state.tiles.map((t) => (t.id === tile.id ? { ...t, building: null } : t)),
        resources,
        log: [`Sold a ${def.name}.`, ...state.log].slice(0, 30),
      });
    }

    case "setKeeper": {
      const tile = state.tiles[action.tileId];
      if (!tile || tile.building !== "campfire") return state;
      const rest = (state.untended ?? []).filter((id) => id !== tile.id);
      return withMeters({
        ...state,
        untended: action.on ? rest : [...rest, tile.id],
        log: [action.on ? "Someone will keep this fire lit." : "Nobody tends this fire now: relight it yourself.", ...state.log].slice(0, 30),
      });
    }

    case "relight": {
      const tile = state.tiles[action.tileId];
      if (!tile || tile.building !== "campfire" || isLit(state, tile) || state.resources.wood < RELIGHT_WOOD) {
        return state;
      }
      return withMeters({
        ...addTally(state, "relights", 1),
        fires: { ...state.fires, [tile.id]: burnTicks(state) },
        resources: { ...state.resources, wood: state.resources.wood - RELIGHT_WOOD },
        log: ["Relit the campfire.", ...state.log].slice(0, 30),
      });
    }

    case "setLogging": {
      const tile = state.tiles[action.tileId];
      if (!tile || tile.building !== "woodcutter") return state;
      return withMeters({
        ...state,
        logging: { ...state.logging, [tile.id]: action.mode },
        log: [
          action.mode === "selective"
            ? "Selective logging: half the wood, but the forest will last."
            : "Clear-cutting: full wood, but the forest will be stripped.",
          ...state.log,
        ].slice(0, 30),
      });
    }

    case "upgrade": {
      const tile = state.tiles[action.tileId];
      const target = tile?.building ? upgradeFor(state, tile.building) : null;
      if (!tile || !target || !canAfford(state, buildingCost(state, target))) return state;
      return withMeters({
        ...state,
        tiles: state.tiles.map((t) => (t.id === tile.id ? { ...t, building: target.id, worn: 0 } : t)),
        resources: spend(state.resources, buildingCost(state, target)),
        log: [`Upgraded to a ${target.name}.`, ...state.log].slice(0, 30),
        stats: { ...(state.stats ?? emptyStats()), built: (state.stats?.built ?? 0) + 1 },
      });
    }

    case "improve": {
      const tile = state.tiles[action.tileId];
      const next = tile ? improveNext(state, tile) : null;
      if (!tile || !next || next.needs || !canAfford(state, next.cost)) return state;
      return withMeters({
        ...state,
        tiles: state.tiles.map((t) => (t.id === tile.id ? { ...t, level: next.level } : t)),
        resources: spend(state.resources, next.cost),
        log: [
          `The ${BUILDINGS_BY_ID[tile.building!].name} is now ${next.name}: ${BUILDINGS_BY_ID[tile.building!].housing ? `room for ${homeRoom({ ...tile, level: next.level })} people` : `it makes ${Math.round(IMPROVE.boost * 100 * (next.level - 1))}% more`}.`,
          ...state.log,
        ].slice(0, 30),
      });
    }

    case "plant": {
      const tile = state.tiles[action.tileId];
      if (!tile) return state;
      const why = plantError(state, tile);
      // A click that can't plant says why (it used to do nothing).
      if (why) return { ...state, log: [`Can't plant there: ${why}.`, ...state.log].slice(0, 30) };
      const young = tile.terrain !== "forest";
      return withMeters({
        ...state,
        tiles: state.tiles.map((t) =>
          t.id !== tile.id
            ? t
            : young
              ? { ...t, terrain: "forest", height: terrainHeight("forest"), growth: 0.1 }
              : { ...t, growth: Math.min(1, t.growth + 0.3) },
        ),
        resources: spend(state.resources, PLANT_COST),
        planted: (state.planted ?? 0) + 1,
        log: [young ? "Planted saplings: a new forest will grow here." : "Planted saplings in the thinned forest.", ...state.log].slice(0, 30),
      });
    }

    case "dismissCutscene":
      return { ...state, cutscene: null };

    case "devCutscene":
      return state.dev && DISCOVERIES[action.id] ? { ...state, cutscene: action.id } : state;

    case "dismissLesson":
      return { ...state, lesson: null };

    case "devLesson": {
      if (!state.dev) return state;
      const seen = state.lessonsSeen ?? [];
      const nextLesson =
        LESSONS.find((l) => l.id === action.id) ?? LESSONS.find((l) => !seen.includes(l.id)) ?? LESSONS[0];
      return {
        ...state,
        lesson: nextLesson.id,
        lessonsSeen: seen.includes(nextLesson.id) ? seen : [...seen, nextLesson.id],
        lessonTick: state.tick,
      };
    }

    case "advanceEra":
      if (!readyForNextEra(state)) return state;
      return { ...state, debrief: makeDebrief(state, "era") };

    case "enterEra": {
      if (state.debrief?.kind !== "era" || !ERAS[state.era + 1]) return state;
      const era = state.era + 1;
      const intro = ERA_INTROS[era];
      const rebuilt = eraMakeover(state, era);
      return withMeters({
        ...withKingdoms({ ...state, era }),
        tiles: rebuilt.tiles,
        makeover: rebuilt.changed.length ? { tick: state.tick, tiles: rebuilt.changed } : null,
        era,
        year: ERAS[era].startYear,
        eraStartTick: state.tick,
        debrief: null,
        // Elder Ama welcomes the tribe to the new era (like a lesson).
        ...(intro ? { lesson: intro.id, lessonTick: state.tick } : {}),
        log: [...(rebuilt.text ? [rebuilt.text] : []), `${state.nation ?? "Your people"} enter the ${ERAS[era].name} era.`, ...state.log].slice(0, 30),
      });
    }

    case "devFinishEra": {
      // Stone Age: Agriculture and 12 people. Ancient: the legion beaten, Coinage
      // and 40 people. Classical: the drought over and the landmark finished.
      if (!state.dev || state.era > 4) return state;
      if (state.era === 3 || state.era === 4) {
        // Medieval: the plague over, Steam & Coal, 90 people. Industrial: the
        // climate crisis over, Computers, 150 people.
        const ready: GameState =
          state.era === 3
            ? { ...state, plague: null, plagueDone: true, researched: Array.from(new Set([...state.researched, "steam"])), population: Math.max(state.population, INDUSTRIAL_POPULATION) }
            : { ...state, climate: null, climateDone: true, researched: Array.from(new Set([...state.researched, "computers"])), population: Math.max(state.population, FUTURE_POPULATION) };
        return { ...ready, debrief: makeDebrief(ready, "era") };
      }
      if (state.era === 2) {
        const built = step({ ...state, droughtDone: true, drought: null }, { type: "devLandmark" });
        return { ...built, debrief: makeDebrief(built, "era") };
      }
      const ready: GameState =
        state.era === 0
          ? {
              ...state,
              researched: Array.from(new Set([...state.researched, "agriculture"])),
              population: Math.max(state.population, NEXT_ERA_POPULATION),
            }
          : {
              ...state,
              legion: null,
              legionDone: true,
              raid: state.raid?.roman ? null : state.raid,
              researched: Array.from(new Set([...state.researched, "coinage"])),
              population: Math.max(state.population, CLASSICAL_POPULATION),
            };
      return { ...ready, debrief: makeDebrief(ready, "era") };
    }

    case "caravan": {
      if (caravanError(state)) return state;
      return withMeters({
        ...addTally(state, "caravans", 1),
        caravans: [...(state.caravans ?? []), { start: state.tick, back: state.tick + CARAVAN.ticks }],
        resources: spend(state.resources, caravanCost(state)),
        log: [`A caravan set off for ${kingdomName(state, caravanPartner(state) ?? "steppe")}. It will be back in ${secs(CARAVAN.ticks)} s.`, ...state.log].slice(0, 30),
      });
    }

    case "chooseLandmark": {
      if (state.era !== 2 || !state.droughtDone || state.landmark) return state;
      return {
        ...state,
        landmark: { kind: action.kind, stage: 0, readyTick: 0 },
        log: [`We will build the ${LANDMARKS[action.kind].name}. Pick it in the build bar and place it.`, ...state.log].slice(0, 30),
      };
    }

    case "buildStage": {
      const l = state.landmark;
      const cost = nextStageCost(state);
      if (!l || !cost || stageError(state)) return state;
      return withMeters({
        ...state,
        landmark: { ...l, stage: l.stage + 1, readyTick: state.tick + LANDMARK.stageTicks },
        resources: spend(state.resources, cost),
        log: [`Work on stage ${l.stage + 1} of the ${LANDMARKS[l.kind].name} has begun.`, ...state.log].slice(0, 30),
      });
    }

    case "gift": {
      if (giftError(state, action.kingdom)) return state;
      const cost = giftCost(state, action.kingdom);
      const sent = changeMood(addTally(state, "gifts", 1), { [action.kingdom]: DIPLOMACY.gift.mood });
      return withMeters({
        ...sent,
        kingdoms: { ...sent.kingdoms!, [action.kingdom]: { ...sent.kingdoms![action.kingdom], giftTick: state.tick } },
        resources: spend(state.resources, cost),
        log: [`We sent gifts to ${kingdomName(state, action.kingdom)}. They were pleased.`, ...state.log].slice(0, 30),
      });
    }

    case "treaty": {
      if (treatyError(state, action.kingdom)) return state;
      const k = state.kingdoms![action.kingdom];
      return withMeters({
        ...state,
        kingdoms: { ...state.kingdoms!, [action.kingdom]: { ...k, treaty: true } },
        resources: spend(state.resources, { currency: DIPLOMACY.treaty.coins }),
        log: [`A treaty with ${kingdomName(state, action.kingdom)}! Trade every day, and no war while it holds.`, ...state.log].slice(0, 30),
      });
    }

    case "raidKingdom":
      return kingdomRaidError(state, action.kingdom) ? state : breakPeace(raidKingdom(state, action.kingdom), action.kingdom);

    case "clearArea": {
      const tile = state.tiles[action.tileId];
      if (!tile || clearAreaError(state, tile)) return state;
      const area = clearArea(state, tile);
      if (!area.length) return state;
      const ids = new Set(area.map((t) => t.id));
      const wood = area.reduce((sum, t) => sum + clearLandWood(t), 0);
      return withMeters({
        ...state,
        tiles: state.tiles.map((t) => (ids.has(t.id) ? { ...t, terrain: "grass" as const, height: terrainHeight("grass"), growth: 0 } : t)),
        resources: { ...state.resources, wood: state.resources.wood + wood },
        modifiers: { ...state.modifiers, sustainability: state.modifiers.sustainability - CLEAR_LAND.sustainability * area.length },
        log: [`Cleared ${area.length} tile${area.length === 1 ? "" : "s"} of forest into open grassland (+${wood} wood).`, ...state.log].slice(0, 30),
      });
    }

    case "conquer":
      return conquestError(state, action.kingdom) ? state : breakPeace(conquer(state, action.kingdom), action.kingdom);

    case "assault": {
      const error = action.mode === "raid" ? kingdomRaidError(state, action.kingdom) : conquestError(state, action.kingdom);
      if (error || state.mp) return state;
      // General mode: first our fleet meets theirs at sea. With ships on
      // both sides, the player commands ours, a round at a time.
      if (state.mode === "general") {
        const seed = state.seed + state.tick * 89;
        const input = seaInput(state, action.kingdom, mulberry32(seed));
        if (input.ours > 0 && input.theirs > 0)
          return { ...state, assault: { kingdom: action.kingdom, mode: action.mode, tick: state.tick, seaPlay: { seed: seed + 1, input, orders: [] } } };
      }
      const sea = state.mode === "general" ? seaFight(state, action.kingdom, mulberry32(state.seed + state.tick * 89)) : null;
      const fought = sea && (sea.ours || sea.theirs) ? sea : null;
      const at = fought ? sinkTheirs({ ...state, warships: warshipsOf(state) - fought.lost }, action.kingdom, fought.sunk) : state;
      return {
        ...at,
        assault: { kingdom: action.kingdom, mode: action.mode, tick: state.tick, sea: fought ? { ours: fought.ours, theirs: fought.theirs, sunk: fought.sunk, lost: fought.lost, shell: fought.shell, drowned: fought.drowned, battle: fought.battle } : undefined },
        log: fought ? [seaFightNews(state, action.kingdom, fought), ...state.log].slice(0, 30) : state.log,
      };
    }

    case "declareWar": {
      if (declareWarError(state, action.kingdom) || !state.general) return state;
      const k = state.kingdoms![action.kingdom];
      const g = state.general;
      return withMeters(advanceOrders({
        ...state,
        general: { ...g, war: [...g.war, action.kingdom], favour: Math.min(100, g.favour + GENERAL.favour.declare) },
        kingdoms: { ...state.kingdoms!, [action.kingdom]: { ...k, treaty: false, port: false, mood: Math.min(k.mood, DIPLOMACY.hostile - 20) } },
        log: [`By order of King ${g.king}, we declare war on ${kingdomName(state, action.kingdom)}! Their armies will come for us too.${pactOf(state, action.kingdom) ? ` Their ally, ${kingdomName(state, pactOf(state, action.kingdom)!)}, will join them.` : ""}`, ...state.log].slice(0, 30),
      }));
    }

    case "garrison":
    case "calmLand":
    case "relieveSiege":
    case "plotChoice":
      return withMeters(lateAction(state, action));

    case "conspire":
    case "swayTroops":
    case "strikeCoup":
    case "coupSeen":
      return coupAction(state, action);

    case "askKing": {
      const g = state.general;
      if (!g || askKingError(state)) return state;
      const gold = kingsGrant(state);
      return withMeters({
        ...state,
        general: { ...g, askedAt: state.tick, favour: Math.max(0, g.favour - GENERAL.ask.cost) },
        resources: gain(state.resources, { currency: gold }),
        log: [`King ${g.king} grumbles, but sends ${gold} ${coinName(state)}.`, ...state.log].slice(0, 30),
      });
    }

    case "buySiege": {
      const g = state.general;
      if (!g || siegeError(state)) return state;
      return withMeters({
        ...state,
        general: { ...g, siege: g.siege + 1 },
        resources: spend(state.resources, siegeCost(state)),
        log: [`A siege engine is built: ${g.siege + 1} ready for the next conquest.`, ...state.log].slice(0, 30),
      });
    }

    case "drillArmy": {
      const g = state.general;
      if (!g || drillError(state)) return state;
      const before = drillName(state);
      const next = { ...state, general: { ...g, drill: Math.min(100, (g.drill ?? 0) + GENERAL.drill.gain * drillTeach(state)), drilledAt: state.tick }, resources: spend(state.resources, drillCost(state)) };
      const after = drillName(next);
      return withMeters({ ...next, log: [after !== before ? `Drill in the yard: our army is ${after.toLowerCase()} now!` : "Drill in the yard: marching, blocks and blades.", ...state.log].slice(0, 30) });
    }

    case "study": {
      const g = state.general;
      const x = warStudy(action.id);
      if (!g || !x || studyError(state, action.id)) return state;
      return withMeters({
        ...state,
        general: { ...g, studied: [...(g.studied ?? []), x.id] },
        resources: spend(state.resources, { currency: x.cost }),
        log: [`War studies: ${x.name}. ${x.detail}.`, ...state.log].slice(0, 30),
      });
    }

    case "kingWords":
      return withMeters(kingHears(state, action.text, action.tone));

    case "kingSentence":
      return withMeters(kingSentence(state, action.kind));

    case "petition":
      return withMeters(petition(state, action.id, action.quality));

    case "buyArms": {
      const g = state.general;
      const a = armoury(action.id);
      if (!g || !a || armsError(state, action.id)) return state;
      return withMeters({
        ...state,
        general: { ...g, arms: [...(g.arms ?? []), a.id] },
        resources: spend(state.resources, warCost(state, a.cost)),
        log: [`The smiths are done: ${a.name.toLowerCase()} for the whole army.`, ...state.log].slice(0, 30),
      });
    }

    case "seaOrder":
    case "seaAuto": {
      const a = state.assault;
      const play = a?.seaPlay;
      if (!a || !play) return state;
      if (action.type === "seaAuto") {
        const done = seaPlayed(play, false);
        return seaSettled(state, play.input, done);
      }
      const next = { ...play, orders: [...play.orders, action.order] };
      const battle = seaPlayed(next);
      return battle.pending ? { ...state, assault: { ...a, seaPlay: next } } : seaSettled(state, play.input, battle);
    }

    case "assaultCancel": {
      // Called off at sea: what was fought so far counts (we break off).
      const play = state.assault?.seaPlay;
      const settled = play && play.orders.length ? seaSettled(state, play.input, seaPlayed({ ...play, orders: [...play.orders, "retreat"] }, false)) : state;
      return state.assault ? { ...settled, assault: null, log: ["We called the attack off.", ...settled.log].slice(0, 30) } : state;
    }

    case "assaultAuto": {
      // Leave it to the warriors after all: the dice decide, as before (any
      // sea battle still going is left to our captains).
      const play = state.assault?.seaPlay;
      const sailed = play ? seaSettled(state, play.input, seaPlayed(play, false)) : state;
      const a = sailed.assault;
      if (!a) return state;
      const done = { ...sailed, assault: null };
      return breakPeace(a.mode === "raid" ? raidKingdom(done, a.kingdom) : conquer(done, a.kingdom), a.kingdom);
    }

    case "assaultBattle": {
      const a = state.assault;
      if (!a) return state;
      const setup = assaultSetup(state, a, action.placements);
      if (!setup.ours.length) return state;
      const result = runBattle(setup, (action.orders ?? []).slice(0, 4000));
      const { scale } = assaultRoster(state, a.mode);
      const lost = (k: "spearman" | "archer" | "rider" | "merc" | "warrior", have: number) => Math.min(have, Math.round((result.fell[k] ?? 0) * scale));
      const spears = lost("spearman", spearmenOf(state));
      const archers = lost("archer", archersOf(state));
      const riders = lost("rider", ridersOf(state));
      const mercs = lost("merc", mercsOf(state));
      const fell = Math.max(result.won ? 0 : 1, lost("warrior", plainWarriors(state)) + spears + archers + riders);
      const done: GameState = {
        ...state,
        assault: null,
        spearmen: spearmenOf(state) - spears,
        archers: archersOf(state) - archers,
        riders: ridersOf(state) - riders,
        mercs: state.mercs && result.won ? { ...state.mercs, count: Math.max(0, mercsOf(state) - mercs) } : state.mercs && a.mode === "conquer" ? null : state.mercs,
      };
      // Each of their figures stands for this many of them.
      const men = a.mode === "raid" ? kingdomRaidDefense(state, a.kingdom) : kingdomDefense(state, a.kingdom);
      const slain = result.theirsFell * (men / Math.max(1, setup.theirs.filter((p) => !FIGHTERS[p.kind].still).length));
      const fought = a.mode === "raid" ? raidKingdom(done, a.kingdom, { won: result.won, fell, slain }) : conquer(done, a.kingdom, { won: result.won, fell, slain });
      const after = result.won ? takePrisoners(fought, caughtIn(result, scale), a.kingdom, kingdomName(state, a.kingdom)) : fought;
      const paid = captainSpoils(after, result, setup);
      return breakPeace({ ...paid, log: [`You led the attack${result.fell.chief ? "; the chief was wounded, but will mend" : ""}.`, ...paid.log].slice(0, 30) }, a.kingdom);
    }

    case "openPort": {
      if (portError(state, action.kingdom)) return state;
      const name = kingdomName(state, action.kingdom);
      const pleased = changeMood(state, { [action.kingdom]: PORT.mood });
      return withMeters({
        ...pleased,
        kingdoms: { ...pleased.kingdoms!, [action.kingdom]: { ...pleased.kingdoms![action.kingdom], port: true } },
        resources: spend(state.resources, PORT.cost),
        portOpened: { kingdom: action.kingdom, tick: state.tick },
        log: [`We opened a port on ${name}'s island: our ships dock there and trade.`, ...state.log].slice(0, 30),
      });
    }

    case "buildWarship": {
      if (warshipError(state)) return state;
      return withMeters({
        ...state,
        warships: warshipsOf(state) + 1,
        resources: spend(state.resources, warshipCost(state)),
        log: [`A new ${warshipName(state).toLowerCase()} joins the fleet. Warships meet raiders at sea before they land.`, ...state.log].slice(0, 30),
      });
    }

    case "joinCouncil": {
      const c = state.council;
      if (!c || c.joined) return state;
      const all = Object.fromEntries(councilMembers(state).map((id) => [id, COUNCIL.mood.join]));
      return withMeters({
        ...changeMood(state, all),
        council: { ...c, joined: true, standing: Math.max(c.standing, 0) + COUNCIL.join },
        log: ["We joined the Council of Islands. Its resolutions bind us now, and the other peoples are glad.", ...state.log].slice(0, 30),
      });
    }

    case "leaveCouncil": {
      const c = state.council;
      if (!c?.joined || c.vote) return state;
      return withMeters({
        ...state,
        council: { ...c, joined: false, standing: Math.max(-100, c.standing + COUNCIL.leave) },
        log: ["We left the Council of Islands. The other peoples are not pleased.", ...state.log].slice(0, 30),
      });
    }

    case "councilVote": {
      const c = state.council;
      if (!c?.vote) return state;
      const { law, votes } = c.vote;
      const yes = Object.values(votes).filter(Boolean).length + (action.yes ? 1 : 0);
      const no = Object.keys(votes).length + 1 - yes;
      const passed = yes > no;
      // Members who voted as we did are pleased; the others a little put out.
      const moods = Object.fromEntries(Object.entries(votes).map(([id, v]) => [id, v === action.yes ? COUNCIL.mood.agree : COUNCIL.mood.disagree]));
      let next: GameState = changeMood(state, moods);
      const standing = Math.max(-100, Math.min(100, c.standing + (action.yes === passed ? COUNCIL.majority : 0)));
      next = { ...next, council: { ...c, vote: null, standing, last: { law, passed, yes, no, ours: action.yes } } };
      const line = `The Council voted on ${LAWS[law].name}: ${yes} for, ${no} against. ${passed ? "It passed" : "It failed"}${passed ? `: ${LAWS[law].keep}` : "."}`;
      next = { ...next, log: [line, ...next.log].slice(0, 30) };
      return withMeters(passed ? passLaw(next, law) : next);
    }

    case "contact": {
      const c = state.contact;
      if (!c) return state;
      const id = c.kingdom;
      const info = kingdomInfo(state, id);
      const done = { ...state, contact: null };
      const say = (s: GameState, line: string) => ({ ...s, log: [line, ...s.log].slice(0, 30) });
      if (action.choice === "gifts") {
        const cost = giftCost(state, id);
        if (!canAfford(state, cost)) return state;
        return withMeters(changeMood(say({ ...done, resources: spend(state.resources, cost) }, `We greeted ${info.name} with gifts. They were delighted.`), { [id]: CONTACT.gifts }));
      }
      if (action.choice === "stories") {
        const warm = info.temper === "traders" || info.temper === "peaceful";
        return withMeters(
          changeMood(
            say({ ...done, resources: { ...state.resources, knowledge: state.resources.knowledge + CONTACT.knowledge } }, `Around a shared fire we swapped stories with ${info.name} (+${CONTACT.knowledge} Knowledge).`),
            { [id]: warm ? CONTACT.storiesWarm : CONTACT.stories },
          ),
        );
      }
      if (action.choice === "spears") {
        // Proud and warlike peoples respect strength; the others are scared off.
        const strong = defenseStrength(state) >= kingdomRaidDefense(state, id);
        const respect = info.temper === "proud" || info.temper === "warlike";
        const by = strong ? (respect ? CONTACT.respect : -CONTACT.respect) : CONTACT.laughed;
        return withMeters(
          changeMood(
            say(
              { ...done, modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + (strong ? 3 : -3) } },
              strong
                ? respect
                  ? `We showed ${info.name} our spears. They nodded: they respect strength.`
                  : `We showed ${info.name} our spears. They backed away, frightened.`
                : `We showed ${info.name} our spears. They laughed at how few we are.`,
            ),
            { [id]: by },
          ),
        );
      }
      return done;
    }

    case "ruins": {
      const r = state.ruinsSearch;
      if (!r) return state;
      const find = ruinsFind(state, r.island);
      const name = (state.world && isleById(state.world.seed, r.island)?.name) || "the island";
      const done: GameState = { ...state, ruinsSearch: null, ruinsFound: [...(state.ruinsFound ?? []), r.island] };
      const gain = (s: GameState, times: number) => {
        let next: GameState = { ...s, resources: { ...s.resources } };
        for (const [k, v] of Object.entries(find.gain)) next.resources[k as keyof Resources] += (v ?? 0) * times;
        if (find.reveal) {
          // An old map: it shows the sea around the next island out.
          const isle = state.world ? isleById(state.world.seed, r.island) : null;
          const far = isle ? state.tiles.filter((t) => !t.revealed && Math.hypot(t.x - isle.x, t.z - isle.z) > 20).sort((a, b) => Math.hypot(a.x - isle.x, a.z - isle.z) - Math.hypot(b.x - isle.x, b.z - isle.z))[0] : undefined;
          if (far) {
            const tiles = next.tiles.map((t) => ({ ...t }));
            revealAround(tiles, tiles[far.id], find.reveal);
            next = { ...next, tiles };
          }
        }
        return next;
      };
      const say = (s: GameState, line: string) => ({ ...s, log: [line, ...s.log].slice(0, 30) });
      const what = Object.entries(find.gain).map(([k, v]) => `${v} ${k === "currency" ? "coins" : k}`).join(", ");
      if (action.choice === "careful") return withMeters(say(gain(done, 1), `Searching the ruins on ${name} with care, we found ${find.text} (${what}).`));
      if (action.choice === "dig") {
        const lucky = mulberry32(state.seed + state.tick * 43 + r.island)() < RUINS_DIG.luck;
        if (lucky) return withMeters(say(gain(done, 2), `We dug deep under the ruins on ${name} and found twice as much: ${find.text}!`));
        return withMeters(
          say(
            bumpStats({ ...done, population: Math.max(1, state.population - 1), modifiers: { ...state.modifiers, happiness: state.modifiers.happiness - RUINS_DIG.mood } }, (st) => {
              st.deaths.accident = (st.deaths.accident ?? 0) + 1;
            }),
            `We dug too deep: the old walls on ${name} came down. One of the diggers didn't get out, and whatever was there is buried for good.`,
          ),
        );
      }
      return withMeters(say({ ...done, modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + RUINS_DIG.honour } }, `We left the ruins on ${name} in peace. Our people tell stories of the old ones there (+${RUINS_DIG.honour} happiness).`));
    }

    case "canoe": {
      if (canoeError(state)) return state;
      const picked = action.tileId !== undefined ? state.tiles[action.tileId] : undefined;
      if (action.tileId !== undefined && (!picked || canoeTargetError(state, picked))) return state;
      const tree = bigTree(state)!;
      // Sent to a spot near the Southern Isles (or with no spot, while they are
      // still unfound): it finds them. Anywhere else: fish and map the sea.
      const isles = !state.world && !(state.outposts ?? []).includes(CANOE.island) && state.tiles.some((t) => t.island === CANOE.island);
      const nearIsles = picked ? (state.world ? !!landNear(state, picked) : isles && state.tiles.some((t) => t.island === CANOE.island && hexDistance(t, picked) <= 2)) : false;
      const kind = picked ? (nearIsles ? "explore" : "fish") : canoeTrip(state);
      const trip = picked ? canoeTicks(state, picked) : CANOE.ticks;
      const tiles = state.tiles.map((t) => (t.id === tree.id ? { ...t, growth: Math.max(0.02, t.growth - CANOE.tree) } : t));
      return withMeters({
        ...addTally(state, "canoes", 1),
        tiles,
        canoes: [...(state.canoes ?? []), { start: state.tick, back: state.tick + trip, kind, tile: picked?.id, dock: picked ? nearestDock(state, picked)?.id : undefined }],
        resources: spend(state.resources, CANOE.cost),
        log: [
          `A big tree was felled for a canoe, and it set off ${kind === "explore" ? (state.world ? "to land on the island you pointed at" : "to look for the islands to the south") : picked ? "to fish and explore where you pointed" : "to fish the open sea"}. Back in ${secs(trip)} s.`,
          ...state.log,
        ].slice(0, 30),
      });
    }

    case "ship": {
      if (shipError(state)) return state;
      if (state.world) {
        const picked = action.tileId !== undefined ? state.tiles[action.tileId] : undefined;
        if (action.tileId !== undefined && (!picked || shipTargetError(state, picked))) return state;
        return withMeters({
          ...addTally(state, "ships", 1),
          ships: [...(state.ships ?? []), { start: state.tick, back: state.tick + shipTicks(state), tile: picked?.id }],
          resources: spend(state.resources, shipCost(state)),
          log: [`A ship set sail ${picked ? "for where you pointed" : "to trade"}. It will be back in ${secs(shipTicks(state))} s.`, ...state.log].slice(0, 30),
        });
      }
      const voyage = nextVoyage(state);
      const where = voyage ? (voyage.kind === "outpost" ? "to look for new land" : "to find the kingdoms' coasts") : "to trade";
      return withMeters({
        ...addTally(state, "ships", 1),
        ships: [...(state.ships ?? []), { start: state.tick, back: state.tick + shipTicks(state) }],
        resources: spend(state.resources, shipCost(state)),
        log: [`A ship set sail ${where}. It will be back in ${secs(shipTicks(state))} s.`, ...state.log].slice(0, 30),
      });
    }

    case "crushRebels": {
      const r = state.rebellion;
      if (!r || r.stage !== "risen" || state.soldiers < 1) return state;
      const odds = crushOdds(state);
      const won = mulberry32(state.seed + state.tick * 41)() < odds;
      // Warriors lost: more when the rebels are strong compared with us.
      const lost = Math.min(state.soldiers, Math.ceil(state.soldiers * (won ? 0.5 : 0.8) * (1 - odds)));
      const killed = won ? r.rebels : Math.ceil(r.rebels / 3);
      const after = bumpStats(
        {
          ...state,
          soldiers: state.soldiers - lost,
          population: Math.max(1, state.population - lost),
          modifiers: { ...state.modifiers, happiness: state.modifiers.happiness - REBELLION.crushMood },
        },
        (st) => {
          st.deaths.battle += lost + killed;
        },
      );
      return withMeters(
        won
          ? endRebellion(after, `The rebellion was crushed. ${killed} rebels and ${lost} of our warriors died, and the town is shaken (−${REBELLION.crushMood} happiness).`)
          : endRebellion(
              { ...after, resources: { ...after.resources, food: after.resources.food * (1 - REBELLION.sack), currency: after.resources.currency * (1 - REBELLION.sack) } },
              `Our warriors were beaten (${lost} died). The rebels sacked the stores and left for good.`,
            ),
      );
    }

    case "meetDemands": {
      const r = state.rebellion;
      const cost = rebelDemands(state);
      if (!r || r.stage !== "risen" || !canAfford(state, cost)) return state;
      return withMeters(
        endRebellion(
          {
            ...state,
            resources: spend(state.resources, cost),
            population: state.population + r.rebels,
            modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + REBELLION.demandMood },
          },
          `We met the rebels' demands. They put down their arms and went home (+${REBELLION.demandMood} happiness).`,
        ),
      );
    }

    case "devRebellion": {
      // Unrest now, or straight to the rising (any era, for testing).
      if (!state.dev || state.rebellion) return state;
      const brewing: GameState = {
        ...state,
        rebellion: { stage: "brewing", riseTick: action.when === "now" ? state.tick : state.tick + REBELLION.warnTicks, rebels: 0, tile: state.startTile, sackTick: 0 },
        log: ["Dev: unrest in the streets.", ...state.log].slice(0, 30),
      };
      // Rise even if people are happy enough right now.
      return withMeters(action.when === "now" ? { ...updateRebellion({ ...brewing, meters: { ...brewing.meters, happiness: 0 } }), meters: state.meters } : brewing);
    }

    case "harbour": {
      // Close the harbour against the plague (or open it again).
      const p = state.plague;
      if (!p || p.closed === action.closed) return state;
      const first = action.closed && p.closedTick === undefined;
      const next = first ? changeMood(state, Object.fromEntries(Object.keys(state.kingdoms ?? { steppe: 0, reach: 0 }).map((id) => [id, DIPLOMACY.closeHarbourMood]))) : state;
      return withMeters({
        ...next,
        plague: { ...p, closed: action.closed, closedTick: action.closed ? p.closedTick ?? state.tick : p.closedTick },
        log: [
          action.closed
            ? "The harbour is closed: no ship may land. Trade has stopped, and our neighbours are not pleased."
            : "The harbour is open again. Ships and trade are back, and so is the risk.",
          ...state.log,
        ].slice(0, 30),
      });
    }

    case "devLandmark": {
      // Pick the Great Library if nothing is chosen, place it and finish it.
      if (!state.dev) return state;
      const kind = state.landmark?.kind ?? "library";
      let tile = state.landmark?.tile !== undefined ? state.tiles[state.landmark.tile] : null;
      const home = state.tiles[state.startTile];
      if (!tile) {
        const probe: GameState = { ...state, landmark: { kind, stage: 0, readyTick: 0 }, resources: { food: 1e6, wood: 1e6, stone: 1e6, knowledge: 1e6, currency: 1e6 } };
        tile =
          state.tiles
            .filter((t) => !placementError(probe, t, BUILDINGS_BY_ID[kind]))
            .sort((a, b) => hexDistance(a, home) - hexDistance(b, home))[0] ?? null;
      }
      if (!tile) return state;
      const tileId = tile.id;
      return withMeters({
        ...state,
        droughtDone: state.droughtDone || state.era >= 2,
        drought: null,
        landmark: { kind, stage: 3, tile: tileId, readyTick: state.tick },
        tiles: state.tiles.map((t) => (t.id === tileId ? { ...t, building: kind, worn: 0 } : t)),
        log: [`Dev: the ${LANDMARKS[kind].name} is finished.`, ...state.log].slice(0, 30),
      });
    }

    case "devClimate": {
      // soon: the warning now, 20 s to go. now: it strikes next tick. end: it passes next tick.
      if (!state.dev || state.era !== 4 || state.climateDone) return state;
      const soon = state.tick + (action.when === "now" ? 1 : 13);
      const c = state.climate ?? { warnTick: state.tick, startTick: soon, endTick: soon + CLIMATE.ticks, deaths: 0 };
      const climate =
        action.when === "end"
          ? { ...c, startTick: Math.min(c.startTick, state.tick), endTick: state.tick + 1 }
          : { ...c, warnTick: state.tick, startTick: soon, endTick: soon + CLIMATE.ticks };
      return withMeters({ ...state, climate, nextRaidTick: Number.MAX_SAFE_INTEGER, log: [`Dev: climate crisis ${action.when}.`, ...state.log].slice(0, 30) });
    }

    case "devCarbon":
      if (!state.dev) return state;
      return withMeters({ ...state, carbon: Math.max(CARBON.start, (state.carbon ?? CARBON.start) + action.by) });

    case "devPlague": {
      // soon: sailors warn now, 20 s to go. now: it arrives now. end: it passes next tick.
      if (!state.dev || state.era !== 3 || state.plagueDone) return state;
      const soon = state.tick + (action.when === "now" ? 0 : 13);
      const p = state.plague ?? { warnTick: state.tick, startTick: soon, endTick: soon + PLAGUE.ticks, closed: false, deaths: 0 };
      const plague =
        action.when === "end"
          ? { ...p, startTick: Math.min(p.startTick, state.tick), endTick: state.tick + 1 }
          : { ...p, warnTick: state.tick, startTick: soon, endTick: soon + PLAGUE.ticks };
      return withMeters({ ...state, plague, nextRaidTick: Number.MAX_SAFE_INTEGER, log: [`Dev: plague ${action.when}.`, ...state.log].slice(0, 30) });
    }

    case "devShipBack":
      if (!state.dev) return state;
      return withMeters(returnShips({ ...state, ships: (state.ships ?? []).map((s) => ({ ...s, back: state.tick })) }));

    case "devMood":
      if (!state.dev || !state.kingdoms) return state;
      return withMeters(changeMood(state, { [action.kingdom]: action.by }));

    case "repair": {
      const tile = state.tiles[action.tileId];
      if (!tile?.building || !(tile.worn ?? 0)) return state;
      const cost = repairCost(state, tile);
      if (!canAfford(state, cost)) return state;
      return withMeters({
        ...state,
        tiles: state.tiles.map((t) => (t.id === tile.id ? { ...t, worn: 0 } : t)),
        resources: spend(state.resources, cost),
        log: [`Repaired the ${BUILDINGS_BY_ID[tile.building].name}.`, ...state.log].slice(0, 30),
      });
    }

    case "devWear":
      // Wear every building most of the way down, to test repairs.
      if (!state.dev) return state;
      return withMeters({
        ...state,
        tiles: state.tiles.map((t) => (t.building && t.building !== "campfire" ? { ...t, worn: Math.min(1, (t.worn ?? 0) + 0.8) } : t)),
        log: ["Dev: every building is badly worn.", ...state.log].slice(0, 30),
      });

    case "devDisaster": {
      // Warn now; it strikes 3 ticks later. A landslide needs a stripped slope.
      if (!state.dev || state.disaster) return state;
      const started = startDisaster(state, action.kind, mulberry32(state.seed + state.tick * 71), 3);
      return started === state ? { ...state, log: ["Dev: no stripped slope with buildings below for a landslide.", ...state.log].slice(0, 30) } : started;
    }

    case "devCaravanBack":
      if (!state.dev) return state;
      return withMeters(returnCaravans({ ...state, caravans: (state.caravans ?? []).map((c) => ({ ...c, back: state.tick })) }));

    case "devBeatLegion":
      // Skip the Roman legion: as if it had just been beaten.
      if (!state.dev || state.era !== 1 || state.legionDone) return state;
      return withMeters({
        ...state,
        legion: null,
        raid: state.raid?.roman ? null : state.raid,
        legionDone: true,
        legionBeatenTick: state.tick,
        legionBeatenYear: state.year,
        nextRaidTick: state.tick + RAID_GAP.base,
        log: ["Dev: the Roman legion is beaten.", ...state.log].slice(0, 30),
      });

    case "devDrought": {
      // soon: the elders warn now, 20 s to go. now: it starts now. end: the rains come next tick.
      if (!state.dev || state.era !== 2 || state.droughtDone) return state;
      const soon = state.tick + (action.when === "now" ? 0 : 13);
      const d = state.drought ?? { warnTick: state.tick, startTick: soon, endTick: soon + DROUGHT.ticks };
      const drought =
        action.when === "end"
          ? { ...d, startTick: Math.min(d.startTick, state.tick), endTick: state.tick + 1 }
          : { warnTick: state.tick, startTick: soon, endTick: soon + DROUGHT.ticks };
      return withMeters({
        ...state,
        drought,
        nextRaidTick: Number.MAX_SAFE_INTEGER,
        log: [`Dev: drought ${action.when}.`, ...state.log].slice(0, 30),
      });
    }

    case "devRomans":
      if (!state.dev || state.era !== 1 || state.legionDone) return state;
      return {
        ...state,
        legion: { size: legionSize(state), arriveTick: state.tick + 3 },
        nextRaidTick: Number.MAX_SAFE_INTEGER,
        log: ["Dev: the Roman legion is almost here.", ...state.log].slice(0, 30),
      };

    case "dismissDebrief":
      return state.debrief?.kind === "final" ? { ...state, debrief: null } : state;

    case "commandBattle": {
      const raid = state.raid;
      if (!raid || !commanding(state) || !canCommand(state)) return state;
      const setup = commandSetup(state, raid, action.placements);
      if (!setup.ours.length) return state;
      const result = runBattle(setup, (action.orders ?? []).slice(0, 4000));
      const { scale } = battleRoster(state);
      const lost = (k: "spearman" | "archer" | "rider" | "merc" | "warrior", have: number) => Math.min(have, Math.round((result.fell[k] ?? 0) * scale));
      const spears = lost("spearman", spearmenOf(state));
      const archers = lost("archer", archersOf(state));
      const riders = lost("rider", ridersOf(state));
      const mercs = lost("merc", mercsOf(state));
      const losses = Math.min(state.soldiers, lost("warrior", plainWarriors(state)) + spears + archers + riders);
      const hurt = result.fell.chief ? "The chief was wounded, but will mend. " : "";
      // The archers and riders who fell, and the mercenaries (who leave if the line broke).
      const after = {
        ...state,
        archers: archersOf(state) - archers,
        riders: ridersOf(state) - riders,
        mercs: state.mercs && result.won ? { ...state.mercs, count: Math.max(0, mercsOf(state) - mercs) } : null,
      };
      if (raid.roman) {
        const size = raid.legion ?? Math.round(raid.strength / ROMAN_LEGION.strengthEach);
        const theirsLost = Math.round((result.theirsFell / Math.max(1, setup.theirs.length)) * size);
        const note = result.won ? `You led the fight. ${hurt}` : `You led the fight, but the line broke. ${hurt}`;
        return withMeters(resolveLegion(after, { won: result.won, lost: losses, theirsLost, note }));
      }
      const each = raid.strength / Math.max(1, setup.theirs.length);
      return withMeters(
        slew(
          result.won
            ? captainSpoils(raidWon(after, raid, losses, spears, false, `You led the fight. ${hurt}`, caughtIn(result, each)), result, setup)
            : raidLost(after, raid, losses, spears, false, `You led the fight, but the line broke. ${hurt}`),
          result.theirsFell * each,
        ),
      );
    }

    case "pows": {
      const p = state.pows;
      if (!p || p.workUntil) return state;
      if (action.choice === "ransom") {
        const coins = powRansom(state);
        if (!coins || !p.kingdom) return state;
        const pleased = changeMood(state, { [p.kingdom]: POWS.mood.ransom });
        return withMeters({
          ...pleased,
          pows: null,
          resources: gain(state.resources, { currency: coins }),
          log: [`${capital(p.from)} paid ${coins} ${ERAS[state.era].currency.toLowerCase()} to have their ${p.count} people back.`, ...state.log].slice(0, 30),
        });
      }
      if (action.choice === "work") {
        return withMeters({
          ...state,
          pows: { ...p, workUntil: state.tick + POWS.workTicks },
          modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + POWS.happiness.work },
          log: [`The ${p.count} prisoners are put to work cutting wood and stone, then they go home.`, ...state.log].slice(0, 30),
        });
      }
      // Set free: their people are grateful; raiders with nowhere to go may stay.
      const stay = p.kingdom ? 0 : Math.floor(p.count * POWS.stay);
      const freed = p.kingdom ? changeMood(state, { [p.kingdom]: POWS.mood.free }) : state;
      return withMeters({
        ...freed,
        pows: null,
        population: state.population + stay,
        modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + POWS.happiness.free },
        log: [
          stay ? `We set the prisoners free. ${stay} of them chose to stay and live with us.` : `We set the ${p.count} prisoners free. ${capital(p.from)} won't forget it.`,
          ...state.log,
        ].slice(0, 30),
      });
    }

    case "autoBattle":
      // Leave it to the warriors after all: the usual fight, starting now.
      return state.raid && commanding(state) ? { ...state, raid: { ...state.raid, response: "fight", fightStart: state.tick } } : state;

    case "strikeBack": {
      if (!action.go) return state.strikeOffer ? { ...state, strikeOffer: null } : state;
      if (strikeError(state)) return state;
      const { sent, spears } = strikeParty(state);
      return {
        ...state,
        strikeOffer: null,
        strike: { start: state.tick, back: state.tick + STRIKE.ticks, sent, spears, strength: state.strikeOffer!.strength, fromTile: state.strikeOffer!.fromTile },
        soldiers: state.soldiers - sent,
        spearmen: 0,
      };
    }

    case "raidResponse": {
      const raid = state.raid;
      if (!raid || raid.roman || raid.fightStart !== undefined || raid.response) return state;
      if (action.choice === "command" && !canCommand(state)) return state;
      if (action.choice === "tribute") {
        const price = tributeCost(raid);
        if (state.resources.food < price) return state;
        return withMeters({
          ...state,
          raid: null,
          resources: { ...state.resources, food: state.resources.food - price },
          nextRaidTick: state.nextRaidTick - RAID_RESPONSE.tributeSooner,
          log: [`We paid ${price} food. The raiders sailed away, but they will be back sooner.`, ...state.log].slice(0, 30),
        });
      }
      if (action.choice === "tributeCoins") {
        const price = tributeCoins(raid);
        if (state.resources.currency < price) return state;
        return withMeters({
          ...state,
          raid: null,
          resources: { ...state.resources, currency: state.resources.currency - price },
          nextRaidTick: state.nextRaidTick - RAID_RESPONSE.tributeSooner,
          log: [`We paid ${price} ${ERAS[state.era].currency.toLowerCase()}. The raiders sailed away, but they will be back sooner.`, ...state.log].slice(0, 30),
        });
      }
      return { ...state, raid: { ...raid, response: action.choice } };
    }

    case "sell": {
      const offer = sellOffer(state, action.give);
      if (state.tutorialStep < TUTORIAL.length || state.resources[action.give] < offer.amount) return state;
      return {
        ...state,
        resources: {
          ...state.resources,
          [action.give]: state.resources[action.give] - offer.amount,
          currency: state.resources.currency + offer.coins,
        },
        sellPrice: Math.max(0.3, (state.sellPrice ?? 1) - SELL.fall),
        log: [`Sold ${offer.amount} ${action.give} for ${offer.coins} ${ERAS[state.era].currency.toLowerCase()}.`, ...state.log].slice(0, 30),
      };
    }

    case "trade": {
      if (state.tutorialStep < TUTORIAL.length || state.resources.currency < TRADE.lot) return state;
      const got = tradeOffer(state, action.get);
      return {
        ...state,
        resources: { ...state.resources, currency: state.resources.currency - TRADE.lot, [action.get]: state.resources[action.get] + got },
        tradePrice: (state.tradePrice ?? 1) + TRADE.rise,
        log: [`Traded ${TRADE.lot} ${ERAS[state.era].currency.toLowerCase()} for ${got} ${action.get}.`, ...state.log].slice(0, 30),
      };
    }

    case "devRaidKind":
      if (!state.dev || state.raid) return state;
      return { ...state, nextRaidTick: state.tick, devNextRaid: action.kind };

    case "devRaid":
      if (!state.dev || state.raid) return state;
      return { ...state, nextRaidTick: state.tick };

    case "devOutbreak":
      if (!state.dev) return state;
      return withMeters(maybeOutbreak({ ...state, sick: (state.sick ?? 0) + 4 }, 1, 0, "Dev: outbreak."));

    case "devFiresOut":
      if (!state.dev) return state;
      return withMeters({ ...state, fires: {}, log: ["Dev: all campfires put out.", ...state.log].slice(0, 30) });

    case "devNearlyBehind":
      // Start the Stone Age clock so only 30 s are left.
      if (!state.dev || state.era !== 0) return state;
      return withMeters({
        ...state,
        eraStartTick: state.tick - (ERA_DEADLINE[state.difficulty] ?? ERA_DEADLINE.normal) + 20,
        log: ["Dev: the world is about to move on.", ...state.log].slice(0, 30),
      });

    case "dropPerson":
      return dropPerson(state, action.tileId);

    case "devFogBack":
      if (!state.dev) return state;
      return withMeters(returnFromFog({ ...state, inFog: (state.inFog ?? []).map((p) => ({ ...p, back: state.tick })) }));

    case "devXp":
      if (!state.dev) return state;
      return addXp(state, 100);

    case "launch": {
      // A project launched from the Launch Site (see SPACE).
      const project = SPACE.projects.find((x) => x.id === action.project);
      if (!project || !countBuildings(state).launchsite || spaceDone(state, project.id) || !canAfford(state, project.cost) || launchError(state, project.id)) return state;
      const launched = addTally(
        {
          ...state,
          space: [...(state.space ?? []), project.id],
          resources: spend(state.resources, project.cost),
          carbon: (state.carbon ?? CARBON.start) + SPACE.carbon,
          log: [`Launched: ${project.name}. ${project.text}`, ...state.log].slice(0, 30),
          ...(project.id === "probe" ? { resources: { ...spend(state.resources, project.cost), knowledge: state.resources.knowledge + SPACE.probeKnowledge } } : {}),
          ...(project.id === "ark" ? { modifiers: { ...state.modifiers, happiness: state.modifiers.happiness + SPACE.arkHappiness } } : {}),
        },
        "launches",
        1,
      );
      const next = withMeters(addXp(project.id === "moonbase" ? addTally(launched, "moonbase", 1) : launched, XP.research));
      return project.id === "ark" ? launchArk(next) : next;
    }

    case "leaderAssign": {
      const tile = state.tiles[action.tileId];
      const def = tile?.building ? BUILDINGS_BY_ID[tile.building] : null;
      if (!tile || !def || state.phase !== "playing") return state;
      return {
        ...state,
        helpers: { ...state.helpers, [tile.id]: Math.max(state.helpers?.[tile.id] ?? 0, state.tick + LEADER.helpTicks) },
        log: [`${action.who.slice(0, 24)} heads off to work at the ${def.name}: it works faster for a while.`, ...state.log].slice(0, 30),
      };
    }

    case "leaderStrike": {
      const raid = state.raid;
      if (!raid || raid.fightStart === undefined || raid.roman || (raid.leaderHits ?? 0) >= LEADER.maxHits) return state;
      return { ...state, raid: { ...raid, leaderHits: (raid.leaderHits ?? 0) + 1 } };
    }

    // The chief was struck down in the fight (first person): our people carry
    // them back to the fire. Their blows in this fight are lost, and everyone
    // is shaken.
    case "leaderDown": {
      const raid = state.raid;
      if (!raid || raid.fightStart === undefined) return state;
      return withMeters({
        ...state,
        raid: { ...raid, leaderHits: 0 },
        modifiers: { ...state.modifiers, happiness: state.modifiers.happiness - CHIEF_HP.happiness },
        log: ["The chief was struck down! Our people carried them back to the fire.", ...state.log].slice(0, 30),
      });
    }

    case "chiefSees": {
      const ids = new Set(action.tiles.slice(0, 24));
      if (!ids.size || state.phase !== "playing") return state;
      return { ...state, tiles: state.tiles.map((t) => (ids.has(t.id) && !t.revealed ? { ...t, revealed: true } : t)) };
    }

    case "chiefLands": {
      const tile = state.tiles[action.tile];
      if (!tile || !isLand(tile.terrain) || state.phase !== "playing") return state;
      // Where we stand is explored now; a new island is ours, a people's coast a visit.
      const seen = { ...state, tiles: state.tiles.map((t) => (!t.revealed && hexDistance(t, tile) <= 1 ? { ...t, revealed: true } : t)) };
      return withMeters(landfall(seen, seen.tiles[tile.id], "chief"));
    }

    case "leaderGather": {
      // The chief works with their own hands: an armful of wood from the forest
      // (it thins it a little), or a few stones broken off a hill.
      const tile = state.tiles[action.tileId];
      if (!tile || tile.building || !tile.revealed || state.phase !== "playing") return state;
      // Every few blows at the same tree or rock, a bonus.
      const hits = state.leaderWork?.tile === tile.id ? state.leaderWork.hits + 1 : 1;
      const felled = hits >= LEADER.fellHits;
      const leaderWork = { tile: tile.id, hits: felled ? 0 : hits };
      if (tile.terrain === "forest" && tile.growth > LEADER.chopMin) {
        return withMeters({
          ...state,
          leaderWork,
          resources: { ...state.resources, wood: state.resources.wood + LEADER.wood + (felled ? LEADER.fellBonus : 0) },
          tiles: state.tiles.map((t) => (t.id === tile.id ? { ...t, growth: Math.max(LEADER.chopMin, t.growth - LEADER.chopThin) } : t)),
        });
      }
      // Stone only with the know-how of the Stone Quarry.
      if ((tile.terrain === "hills" || tile.terrain === "mountain") && isUnlocked(state, BUILDINGS_BY_ID.quarry)) {
        return withMeters({ ...state, leaderWork, resources: { ...state.resources, stone: state.resources.stone + LEADER.stone + (felled ? LEADER.fellBonus : 0) } });
      }
      return state;
    }

    case "fundArmourers": {
      if (fundError(state)) return state;
      const r = state.realms!;
      const paid = { ...state, resources: spend(state.resources, fundCost(state)) };
      const work = r.work + fundTicks(state);
      if (work >= ageNeed(r.age, state)) return withMeters(newAge(paid));
      return { ...paid, realms: { ...r, work }, log: [`The armourers have the coin they asked for: ${weaponAgeName(r.age + 1)} come sooner.`, ...state.log].slice(0, 30) };
    }

    case "rushArmourers": {
      if (rushError(state)) return state;
      return withMeters(newAge({ ...state, resources: spend(state.resources, rushCost(state)) }));
    }

    case "seeAge":
      return state.ageNews ? { ...state, ageNews: null } : state;

    case "seeNameEgg":
      return state.nameEgg && !state.nameEgg.seen ? { ...state, nameEgg: { ...state.nameEgg, seen: true } } : state;

    case "seenEnding":
      return state.endingSeen === false || state.phase === "gameover" ? { ...state, endingSeen: true } : state;

    case "devEnding": {
      // Play an ending now (dev mode), to see the cutscene.
      if (!state.dev) return state;
      if (action.kind === "ark") return launchArk({ ...state, space: [...SPACE.projects.map((p) => p.id)], typeOne: true });
      return { ...state, era: 5, phase: "gameover", lostTo: "collapse", endingSeen: false, log: ["The land gave out, and your people had to leave.", ...state.log] };
    }

    case "devTipping": {
      if (!state.dev || state.era !== 5 || state.tippingDone) return state;
      const t = state.tipping;
      if (action.when === "end") return t ? { ...state, tipping: { ...t, endTick: state.tick + 1 } } : state;
      if (action.when === "now" && t) return state;
      // Soon: the warning comes next tick. Now: the warning, with the air well above safe.
      const ready = { ...state, eraStartTick: state.tick - TIPPING.afterTicks, carbon: Math.max(state.carbon ?? CARBON.start, TIPPING.safe + 40) };
      return action.when === "now" ? updateTipping(ready) : ready;
    }

    case "devTypeOne": {
      // Clean power, the tipping point past and healthy land: the ending.
      if (!state.dev || state.era !== 5) return state;
      const ready: GameState = { ...state, tipping: null, tippingDone: true, space: Array.from(new Set([...(state.space ?? []), "solarsat"])) };
      const fusion = state.tiles.filter((t) => !t.building && t.revealed && (t.terrain === "grass" || t.terrain === "steppe")).slice(0, 5);
      const built = { ...ready, tiles: ready.tiles.map((t) => (fusion.some((f) => f.id === t.id) ? { ...t, building: "fusion", worn: 0 } : t)) };
      return reachTypeOne(withMeters({ ...built, meters: { ...built.meters, sustainability: Math.max(built.meters.sustainability, KARDASHEV.minLand) } }));
    }

    case "mpGiftOut": {
      if (!state.mp || !canAfford(state, action.resources)) return state;
      return { ...state, resources: spend(state.resources, action.resources), log: [`Sent ${costLine(action.resources)} to ${action.to}.`, ...state.log].slice(0, 30) };
    }

    case "mpGiftIn":
    case "mpLoot": {
      if (!state.mp) return state;
      const resources = { ...state.resources };
      for (const [k, v] of Object.entries(action.resources)) resources[k as keyof Resources] += Math.max(0, Math.min(500, Number(v) || 0));
      const text = action.type === "mpLoot" ? `Our raiders came back from ${action.from} with ${costLine(action.resources)}.` : `${action.from} sent us ${costLine(action.resources)}.`;
      return { ...state, resources, log: [text, ...state.log].slice(0, 30) };
    }

    case "mpRaidOut": {
      // The warriors sail off for good: whatever happens, they don't come back.
      const n = Math.floor(action.warriors);
      if (!state.mp || state.mp.mode !== "race" || n < 1 || n > state.soldiers || state.raid) return state;
      return {
        ...state,
        soldiers: state.soldiers - n,
        spearmen: Math.min(state.spearmen ?? 0, state.soldiers - n),
        log: [`${n} warrior${n === 1 ? "" : "s"} sailed off to raid ${action.to}.`, ...state.log].slice(0, 30),
      };
    }

    case "mpRaidIn": {
      if (!state.mp || state.phase !== "playing") return state;
      const strength = Math.max(1, Math.round(Math.min(60, action.warriors) * MP.warriorStrength));
      // Already under attack and they haven't landed yet: they join the attack.
      if (state.raid) {
        if (state.tick >= state.raid.arriveTick) return { ...state, log: [`Raiders from ${action.from} saw the fighting and turned back.`, ...state.log].slice(0, 30) };
        return { ...state, raid: { ...state.raid, strength: state.raid.strength + strength } };
      }
      const landing = pickLanding(state, mulberry32(state.seed + state.tick * 61));
      if (!landing) return state;
      return {
        ...state,
        raid: { strength, kind: "party", rival: action.from, rivalSeat: action.seat, fromTile: landing.from.id, targetTile: landing.home.id, meetTile: landing.meet.id, startTick: state.tick, arriveTick: state.tick + 14 },
        lastBigTick: state.tick,
        log: [`${action.from} sent ${action.warriors} warriors to raid us! They land soon.`, ...state.log].slice(0, 30),
      };
    }

    case "restField": {
      // Let a field lie fallow for a while: no food, then fresh soil.
      const tile = state.tiles[action.tileId];
      const soil = tile ? soilOf(state, tile) : null;
      if (soil !== "tired" && soil !== "fresh") return state;
      const ready = state.tick + FALLOW.restTicks;
      return withMeters({
        ...state,
        fallow: { ...state.fallow, [tile.id]: ready },
        sown: { ...state.sown, [tile.id]: ready },
        log: ["A field is resting fallow. Grass and clover will bring its soil back in about a minute.", ...state.log].slice(0, 30),
      });
    }

    case "devTireFields": {
      // Every field has been farmed too long: tired soil everywhere.
      if (!state.dev) return state;
      const sown = { ...state.sown };
      for (const t of state.tiles) if (t.building === "farm") sown[t.id] = state.tick - FALLOW.tiredAfter;
      return withMeters({ ...state, sown, fallow: {} });
    }

    case "seeTech":
      return { ...state, seenTech: [...new Set([...(state.seenTech ?? []), ...action.ids])] };

    case "devFullStores": {
      // Plenty of food in store, so the hunters rest and gather wood.
      if (!state.dev) return state;
      return withMeters({ ...state, resources: { ...state.resources, food: state.resources.food + 2000 } });
    }

    case "devConnections": {
      // Shows every kind of connection near the town: an aqueduct chain from
      // the river, a market between two homes, and a farm by a granary.
      if (!state.dev) return state;
      const needs = ["aqueduct", "market", "house", "farm", "granary"].map((id) => BUILDINGS_BY_ID[id].requires).filter((r): r is string => !!r);
      let next: GameState = { ...state, researched: [...new Set([...state.researched, ...needs])] };
      const home = next.tiles[next.startTile];
      const put = (id: string, ok: (t: Tile) => boolean = () => true): Tile | null => {
        const def = BUILDINGS_BY_ID[id];
        const spot = next.tiles
          .filter((t) => t.revealed && ok(t) && !placementError(next, t, def))
          .sort((a, b) => hexDistance(a, home) - hexDistance(b, home))[0];
        if (!spot) return null;
        next = { ...next, tiles: next.tiles.map((t) => (t.id === spot.id ? { ...t, building: id, worn: 0 } : t)) };
        return next.tiles[spot.id];
      };
      let last = put("aqueduct");
      for (let i = 0; i < 2 && last; i++) {
        const from = last;
        last = put("aqueduct", (t) => hexDistance(t, from) === 1 && !touchesRiver(next, t));
      }
      const market = put("market", (t) => next.tiles.filter((n) => hexDistance(n, t) === 1 && !n.building).length >= 3);
      if (market) for (let i = 0; i < 2; i++) put("house", (t) => hexDistance(t, market) === 1);
      const granary = put("granary", (t) => next.tiles.some((n) => hexDistance(n, t) === 1 && !n.building));
      if (granary) put("farm", (t) => hexDistance(t, granary) === 1);
      return withMeters({ ...next, log: ["Dev: built an aqueduct chain, a market between homes and a farm by a granary.", ...next.log].slice(0, 30) });
    }

    case "devTired": {
      // Worn out at once (to see the sweat and the warning), or rested again.
      if (!state.dev) return state;
      return { ...state, fatigue: (state.fatigue ?? 0) >= 50 ? 0 : 85 };
    }

    case "devOres": {
      // Every ore for improving buildings is known, with stone and coins to spend.
      if (!state.dev) return state;
      const ores = IMPROVE.tiers.map((t) => t.requires).filter((id) => !state.researched.includes(id));
      return {
        ...state,
        researched: [...state.researched, ...ores],
        resources: { ...state.resources, stone: state.resources.stone + 300, currency: state.resources.currency + 200 },
      };
    }

    case "devMoment":
      if (!state.dev) return state;
      return withMeters(smallMoment({ ...state, event: null, nextMomentTick: state.tick }, action.id));

    case "famineRelief": {
      if (state.famineTicks <= 0 || state.phase !== "playing") return state;
      const option = famineOptions(state).find((o) => o.id === action.kind);
      if (!option?.ok) return state;
      const log = (line: string) => [line, ...state.log].slice(0, 30);
      if (action.kind === "forage") {
        const patch = new Set(foragePatch(state).map((t) => t.id));
        return withMeters({
          ...state,
          tiles: state.tiles.map((t) => (patch.has(t.id) ? { ...t, growth: Math.max(0.02, t.growth - FAMINE.forage.forestLoss) } : t)),
          resources: { ...state.resources, food: state.resources.food + FAMINE.forage.food },
          forageReadyAt: state.tick + FAMINE.forage.cooldown,
          log: log("Foragers stripped the nearby forest for roots, nuts and game."),
        });
      }
      if (action.kind === "pen") {
        const home = state.tiles[state.startTile];
        const pen = state.tiles.filter((t) => t.building === "pen").sort((a, b) => hexDistance(b, home) - hexDistance(a, home))[0];
        return withMeters({
          ...state,
          tiles: state.tiles.map((t) => (t.id === pen.id ? { ...t, building: null } : t)),
          resources: { ...state.resources, food: state.resources.food + FAMINE.pen.food },
          log: log("The herd was slaughtered to feed the tribe. The pen stands empty."),
        });
      }
      return withMeters({
        ...state,
        resources: { ...state.resources, food: state.resources.food + FAMINE.seed.food },
        seedEatenUntil: state.tick + FAMINE.seed.ticks,
        log: log("The seed grain was eaten. The fields will grow less for a while."),
      });
    }

    case "devStarve":
      if (!state.dev) return state;
      // Empty the stores and start the famine clock, so the emergency options show
      // even in a village that feeds itself (it then winds down as food returns).
      return withMeters({
        ...state,
        resources: { ...state.resources, food: 0 },
        famineTicks: Math.max(state.famineTicks, 20),
        log: ["Dev: the stores are empty.", ...state.log].slice(0, 30),
      });

    case "devCollapse":
      // Wreck the land for a while and start the countdown 30 s from the end.
      if (!state.dev) return state;
      return withMeters({
        ...state,
        modifiers: { ...state.modifiers, sustainability: state.modifiers.sustainability - 100 },
        collapseTicks: Math.max(state.collapseTicks ?? 0, COLLAPSE.ticks - 20),
        log: ["Dev: the land is collapsing.", ...state.log].slice(0, 30),
      });

    case "devGrief":
      if (!state.dev) return state;
      return withMeters(grieve({ ...state, population: Math.max(1, state.population - 1), log: [`Dev: someone dropped into the fire. ${SHAKEN}`, ...state.log].slice(0, 30) }));

    case "devPeople":
      if (!state.dev) return state;
      return withMeters({ ...state, population: state.population + 10, log: ["Dev: +10 people.", ...state.log].slice(0, 30) });

    // Dev: thirty more warriors (spears, bows and, from the Medieval era, riders).
    case "devArmy":
      if (!state.dev) return state;
      return withMeters({
        ...state,
        soldiers: state.soldiers + 30,
        spearmen: spearmenOf(state) + 10,
        archers: archersOf(state) + 8,
        riders: ridersOf(state) + (state.era >= 3 ? 4 : 0),
      });

    case "devGrant":
      if (!state.dev) return state;
      return {
        ...state,
        resources: Object.fromEntries(
          Object.entries(state.resources).map(([k, v]) => [k, v + 500]),
        ) as Resources,
      };

    case "devEra":
      if (!state.dev || !ERAS[action.era]) return state;
      return withMeters({
        ...devJumpToEra(state, action.era),
        log: [`Dev mode: jumped to the ${ERAS[action.era].name}.`, ...state.log].slice(0, 30),
      });

    case "devEvent": {
      const event = EVENTS.find((e) => e.id === action.id);
      return state.dev && event ? { ...state, event } : state;
    }

    case "devSparks": {
      // Every lit fire throws sparks now: a house next to it if there is one, else the grass.
      if (!state.dev) return state;
      let tiles = state.tiles;
      let houses = 0;
      for (const fire of litFires(state)) {
        const near = sparkTargets({ ...state, tiles }, fire);
        const hit = near.find((t) => t.building === "hut") ?? near[0];
        if (!hit) continue;
        if (hit.building === "hut") houses++;
        tiles = tiles.map((t) => (t.id === hit.id ? { ...t, building: t.building === "hut" ? null : t.building, scorch: 1 } : t));
      }
      return withMeters({ ...state, tiles, log: [`Dev: sparks (${houses} house${houses === 1 ? "" : "s"} burned).`, ...state.log].slice(0, 30) });
    }

    case "devClearForest": {
      // Cut half the forest near the village, to test Sustainability and rain.
      if (!state.dev) return state;
      const home = state.tiles[state.startTile];
      const woods = state.tiles.filter((t) => t.terrain === "forest" && !t.building && hexDistance(t, home) <= LAND.radius);
      const cut = new Set(woods.filter((_, i) => i % 2 === 0).map((t) => t.id));
      return withMeters({
        ...state,
        tiles: state.tiles.map((t) => (cut.has(t.id) ? { ...t, growth: 0.02 } : t)),
        log: [`Dev: cut ${cut.size} forest tiles.`, ...state.log].slice(0, 30),
      });
    }

    case "devGoals":
      // Dev: treat every advancement goal as met (toggle).
      return state.dev ? { ...state, devGoals: !state.devGoals } : state;

    case "endCoach":
      return state.coach ? farewellAfterCoach({ ...state, coach: null }, state.coach.node) : state;

    case "devCutHills":
      // Finish every quarry's cut at once, to see the scar.
      if (!state.dev) return state;
      return withMeters({
        ...state,
        tiles: state.tiles.map((t) => (t.building === "quarry" ? { ...t, dug: 1, height: cutHeight({ ...t, dug: 1 }) } : t)),
      });

    case "devReveal":
      if (!state.dev) return state;
      return { ...state, tiles: state.tiles.map((t) => (t.revealed ? t : { ...t, revealed: true })) };

    case "setPopLimit": {
      const limit = action.limit === null ? null : Math.max(SETTLERS.keep, Math.round(action.limit));
      return {
        ...state,
        popLimit: limit,
        log: [limit === null ? "The tribe may grow again." : `Families agree to hold the tribe at ${limit} people.`, ...state.log].slice(0, 30),
      };
    }

    case "showHint":
      // Build to Last has its own short guide instead.
      if (state.mode === "last") return state;
      if ((state.hintsSeen ?? []).includes(action.id)) return state;
      return { ...state, hint: { id: action.id, tick: state.tick }, hintTick: state.tick, hintsSeen: [...(state.hintsSeen ?? []), action.id] };

    case "dismissHint":
      return state.hint ? { ...state, hint: null } : state;

    case "sendSettlers": {
      const n = settlersReady(state);
      if (!n || !settlersAffordable(state)) return state;
      const cost = settlersCost(n);
      return withMeters({
        ...state,
        population: state.population - n,
        resources: { ...state.resources, food: state.resources.food - cost.food, wood: state.resources.wood - cost.wood },
        grief: Math.min(GRIEF.max, (state.grief ?? 0) + SETTLERS.missed),
        log: [`${n} people set off to start a village of their own, taking ${cost.food} food and ${cost.wood} wood for the road. Fewer mouths to feed, but fewer workers, and their families miss them (−${SETTLERS.missed} happiness for a while).`, ...state.log].slice(0, 30),
      });
    }

    case "easterEgg":
      return withMeters(findEgg(state, action.id));

    case "hunt":
      if (state.huntersHelping && action.animal !== "golden deer") return state;
      if (action.animal === "golden deer") {
        return findEgg(addTally({ ...state, resources: { ...state.resources, food: state.resources.food + GOLDEN_DEER_FOOD } }, "hunts", 1), "golden-deer");
      }
      return maybeOutbreak({
        ...addTally(state, "hunts", 1),
        resources: { ...state.resources, food: state.resources.food + HUNT_FOOD * (state.researched.includes("dogs") ? 1.5 : 1) },
        log: [`Hunters brought down a ${action.animal} (+${HUNT_FOOD} food).`, ...state.log].slice(0, 30),
      }, isCalm(state) ? 0 : DISEASE.hunt, mulberry32(state.seed + state.tick * 37 + Math.round(state.resources.food))(), "It came with the meat from the hunt.");
  }
}

const SAVE_KEY = "emberline-save";
// The save's seal (see seal.ts): changed by hand, it no longer matches.
const SEAL_KEY = "emberline-save-seal";

export function saveGame(state: GameState) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    localStorage.setItem(SEAL_KEY, sealOf(state));
  } catch {
    // storage full or blocked; autosave is best-effort
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (parsed.version !== SAVE_VERSION) return null;
    markSeal(parsed, localStorage.getItem(SEAL_KEY));
    // General mode has no fog (older General saves had some).
    if (parsed.mode === "general") for (const t of parsed.tiles) t.revealed = true;
    // Story mode is gone: a story save plays on as an ordinary game.
    delete (parsed as { story?: unknown }).story;
    // Mountains used to be tall pillars; older saves keep the new, lower base.
    for (const t of parsed.tiles) if (t.terrain === "mountain") t.height = cutHeight(t);
    // Saves from before spearmen: Hunting Spears used to arm every warrior.
    if (parsed.spearmen === undefined) parsed.spearmen = parsed.researched.includes("spears") ? parsed.soldiers : 0;
    // Saves from before the river: it runs where nothing has been built yet.
    if (!parsed.tiles.some((t) => t.terrain === "river")) {
      for (const id of riverPath(parsed.tiles, parsed.startTile)) {
        const t = parsed.tiles[id];
        if (t.building) continue;
        Object.assign(t, { terrain: "river", height: terrainHeight("river"), island: -1, deposit: null, growth: 0 });
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

// Check a loaded save against its seal: one changed outside the game is marked
// as edited, for good (it plays on, but posts nowhere). One with no seal at all
// (from before seals, or with it removed) is unverified: the same, but kinder words.
export function markSeal(state: GameState, seal: string | null | undefined) {
  if (!seal) {
    state.unverified = true;
    if (state.speedrun && !state.speedrun.invalid) state.speedrun = { ...state.speedrun, invalid: "the save has no seal" };
    return;
  }
  if (sealMatches(state, seal)) return;
  state.edited = true;
  if (state.speedrun) state.speedrun = { ...state.speedrun, invalid: "the save was edited" };
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(SEAL_KEY);
  } catch {
    // ignore
  }
}
