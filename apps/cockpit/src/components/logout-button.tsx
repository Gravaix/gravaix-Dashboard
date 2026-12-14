"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function LogoutButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await authClient.signOut();
          router.replace("/login");
          router.refresh();
        })
      }
    >
      <LogOut />
      Abmelden
    </Button>
  );
}

/** „Abmelden“ als rote Zeile in der Liste unter „Mehr“. */
export function AbmeldenZeile() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <li>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await authClient.signOut();
            router.replace("/login");
            router.refresh();
          })
        }
        className="flex min-h-11 w-full items-center pl-4 text-left text-[17px] text-destructive transition-colors hover:bg-muted/60 disabled:opacity-50"
      >
        <span className="trenner flex min-h-11 flex-1 items-center border-border pr-4">{pending ? "Abmelden …" : "Abmelden"}</span>
      </button>
    </li>
  );
}
