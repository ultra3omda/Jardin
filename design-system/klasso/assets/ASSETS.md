# Illustrations et animations — cahier des charges

> Ce fichier dit comment sont faites les 34 illustrations de Klasso, comment en refaire une, et ce qu'il
> reste à faire pour les 6 animations. Les images sont générées avec le connecteur Higgsfield complet
> (celui qui sait créer des images).
>
> Il renvoie à `../MASTER.md`, le système de design V8 « Liaison », qui est encore une proposition.
>
> **État au 26 décembre 2026** : les 34 illustrations et quatre films sont faits, dans le style kawaii, et
> sont dans l'application (ADR 0019).

## 1. Style commun

Un seul style pour tout : **kawaii**. Formes rondes, contour net et lisse, ombrage pastel doux, petites
étincelles, décor d'école tunisienne. Le propriétaire l'a choisi le 26 décembre 2026, après avoir écarté
le dessin à plat puis le rendu réaliste (§ 2).

Les pastels (crème, rose, jaune beurre, menthe) vivent **dans les images seulement**. L'interface garde
ses couleurs : le turquoise agit, l'encre écrit, le corail ne dit rien (`../MASTER.md` § 4).

**Modèle** : GPT Image 2.6. Lot A en 1k, lots B et C en 2k.

### 1.1 Les trois débuts de consigne

Chaque consigne commence par l'un de ces paragraphes, **mot pour mot**, puis vient le sujet de l'image,
en anglais, en une ou deux phrases.

Petits visuels (lot A) :

> Kawaii illustration in the Japanese cute style: soft rounded shapes, smooth clean outlines, gentle
> pastel shading with soft highlights, a bright cheerful pastel palette (cream, soft pink, butter yellow,
> mint) with deep teal and coral as the two accent colours, a few tiny sparkles floating around. A single
> small spot illustration, centred, with generous empty space around it, isolated on a fully transparent
> background: no background fill, no frame, only a small soft shadow under the subject.

Quand le sujet est un objet seul, on ajoute :

> The main object has a tiny happy kawaii face: two sparkling eyes, a small smile and rosy cheeks.

Scènes (lots B et C) :

> Kawaii illustration in the Japanese cute style: soft rounded shapes, smooth clean outlines, gentle
> pastel shading, a bright cheerful pastel palette with deep teal and coral accents, a few tiny sparkles
> floating in the air. Setting: a Tunisian primary school with whitewashed walls, turquoise woodwork and
> patterned wall tiles, warm sunlight.

Quand la scène montre des personnes, on ajoute :

> The characters are adorable and chibi-proportioned, with large round heads, big sparkling eyes, tiny
> noses, rosy blushing cheeks and happy little smiles. They are exactly the characters of the reference
> character sheet: same faces, same hair, same clothes, same colours.

### 1.2 Les personnages

`kawaii/personnages.webp` est la planche de référence : une enseignante en blouse blanche, une éducatrice
de cantine en tablier corail, une directrice, une maman, un papa et quatre enfants en tablier turquoise.
Ce sont des personnages inventés ; aucun ne représente une personne réelle.

- Toute scène avec des personnes reçoit la planche **en image de référence**.
- La consigne **nomme qui apparaît** et précise que personne d'autre de la planche ne doit apparaître.
  Sans cela, le générateur recopie toute la planche dans l'image.
- Les personnes sont vues de face.

### 1.3 Ce qu'aucune image ne contient

Ni texte, ni lettre, ni chiffre, ni logo, ni drapeau, ni édifice religieux. Un tableau de classe porte des
dessins, pas des mots : l'image sert dans quatre langues.

## 2. Ce que les essais ont appris

| Essai | Dossier | Verdict |
|---|---|---|
| Dessin à plat, en SVG (Recraft V4.1) | `essai/`, `lot/` | **Écarté.** Trait trop fin, personnages froids, dégradés et fichiers lourds sur les scènes |
| Rendu réaliste : photo, peinture, 3D | `essai-realiste/` | **Écarté** |
| Kawaii | `essai-kawaii/`, puis `kawaii/` | **Choisi**, pour toutes les images |

Ce que le lot kawaii a appris :

1. **Sans décor nommé, l'école devient japonaise** (toit rose, cerisier). Le début de consigne des scènes
   dit « Tunisian primary school » ; trois petits visuels ont dû être refaits pour cela.
2. **Le générateur recopie la planche entière** si la consigne ne dit pas qui apparaît (§ 1.2). Quatre
   scènes ont été refaites pour un personnage de trop ou un personnage à la place d'un autre.
