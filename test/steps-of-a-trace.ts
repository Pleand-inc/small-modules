import * as z from "zod";

export const ACTIONS = [
  "init",
  "pass",
  "endTheNextLimit",
  "returnFromPass",
  "askForALimit",
  "putInPlace",
  "takeOut",
  "giveAFunction",
  "letRealTimePass",
] as const;

const integer = z
  .object({ "#bigint": z.string().regex(/^\d+$/) })
  .transform((marked) => Number(marked["#bigint"]));

const timeOfEachClock = z
  .object({ "#map": z.array(z.tuple([z.string(), integer])) })
  .transform((marked) => Object.fromEntries(marked["#map"]));

const movedClock = z.enum(["one", "other"]);

const functionToTell = z.enum(["first", "second"]);

const pick = z
  .object({ tag: z.enum(["Some", "None"]), value: z.unknown() })
  .transform(({ tag, value }) => (tag === "Some" ? value : undefined));

const variables = z.object({
  actionTaken: z.enum(ACTIONS),
  nondetPicks: z.object({
    clock: pick.pipe(movedClock.optional()),
    tell: pick.pipe(functionToTell.optional()),
    span: pick.pipe(integer.optional()),
  }),
  inPlace: z.enum(["real", ...movedClock.options]),
  stepOf: z.enum(["none", ...movedClock.options]),
  codeRuns: z.boolean(),
  now: timeOfEachClock,
  told: z.array(
    z.object({
      to: z.enum(["none", ...functionToTell.options]),
      length: integer,
      passed: integer,
    }),
  ),
  ended: z.array(z.object({ limit: integer })),
  limits: z.array(z.unknown()),
});

function withoutTheNamesOfTheModules(state: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(state).map(([name, value]) => [
      name.slice(name.lastIndexOf(":") + 1),
      value,
    ]),
  );
}

const step = z
  .record(z.string(), z.unknown())
  .transform(withoutTheNamesOfTheModules)
  .pipe(variables)
  .transform((read) => ({
    action: read.actionTaken,
    picked: read.nondetPicks,
    inPlace: read.inPlace,
    stepOf: read.stepOf,
    codeRuns: read.codeRuns,
    lastAsked: read.limits.length - 1,
    shown: {
      now: read.now,
      told: read.told,
      aborted: read.ended.map(({ limit }) => limit),
    },
  }));

export type Step = z.infer<typeof step>;

const trace = z.object({ states: z.array(step) });

export function stepsIn(text: string) {
  return trace.parse(JSON.parse(text)).states;
}
