"use client";

import { useState } from "react";
import { InstrumentIcon } from "@/components/InstrumentIcon";
import { INSTRUMENTS, type Instrument } from "@/lib/instruments";
import type { Person } from "@/lib/types";

type Props = {
  bandName: string;
  members: Person[];
  action: (formData: FormData) => void | Promise<void>;
};

/** "Who are you?": pick your name, then the instrument you play (optional). */
export function IdentityPicker({ bandName, members, action }: Props) {
  const [person, setPerson] = useState<Person | null>(null);
  const [instrument, setInstrument] = useState<Instrument | null>(null);

  const pick = (m: Person) => {
    setPerson(m);
    setInstrument(m.instrument);
  };

  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold uppercase tracking-widest text-orange-500">{bandName}</p>
        <h1 id="who-are-you" className="text-3xl font-bold">
          {person ? `What do you play, ${person.name}?` : "Who are you?"}
        </h1>
        <p className="text-sm text-zinc-400">We&apos;ll remember it on this device.</p>
      </div>

      {!person ? (
        <div className="flex flex-col gap-2">
          {members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => pick(m)}
              className="flex items-center gap-3 rounded-xl border border-zinc-700 px-4 py-3 text-left text-lg font-semibold hover:border-orange-500 focus:border-orange-500 focus:outline-none"
            >
              {m.instrument && <InstrumentIcon instrument={m.instrument} className="h-6 w-6 text-zinc-400" />}
              {m.name}
            </button>
          ))}
        </div>
      ) : (
        <>
          <input type="hidden" name="personId" value={person.id} />
          {instrument && <input type="hidden" name="instrument" value={instrument} />}
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="who-are-you">
            {INSTRUMENTS.map((i) => {
              const selected = instrument === i.id;
              return (
                <button
                  key={i.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setInstrument(selected ? null : i.id)}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-3 text-xs ${
                    selected ? "border-orange-500 bg-orange-500/10 text-orange-400" : "border-zinc-700 text-zinc-300 hover:border-zinc-500"
                  }`}
                >
                  <InstrumentIcon instrument={i.id} className="h-10 w-10" />
                  {i.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => setPerson(null)} className="rounded-md px-2 py-1 text-sm text-zinc-500 hover:text-zinc-200">
              ← Not me
            </button>
            <button type="submit" className="rounded-xl bg-orange-500 px-5 py-2 font-semibold text-zinc-950">
              {instrument ? "Continue" : "Skip"}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
