import { requireDevice } from "@/auth/guards";
import { NightSky } from "@/components/ui/plastic";

// Placeholder until the child screens land (Stage 6).
export default async function Home() {
  await requireDevice();
  return (
    <NightSky className="flex items-center justify-center">
      <h1 className="title-shadow font-display text-[52px] font-extrabold">Badgeworld</h1>
    </NightSky>
  );
}
