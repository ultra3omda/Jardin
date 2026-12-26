# Appel et présences

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** L'enseignant, chaque matin, en moins d'une minute. La direction, qui contrôle. Le parent, qui
lit et prévient d'une absence.

## Aujourd'hui

- Site (`/absences`, `roll-call.tsx`) : une grille de boutons radio, quatre colonnes aux titres en capitales
  (« PRÉSENT », « ABSENT », « RETARD », « EXCUSÉ »), radios corail. Sur un téléphone, la grille déborde.
- Quatre pastilles de compte au-dessus, en vert, rouge, jaune et gris hors jetons
  (`attendance-status-badge.tsx`), refaites autrement sur l'accueil (`absences-panel.tsx`).
- Mobile : le retard est corail dans l'appel (`lib/api/attendance.ts`) et brun sur l'accueil
  (`register-card.tsx`).
- Le principe est bon et reste : tout le monde est présent par défaut, on ne marque que les exceptions.

## Disposition

**Faire l'appel, sur téléphone et tablette.** Une liste, une ligne de 56 px par élève : photo ou initiales,
« Prénom Nom », et à droite la pastille de statut, qui est un bouton.

- **Toucher la pastille** la fait tourner : présent, retard, absent, excusé. Une vibration « sélection » à
  chaque changement.
- **Appui long**, ou toucher le nom : une feuille avec les quatre choix en grands boutons, l'heure d'arrivée
  pour un retard, et un motif.
- En haut : le groupe, la date, et le compte en une phrase : « 16 présents, 1 retard, 1 absent ».
- En bas, collé : « Enregistrer l'appel », 52 px, pleine largeur.

**Faire l'appel, sur ordinateur.** La même liste sur deux colonnes à partir de 1024 px. À la place de la
pastille tournante : quatre segments par ligne (`Présent`, `Retard`, `Absent`, `Excusé`), chacun avec sa
forme. Au clavier : flèches haut et bas pour changer d'élève, `P`, `R`, `A`, `E` pour le statut.

**Suivi de la direction.** Au-dessus de la liste : classe, date, et qui a enregistré l'appel et quand.
Les classes dont l'appel n'est pas fait sont listées en « à surveiller ».

**Vue du parent.** Un calendrier du mois : chaque jour porte un point de statut et, au toucher, son détail.
En dessous, la liste des absences et retards. Un bouton : « Prévenir d'une absence ».

## Statuts et mots

| Base | Mot | Sens | Forme |
|---|---|---|---|
| `PRESENT` | Présent | fait | coche |
| `LATE` | Retard | à surveiller | horloge |
| `ABSENT` | Absent | demande une action | croix |
| `EXCUSED` | Excusé | sans suite | tiret |

Accord en genre quand on connaît l'enfant (« Présente ») ; sinon la forme courte.

## États

- Appel déjà enregistré : on le dit en haut (« Enregistré à 8 h 12 par Nabil Gharbi »), le bouton devient
  « Mettre à jour l'appel ».
- Saisie non enregistrée et retour arrière : question existante (`useUnsavedChanges`, `LeaveQuestion`).
- Hors connexion : l'appel reste à l'écran, le bouton dit « Enregistrer dès que la connexion revient » si le
  code le permet ; sinon une `Notice` claire et rien n'est perdu.
- Jour sans classe : « Pas d'appel ce jour-là. »

## Mouvement

La pastille change en 120 ms, sans glisser. Enregistrement réussi : notification « Appel enregistré » et
vibration « réussite ».

## C'est fini quand

- [ ] Une seule table de couleurs pour la présence, sur les deux plateformes.
- [ ] L'appel de 25 élèves, dont 3 exceptions, se fait en moins de dix appuis.
- [ ] Aucun défilement de côté à 360 px.
- [ ] Le changement de statut est annoncé par le lecteur d'écran.
