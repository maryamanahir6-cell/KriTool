import { useRef, useState } from "react";

export const demoKey = "kritool-workspace-demo-v1";

const sampleData = {
  listings: [
    { id: "l-1", name: "Perceuse-visseuse Bosch", category: "Bricolage", city: "Tétouan", price: 80, caution: 300, archived: false, image: "drill" },
    { id: "l-2", name: "Scie circulaire Makita", category: "Bricolage", city: "Tanger", price: 95, caution: 350, archived: false, image: "saw" },
    { id: "l-3", name: "Ponceuse orbitale", category: "Bricolage", city: "Tétouan", price: 65, caution: 250, archived: true, image: "sander" },
  ],
  rentals: [
    { id: "1042", listing: "l-1", renter: "Salma E.", owner: "Atelier du Nord", period: "12–14 décembre", status: "En attente", deposit: "À remettre" },
    { id: "1043", listing: "l-2", renter: "Salma E.", owner: "Atelier du Nord", period: "7–10 décembre", status: "En cours", deposit: "Remise" },
    { id: "1040", listing: "l-3", renter: "Salma E.", owner: "Atelier du Nord", period: "1–3 décembre", status: "Terminée", deposit: "Restituée" },
  ],
  favorites: ["l-1", "l-2"],
  messages: [{ id: "m-1", role: "partner", text: "Bonjour, le matériel est prêt. On peut convenir d’une heure de retrait.", time: "09:30" }],
  reviews: [],
  claims: [],
  profiles: {},
  demandesPremium: /** @type {Record<number, { semaines: 1 | 2 | 4, prix: number } | undefined>} */ ({}),
};

function readSnapshot(fallback = sampleData) {
  try {
    const stored = JSON.parse(localStorage.getItem(demoKey));
    return stored ? { ...sampleData, ...stored } : fallback;
  } catch {
    return fallback;
  }
}

export function useWorkspaceDemo() {
  const [snapshot, setSnapshot] = useState(() => readSnapshot());
  const current = useRef(snapshot);

  /** @param {(data: typeof sampleData) => typeof sampleData} transform */
  function update(transform) {
    const next = transform(readSnapshot(current.current));
    current.current = next;

    try {
      localStorage.setItem(demoKey, JSON.stringify(next));
    } catch {
      // L’onglet reste utilisable si le stockage local est indisponible.
    }

    setSnapshot(next);
  }

  function publishDemo(fields) {
    const listing = {
      id: crypto.randomUUID(),
      name: fields.nom,
      category: fields.categorie,
      city: fields.ville,
      price: Number(fields.prix),
      caution: Number(fields.caution),
      archived: false,
      image: "drill",
    };

    update((data) => ({ ...data, listings: [...data.listings, listing] }));

    return { annonce_id: listing.id.slice(0, 6).toUpperCase() };
  }

  return { snapshot, update, publishDemo };
}