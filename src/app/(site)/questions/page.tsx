import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClosingCta } from "@/components/site/closing-cta";
import { QuestionsList } from "@/components/site/questions-list";
import { RevealOnScroll } from "@/components/site/reveal-on-scroll";

const QUESTIONS = ["marks", "ai", "cheating", "connection", "install"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("site.questions.meta");
  return { title: t("title"), description: t("description") };
}

/**
 * The questions page (prototype 1114-1124 and 1288-1294): "Straight answers." beside five
 * questions that open one at a time, then the closing call to action. With JavaScript off every
 * answer is shown (the <noscript> style), since nothing could open them.
 */
export default async function QuestionsPage() {
  const t = await getTranslations("site.questions");
  const items = QUESTIONS.map((key) => ({
    id: key,
    question: t(`items.${key}.q`),
    answer: t(`items.${key}.a`),
  }));

  return (
    <main className="flex flex-1 flex-col">
      <noscript>
        <style>
          {
            "[data-questions] [data-answer]{grid-template-rows:1fr;visibility:visible}"
          }
        </style>
      </noscript>
      <section aria-labelledby="questions-title" className="bg-muted">
        <div className="mx-auto flex max-w-[1180px] flex-wrap gap-x-[72px] gap-y-7 py-[clamp(72px,10vw,128px)] pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))]">
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 self-start">
            <h1
              id="questions-title"
              className="m-0 font-display text-[clamp(44px,6.6vw,92px)] leading-[0.9] font-normal text-balance"
            >
              {t("title")}
            </h1>
            <p className="m-0 max-w-[24em] text-[clamp(17px,1.5vw,20px)] text-muted-foreground">
              {t("intro")}
            </p>
          </div>
          <QuestionsList items={items} />
        </div>
      </section>
      <RevealOnScroll>
        <ClosingCta />
      </RevealOnScroll>
    </main>
  );
}
