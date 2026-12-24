import { useEffect, useState } from "react";

const longestMs = 3 * 60_000;

// Kept outside the component, which can start anew when the page was tried too early
let since = 0;
let lastLook = 0;

// Whether the demo may still be starting. It asks for the page every few seconds, and shows it once it comes. After
// three minutes it's something else, until the visitor tries again.
export function useWaking(retry: () => void) {
  const [waking, setWaking] = useState(true);

  useEffect(() => {
    if (!waking) return;
    if (Date.now() - lastLook > 60_000) since = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;

    const look = async () => {
      lastLook = Date.now();
      // The whole page, not only whether the store answers: then the server has it ready, and it opens in one go
      const awake = await fetch(location.href, { signal: AbortSignal.timeout(10_000) })
        .then(async (page) => Boolean(await page.text()) && page.status < 500)
        .catch(() => false);
      if (stopped) return;
      if (Date.now() - since > longestMs) return setWaking(false);
      if (awake) retry();
      timer = setTimeout(look, 3_000);
    };

    timer = setTimeout(look, 1_000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [waking, retry]);

  const tryAgain = () => {
    lastLook = 0;
    setWaking(true);
  };

  return { waking, tryAgain };
}
