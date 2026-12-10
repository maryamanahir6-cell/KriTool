import { useEffect, useRef, type ReactNode } from "react";
import { MapPin, Maximize2, Minimize2 } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { AnnonceRecherche } from "../annonces/annonces.types";
import {
  formatPrixMAD,
  resolveAnnoncePhoto,
  resolveFallbackAsset,
} from "./useRechercheAnnonces";
import "./CarteAnnoncesLeaflet.css";

interface Props {
  annonces: AnnonceRecherche[];
  selectedAnnonceId?: number | null;
  hoveredAnnonceId?: number | null;
  onSelectAnnonce?: (annonce: AnnonceRecherche) => void;
  onOpenFiche?: (annonce: AnnonceRecherche) => void;
  loading?: boolean;
  showPopupAction?: boolean;
  expanded?: boolean;
  onToggleExpand?: () => void;
  overlayChips?: ReactNode;
}

const MOROCCO_CENTER: [number, number] = [31.7917, -7.0926];

const CITY_COORDS: Record<string, [number, number]> = {
  casablanca: [33.5731, -7.5898],
  rabat: [34.0209, -6.8416],
  marrakech: [31.6295, -7.9811],
  tanger: [35.7595, -5.834],
  fes: [34.0181, -5.0078],
  fès: [34.0181, -5.0078],
  agadir: [30.4278, -9.5981],
  tetouan: [35.5889, -5.3626],
  tétouan: [35.5889, -5.3626],
  meknes: [33.8935, -5.5473],
  meknès: [33.8935, -5.5473],
  oujda: [34.6814, -1.9086],
  kenitra: [34.261, -6.5802],
  kénitra: [34.261, -6.5802],
  sale: [34.0333, -6.8167],
  salé: [34.0333, -6.8167],
  mohammedia: [33.6861, -7.3828],
  "el jadida": [33.2316, -8.5007],
  "béni mellal": [32.3373, -6.3498],
  nador: [35.1681, -2.9335],
  settat: [33.001, -7.6166],
  essaouira: [31.5085, -9.7595],
};

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getCoords(
  annonce: AnnonceRecherche,
  index: number,
): { coords: [number, number]; approx: boolean } {
  const lat = Number(
    (annonce as { latitude?: unknown; lat?: unknown }).latitude ??
      (annonce as { lat?: unknown }).lat,
  );
  const lng = Number(
    (annonce as { longitude?: unknown; lng?: unknown }).longitude ??
      (annonce as { lng?: unknown }).lng,
  );
  if (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    (lat !== 0 || lng !== 0)
  ) {
    return { coords: [lat, lng], approx: false };
  }

  const cityKey = String(annonce.ville || "")
    .trim()
    .toLowerCase();
  const base = CITY_COORDS[cityKey] || MOROCCO_CENTER;
  const angle = (index * 137.5 * Math.PI) / 180;
  const radius = 0.008 + (index % 5) * 0.004;
  return {
    coords: [
      base[0] + Math.cos(angle) * radius,
      base[1] + Math.sin(angle) * radius,
    ],
    approx: true,
  };
}

