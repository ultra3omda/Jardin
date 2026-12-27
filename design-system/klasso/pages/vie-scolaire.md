# Cantine, transport, santé, discipline, sécurité

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** Le personnel, qui fait une seule chose à la fois (servir, pointer une tournée, noter une
visite). La direction, qui suit. Le parent, qui lit ce qui concerne son enfant.

## Aujourd'hui

- Cinq modules, cinq jeux de couleurs : cantine (`meals-table.tsx`, `dishes-client.tsx`), discipline
  (jaune, orange, rouge), sécurité (ardoise, jaune, rouge), infirmerie (vert, orange, bleu, rouge),
  transport (vert, ardoise). Sur le mobile, discipline et sécurité ont encore d'autres codes en dur.
- Cantine : squelettes faits maison, champs au focus différent (`focus:ring-navy-500`), pas de composant
  d'état vide dans « statistiques » et « réservations ».
- Statistiques de cantine : des barres en `div`, sans bibliothèque de graphiques.
- Santé : les onglets vivent dans l'état de la page ; un rechargement ramène au premier.

## Disposition

**Un même squelette pour les cinq modules** : haut de page, onglets (dans l'adresse, pour qu'un rechargement
garde l'onglet), liste de lignes, feuille de saisie.

**Cantine.**
- Menu de la semaine : cinq jours en colonnes sur ordinateur, un jour par écran sur téléphone ; chaque plat
  avec ses allergènes en toutes lettres.
- Service du jour (personnel) : la liste des enfants à servir, une case à cocher de 48 px par ligne, le
  compte en haut (« 31 servis sur 42 »). Régime de l'enfant en clair sur sa ligne ; allergie en « demande
  une action ».
- Statistiques : barres horizontales en couleur d'action, valeur écrite au bout de chaque barre.

**Transport.** Une tournée : ses arrêts en fil vertical (même dessin que le fil du jour), les enfants par
arrêt. Pour le parent : l'arrêt de son enfant, l'heure, le nom et le téléphone du chauffeur en lien.

**Santé.** Fiche de l'enfant : en tête, allergies et traitements en « demande une action » ; puis vaccins
(« à jour » fait, « à prévoir » prévu) ; puis visites à l'infirmerie.

**Discipline, sécurité.** Liste d'incidents : date, personnes, gravité, état. Feuille de saisie courte.
Ton neutre et factuel : pas d'illustration, pas de couleur en dehors de la pastille.

## Statuts et mots

| Sujet | Base | Mot | Sens |
|---|---|---|---|
| Réservation | `RESERVED` / `SERVED` / `CANCELLED` | Réservé / Servi / Annulé | prévu / fait / sans suite |
| Infirmerie | retour en classe / rentré / orienté / urgence | les mêmes mots | fait / à surveiller / prévu / demande une action |
| Discipline | `MINOR` / `MAJOR` / `SUSPENSION` | Léger / Grave / Exclusion | à surveiller / demande une action / demande une action, plein |
| Sécurité | `LOW` / `MEDIUM` / `HIGH` | Faible / Moyen / Élevé | prévu / à surveiller / demande une action, plein |
| Incident | `OPEN` / `RESOLVED` | Ouvert / Résolu | à surveiller / fait |
| Tournée | active / inactive | En service / Arrêtée | fait / sans suite |

Pour un parent, la discipline s'écrit sans jugement : « Un incident a été noté le 12 décembre », puis les
faits.

## États

- Pas de menu cette semaine : illustration `menu-a-venir`, « Le menu de la semaine n'est pas encore publié. »
- Aucune visite, aucun incident : une phrase, sans illustration (« Aucun incident ce mois-ci. »).
- Aucun transport pour cet enfant : « Adam n'est inscrit à aucune tournée. »
- Chargement : `TableSkeleton` et `Skeleton` du système, plus de squelette fait maison.

## Mouvement

Cocher un repas servi : la ligne passe à « servi » en 120 ms, vibration « sélection ». Rien d'autre.

## Illustration

`menu-a-venir`, `cantine-service`, `transport-arret`.

## C'est fini quand

- [ ] Aucune classe de couleur hors jetons dans ces cinq modules, sur les deux plateformes.
- [ ] Une allergie se voit sur la ligne de l'enfant au moment du service.
- [ ] L'onglet choisi survit à un rechargement.
- [ ] Le service de 40 repas se fait d'une main, sur un téléphone.
