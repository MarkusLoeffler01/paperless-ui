export async function resolve(specifier, context, defaultResolve) {
  if (specifier.startsWith("@/")) {
    return defaultResolve(
      new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href,
      context
    );
  }

  return defaultResolve(specifier, context);
}
