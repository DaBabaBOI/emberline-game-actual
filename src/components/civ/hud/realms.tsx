"use client";

// The weapon ages and the far realms (REALMS): what the armourers are working
// on, how to hurry them, and the title card when a new age comes in.

import { useEffect } from "react";
import { REALMS } from "@/game/content";
import { playSfx } from "@/lib/audio";
import { ageNeed, coinName, foeAge, fundCost, fundError, kingdomInfo, realmsOn, rushCost, rushError, weaponAge, weaponAgeDetail, weaponAgeName } from "@/game/engine";
import { useGame } from "@/components/civ/game-provider";
import { PixelIcon } from "@/components/civ/pixel-icon";

// The armourers' bench: this age, the next, and a way to pay for it sooner.
export function WeaponAgeBlock() {
  const { state, dispatch } = useGame();
  if (!realmsOn(state) || !state.realms) return null;
  const age = weaponAge(state);
  const need = ageNeed(age, state);
  const done = Math.min(1, state.realms.work / need);
  const err = fundError(state);
  const cost = fundCost(state).currency;
  const known = Object.keys(state.kingdoms ?? {}).length;
  const general = state.mode === "general";
  const foe = foeAge(state);
  const rushErr = rushError(state);
  const rush = rushCost(state).currency;
  return (
    <div className="mb-3 border-2 border-[#140e0a] bg-amber-50/80 p-2" data-testid="weapon-age">
      <div className="font-pixel flex items-center justify-between gap-2 font-semibold">
        <span className="flex items-center gap-1.5">
          <PixelIcon name="hammer" size={18} />
          Weapon age {age + 1}: {weaponAgeName(age)}
        </span>
        <span className="text-[11px] text-stone-600">+{Math.round(REALMS.strength * age * 100)}% army</span>
      </div>
      <p className="text-[11px] text-stone-600">
        The armourers are making <b>{weaponAgeName(age + 1)}</b>: {weaponAgeDetail(age + 1)} When they are ready, the army fights {Math.round(REALMS.strength * 100)}% harder and
        our ships reach {REALMS.perAge} more realms. We know {known} so far.
      </p>
      {general && (
        <p className={`text-[11px] ${foe > age ? "font-semibold text-red-700" : "text-stone-700"}`} data-testid="foe-age">
          The enemy kingdoms fight with {weaponAgeName(foe).toLowerCase()}
          {foe > age ? ": better weapons than ours!" : foe === age ? ", as good as ours." : ", behind ours."} Their armourers keep working too.
        </p>
      )}
      <div className="mt-1 flex items-center gap-2">
        <div className="relative h-3 flex-1 border border-[#140e0a] bg-stone-200" aria-label="Armourers' progress">
          <div className="absolute inset-y-0 left-0 bg-amber-500" style={{ width: `${Math.round(done * 100)}%` }} />
        </div>
        <button
          type="button"
          disabled={!!err}
          onClick={() => dispatch({ type: "fundArmourers" })}
          title={err ?? `Pay the armourers ${cost} ${coinName(state)} to work faster`}
          className="pixel-btn font-pixel bg-amber-400 px-2 py-0.5 text-xs text-[#2b2119] disabled:opacity-45"
          data-testid="fund-armourers"
        >
          Fund them · {cost}
        </button>
        {general && (
          <button
            type="button"
            disabled={!!rushErr}
            onClick={() => dispatch({ type: "rushArmourers" })}
            title={rushErr ?? `Pay the armourers everything they need: ${weaponAgeName(age + 1)} now`}
            className="pixel-btn font-pixel bg-red-700 px-2 py-0.5 text-xs text-white disabled:opacity-45"
            data-testid="rush-armourers"
          >
            Advance now · {rush}
          </button>
        )}
      </div>
    </div>
  );
}

// A new weapon age: its title card, and the realms our new ships have found.
export function AgeCard() {
  const { state, dispatch } = useGame();
  const news = state.ageNews;
  // The swell as the card comes up (once for each new age).
  const tick = news?.tick;
  useEffect(() => {
    if (tick !== undefined) playSfx("swell");
  }, [tick]);
  if (!news) return null;
  return (
    <div className="title-bars pointer-events-auto fixed inset-0 z-[45] flex items-center justify-center bg-black/70 p-3" data-testid="age-card">
      <div className="age-card w-[min(94vw,520px)] border-4 border-amber-500 bg-[#1b130d] p-5 text-center text-amber-50 shadow-2xl">
        <div className="font-pixel text-[11px] uppercase tracking-[0.3em] text-amber-400">A new age of war</div>
        <h2 className="age-title font-pixel mt-1 text-3xl font-bold">{weaponAgeName(news.age)}</h2>
        <p className="mt-2 text-sm text-amber-100/90">{weaponAgeDetail(news.age)}</p>
        <p className="mt-1 text-xs text-amber-300">Our army fights {Math.round(REALMS.strength * 100)}% harder.</p>
        {news.found.length > 0 && (
          <div className="mt-4">
            <div className="font-pixel text-[11px] uppercase tracking-widest text-amber-400">Our ships have found</div>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {news.found.map((id, i) => {
                const info = kingdomInfo(state, id);
                return (
                  <li key={id} className="age-realm flex items-center justify-center gap-2 text-sm" style={{ animationDelay: `${0.6 + i * 0.4}s` }}>
                    <span className="inline-block h-3 w-3 border border-amber-200" style={{ background: info.sail }} />
                    <span className="font-semibold capitalize">{info.name.replace(/^the /, "")}</span>
                    <span className="text-[11px] text-amber-200/70">({info.temper})</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <button type="button" onClick={() => dispatch({ type: "seeAge" })} className="pixel-btn font-pixel mt-5 bg-amber-500 px-6 py-2 text-lg font-semibold text-[#1b130d]" data-testid="age-onward">
          Onward
        </button>
      </div>
    </div>
  );
}
