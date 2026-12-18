"use client";

import { useCallback, useRef } from "react";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { addCustomerNoteAction } from "@/app/(admin)/admin/customers/actions";
import type { FormState } from "@/lib/admin/action";
import { FormMessage, SubmitButton, TextareaField } from "@/components/admin/ui/Form";
import { useFormResult } from "@/components/admin/ui/useFormResult";

export function CustomerNoteForm({ customerId }: { customerId: string }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState<FormState, FormData>(addCustomerNoteAction, null);
  const onSuccess = useCallback(() => {
    form.current?.reset();
    router.refresh();
  }, [router]);
  useFormResult(state, onSuccess);

  return (
    <form ref={form} action={formAction} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="customerId" value={customerId} />
      <TextareaField
        label="Internal note"
        name="note"
        state={state}
        maxLength={2000}
        hint="Only admins see notes."
      />
      <FormMessage state={state} />
      <div>
        <SubmitButton variant="secondary">Add note</SubmitButton>
      </div>
    </form>
  );
}
