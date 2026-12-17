/**
 * GET /api/state → { version }. The child's iPad polls this; a paired-device
 * cookie is required and the answer is never cached.
 */
import { isPairedDevice, requestDb } from "@/auth/guards";
import { getVersion } from "@/server/version";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(): Promise<Response> {
  if (!(await isPairedDevice())) {
    return Response.json({ error: "This device isn't paired." }, { status: 401, headers: NO_STORE });
  }
  const version = await getVersion(await requestDb());
  return Response.json({ version }, { headers: NO_STORE });
}
