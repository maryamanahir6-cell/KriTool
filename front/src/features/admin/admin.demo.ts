export const dossiers = [
  { id: 'DEMO-01', motif: 'Matériel rendu incomplet', etat: 'En cours',
    suivi: ['Dossier reçu', 'Le partenaire a transmis des photos du matériel.'] },
  { id: 'DEMO-02', motif: 'Désaccord sur la date de retour', etat: 'Résolue',
    suivi: ['Dossier reçu', 'Le client et le partenaire ont confirmé le retour.'] },
];

export const forfaits = [
  { annonce: 'Perceuse Bosch', duree: '2 semaines', montant: 200 },
  { annonce: 'Ponceuse orbitale', duree: '1 semaine', montant: 90 },
];

export const commissions = [
  { reference: 'RES-DEMO-01', location: 500, reglee: true },
  { reference: 'RES-DEMO-02', location: 300, reglee: false },
];

export const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });
export const taux = 0.06;
export const revenus = forfaits.reduce((total, item) => total + item.montant, 0)
  + commissions.reduce((total, item) => total + (item.reglee ? item.location * taux : 0), 0);
