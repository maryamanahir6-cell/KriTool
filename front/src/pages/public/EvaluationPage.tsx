import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import FormulaireEvaluation from "../../features/evaluations/FormulaireEvaluation";
import {
  chargerEvaluation,
  envoyerEvaluation,
} from "../../features/evaluations/evaluations.api";
import type {
  EvaluationForm as EvaluationFormData,
  EvaluationSubmission,
} from "../../features/evaluations/evaluations.types";
import "./EvaluationPage.css";

export default function EvaluationPage() {
  const { token = "" } = useParams();
  const [evaluation, setEvaluation] = useState<EvaluationFormData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setEvaluation(null);
    setSent(false);
    setLoading(true);
    setError("");

    chargerEvaluation(token, controller.signal)
      .then((result) => {
        setEvaluation(result);
        setSent(result.state === "submitted");
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Le formulaire n’a pas pu être chargé.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [token]);

  async function soumettre(values: EvaluationSubmission) {
    setSubmitting(true);
    setError("");

    try {
      await envoyerEvaluation(token, values);
      setSent(true);
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : "L’évaluation n’a pas pu être envoyée.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="evaluation-page" id="kt-main">
      <div className="evaluation-card">
        <a className="evaluation-brand" href="/">
          KriTool
        </a>
        {loading ? (
          <p className="evaluation-state" role="status">
            Chargement du formulaire…
          </p>
        ) : error && !evaluation ? (
          <div className="evaluation-alert" role="alert">
            {error}
          </div>
        ) : sent ? (
          <div className="evaluation-success" role="status">
            <h1>Merci pour votre retour !</h1>
            <p>
              Votre évaluation est bien enregistrée.{" "}
              {evaluation?.type === "client_vers_partenaire"
                ? "Votre avis pourra aider les futurs locataires en enrichissant la fiche de l’objet et son annonce."
                : "Merci d’avoir pris le temps de partager votre expérience."}
            </p>
          </div>
        ) : evaluation ? (
          <>
            <p className="evaluation-eyebrow">Votre location est terminée</p>
            <h1>Partagez votre expérience</h1>
            <p className="evaluation-intro">
              Évaluez votre location de <strong>{evaluation.objet}</strong>
              {evaluation.type === "client_vers_partenaire"
                ? ` (${evaluation.categorie})`
                : ""}
              .{" "}
              {evaluation.type === "client_vers_partenaire"
                ? "Votre avis pourra aider les futurs locataires et être présenté sur la fiche de l’objet ainsi que dans son annonce."
                : "Votre retour aidera à mieux comprendre l’expérience de location."}
            </p>
            {error && (
              <div className="evaluation-alert" role="alert">
                {error}
              </div>
            )}
            <FormulaireEvaluation
              evaluation={evaluation}
              submitting={submitting}
              onSubmit={soumettre}
            />
          </>
        ) : null}
      </div>
    </main>
  );
}