3. **Un objet seul prend un visage** ; une scène n'en donne qu'aux personnes. Sur `premiere-ecole`, la
   porte et la clé ont toutes deux un visage : c'est accepté.
4. **Un fond transparent se demande en toutes lettres**, et ne vaut que pour le lot A.

Le détail, image par image, est dans `kawaii/journal.md`.

## 3. Les 34 illustrations

Toutes sont faites. Les fichiers portent le nom de la première colonne, en `.webp`, dans `kawaii/`.

### Lot A — états vides et petits messages (1:1, fond transparent) : 24 images

| Fichier | Vue | Sujet |
|---|---|---|
| `aucun-message` | messagerie | Un cahier ouvert et vide, un marque-page corail |
| `tout-est-lu` | notifications | Une cloche d'école au repos, accrochée à son mur |
| `aucune-annonce` | annonces | Un tableau d'affichage en liège, vide, une punaise corail |
| `aucun-eleve` | élèves | Une rangée de porte-manteaux vides, un seul cartable accroché |
| `aucun-groupe` | accueil enseignant | Une salle de classe vue de la porte, chaises rangées sur les tables |
| `rien-a-traiter` | accueil direction | Un bureau net : un carnet fermé, un verre de thé, une plante |
| `journal-en-attente` | cahier de liaison | Un cahier fermé sur un banc, un crayon corail posé dessus |
| `premiere-journee` | cahier de liaison | Un cahier neuf dans son protège-cahier, étiquette vierge |
| `aucune-note` | notes | Une ardoise propre, une craie, une éponge |
| `aucun-devoir` | devoirs | Un cartable fermé posé contre un mur, un ballon à côté |
| `semaine-vide` | emploi du temps | Une cour d'école vide, un arbre, un banc |
| `aucun-rendez-vous` | rendez-vous | Deux chaises face à face de part et d'autre d'une petite table |
| `menu-a-venir` | cantine | Une assiette vide, des couverts, un verre |
| `cantine-service` | cantine | Une rangée de gamelles et de gourdes sur une étagère |
| `transport-arret` | transport | Un arrêt de bus scolaire, un poteau, un petit banc |
| `aucune-facture` | factures | Un carnet de reçus fermé, un tampon |
| `tout-est-regle` | factures, parent | Un reçu tamponné, épinglé |
| `aucun-import` | paramètres | Une pile de feuilles et un classeur ouvert, vide |
| `premiere-ecole` | commerciaux | Le portail d'une école, fermé, une clé corail |
| `lien-expire` | entrée | Une enveloppe ouverte, vide |
| `adresse-verifiee` | entrée | Une enveloppe fermée avec un cachet |
| `ecole-prete` | premiers pas | Le portail de l'école grand ouvert sur la cour |
| `page-introuvable` | site public | Un couloir d'école et une porte entrouverte |
| `entree-portail` | entrée | Le portail d'une école tunisienne le matin, porte turquoise, bougainvillier |

`entree-portail` existe aussi en 4:5, image pleine, pour le panneau d'entrée du site, sous le nom
`entree-portail-haut` : même sujet, cadré en hauteur.

### Lot B — premiers pas et activités (image pleine) : 7 images

| Fichier | Format | Vue | Sujet |
|---|---|---|---|
| `accueil-journee` | 4:5 | premiers pas | Trois enfants attablés à la cantine devant leur assiette, du pain, des oranges et une carafe ; l'éducatrice de cantine leur verse de l'eau |
| `accueil-messages` | 4:5 | premiers pas | Au portail, l'enseignante accueille un papa qui tient un mot plié ; deux enfants jouent au ballon dans la cour |
| `accueil-factures` | 4:5 | premiers pas | Un comptoir de secrétariat, un reçu posé dessus, un tampon |
| `activite-art` | 16:9 | cahier de liaison | Une table, des pots de peinture, des feuilles d'arbre collées |
| `activite-musique` | 16:9 | cahier de liaison | Une darbouka, un tambourin et des maracas sur un tapis |
| `activite-sport` | 16:9 | cahier de liaison | Une cour, des cerceaux au sol, un ballon |
| `activite-sortie` | 16:9 | cahier de liaison | Un petit car scolaire devant un olivier, des sacs à dos alignés |

### Lot C — scènes du site public (3:2, image pleine) : 3 images

| Fichier | Sujet |
|---|---|
| `scene-direction` | La directrice écrit à son bureau, fenêtre ouverte sur la cour où deux enfants jouent |
| `scene-classe` | L'enseignante devant le tableau vert, des enfants qui lèvent la main à leurs pupitres |
| `scene-famille` | Une maman et son enfant, main dans la main, passent le portail en fin de journée. Plus montrée sur le site depuis le 2026-12-27 (ADR 0022) |

