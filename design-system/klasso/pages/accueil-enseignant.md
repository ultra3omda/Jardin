# Accueil de l'enseignant et du personnel

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Elle régit `/dashboard` pour ces rôles.

**Pour qui.** L'enseignant ou l'éducateur, debout, le téléphone dans une main, avant que la classe
commence. Le personnel (cantine, transport, infirmerie), souvent sur un poste partagé.

## Aujourd'hui

- Mobile : trois chiffres (« Enfants de mes groupes : 7 », « Enfants présents : 7 », « Journaux remplis :
  7 ») avant toute action ; bloc noir « Mes outils » ; puis « Présence du jour ».
- L'appel, geste le plus fréquent de la journée, demande d'aller dans « Groupes », de choisir un groupe,
  puis « Appel ».
- Site : même grille de chiffres que la direction, moins un.

## Disposition

**Enseignant, éducateur.**

1. Titre « Bonjour, Leila » et la date.
2. **Mes groupes aujourd'hui** : une ligne par groupe ou par cours, dans l'ordre de la journée. Chaque ligne
   dit où en est le groupe et porte **un** bouton : celui de la prochaine chose à faire.

   | État du groupe | Pastille | Bouton |
   |---|---|---|
   | Appel pas encore fait | « prévu » | Faire l'appel |
   | Appel fait, journal à remplir (jardin d'enfants) | « à surveiller » : 3 journaux sur 7 | Remplir le journal |
   | Tout est fait | « fait » | Voir |

3. **À faire** : notes à saisir, devoirs à corriger, messages sans réponse. Trois lignes au plus.
4. Annonces.

Les chiffres disparaissent : ils sont dans les lignes.

**Personnel.** Un seul métier à l'écran, en très grand. Cantine : « 42 repas à servir », puis la liste à
cocher. Transport : la tournée du moment et ses arrêts. Infirmerie : « Nouvelle visite », puis les visites
du jour. En haut à droite, toujours visible : « Se déconnecter » (poste partagé).

## Statuts et mots

Verbes à l'infinitif, courts : « Faire l'appel », « Remplir le journal », « Saisir les notes ».
Le groupe s'appelle « groupe » dans un jardin d'enfants, « classe » dans une école : le mot suit
`lib/dashboard/config.ts`.

## États

- Chargement : trois lignes en squelette.
- Aucun groupe attribué : illustration `aucun-groupe`, « Aucun groupe ne vous est attribué. Demandez à la
  direction de vous en confier un. »
- Jour sans classe : « Pas de classe aujourd'hui. » et les annonces.

## Mouvement

Appui sur une ligne : réponse en 100 ms, vibration « sélection ». Retour de l'appel : la pastille de la
ligne passe à « fait » en fondu de 180 ms.

## C'est fini quand

- [ ] L'appel s'ouvre en un appui depuis l'accueil.
- [ ] Chaque ligne fait 56 px au moins et se lit à bout de bras (texte de 16 px).
- [ ] L'écran du personnel n'offre qu'une action principale et la sortie.
