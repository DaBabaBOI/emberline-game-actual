"use client";

import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
} from "react";
import { TUTORIAL } from "@/game/content";
import { commanding, reducer, saveGame, tickSeconds, type Action } from "@/game/engine";
import { guideFor } from "./guide";
import { useGuideLost } from "./guide-lost";
import { useLeader } from "./world/leader";
import type { GameState } from "@/game/types";

// A screen that covers the map (the game waits while it is open).
export type Panel = "tree" | "kingdoms" | "space" | "economy" | "council" | "war" | "king" | "studies" | null;

interface GameContextValue {
  state: GameState;
  dispatch: Dispatch<Action>;
  selected: string | null;
  setSelected: (id: string | null) => void;
  panel: Panel;
  setPanel: (panel: Panel) => void;
  // The game waits while Elder Ama thinks about a question (Ask Elder Ama).
  setAsking: (asking: boolean) => void;
  // Whether time is passing, and how long a tick takes now (ms).
  // `waiting`: why time is held although the game isn't paused (Ama's guided step).
  clock: { running: boolean; msPerTick: number; waiting: string | null };
}

const GameContext = createContext<GameContextValue | null>(null);

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside GameProvider");
  return ctx;
}

export function GameProvider({
  initial,
  children,
}: {
  initial: GameState;
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(reducer, initial);
  const [selected, setSelected] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [asking, setAsking] = useState(false);

  // Time stands still while the tutorial hand is guiding: the starting resources
  // cover every step exactly, so nothing should be eaten or burned meanwhile.
  // It only runs if the player is somehow short and has to wait.
  const inTutorial = state.tutorialStep < TUTORIAL.length;
  // The same goes for Elder Ama's guided step after an advancement.
  // ...but only while the hand can show where to click: not in first person
  // (the build bar isn't there), and not when what it points at is out of view.
  const fp = useLeader().view === "fp";
  const guideLost = useGuideLost();
  const held =
    ((inTutorial && !state.dev) || (!inTutorial && !!state.coach)) && guideFor(state, selected, panel).waiting === null && !fp && !guideLost;
  // The world waits while the debrief is on screen.
  // ...and while a discovery scene plays.
  // ...and while Elder Ama thinks about a question.
  // ...and while the player commands a battle.
  // ...and while we decide how to greet a new people, or what to do at old ruins.
  const paused = !!state.debrief || !!state.cutscene || asking || (!!state.nameEgg && !state.nameEgg.seen) || !!state.story?.scene || commanding(state) || !!state.assault || !!state.contact || !!state.ruinsSearch;

  // First-time mode starts with a slower clock (tickSeconds).
  const perTick = tickSeconds(state);
  const ticking = !(state.speed === 0 || state.phase !== "playing" || panel || held || paused);
  const msPerTick = (perTick * 1000) / Math.max(1, state.speed);
  // One steady timer. Time spent running adds up across short stops (Ama's
  // hand finding its target and losing it again as the camera moves, a panel
  // opened for a moment) instead of starting the tick over each time: a timer
  // restarted faster than a tick never ticks, and time froze or stuttered.
  const ticker = useRef({ ticking, msPerTick });
  useEffect(() => {
    ticker.current = { ticking, msPerTick };
  }, [ticking, msPerTick]);
  useEffect(() => {
    let done = 0;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(now - last, 1000);
      last = now;
      const t = ticker.current;
      if (!t.ticking) return;
      done += dt;
      if (done >= t.msPerTick) {
        // Never more than one tick at once (no burst after a hidden tab).
        done = Math.min(done - t.msPerTick, t.msPerTick / 2);
        dispatch({ type: "tick" });
      }
    }, 40);
    return () => clearInterval(id);
  }, [dispatch]);
  // An event card stops the clock too (the engine ignores ticks meanwhile).
  const waiting = state.speed > 0 && !panel && !paused && held ? "Time waits while Elder Ama shows you" : null;
  const clock = { running: ticking && !state.event, msPerTick, waiting };

  const lastTick = useRef(state.tick);
  useEffect(() => {
    // Save every few ticks, after anything the player does (a change that isn't a
    // tick, like entering a new era), and always the moment the game ends, so a lost
    // game can never be "continued" from a save made a few seconds earlier.
    const ticked = state.tick !== lastTick.current;
    lastTick.current = state.tick;
    if (!ticked || state.tick % 5 === 0 || inTutorial || state.phase !== "playing") saveGame(state);
  }, [state, inTutorial]);

  return (
    <GameContext.Provider value={{ state, dispatch, selected, setSelected, panel, setPanel, setAsking, clock }}>
      {children}
    </GameContext.Provider>
  );
}
