// Sea battles (General mode): our warships against a kingdom's fleet, fought
// out over a few rounds before a landing. Each kingdom keeps its own kind of
// fleet, the weather changes how ships move and shoot, their admiral picks a
// new tactic every round (and rarely the same one twice), and something may
// happen partway through. The rounds are kept so the fight can be watched.

export type FleetKind = "light" | "heavy" | "fire" | "mixed";
export type SeaWeather = "calm" | "windUs" | "windThem" | "storm" | "fog";
export type SeaTactic = "line" | "ram" | "board" | "encircle" | "feint" | "trap" | "fire" | "shore" | "flee" | "chase" | "unopposed";
export type SeaEvent = "reinforce" | "fortUs" | "fortThem" | "squall" | "reef";

export type SeaRound = {
  tactic: SeaTactic;
  text: string;
  // Ships left on each side after the round, and how many burned or were taken.
  ours: number;
  theirs: number;
  event?: SeaEvent;
  // Our ships broke off (the "flee" was ours).
  ourFlee?: boolean;
};

export type SeaBattle = {
  kind: FleetKind;
  weather: SeaWeather;
  rounds: SeaRound[];
  // Ships at the start (theirs counts ships that joined partway).
  ours: number;
  theirs: number;
  sunk: number;
  lost: number;
  // Our ships they boarded and took.
  taken: number;
  // How the sea is held at the end (0: theirs, 1: ours).
  edge: number;
  // Share of our landing force drowned (their fire on our boats), and share
  // of their soldiers' boats we sank (when they escort an invasion).
  drowned: number;
  transports: number;
  // How much our guns weakened their defenders from the bay (our landings).
  shell: number;
};

export const FLEETS: Record<FleetKind, { name: string; ships: string; size: number; guns: number; hull: number; ram: number; board: number; fire: number; speed: number }> = {
  light: { name: "fast raiders", ships: "fast raiders", size: 1.5, guns: 0.75, hull: 0.75, ram: 0.5, board: 1.5, fire: 0, speed: 1.4 },
  heavy: { name: "heavy warships", ships: "heavy warships", size: 0.8, guns: 1.45, hull: 1.5, ram: 1.5, board: 0.7, fire: 0, speed: 0.7 },
  fire: { name: "warships with fire ships", ships: "warships and fire ships", size: 1.1, guns: 0.95, hull: 0.9, ram: 0.8, board: 0.9, fire: 1, speed: 1 },
  mixed: { name: "a mixed fleet", ships: "mixed warships", size: 1.05, guns: 1.05, hull: 1.05, ram: 1, board: 1, fire: 0.5, speed: 1 },
};

export const SEA_WEATHER: Record<SeaWeather, { name: string; guns: number; rounds: number; text: string }> = {
  calm: { name: "Dead calm", guns: 1, rounds: 5, text: "Dead calm: no wind to ram with or to carry fire ships, so it is a duel of guns." },
  windUs: { name: "Strong wind behind us", guns: 1, rounds: 5, text: "A strong wind at our backs: we hold the weather side and fire first." },
  windThem: { name: "Strong wind behind them", guns: 1, rounds: 5, text: "A strong wind at their backs: they hold the weather side, and it carries them onto us." },
  storm: { name: "Storm", guns: 0.65, rounds: 4, text: "A storm: guns miss in the heavy sea, ships founder, and ramming is deadly." },
  fog: { name: "Fog bank", guns: 0.7, rounds: 4, text: "A fog bank: guns fire blind, and ships loom out of the murk close enough to board." },
};

// How hard each side fights per ship and round.
const FIRE = 0.16;

