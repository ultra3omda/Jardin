# Jeu kawaii — journal

Le 26 décembre 2026, l'utilisateur a écarté le dessin à plat (`../lot/`), puis choisi le style kawaii
« pour tout » après deux essais (`../essai-realiste/`, `../essai-kawaii/`). Ce dossier contient les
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

Une animation d'essai dans ce style, prix annoncé avant : `animations/anim-accueil-journee.mp4`,
Seedance 2.6, départ et arrivée sur `accueil-journee`, 4 s, 834 × 1112, 24 images par seconde, sans son,
0,8 Mo, 28 crédits (64 en 1080p, non retenu). Le dessin reste en 2D, les personnages ne se déforment pas.
Deux réserves, vues sur des images extraites : le cadrage se resserre légèrement après la première image,
et la dernière image n'est pas identique à la première, donc la boucle peut marquer un léger saut.

L'essai précédent, en 3D, est dans `../essai-realiste/anim-cantine-3d.mp4` (28 crédits).
Aucune autre animation sans accord de l'utilisateur, prix affiché avant.

## L'école que l'on gère (2026-12-27)

Six images pour le site public et les accueils (ADR 0022), dessinées à partir de la planche `personnages`
et des images déjà validées. Les ordinateurs ne portent aucun logo : celui que le modèle avait dessiné sur
un portable est effacé.

| Image | Résultat |
|---|---|
| `ecole-coupe`, `ecole-coupe-haut` | Réussies. Fond retiré. |
| `jardin-enfants`, `cour-mixte`, `soir-parents`, `appel-matin` | Réussies. |

Le film `anim-scene-famille` n'est plus montré : il disait « une famille », pas « une école que l'on gère ».
