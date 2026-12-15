@if ($reminderDay === null)
Votre location de « {{ $objet }} » est terminée. Vous pouvez maintenant évaluer votre expérience :
@else
Rappel J+{{ $reminderDay }} : votre évaluation de la location de « {{ $objet }} » n’a pas encore été envoyée.
@endif

Le formulaire prend quelques minutes :
{{ $evaluationUrl }}

Merci de contribuer à la confiance entre les membres de KriTool.
