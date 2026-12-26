# Profil et compte

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** Tous les rôles, rarement : changer un mot de passe, une langue, une photo, les notifications ;
se déconnecter ; supprimer son compte.

## Aujourd'hui

- Site : cinq cartes (les seules pages, avec la marque, à employer `Card`), titre
  `text-2xl font-semibold tracking-tight`, hors modèle.
- Mobile : bloc d'identité centré, photo avec sa propre ombre, marges de 24 px quand le reste est à 16,
  un `textAlign: 'right'` qui ne se retourne pas en arabe.
- Roues de chargement en ligne dans « appareils » et « préférences ».

## Disposition

Une colonne de 40 rem au plus. Sections sur le papier, séparées par un filet, chacune avec son titre :

1. **Moi** : photo (toucher pour changer), prénom et nom, rôle et école en encre douce.
2. **Mes coordonnées** : adresse, téléphone ; correction dans une feuille, envoi de ce qui a changé
   seulement (`onlyChanged`).
3. **Langue** : quatre choix en segments, effet immédiat (au prochain lancement pour le sens de lecture sur
   un téléphone : on le dit).
4. **Notifications** : un interrupteur par sujet, par canal quand il existe.
5. **Sécurité** : mot de passe, appareils connectés (« Déconnecter cet appareil »).
6. **Mes données** : exporter mes données.
7. **Zone sensible** : « Supprimer mon compte », bouton de contour rouge, en dernier, avec mot de passe et
   confirmation (existants).

« Se déconnecter » : en bas de page sur le mobile, toujours dans le menu sur le site.

## Statuts et mots

Rôle en toutes lettres (« Direction », « Enseignante »), sans pastille de couleur.
Suppression : on dit ce qui sera effacé et que c'est sans retour.

## États

- Enregistrement d'un champ : le bouton de la feuille tourne ; « Modifié » en notification.
- Photo trop lourde : message sous la photo avec le poids accepté.
- Appareils : squelette de deux lignes, pas de roue.

## Mouvement

Interrupteur : 120 ms, vibration « sélection ». Suppression : vibration « avertissement » à l'ouverture de
la confirmation.

## C'est fini quand

- [ ] Même ordre de sections sur le site et le mobile.
- [ ] Marges de page identiques au reste de l'application.
- [ ] Aucune propriété gauche ou droite : tout se retourne en arabe.
