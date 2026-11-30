export function describeDbError(
  error: { message?: string; code?: string } | null,
): string {
  if (!error) return "Something went wrong. Please try again.";
  if (error.code === "42501") {
    return "You do not have permission to perform that action.";
  }
  if (error.code === "23505") return "That record already exists.";
  if (error.code === "23503") {
    return "This change conflicts with a related record.";
  }
  return error.message || "Something went wrong. Please try again.";
}
