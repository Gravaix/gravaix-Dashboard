"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Absende-Knopf im Formular: dreht sich, solange hochgeladen wird; optional mit Rückfrage. */
export function SendenKnopf({ children, frage, variant = "default" }: { children: React.ReactNode; frage?: string; variant?: "default" | "outline" }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      size="sm"
      variant={variant}
      disabled={pending}
      onClick={(e) => {
        if (frage && !confirm(frage)) e.preventDefault();
      }}
    >
      {pending ? <LoaderCircle className="animate-spin" /> : <Send />}
      {pending ? "Wird gesendet …" : children}
    </Button>
  );
}
