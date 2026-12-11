"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";

function splitCsv(text: string): string[] {
  return text
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function CsvTextInput({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState(() => value.join(", "));

  return (
    <Input
      id={id}
      value={text}
      onChange={(e) => {
        const nextText = e.target.value;
        setText(nextText);
        onChange(splitCsv(nextText));
      }}
      placeholder={placeholder}
      className="h-11"
    />
  );
}
