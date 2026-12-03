import { Route, Routes } from "react-router-dom";

function PartnerPlaceholder() {
  return (
    <main>
      <h1>Espace partenaire</h1>
      <p>Cette partie sera disponible prochainement.</p>
    </main>
  );
}

export default function PartnerRoutes({ location }) {
  return (
    <Routes location={location}>
      <Route path="/partner/*" element={<PartnerPlaceholder />} />
    </Routes>
  );
}
