// Which URLs need a signed-in person. Kept free of server imports so middleware can use it.
const PROTECTED_ROOTS = ["/app", "/teach"];

export function isProtectedPath(path: string): boolean {
  return PROTECTED_ROOTS.some((root) => path === root || path.startsWith(`${root}/`));
}
