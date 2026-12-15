<p>Bonjour {{ $reservation->prenom }},</p>
<p>Votre réservation de {{ $reservation->equipement }} a été acceptée.</p>
<ul>
    <li>Référence : RES-{{ $reservation->id }}</li>
    <li>Dates : du {{ $reservation->date_debut }} au {{ $reservation->date_fin }}</li>
    <li>Location : {{ number_format($reservation->prix_total, 2, ',', ' ') }} MAD</li>
    <li>Livraison : {{ number_format($reservation->frais_livraison, 2, ',', ' ') }} MAD</li>
    <li>Total à payer : {{ number_format($reservation->prix_total + $reservation->frais_livraison, 2, ',', ' ') }} MAD</li>
    <li>Caution : {{ number_format($reservation->caution_montant, 2, ',', ' ') }} MAD</li>
</ul>
<p><a href="{{ $lien }}">Payer ma réservation</a></p>
