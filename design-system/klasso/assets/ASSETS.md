# Illustrations et animations — cahier des charges

> Ce fichier dit tout ce qu'il faut pour générer les 34 illustrations et les 6 animations de Klasso avec
> le connecteur Higgsfield complet (celui qui sait créer des images). Il se suffit à lui-même.
>
> Il renvoie à `../MASTER.md`, le système de design V8 « Liaison », qui est encore une proposition.
>
> **État au 26 décembre 2026** : 1 illustration gardée (`aucun-message`), 33 à faire, aucune animation.

## 1. Style commun

Un seul style pour tout. Chaque consigne d'image commence par ce paragraphe, **mot pour mot** :

> Flat vector illustration. Bold dark ink outline, round caps and joins, colour #14262E, clearly visible
> when the image is shown 150 px wide. Flat fills only. Palette strictly limited to deep teal #0B7375,
> pale teal #BFE0DD, warm paper #F8F6F1, white #FFFFFF, warm grey #E5E0D5, and exactly one small coral
> accent #F2683F per image. Setting: a Tunisian primary school or kindergarten. People are seen from
> behind or from far away: hair is one flat dark ink shape, clothes are deep teal or pale teal, hands and
> faces are plain with no features; never leave a whole figure white. No text, no letters, no numbers, no
> logos. No gradients, no shadows, no 3D, no texture. Transparent background. Warm, calm composition with
> generous empty space around a single centred subject.

Puis vient le sujet de l'image, traduit en anglais, en une ou deux phrases.

**Modèle** : Recraft V4.1, variante `vector`, paramètre `colors` réglé sur les six couleurs du paragraphe
(`#14262E` en plus pour l'encre si le modèle l'accepte). Sortie en SVG.
Si une scène à personnages échoue deux fois : la même consigne avec GPT Image 2.6, sortie SVG.

## 2. Ce que l'essai a appris

Trois images générées le 25 décembre 2026 : de vrais SVG, sans texte, sans dégradé, sans script, pour
22,5 crédits, soit 7,5 par image en moyenne.

| Image | Verdict | Pourquoi |
|---|---|---|
| `aucun-message` | **Gardée** après nettoyage (`essai/aucun-message.svg`) | Palette juste, une touche de corail, lisible à 144 px, 8 Ko |
| `accueil-journee` | **À refaire** | Un enfant seul à une table vide : froid. Cheveux bleu nuit, deux gris hors palette |
| `scene-classe` | **À refaire** | Personnages tout blancs, comme des mannequins. Trait noir pur |

Trois défauts revenaient sur les trois images :

1. **Un fond peint sur toute l'image**, qui fait une tache sur une carte : `clean-svg.py` le retire.
2. **Une encre bleue ou noire** à la place de `#14262E` : `clean-svg.py` la remplace.
3. **Un trait trop fin**. Le contour est une forme pleine, pas un trait : cela ne se corrige pas après coup.
   Le paragraphe de style le demande désormais plus fort.

## 3. Les 34 illustrations

### Lot A — états vides et petits messages (1:1, 1k) : 24 images

| Fichier | Vue | Sujet |
|---|---|---|
| `aucun-message` | messagerie | **Faite.** Un cahier ouvert et vide, un marque-page corail |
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
| `entree-portail` | entrée | Le portail d'une école tunisienne le matin, porte turquoise, bougainvillier corail |

`entree-portail` est aussi produit en 4:5 (2k) pour le panneau d'entrée du site, sous le nom
`entree-portail-haut` : même sujet, cadré en hauteur.

### Lot B — premiers pas et activités (2k) : 7 images

| Fichier | Format | Vue | Sujet |
|---|---|---|---|
| `accueil-journee` | 4:5 | premiers pas | Trois enfants de dos, assis côte à côte à une table de cantine ; assiettes, pain et carafe d'eau ; une éducatrice debout près d'eux qui sert ; la touche de corail est un fruit |
| `accueil-messages` | 4:5 | premiers pas | Un parent de dos au portail, un mot plié à la main, une enseignante qui vient vers lui de loin |
| `accueil-factures` | 4:5 | premiers pas | Un guichet de secrétariat, un reçu posé sur le comptoir, un tampon |
| `activite-art` | 16:9 | cahier de liaison | Une table basse, des pots de peinture, des feuilles d'arbre collées |
| `activite-musique` | 16:9 | cahier de liaison | Une darbouka, un tambourin et des maracas sur un tapis |
| `activite-sport` | 16:9 | cahier de liaison | Une cour, des cerceaux au sol, un ballon |
| `activite-sortie` | 16:9 | cahier de liaison | Un petit car scolaire devant un olivier, des sacs à dos alignés |

### Lot C — scènes du site public (3:2, 2k) : 3 images

| Fichier | Sujet |
|---|---|
| `scene-direction` | Le bureau d'une directrice vue de dos, fenêtre ouverte sur la cour |
| `scene-classe` | Une classe vue du fond, six enfants de dos à leurs pupitres, cheveux foncés et tabliers turquoise, une enseignante debout de dos près du tableau vert ; la touche de corail est un cartable |
| `scene-famille` | Un parent et un enfant de dos, main dans la main, devant le portail en fin de journée |

## 4. Les six animations

Klasso bouge très peu (`../MASTER.md` § 8). Six illustrations s'animent, **pas une de plus**, là où
l'utilisateur regarde sans rien avoir à faire.

