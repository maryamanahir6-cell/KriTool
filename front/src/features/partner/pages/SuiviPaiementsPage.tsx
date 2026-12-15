import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays, CheckCircle2, Clock3, CreditCard, Eye, Hourglass,
  TrendingUp, Wallet, XCircle,
} from 'lucide-react';
import { requetePartenaire } from '../../annonces/annonces.api';
import videoPortefeuille from '../../../assets/portefeuille-kritool.mp4';
import './SuiviPaiementsPage.css';

type Versement = {
  id: number;
  montant_centimes: number | string;
  statut: 'paye' | 'en_attente' | 'rejete' | string;
  created_at: string;
  traite_at: string | null;
  motif: string | null;
  reference_virement: string | null;
};

type ResumeVersements = {
  disponible: number;
  total_gagne: number;
  versements: Versement[];
};

type PaiementLocation = {
  id: number;
  reference_transaction: string | null;
  montant: number | string;
  montant_partenaire: number | string;
  commission_plateforme: number | string;
  date_paiement: string | null;
  reservation_id: number;
  reference_reservation: string | null;
  date_debut: string;
  date_fin: string;
  equipement: string;
  client: string;
};

type DetailOperation =
  | { type: 'versement'; operation: Versement }
  | { type: 'location'; operation: PaiementLocation };

type LignePaiement = {
  id: string;
  reference: string;
  montant: string;
  statut: string;
  date: string | null;
  detail: DetailOperation;
};

type Onglet = 'historique' | 'attente' | 'recus' | 'impayes';
type Impaye = { id: number; equipement: string; reste_a_payer: number | string };
type Modal = { type: 'details'; detail: DetailOperation } | null;

const devise = new Intl.NumberFormat('fr-MA', {
  style: 'currency',
  currency: 'MAD',
});
const dateHeure = new Intl.DateTimeFormat('fr-MA', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Casablanca',
});

function afficherDate(valeur: string | null | undefined) {
  if (!valeur) return 'Date non renseignée';
  const date = new Date(valeur);
  return Number.isNaN(date.getTime()) ? 'Date non renseignée' : dateHeure.format(date);
}

function referenceVersement(versement: Versement) {
  const date = new Date(versement.created_at);
  const annee = Number.isNaN(date.getTime()) ? new Date().getFullYear() : date.getFullYear();
  return `Paiement #PT-${annee}-${String(versement.id).padStart(3, '0')}`;
}

function libelleStatut(statut: string) {
  if (statut === 'paye' || statut === 'confirme') return 'Payé';
  if (statut === 'en_attente') return 'En attente';
  if (statut === 'rejete') return 'Rejeté';
  return statut;
}

function IconeStatut({ statut }: { statut: string }) {
  if (statut === 'paye' || statut === 'confirme') {
    return <CheckCircle2 size={14} aria-hidden="true" />;
  }
  if (statut === 'en_attente') return <Clock3 size={14} aria-hidden="true" />;
  return <XCircle size={14} aria-hidden="true" />;
}

