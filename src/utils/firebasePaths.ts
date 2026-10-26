// Firebase update() requires dot-notation paths for nested objects.
// Empty objects ({}) are treated as null so they delete the Firebase path
// rather than silently becoming a no-op (Firebase ignores empty subtrees).
// Pure (no Firebase import), so the motion labs and design previews can use it too; hooks/roomStore re-exports it.
export function flattenForFirebase(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}/${key}` : key
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const nested = flattenForFirebase(value as Record<string, unknown>, path)
      if (Object.keys(nested).length === 0) {
        result[path] = null  // Empty object → delete Firebase path
      } else {
        Object.assign(result, nested)
      }
    } else {
      result[path] = value
    }
  }
  return result
}
