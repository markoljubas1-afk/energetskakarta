/**
 * Features still being built (tasks/todo.md, Faza Z, Z2): switched on per build by VITE_FEATURES, a list
 * separated by commas, which web.yml sets only for preview builds and never on main.
 *
 * The answer reaches the app as a constant (`define` in vite.config.ts, declared in src/features.d.ts), not as
 * a value read at run time: only a condition that is literally `false` lets the bundler drop the branch and the
 * `import()` behind it, so that a production build carries no file of the feature at all.
 */
export const FEATURES = ["air"] as const;

export type Feature = (typeof FEATURES)[number];

export class FeaturesError extends Error {
  override name = "FeaturesError";
}

/** "air", " air , " or nothing; an unknown word stops the build, so a typo never passes silently as "off". */
export function parseFeatures(value: string | undefined): ReadonlySet<Feature> {
  const words = (value ?? "")
    .split(",")
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word !== "");
  const unknown = words.filter((word) => !(FEATURES as readonly string[]).includes(word));
  if (unknown.length > 0) {
    throw new FeaturesError(
      `VITE_FEATURES names unknown features: ${unknown.join(", ")} (known: ${FEATURES.join(", ")})`,
    );
  }
  return new Set(words as Feature[]);
}

/** The constants vite.config.ts defines, one per feature. */
export function featureDefines(features: ReadonlySet<Feature>): Record<string, string> {
  return { __FEATURE_AIR__: JSON.stringify(features.has("air")) };
}
