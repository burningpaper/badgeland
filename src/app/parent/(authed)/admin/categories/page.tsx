import type { Metadata } from "next";
import { parentDb } from "@/auth/guards";
import { ensureSettings } from "@/db/client";
import { dayLabel } from "@/domain/when";
import { getAdminCategories } from "@/server/queries/admin";
import { CategoryList } from "@/components/admin/CategoryList";
import { HouseholdSettings, type DeviceView } from "@/components/admin/HouseholdSettings";
import { LevelsPanel } from "@/components/admin/LevelsPanel";
import { EditorPanel, PanelTitle } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Admin · Categories and levels · Badgeworld" };

/** Every timezone the server knows, keeping the household's own even if it isn't listed. */
function timezoneChoices(current: string): string[] {
  const known = Intl.supportedValuesOf("timeZone");
  return known.includes(current) ? known : [current, ...known];
}

export default async function AdminCategoriesPage() {
  const db = await parentDb();
  const now = new Date();
  const [data, settings] = await Promise.all([getAdminCategories(db, now), ensureSettings(db)]);
  const devices: DeviceView[] = data.devices.map((d) => ({
    id: d.id,
    label: d.label,
    detail: [
      `Paired ${dayLabel(d.createdAt, now, settings.timezone)}`,
      d.lastSeenAt ? `last seen ${dayLabel(d.lastSeenAt, now, settings.timezone)}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
  }));

  return (
    <main className="grid min-h-0 grow items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <h1 className="sr-only">Admin · Categories and levels</h1>
      <EditorPanel aria-labelledby="categories-title">
        <PanelTitle id="categories-title">Categories</PanelTitle>
        <p className="m-0 text-[16px] font-semibold text-soft-ink">
          Every badge belongs to one category. Rewards count badges within a category.
        </p>
        <CategoryList categories={data.categories} />
        <HouseholdSettings
          devices={devices}
          childName={settings.childName}
          timezone={settings.timezone}
          timezones={timezoneChoices(settings.timezone)}
        />
      </EditorPanel>
      <EditorPanel aria-labelledby="levels-title">
        <PanelTitle id="levels-title">Levels</PanelTitle>
        <LevelsPanel
          key={data.categories.map((c) => c.id).join()}
          categories={data.categories}
          celebrations={data.celebrations}
          animations={data.animations}
        />
      </EditorPanel>
    </main>
  );
}
