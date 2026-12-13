<<<<<<< HEAD
import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listerDemandes } from '../../features/reservations/demandesPartenaire.api';
import {
  CompteAReboursDemande,
  dateDemande,
  montantDemande,
  EnteteDemandes,
=======
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleX,
  Clock3,
  Filter,
  LayoutGrid,
  MessageSquare,
  Package,
  Table2,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { listerDemandes, type StatutDemande } from '../../features/reservations/demandesPartenaire.api';
import {
  dateDemande,
  montantDemande,
>>>>>>> origin/94-modifications-de-l-interface-partenaire
  EtatChargement,
  statutLibelles,
  Statut,
  useChargement,
} from '../../features/reservations/InterfaceDemandes';
import './DemandesRecuesPage.css';

const chargerListe = (_id: string, signal: AbortSignal) => listerDemandes(signal);

const filtresPrincipaux: { value: 'toutes' | StatutDemande; label: string }[] = [
  { value: 'toutes', label: 'Toutes' },
  { value: 'confirmee', label: 'Confirmées' },
  { value: 'en_attente', label: 'En attente' },
  { value: 'refusee', label: 'Refusées' },
];

const statutsSupplementaires = Object.entries(statutLibelles).filter(
  ([value]) => !filtresPrincipaux.some((filter) => filter.value === value),
);

type ModeAffichage = 'cartes' | 'tableau';

function PhotoEquipement({ url }: { url?: string | null }) {
  const [indisponible, setIndisponible] = useState(false);
  return (
    <span className="demande-equipement-icone">
      {url && !indisponible ? (
        <img src={url} alt="" loading="lazy" onError={() => setIndisponible(true)}
          style={{ width: '100%', height: '100%', minHeight: 0, objectFit: 'cover', borderRadius: 'inherit' }} />
      ) : <Package size={28} aria-hidden="true" />}
    </span>
  );
}

export default function DemandesRecuesPage() {
  const [params, setParams] = useSearchParams();
<<<<<<< HEAD
  const [expirees, setExpirees] = useState<Set<number>>(new Set());
  const statut = params.get('statut') ?? '';
  const filtre = Object.hasOwn(statutLibelles, statut) ? statut : 'toutes';
=======
  const [mode, setMode] = useState<ModeAffichage>('cartes');
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const statutParam = params.get('statut') ?? '';
  const filtre = Object.hasOwn(statutLibelles, statutParam) ? statutParam : 'toutes';

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const synchroniser = () => setReducedMotion(preference.matches);
    preference.addEventListener('change', synchroniser);
    return () => preference.removeEventListener('change', synchroniser);
  }, []);
>>>>>>> origin/94-modifications-de-l-interface-partenaire

  function changerFiltre(value: string) {
    const suivant = new URLSearchParams(params);
    if (value === 'toutes') suivant.delete('statut');
    else suivant.set('statut', value);
    setParams(suivant, { replace: true });
  }

  const { data, erreur, reessayer } = useChargement(chargerListe);
<<<<<<< HEAD
  const marquerExpiree = useCallback((id: number) => {
    setExpirees(precedentes => {
      if (precedentes.has(id)) return precedentes;
      const suivantes = new Set(precedentes);
      suivantes.add(id);
      return suivantes;
    });
  }, []);
  const demandes = data?.filter(item =>
    !expirees.has(item.id)
    && (filtre === 'toutes' || item.statut === filtre)
  ) ?? [];
=======
  const demandes = data?.filter(item => filtre === 'toutes' || item.statut === filtre) ?? [];
  const compte = (statut: StatutDemande) => data?.filter(item => item.statut === statut).length ?? 0;
  const filtreSupplementaire = statutsSupplementaires.some(([value]) => value === filtre) ? filtre : '';
>>>>>>> origin/94-modifications-de-l-interface-partenaire

  const statistiques = [
    { label: 'Demandes totales', valeur: data?.length ?? 0, icon: MessageSquare, ton: 'bleu' },
    { label: 'Confirmées', valeur: compte('confirmee'), icon: CheckCircle2, ton: 'vert' },
    { label: 'En attente', valeur: compte('en_attente'), icon: Clock3, ton: 'orange' },
    { label: 'Refusées', valeur: compte('refusee'), icon: CircleX, ton: 'violet' },
  ];

  return (
    <div className="ws-page demandes-partenaire">
      <header className="demandes-banniere">
        <video
          className="demandes-banniere-video"
          autoPlay={!reducedMotion}
          muted
          loop
          playsInline
          preload={reducedMotion ? 'none' : 'metadata'}
          aria-hidden="true"
          tabIndex={-1}
        >
          <source src={`${import.meta.env.BASE_URL}videos/demandes-recues.mp4`} type="video/mp4" />
        </video>
        <div className="demandes-banniere-contenu">
          <h1>Demandes reçues</h1>
          <p>Consultez et traitez les demandes pour vos équipements.</p>
        </div>
<<<<<<< HEAD
        {demandes.length === 0 && <p className="ws-empty">Aucune demande pour ce filtre.</p>}
      </section>
      <ul className="demandes-cartes">
        {demandes.map(item => <li key={item.id} className="ws-panel demande-carte">
          <p><Statut value={item.statut} /></p>
          <h2>{item.equipement_nom}</h2>
          <p>{item.reference} · {item.client_surnom}</p>
          <p>Du {dateDemande(item.date_debut)} au {dateDemande(item.date_fin)}</p>
          <p>Quantité demandée · {item.quantite ?? '—'}</p>
          <p>Total à payer · {item.montant_total == null ? '—' : montantDemande(item.montant_total)}</p>
          {item.statut === 'en_attente' && item.date_limite_reponse && (
            <CompteAReboursDemande
              dateLimite={item.date_limite_reponse}
              onExpire={() => marquerExpiree(item.id)}
            />
          )}
          <Link className="ws-btn" to={`/partner/demandes/${item.id}`} aria-label={`Ouvrir la demande ${item.reference}`}>
            Ouvrir la demande
          </Link>
        </li>)}
      </ul>
    </>}
  </div>;
