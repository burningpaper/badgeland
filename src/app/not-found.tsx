import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ground px-6 pt-[calc(0px+var(--safe-top))] pb-[calc(0px+var(--safe-bottom))] text-center text-ink">
      <h1 className="m-0 font-display text-[34px] leading-tight font-extrabold">We couldn&apos;t find that page</h1>
      <p className="m-0 max-w-md text-[17px] font-semibold text-soft-ink">It may have moved, or the link was mistyped.</p>
      <Link
        href="/"
        className="sw sw-light mt-2 inline-flex min-h-12 items-center rounded-[14px] px-6 text-[17px] font-extrabold text-ink [--b:#FFC914] [--c:#C98A00] [--d:5px]"
      >
        Go home
      </Link>
    </main>
  );
}
