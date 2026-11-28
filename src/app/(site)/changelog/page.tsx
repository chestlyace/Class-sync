import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ClosingCta } from "@/components/site/closing-cta";
import { REVEAL, REVEAL_RISE } from "@/components/site/reveal";
import { RevealOnScroll } from "@/components/site/reveal-on-scroll";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("changelog");
  return { title: t("title"), description: t("description") };
}

/** What shipped, newest first: message keys under `changelog.items.<key>`. Add new releases at the top. */
const releases = [
  { date: "2026-11-26", items: ["onlineClasses"] },
  { date: "2026-11-21", items: ["catchUp"] },
  { date: "2026-11-18", items: ["aiMarking"] },
  { date: "2026-11-17", items: ["whatsapp"] },
  { date: "2026-11-15", items: ["timetable"] },
  { date: "2026-11-12", items: ["app", "notifications"] },
  { date: "2026-11-11", items: ["google", "legal", "matricule"] },
  { date: "2026-11-09", items: ["receipts", "links", "checklist"] },
  { date: "2026-11-08", items: ["assistant", "notes", "tests", "ca"] },
  { date: "2026-11-07", items: ["launch"] },
] as const;

/** One row per item, each with its release's date, in the same order. */
const entries = releases.flatMap(({ date, items }) =>
  items.map((key) => ({ date, key })),
);

/**
 * The public changelog ("What's new", prototype 516-524 and 1089-1101, the "Just shipped" column as
 * one list), linked from the footer. Open to everyone, signed in or not. Only what has shipped:
 * no roadmap.
 */
export default async function ChangelogPage() {
  const t = await getTranslations("changelog");
  const locale = await getLocale();
  const format = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    dateStyle: "long",
    timeZone: "UTC",
  });

  return (
    <main className="flex flex-1 flex-col">
      <RevealOnScroll>
        <section aria-labelledby="changelog-title">
          <div className="mx-auto max-w-[1180px] py-[clamp(72px,10vw,128px)] pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))]">
            <div className="flex flex-col gap-[22px]">
              <span className="font-mono text-[13px] font-semibold text-muted-foreground">
                {t("eyebrow")}
              </span>
              <h1
                id="changelog-title"
                className="m-0 font-display text-[clamp(44px,6.6vw,92px)] leading-[0.9] font-normal text-balance"
              >
                {t("title")}
              </h1>
              <p className="m-0 max-w-[34em] text-[clamp(17px,1.5vw,20px)]">
                {t("description")}
              </p>
            </div>
            <ol className="m-0 mt-10 max-w-[820px] list-none p-0">
              {entries.map(({ date, key }) => (
                <li
                  key={key}
                  {...REVEAL}
                  className={cn(
                    "grid gap-x-[18px] gap-y-1 border-t border-border py-[17px] sm:grid-cols-[11rem_1fr] sm:items-baseline",
                    REVEAL_RISE,
                  )}
                >
                  <time
                    dateTime={date}
                    className="font-mono text-[13px] font-semibold text-muted-foreground"
                  >
                    {format.format(new Date(`${date}T12:00:00Z`))}
                  </time>
                  <div>
                    <h2 className="m-0 text-lg font-bold">
                      {t(`items.${key}.title`)}
                    </h2>
                    <p className="m-0 text-[15px] text-muted-foreground">
                      {t(`items.${key}.body`)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <ClosingCta />
      </RevealOnScroll>
    </main>
  );
}
