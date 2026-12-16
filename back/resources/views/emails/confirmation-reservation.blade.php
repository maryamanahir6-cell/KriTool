<p>Bonjour {{ $prenom }},</p>
@if ($pourPartenaire)
    <p>Vous avez confirmé la réservation de {{ $reservation->equipement }}.</p>
@else
    <p>Votre réservation de {{ $reservation->equipement }} a été acceptée.</p>
@endif
<ul>
    <li>Référence : RES-{{ $reservation->id }}</li>
    <li>Dates : du {{ $reservation->date_debut }} au {{ $reservation->date_fin }}</li>
    <li>Location : {{ number_format($reservation->prix_total, 2, ',', ' ') }} MAD</li>
    <li>Livraison : {{ number_format($reservation->frais_livraison, 2, ',', ' ') }} MAD</li>
    <li>Total de la réservation : {{ number_format($reservation->prix_total + $reservation->frais_livraison, 2, ',', ' ') }} MAD</li>
    <li>Caution : {{ number_format($reservation->caution_montant, 2, ',', ' ') }} MAD</li>
    <li>Mode de paiement : {{ $enMainPropre ? 'En main propre' : 'En ligne' }}</li>
</ul>

<h2>Coordonnées {{ $pourPartenaire ? 'du client' : 'du partenaire' }}</h2>
<ul>
    <li>Nom : {{ $coordonnees['nom'] }}</li>
    <li>E-mail : {{ $coordonnees['email'] }}</li>
    @if ($coordonnees['adresse'])
        <li>{{ $coordonnees['libelle_adresse'] }} : {{ $coordonnees['adresse'] }}</li>
    @endif
    @if ($coordonnees['telephone'])
        <li>Téléphone : {{ $coordonnees['telephone'] }}</li>
    @endif
</ul>
@if ($enMainPropre)
    <p>Contactez votre {{ $pourPartenaire ? 'client' : 'partenaire' }} pour convenir du paiement en main propre.</p>
@endif
<p><a href="{{ $lien }}">{{ $pourPartenaire || $enMainPropre ? 'Voir la réservation' : 'Payer ma réservation' }}</a></p>
