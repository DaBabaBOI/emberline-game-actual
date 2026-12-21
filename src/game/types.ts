import type { IconId } from "./sprites";

export type Terrain =
  | "deep"
  | "shallow"
  | "beach"
  | "grass"
  // Dry grassland: fine to build on, too dry to farm.
  | "steppe"
  // Wet lowland with reeds: only gatherers can work it.
  | "marsh"
  | "forest"
  | "hills"
  | "mountain"
  // Fresh water running from the hills to the sea (the home island has one).
  | "river";

export type Deposit = "berries" | "stone" | "fish" | "clay";

export interface Tile {
  id: number;
  q: number;
  r: number;
  x: number;
  z: number;
  terrain: Terrain;
  height: number;
  island: number;
  deposit: Deposit | null;
  revealed: boolean;
  building: string | null;
  // 0–1: how grown the trees on a forest tile are. New forest starts small.
  growth: number;
  // 0–1: how charred the ground is after a fire. Fades back to normal.
  scorch: number;
  // 0–1: how much of the hill a quarry has cut away. Never grows back.
  dug?: number;
  // 0–1: how worn out the building on this tile is (Hard only; 1 = broken).
  worn?: number;
  // How far the building has been improved (1 or missing: as built; 2 Stone-built,
  // 3 Bronze-fitted, 4 Iron-bound, 5 Steel-framed: see IMPROVE).
  level?: number;
  // 0–1: cracks from an earthquake, and rubble from a landslide. Both fade.
  cracked?: number;
  rubble?: number;
  // 0–1: the ruins of a building an earthquake brought down (fades like the cracks).
  ruin?: number;
}

export type RaidKind = "band" | "party" | "fire";
// A neighbouring people: on the classic map the Medieval era's two kingdoms
// ("steppe" and "reach"); in an endless world, any tribe we have found
// ("isle<island id>"). And the landmark that takes a town into the Middle Ages.
export type KingdomId = string;
// The economy (from the Ancient era): see economy.ts.
export type EconomySystem = "free" | "shared" | "mixed";
export type Wage = "low" | "fair" | "high";
export type IncomeLevel = "low" | "middle" | "high";
// The Council of Islands' resolutions (see council.ts).
export type LawId = "peace" | "forests" | "aid" | "trade" | "schools" | "wages";
// How a tribe of the endless world is towards others.
export type Temper = "traders" | "peaceful" | "proud" | "warlike";
export type LandmarkId = "library" | "cathedral" | "harbour";
export type DisasterKind = "storm" | "flood" | "earthquake" | "landslide";
// "command": the player places the army and the fight plays out unit by unit (battle.ts).
export type RaidResponse = "fight" | "hide" | "tribute" | "tributeCoins" | "command";

export interface Raid {
  strength: number;
  // Our warships met them at sea: how many raiders went down, and whether we
  // lost a warship.
  seaFight?: { sunk: number; lost: number; battle?: import("./sea").SeaBattle };
  // What kind of raiders (older saves: a war party), and how the player answered.
  kind?: RaidKind;
  response?: RaidResponse;
  // The fight began (the raiders arrived and the player chose to fight).
  fightStart?: number;
  fromTile: number;
  targetTile: number;
  // Where the warriors march out to meet them.
  meetTile?: number;
  // An army sent by a hostile kingdom (Medieval era).
  kingdom?: KingdomId;
  // The Roman legion: `legion` legionaries, each worth two warriors.
  roman?: boolean;
  legion?: number;
  // Raiders sent by a rival player (multiplayer): their name.
  rival?: string;
  rivalSeat?: number;
  // Leader mode: blows the chief struck in this fight (each adds to the defense).
  leaderHits?: number;
  startTick: number;
  arriveTick: number;
}

export interface Battle {
  tick: number;
  // When the fight began (the raiders met our warriors), and whether it is
  // still going on (then this is how it stands, not how it ended).
  start?: number;
  live?: boolean;
  tile: number;
  fromTile: number;
  warriors: number;
  raiders: number;
  warriorsLost: number;
  raidersLost: number;
  // True when the village held.
  won: boolean;
  // What the beaten raiders left behind.
  spoils?: Partial<Resources>;
  // Raiders a rival player sent (multiplayer).
  rival?: string;
  roman?: boolean;
}

