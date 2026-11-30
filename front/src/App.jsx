
import { useState } from 'react';
import Connexion from './pages/Connexion';
import Inscription from './pages/Inscription';
import MotDePasseOublie from './pages/MotDePasseOublie';
import VerificationEmail from './pages/VerificationEmail';

function App() {
    const [page, setPage] = useState('connexion');
    const [donneesInscription, setDonneesInscription] = useState(null);

    return (
        <>
            {page === 'connexion' && (
                <Connexion
                    onInscription={() => setPage('inscription')}
                    onMotDePasseOublie={() => setPage('mot-de-passe')}
                />
            )}

            {page === 'inscription' && (
                <Inscription
                    onConnexion={() => setPage('connexion')}
                    onVerification={(donnees) => {
                        setDonneesInscription(donnees);
                        setPage('verification');
                    }}
                />
            )}

            {page === 'mot-de-passe' && (
                <MotDePasseOublie
                    onConnexion={() => setPage('connexion')}
                />
            )}

            {page === 'verification' && (
              <VerificationEmail
                  email={donneesInscription?.email}
                  onConnexion={() => setPage('connexion')}
              />
            )}
        </>
    );
}

export default App;
