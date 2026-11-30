import { useEffect } from "react";

const BASE_TITLE = "Campus Operations · University Services";

export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · Campus Operations` : BASE_TITLE;
  }, [title]);
}
