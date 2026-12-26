# Jeu kawaii — journal

Le 26 décembre 2026, l'utilisateur a écarté le dessin à plat (`lot/`), puis choisi le style kawaii
« pour tout » après deux essais (`essai-realiste/`, `essai-kawaii/`). Ces dossiers d'essais ont été
retirés le même jour, sur accord ; ils restent lisibles au commit `e452eeac`. Ce dossier contient les
34 illustrations du cahier des charges refaites dans ce style, plus la planche des personnages.

`../ASSETS.md` décrit encore l'ancien style : son paragraphe de style (§ 1), ses règles d'animation (§ 4)
et sa liste de contrôle (§ 6) sont à réécrire. Les sujets du § 3 sont repris tels quels, à ceci près que
les personnages sont vus de face.

## Fabrication

- Modèle : GPT Image 2.6 (connecteur Higgsfield), 1 crédit en 1k, 1,75 crédit en 2k.
- Lot A : 1:1, 1k, fond transparent. Lots B et C : 2k, image pleine.
- Fichiers livrés en WebP, réduits à 1024 px (lot A) ou 1600 px (lots B et C), de 56 à 411 Ko.
  Les originaux restent sur le compte Higgsfield.
- Personnages : `personnages.webp` sert d'image de référence à toutes les scènes avec des personnes.
  La consigne nomme qui apparaît et précise que personne d'autre de la planche ne doit apparaître ;
  sans cela, le générateur recopie toute la planche dans l'image.
- Consignes : ni texte, ni chiffre, ni logo, ni drapeau, ni édifice religieux.

Début de consigne des petits visuels (lot A) :

> Kawaii illustration in the Japanese cute style: soft rounded shapes, smooth clean outlines, gentle
> pastel shading with soft highlights, a bright cheerful pastel palette (cream, soft pink, butter yellow,
> mint) with deep teal and coral as the two accent colours, a few tiny sparkles floating around. A single
> small spot illustration, centred, with generous empty space around it, isolated on a fully transparent
> background: no background fill, no frame, only a small soft shadow under the subject.

Pour un objet seul, on ajoute : « The main object has a tiny happy kawaii face: two sparkling eyes, a
small smile and rosy cheeks. »

Début de consigne des scènes (lots B et C) :

> Kawaii illustration in the Japanese cute style: soft rounded shapes, smooth clean outlines, gentle
> pastel shading, a bright cheerful pastel palette with deep teal and coral accents, a few tiny sparkles
> floating in the air. Setting: a Tunisian primary school with whitewashed walls, turquoise woodwork and
> patterned wall tiles, warm sunlight.

Avec des personnes, on ajoute :

> The characters are adorable and chibi-proportioned, with large round heads, big sparkling eyes, tiny
> noses, rosy blushing cheeks and happy little smiles. They are exactly the characters of the reference
> character sheet: same faces, same hair, same clothes, same colours.

## Contrôle

Chaque image a été regardée : style homogène, pas de texte, pas de drapeau, bons personnages, décor
tunisien, fond transparent pour le lot A.

| Image | Résultat |
|---|---|
| `personnages` | Réussie. Neuf personnages : enseignante, éducatrice de cantine, directrice, maman, papa, quatre enfants. |
| Lot A, 21 images | Réussies du premier coup. |
| `semaine-vide`, `premiere-ecole`, `ecole-prete` | Refaites une fois : l'école avait une allure japonaise (toit rose, cerisier). Réussies. |
| `entree-portail-haut`, `accueil-messages`, `accueil-factures` | Réussies du premier coup. |
| `activite-art`, `activite-musique`, `activite-sport`, `activite-sortie` | Réussies du premier coup. |
| `accueil-journee` | Refaite une fois : les autres adultes mangeaient à la table du fond. Réussie. |
| `scene-direction` | Refaite une fois : toute la planche était dans le bureau. Réussie. |
| `scene-classe` | Refaite une fois : la directrice faisait cours à la place de l'enseignante. Réussie. |
| `scene-famille` | Refaite une fois : l'enseignante remplaçait la maman, les autres attendaient derrière. Réussie. |

À savoir : sur `premiere-ecole`, la porte et la clé ont toutes deux un visage.

## Coût

Planche 1,75 + lot A 24 + lots B et C 19,25 + sept reprises 10 = 55 crédits.

## Animations

Quatre vidéos, celles que `../ASSETS.md` § 4 prévoit, dans `animations/`. Seedance 2.6, 4 s, 720p,
24 images par seconde, sans son, 28 crédits l'une (64 en 1080p, non retenu), prix annoncé avant chacune ;
les trois dernières lancées sur accord de l'utilisateur.

| Fichier | Format | Durée | Poids | Ce qui bouge |
|---|---|---|---|---|
| `anim-accueil-journee.mp4` | 834 × 1112 | 3,5 s, boucle | 489 Ko | L'éducatrice verse l'eau, les enfants rient et clignent des yeux. |
| `anim-accueil-messages.mp4` | 834 × 1112 | 3,5 s, boucle | 584 Ko | Le papa tend le mot, l'enseignante hoche la tête, les enfants jouent derrière. |
| `anim-accueil-factures.mp4` | 834 × 1112 | 4 s, une fois | 576 Ko | Le tampon saute sur le reçu, appuie, revient à sa place. Le reçu reste vierge. |
| `anim-scene-famille.mp4` | 1112 × 834 | 3,5 s, boucle | 577 Ko | La maman et l'enfant balancent leurs mains et marchent sur place, les fleurs bougent. |

Contrôle, sur des images extraites et des mesures image par image, pas en lecture : dessin 2D conservé,
visages intacts, personne en plus, aucun texte, aucun saut brusque.

Trois écarts par rapport aux règles du § 4, à connaître à l'intégration :

- **La vidéo ne part pas exactement de l'image fixe.** Le générateur redessine l'image, décalée de
  quelques pour cent vers la droite, même quand on lui donne une image déjà au bon format (essayé sur
  les trois dernières : images recadrées en 3:4 et 4:3 avant l'envoi, sans effet). Pour qu'il n'y ait
  pas de saut à l'écran, l'image d'attente est la première image de la vidéo : `animations/<fichier>.webp`.
  Sur `anim-accueil-messages`, le papa touche le bord droit.
- **Le cadrage glisse un peu** pendant la première demi-seconde, alors que la consigne demande une
  caméra fixe.
- **La boucle est fabriquée après coup.** La dernière image générée n'était pas identique à la première.
  Les trois boucles sont refermées par un fondu d'une demi-seconde entre la fin et le début (`ffmpeg`,
  filtre `xfade`), sans crédit : plus de saut, mais un léger flou pendant ce fondu.
  `anim-accueil-factures` ne boucle pas et n'a pas été retouchée.

Les formats vidéo du modèle (3:4, 4:3) ne sont pas ceux des images (4:5, 3:2) : la vidéo est un peu
plus étroite que son image.

Les deux petits visuels (`anim-lancement`, `anim-tout-est-lu`) s'animent dans le code, sans génération.
L'essai en 3D, écarté (28 crédits), était `essai-realiste/anim-cantine-3d.mp4` : retiré avec les autres
essais, lisible au commit `e452eeac`.
