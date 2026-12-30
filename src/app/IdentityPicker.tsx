"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { InstrumentIcon } from "@/components/InstrumentIcon";
import type { Person } from "@/lib/types";

type Props = {
  bandName: string;
  members: Person[];
  action: (formData: FormData) => void | Promise<void>;
};

/**
 * "Not you?": opens the picker straight away, in the browser. The cookie only changes
 * once a name is picked, so closing the picker keeps the current person.
 */
export function NotYouButton(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-md px-2 py-1 text-night-500 underline-offset-2 hover:text-night-200 hover:underline"
      >
        Not you?
      </button>
      {open && (
        <IdentityOverlay
          {...props}
          // Picking re-renders the page for the new person, in the same round trip: close once it's there.
          action={async (formData) => {
            await props.action(formData);
            setOpen(false);
          }}
          onCancel={() => setOpen(false)}
        />
      )}
    </>
  );
}

/**
 * The picker over the page. Fixed, so the body's safe-area padding doesn't apply: clear
 * the Dynamic Island and home bar here. my-auto rather than items-center, so a picker
 * taller than the screen scrolls instead of losing its top.
 */
export function IdentityOverlay({ onCancel, ...props }: Props & { onCancel?: () => void }) {
  useEffect(() => {
    if (!onCancel) return;
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-night-950/95 px-6 pt-[calc(env(safe-area-inset-top)+3rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="who-are-you"
    >
      <div className="my-auto flex w-full justify-center">
        <IdentityPicker {...props} onCancel={onCancel} />
      </div>
    </div>
  );
}

/**
 * "Who are you?": pick your name, or add it. Instruments are set in the database,
 * so there is nothing else to choose.
 */
function IdentityPicker({ bandName, members, action, onCancel }: Props & { onCancel?: () => void }) {
  const [newName, setNewName] = useState("");

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-light">{bandName}</p>
          <h1 id="who-are-you" className="text-3xl font-bold">Who are you?</h1>
          <p className="text-sm text-night-400">We&apos;ll remember it on this device.</p>
        </div>
        {onCancel && (
          <button type="button" onClick={onCancel} aria-label="Close" className="-mr-2 h-11 w-11 shrink-0 rounded-full text-xl text-night-400 hover:text-night-100">
            ×
          </button>
        )}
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
          className="min-w-0 flex-1 rounded-xl border border-night-700 bg-night-950 px-4 py-3 text-night-100 placeholder:text-night-500 focus:border-brand focus:outline-none"
        />
        <AddButton disabled={!newName.trim()} />
      </form>
    </div>
  );
}

/** While a name is being picked, that button shows it's loading and the others fade out. */
function MemberButton({ member }: { member: Person }) {
  const { pending, data } = useFormStatus();
  const chosen = pending && data?.get("personId") === member.id;
  return (
    <button
      type="submit"
      name="personId"
      value={member.id}
      disabled={pending}
      aria-busy={chosen}
      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-lg font-semibold transition-opacity hover:border-brand focus:border-brand focus:outline-none ${
        chosen ? "border-brand bg-brand/10" : "border-night-700"
      } ${pending && !chosen ? "opacity-40" : ""}`}
    >
      {member.instrument && <InstrumentIcon instrument={member.instrument} className="h-6 w-6 text-night-400" />}
      <span className="flex-1">{member.name}</span>
      {chosen && <Spinner />}
    </button>
  );
}

function AddButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-busy={pending}
      className={`flex min-w-16 items-center justify-center rounded-xl bg-night-800 px-4 font-semibold text-night-100 ${pending ? "" : "disabled:opacity-40"}`}
    >
      {pending ? <Spinner /> : "Add"}
    </button>
  );
}

function Spinner() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5 animate-spin text-brand-lighter">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
