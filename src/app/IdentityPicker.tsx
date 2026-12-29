"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { InstrumentIcon } from "@/components/InstrumentIcon";
import type { Person } from "@/lib/types";

type Props = {
  bandName: string;
  members: Person[];
  action: (formData: FormData) => void | Promise<void>;
};

/**
 * "Who are you?": pick your name, or add it. Instruments are set in the database,
 * so there is nothing else to choose.
 */
export function IdentityPicker({ bandName, members, action }: Props) {
  const [newName, setNewName] = useState("");

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold uppercase tracking-widest text-orange-500">{bandName}</p>
        <h1 id="who-are-you" className="text-3xl font-bold">Who are you?</h1>
        <p className="text-sm text-zinc-400">We&apos;ll remember it on this device.</p>
      </div>

      <form action={action} className="flex flex-col gap-2">
        {members.map((m) => (
          <MemberButton key={m.id} member={m} />
        ))}
      </form>
      {/* A separate form, so Enter here adds the name rather than picking the first member. */}
      <form action={action} className="flex gap-2">
        <input
          name="newName"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          maxLength={40}
          placeholder="Not in the list? Your name"
          aria-label="Your name"
          className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
        />
        <AddButton disabled={!newName.trim()} />
      </form>
    </div>
  );
}

function MemberButton({ member }: { member: Person }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name="personId"
      value={member.id}
      disabled={pending}
      className="flex items-center gap-3 rounded-xl border border-zinc-700 px-4 py-3 text-left text-lg font-semibold hover:border-orange-500 focus:border-orange-500 focus:outline-none disabled:opacity-60"
    >
      {member.instrument && <InstrumentIcon instrument={member.instrument} className="h-6 w-6 text-zinc-400" />}
      {member.name}
    </button>
  );
}

function AddButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={disabled || pending} className="rounded-xl bg-zinc-800 px-4 font-semibold text-zinc-100 disabled:opacity-40">
      Add
    </button>
  );
}
