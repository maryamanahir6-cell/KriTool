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
//import AuthLayout from './components/auth/AuthLayout';
import Connexion from './components/auth/Connexion';
import Inscription from './components/auth/Inscription';
import VerificationEmail from './components/auth/VerificationEmail';
import MotDePasseOublie from './components/auth/MotDePasseOublie';

const AUTH_PATHS = new Set([
    '/connexion', '/inscription', '/mot-de-passe-oublie', '/verification-email',
]);

function Pages() {
    const navigate = useNavigate();
    const authOpen = AUTH_PATHS.has(location.pathname.replace(/\/+$/, '').toLowerCase());
    const background = authOpen ? (location.state?.authBackground ?? '/') : location;
    const email = location.state?.email;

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
                        onVerification={(donnees) =>
                            navigate('/verification-email', {
                                state: { email: donnees.email },
                            })
                        }
                    />
                }
            />

    const closeAuth = () => {
        navigate(background, {
            replace: true,
            state: background.state,
            preventScrollReset: true,
        });
    };

    return (
        <>
            <Routes location={background}>
                <Route element={<Layout />}>
                    <Route index element={<Home />} />
                    <Route path="*" element={null} />
                </Route>
            </Routes>

            {authOpen && (
                <Routes>
                    <Route element={<AuthLayout onClose={closeAuth} />}>
                        <Route
                            path="/connexion"
                            element={
                                <Connexion
                                    onInscription={() => openAuth('/inscription')}
                                    onMotDePasseOublie={() => openAuth('/mot-de-passe-oublie')}
                                />
                            }
                        />
                        <Route
                            path="/inscription"
                            element={
                                <Inscription
                                    onConnexion={() => openAuth('/connexion')}
                                    onVerification={({ email: registeredEmail }) =>
                                        openAuth('/verification-email', { email: registeredEmail })}
                                />
                            }
                        />
                        <Route
                            path="/mot-de-passe-oublie"
                            element={
                                <MotDePasseOublie onConnexion={() => openAuth('/connexion')} />
                            }
                        />
                        <Route
                            path="/verification-email"
                            element={email ? (
                                <VerificationEmail
                                    email={email}
                                    onConnexion={() => openAuth('/connexion')}
                                />
                            ) : (
                                <Navigate
                                    to="/connexion"
                                    replace
                                    state={{ authBackground: background }}
                                />
                            )}
                        />
                    </Route>
                </Routes>
            )}
        </>
    );
}

export default function App() {
    return (
        <BrowserRouter>
            <Pages />
        </BrowserRouter>
    );
}
