import { useEffect, useState } from 'react';
import {
  Check, Download, Filter, Megaphone, MessageSquareWarning, RefreshCw, Search, ShieldAlert, X,
} from 'lucide-react';
import {
  deciderReclamation,
  listerComptesAvecReclamations,
  listerReclamationsAdmin,
  reactiverCompteAvecReclamations,
  telechargerPieceJointe,
} from '../../features/reclamations/reclamations.api';
import type {
  CompteAvecReclamations, DecisionReclamation, ReclamationAdmin,
} from '../../features/reclamations/reclamations.types';
import '../../features/reclamations/Reclamations.css';
import './ReclamationsAdminPage.css';

type FiltreStatut = 'tous' | 'en_cours' | 'resolue';
type FiltreDecision = 'toutes' | DecisionReclamation;
type FiltreCompte = 'tous' | 'actif' | 'suspendu';

const dateLocale = new Intl.DateTimeFormat('fr-MA', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Casablanca',
});

function messageErreur(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Une erreur est survenue.';
}

function date(valeur: string | null) {
  if (!valeur) return '—';
  const parsed = new Date(valeur.replace(' ', 'T') + (valeur.endsWith('Z') ? '' : 'Z'));
  return Number.isNaN(parsed.getTime()) ? valeur : dateLocale.format(parsed);
}

function role(valeur: string) {
  return valeur === 'partenaire' ? 'Partenaire' : valeur === 'admin' ? 'Administration' : 'Client';
}

