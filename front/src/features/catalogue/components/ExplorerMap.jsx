import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './ExplorerMap.css';

const MOROCCO_CENTER = [31.7917, -7.0926];

const CITY_COORDS = {
    casablanca: [33.5731, -7.5898],
    rabat: [34.0209, -6.8416],
    marrakech: [31.6295, -7.9811],
    tanger: [35.7595, -5.834],
    fes: [34.0181, -5.0078],
    'fès': [34.0181, -5.0078],
    agadir: [30.4278, -9.5981],
    tetouan: [35.5889, -5.3626],
    'tétouan': [35.5889, -5.3626],
    meknes: [33.8935, -5.5473],
    'meknès': [33.8935, -5.5473],
    oujda: [34.6814, -1.9086],
    kenitra: [34.261, -6.5802],
    'kénitra': [34.261, -6.5802],
    sale: [34.0333, -6.8167],
    'salé': [34.0333, -6.8167],
    mohammedia: [33.6861, -7.3828],
    eljadida: [33.2316, -8.5007],
    'el jadida': [33.2316, -8.5007],
    beni_mellal: [32.3373, -6.3498],
    'béni mellal': [32.3373, -6.3498],
    nador: [35.1681, -2.9335],
    settat: [33.001, -7.6166],
    essaouira: [31.5085, -9.7595],
};

function getAnnonceCoords(annonce, index) {
    const lat = Number(annonce.latitude ?? annonce.lat);
    const lng = Number(annonce.longitude ?? annonce.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
        return [lat, lng];
    }

    const cityKey = String(annonce.ville || '').trim().toLowerCase();
    const base = CITY_COORDS[cityKey] || MOROCCO_CENTER;
    const angle = (index * 137.5 * Math.PI) / 180;
    const radius = 0.008 + (index % 5) * 0.004;
    return [base[0] + Math.cos(angle) * radius, base[1] + Math.sin(angle) * radius];
}

function createMarkerIcon() {
    return L.divIcon({
        className: 'explorer-map-pin',
        html: '<span class="explorer-map-pin__dot"></span>',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        popupAnchor: [0, -12],
    });
}

/** @param {{ annonces: import("../../annonces/annonces.types").AnnonceRecherche[], prixFormatter: Intl.NumberFormat }} props */
export default function ExplorerMap({ annonces, prixFormatter }) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const layerRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        if (!containerRef.current || mapRef.current) return undefined;

        const map = L.map(containerRef.current, {
            center: MOROCCO_CENTER,
            zoom: 6,
            scrollWheelZoom: false,
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap',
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
        };
    }, []);

    useEffect(() => {
        const map = mapRef.current;
        const layer = layerRef.current;
        if (!map || !layer) return;

        layer.clearLayers();

        if (!annonces.length) {
            map.setView(MOROCCO_CENTER, 6);
            return;
        }

        const bounds = [];
        const icon = createMarkerIcon();

        annonces.forEach((annonce, index) => {
            const coords = getAnnonceCoords(annonce, index);
            bounds.push(coords);

            const priceText = prixFormatter
                ? prixFormatter.format(annonce.prix_par_jour)
                : `${annonce.prix_par_jour} MAD`;

            const marker = L.marker(coords, { icon });
            const popupContent = document.createElement('div');
            popupContent.className = 'explorer-map-popup';
            const titre = document.createElement('strong');
            titre.textContent = annonce.nom || 'Équipement';
            const lieu = document.createElement('span');
            lieu.textContent = [annonce.ville, priceText + ' / jour'].filter(Boolean).join(' · ');
            const bouton = document.createElement('button');
            bouton.type = 'button';
            bouton.className = 'explorer-map-popup__btn';
            bouton.textContent = 'Voir la fiche';
            bouton.addEventListener('click', () => {
                navigate('/equipement/' + encodeURIComponent(annonce.annonce_id));
            });
            popupContent.append(titre, lieu, bouton);

            marker.bindPopup(popupContent);
            marker.addTo(layer);
        });

        map.invalidateSize();
        if (bounds.length === 1) {
            map.setView(bounds[0], 12);
        } else {
            map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
        }
    }, [annonces, navigate, prixFormatter]);

    return (
        <div className="explorer-map-wrap">
            <div ref={containerRef} className="explorer-map" aria-label="Carte des équipements disponibles" />
        </div>
    );
}
