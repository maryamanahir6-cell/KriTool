export interface EvaluationOption {
  code: string;
  label: string;
}

export interface EvaluationCriterion {
  code: string;
  label: string;
  options: EvaluationOption[];
}

export type EvaluationType =
  | "client_vers_partenaire"
  | "partenaire_vers_client";

export interface EvaluationForm {
  state: "open" | "submitted";
  type: EvaluationType;
  objet: string;
  categorie: string;
  criteres: EvaluationCriterion[];
}

export interface EvaluationSubmission {
  note_objet?: number;
  note_personne: number;
  commentaire_objet?: string;
  commentaire_personne: string;
  reponses: Record<string, string>;
}