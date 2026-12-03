export function fieldErrors(error) {
  const result = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}

export function formString(formData, key) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function formBoolean(formData, key) {
  const value = formData.get(key);
  return value === "on" || value === "true" || value === "1";
}

export function formNumber(formData, key) {
  return Number(formData.get(key) ?? NaN);
}
