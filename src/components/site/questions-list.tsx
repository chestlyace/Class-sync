"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

type Question = { id: string; question: string; answer: string };

/**
 * The questions page's accordion (prototype 530-537 and 1288-1294): one answer open at a time, the
 * first at the start, and a click on the open one closes it. Each question is a button in a
 * heading; its answer opens with a grid-template-rows transition (0fr to 1fr, no measuring) and
 * the plus turns into a cross.
 *
 * Every answer is in the server's HTML. The closed ones are `visibility: hidden` (so they are out
 * of reach of the keyboard and screen readers), which is switched at the end of the closing
 * transition and at the start of the opening one. The server renders the same state the first
 * paint of the client has (first open, others closed), so nothing jumps on hydration; with
 * JavaScript off, a <noscript> style opens them all (see the page).
 */
export function QuestionsList({ items }: { items: readonly Question[] }) {
  const [open, setOpen] = useState<string | null>(items[0]?.id ?? null);

  return (
    <div data-questions="" className="min-w-0 flex-[1.6_1_460px]">
      {items.map(({ id, question, answer }) => {
        const isOpen = open === id;
        return (
          <div key={id} className="border-t border-border">
            <h2 className="m-0">
              <button
                type="button"
                id={`question-${id}`}
                aria-expanded={isOpen}
                aria-controls={`answer-${id}`}
                onClick={() => setOpen(isOpen ? null : id)}
                className="flex min-h-[68px] w-full cursor-pointer items-center justify-between gap-5 border-0 bg-transparent py-4 text-left text-[19px] font-semibold text-foreground"
              >
                {question}
                <Plus
                  aria-hidden="true"
                  strokeWidth={2}
                  className={cn(
                    "size-[22px] shrink-0 [transition:transform_260ms_var(--ease-site)] motion-reduce:transition-none",
                    isOpen && "rotate-45",
                  )}
                />
              </button>
            </h2>
            <div
              id={`answer-${id}`}
              role="region"
              aria-labelledby={`question-${id}`}
              data-answer=""
              data-open={isOpen}
              className="grid grid-rows-[0fr] invisible [transition:grid-template-rows_320ms_var(--ease-site),visibility_0s_linear_320ms] data-[open=true]:visible data-[open=true]:grid-rows-[1fr] data-[open=true]:[transition:grid-template-rows_320ms_var(--ease-site),visibility_0s_linear_0s] motion-reduce:transition-none!"
            >
              <div className="overflow-hidden">
                <p className="m-0 max-w-[38em] pr-11 pb-6 text-[17px]">
                  {answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
