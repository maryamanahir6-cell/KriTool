import { dossiers } from '../../features/administration/admin.demo';

export default function ReclamationsAdminPage() {
  return (
    <>
      <header className="k-admin-heading">
        <h1>Réclamations</h1>
        <p>Données de démonstration.</p>
      </header>

      <section className="k-admin-panel">
        <h2>Dossiers et suivi</h2>

        <ul className="k-admin-list">
          {dossiers.map((dossier) => (
            <li key={dossier.id}>
              <details>
                <summary>
                  <strong>{dossier.id} · {dossier.motif}</strong>{' '}
                  <span className="k-admin-status">{dossier.etat}</span>
                </summary>

                <ol>
                  {dossier.suivi.map((etape) => (
                    <li key={etape}>{etape}</li>
                  ))}
                </ol>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}