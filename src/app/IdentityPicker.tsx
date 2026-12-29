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

/** Someone from the list, or a new name (id null) that is added on submit. */
type Choice = { id: string | null; name: string };

/** "Who are you?": pick your name (or add it), then the instrument you play (optional). */
export function IdentityPicker({ bandName, members, action }: Props) {
  const [person, setPerson] = useState<Choice | null>(null);
  const [instrument, setInstrument] = useState<Instrument | null>(null);
  const [newName, setNewName] = useState("");

  const pick = (m: Person) => {
    setPerson(m);
    setInstrument(m.instrument);
  };

  const addName = () => {
    const name = newName.trim();
    if (!name) return;
    const existing = members.find((m) => m.name.localeCompare(name, "en", { sensitivity: "base" }) === 0);
    if (existing) return pick(existing);
    setPerson({ id: null, name });
    setInstrument(null);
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
          <div className="mt-2 flex gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                // Enter would submit the whole form without a name picked.
                if (e.key === "Enter") {
                  e.preventDefault();
                  addName();
                }
              }}
              maxLength={40}
              placeholder="Not in the list? Your name"
              aria-label="Your name"
              className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={addName}
              disabled={!newName.trim()}
              className="rounded-xl bg-zinc-800 px-4 font-semibold text-zinc-100 disabled:opacity-40"
            >
              Add
            </button>
          </div>
        </div>
      ) : (
        <>
          {person.id ? (
            <input type="hidden" name="personId" value={person.id} />
          ) : (
            <input type="hidden" name="newName" value={person.name} />
          )}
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
