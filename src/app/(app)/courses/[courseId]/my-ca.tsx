import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { ErrorCodeMessage } from "@/components/action-error";
import { SectionHeading } from "@/components/page-header";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/locale";
import { formatDecimal } from "@/lib/number-format";
import { getMyCa, type MyCaTest } from "@/server/performance/service";
import { loadPage } from "../../load-page";

/**
 * The signed-in student's own CA on a course: the final number out of the total, what counts so
 * far, one row per part and the missing-work count. Their numbers only: no rank, no classmates.
 */
export async function MyCa({ courseId }: { courseId: string }) {
  const [t, rawLocale] = await Promise.all([
    getTranslations("performance.student"),
    getLocale(),
  ]);
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const result = await loadPage((ctx) => getMyCa(ctx, courseId));
  const num = (value: number) => formatDecimal(value, locale);
  /** A named CA: "the tests of this CA", or its best N. */
  const groupHow = (partId: string) => {
    if (!result.ok) return "";
    const group = result.data.settings.groups.find((g) => `tests:${g.id}` === partId);
    return group?.bestOf ? t("how.groupBest", { count: group.bestOf }) : t("how.group");
  };

  return (
    <section aria-labelledby="my-ca" data-tour="my-ca" className="flex flex-col gap-4">
      <SectionHeading id="my-ca">{t("title")}</SectionHeading>
      {!result.ok ? (
        <p role="alert" className="text-sm text-destructive">
          <ErrorCodeMessage code={result.code} />
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-1 rounded-3xl border px-5 py-5 sm:px-7">
            <p className="flex flex-wrap items-baseline gap-x-3">
              <span className="sr-only">
                {t("scoreLabel", {
                  score: num(result.data.result.final),
                  total: num(result.data.result.total),
                })}
              </span>
              <span
                aria-hidden="true"
                className="font-display text-7xl leading-none"
              >
                {num(result.data.result.final)}
              </span>
              <span
                aria-hidden="true"
                className="font-mono text-sm tracking-[0.04em] text-muted-foreground"
              >
                {t("outOf", { total: num(result.data.result.total) })}
              </span>
            </p>
            {/* Only while some part hasn't started or doesn't apply: otherwise it is the final. */}
            {result.data.result.soFarOutOf > 0 &&
              result.data.result.soFarOutOf < result.data.result.total && (
                <p className="text-sm text-muted-foreground">
                  {t("soFar", {
                    score: num(result.data.result.soFar),
                    max: num(result.data.result.soFarOutOf),
                  })}
                </p>
              )}
            {result.data.result.scaled && (
              <p className="text-sm text-muted-foreground">
                {result.data.result.notAssessed
                  ? t("notAssessed")
                  : t("scaled", { total: num(result.data.result.total) })}
              </p>
            )}
          </div>
          <ul
            aria-label={t("componentsLabel")}
            className="flex flex-col divide-y rounded-3xl border"
          >
            {result.data.result.components.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="font-medium">{c.name ?? t(`name.${c.key}`)}</span>
                  {c.score === null ? (
                    <span className="text-sm text-muted-foreground">
                      {c.status === "not_applicable"
                        ? t("notApplicable")
                        : t("notStarted")}
                    </span>
                  ) : (
                    <span className="font-mono text-sm tracking-[0.04em]">
                      {t("score", {
                        score: num(c.score),
                        points: num(c.points),
                      })}
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {c.key === "participation"
                    ? t("how.participation", {
                        target: result.data.settings.participationTarget,
                      })
                    : c.name !== undefined
                      ? groupHow(c.id)
                    : c.key === "tests" && result.data.settings.testsBestOf !== null
                      ? t("how.testsBest", {
                          count: result.data.settings.testsBestOf,
                        })
                      : t(`how.${c.key}`)}
                </p>
                {c.key === "tests" && (
                  <CaTests
                    tests={result.data.tests.filter((test) =>
                      c.id === "tests" ? true : `tests:${test.groupId}` === c.id,
                    )}
                    label={t("testsIn", { name: c.name ?? t("name.tests") })}
                    num={num}
                    t={t}
                  />
                )}
              </li>
            ))}
          </ul>
          {result.data.missingWork > 0 && (
            <p className="text-sm">
              {t("missingWork", { count: result.data.missingWork })}
              {" · "}
              <Link
                href={`/courses/${encodeURIComponent(courseId)}/assignments`}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("seeAssignments")}
              </Link>
            </p>
          )}
        </>
      )}
    </section>
  );
}

/**
 * The tests that count in one part of the CA: each one's mark, and "not counted" for a test its
 * best N leaves out. Nothing when no test counts there yet.
 */
function CaTests({
  tests,
  label,
  num,
  t,
}: {
  tests: MyCaTest[];
  label: string;
  num: (value: number) => string;
  t: Awaited<ReturnType<typeof getTranslations<"performance.student">>>;
}) {
  if (tests.length === 0) return null;
  return (
    <ul aria-label={label} className="mt-1 flex flex-col gap-1.5 border-l-2 pl-3">
      {tests.map((test) => (
        <li
          key={test.testId}
          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-sm"
        >
          <span className="min-w-0 break-words">
            {test.title}
            {test.catchUp && (
              <span className="text-muted-foreground"> · {t("catchUp")}</span>
            )}
          </span>
          <span className="flex items-baseline gap-2">
            {!test.counted && (
              <span className="text-xs text-muted-foreground">{t("notCounted")}</span>
            )}
            <span
              className={
                test.counted
                  ? "font-mono tracking-[0.04em]"
                  : "font-mono tracking-[0.04em] text-muted-foreground line-through"
              }
            >
              {t("testScore", { score: num(test.score), outOf: num(test.outOf) })}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
