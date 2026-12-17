"use client";

import type { ContentData } from "@/lib/content/schemas";
import { SaveBar, TextInput, useContentEditor } from "./fields";

export function FooterEditor({ initial }: { initial: ContentData<"footer"> }) {
  const { value, update, dirty, pending, save } = useContentEditor("footer", initial);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4">
        <TextInput
          label="Footer description"
          value={value.description}
          onChange={(description) => update({ description })}
          maxLength={300}
          rows={3}
          hint="The short description shown below the logo."
        />
        <TextInput
          label="Copyright text"
          value={value.copyright}
          onChange={(copyright) => update({ copyright })}
          maxLength={160}
          hint="The year is added automatically before this text."
        />
        <TextInput
          label="Slogan"
          value={value.slogan}
          onChange={(slogan) => update({ slogan })}
          maxLength={120}
          hint="Used with the footer description and copyright line."
        />
      </div>
      <SaveBar dirty={dirty} pending={pending} onSave={save} />
    </div>
  );
}
