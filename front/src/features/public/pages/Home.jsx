import { useEffect, useState } from "react";
import Hero from "../components/Hero";
import EquipmentCategories from "../../catalogue/components/EquipmentCategories";
import CarteAnnonceDetail from "../../catalogue/CarteAnnonceDetail";
import { rechercherAnnonces } from "../../catalogue/useRechercheAnnonces";

function AnnoncesPremium() {
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [erreur, setErreur] = useState(false);
  const [essai, setEssai] = useState(0);
  const chargement = !erreur && pagination?.current_page !== page;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ premium: "1", par_page: "8", page: String(page) });
    rechercherAnnonces(params, controller.signal)
      .then(resultat => {
        if (!controller.signal.aborted) setPagination(resultat);
      })
      .catch(() => {
        if (!controller.signal.aborted) setErreur(true);
      });
    return () => controller.abort();
  }, [page, essai]);

  const annonces = pagination?.data.filter(annonce => Number(annonce.premium) === 1) ?? [];

  return (
    <section className="kt-section kt-container kt-home-premium" aria-labelledby="annonces-premium">
      <div className="kt-section-heading">
        <h2 id="annonces-premium">Annonces premium</h2>
      </div>
      {erreur ? (
        <div>
          <p role="alert">Impossible de charger les annonces premium.</p>
          <button className="kt-button" type="button" onClick={() => {
            setErreur(false);
            setEssai(valeur => valeur + 1);
          }}>Réessayer</button>
        </div>
      ) : chargement && !pagination ? (
        <p role="status">Chargement des annonces premium…</p>
      ) : (
        <div aria-busy={chargement}>
          {annonces.length > 0 ? (
            <div className="kt-home-premium__grille">
              {annonces.map(annonce => <CarteAnnonceDetail key={annonce.annonce_id} annonce={annonce} />)}
            </div>
          ) : <p>Aucune annonce premium disponible pour le moment.</p>}
          {pagination?.last_page > 1 && (
            <nav className="kt-home-premium__pagination" aria-label="Pages des annonces premium">
              <button className="kt-button" type="button" disabled={chargement || page <= 1}
                onClick={() => setPage(page - 1)}>Précédent</button>
              <span>Page {pagination.current_page} sur {pagination.last_page}</span>
              <button className="kt-button" type="button" disabled={chargement || page >= pagination.last_page}
                onClick={() => setPage(page + 1)}>Suivant</button>
            </nav>
          )}
        </div>
      )}
    </section>
  );
}

export default function Home() {
  return (
    <div className="kt-home-page">
      <Hero />
      <EquipmentCategories />
      <AnnoncesPremium />
    </div>
  );
}
