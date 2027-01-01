import React, { useEffect, useState } from "react";
import logoSvg from "../resources/branding/gear42.svg?raw";
import type { Theme } from "../desktop/service";

export function Gear42Logo({ theme }: { theme: Theme }) {
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(query.matches);
    query.addEventListener("change", update);
    update();
    return () => query.removeEventListener("change", update);
  }, []);

  const systemTheme = theme === "system";
  const dark = systemTheme ? systemDark : theme === "dark";
  const accent = systemTheme ? "#0028E0" : "#F67B29";
  const wordmark = dark ? "#F7F2F1" : "#0B123B";

  return (
    <span
      className="brand"
      style={
        {
          "--gear42-accent": accent,
          "--gear42-wordmark": wordmark,
        } as React.CSSProperties
      }
      dangerouslySetInnerHTML={{ __html: logoSvg }}
    />
  );
}
