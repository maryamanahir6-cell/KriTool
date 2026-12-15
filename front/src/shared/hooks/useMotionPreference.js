import { useSyncExternalStore } from "react";

const storageKey = "kritool.motion";
const systemPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const listeners = new Set();

function readStoredPreference() {
  const saved = localStorage.getItem(storageKey);
  if (saved === "reduced") return true;
  if (saved === "full") return false;
  return systemPreference.matches;
}

let reducedMotion = readStoredPreference();

function notify(nextValue) {
  reducedMotion = nextValue;
  document.documentElement.dataset.motion = reducedMotion ? "reduced" : "full";
  listeners.forEach((listener) => listener());
}

document.documentElement.dataset.motion = reducedMotion ? "reduced" : "full";

systemPreference.addEventListener("change", (event) => {
  if (localStorage.getItem(storageKey) === null) notify(event.matches);
});

window.addEventListener("storage", (event) => {
  if (event.key !== storageKey) return;
  notify(
    event.newValue === "reduced" ||
      (event.newValue !== "full" && systemPreference.matches),
  );
});

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return reducedMotion;
}

function toggleMotion() {
  const nextValue = !reducedMotion;
  localStorage.setItem(storageKey, nextValue ? "reduced" : "full");
  notify(nextValue);
}

export default function useMotionPreference() {
  const reduceMotion = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return { reduceMotion, toggleMotion };
}
