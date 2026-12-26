# Accueil du parent et fiche de l'enfant

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** Un parent, le soir, sur son téléphone. Il veut d'abord des nouvelles de son enfant, ensuite
savoir s'il doit faire quelque chose.

## Aujourd'hui

- Mobile (`parent-dashboard.tsx`) : le premier bloc est « Reste à payer 597,000 TND », avec une bande dorée,
  « 1 facture en retard » en rouge et « Voir les factures » en corail : trois couleurs chaudes qu'on ne
  distingue pas.
- Puis deux chiffres (« Présence : Présent » en Fraunces de 30 px, « Activités du jour : 1 »), puis le
  journal en tableau, puis une grille de 12 à 15 raccourcis.
- Site : « Mes enfants : 2 », « Nouvelles notes : 6 », « Reste à payer » : des chiffres sans nouvelle.

## Disposition

1. **Titre** « Bonjour, Fatma ». S'il y a plusieurs enfants : un choix d'enfant en segments, avec la photo ;
   il reste en haut quand on défile.
2. **Le fil du jour** de l'enfant choisi (`MASTER.md` § 7.4) : c'est le cœur de l'écran. Dans une école
   primaire sans journal, le fil montre présence, devoirs pour demain et dernières notes.
3. **À faire** : seulement s'il y a quelque chose. Une ligne par sujet, avec son bouton : facture à régler
   (« Voir la facture »), mot à signer, rendez-vous à confirmer. Une facture en retard est « demande une
   action » ; une facture à venir est « prévu ».
4. **Annonces** : les deux dernières.
5. **Tout le reste** : une liste de liens (emploi du temps, cantine, santé, transport…), pas une grille de
   quinze vignettes de couleur.

Sur un ordinateur : à gauche les nouvelles de l'enfant (deux tiers), à droite « À faire » et les annonces.
Sur un téléphone, l'ordre reste celui-ci.

L'argent n'ouvre plus l'écran : il arrive après les nouvelles, sauf retard.

**Fiche de l'enfant (`/children/[id]`, onglet « Mon enfant »).** Photo, prénom en titre, classe. Onglets :
Journée, Présences, Notes, Santé. La santé montre en premier les allergies, en « demande une action ».

## Statuts et mots

« Vous », mots simples. « Adam a mangé la moitié de son repas », pas « Repas : La moitié ».
On ne dit jamais « élève » à un parent de jardin d'enfants : « votre enfant », ou son prénom.

## États

- Journal pas encore écrit : « Le journal d'aujourd'hui n'est pas encore écrit. L'équipe le remplit en fin
  de journée. » avec l'illustration `journal-en-attente`. Ce n'est pas une erreur.
- Enfant absent : le fil s'ouvre sur « Absent aujourd'hui » et propose « Prévenir l'école ».
- Chargement : squelette en forme de fil (cinq stations).
- Aucun enfant rattaché : « Votre compte n'est encore relié à aucun enfant. Écrivez à l'école. »

## Mouvement

Changement d'enfant : fondu de 180 ms du fil, vibration « sélection ». Tirer pour rafraîchir.

## C'est fini quand

- [ ] La première chose lue est une nouvelle de l'enfant, pas un montant.
- [ ] Aucun texte sous 14 px ; chaque ligne pressable fait 64 px.
- [ ] Aucun emoji : l'humeur est une icône et un mot.
- [ ] Avec deux enfants, on passe de l'un à l'autre sans quitter l'écran.
