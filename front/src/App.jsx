import { useState } from 'react';
import Connexion from './pages/Connexion';
import Inscription from './pages/Inscription';
import MotDePasseOublie from './pages/MotDePasseOublie';
import VerificationEmail from './pages/VerificationEmail';

import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/layout/Layout";
import Home from "./pages/Home";

export default function App() {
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
            {/*<BrowserRouter>
              <Routes>
                {/* tout les pages qu'on veut afficher */}
                <Route element={<Layout></Layout>}>
                  <Route path="/" element={<Home></Home>}></Route>
                </Route>
              </Routes>
            </BrowserRouter>*/}
        </>
    );
}
