const cleStockage = 'kritool.alertes.objets';

function lireIds(): number[] {
  try {
    const valeur = JSON.parse(localStorage.getItem(cleStockage) ?? '[]');
    return Array.isArray(valeur)
      ? valeur.filter((id): id is number => typeof id === 'number')
      : [];
  } catch {
    return [];
  }
}

function enregistrerIds(ids: number[]) {
  localStorage.setItem(cleStockage, JSON.stringify(ids));
}

export async function verifierAbonnementObjet(annonceId: number) {
  return lireIds().includes(annonceId);
}

export async function activerAbonnementObjet(annonceId: number) {
  const ids = lireIds();
  if (!ids.includes(annonceId)) enregistrerIds([...ids, annonceId]);
}

export async function desactiverAbonnementObjet(annonceId: number) {
  enregistrerIds(lireIds().filter((id) => id !== annonceId));
}