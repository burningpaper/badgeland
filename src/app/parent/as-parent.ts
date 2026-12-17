/**
 * The wrapper every grown-up server action runs inside: re-check the parent
 * session (an action is a public endpoint, whatever page rendered it), run
 * the work, turn any failure into a sentence, and refresh the parent pages.
 */
import { revalidatePath } from "next/cache";
import { isParent } from "@/auth/guards";
import { failureFrom, SIGNED_OUT } from "@/server/action-result";

export type Failure = { ok: false; message: string };

export async function asParent<T extends object>(
  label: string,
  work: () => Promise<T>,
): Promise<({ ok: true } & T) | Failure> {
  if (!(await isParent())) return SIGNED_OUT;
  let value: T;
  try {
    value = await work();
  } catch (error) {
    return failureFrom(label, error);
  }
  revalidatePath("/parent", "layout");
  return { ok: true, ...value };
}