=======
      </header>

      {!data ? <EtatChargement erreur={erreur} reessayer={reessayer} /> : (
        <>
          <section className="demandes-outils" aria-label="Filtres et affichage des demandes">
            <div className="demandes-filtres">
              <span className="demandes-filtres-titre"><Filter size={18} aria-hidden="true" /> Statut</span>
              <div className="demandes-filtres-choix" aria-label="Filtrer par statut">
                {filtresPrincipaux.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    className={filtre === value ? 'demande-filtre demande-filtre-actif' : 'demande-filtre'}
                    aria-pressed={filtre === value}
                    onClick={() => changerFiltre(value)}
                  >
                    {label}
                  </button>
                ))}
                <label className="demande-filtre-autres">
                  <span className="sr-only">Autres statuts</span>
                  <select
                    aria-label="Autres statuts"
                    value={filtreSupplementaire}
                    onChange={(event) => changerFiltre(event.target.value || 'toutes')}
                  >
                    <option value="">Autres statuts</option>
                    {statutsSupplementaires.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                  <ChevronDown size={15} aria-hidden="true" />
                </label>
              </div>
              <span className="demandes-resultat" role="status">
                {demandes.length} {demandes.length === 1 ? 'demande' : 'demandes'}
              </span>
            </div>

            <div className="demandes-modes" role="group" aria-label="Mode d’affichage">
              <button
                type="button"
                aria-pressed={mode === 'cartes'}
                className={mode === 'cartes' ? 'demande-mode demande-mode-actif' : 'demande-mode'}
                onClick={() => setMode('cartes')}
              >
                <LayoutGrid size={16} aria-hidden="true" /> Cartes
              </button>
              <button
                type="button"
                aria-pressed={mode === 'tableau'}
                className={mode === 'tableau' ? 'demande-mode demande-mode-actif' : 'demande-mode'}
                onClick={() => setMode('tableau')}
              >
                <Table2 size={16} aria-hidden="true" /> Tableau
              </button>
            </div>
          </section>

          <section className="demandes-statistiques" aria-label="Résumé des demandes">
            {statistiques.map(({ label, valeur, icon: Icon, ton }) => (
              <article className={`demande-stat demande-stat-${ton}`} key={label}>
                <span className="demande-stat-icone"><Icon size={21} aria-hidden="true" /></span>
                <div>
                  <strong>{valeur}</strong>
                  <span>{label}</span>
                </div>
              </article>
            ))}
          </section>

          {demandes.length === 0 ? (
            <p className="ws-empty demandes-vides">Aucune demande pour ce filtre.</p>
          ) : mode === 'cartes' ? (
            <ul className="demandes-cartes demandes-cartes-premium">
              {demandes.map((item) => (
                <li key={item.id} className="demande-carte-premium">
                  <div className="demande-carte-entete">
                    <Statut value={item.statut} />
                    <span className="demande-reference">{item.reference}</span>
                  </div>
                  <div className="demande-equipement">
                    <PhotoEquipement key={item.photo_url} url={item.photo_url} />
                    <div>
                      <h2>{item.equipement_nom}</h2>
                      <p>Client · {item.client_surnom}</p>
                    </div>
                  </div>
                  <div className="demande-details">
                    <p><CalendarDays size={16} aria-hidden="true" /> Date de début · {dateDemande(item.date_debut)}</p>
                    <p><CalendarDays size={16} aria-hidden="true" /> Date de fin · {dateDemande(item.date_fin)}</p>
                  </div>
                  <div className="demande-carte-pied">
                    <div className="demande-total">
                      <span>Total à payer</span>
                      <strong>{item.montant_total == null ? '—' : montantDemande(item.montant_total)}</strong>
                    </div>
                    <Link
                      className="demande-ouvrir"
                      to={`/partner/demandes/${item.id}`}
                      aria-label={`Voir la demande ${item.reference}`}
                    >
                      Voir la demande <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="demandes-tableau-scroll">
              <table className="demandes-tableau">
                <thead>
                  <tr>
                    <th scope="col">Équipement</th>
                    <th scope="col">Client</th>
                    <th scope="col">Date de début</th>
                    <th scope="col">Date de fin</th>
                    <th scope="col">Total</th>
                    <th scope="col">Statut</th>
                    <th scope="col"><span className="sr-only">Action</span></th>
                  </tr>
                </thead>
                <tbody>
                  {demandes.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.equipement_nom}</strong><span>{item.reference}</span></td>
                      <td>{item.client_surnom}</td>
                      <td>{dateDemande(item.date_debut)}</td>
                      <td>{dateDemande(item.date_fin)}</td>
                      <td>{item.montant_total == null ? '—' : montantDemande(item.montant_total)}</td>
                      <td><Statut value={item.statut} /></td>
                      <td>
                        <Link className="demande-tableau-lien" to={`/partner/demandes/${item.id}`}>
                          Ouvrir
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
>>>>>>> origin/94-modifications-de-l-interface-partenaire
}
