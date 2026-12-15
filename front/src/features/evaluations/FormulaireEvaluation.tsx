import { useState, type FormEvent } from "react";
import { Star } from "lucide-react";
import type {
  EvaluationForm,
  EvaluationSubmission,
} from "./evaluations.types";

interface FormulaireEvaluationProps {
  evaluation: EvaluationForm;
  submitting: boolean;
  onSubmit: (values: EvaluationSubmission) => Promise<void>;
}

function NoteEtoiles({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <fieldset className="evaluation-stars">
      <legend>{label}</legend>
      <div>
        {[1, 2, 3, 4, 5].map((note) => (
          <label key={note} className={note <= value ? "is-selected" : ""}>
            <input
              type="radio"
              name={name}
              value={note}
              checked={value === note}
              onChange={() => onChange(note)}
              required
            />
            <Star size={24} aria-hidden="true" />
            <span className="evaluation-sr-only">{note} sur 5</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function FormulaireEvaluation({
  evaluation,
  submitting,
  onSubmit,
}: FormulaireEvaluationProps) {
  const [noteObjet, setNoteObjet] = useState(0);
  const [notePersonne, setNotePersonne] = useState(0);
  const [commentaireObjet, setCommentaireObjet] = useState("");
  const [commentairePersonne, setCommentairePersonne] = useState("");
  const [reponses, setReponses] = useState<Record<string, string>>({});
  const isClient = evaluation.type === "client_vers_partenaire";

  async function soumettre(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    await onSubmit({
      ...(isClient ? { note_objet: noteObjet } : {}),
      note_personne: notePersonne,
      ...(isClient ? { commentaire_objet: commentaireObjet.trim() } : {}),
      commentaire_personne: commentairePersonne.trim(),
      reponses,
    });
  }

  return (
    <form className="evaluation-form" onSubmit={soumettre}>
      <section className="evaluation-section">
        <h2>Votre expérience</h2>
        {isClient && (
          <NoteEtoiles
            name="note_objet"
            label={`Comment évaluez-vous l’objet « ${evaluation.objet} » ?`}
            value={noteObjet}
            onChange={setNoteObjet}
          />
        )}
        <NoteEtoiles
          name="note_personne"
          label={
            isClient
              ? "Comment évaluez-vous le partenaire ?"
              : "Comment évaluez-vous le client ?"
          }
          value={notePersonne}
          onChange={setNotePersonne}
        />
      </section>

      <section className="evaluation-section">
        <h2>Quelques précisions</h2>
        {evaluation.criteres.map((critere) => (
          <label className="evaluation-field" key={critere.code}>
            <span>{critere.label}</span>
            <select
              value={reponses[critere.code] ?? ""}
              onChange={(event) =>
                setReponses((current) => ({
                  ...current,
                  [critere.code]: event.target.value,
                }))
              }
              required
            >
              <option value="">Choisissez une réponse</option>
              {critere.options.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </section>

      <section className="evaluation-section">
        <h2>Votre commentaire</h2>
        {isClient && (
          <label className="evaluation-field">
            <span>Un commentaire sur l’objet</span>
            <textarea
              value={commentaireObjet}
              onChange={(event) => setCommentaireObjet(event.target.value)}
              maxLength={2000}
              rows={4}
              required
            />
          </label>
        )}
        <label className="evaluation-field">
          <span>
            {isClient
              ? "Un commentaire sur le partenaire"
              : "Un commentaire sur le client"}
          </span>
          <textarea
            value={commentairePersonne}
            onChange={(event) => setCommentairePersonne(event.target.value)}
            maxLength={2000}
            rows={4}
            required
          />
        </label>
      </section>

      <button className="evaluation-submit" type="submit" disabled={submitting}>
        {submitting ? "Envoi en cours…" : "Envoyer mon évaluation"}
      </button>
    </form>
  );
}