// Running totals for the end-of-era debrief.
export interface Stats {
  peakPopulation: number;
  built: number;
  raidsWon: number;
  raidsLost: number;
  // Seconds (ticks) the land spent below the best-ending Sustainability.
  lowLandTicks: number;
  // `accident`: people dropped into the sea or lost in the fog (missing in older saves).
  deaths: { famine: number; disease: number; fire: number; battle: number; accident?: number; disaster?: number; plague?: number; climate?: number };
}

// What the debrief shows: frozen when the era ends (or the game does).
export interface Debrief {
  kind: "era" | "loss" | "final";
  era: number;
  tick: number;
  year: number;
  meters: Meters;
  forestLeft: number;
  stats: Stats;
  researched: number;
  planted: number;
  lessons: string[];
  // "lost": the people starved, left or were conquered. Never a good ending,
  // however healthy the land is.
  tier: "thriving" | "costly" | "stripped" | "lost";
  // The game's end (Future & Space): the Kardashev rating reached, and whether
  // the climate tipped on the way.
  kardashev?: number;
  tipped?: boolean;
}

export type MeterKey =
  | "food"
  | "shelter"
  | "happiness"
  | "literacy"
  | "energy"
  | "sustainability";

export type Meters = Record<MeterKey, number>;

export type ResourceKey = "food" | "wood" | "stone" | "knowledge" | "currency";

export type Resources = Record<ResourceKey, number>;

export type Branch =
  | "knowledge"
  | "construction"
  | "energy"
  | "transport"
  | "military"
  | "culture";

export type CultureId =
  | "balanced"
  | "traders"
  | "builders"
  | "scholars"
  | "warriors"
  | "farmers"
  | "mariners";

export type DifficultyId = "first" | "easy" | "normal" | "hard";

export interface BuildingDef {
  id: string;
  name: string;
  icon: IconId;
  description: string;
  // The trade-off, shown on the card and when placing: what you get, what the land pays.
  gain: string;
  landCost: string;
  // 0–3: how hard it is on the land (shown as red leaves).
  landImpact: 0 | 1 | 2 | 3;
  era: number;
  cost: Partial<Resources>;
  terrain: Terrain[];
  needsWaterNeighbor?: boolean;
  // Must touch the river (fresh water), not just the sea.
  needsRiver?: boolean;
  // Extra ground it may go on when it touches the river (a Fishing Spot on the bank).
  riverTerrain?: Terrain[];
  requires?: string;
  // A landmark (see LANDMARKS): built in stages, one of each.
  landmark?: boolean;
  // Only one of these can stand at a time.
  unique?: boolean;
  // Can be built on an overseas outpost island (Medieval era).
  overseas?: boolean;
  housing?: number;
  // Industrial & Modern era. `power`: what it adds to the grid (+) or needs
  // from it (-). `carbon`: ppm a tick it puts into the air, for good. `smog`:
  // how much smoke it spreads over the homes near it. `clearsSmog`: a park.
  power?: number;
  carbon?: number;
  smog?: number;
  clearsSmog?: boolean;
  // Nuclear waste: Sustainability lost for good, each. `captures`: ppm of carbon
  // it takes out of the air a tick (Future: the Air Capture Plant).
  waste?: number;
  captures?: number;
  produces?: Partial<Resources>;
  depositBonus?: { deposit: Deposit; amount: Partial<Resources> };
  // No longer used: placing a building never reveals land (scouts do). Optional
  // only so older building data still type-checks; don't add it to new buildings.
  reveal?: number;
}

// What an advancement improves, as a fraction (+0.1 = 10% more; −0.1 = 10%
// less) or, for happiness and health, points on the meter.
export type BoostKey = "food" | "wood" | "stone" | "knowledge" | "coins" | "cleanPower" | "demand" | "carbon" | "sink" | "smog" | "housing" | "happiness" | "health";

