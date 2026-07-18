/** Node-only validation shim for Workers runtime virtual modules. */
export async function resolve(specifier, context, nextResolve) {
  if (specifier === "cloudflare:workers") {
    return {
      url: "data:text/javascript,export const env = {};",
      shortCircuit: true,
    };
  }
  return nextResolve(specifier, context);
}
