# Messages, annonces, notifications

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** Tous. Le parent écrit à l'enseignant ; la direction publie pour tous ; chacun lit ses
notifications.

## Aujourd'hui

- Site : `/messages` ajoute ses propres marges (`container px-4 py-8`), la liste est plus étroite que les
  autres pages ; date complète sur chaque ligne (« 24 déc. 2026, 19:40 »).
- Le fil d'une conversation a son propre titre (`font-display text-lg`).
- Notifications : neuf types, neuf points de couleur en hexadécimal (`notification-row.tsx`) ; six sur le
  mobile ; un squelette fixe fait maison ; un état vide fait maison.
- Mobile : fonds de ligne non lue en corail du site (`rgba(242,104,63,…)`), qui ne suit pas la couleur de
  l'école.
- Messagerie en temps réel (Socket.IO) : rien n'y change.

## Disposition

**Liste des conversations.** Lignes de 64 px : photo ou initiales, nom, début du dernier message sur une
ligne, heure à droite. Non lue : nom en gras et point d'action ; pas de fond coloré. Heure relative le jour
même (« 19:40 »), jour de la semaine cette semaine, date ensuite.

**À partir de 1024 px** : deux colonnes, la liste (22 rem) et le fil ; on ne quitte pas la page pour lire.

**Fil.** Bulles : les miennes sur `--action-primary-soft`, alignées à la fin ; les autres sur carte blanche à
filet, alignées au début. Rayon de 14 px, 20 px côté extérieur. Un séparateur par jour. Sous la dernière
bulle envoyée : « Vu » ou « Envoyé ». Le champ de réponse reste au-dessus du clavier, avec le trombone
(icône, pas emoji) et « Envoyer ».

**Nouveau message.** Choix du destinataire par recherche (`combo-picker`), puis le fil vide.

**Annonces.** Liste de lignes : titre, début du texte, date, public visé en toutes lettres (« Parents »).
Une circulaire porte une icône de document. Rédaction : titre, texte, public, « Publier ».

**Notifications.** Une liste, groupée par jour. Chaque ligne : icône du type sur fond en retrait, phrase,
heure. Plus de couleur par type : l'icône suffit. Non lue : point d'action. En haut : « Tout marquer comme
lu ».

## Statuts et mots

Un message non lu n'est pas une alerte : point et compteur en couleur d'action.
« Publier » puis « Annonce publiée ». « Envoyer » puis, dans le fil, « Envoyé ».

## États

- Aucune conversation : illustration `aucun-message`, « Aucun message pour l'instant. », « Écrire un
  message ».
- Aucune notification : illustration `tout-est-lu`, « Vous êtes à jour. »
- Message non parti : la bulle reste, marquée « Non envoyé. Réessayer », en « demande une action ».
- Connexion perdue : `Notice` au-dessus du champ ; les messages arrivent dès le retour.
- Chargement d'un fil : trois bulles en squelette, de largeurs différentes.

## Mouvement

Un message reçu apparaît en fondu de 180 ms, sans pousser brutalement la lecture : si l'on a remonté le fil,
un bouton « Nouveaux messages » s'affiche à la place. Envoi : vibration « sélection ».

## Illustration

`aucun-message`, `tout-est-lu`, `aucune-annonce`.

## C'est fini quand

- [ ] Aucune couleur en dur dans `notification-row.tsx`, `notifications.tsx`, `messages/index.tsx`.
- [ ] La liste et le fil tiennent côte à côte à 1280 px.
- [ ] Le non-lu suit la couleur de l'école.
- [ ] Les bulles se retournent en arabe.
