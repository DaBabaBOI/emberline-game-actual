"use client";

import { useState } from "react";
import { HowToPlay } from "@/components/civ/how-to-play";
import { HOME } from "@/lib/home";
import { UpdatesBar } from "@/components/updates-bar";
import { CULTURES, DIFFICULTIES, ERAS } from "@/game/content";
import { DEFAULT_NATION, type NewGameOptions } from "@/game/engine";
import type { CultureId, DifficultyId, GameState } from "@/game/types";
import { SAVE_VERSION } from "@/game/engine";
import { loadFromCloud } from "@/lib/online";
import { cn } from "@/lib/utils";
import { PixelIcon } from "@/components/civ/pixel-icon";
import { isOffensive } from "@/lib/names";
import type { IconId } from "@/game/sprites";

// Set once a game has been started in this browser (First time is then no longer the default).
const PLAYED_KEY = "emberline-played";

export function TitleScreen({
  canContinue,
  onContinue,
  onStart,
  onLoadCloud,
  onMultiplayer,
}: {
  // Play together (multiplayer lobby).
  onMultiplayer: () => void;
  canContinue: boolean;
  onContinue: () => void;
  // Continue a game saved to the cloud with its code.
  onLoadCloud: (state: GameState) => void;
  onStart: (culture: CultureId, difficulty: DifficultyId, options?: NewGameOptions) => void;
}) {
  const [devMode] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).has("dev");
    } catch {
      return false;
    }
  });
  const [culture, setCulture] = useState<CultureId>("balanced");
  const [nation, setNation] = useState("");
  const [realistic, setRealistic] = useState(false);
  const [speedrun, setSpeedrun] = useState(false);
  // Someone who has never started a game here gets First-time mode by default.
  const [difficulty, setDifficulty] = useState<DifficultyId>(() => {
    try {
      return localStorage.getItem(PLAYED_KEY) ? "normal" : "first";
    } catch {
      return "normal";
    }
  });
  // Names other players may see: no slurs.
  const badName = isOffensive(nation);
  const start = (options?: NewGameOptions) => {
    if (badName) return;
    try {
      localStorage.setItem(PLAYED_KEY, "1");
    } catch {
      // Private mode: fine, they just see First time again next visit.
    }
    onStart(culture, difficulty, speedrun ? { ...options, speedrun: true, realTimeFrom: undefined } : options);
  };
  const [guide, setGuide] = useState(false);
  const [cloudCode, setCloudCode] = useState("");
  const [cloudStatus, setCloudStatus] = useState<"idle" | "loading" | "missing" | "old">("idle");

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-sky-200 via-sky-50 to-[#fbf7ef] text-stone-900">
      <UpdatesBar />
      {guide && <HowToPlay onClose={() => setGuide(false)} />}
      <div className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-3xl">
          <div className="mb-8 text-center">
            <p className="font-pixel text-sm font-semibold uppercase tracking-[0.3em] text-amber-700">
              A sustainability trade-off game
            </p>
            <h1 className="font-pixel mt-2 flex items-center justify-center gap-3 text-6xl font-bold">
              <PixelIcon name="flame" size={56} />
              Emberline
            </h1>
            <p className="mt-3 text-stone-600">
              Build a civilisation that lasts, without destroying the land that feeds it.
            </p>
            <button type="button" onClick={() => setGuide(true)} className="font-pixel mt-2 text-sm text-amber-800 underline" data-testid="title-how-to-play">
              How to play
            </button>
          </div>

          {canContinue && (
            <button
              type="button"
              onClick={onContinue}
              className="pixel-btn font-pixel mb-6 w-full bg-amber-400 py-3 text-lg font-semibold text-stone-900 hover:bg-amber-300"
            >
              Continue saved game
            </button>
          )}

          <button
            type="button"
            onClick={onMultiplayer}
            className="pixel-btn font-pixel mb-6 flex w-full items-center justify-center gap-2 bg-indigo-600 py-3 text-lg font-semibold text-white hover:bg-indigo-500"
            data-testid="play-together"
          >
            <PixelIcon name="person" size={22} />
            Play together (up to 4)
          </button>

          <div className="pixel-panel p-5">
            <label className="font-pixel mb-4 block">
              <span className="mb-1 block text-lg font-semibold">Name your people</span>
              <input
                value={nation}
                onChange={(e) => setNation(e.target.value.slice(0, 24))}
                placeholder={DEFAULT_NATION}
                maxLength={24}
                className="w-full border-[3px] border-[#2b2119] bg-white px-3 py-2 text-base outline-none focus:bg-amber-50"
                data-testid="nation-input"
              />
              {badName && (
                <span className="mt-1 block text-sm text-red-700" data-testid="name-not-allowed">
                  That name isn&apos;t allowed. Please choose another.
                </span>
              )}
            </label>
            <h2 className="font-pixel mb-3 text-lg font-semibold">Choose your culture</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(CULTURES) as CultureId[]).map((id) => {
                const c = CULTURES[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCulture(id)}
                    className={cn(
                      "pixel-btn p-3 text-left",
                      culture === id ? "bg-amber-200" : "bg-white hover:bg-amber-50",
                    )}
                  >
                    <PixelIcon name={c.icon} size={32} />
                    <div className="font-pixel mt-1 font-medium">{c.name}</div>
                    <div className="text-xs text-stone-500">{c.blurb}</div>
                  </button>
                );
              })}
            </div>

            <h2 className="font-pixel mb-3 mt-6 text-lg font-semibold">Difficulty</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(DIFFICULTIES) as DifficultyId[]).map((id) => {
                const d = DIFFICULTIES[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDifficulty(id)}
                    className={cn(
                      "pixel-btn p-3 text-left",
                      difficulty === id ? "bg-emerald-200" : "bg-white hover:bg-emerald-50",
                    )}
                  >
                    <div className="font-pixel font-medium">{d.name}</div>
                    <div className="text-xs text-stone-500">{d.blurb}</div>
                  </button>
                );
              })}
            </div>

            <label className="mt-4 flex items-center gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                checked={realistic}
                onChange={(e) => setRealistic(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
                data-testid="realistic-time"
              />
              <span>
                <span className="font-semibold">Realistic time</span> (a joke, Stone Age only): the calendar runs in real time, with hours and seasons.
              </span>
            </label>
            <label className="mt-2 flex items-center gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                checked={speedrun}
                onChange={(e) => setSpeedrun(e.target.checked)}
                className="h-4 w-4 accent-amber-600"
                data-testid="speedrun-toggle"
              />
              <span>
                <span className="font-semibold">Speedrun</span>: a real-time timer from the first second to the end of the story, with a split for every era. No
                tutorial, no Elder Ama, no secret names. Finish to post your time to the records (new games only; edited saves don&apos;t count).
              </span>
            </label>
            <h2 className="font-pixel mb-3 mt-6 text-lg font-semibold">Choose a game</h2>
            <div className="mb-3">
              <ModeCard
                icon="elder"
                title="Story: The Ember Keepers"
                blurb="One ember survived the flight from the dry lands. Carry it through thirteen chapters and six eras, with Elder Ama, bold Kito and clever Lina, all the way to the stars."
                facts={["A told story with scenes between the characters", "Objectives for every chapter, and rewards", "One ending: the Ember Ark"]}
                tone="bg-purple-700 hover:bg-purple-600"
                action="Begin the story"
                onClick={() => start({ nation, story: true })}
                testId="start-story"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <ModeCard
                icon="flame"
                title="From the Stone Age"
                blurb="Grow a small tribe into a nation, era by era, without wrecking the land that feeds it."
                facts={["Starts with a short guided tutorial", "Six eras, from campfires to cities", "Play at your own pace, save any time"]}
                tone="bg-emerald-600 hover:bg-emerald-500"
                action={canContinue ? "Start a new game" : "Start"}
                onClick={() => start({ nation, ...(realistic ? { realTimeFrom: Date.now() } : {}) })}
                testId="start-stone"
              />
              <ModeCard
                icon="factory"
                title="Build to Last"
                blurb="It's 1850, the age of coal. Build a town, then solve three big problems at once and keep them solved."
                facts={["Clean the air, switch to clean power, house and feed 45", "30 new advancements, short and simple", "A shorter game with a short guide"]}
                tone="bg-sky-700 hover:bg-sky-600"
                action="Start in 1850"
                onClick={() => start({ nation, mode: "last" })}
                testId="start-last"
              />
              <ModeCard
                icon="sword"
                title="General"
                blurb="The King has made you his General. Spend his gold on an army and a fleet, declare war, and take both kingdoms across the sea."
                facts={["Starts in 1250 in a fortress town, with a war chest", "The King's orders, his favour, and you can talk to him", "Lead every raid and conquest yourself"]}
                tone="bg-red-800 hover:bg-red-700"
                action="Serve the King"
                onClick={() => start({ nation, mode: "general" })}
                testId="start-general"
              />
              <ModeCard
                icon="scroll"
                title="Independence"
                blurb="Right after the Middle Ages: your well-run city declares itself free, and the old Crown sends its armies to take it back."
                facts={["Starts in 1776 with a whole city already built", "Beat the Crown, make a friend abroad, grow a free people", "Battles, prisoners and diplomacy"]}
                tone="bg-indigo-700 hover:bg-indigo-600"
                action="Declare independence"
                onClick={() => start({ nation, mode: "free" })}
                testId="start-free"
              />
            </div>
          </div>

          {devMode && (
            <div className="pixel-panel mt-6 border-dashed p-4">
              <h2 className="font-pixel mb-1 text-lg font-semibold">Dev mode</h2>
              <p className="mb-3 text-xs text-stone-500">
                Start in any era with 999 of everything and earlier advancements done.
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ERAS.map((era, i) => (
                  <button
                    key={era.name}
                    type="button"
                    onClick={() => onStart(culture, difficulty, { dev: true, startEra: i, nation })}
                    className="pixel-btn font-pixel bg-sky-100 px-2 py-2 text-sm hover:bg-sky-200"
                  >
                    {era.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            className="pixel-panel mt-6 flex flex-wrap items-center gap-2 p-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setCloudStatus("loading");
              const saved = await loadFromCloud(cloudCode);
              if (!saved) return setCloudStatus("missing");
              if (saved.version !== SAVE_VERSION) return setCloudStatus("old");
              onLoadCloud(saved);
            }}
          >
            <span className="font-pixel text-sm font-semibold">Continue from a cloud save</span>
            <input
              value={cloudCode}
              onChange={(e) => setCloudCode(e.target.value)}
              placeholder="ABCD-1234"
              maxLength={9}
              className="font-num w-32 border-2 border-[#2b2119] bg-white px-2 py-1 text-lg uppercase tracking-widest"
              data-testid="cloud-code-input"
            />
            <button
              type="submit"
              disabled={cloudCode.replace(/[^A-Za-z0-9]/g, "").length !== 8 || cloudStatus === "loading"}
              className="pixel-btn font-pixel bg-sky-100 px-3 py-1 text-sm hover:bg-sky-200 disabled:opacity-40"
            >
              {cloudStatus === "loading" ? "Loading..." : "Load"}
            </button>
            {cloudStatus === "missing" && <span className="text-sm text-red-700">No save with that code (or you&apos;re offline).</span>}
            {cloudStatus === "old" && <span className="text-sm text-red-700">That save is from an older version of the game.</span>}
          </form>

          <p className="mt-6 text-center text-sm text-stone-500">
            <a href={HOME} className="underline">
              Back to the project page
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

// One of the two main ways to play, side by side on the title screen.
function ModeCard({
  icon,
  title,
  blurb,
  facts,
  tone,
  action,
  onClick,
  testId,
}: {
  icon: IconId;
  title: string;
  blurb: string;
  facts: string[];
  tone: string;
  action: string;
  onClick: () => void;
  testId: string;
}) {
  return (
    <div className="pixel-btn flex flex-col bg-white p-3">
      <div className="flex items-center gap-2">
        <PixelIcon name={icon} size={32} />
        <h3 className="font-pixel text-xl font-bold">{title}</h3>
      </div>
      <p className="mt-1 text-sm text-stone-600">{blurb}</p>
      <ul className="mt-2 flex-1 space-y-0.5 text-xs text-stone-700">
        {facts.map((f) => (
          <li key={f} className="flex gap-1.5">
            <span className="text-amber-600">▸</span>
            {f}
          </li>
        ))}
      </ul>
      <button type="button" onClick={onClick} className={cn("pixel-btn font-pixel mt-3 w-full py-2.5 text-lg font-semibold text-white", tone)} data-testid={testId}>
        {action}
      </button>
    </div>
  );
}
