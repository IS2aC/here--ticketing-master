"use client";

import { useActionState } from "react";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui";
import type { LinkState } from "./actions";

type Category = { id: string; name: string; hasLink: boolean };

export function NewRegistrationLink({
  action,
  categories,
}: {
  action: (state: LinkState, formData: FormData) => Promise<LinkState>;
  categories: Category[];
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const free = categories.find((c) => !c.hasLink) ?? categories[0];
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <label className="grid gap-1.5 text-[14px] font-semibold">
        Catégorie des personnes inscrites
        <select
          name="category_id"
          defaultValue={free?.id}
          className="h-[52px] rounded-md bg-background px-3 text-[15px] font-normal shadow-[inset_0_0_0_1px_var(--color-border)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-primary)]"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.hasLink ? " (remplace le lien actuel)" : ""}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit" variant="ghost" disabled={pending} className="h-[52px]">
        <Icon name="ajouter" width={18} height={18} />
        {pending ? "Création…" : "Créer un lien d'inscription"}
      </Button>
      {state.message ? (
        <p role="alert" className="text-[13px] text-error sm:col-span-2">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
