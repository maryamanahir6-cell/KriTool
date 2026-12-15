import { useSyncExternalStore } from "react";

const preference = window.matchMedia("(prefers-reduced-motion: reduce)");

function appliquerMode() {
  document.documentElement.dataset.motion = preference.matches ? "reduced" : "full";
}

appliquerMode();
preference.addEventListener("change", appliquerMode);

function subscribe(listener) {
  preference.addEventListener("change", listener);
  return () => preference.removeEventListener("change", listener);
}

function getSnapshot() {
  return preference.matches;
}

export default function useMotionPreference() {
  return { reduceMotion: useSyncExternalStore(subscribe, getSnapshot) };
}
