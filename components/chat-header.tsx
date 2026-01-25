"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo } from "react";
import { Button } from "@/components/ui/button";
import { SquarePen } from "lucide-react";

function PureChatHeader() {
  const router = useRouter();

  return (
    <header className="sticky top-0 flex items-end justify-end gap-2 bg-background mx-2 md:mx-8 py-1.5 md:px-2">
      <Button
        className="h-8 px-2 md:h-fit md:px-2 cursor-pointer"
        onClick={() => {
          router.push("/");
          router.refresh();
        }}
        variant="outline"
      >
        <SquarePen />
        <span className="">New Chat</span>
      </Button>
    </header>
  );
}

export const ChatHeader = memo(PureChatHeader);
