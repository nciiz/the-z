"use client";

import { useFormState, useFormStatus } from "react-dom";
import { runAction, type Result } from "./actions";

function Button({ label, value }: { label: string; value: string }) {
  const { pending } = useFormStatus();
  return <button className="btn-secondary" name="type" value={value} disabled={pending}>{label}</button>;
}

export default function ActionForm({ guildId, buttons, confirm, children }: {
  guildId: string; buttons: [string, string][]; confirm?: string; children?: React.ReactNode;
}) {
  const [result, action] = useFormState<Result, FormData>(runAction.bind(null, guildId), null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      {children}
      {confirm && <label className="flex items-center gap-2 text-sm"><input type="checkbox" required />{confirm}</label>}
      {buttons.map(([value, label]) => <Button key={value} value={value} label={label} />)}
      {result && <span role="status" className={`text-sm ${result.ok ? "text-green-500" : "text-red-500"}`}>{result.message}</span>}
    </form>
  );
}
