import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
    useLocation,
    useNavigate,
} from 'react-router-dom';

import Layout from './components/layout/Layout';
import Home from './pages/Home';
import Connexion from './components/auth/Connexion';
import Inscription from './components/auth/Inscription';
import VerificationEmail from './components/auth/VerificationEmail';
import MotDePasseOublie from './components/auth/MotDePasseOublie';
function Pages() {
    const navigate = useNavigate();
    const { state } = useLocation();

    return (
        <Routes>
            <Route element={<Layout />}>
                <Route index element={<Home />} />
            </Route>

            <Route
                path="/connexion"
                element={
                    <Connexion
                        onInscription={() => navigate('/inscription')}
                        onMotDePasseOublie={() => navigate('/mot-de-passe-oublie')}
                    />
                }
            />

            <Route
                path="/inscription"
                element={
                    <Inscription
                        onConnexion={() => navigate('/connexion')}
                        onVerification={(donnees) =>
                            navigate('/verification-email', {
                                state: { email: donnees.email },
                            })
                        }
                    />
                }
            />

            <Route
                path="/mot-de-passe-oublie"
                element={
                    <MotDePasseOublie
                        onConnexion={() => navigate('/connexion')}
                    />
                }
            />

            <Route
                path="/verification-email"
                element={
                    state?.email ? (
                        <VerificationEmail
                            email={state.email}
                            onConnexion={() => navigate('/connexion')}
                        />
                    ) : (
                        <Navigate to="/connexion" replace />
                    )
                }
            />
        </Routes>
    );
}

export default function App() {
    return (
        <BrowserRouter>
            <Pages />
        </BrowserRouter>
    );
}