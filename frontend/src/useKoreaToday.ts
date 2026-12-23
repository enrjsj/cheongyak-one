import { useEffect, useState } from "react";
import { koreaToday } from "./noticePresentation";

// A suspended mobile tab can miss its midnight timer. Check again on return.
export function useKoreaToday(): string {
  const [today, setToday] = useState(koreaToday);
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      const day = koreaToday();
      setToday(day);
      const nextMidnight = Date.parse(`${day}T00:00:00+09:00`) + 86_400_000;
      timer = window.setTimeout(refresh, Math.max(1, nextMidnight - Date.now()));
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  return today;
}
