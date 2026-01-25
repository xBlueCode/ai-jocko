"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast as sonnerToast } from "sonner";
import { cn } from "@/lib/utils";
import { CheckCircle, AlertCircle } from "lucide-react";

const iconsByType: Record<"success" | "error", ReactNode> = {
  success: <CheckCircle className="size-5" />,
  error: <AlertCircle className="size-5" />,
};

type ToastProps = {
  id: string | number;
  type: "success" | "error";
  description: string;
  showIcon?: boolean;
};

export function toast(props: Omit<ToastProps, "id">) {
  return sonnerToast.custom((id) => (
    <Toast description={props.description} id={id} type={props.type} showIcon={props.showIcon} />
  ));
}

function Toast(props: ToastProps) {
  const { id, type, description, showIcon = true } = props;

  const descriptionRef = useRef<HTMLDivElement>(null);
  const [multiLine, setMultiLine] = useState(false);

  useEffect(() => {
    const el = descriptionRef.current;
    if (!el) {
      return;
    }

    const update = () => {
      const lineHeight = Number.parseFloat(getComputedStyle(el).lineHeight);
      const lines = Math.round(el.scrollHeight / lineHeight);
      setMultiLine(lines > 1);
    };

    update(); // initial check
    const ro = new ResizeObserver(update); // re-check on width changes
    ro.observe(el);

    return () => ro.disconnect();
  }, []);

  return (
    <div className="flex toast-mobile:w-[356px] w-full justify-center">
      <div
        className={cn(
          "flex toast-mobile:w-fit w-full flex-row gap-3 rounded-lg bg-zinc-100 p-3",
          multiLine ? "items-start" : "items-center"
        )}
        data-testid="toast"
        key={id}
      >
        {showIcon && (
          <div
            className={cn(
              "text-zinc-950",
              { "pt-1": multiLine }
            )}
          >
            {iconsByType[type]}
          </div>
        )}
        <div className="text-sm text-zinc-950" ref={descriptionRef}>
          {description}
        </div>
      </div>
    </div>
  );
}
