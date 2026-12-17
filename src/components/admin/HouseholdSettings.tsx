"use client";
/**
 * Household settings under the categories: the child's name and the
 * household's timezone (which decides when each day starts), the iPads paired
 * to show the child's badges (each can be forgotten) and the grown-up passcode. Changing
 * the code asks for the current one (so a child on an unlocked screen can't),
 * and the new code is typed twice, because a typo would lock the grown-ups out.
 */
import { useState, useTransition } from "react";
import { changePasscodeAction, forgetDeviceAction, saveHouseholdAction } from "@/app/parent/(authed)/admin/actions";
import { PlasticButton } from "@/components/ui/plastic";
import { ConfirmDialog, Field, FormError, fieldClass, labelClass } from "./ui";

export type DeviceView = { id: string; label: string; detail: string };

/** `timezones` comes from the server: Node and Safari know slightly different lists, and both renders must match. */
type Props = { devices: DeviceView[]; childName: string; timezone: string; timezones: string[] };

export function HouseholdSettings({ devices, childName, timezone, timezones }: Props) {
  return (
    <div className="flex flex-col gap-5 border-t-2 border-line/60 pt-4">
      <Household childName={childName} timezone={timezone} timezones={timezones} />
      <Devices devices={devices} />
      <PasscodeChange />
    </div>
  );
}

function Household({ childName, timezone, timezones }: Omit<Props, "devices">) {
  const [name, setName] = useState(childName);
  const [zone, setZone] = useState(timezone);
  const [message, setMessage] = useState<{ tone: "done" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await saveHouseholdAction({ childName: name, timezone: zone });
      setMessage(result.ok ? { tone: "done", text: "Saved." } : { tone: "error", text: result.message });
    });
  };

  return (
    <form onSubmit={save} aria-labelledby="household-title" className="flex flex-col gap-2" noValidate>
      <h3 id="household-title" className={`${labelClass} m-0`}>
        Household
      </h3>
      <div className="flex flex-wrap items-end gap-2.5">
        <Field label="Child's name" className="flex-1 basis-40">
          {(id) => (
            <input id={id} className={fieldClass} maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
          )}
        </Field>
        <Field label="Timezone" className="flex-1 basis-48">
          {(id) => (
            <select id={id} className={fieldClass} value={zone} onChange={(e) => setZone(e.target.value)}>
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          )}
        </Field>
        <PlasticButton type="submit" tone="ghost" size="sm" disabled={pending}>
          Save
        </PlasticButton>
      </div>
      <p className="m-0 text-[13px] font-semibold text-soft-ink">
        Daily badges start afresh at midnight in this timezone.
      </p>
      {message?.tone === "error" && <FormError message={message.text} />}
      {message?.tone === "done" && (
        <p role="status" className="rise m-0 text-[15px] font-bold text-success">
          {message.text}
        </p>
      )}
    </form>
  );
}

function Devices({ devices }: { devices: DeviceView[] }) {
  const [forgetting, setForgetting] = useState<DeviceView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const forget = () =>
    startTransition(async () => {
      const result = await forgetDeviceAction(forgetting!.id);
      setForgetting(null);
      if (!result.ok) setError(result.message);
    });

  return (
    <section aria-labelledby="devices-title" className="flex flex-col gap-2">
      <h3 id="devices-title" className={`${labelClass} m-0`}>
        Paired devices
      </h3>
      {devices.length === 0 ? (
        <p className="m-0 text-[14px] font-semibold text-soft-ink">
          None yet. Open Badgeworld on your child&apos;s iPad and enter the passcode there to pair it.
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {devices.map((device) => (
            <li key={device.id} className="flex items-center gap-3 rounded-xl bg-well px-3.5 py-2.5">
              <span className="flex min-w-0 grow flex-col">
                <span className="truncate text-[16px] font-extrabold">{device.label}</span>
                <span className="truncate text-[13px] font-semibold text-soft-ink">{device.detail}</span>
              </span>
              <button
                type="button"
                aria-label={`Forget ${device.label}`}
                onClick={() => setForgetting(device)}
                className="rounded-lg px-2 py-2 text-[15px] font-extrabold text-danger hover:underline"
              >
                Forget
              </button>
            </li>
          ))}
        </ul>
      )}
      <FormError message={error} />
      {forgetting && (
        <ConfirmDialog
          title={`Forget ${forgetting.label}?`}
          body="It will stop showing the badges until someone enters the grown-up passcode on it again."
          confirmLabel="Yes, forget it"
          pending={pending}
          onConfirm={forget}
          onCancel={() => setForgetting(null)}
        />
      )}
    </section>
  );
}

function PasscodeChange() {
  const [current, setCurrent] = useState("");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState<{ tone: "done" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const digitsOnly = (value: string) => value.replace(/\D/g, "").slice(0, 5);

  const change = (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await changePasscodeAction(current, code, confirm);
      if (result.ok) {
        setCurrent("");
        setCode("");
        setConfirm("");
        setMessage({ tone: "done", text: "Passcode changed. Use the new one next time." });
      } else {
        setMessage({ tone: "error", text: result.message });
      }
    });
  };

  const input = (label: string, value: string, onChange: (v: string) => void, autoComplete = "new-password") => (
    <input
      type="password"
      inputMode="numeric"
      autoComplete={autoComplete}
      aria-label={label}
      placeholder={label}
      maxLength={5}
      className={`${fieldClass} min-w-0 tracking-[.3em] placeholder:tracking-normal`}
      value={value}
      onChange={(e) => onChange(digitsOnly(e.target.value))}
    />
  );

  return (
    <form onSubmit={change} className="flex flex-col gap-2" noValidate>
      <h3 className={`${labelClass} m-0`}>Parent passcode (5 digits)</h3>
      <div className="flex flex-wrap gap-2.5">
        <div className="flex min-w-0 flex-1 basis-80 gap-2.5">
          {input("Current passcode", current, setCurrent, "current-password")}
          {input("New passcode", code, setCode)}
          {input("Type it again", confirm, setConfirm)}
        </div>
        <PlasticButton type="submit" tone="ghost" size="sm" disabled={pending}>
          Change
        </PlasticButton>
      </div>
      {message?.tone === "error" && <FormError message={message.text} />}
      {message?.tone === "done" && (
        <p role="status" className="rise m-0 text-[15px] font-bold text-success">
          {message.text}
        </p>
      )}
    </form>
  );
}
