import { useSyncExternalStore } from "react";

const themeStorageKey = "kritool.theme";
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();

function lireTheme() {
  const theme = localStorage.getItem(themeStorageKey);
  return theme === "dark" || (theme !== "light" && systemTheme.matches);
}

let darkMode = lireTheme();

function appliquerTheme(valeur) {
  darkMode = valeur;
  document.documentElement.dataset.theme = darkMode ? "dark" : "light";
  listeners.forEach(listener => listener());
}

appliquerTheme(darkMode);
systemTheme.addEventListener("change", () => appliquerTheme(lireTheme()));
window.addEventListener("storage", event => {
  if (event.key === themeStorageKey || event.key === null) appliquerTheme(lireTheme());
});

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return darkMode;
}

function toggleTheme() {
  localStorage.setItem(themeStorageKey, darkMode ? "light" : "dark");
  appliquerTheme(!darkMode);
}

export default function useTheme() {
  return { darkMode: useSyncExternalStore(subscribe, getSnapshot), toggleTheme };
}
