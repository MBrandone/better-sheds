import { Logo } from "@/components/Logo";

/** First load of a page: the app logo turning in the middle of the screen, with a message. */
export function PageLoader({ label }: { label: string }) {
  return (
    <div role="status" className="pointer-events-none fixed inset-0 flex flex-col items-center justify-center gap-3">
      <Logo className="h-14 w-14 animate-spin rounded-2xl [animation-duration:1.6s]" />
      <p className="text-sm text-night-400">{label}</p>
    </div>
  );
}
