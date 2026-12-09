/**
 * cn() — NativeWind-safe class name merger.
 *
 * Works like clsx: accepts strings, undefined, null, false, and string arrays.
 * Returns a single space-separated string. Use this instead of template-literal
 * class composition so conditional classes stay predictable and tree-shakeable.
 *
 * Example:
 *   cn('px-4 py-2', isActive && 'bg-zinc-900', className)
 */
export function cn(...inputs: (string | undefined | null | false | 0)[]): string {
  return inputs
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}
