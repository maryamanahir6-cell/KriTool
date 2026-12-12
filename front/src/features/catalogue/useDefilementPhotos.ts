import { useEffect, useState } from "react";

export function useDefilementPhotos(nombrePhotos: number, annonceId?: number) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
    if (nombrePhotos < 2) return undefined;

    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % nombrePhotos);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [annonceId, nombrePhotos]);

  return [index, setIndex] as const;
}
