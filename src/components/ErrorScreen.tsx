"use client";
/**
 * What anyone sees when a page fails. The error is logged with its digest
 * (which matches the server log); the screen says only that something went
 * wrong and offers Try again, which re-fetches the page. The child gets a
 * gentle, night-sky version; grown-ups get the light one.
 */
import Link from "next/link";
import { useEffect } from "react";
import { PlasticButton } from "@/components/ui/plastic";

type Props = { error: unknown; retry: () => void; area: "child" | "parent" | "app" };

function digestOf(error: unknown): string | undefined {
  return error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest) : undefined;
}

export function ErrorScreen({ error, retry, area }: Props) {
  useEffect(() => {
    console.error(`[${area}] page failed`, digestOf(error), error);
  }, [error, area]);

  if (area === "child") {
    return (
      <main className="night-sky theme-dark flex min-h-dvh flex-col items-center justify-center gap-4 px-6 pt-[calc(0px+var(--safe-top))] pb-[calc(0px+var(--safe-bottom))] text-center text-white">
        <h1 className="title-shadow m-0 font-display text-[44px] leading-tight font-extrabold">Oops! Something wobbled.</h1>
        <p className="m-0 max-w-md text-[19px] font-bold text-soft">Let&apos;s try that again.</p>
        <PlasticButton onDark size="lg" onClick={retry} className="mt-2 font-display text-[24px]">
          Try again
        </PlasticButton>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ground px-6 pt-[calc(0px+var(--safe-top))] pb-[calc(0px+var(--safe-bottom))] text-center text-ink">
      <h1 className="m-0 font-display text-[34px] leading-tight font-extrabold">Something went wrong</h1>
      <p className="m-0 max-w-md text-[17px] font-semibold text-soft-ink">
        Your badges and rewards are safe. Try again, and if it keeps happening, reload the page.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <PlasticButton onClick={retry}>Try again</PlasticButton>
        <Link
          href={area === "parent" ? "/parent" : "/"}
          className="inline-flex min-h-12 items-center rounded-[14px] border-2 border-line bg-white px-6 text-[17px] font-extrabold text-ink transition hover:border-select hover:text-select"
        >
          {area === "parent" ? "Back to Award a badge" : "Go home"}
        </Link>
      </div>
    </main>
  );
}
