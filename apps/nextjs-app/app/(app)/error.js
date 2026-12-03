"use client";

import { AppErrorView } from "@/react/views/system/error-view";

export default function AppError({ error, reset }) {
  return <AppErrorView error={error} reset={reset} />;
}