export interface TreeNode {
  id: string;
  name: string;
  description: string;
  boost?: Partial<Record<BoostKey, number>>;
  branch: Branch | "root";
  era: number;
  cost: number;
  requires: string[];
  unlocks?: string[];
  secret?: boolean;
  comingSoon?: boolean;
}

// Running counts used by advancement goals (e.g. seconds a fire has burned).
export type TallyKey =
  | "fireLit"
  | "wood"
  | "stone"
  | "rotted"
  | "relights"
  | "hunts"
  | "trained"
  | "scouts"
  | "planted"
  | "raidsWon"
  | "caravans"
  | "disasters"
  | "landslides"
  | "gifts"
  | "ships"
  | "canoes"
  | "launches"
  | "moonbase";

// One thing to do before an advancement can be researched.
export interface Goal {
  label: string;
  // tally: do something N more times once reachable; have: own N of a building;
  // population: have N people; stored: hold N of a resource at once;
  // berryCamp: a gatherer's camp on berry bushes.
  kind: "tally" | "have" | "population" | "stored" | "berryCamp";
  amount: number;
  key?: TallyKey;
  building?: string;
  resource?: "food" | "currency" | "knowledge";
}

// What Elder Ama walks you through right after an advancement: place a building
// (with the pointing hand), or just an explanation.
export interface AfterStep {
  text: string;
  build?: string;
}

export interface EventChoice {
  label: string;
  effect: {
    resources?: Partial<Resources>;
    population?: number;
    sustainability?: number;
    happiness?: number;
    // Burn the forest near the village: radius in hexes (0 = one tile).
    burn?: number;
    // Ticks to bring the next raid forward by.
    raidSooner?: number;
    // Cut down this many of the biggest forest tiles near the village.
    clearForest?: number;
    // Protect this many of the oldest forest tiles near the village for good.
    protectForest?: number;
    // Beliefs: honour the river (no mills or aqueducts) or tame it.
    river?: "honour" | "tame";
    // How each kingdom feels about it (Medieval era).
    mood?: Partial<Record<KingdomId, number>>;
    // Chance (0–1) that sickness breaks out because of this choice.
    sickness?: number;
    // Something that may or may not happen: rolled when the choice is made.
    gamble?: {
      chance: number;
      resources?: Partial<Resources>;
      happiness?: number;
      burn?: number;
      message: string;
      safeMessage: string;
    };
  };
}

export interface EventCard {
  id: string;
  title: string;
  body: string;
  icon: IconId;
  choices: EventChoice[];
  // A short, modest real-world connection shown under the card.
  realWorld: string;
  // The earliest era this card can appear in (default: the Stone Age).
  era?: number;
  // The last era it can appear in (a Stone Age card should not turn up in 1776).
  until?: number;
}

