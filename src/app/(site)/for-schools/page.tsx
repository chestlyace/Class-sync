import { CalendarCheck, Calculator, Smartphone, Users } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ClosingCta } from "@/components/site/closing-cta";
import {
  siteButton,
  siteButtonGhost,
  siteButtonPrimary,
} from "@/components/site/button-classes";
import { REVEAL, REVEAL_RISE } from "@/components/site/reveal";
import { RevealOnScroll } from "@/components/site/reveal-on-scroll";
import { SchoolsBand } from "@/components/site/schools-band";
import { HELLO_EMAIL } from "@/lib/contact";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("forSchools");
  return { title: t("metaTitle"), description: t("description") };
}

const benefits = [
  { key: "attendance", Icon: CalendarCheck },
  { key: "ca", Icon: Calculator },
  { key: "shared", Icon: Users },
  { key: "phone", Icon: Smartphone },
] as const;

const steps = ["talk", "setup", "join"] as const;

const container =
  "mx-auto max-w-[1180px] py-[clamp(72px,10vw,128px)] pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))]";
const sectionTitle = cn(
  "m-0 font-display text-[clamp(44px,6.6vw,92px)] leading-[0.9] font-normal text-balance",
  REVEAL_RISE,
);

/**
 * The public page for departments and schools (prototype 1065-1088): the blue "Bring your whole
 * department" band as the opening, then what a school gets, how to start and a "talk to us" email
 * to hello@, and the closing call to action.
 */
export default async function ForSchoolsPage() {
  const t = await getTranslations("forSchools");
  const mailto = `mailto:${HELLO_EMAIL}?subject=${encodeURIComponent(t("contact.subject"))}`;

  return (
    <main className="flex flex-1 flex-col">
      <SchoolsBand headingLevel="h1" showPageLink={false} />
      <RevealOnScroll>
        <section aria-labelledby="schools-benefits">
          <div className={container}>
            <h2 id="schools-benefits" {...REVEAL} className={sectionTitle}>
              {t("benefits.title")}
            </h2>
            <ul className="m-0 mt-9 grid list-none grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-x-12 p-0">
              {benefits.map(({ key, Icon }) => (
                <li key={key} className="border-t border-border py-[22px]">
                  <Icon
                    aria-hidden="true"
                    className="mb-3 size-6 text-site-accent-text"
                    strokeWidth={2}
                  />
                  <h3 className="m-0 mb-1.5 text-[19px] font-bold">
                    {t(`benefits.${key}.title`)}
                  </h3>
                  <p className="m-0 text-base text-muted-foreground">
                    {t(`benefits.${key}.body`)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="schools-steps" className="bg-muted">
          <div className={container}>
            <h2 id="schools-steps" {...REVEAL} className={sectionTitle}>
              {t("steps.title")}
            </h2>
            <ol className="m-0 mt-9 grid list-none grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-x-12 p-0">
              {steps.map((key, i) => (
                <li key={key} className="border-t border-border py-[22px]">
                  <span
                    aria-hidden="true"
                    className="mb-2 block font-display text-[clamp(52px,6vw,72px)] leading-[0.85] text-site-accent-text"
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="m-0 mb-1.5 text-[19px] font-bold">
                    {t(`steps.${key}.title`)}
                  </h3>
                  <p className="m-0 text-base text-muted-foreground">
                    {t(`steps.${key}.body`)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="contact" aria-labelledby="schools-contact">
          <div className={container}>
            <h2 id="schools-contact" {...REVEAL} className={sectionTitle}>
              {t("contact.title")}
            </h2>
            <div className="mt-9 flex flex-col gap-6 rounded-[clamp(22px,2.4vw,32px)] bg-muted p-[clamp(22px,4vw,48px)] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="m-0 max-w-[30em] text-[clamp(17px,1.5vw,20px)]">
                  {t("contact.body")}
                </p>
                <a
                  href={mailto}
                  className="inline-flex min-h-11 items-center self-start font-semibold break-all text-site-accent-text underline underline-offset-4"
                >
                  {HELLO_EMAIL}
                </a>
              </div>
              <div className="flex flex-wrap gap-3">
                <a href={mailto} className={cn(siteButton, siteButtonPrimary)}>
                  {t("contact.cta")}
                </a>
                <Link
                  href="/security"
                  className={cn(siteButton, siteButtonGhost)}
                >
                  {t("contact.secondary")}
                </Link>
              </div>
            </div>
          </div>
        </section>
        <ClosingCta />
      </RevealOnScroll>
    </main>
  );
}
