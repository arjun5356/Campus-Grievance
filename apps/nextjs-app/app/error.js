"use client";

import { GlobalErrorView } from "@/react/views/system/error-view";

export default function GlobalError({ error, reset }) {
  return <GlobalErrorView error={error} reset={reset} />;
}