export interface GameState {
  version: number;
  phase: "playing" | "gameover";
  // Why the game ended: everyone starved, or everyone got so sad they left.
  lostTo: "famine" | "unrest" | "conquest" | "collapse" | "behind" | "plague" | "time" | "dismissed" | "dungeon" | "treason" | null;
  seed: number;
  culture: CultureId;
  difficulty: DifficultyId;
  // "Build to Last": start in the Industrial era with three big problems to solve.
  // "General": a military campaign for a king (money, an army, wars to win).
  // "Free": independence, right after the Middle Ages, in a well-run city.
  mode?: "last" | "general" | "free";
  // General mode: the king we serve, how pleased he is (0-100: at 0 we are
  // dismissed), which of his orders we are on, whom we are at war with, when
  // he last paid us and we last asked him for gold, the battles we have won
  // and lost for him, siege engines bought, and when we last fought.
  general?: {
    king: string;
    favour: number;
    order: number;
    war: KingdomId[];
    paidAt: number;
    askedAt: number;
    won: number;
    lost: number;
    raidsWon: number;
    defended: number;
    siege: number;
    foughtAt: number;
    // When enemy kingdoms next swear an alliance against us.
    pactAt?: number;
    // How well drilled the army is (0-100), when it was last drilled, and
    // what the armoury has made (older saves have none).
    drill?: number;
    drilledAt?: number;
    arms?: string[];
    // War studies done, and the favour the King has given for kind words
    // lately (and since when).
    studied?: string[];
    kindWords?: number;
    kindSince?: number;
    // He has threatened us (favour fell very low): told once until it recovers.
    threatened?: boolean;
    // Rude or insulting words in a row (and when the last was), flattery
    // lately, and how many times he has thrown us in the cells.
    rudeRun?: number;
    rudeAt?: number;
    sweet?: number;
    cells?: number;
    // When the current order was given, how many orders we were late with
    // (each next one is due sooner), and what we talked him into for it.
    orderSince?: number;
    late?: number;
    extended?: boolean;
    orderBonus?: number;
    // When we last asked him for each thing in an audience (by petition id),
    // our title at court (0: none), and the victories we've told him of.
    petitioned?: Partial<Record<string, number>>;
    title?: number;
    told?: number;
    // Something he didn't like just happened: shown on screen in his words
    // (n counts up, so each one shows once).
    rebuke?: { n: number; why: string; line: string; change: number };
    // The late game (once his set orders are done): when it began, the
    // King's current mission (and the kind before it), enemy ships sunk in
    // all, the rival empire and when it next moves, a plot at court or an
    // accusation (and when the next comes), when a coup abroad and an event
    // next come, and what holds the army back for now.
    // The enemy kingdoms' own weapon age, and their armourers' work towards
    // the next (older saves have none); enemy fighters we have killed.
    foeAge?: number;
    foeWork?: number;
    killed?: number;
    lateAt?: number;
    mission?: { kind: "realm" | "hold" | "raids" | "sea" | "rescue" | "treaty" | "rebels" | "relieve"; kingdom?: KingdomId; base: number; need: number; done?: boolean; retake?: boolean };
    lastMission?: string;
    sunk?: number;
    rival?: KingdomId;
    rivalAt?: number;
    rivalTurn?: number;
    plot?: { duke: number; until: number };
    accused?: { duke: number; until: number };
    plotAt?: number;
    plotTurn?: number;
    dukesUsed?: number[];
    coupAt?: number;
    eventAt?: number;
    lastEvent?: string;
    halt?: { until: number; why: string };
    // Our own conspiracy against the King: support behind us, suspicion
    // against us, who we have won over (and who refused, until when), when
    // we last swayed the troops, whether he has noticed, and the coup
    // itself once struck (its rounds, for the scene). Crowned: we rule.
    conspiracy?: { support: number; suspicion: number; allies: string[]; refused?: Record<string, number>; swayedAt?: number; noticed?: boolean };
    coup?: { won: boolean; rounds: { text: string; ours: number; theirs: number }[]; seen?: boolean };
    crowned?: boolean;
    // What we were executed for (the debrief says so).
    crime?: "plot" | "coup" | "conspiracy";
  };
  // Independence: the old Crown's armies beaten, whether it has recognised
  // us, and when the city declared independence.
  free?: { beaten: number; recognised: boolean; held: number };
  // Build to Last: ticks in a row with all three problems solved.
  lastHeld?: number;
  // Build to Last: the town's carbon (ppm), clean power share and people over
  // time, for the graph; and how many HISTORY lines have been shown.
  lastTrack?: { year: number; ppm: number; clean: number; people: number }[];
  lastNews?: number;
  // Build to Last's short guided start (LAST_TUTORIAL): the step we're on.
  lastStep?: number;
  // Food is plentiful, so the hunters at the gatherer's camps gather wood instead.
  huntersHelping?: boolean;
  // Fields: the tick each was last sown (planted or back from rest), and the
  // tick a resting (fallow) field is ready again. By tile id.
  sown?: Record<number, number>;
  // Scrap piles left by sold buildings (Industrial era on): what clearing each
  // one salvages, by tile id.
  scrap?: Record<number, Partial<Resources>>;
  // Advancements the player has already seen become researchable (the rest
  // are marked "New" on the Advancements button).
  seenTech?: string[];
  // The tick the healing scene last played (someone getting better).
  healedAt?: number;
  fallow?: Record<number, number>;
  // The Roman legion on its way (seen by scouts), and whether it has been fought.
  legion?: { size: number; arriveTick: number; vanguard?: boolean } | null;
  legionDone?: boolean;
  // When the legion was beaten (tick and year): the Ancient era's clock runs from then.
  legionBeatenTick?: number;
  legionBeatenYear?: number;
  // The great drought that ends the Classical era: when the elders warned of it,
  // when it starts and when the rains come back. Done once it is over.
  drought?: { warnTick: number; startTick: number; endTick: number } | null;
  droughtDone?: boolean;
  // The landmark chosen after the drought: how many of its three stages have
  // been paid for, where it stands, and when the masons finish the current one.
  landmark?: { kind: LandmarkId; stage: number; tile?: number; readyTick: number } | null;
  // Medieval era: how each neighbouring kingdom feels about us (-100 to 100),
  // whether we have a treaty, and when we last sent a gift.
  // `conquered`: we took it; its island is ours and it pays tribute.
  // `met`: the tick we found them (their army grows from then); `hurt`: the
  // share of their army our raids have cost them (it heals over time).
  // The weapon ages and the far realms (see REALMS): the age we are in, the
  // armourers' work on the next one, and how many far realms we know.
  realms?: { age: number; work: number; found: number };
  // A new weapon age just came in (its title card), and the realms it found.
  ageNews?: { age: number; found: KingdomId[]; tick: number } | null;
  // `pact` (General mode): the kingdom it has sworn an alliance with against us.
  kingdoms?: Record<KingdomId, { mood: number; treaty: boolean; giftTick?: number; conquered?: boolean; met?: number; hurt?: number; port?: boolean; pact?: KingdomId; sunk?: number; sunkAt?: number; unrest?: number; warned?: boolean; garrison?: number; rebel?: boolean; siege?: { by: KingdomId; until: number; force: number }; vassalOf?: KingdomId; might?: number }>;
  // Warships in our fleet (see WARSHIP).
  warships?: number;
  // Our army sailing against a people (a raid or a conquest), fought out on
  // their island; the game waits until it's done.
  // `sea`: how the fight at sea went before the landing (General mode).
  // (seaPlay: the sea battle before the landing, while we command it: its
  // seed, what it is fought with, and our orders so far.)
  assault?: {
    kingdom: KingdomId;
    mode: "raid" | "conquer";
    tick: number;
    sea?: SeaFight;
    seaPlay?: { seed: number; input: import("./engine").SeaInput; orders: import("./sea").SeaOrder[] };
  } | null;
  // The port we opened last (for the camera shot of the ship docking).
  portOpened?: { kingdom: KingdomId; tick: number } | null;
  // An endless world (world.ts): its seed and the chunks made so far. Missing
  // on the classic map (the story, multiplayer and Build to Last).
  world?: { seed: number; chunks: string[] };
  // Islands with ruins whose secrets we have already found.
  ruinsFound?: number[];
  // A people met for the first time: how will we greet them? (a choice card)
  contact?: { kingdom: KingdomId; tick: number } | null;
  // Our boat landed among old ruins: how do we search them? (a choice card)
  ruinsSearch?: { island: number; tick: number } | null;
  // Rumours of land nobody has seen yet: smoke from a people's fires, or birds
  // over an empty island, marked roughly where they were seen.
  rumours?: { island: number; x: number; z: number; what: "smoke" | "birds" }[];
  // Ships out exploring or trading (from a Shipyard), and the islands found
  // overseas where we may build a few things.
  // `tile`: where it was sent (endless world: picked on the map).
  ships?: { start: number; back: number; tile?: number }[];
  // Canoes out: exploring for the Southern Isles, or fishing the open sea.
  // `tile`: where it was sent (picked on the map); `dock`: the dock it left from.
  canoes?: { start: number; back: number; kind: "explore" | "fish"; tile?: number; dock?: number }[];
  outposts?: number[];
  // We raided a kingdom: its revenge army lands by `tick`. And when we last
  // raided (our warriors need time before the next).
  revenge?: { kingdom: KingdomId; tick: number } | null;
  raidedTick?: number;
  // The Black Death: warned of, arriving by ship, and over. Whether the harbour
  // was closed (and when), and how many it has killed.
  plague?: { warnTick: number; startTick: number; endTick: number; closed: boolean; closedTick?: number; deaths: number } | null;
  plagueDone?: boolean;
  // Industrial & Modern era: carbon in the air (ppm, 280 before industry; it
  // only goes up unless captured), and the climate crisis (warned of, then
  // striking, then over) with how many it has killed.
  carbon?: number;
  climate?: { warnTick: number; startTick: number; endTick: number; deaths: number } | null;
  climateDone?: boolean;
  // Future & Space: the climate tipping point (warned of at warnTick, decided by
  // endTick: the air must be back down to TIPPING.safe), whether it is over, and
  // whether the climate tipped. `space`: the projects launched from the Launch Site.
  tipping?: { warnTick: number; endTick: number; startCarbon: number } | null;
  tippingDone?: boolean;
  tipped?: boolean;
  space?: string[];
  // Multiplayer: the match's mode and speed (Knowledge pace).
  mp?: { mode: "race" | "coop"; speed: "quick" | "normal" | "long" };
  // 0-100: how tired the people are from overwork (see WORK).
  fatigue?: number;
  // Traders: how much dearer than usual they are now (1 = the usual price).
  tradePrice?: number;
  // What traders pay for our goods (1 = full price; lower after selling a lot).
  sellPrice?: number;
  // The story is told (the Ember Ark has launched, or, in Build to Last, the town
  // lasts); the game can go on after the final debrief.
  finished?: boolean;
  // Type I on the Kardashev scale reached (Future): the last step is the Ark.
  typeOne?: boolean;
  // How the story ended, for the final cutscene: the Ark to the stars, or the
  // world lost in the Future era. `endingSeen` once it has played.
  ending?: "ark" | "fallen";
  endingSeen?: boolean;
  // The discovery scene on screen (an advancement or secret just found), if any.
  cutscene?: string | null;
  // A natural disaster: warned of at warnTick, strikes at startTick, over at
  // endTick. `tiles` are where it hits (flooded tiles, the quake's centre, the slope).
  disaster?: { kind: DisasterKind; warnTick: number; startTick: number; endTick: number; tiles: number[] } | null;
  nextDisasterTick?: number;
  // Fields a flood left rich silt on, until this tick.
  silt?: Record<number, number>;
  // Caravans out trading with the Silk Steppe: when each left and when it's back.
  caravans?: { start: number; back: number }[];
  // Running totals for the debrief, and the debrief on screen (if any).
  stats?: Stats;
  debrief?: Debrief | null;
  // The name the player gave their people.
  nation?: string;
  // A name egg (see NAME_EGGS): blessed, or cursed for using it twice in a row.
  nameEgg?: { id: "prithu" | "suveer" | "advik" | "jai"; cursed: boolean; seen?: boolean };
  // A speedrun (a new game started with the timer on): real time (ms since
  // 1970) from `start`, a split for each era reached, and `end` once the story
  // is told. `invalid` says why it can't go on the records.
  speedrun?: { start: number; splits: { era: number; ms: number }[]; end?: number; invalid?: string };
  // Leader mode: you walk the island in first person as the chief.
  leader?: boolean;
  // First person: the tree or rock the chief is working by hand, and how many
  // blows so far (every LEADER.fellHits-th brings a bonus).
  leaderWork?: { tile: number; hits: number };
  // Loaded from a save that was changed outside the game (see seal.ts), or
  // one without a seal at all (older, or with the seal removed): either way
  // it plays on, but can't post scores or speedrun times.
  edited?: boolean;
  unverified?: boolean;
  tiles: Tile[];
  startTile: number;
  era: number;
  year: number;
  tick: number;
  speed: 0 | 1 | 2 | 4;
  resources: Resources;
  population: number;
  famineTicks: number;
  // Seconds in a row that happiness has been below UNREST_LEVEL.
  unrestTicks: number;
  // When the current era's clock started (the end of the tutorial, or entering the era).
  eraStartTick?: number;
  // The buildings a new era rebuilt (ERA_MAKEOVER), for the 3D scene's dust and sparkle.
  makeover?: { tick: number; tiles: number[] } | null;
  // People picked up and dropped: who is helping at which building (until tick),
  // and who wandered into the fog and when they come back.
  helpers?: Record<number, number>;
  inFog?: { name: string; back: number }[];
  // Happiness lost to grief: people the player dropped into a fire or the sea
  // (GRIEF in content.ts). Fades every tick. Missing in older saves.
  grief?: number;
  // Scouts out exploring: the tile they head for, and the tick they come back.
  // Scouts out: where to, when they left and are back, and where from (home).
  scouting?: { tile: number; back: number; start?: number; from?: number };
  // Unrest that may turn into a rebellion (REBELLION in content.ts): brewing
  // until riseTick, then risen (rebels on the map) until crushed, paid or sackTick.
  rebellion?: { stage: "brewing" | "risen"; riseTick: number; rebels: number; tile: number; sackTick: number } | null;
  // No new rebellion before this tick.
  rebellionCalm?: number;
  // Population control: the tribe stops growing at this many people (null or
  // missing: it grows freely).
  popLimit?: number | null;
  // Elder Ama's one-line hints (src/game/hints.ts): the one showing, and every
  // one already shown (each comes once a game).
  hint?: { id: string; tick: number } | null;
  hintsSeen?: string[];
  hintTick?: number;
  // Beliefs: what the people decided about the river, and the next festival.
  riverChoice?: "honour" | "tame";
  // Realistic time (a joke mode): the calendar runs in real time from this
  // moment (ms since 1970), and the sky follows the real clock.
  realTimeFrom?: number;
  nextFestivalTick?: number;
  // Chief XP (only goes up) and level (missing in older saves: 0 and 1).
  xp?: number;
  chiefLevel?: number;
  // When the next small moment happens (missing in older saves).
  nextMomentTick?: number;
  lastMoment?: string;
  // The last home lost (burned, wrecked, broken down) and when, so the
  // "no roof" warning can say what happened.
  homeLost?: { name: string; tick: number } | null;
  // The last small moment and where it happened, so the map can show it.
  moment?: { id: string; tick: number; tile: number } | null;
  // Famine emergency measures (missing in older saves).
  forageReadyAt?: number;
  seedEatenUntil?: number;
  // Ticks spent with Sustainability below COLLAPSE.level (missing in older saves).
  collapseTicks?: number;
  // How worn out the land is: counts up while Sustainability is below LAND.strainLevel.
  strainTicks: number;
  // How many people are sick right now, and how many the current outbreak has killed.
  sick?: number;
  // Until this tick, no disease strikes unless the player invites it (early calm).
  calmUntil?: number;
  // Recently recovered people who can't catch it again for a while.
  immune?: number;
  outbreakDeaths?: number;
  // Campfires whose keeper the player sent away (tile ids). Every other
  // campfire has someone who adds wood when it burns out.
  untended?: number[];
  // Seconds of fuel left in each campfire, by tile id. 0 or missing = out.
  fires?: Record<number, number>;
  // Elder lessons already shown, the one on screen, and when it appeared.
  lessonsSeen?: string[];
  lesson?: string | null;
  lessonTick?: number;
  // Running counts for advancement goals, and each goal's count when it became reachable.
  tally?: Partial<Record<TallyKey, number>>;
  goalStart?: Record<string, Partial<Record<TallyKey, number>>>;
  // The guided step after an advancement: which one, and the building count when it began.
  coach?: { node: string; from: number } | null;
  // How many warriors carry spears (fight 1.5x). Missing in older saves.
  spearmen?: number;
  // How many of the warriors are archers, and how many ride (each its own
  // share of `soldiers`, apart from the spearmen).
  archers?: number;
  riders?: number;
  // Hired mercenaries: how many, and the tick they leave.
  mercs?: { count: number; until: number } | null;
  // How work is organised and paid (chosen from the Ancient era), how
  // unequal incomes are (0-100), when it last changed, and free markets'
  // booms and busts.
  economy?: {
    system: EconomySystem;
    wage: Wage;
    inequality: number;
    changed: number;
    cycle: { kind: "boom" | "bust"; until: number } | null;
    nextCycle: number;
    unpaid?: boolean;
  };
  // How rich each person is (from the Ancient era): the level, the island's
  // luck, checks in a row past a line, levels reached so far, and the latest
  // income per person a day.
  income?: { level: IncomeLevel; luck: number; since: number; streak: number; reached: IncomeLevel[]; nextLuck: number; perPerson: number };
  // The Council of Islands (from the Ancient era, once we know two peoples):
  // whether we joined, the next session, the resolutions in force (until
  // when, and whether we broke one), our standing (-100..100), a vote
  // waiting for us (the members' votes already cast), and the last result.
  council?: {
    joined: boolean;
    next: number;
    laws: { id: LawId; until: number; broken?: boolean }[];
    standing: number;
    vote: { law: LawId; votes: Record<KingdomId, boolean> } | null;
    last?: { law: LawId; passed: boolean; yes: number; no: number; ours?: boolean };
  };
  // Dev mode: advancement goals count as met.
  devGoals?: boolean;
  // When the last big moment (event, raid, lesson, outbreak) began, for QUIET_GAP.
  lastBigTick?: number;
  // Knowledge milestones already reached (each pays out once).
  milestones?: string[];
  // Advancements Elder Ama has already said we can afford (so she says it once).
  knowledgeNotified?: string[];
  // Saplings planted so far.
  planted?: number;
  // The last event card shown, so it isn't repeated right away.
  lastEvent?: string;
  // Forest tiles the tribe has chosen to protect: woodcutters never cut them.
  protectedTiles?: number[];
  // How each woodcutter works, by tile id: clear-cut (default) or selective.
  logging?: Record<number, "clear" | "selective">;
  // Sustainability sampled every 5 ticks, oldest first (for the trend arrow).
  sustainTrail?: number[];
  // The last fight with raiders, so the 3D scene can play it out.
  battle?: Battle | null;
  // After beating raiders from the sea: the chance (till `until`) to strike
  // back at their camp, and our warriors out doing it (`sent`, `spears` of
  // them with spears; home at `back`).
  strikeOffer?: { until: number; strength: number; fromTile: number } | null;
  strike?: { start: number; back: number; sent: number; spears: number; strength: number; fromTile: number } | null;
  // Prisoners of war: how many, whose (a kingdom, or raiders/rivals with none),
  // since when, and (put to work) until when.
  pows?: { count: number; kingdom?: KingdomId; from: string; at: number; workUntil?: number } | null;
  // People caught in the last wildfire: where they fell and when (for the 3D scene).
  fireVictims?: { tile: number; tick: number }[];
  // Total forest growth near the village when the game began (100% Sustainability).
  forestBaseline: number;
  soldiers: number;
  raid: Raid | null;
  // Where the last earthquake struck (the cracks run out from there).
  quakeAt?: number;
  // Planned buildings, oldest first: each is built by itself as soon as we can afford it.
  plans?: { tile: number; building: string }[];
  // Raids seen so far (the first is always a small band), and a dev-chosen next kind.
  raidsSeen?: number;
  devNextRaid?: RaidKind;
  nextRaidTick: number;
  meters: Meters;
  modifiers: { sustainability: number; happiness: number };
  researched: string[];
  secretsFound: string[];
  flags: { rocket: boolean; scouted: boolean };
  scoutsSent: number;
  dev: boolean;
  tutorialStep: number;
  event: EventCard | null;
  nextEventTick: number;
  log: string[];
}

// A fight at sea before a landing: our warships against theirs (`ours` and
// `theirs` ships), theirs `sunk`, ours `lost`, how much our ships weakened
// their defenders (`shell`, 0-1) and what share of our landing force drowned.
export type SeaFight = { ours: number; theirs: number; sunk: number; lost: number; shell: number; drowned: number; battle?: import("./sea").SeaBattle; commanded?: boolean };