| Fichier | Part de l'image | Format | Où | Ce qui bouge |
|---|---|---|---|---|
| `anim-lancement` | `aucun-message` | 1:1 | Ouverture de l'application | Le cahier s'ouvre, le marque-page corail tombe en place. Une fois. |
| `anim-accueil-journee` | `accueil-journee` | 4:5 | Premiers pas, écran 1 | L'éducatrice verse de l'eau, un enfant balance les jambes. Boucle. |
| `anim-accueil-messages` | `accueil-messages` | 4:5 | Premiers pas, écran 2 | Le parent tend le mot plié, l'enseignante approche d'un pas. Boucle. |
| `anim-accueil-factures` | `accueil-factures` | 4:5 | Premiers pas, écran 3 | Le tampon descend sur le reçu et remonte. Une fois. |
| `anim-scene-famille` | `scene-famille` | 3:2 | Tête du site public | Les feuilles de l'arbre bougent, parent et enfant avancent d'un pas. Boucle. |
| `anim-tout-est-lu` | `tout-est-lu` | 1:1 | Notifications toutes lues | La cloche se balance deux fois et s'arrête. Une fois. |

Règles, valables pour les six :

- **L'animation part de l'image fixe validée et y revient** : l'image sert de première image (et de
  dernière pour une boucle). On ne génère une animation qu'après avoir gardé son image fixe.
- **Caméra fixe** : ni zoom, ni travelling, ni changement de plan.
- **Un ou deux éléments bougent**, lentement. Rien n'apparaît, rien ne disparaît, rien ne se déforme.
- **Les aplats restent des aplats** : pas de lumière, d'ombre, de grain ni de flou ajoutés. Les couleurs
  restent celles de la palette.
- **La durée la plus courte que le modèle propose**, cinq secondes au plus. **Sans son.**
- **Aucun texte**, aucun logo.

Consigne commune, en anglais, à faire suivre du mouvement voulu :

> Animate this flat vector illustration with minimal, gentle motion. Static camera, no zoom, no pan, no
> cuts. Keep every shape, outline and flat colour exactly as in the image: no lighting, no shadows, no
> blur, no texture, no new objects, no text. Only this moves:

Dans l'application : l'animation ne joue que si l'écran est visible ; avec « réduire les animations », en
économie de données ou tant qu'elle n'est pas chargée, on montre l'image fixe.

## 5. Déroulé et budget

Dans cet ordre, sans sauter d'étape :

1. **Afficher le solde et le prix d'une image.** Ne jamais écrire le solde dans un fichier.
2. **Refaire les deux scènes de l'essai** : `accueil-journee`, `scene-classe`. Les nettoyer, les montrer.
   Si les personnages sont encore blancs ou le trait encore trop fin, s'arrêter et le dire.
3. **Lot A** (23 images restantes), par paquets de 6 : générer, nettoyer, contrôler (§ 6), montrer.
4. **Lot B** (6 restantes, plus `entree-portail-haut`), puis **lot C** (2 restantes).
5. **Une seule animation d'essai** : `anim-accueil-journee`. Afficher son prix avant, la montrer après,
   puis **s'arrêter et attendre un accord** avant les cinq autres.

Garde-fous :

- Une image qui échoue au contrôle est refaite **une fois**. Si elle échoue encore, on la note et on passe.
- **Images : s'arrêter et demander** si le total dépensé pour les images dépasse 300 crédits.
- **Animations : aucune sans prix affiché avant**, et aucune au-delà de l'essai sans accord.
- Ne rien générer qui ne soit pas dans ce fichier.

## 6. Nettoyage et contrôle

Après chaque image :

```text
python clean-svg.py lot/brut/<fichier>.svg lot/<fichier>.svg
```

Puis, image par image :

- [ ] Les couleurs de la palette seulement, et une seule touche de corail.
- [ ] Aucun mot, aucune lettre, aucun chiffre.
- [ ] Aucun visage détaillé ; aucun personnage tout blanc ; rien qui désigne un enfant réel.
- [ ] Trait bien visible à 150 px de large ; sujet reconnaissable à 144 px (lot A).
- [ ] Pas de fond peint : l'image se pose sur une carte blanche comme sur le papier.
- [ ] Se retourne sans contresens pour l'arabe, ou n'a pas de sens de lecture.
- [ ] Poids : 25 Ko au plus pour le lot A, 90 Ko pour les lots B et C.

Pour une animation : part de l'image fixe et y revient, caméra fixe, aplats intacts, cinq secondes au
plus, sans son.

## 7. Où vont les fichiers

Pendant la génération, tout va dans le dossier `lot/`, à côté de ce fichier, et nulle part ailleurs :

| Chemin | Contenu |
|---|---|
| `lot/brut/<fichier>.svg` | L'image telle que le générateur l'a rendue |
| `lot/<fichier>.svg` | L'image nettoyée |
| `lot/animations/<fichier>.mp4` | L'animation telle que le générateur l'a rendue |
| `lot/journal.md` | Une ligne par image : fichier, modèle, crédits, résultat du contrôle, reprise ou non |

Rien n'est enregistré dans git ni envoyé sur GitHub à ce stade.

Ensuite, à l'intégration : `apps/web/public/illustrations/` pour le site,
`apps/mobile/assets/illustrations/` pour le mobile, et le composant `Illustration` (largeur, hauteur, texte
de remplacement).

## Icônes

Les icônes d'interface ne viennent pas de ce pack : Lucide, au trait, sur les deux plateformes
(`../MASTER.md` § 7.3).