export function seaBattle(o: {
  ours: number;
  theirs: number;
  kind: FleetKind;
  weather: SeaWeather;
  rand: () => number;
  // Our gun drill (naval doctrine), and their era's arms against ours.
  ourGuns: number;
  // Whose coast it is near: our landing ("theirs": their fort may fire), or
  // their invasion off our shore ("ours").
  coast: "theirs" | "ours";
  // Ships that may come to help them partway (an ally, or ships held back).
  help: number;
  helpName: string;
  // Forts on each coast (General mode: they have one; ours if we built walls).
  fortThem: number;
  fortUs: number;
  enemy: string;
  ship: string;
}): SeaBattle {
  const F = FLEETS[o.kind];
  const W = SEA_WEATHER[o.weather];
  const r = o.rand;
  const rounds: SeaRound[] = [];
  let ours = o.ours;
  let theirs = o.theirs;
  let started = o.theirs;
  let taken = 0;
  let drown = 0;
  let transports = 0;
  let fireLeft = F.fire ? Math.max(1, Math.round(o.theirs * 0.35 * F.fire)) : 0;
  let last: SeaTactic | null = null;
  let feinted = false;
  let trap = false;
  let underFort = false;
  let fortFor: "us" | "them" | null = null;
  let surprised = false;
  let ourFled = false;
  const surpriseAt = r() < 0.55 ? 1 + Math.floor(r() * 2) : -1;
  const n = (x: number) => Math.max(0, Math.round(x));
  const ship = (k: number) => `${k} ${o.ship}${k === 1 ? "" : "s"}`;
  const they = o.enemy;

  if (!ours) {
    // Nothing of ours to meet them: they shoot at our boats as they please.
    const hits = theirs * F.guns * FIRE * W.guns * 4 * (0.85 + r() * 0.3);
    drown = Math.min(0.32, hits * 0.035);
    rounds.push({ tactic: "unopposed", text: `${they}'s ${F.name} (${ship(n(theirs))}) fall on our boats, and we have no warships to stop them.`, ours: 0, theirs: n(theirs) });
    return { kind: o.kind, weather: o.weather, rounds, ours: 0, theirs: n(theirs), sunk: 0, lost: 0, taken: 0, edge: 0, drowned: Math.round(drown * 100) / 100, transports: 0, shell: 0 };
  }

  for (let i = 0; i < W.rounds && ours >= 0.5 && theirs >= 0.5; i++) {
    let event: SeaEvent | undefined;
    const notes: string[] = [];
    // Partway, something happens.
    if (i === surpriseAt && !surprised) {
      surprised = true;
      const roll = r();
      if (roll < 0.4 && o.help > 0) {
        const come = Math.max(1, Math.round(o.help * (0.5 + r() * 0.5)));
        theirs += come;
        started += come;
        event = "reinforce";
        notes.push(`${o.helpName} sail in: ${come} more ships join them!`);
      } else if (roll < 0.7 && (o.coast === "theirs" ? o.fortThem : o.fortUs) > 0) {
        // The fort fires for whoever holds the shore side of the fight.
        fortFor = ours * o.ourGuns >= theirs * F.guns ? "us" : "them";
        if (o.coast === "ours" && fortFor === "them") fortFor = "us";
        event = fortFor === "us" ? "fortUs" : "fortThem";
        notes.push(
          fortFor === "us"
            ? o.coast === "theirs"
              ? `We push them off the shore side, and their own coastal fort's guns now hit their ships as much as ours!`
              : `The fight drifts under our coastal fort, and its guns open up on them.`
            : `They hold the shore side, and their coastal fort joins in against us.`,
        );
      } else if (roll < 0.85) {
        const lostUs = ours > 1 && r() < 0.5 ? 1 : 0;
        const lostThem = theirs > 1 ? 1 : 0;
        ours -= lostUs;
        theirs -= lostThem;
        event = "squall";
        notes.push(`A squall sweeps the fight: ${[lostThem ? "one of theirs" : "", lostUs ? "one of ours" : ""].filter(Boolean).join(" and ") || "nobody"} capsizes.`);
      } else {
        // The chasing side runs onto a reef.
        if (theirs * F.guns > ours * o.ourGuns) theirs -= 1;
        else ours = Math.max(0, ours - 1);
        event = "reef";
        notes.push(theirs * F.guns > ours * o.ourGuns ? `One of their ships, too eager, tears its hull open on a reef.` : `One of our ships runs aground on a hidden reef.`);
      }
    }

    const power = (k: number, g: number, h: number) => k * g * h;
    const odds = power(theirs, F.guns, F.hull) / Math.max(0.01, power(ours, o.ourGuns, 1));
    // Their admiral weighs what would work best now.
    let tactic: SeaTactic;
    if (trap) tactic = "trap";
    else if (theirs < started * 0.35 && odds < 0.8) tactic = "flee";
    else {
      const score: Partial<Record<SeaTactic, number>> = {
        line: 1 * (o.weather === "calm" ? 1.25 : 1),
        ram: o.weather === "calm" ? 0 : F.ram * (o.weather === "storm" ? 1.3 : 1) * (o.weather === "windThem" ? 1.35 : o.weather === "windUs" ? 0.6 : 1) * (odds > 0.8 ? 1.1 : 0.7),
        board: F.board * (o.weather === "fog" ? 1.5 : 1) * (o.weather === "storm" ? 0.5 : 1) * (odds >= 1 ? 1.2 : 0.6),
        encircle: odds >= 1.3 ? 1.4 * F.speed * (o.weather === "fog" ? 0.7 : 1) : 0,
        feint: !feinted && i < W.rounds - 1 ? 0.8 * F.speed * (o.weather === "fog" ? 1.5 : o.weather === "calm" ? 0.6 : 1) * (odds < 1.2 ? 1.2 : 0.8) : 0,
        fire: fireLeft > 0 && o.weather !== "calm" && o.weather !== "storm" ? 1.6 * F.fire * (o.weather === "windThem" ? 1.4 : o.weather === "windUs" ? 0.4 : 1) : 0,
        shore: o.coast === "theirs" && o.fortThem > 0 && odds < 0.75 && !underFort ? 1.7 : 0,
      };
      if (last && score[last]) score[last] = score[last]! * 0.45;
      let best: SeaTactic = "line";
      let top = -1;
      for (const [t, v] of Object.entries(score) as [SeaTactic, number][]) {
        const s = v * (0.7 + r() * 0.6);
        if (s > top) {
          top = s;
          best = t;
        }
      }
      tactic = best;
    }
    last = tactic;

    // Fire this round, before the tactic changes it.
    const wind = (side: "us" | "them") => (o.weather === "windUs" ? (side === "us" ? 1.25 : 0.9) : o.weather === "windThem" ? (side === "them" ? 1.25 : 0.9) : 1);
    let ourHits = ours * o.ourGuns * FIRE * W.guns * wind("us") * (0.8 + r() * 0.4);
    let theirHits = theirs * F.guns * FIRE * W.guns * wind("them") * (0.8 + r() * 0.4);
    let burned = 0;
    let board = 0;
    let text = "";
    switch (tactic) {
      case "line":
        text = `They form a line of battle and trade broadsides.`;
        break;
      case "ram":
        theirHits *= 1.45;
        ourHits *= 1.15;
        text = o.weather === "storm" ? `Their heavy bows come at us out of the storm to ram.` : `They drive straight at us to ram.`;
        break;
      case "board":
        board = Math.min(ours, theirHits * 0.45 * F.board * (o.weather === "fog" ? 1.3 : 1));
        theirHits *= 0.55;
        ourHits *= 1.1;
        text = o.weather === "fog" ? `Out of the fog they grapple our ships and swarm aboard.` : `They close in and try to board.`;
        break;
      case "encircle":
        theirHits *= 1.3;
        ourHits *= 0.85;
        text = `They spread out and close around us from both sides.`;
        break;
      case "feint":
        feinted = true;
        trap = true;
        ourHits *= 0.35;
        theirHits *= 0.4;
        text = `They turn and run, as if beaten. Our ships give chase...`;
        break;
      case "trap":
        trap = false;
        theirHits *= 1.55;
        ourHits *= 0.8;
        text = `...straight into a trap: they wheel round and rake our strung-out ships.`;
        break;
      case "fire": {
        const sent = Math.min(fireLeft, Math.max(1, Math.round(theirs * 0.3)));
        fireLeft -= sent;
        theirs -= sent;
        burned = Math.min(ours, sent * (0.55 + r() * 0.35) * (o.weather === "windThem" ? 1.3 : 1));
        ourHits *= 0.7;
        text = `They set ${sent} fire ship${sent === 1 ? "" : "s"} ablaze and let the wind carry them into our line.`;
        break;
      }
      case "shore":
        underFort = true;
        ourHits *= 0.75;
        text = `Outgunned, they pull back under the guns of their coastal fort.`;
        break;
      case "flee":
        ourHits *= 0.6;
        theirHits *= 0.3;
        text = `Beaten, the rest of their fleet runs for home.`;
        break;
    }
    // Forts that joined fire too.
    const fortGuns = 1 + 0.25 * Math.max(o.fortThem, o.fortUs);
    if (underFort || fortFor === "them") theirHits += fortGuns * FIRE * 3;
    if (fortFor === "us") ourHits += fortGuns * FIRE * 3;
    // The fire splits between warships and the boats they carry or guard.
    const atBoats = o.coast === "theirs" ? (odds < 1 ? 0.3 : 0.15) + (o.kind === "light" ? 0.15 : 0) : 0;
    const atTheirBoats = o.coast === "ours" ? (tactic === "flee" ? 0.6 : 0.3) : 0;
    drown += theirHits * atBoats * 0.035;
    transports += ourHits * atTheirBoats * 0.05;
    if (o.weather === "storm" && r() < 0.35) theirs = Math.max(0, theirs - 0.5);
    ours = Math.max(0, ours - (theirHits * (1 - atBoats)) / 1 - burned - board);
    theirs = Math.max(0, theirs - (ourHits * (1 - atTheirBoats)) / F.hull);
    taken += board;
    theirs += board * 0.6;
    if (board >= 0.5) text += ` They take ${n(board) === 1 ? "one of our ships" : `${n(board)} of our ships`}.`;
    if (burned >= 0.5) text += ` ${n(burned) === 1 ? "One of ours burns" : `${n(burned)} of ours burn`} to the waterline.`;
    rounds.push({ tactic, text: [...notes, text].join(" "), ours: n(ours), theirs: n(theirs), event });
    if (tactic === "flee") break;
    // Our captains break off rather than lose every ship.
    if (ours >= 0.5 && ours < o.ours * 0.4 && theirs * F.guns > ours * o.ourGuns * 1.2) {
      rounds.push({ tactic: "flee", text: `Badly outgunned, our last ships break off and run for the open sea, leaving the landing boats unguarded.`, ours: n(ours), theirs: n(theirs), ourFlee: true });
      if (o.coast === "theirs") drown += theirs * F.guns * FIRE * W.guns * 1.5 * 0.035;
      ourFled = true;
      break;
    }
  }
  // Our escort gone, what is left of theirs falls on our boats.
  if (ours < 0.5 && theirs >= 0.5 && o.coast === "theirs" && !ourFled) {
    drown += theirs * F.guns * FIRE * W.guns * 2 * 0.035;
    rounds.push({ tactic: "unopposed", text: `With our warships gone, their ships fall on our landing boats.`, ours: 0, theirs: n(theirs) });
  }
  if (ours >= 0.5 && theirs < 0.5) rounds.push({ tactic: "chase", text: `Their fleet is gone. The sea is ours.`, ours: n(ours), theirs: 0 });

  const oursLeft = n(ours);
  const theirsLeft = n(theirs);
  const lost = o.ours - oursLeft;
  const sunk = Math.max(0, n(started) - theirsLeft);
  const ourEnd = oursLeft * o.ourGuns;
  const theirEnd = theirsLeft * F.guns * F.hull;
  const edge = ourEnd + theirEnd > 0 ? ourEnd / (ourEnd + theirEnd) : 0;
  const fled = !ourFled && rounds.some((x) => x.tactic === "flee");
  const shell = o.coast === "theirs" && edge > 0.55 ? Math.min(0.25, 0.035 * oursLeft * o.ourGuns * (edge - 0.5) * 2 * (underFort && !fled ? 0.5 : 1)) : 0;
  return {
    kind: o.kind,
    weather: o.weather,
    rounds,
    ours: o.ours,
    theirs: n(started),
    sunk,
    lost: Math.max(0, lost),
    taken: n(taken),
    edge,
    drowned: Math.round(Math.min(0.32, drown) * 100) / 100,
    transports: Math.min(0.6, transports),
    shell: Math.round(shell * 100) / 100,
  };
}
