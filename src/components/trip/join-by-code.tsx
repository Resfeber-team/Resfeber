"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function JoinByCode() {
  const router = useRouter();
  const [code, setCode] = useState("");

  const extract = (value: string) => {
    const match = value.match(/join\/([A-Za-z0-9]+)/);
    return (match ? match[1] : value).trim().toUpperCase();
  };

  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const c = extract(code);
        if (c) router.push(`/join/${c}`);
      }}
    >
      <Input placeholder="초대 코드 또는 링크" value={code} onChange={(e) => setCode(e.target.value)} aria-label="초대 코드" />
      <Button type="submit" variant="soft" disabled={!code.trim()}>
        합류
      </Button>
    </form>
  );
}