### Lot D — l'école que l'on gère (image pleine, sauf la coupe) : 6 images

Ajouté le 2026-12-27 : la tête du site public doit montrer ce que Klasso gère, pas une promenade.

| Fichier | Format | Sujet |
|---|---|---|
| `ecole-coupe` | 16:9, fond transparent | L'école en coupe : la classe et le bureau de la direction à l'étage ; la salle du jardin d'enfants, l'entrée des parents, l'infirmerie, la cantine en bas ; le car devant |
| `ecole-coupe-haut` | 4:5, fond transparent | La même école, pour un téléphone |
| `jardin-enfants` | 4:3 | L'éducatrice et quatre enfants : peinture, cubes, petits lits |
| `cour-mixte` | 4:3 | La cour partagée par les petits et les grands |
| `appel-matin` | 4:3 | L'enseignante fait l'appel, une tablette à la main |
| `soir-parents` | 4:3 | Le soir, les parents et leur enfant regardent la journée sur un téléphone |

## 4. Les films

Klasso bouge très peu (`../MASTER.md` § 8). **Quatre films sont faits et dans l'application** (ADR 0019) :
les trois écrans des premiers pas et la tête du site public. Les deux petites animations « dans le code »
du tableau (`anim-lancement`, `anim-tout-est-lu`) ne sont pas faites et rien ne les prévoit ; elles restent
ici pour mémoire. Ce que les quatre films ont de particulier est dans `kawaii/journal.md`.

| Fichier | Part de l'image | Où | Ce qui bouge | Technique |
|---|---|---|---|---|
| `anim-lancement` | `aucun-message` | Ouverture de l'application | Le cahier arrive en grossissant un peu, ses étincelles scintillent. Une fois. | Dans le code |
| `anim-tout-est-lu` | `tout-est-lu` | Notifications toutes lues | La cloche se balance deux fois et s'arrête. Une fois. | Dans le code |
| `anim-accueil-journee` | `accueil-journee` | Premiers pas, écran 1 | L'éducatrice verse de l'eau, un enfant balance les jambes. Boucle. | Vidéo |
| `anim-accueil-messages` | `accueil-messages` | Premiers pas, écran 2 | Le papa tend le mot plié, l'enseignante hoche la tête. Boucle. | Vidéo |
| `anim-accueil-factures` | `accueil-factures` | Premiers pas, écran 3 | Le tampon descend sur le reçu et remonte. Une fois. | Vidéo |
| `anim-scene-famille` | `scene-famille` | Plus montré (ADR 0022) | Les fleurs du bougainvillier bougent, la maman et l'enfant avancent d'un pas. Boucle. | Vidéo |

Deux techniques, selon l'image :

- **Dans le code**, pour les deux petits visuels. Leur fond est transparent, ce qu'une vidéo ne garde pas
  sur tous les téléphones. C'est l'image fixe elle-même qui bouge (elle grossit, elle se balance) : rien
  à générer, aucun crédit.
- **En vidéo**, pour les quatre scènes pleines : une animation générée à partir de l'image fixe.

Règles des quatre vidéos :

- **L'animation part de l'image fixe validée et y revient** : l'image sert de première image (et de
  dernière pour une boucle), et d'image d'attente tant que la vidéo n'est pas chargée.
- **Caméra fixe** : ni zoom, ni travelling, ni changement de plan.
- **Un ou deux éléments bougent**, lentement. Rien n'apparaît, rien ne disparaît.
- **Les visages ne changent pas.** C'est le premier défaut à chercher, image par image : un œil qui glisse,
  une bouche qui se déforme, un personnage qui change de coiffure.
- **Le dessin reste le même** : mêmes contours, mêmes couleurs, même lumière. Les étincelles peuvent
  scintiller.
- **La durée la plus courte que le modèle propose**, cinq secondes au plus. **Sans son.**
- **Aucun texte**, aucun logo.
- **Poids** : 800 Ko au plus par vidéo.

Consigne commune, en anglais, à faire suivre du mouvement voulu :

> Animate this kawaii illustration with minimal, gentle motion. Static camera, no zoom, no pan, no cuts.
> Keep every character, face, outline and colour exactly as in the image: no new objects, no new people,
> no text, no change of lighting. Only this moves:

Dans l'application : l'animation ne joue que si l'écran est visible ; avec « réduire les animations », en
économie de données ou tant qu'elle n'est pas chargée, on montre l'image fixe.

## 5. Ce qu'il reste à faire

