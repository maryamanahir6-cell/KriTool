import { MapPin } from 'lucide-react';
import type { AnnonceRecherche } from '../annonces/annonces.types';
import { formatPrixMAD } from './useRechercheAnnonces';
import './CarteAnnoncesLeaflet.css';

interface Props {
  annonces: AnnonceRecherche[];
  selectedAnnonceId?: number | null;
  hoveredAnnonceId?: number | null;
  onSelectAnnonce?: (annonce: AnnonceRecherche) => void;
  onOpenFiche?: (annonce: AnnonceRecherche) => void;
  loading?: boolean;
  showPopupAction?: boolean;
}

export default function CarteAnnoncesLeaflet({ annonces, selectedAnnonceId, hoveredAnnonceId, onSelectAnnonce, onOpenFiche, loading = false }: Props) {
  return (
    <div className="kt-map-shell" role="region" aria-label="Carte des annonces">
      <div className="kt-map-canvas kt-map-canvas--fallback">
        <div className="kt-map-overlay-badge"><MapPin size={15} /> {loading ? 'Chargement…' : `${annonces.length} outil${annonces.length > 1 ? 's' : ''}`}</div>
        {annonces.map((annonce, index) => (
          <button
            type="button"
            key={annonce.annonce_id}
            className={`kt-leaflet-pin${selectedAnnonceId === annonce.annonce_id || hoveredAnnonceId === annonce.annonce_id ? ' kt-leaflet-pin--active' : ''}`}
            style={{ left: `${18 + ((index * 29) % 68)}%`, top: `${28 + ((index * 37) % 52)}%` }}
            onClick={() => { onSelectAnnonce?.(annonce); onOpenFiche?.(annonce); }}
            aria-label={`Voir ${annonce.nom}`}
          >{formatPrixMAD(annonce.prix_par_jour)}</button>
        ))}
      </div>
    </div>
  );
}
