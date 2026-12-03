import { Link, Route, Routes } from "react-router-dom";

function NotFound() {
  return (
    <main>
      <h1>Page introuvable</h1>
      <p>L’adresse demandée ne correspond à aucune page.</p>
      <Link to="/dashboard">Accéder au tableau de bord</Link>
    </main>
  );
}

export default function NotFoundRoutes({ location }) {
  return (
    <Routes location={location}>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
