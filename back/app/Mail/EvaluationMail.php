<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class EvaluationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $objet,
        public string $evaluationUrl,
        public ?int $reminderDay = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->reminderDay === null
                ? 'Votre formulaire d’évaluation est disponible'
                : 'Rappel : votre évaluation est en attente',
        );
    }

    public function content(): Content
    {
        return new Content(
            text: 'emails.evaluation',
            with: [
                'objet' => $this->objet,
                'evaluationUrl' => $this->evaluationUrl,
                'reminderDay' => $this->reminderDay,
            ],
        );
    }
}
