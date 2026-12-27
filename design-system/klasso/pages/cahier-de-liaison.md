# Cahier de liaison

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** L'éducateur, qui écrit la journée de sept à vingt enfants en fin d'après-midi. Le parent, qui
la lit le soir. C'est la vue que les familles ouvrent le plus : elle porte la signature du produit.

## Aujourd'hui

- Lecture (`family-journal.tsx`, `journal-card.tsx`) : un tableau « Humeur : Contrarié, Repas : La moitié,
  Sieste : Plus de 2 h, Propreté : Rien à signaler », et un emoji en haut à droite (😟), qui change d'un
  téléphone à l'autre.
- Les réponses habituelles sont déjà des listes fermées (`USUAL_MEALS`, `USUAL_NAPS`, `ChildMood`) et le
  texte libre reste possible : on s'appuie dessus, sans toucher à la base.
- Activités : cinq types avec emoji et cinq couleurs hors jetons (`activity-card.tsx`). Observations : sept
  domaines, sept couleurs (`observation-card.tsx`).
- Mobile : trois onglets en segments (« Journal », « Activités », « Cantine »), sans hauteur minimale.

## Disposition

**Lire : le fil du jour** (`MASTER.md` § 7.4). Une journée par bloc, la plus récente en haut ; la date en
titre de section (« Vendredi 25 décembre »). Dans le fil, une station par chose arrivée :

| Station | Icône | Ce qu'on lit |
|---|---|---|
| Présence | coche | « Présent », l'heure si on l'a |
| Activité | pinceau, note, ballon, bus selon le type | le titre, une phrase, la photo |
| Repas | couverts | « A mangé la moitié » et une jauge de 4 segments |
| Sieste | lune | « A dormi plus de 2 h » et une barre de durée |
| Humeur | visage au trait | « Un peu contrarié » |
| Propreté | goutte | le texte saisi |
| Mot de l'équipe | crayon | le texte, signé du prénom |

Une station sans information n'apparaît pas. La photo du jour s'ouvre en grand au toucher.
En bas de la journée : « Écrire à Leila ».

**Écrire.** Deux façons, toutes deux existantes, à garder :

- **Pour un enfant** : le même fil, où chaque station ouvre ses choix en grands boutons (quatre pour le
  repas, six pour la sieste, cinq visages pour l'humeur). Un choix fait se lit aussitôt dans le fil.
- **Pour tout le groupe** (`group-journal-sheet.tsx`) : « Tout le groupe a mangé… », puis on corrige les
  exceptions. Le compte reste visible : « 5 journaux sur 7 ».

**Activités et observations.** Lignes de liste avec icône et type en toutes lettres sur fond en retrait.
Plus de couleur par type ni par domaine.

## Statuts et mots

Phrases entières pour le parent : « A mangé la moitié », « N'a pas dormi », « A bien joué ».
Humeur : `HAPPY` joyeux, `CALM` calme, `TIRED` fatigué, `UPSET` contrarié, `SICK` souffrant.
Seuls « N'a pas mangé », « contrarié » et « souffrant » prennent une couleur.

## États

- Journal pas encore écrit (parent) : illustration `journal-en-attente`, « Le journal d'aujourd'hui n'est
  pas encore écrit. »
- Aucun journal du tout : « Le cahier d'Adam commencera avec sa première journée. »
- Enregistrement automatique existant : on le dit sans bruit (« Enregistré à 16 h 20 »), pas de notification
  à chaque touche.
- Photo en cours d'envoi : vignette avec progression ; échec : « La photo n'est pas partie. Réessayer ».

## Mouvement

Choix d'une réponse : la jauge se remplit en 180 ms, vibration « sélection ». Ouverture de la photo :
fondu de 240 ms. Aucune station ne « tombe » à l'ouverture de l'écran.

## Illustration

`journal-en-attente`, `premiere-journee`, et quatre en-têtes d'activité : `activite-art`, `activite-musique`,
`activite-sport`, `activite-sortie`.

## C'est fini quand

- [ ] Plus aucun emoji dans le journal, les activités, les pièces jointes.
- [ ] Un repas ou une sieste saisi en texte libre s'affiche toujours, sans jauge.
- [ ] Le journal d'un groupe de sept enfants se remplit en moins de deux minutes.
- [ ] Le fil se lit en arabe, ligne à droite.
