/**
 * Development-only gallery of every design-system piece, used to compare
 * against the Claude Design screens. It 404s in production.
 */
import { notFound } from "next/navigation";
import { Badge } from "@/components/badge/Badge";
import { SEED_ICONS } from "@/components/badge/icons";
import {
  Eyebrow,
  FlatProgress,
  NightSky,
  Panel,
  PlasticButton,
  ProgressTube,
  pillStyle,
} from "@/components/ui/plastic";
import { PICKABLE, PLASTIC, type PlasticKey } from "@/domain/colour";

const ICON_FOR: Partial<Record<PlasticKey, string>> = {
  galaxy: SEED_ICONS.moon,
  rocket: SEED_ICONS.rocket,
  dino: SEED_ICONS.dino,
  fire: SEED_ICONS.car,
  digger: SEED_ICONS.train,
  sunshine: SEED_ICONS.star,
};

export default function KitchenSink() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <>
      <NightSky className="flex flex-col gap-8 p-10">
        <h1 className="title-shadow m-0 font-display text-[52px] font-extrabold">Kitchen sink</h1>

        <div className="flex flex-wrap items-end gap-8">
          {PICKABLE.map((key) => (
            <div key={key} className="flex flex-col items-center gap-6">
              {([1, 2, 3] as const).map((level) => (
                <Badge
                  key={level}
                  level={level}
                  colour={PLASTIC[key].base}
                  iconSvg={ICON_FOR[key] ?? null}
                  size={level === 1 ? 96 : 120}
                  label={`${PLASTIC[key].name} level ${level}`}
                />
              ))}
            </div>
          ))}
          <div className="flex flex-col items-center gap-6">
            <Badge level={1} colour="#1FB34A" iconSvg={null} size={96} locked label="Locked" />
            <Badge level={2} colour="#E91E63" iconSvg={null} size={120} label="Custom pink, no icon" />
            <Badge level={3} colour="#00897B" iconSvg={SEED_ICONS.heart} size={168} label="Custom teal" />
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {[true, false].map((active) => {
            const pill = pillStyle(active);
            return (
              <span key={String(active)} className={pill.className} style={pill.style}>
                {active ? "Progress" : "My badges"}
              </span>
            );
          })}
          <PlasticButton onDark size="lg">
            Collect it!
          </PlasticButton>
          <PlasticButton onDark tone="rocket" size="lg">
            Keep going
          </PlasticButton>
        </div>

        <Panel className="flex max-w-xl flex-col gap-4 p-6">
          <Eyebrow className="text-soft">Next reward</Eyebrow>
          <div className="font-display text-[28px] font-extrabold">Movie night pick</div>
          <ProgressTube value={0.6} colour={PLASTIC.digger.base} label="3 of 5 badges" />
          <ProgressTube value={0.02} colour={PLASTIC.galaxy.base} label="Almost nothing" />
          <ProgressTube value={0} colour={PLASTIC.rocket.base} label="Nothing yet" />
        </Panel>
      </NightSky>

      <main className="flex flex-col gap-6 bg-ground p-10">
        <h2 className="m-0 font-display text-[32px] font-extrabold">Parent pieces</h2>
        <div className="flex flex-wrap gap-3">
          <PlasticButton>Award badge</PlasticButton>
          <PlasticButton tone="rocket">Save</PlasticButton>
          <PlasticButton tone="ghost">Cancel</PlasticButton>
          <PlasticButton tone="danger">Undo</PlasticButton>
          <PlasticButton disabled>Disabled</PlasticButton>
        </div>
        <div className="flex max-w-md flex-col gap-2 rounded-[20px] bg-card p-6">
          <div className="font-extrabold">Pancake breakfast · 2 of 5</div>
          <FlatProgress value={0.4} label="2 of 5" />
        </div>
      </main>
    </>
  );
}