export default function CarteAnnoncesLeaflet({
  annonces,
  selectedAnnonceId,
  hoveredAnnonceId,
  onSelectAnnonce,
  onOpenFiche,
  loading = false,
  showPopupAction = true,
  expanded = false,
  onToggleExpand,
  overlayChips,
}: Props) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Map<number, L.Marker>>(new Map());
  const callbacksRef = useRef({ onSelectAnnonce, onOpenFiche });
  callbacksRef.current = { onSelectAnnonce, onOpenFiche };

  useEffect(() => {
    if (!canvasRef.current || mapRef.current) return undefined;

    const map = L.map(canvasRef.current, {
      center: MOROCCO_CENTER,
      zoom: 6,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const rafId = requestAnimationFrame(() => map.invalidateSize());
    const timerId = setTimeout(() => map.invalidateSize(), 200);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersRef.current.clear();

    if (!annonces.length) {
      map.invalidateSize();
      map.setView(MOROCCO_CENTER, 6);
      return;
    }

    const bounds: [number, number][] = [];

    annonces.forEach((annonce, index) => {
      const { coords, approx } = getCoords(annonce, index);
      bounds.push(coords);

      const isPremium = Boolean(Number(annonce.premium));
      const icon = L.divIcon({
        className: "kt-leaflet-pin-wrapper",
        html: `<button type="button" class="kt-leaflet-pin${isPremium ? " kt-leaflet-pin--premium" : ""}">${escapeHtml(formatPrixMAD(annonce.prix_par_jour))}</button>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        popupAnchor: [0, -18],
      });

      const marker = L.marker(coords, { icon });
      const imageSrc = resolveAnnoncePhoto(annonce.photo, annonce.categorie);
      const fallbackSrc = resolveFallbackAsset(annonce.categorie);

      const popupEl = document.createElement("div");
      popupEl.className = "kt-map-popup kt-map-popup--bg";
      popupEl.innerHTML = `
        <img class="kt-map-popup__bg-img" src="${escapeHtml(imageSrc)}" alt="${escapeHtml(annonce.nom)}" />
        <div class="kt-map-popup__overlay">
          ${isPremium ? '<span class="kt-map-popup__badge">Premium</span>' : ""}
          <div class="kt-map-popup__body">
            <span class="kt-map-popup__meta">${escapeHtml(annonce.ville || "Maroc")}${annonce.categorie ? ` · ${escapeHtml(annonce.categorie)}` : ""}</span>
            <h3 class="kt-map-popup__title">${escapeHtml(annonce.nom)}</h3>
            <div class="kt-map-popup__footer">
              <span class="kt-map-popup__price">${escapeHtml(formatPrixMAD(annonce.prix_par_jour))}/j</span>
              ${showPopupAction ? '<button type="button" class="kt-map-popup__cta">Voir la fiche →</button>' : ""}
            </div>
          </div>
        </div>
      `;

      const bgImg = popupEl.querySelector(
        ".kt-map-popup__bg-img",
      ) as HTMLImageElement | null;
      if (bgImg) {
        bgImg.onerror = () => {
          if (bgImg.dataset.fallbackApplied === "1") return;
          bgImg.dataset.fallbackApplied = "1";
          bgImg.src = fallbackSrc;
        };
      }

      popupEl
        .querySelector(".kt-map-popup__cta")
        ?.addEventListener("click", () => {
          callbacksRef.current.onOpenFiche?.(annonce);
        });

      marker.bindPopup(popupEl);
      marker.on("click", () => {
        callbacksRef.current.onSelectAnnonce?.(annonce);
        marker.openPopup();
      });

      marker.addTo(layer);
      markersRef.current.set(annonce.annonce_id, marker);
    });

    map.invalidateSize();
    if (bounds.length === 1) {
      map.setView(bounds[0], 12);
    } else {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
    }
  }, [annonces, showPopupAction]);

  useEffect(() => {
    markersRef.current.forEach((marker, annonceId) => {
      const btn = marker.getElement()?.querySelector(".kt-leaflet-pin");
      if (!btn) return;
      const isActive =
        selectedAnnonceId === annonceId || hoveredAnnonceId === annonceId;
      btn.classList.toggle("kt-leaflet-pin--active", isActive);
    });
  }, [selectedAnnonceId, hoveredAnnonceId]);

  useEffect(() => {
    if (!selectedAnnonceId) return;
    const map = mapRef.current;
    const marker = markersRef.current.get(selectedAnnonceId);
    if (!map || !marker) return;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
      map.setView(marker.getLatLng(), 14, { animate: true });
      marker.openPopup();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [selectedAnnonceId, annonces]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const timer = window.setTimeout(() => map.invalidateSize(), 180);
    return () => window.clearTimeout(timer);
  }, [expanded]);

  return (
    <div
      className={`kt-map-shell${expanded ? " kt-map-shell--expanded" : ""}`}
      role="region"
      aria-label="Carte des annonces"
    >
      {overlayChips && (
        <div className="kt-map-overlay-chips">{overlayChips}</div>
      )}
      <div className="kt-map-overlay-controls">
        {onToggleExpand && (
          <button
            type="button"
            className="kt-map-expand-btn"
            onClick={onToggleExpand}
            aria-label={expanded ? "Réduire la carte" : "Agrandir la carte"}
            title={expanded ? "Réduire la carte" : "Agrandir la carte"}
          >
            {expanded ? (
              <Minimize2 size={15} aria-hidden="true" />
            ) : (
              <Maximize2 size={15} aria-hidden="true" />
            )}
            <span>{expanded ? "Réduire" : "Agrandir"}</span>
          </button>
        )}
      </div>
      {!loading && annonces.length === 0 && (
        <div className="kt-map-empty-banner">
          Aucun équipement trouvé pour ces filtres.
        </div>
      )}
      <div ref={canvasRef} className="kt-map-canvas" />
    </div>
  );
}