export default function SuiviPaiementsPage() {
  const [resume, setResume] = useState<ResumeVersements | null>(null);
  const [paiementsLocation, setPaiementsLocation] = useState<PaiementLocation[] | null>(null);
  const [erreurVersements, setErreurVersements] = useState('');
  const [totalRecu, setTotalRecu] = useState<number | null>(null);
  const [impayes, setImpayes] = useState<Impaye[]>([]);
  const [erreurPaiements, setErreurPaiements] = useState('');
  const [onglet, setOnglet] = useState<Onglet>('historique');
  const [modal, setModal] = useState<Modal>(null);
  const [generation, recharger] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (modal && dialog && !dialog.open) dialog.showModal();
    else if (!modal && dialog?.open) dialog.close();
  }, [modal]);

  useEffect(() => {
    const controle = new AbortController();
    let enCours = false;

    async function charger() {
      if (enCours || document.hidden) return;
      enCours = true;
      const [reponseVersements, reponsePaiements] = await Promise.allSettled([
        requetePartenaire<ResumeVersements>('/partenaire/versements', { signal: controle.signal }),
        requetePartenaire<{ data: PaiementLocation[]; total_recu: number; impayes: Impaye[] }>(
          '/partenaire/paiements-locations', { signal: controle.signal },
        ),
      ]);

      if (!controle.signal.aborted) {
        if (reponseVersements.status === 'fulfilled') {
          const donnees = reponseVersements.value;
          if (
            typeof donnees?.disponible === 'number'
            && typeof donnees?.total_gagne === 'number'
            && Array.isArray(donnees?.versements)
          ) {
            setResume(donnees);
            setErreurVersements('');
          } else {
            setErreurVersements('Les informations de versement reçues sont invalides.');
          }
        } else {
          setErreurVersements(
            reponseVersements.reason instanceof Error
              ? reponseVersements.reason.message
              : 'Impossible de charger le solde et l’historique.',
          );
        }

        if (reponsePaiements.status === 'fulfilled') {
          if (Array.isArray(reponsePaiements.value?.data)) {
            setPaiementsLocation(reponsePaiements.value.data);
            setTotalRecu(reponsePaiements.value.total_recu);
            setImpayes(reponsePaiements.value.impayes);
            setErreurPaiements('');
          } else {
            setErreurPaiements('La liste des paiements reçus est invalide.');
          }
        } else {
          setErreurPaiements(
            reponsePaiements.reason instanceof Error
              ? reponsePaiements.reason.message
              : 'Impossible de charger les paiements reçus.',
          );
        }
      }

      enCours = false;
    }

    void charger();
    const intervalle = window.setInterval(() => void charger(), 30000);
    document.addEventListener('visibilitychange', charger);
    return () => {
      controle.abort();
      window.clearInterval(intervalle);
      document.removeEventListener('visibilitychange', charger);
    };
  }, [generation]);

  const versements = resume?.versements ?? [];
  const lignes: LignePaiement[] = onglet === 'recus'
    ? (paiementsLocation ?? []).map(paiement => ({
      id: `location-${paiement.id}`,
      reference: paiement.reference_transaction || `Paiement #${paiement.id}`,
      montant: `+ ${devise.format(Number(paiement.montant_partenaire))}`,
      statut: 'paye',
      date: paiement.date_paiement,
      detail: { type: 'location', operation: paiement },
    }))
    : versements
      .filter(versement => onglet !== 'attente' || versement.statut === 'en_attente')
      .map(versement => ({
        id: `versement-${versement.id}`,
        reference: referenceVersement(versement),
        montant: `+ ${devise.format(Number(versement.montant_centimes) / 100)}`,
        statut: versement.statut,
        date: versement.created_at,
        detail: { type: 'versement', operation: versement },
      }));

  const erreurOnglet = onglet === 'recus' || onglet === 'impayes' ? erreurPaiements : erreurVersements;
  const chargementOnglet = onglet === 'recus' ? paiementsLocation === null : resume === null;

  return (
    <section className="pv-page" aria-labelledby="pv-title">
      <header className="pv-hero">
        <nav><Link to="/partner/overview">Espace partenaire</Link> › Paiements</nav>
        <h1 id="pv-title">Paiements reçus</h1>
        <p>Votre part correspond à 94 % du prix de location. Les frais de livraison reviennent intégralement au partenaire.</p>
        <video className="pv-hero-video" src={videoPortefeuille} autoPlay muted loop playsInline aria-hidden="true" />
      </header>

      <div className="pv-kpis">
        <article className="pv-kpi-card">
          <i className="pv-kpi-card__icon pv-kpi-card__icon--blue" aria-hidden="true">
            <Wallet size={23} />
          </i>
          <div className="pv-kpi-card__value">
            <span>Solde disponible</span>
            <strong>{resume ? devise.format(resume.disponible / 100) : '—'}</strong>
          </div>
        </article>
        <article className="pv-kpi-card">
          <i className="pv-kpi-card__icon pv-kpi-card__icon--orange" aria-hidden="true">
            <CalendarDays size={23} />
          </i>
          <div className="pv-kpi-card__value">
            <span>Total gagné</span>
            <strong>{resume ? devise.format(resume.total_gagne / 100) : '—'}</strong>
          </div>
          <TrendingUp className="pv-kpi-card__chart" size={42} aria-hidden="true" />
        </article>
        <article className="pv-kpi-card">
          <div className="pv-kpi-card__value">
            <span>Total reçu</span>
            <strong>{totalRecu === null ? '—' : devise.format(totalRecu)}</strong>
          </div>
        </article>
      </div>

      {erreurVersements && (
        <p className="pv-error" role="alert">
          {erreurVersements}
          <button type="button" onClick={() => recharger(value => value + 1)}>Réessayer</button>
        </p>
      )}
      <div className="pv-tabs" role="tablist" aria-label="Filtrer les opérations">
        {([
          { id: 'historique', label: 'Historique', Icon: Clock3 },
          { id: 'attente', label: 'En attente', Icon: Hourglass },
          { id: 'recus', label: 'Reçus', Icon: CheckCircle2 },
          { id: 'impayes', label: 'Impayés', Icon: Hourglass },
        ] as const).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={onglet === id}
            aria-pressed={onglet === id}
            onClick={() => setOnglet(id)}
          >
            <Icon size={17} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      <div className="pv-table">
        {erreurOnglet && (
          <p className="pv-error" role="alert">
            {erreurOnglet}
            <button type="button" onClick={() => recharger(value => value + 1)}>Réessayer</button>
          </p>
        )}
        {onglet === 'impayes' ? (
          impayes.length ? <ul>{impayes.map(item => <li key={item.id}>
            <Link to={'/partner/demandes/' + item.id}>{item.equipement} · RES-{item.id}</Link>
            {' · '}{devise.format(Number(item.reste_a_payer))}
          </li>)}</ul> : <p className="pv-empty" role="status">
            {paiementsLocation === null ? 'Chargement des paiements…' : 'Aucune réservation impayée.'}
          </p>
        ) : lignes.length ? (
          <table aria-label="Historique des paiements">
            <thead>
              <tr>
                <th scope="col">Transaction</th>
                <th scope="col">Montant</th>
                <th scope="col">Statut</th>
                <th scope="col">Date</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map(ligne => (
                <tr key={ligne.id}>
                  <td>
                    <span className="pv-ref">
                      <i aria-hidden="true"><CreditCard size={15} /></i>
                      {ligne.reference}
                    </span>
                  </td>
                  <td className="pv-amount">{ligne.montant}</td>
                  <td>
                    <span className={`pv-badge pv-${ligne.statut}`}>
                      <IconeStatut statut={ligne.statut} />
                      {libelleStatut(ligne.statut)}
                    </span>
                  </td>
                  <td>
                    <span className="pv-date">
                      <CalendarDays size={14} aria-hidden="true" />
                      {afficherDate(ligne.date)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="pv-details"
                      onClick={() => setModal({ type: 'details', detail: ligne.detail })}
                    >
                      <Eye size={15} aria-hidden="true" /> Voir détails
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="pv-empty" role="status">
            {chargementOnglet
              ? 'Chargement des paiements…'
              : onglet === 'attente'
                ? 'Aucun paiement en attente.'
                : onglet === 'recus'
                  ? 'Aucun paiement reçu pour le moment.'
                  : 'Aucune opération à afficher.'}
          </p>
        )}
      </div>

      <dialog
        ref={dialogRef}
        className="pv-dialog"
        aria-labelledby="pv-dialog-title"
        onClose={() => {
          setModal(null);
        }}
      >
        {modal?.type === 'details' && (
          <div>
            <header>
              <h2 id="pv-dialog-title">Détails du paiement</h2>
              <button type="button" className="pv-dialog__close" aria-label="Fermer" onClick={() => setModal(null)}>×</button>
            </header>
            {modal.detail.type === 'versement' ? (
              <>
                <p className="pv-dialog__reference">{referenceVersement(modal.detail.operation)}</p>
                <dl>
                  <div><dt>Montant</dt><dd>{devise.format(Number(modal.detail.operation.montant_centimes) / 100)}</dd></div>
                  <div><dt>Statut</dt><dd>{libelleStatut(modal.detail.operation.statut)}</dd></div>
                  <div><dt>Date de demande</dt><dd>{afficherDate(modal.detail.operation.created_at)}</dd></div>
                  {modal.detail.operation.traite_at && (
                    <div><dt>Date de traitement</dt><dd>{afficherDate(modal.detail.operation.traite_at)}</dd></div>
                  )}
                  {modal.detail.operation.reference_virement && (
                    <div><dt>Référence du virement</dt><dd>{modal.detail.operation.reference_virement}</dd></div>
                  )}
                  {modal.detail.operation.motif && (
                    <div><dt>Motif</dt><dd>{modal.detail.operation.motif}</dd></div>
                  )}
                </dl>
              </>
            ) : (
              <>
                <p className="pv-dialog__reference">
                  {modal.detail.operation.reference_transaction || `Paiement #${modal.detail.operation.id}`}
                </p>
                <dl>
                  <div><dt>Payé par le client</dt><dd>{devise.format(Number(modal.detail.operation.montant))}</dd></div>
                  <div><dt>Commission plateforme (6 %)</dt><dd>{devise.format(Number(modal.detail.operation.commission_plateforme))}</dd></div>
                  <div><dt>Votre part</dt><dd>{devise.format(Number(modal.detail.operation.montant_partenaire))}</dd></div>
                  <div><dt>Statut</dt><dd>Payé</dd></div>
                  <div><dt>Date</dt><dd>{afficherDate(modal.detail.operation.date_paiement)}</dd></div>
                  <div><dt>Client</dt><dd>{modal.detail.operation.client}</dd></div>
                  <div><dt>Équipement</dt><dd>{modal.detail.operation.equipement}</dd></div>
                  <div><dt>Réservation</dt><dd>{modal.detail.operation.reference_reservation || `RES-${modal.detail.operation.reservation_id}`}</dd></div>
                </dl>
              </>
            )}
            <footer>
              <button type="button" className="pv-confirm" onClick={() => setModal(null)}>Fermer</button>
            </footer>
          </div>
        )}
      </dialog>
    </section>
  );
}