export default function ReclamationsAdminPage() {
  const [reclamations, setReclamations] = useState<ReclamationAdmin[]>();
  const [comptes, setComptes] = useState<CompteAvecReclamations[]>();
  const [seuil, setSeuil] = useState(5);
  const [totalEnCours, setTotalEnCours] = useState(0);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');
  const [feedback, setFeedback] = useState('');
  const [action, setAction] = useState<string>();
  const [tentative, setTentative] = useState(0);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ currentPage: 1, lastPage: 1, total: 0 });
  const [filtreStatut, setFiltreStatut] = useState<FiltreStatut>('tous');
  const [filtreDecision, setFiltreDecision] = useState<FiltreDecision>('toutes');
  const [rechercheDossier, setRechercheDossier] = useState('');
  const [filtreCompte, setFiltreCompte] = useState<FiltreCompte>('tous');
  const [rechercheCompte, setRechercheCompte] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setChargement(true);
    setErreur('');
    Promise.all([
      listerReclamationsAdmin({
        page,
        statut: filtreStatut === 'tous' ? '' : filtreStatut,
        decision: filtreDecision === 'toutes' ? '' : filtreDecision,
        q: rechercheDossier,
      }, controller.signal),
      listerComptesAvecReclamations(controller.signal),
    ]).then(([resultat, compteurs]) => {
      if (controller.signal.aborted) return;
      setReclamations(resultat.data);
      setPagination({
        currentPage: resultat.current_page,
        lastPage: resultat.last_page,
        total: resultat.total,
      });
      if (page > resultat.last_page) setPage(resultat.last_page);
      setComptes(compteurs.comptes);
      setSeuil(compteurs.seuil_suspension);
      setTotalEnCours(compteurs.total_en_cours);
    }).catch(cause => {
      if (!controller.signal.aborted) setErreur(messageErreur(cause));
    }).finally(() => {
      if (!controller.signal.aborted) setChargement(false);
    });
    return () => controller.abort();
  }, [tentative, page, filtreStatut, filtreDecision, rechercheDossier]);

  async function traiter(item: ReclamationAdmin, decision: DecisionReclamation) {
    if (action) return;
    const texte = decision === 'acceptee'
      ? `Accepter ${item.reference} ? Cette décision comptera contre ${item.cible_surnom} et peut suspendre son compte.`
      : `Refuser ${item.reference} ? Le compte de ${item.cible_surnom} ne recevra pas de réclamation supplémentaire.`;
    if (!window.confirm(texte)) return;

    setAction(`reclamation-${item.id}`);
    setErreur('');
    setFeedback('');
    try {
      const resultat = await deciderReclamation(item.id, decision);
      setFeedback(resultat.statut_compte === 'suspendu'
        ? `${item.reference} traitée. Le compte ${item.cible_surnom} est suspendu.`
        : `${item.reference} traitée.`);
      setTentative(value => value + 1);
    } catch (cause) {
      setErreur(messageErreur(cause));
    } finally {
      setAction(undefined);
    }
  }

  async function reactiver(compte: CompteAvecReclamations) {
    if (action) return;
    setAction(`compte-${compte.compte_id}`);
    setErreur('');
    setFeedback('');
    try {
      await reactiverCompteAvecReclamations(compte.compte_id);
      setFeedback(`Le compte ${compte.surnom} a été réactivé.`);
      setTentative(value => value + 1);
    } catch (cause) {
      setErreur(messageErreur(cause));
    } finally {
      setAction(undefined);
    }
  }

  async function telecharger(item: ReclamationAdmin) {
    if (action) return;
    setAction(`piece-${item.id}`);
    setErreur('');
    try {
      await telechargerPieceJointe(item);
    } catch (cause) {
      setErreur(messageErreur(cause));
    } finally {
      setAction(undefined);
    }
  }

  const comptesSuspendus = comptes?.filter(compte => compte.statut_compte === 'suspendu').length ?? 0;
  const compteFiltre = rechercheCompte.trim().toLocaleLowerCase('fr');
  const comptesFiltres = (comptes ?? []).filter(compte => {
    const statutCorrespond = filtreCompte === 'tous' || compte.statut_compte === filtreCompte;
    const texte = [compte.surnom, compte.email, compte.ville, compte.dernier_motif ?? '']
      .join(' ').toLocaleLowerCase('fr');
    return statutCorrespond && (!compteFiltre || texte.includes(compteFiltre));
  });

  return (
    <div className="workspace-claims reclamations-page reclamations-page--partner reclamations-admin">
      <header className="reclamations-hero">
        <span className="reclamations-hero__badge" aria-hidden="true">
          <MessageSquareWarning size={28} strokeWidth={2} />
        </span>
        <div className="reclamations-hero__copy">
          <h1>Réclamations</h1>
          <p>Examinez les dossiers reçus et suivez les comptes concernés.</p>
        </div>
        <span className="reclamations-hero__art" aria-hidden="true">
          <Megaphone size={40} strokeWidth={1.8} />
        </span>
      </header>

      <div className="reclamations-admin__stats" aria-label="Résumé des réclamations">
        <article className="ws-panel reclamations-admin__stat">
          <strong>{chargement ? '—' : totalEnCours}</strong>
          <span>Réclamations à traiter</span>
        </article>
        <article className="ws-panel reclamations-admin__stat">
          <strong>{chargement ? '—' : comptesSuspendus}</strong>
          <span>Comptes suspendus</span>
        </article>
        <article className="ws-panel reclamations-admin__stat">
          <strong>{seuil}</strong>
          <span>Réclamations acceptées avant suspension</span>
        </article>
      </div>

      {feedback && <p className="k-admin-feedback" role="status">{feedback}</p>}
      {erreur && (
        <p className="k-admin-error" role="alert">
          {erreur}{' '}
          <button className="k-admin-button" type="button" onClick={() => setTentative(value => value + 1)}>
            Réessayer
          </button>
        </p>
      )}

      <section className="ws-panel reclamations-card reclamations-admin__section" aria-busy={chargement}>
        <div className="k-admin-panel-head">
          <h2>Comptes ayant reçu des réclamations acceptées</h2>
          <span>Suspension automatique à {seuil} réclamations acceptées</span>
        </div>
        <div className="reclamations-admin__filters reclamations-admin__filters--accounts"
          aria-label="Filtres des comptes">
          <label className="reclamations-status-filter">
            <span className="reclamations-status-filter__label">Statut du compte</span>
            <span className="reclamations-status-filter__control">
              <select value={filtreCompte} onChange={event => setFiltreCompte(event.currentTarget.value as FiltreCompte)}>
                <option value="tous">Tous les comptes</option>
                <option value="actif">Actifs</option>
                <option value="suspendu">Suspendus</option>
              </select>
            </span>
          </label>
          <label className="reclamations-status-filter reclamations-admin__search">
            <span className="reclamations-status-filter__label"><Search size={14} /> Rechercher un compte</span>
            <span className="reclamations-status-filter__control">
              <input value={rechercheCompte} onChange={event => setRechercheCompte(event.currentTarget.value)}
                placeholder="Nom, e-mail, ville…" />
            </span>
          </label>
        </div>
        {chargement ? <p role="status">Chargement des comptes…</p> : !erreur && (
          comptesFiltres.length ? (
            <div className="reclamations-admin__table-wrap">
              <table className="reclamations-admin__table">
                <thead>
                  <tr>
                    <th>Utilisateur</th>
                    <th>Rôle</th>
                    <th>Réclamations acceptées</th>
                    <th>Dernier motif accepté</th>
                    <th>En attente</th>
                    <th>Statut du compte</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {comptesFiltres.map(compte => (
                    <tr key={compte.compte_id}>
                      <td>
                        <strong>{compte.surnom}</strong>
                        <span>{compte.email} · {compte.ville}</span>
                      </td>
                      <td>{role(compte.role)}</td>
                      <td>
                        <span className={`reclamations-admin__compteur${compte.seuil_atteint ? ' is-seuil' : ''}`}>
                          {compte.nombre} / {seuil}
                          {compte.seuil_atteint && <ShieldAlert size={14} aria-label="Seuil atteint" />}
                        </span>
                      </td>
                      <td>{compte.dernier_motif || '—'}</td>
                      <td>{compte.en_cours}</td>
                      <td>
                        <span className="k-admin-status" data-statut={compte.statut_compte}>
                          {compte.statut_compte === 'suspendu' ? 'Suspendu' : 'Actif'}
                        </span>
                      </td>
                      <td>
                        {compte.statut_compte === 'suspendu' ? (
                          <button className="k-admin-button reclamations-admin__reactiver" type="button"
                            disabled={action !== undefined} onClick={() => void reactiver(compte)}>
                            <RefreshCw size={15} aria-hidden="true" />
                            {action === `compte-${compte.compte_id}` ? 'Réactivation…' : 'Réactiver'}
                          </button>
                        ) : <span className="reclamations-admin__aucune-action">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p>Aucun compte avec une réclamation acceptée ne correspond à ces filtres.</p>
        )}
      </section>

      <section className="ws-panel reclamations-card reclamations-admin__section" aria-busy={chargement}>
        <div className="k-admin-panel-head">
          <h2>Dossiers reçus</h2>
          {!chargement && !erreur && <span>{pagination.total} résultat(s)</span>}
        </div>
        <div className="reclamations-admin__filters" aria-label="Filtres des réclamations">
          <label className="reclamations-status-filter">
            <span className="reclamations-status-filter__label"><Filter size={14} /> Statut</span>
            <span className="reclamations-status-filter__control">
              <select value={filtreStatut} onChange={event => {
                setFiltreStatut(event.currentTarget.value as FiltreStatut);
                setPage(1);
              }}>
                <option value="tous">Tous les statuts</option>
                <option value="en_cours">À traiter</option>
                <option value="resolue">Traitées</option>
              </select>
            </span>
          </label>
          <label className="reclamations-status-filter">
            <span className="reclamations-status-filter__label">Décision</span>
            <span className="reclamations-status-filter__control">
              <select value={filtreDecision} onChange={event => {
                setFiltreDecision(event.currentTarget.value as FiltreDecision);
                setPage(1);
              }}>
                <option value="toutes">Toutes les décisions</option>
                <option value="acceptee">Acceptées</option>
                <option value="refusee">Refusées</option>
              </select>
            </span>
          </label>
          <label className="reclamations-status-filter reclamations-admin__search">
            <span className="reclamations-status-filter__label"><Search size={14} /> Rechercher</span>
            <span className="reclamations-status-filter__control">
              <input value={rechercheDossier} onChange={event => {
                setRechercheDossier(event.currentTarget.value);
                setPage(1);
              }}
                placeholder="Référence, nom, e-mail…" />
            </span>
          </label>
        </div>
        {chargement ? <p role="status">Chargement des réclamations…</p> : !erreur && (
          reclamations?.length ? (
            <ul className="reclamations-admin__liste">
              {reclamations.map(item => (
                <li className="reclamations-admin__dossier" key={item.id}>
                  <div className="reclamations-admin__dossier-entete">
                    <div>
                      <p className="reclamations-admin__reference">{item.reference} · {item.reservation_reference}</p>
                      <h3>{item.sujet}</h3>
                    </div>
                    <div className="reclamations-admin__badges">
                      <span className="k-admin-status" data-statut={item.statut}>
                        {item.statut === 'en_cours' ? 'À traiter' : 'Traitée'}
                      </span>
                      {item.decision && (
                        <span className="k-admin-status" data-statut={item.decision}>
                          {item.decision === 'acceptee' ? 'Acceptée · compte +1' : 'Refusée · compte inchangé'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="reclamations-admin__meta">
                    <p><strong>Motif</strong>{item.type_libelle}</p>
                    <p><strong>Objet</strong>{item.objet_nom}</p>
                    <p><strong>Réclamant</strong>{item.auteur_surnom} · {item.auteur_email}</p>
                    <p><strong>Compte concerné</strong>{item.cible_surnom} · {role(item.cible_role)}</p>
                    <p><strong>Déposée le</strong>{date(item.created_at)}</p>
                  </div>

                  <p className="reclamations-admin__description">{item.description}</p>
                  {item.a_piece_jointe && (
                    <button className="k-admin-button" type="button"
                      disabled={action !== undefined} onClick={() => void telecharger(item)}>
                      <Download size={16} aria-hidden="true" />
                      {action === `piece-${item.id}` ? 'Téléchargement…' : 'Télécharger la preuve'}
                    </button>
                  )}

                  {item.statut === 'en_cours' && (
                    <div className="reclamations-admin__actions">
                      <button className="k-admin-button reclamations-admin__accepter" type="button"
                        disabled={action !== undefined} onClick={() => void traiter(item, 'acceptee')}>
                        <Check size={16} aria-hidden="true" />
                        {action === `reclamation-${item.id}` ? 'Traitement…' : 'Accepter · compte +1'}
                      </button>
                      <button className="k-admin-button reclamations-admin__refuser" type="button"
                        disabled={action !== undefined} onClick={() => void traiter(item, 'refusee')}>
                        <X size={16} aria-hidden="true" />
                        Refuser
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : <p>Aucune réclamation ne correspond à ces filtres.</p>
        )}
        {!chargement && !erreur && pagination.total > 0 && (
          <nav className="reclamations-admin__pagination" aria-label="Pagination des réclamations">
            <span>
              Page {pagination.currentPage} sur {pagination.lastPage} · {pagination.total} dossier(s)
            </span>
            <div>
              <button className="k-admin-button" type="button" disabled={chargement || page <= 1}
                onClick={() => setPage(current => Math.max(1, current - 1))}>
                Précédent
              </button>
              <button className="k-admin-button" type="button"
                disabled={chargement || page >= pagination.lastPage}
                onClick={() => setPage(current => Math.min(pagination.lastPage, current + 1))}>
                Suivant
              </button>
            </div>
          </nav>
        )}
      </section>

    </div>
  );
}
