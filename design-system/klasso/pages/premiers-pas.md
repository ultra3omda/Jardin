# Premiers pas

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** La direction qui ouvre son école (`/onboarding`, `(onboarding)/setup`), et toute personne qui
ouvre l'application mobile pour la première fois.

## Aujourd'hui

- Site : un assistant de configuration que la direction doit finir avant d'entrer (`app-shell-client.tsx`).
- Mobile : un seul écran, nom de l'école et couleur, dont l'en-tête montre la couleur choisie.
- Aucun accueil de première ouverture : un parent arrive directement sur l'entrée, sans savoir ce qu'il
  trouvera.

## Disposition

**Assistant de la direction.** Une étape par écran, une question par étape. En haut : « Étape 2 sur 4 » en
toutes lettres et une barre de progression. En bas : « Continuer » (plein) et « Retour » (texte). L'aperçu
de la couleur montre un vrai bouton et une vraie pastille, pas un bandeau.

Étapes : l'école (nom, type), sa couleur et son logo, l'année et ses périodes, la première classe.
On peut passer chaque étape sauf la première ; ce qui reste à faire revient dans « À traiter » de l'accueil.

**Première ouverture du mobile (à créer).** Trois écrans que l'on fait défiler, vus une seule fois,
toujours passables :

| Écran | Illustration | Titre | Phrase |
|---|---|---|---|
| 1 | `accueil-journee` | La journée de votre enfant | Repas, sieste, activités : vous lisez sa journée le soir même. |
| 2 | `accueil-messages` | Un mot à l'école | Écrivez à l'enseignant, recevez les annonces, prenez rendez-vous. |
| 3 | `accueil-factures` | Les factures au clair | Ce qui est dû, ce qui est payé, et les reçus à télécharger. |

Le contenu des trois écrans suit le rôle quand on le connaît (lien d'invitation) ; sinon celui du parent.
Dernier écran : « Commencer ». En haut à droite de chacun : « Passer ».

## États

- Enregistrement d'une étape : le bouton tourne ; en cas d'échec, l'étape garde ce qui a été saisi.
- Logo trop lourd ou mauvais format : message sous le champ, avec le poids accepté.
- Couleur trop pâle pour un bouton : on dit que le texte sera assombri, et on le montre.

## Mouvement

Entre deux étapes : glissement horizontal de 240 ms (inversé en arabe), fondu seul sous « réduire les
animations ». Fin de l'assistant : vibration « réussite ». Pas de confettis.

## Illustration

`accueil-journee`, `accueil-messages`, `accueil-factures`, `ecole-prete` (fin de l'assistant).

## C'est fini quand

- [ ] L'assistant se fait au clavier seul, et se reprend où on l'a laissé.
- [ ] Les trois écrans ne s'affichent qu'une fois par appareil et se passent d'un geste.
- [ ] Les textes existent dans les quatre langues ; les illustrations ne contiennent aucun mot.
