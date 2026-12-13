import { useLayoutEffect, useState } from "react";

const themeStorageKey = "kritool.theme";

export default function useTheme() {
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem(themeStorageKey) === "dark",
  );

  useLayoutEffect(() => {
    const theme = darkMode ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(themeStorageKey, theme);
  }, [darkMode]);

  return {
    darkMode,
    toggleTheme: () => setDarkMode((enabled) => !enabled),
  };
}