Dans cet ordre :

1. **Trier la branche.** Les essais écartés (`essai/`, `essai-realiste/`, `essai-kawaii/`, `lot/`,
   `clean-svg.py`) ne vont pas plus loin que la branche de travail : les retirer, sur accord, avant toute
   fusion.
2. **Réduire les images pour l'application** (§ 6, tailles et poids).
3. **Une seule vidéo d'essai** : `anim-accueil-journee`. Afficher son prix avant, la montrer après, puis
   **s'arrêter et attendre un accord** avant les trois autres.

Garde-fous, pour toute nouvelle génération :

- **Afficher le solde et le prix avant.** Ne jamais écrire le solde dans un fichier.
- Une image qui échoue au contrôle est refaite **une fois**. Si elle échoue encore, on la note et on passe.
- **Aucune animation sans prix affiché avant**, et aucune au-delà de l'essai sans accord.
- Ne rien générer qui ne soit pas dans ce fichier.

## 6. Contrôle

Image par image :

- [ ] Le même style que la planche et que le reste du lot.
- [ ] Aucun mot, aucune lettre, aucun chiffre, aucun logo, aucun drapeau, aucun édifice religieux.
- [ ] Les personnes sont celles de la planche, et seulement celles que la consigne nomme.
- [ ] Rien qui désigne un enfant réel.
- [ ] Le compte est bon : mains, jambes, pieds de table, couverts.
- [ ] Le décor est tunisien, pas japonais.
- [ ] Lot A : fond transparent, sujet reconnaissable à 144 px de large.
- [ ] Poids, une fois l'image réduite : voir le tableau.

| Lot | Petite taille | Grande taille |
|---|---|---|
| A | 320 px, 25 Ko au plus | 640 px, 60 Ko au plus |
| B et C | 800 px, 120 Ko au plus | 1 600 px, 260 Ko au plus |
| D, l'école en coupe | 800 px, 160 Ko au plus | 1 600 px, 360 Ko au plus |

L'école en coupe pèse plus : ses pièces sont petites, et au poids des autres les visages bavent.

Limites connues, à respecter à l'intégration :

- **Sur fond clair seulement** (blanc, papier). Sur le bandeau nuit, les ombres font des taches claires,
  et six petits visuels gardent un pan de mur blanc découpé : `ecole-prete`, `entree-portail`,
  `premiere-ecole`, `semaine-vide`, `page-introuvable`, `aucun-groupe`.
- **Les couleurs sont fixes.** Une école qui remplace le turquoise de Klasso par sa couleur garde des
  images turquoise et corail.
- **On ne retourne pas les images en arabe** : elles n'ont pas de sens de lecture.
- `scene-classe` montre six enfants alors que la planche en compte quatre : deux se ressemblent.

Pour une vidéo : part de l'image fixe et y revient, caméra fixe, visages intacts, cinq secondes au plus,
sans son, 800 Ko au plus.

## 7. Où sont les fichiers

| Chemin | Contenu |
|---|---|
| `kawaii/<fichier>.webp` | Les 34 illustrations, `entree-portail-haut` et la planche `personnages` |
| `kawaii/journal.md` | Consignes, contrôle image par image, reprises |
| `kawaii/animations/<fichier>.mp4` | Les vidéos, quand il y en aura |
| `essai/`, `essai-realiste/`, `essai-kawaii/`, `lot/`, `clean-svg.py` | Les essais écartés (§ 5, point 1) |

Les originaux, plus grands, restent sur le compte de génération.

Dans l'application (ADR 0019) : `apps/web/public/illustrations/` pour le site, deux tailles par image, listées
dans `apps/web/lib/illustrations/catalogue.ts` ; `apps/mobile/assets/illustrations/` pour le mobile, listées
dans `apps/mobile/lib/illustrations.ts`. Les écrans les montrent par `Illustration` (site) et par `picture`
de `EmptyState` (mobile).

## Icônes

Ce que l'on presse garde Lucide, au trait, sur les deux plateformes (`../MASTER.md` § 7.3), sans style kawaii.

Ce dont on parle a, sur le site, l'un des 33 signes dessinés pour Klasso (ADR 0024). Ce sont des tracés écrits
dans `apps/web/components/pictos/`, pas des images générées :

- un carré de 32, des formes pleines aux coins ronds, sans contour ni dégradé ;
- les neuf couleurs `--picto-*` de `globals.css`, deux au moins par signe ;
- aucun texte, chiffre, logo, drapeau ni édifice religieux, comme toute image du cahier ;
- montrés dans une porte (`PictoArch`), sur la teinte de leur sujet.
