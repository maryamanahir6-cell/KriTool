import { Link } from "react-router-dom";
import PromoStory from "../components/PromoStory";
import styles from "./FaqPage.module.css";
import "./BecomePartnerPage.css";

const questions = [
  {
    question: "Comment trouver le bon outil ?",
    answer: (
      <>
        Dans <Link to="/explorer">Explorer</Link>, filtrez par ville, catégorie
        et prix. La carte vous montre les outils près de chez vous. Vous pouvez
        aussi parcourir les <Link to="/categories">catégories</Link> si vous ne
        savez pas encore quoi chercher.
      </>
    ),
  },
  {
    question: "Comment réserver ?",
    answer: (
      <>
        Trois gestes : ouvrez l’annonce, choisissez vos dates et envoyez votre
        demande. Le partenaire la confirme, et vous suivez tout depuis votre{" "}
        <Link to="/dashboard/overview">espace client</Link>. Le prix affiché au
        moment de la demande est celui que vous payez : il ne change plus.
      </>
    ),
  },
  {
    question: "Combien ça coûte ?",
    answer:
      "Le prix par jour de l’annonce, plus les frais de livraison si vous la choisissez, plus une caution. Le récapitulatif complet s’affiche avant l’envoi de votre demande : aucune surprise.",
  },
  {
    question: "Vous faites confiance à un partenaire ?",
    answer:
      "Sur sa fiche, cliquez sur « S’abonner » pour être averti de ses nouvelles annonces.",
  },
  {
    question: "Comment récupérer et rendre le matériel ?",
    answer: (
      <>
        Lors de la demande, choisissez de retirer l’outil chez le partenaire ou
        de vous le faire livrer. Les frais de livraison sont affichés avant
        validation. Votre{" "}
        <Link to="/dashboard/overview">calendrier des retours</Link> vous
        rappelle quand rendre chaque objet.
      </>
    ),
  },
  {
    question: "Comment puis-je payer ?",
    answer: "Vous choisissez : en ligne ou en espèces.",
  },
  {
    question: "Puis-je annuler ?",
    answer: "Oui, jusqu’à 24 h avant la confirmation du partenaire.",
  },
  {
    question: "Et la caution ?",
    answer:
      "Son montant est indiqué sur l’annonce et ajouté au total. Elle vous est restituée après le retour et la vérification du matériel. Un conseil : prenez des photos de l’état de l’objet avant et après usage, c’est votre meilleure preuve.",
  },
  {
    question: "Un problème pendant la location ?",
    answer: (
      <>
        Envoyez une <Link to="/dashboard/claims">réclamation</Link> depuis votre
        espace client, avec des photos à l’appui. Après la location, laissez un{" "}
        <Link to="/dashboard/reviews">avis</Link> : il aide les prochains
        clients à choisir.
      </>
    ),
  },
  {
    question: "Où suivre mes demandes ?",
    answer: (
      <>
        Dans votre <Link to="/dashboard/overview">espace client</Link> : statut,
        paiement et dates de retour, tout au même endroit.
      </>
    ),
  },
];

export default function FaqPage() {
  return (
    <main className={`kt-section kt-container ${styles.page}`}>
      <section className={styles.content} aria-labelledby="faq-title">
        <header className={styles.intro}>
          <p className={styles.eyebrow}>QUESTIONS FRÉQUENTES</p>
          <h1 id="faq-title">
            Besoin d’un outil ? Louez-le, ne l’achetez pas.
          </h1>
          <p>
            Acheter une perceuse qui sert deux fois par an coûte cher. Voici
            tout ce qu’il faut savoir pour louer en quelques minutes.
          </p>
          <div className={styles.actions}>
            <Link className="kt-button kt-button-orange" to="/explorer">
              Trouver un outil près de chez vous
            </Link>
          </div>
        </header>

        <section className={styles.whyRent} aria-labelledby="why-rent-title">
          <h2 id="why-rent-title">Pourquoi louer ?</h2>
          <ul>
            <li>
              <strong>Vous payez l’usage, pas l’objet.</strong> Pas besoin
              d’acheter un outil pour un seul chantier.
            </li>
            <li>
              <strong>C’est près de chez vous.</strong> Des équipements dans
              votre ville, avec livraison possible.
            </li>
          </ul>
        </section>

        <section
          className={styles.questionSection}
          aria-labelledby="questions-title"
        >
          <h2 id="questions-title">Questions et réponses</h2>
          <div className={styles.questions}>
            {questions.map(({ question, answer }) => (
              <details className={styles.question} key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </section>

      <PromoStory audience="booking" />
    </main>
  );
}
