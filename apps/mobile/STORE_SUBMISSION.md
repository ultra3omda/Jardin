# 📱 Klasso Mobile — Guide de publication App Store & Play Store

Guide pas-à-pas pour **tester sur appareil réel** puis **publier** l'app Expo
(`tn.klasso.app`) sur l'App Store (iOS) et le Play Store (Android) via **EAS**.

> Les builds et les tests sur appareil se font **sur ta machine** (un conteneur
> CI ne peut pas joindre ton téléphone ni les serveurs de build Expo).

---

## 0. Prérequis (une seule fois)

| Élément | Comment |
|---|---|
| Compte **Expo** (gratuit) | https://expo.dev → sign up |
| **Apple Developer** (99 $/an) | https://developer.apple.com/programs |
| **Google Play Console** (25 $ une fois) | https://play.google.com/console |
| **EAS CLI** | `npm install -g eas-cli` puis `eas login` |
| **Expo Go** sur ton téléphone | App Store / Play Store |

Pas besoin de Mac : **EAS Cloud** compile iOS pour toi.

---

## 1. Tester sur ton vrai téléphone (gratuit, ~10 min — Expo Go)

```bash
cp apps/mobile/.env.example apps/mobile/.env
# .env →  EXPO_PUBLIC_API_URL=https://api-preprod.klasso.tn   (préprod : données fictives)
pnpm install
pnpm --filter=@klasso/mobile start --tunnel
```

- **iPhone** : Appareil photo → scanner le QR → ouvrir.
- **Android** : Expo Go → *Scan QR code*.

À tester : les **8 personas** (bouton demo-login), un **login réel**, la
navigation **par rôle**, le changement de langue. ⚠️ Les **push notifications**
ne fonctionnent pas dans Expo Go — c'est attendu (elles marcheront dans un build
EAS *development*/*preview*).

> Prérequis : `https://api-preprod.klasso.tn/health` répond `200`. Sinon l'app
> affiche « Network request failed ».

---

## 2. Initialiser EAS (une fois)

```bash
cd apps/mobile
eas init                 # crée le projet → affiche un EAS_PROJECT_ID
eas build:configure      # vérifie eas.json (déjà présent)
```

Mets le `EAS_PROJECT_ID` en variable d'environnement (le repo le lit dans
`app.config.ts`) — par ex. via les **EAS env vars** ou un `.env` local :

```bash
echo "EAS_PROJECT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" >> apps/mobile/.env
```

`eas.json` est déjà configuré :
- `development` et `preview` → builds de test, reliés à la **préprod**
  (`https://api-preprod.klasso.tn`) : rien de ce qui y est saisi n'atteint une vraie école.
- `production` → build store, relié à `https://api.klasso.tn`, `autoIncrement` des numéros de build (source **remote** : EAS gère les versions).

---

## 3. Build de test sur appareil réel (hors store)

```bash
# Android : APK installable directement (glisser sur le téléphone)
eas build --profile preview --platform android

# iOS : build interne → s'installe via TestFlight (compte Apple requis)
eas build --profile preview --platform ios
```

EAS génère/garde les **credentials** (keystore Android, certificats iOS)
automatiquement la 1ʳᵉ fois (réponds *yes* pour qu'EAS les gère).

### Notifications sur Android : à faire avant le premier build

Sans cette étape, **aucune notification n'arrive jamais sur un téléphone Android** (l'app fonctionne,
et rien ne le signale). Sur iOS, EAS s'en occupe avec les autres certificats.

1. Dans la [console Firebase](https://console.firebase.google.com), crée un projet, puis ajoute-lui une
   application Android dont le nom de package est `tn.klasso.app`.
2. Télécharge `google-services.json` dans `apps/mobile/` et déclare-le dans `app.json`, sous
   `expo.android` : `"googleServicesFile": "./google-services.json"`. Ce fichier ne contient pas de
   secret et peut être committé.
3. Dans Firebase, *Paramètres du projet → Comptes de service → Générer une nouvelle clé privée*. Cette
   clé-là est **secrète** : la garder hors du dépôt.
4. `eas credentials` → *Android* → *production* → *Google Service Account* → clé pour les notifications
   (FCM V1), puis donner le fichier de la clé.
5. Refais un build : les réglages d'un build déjà installé ne changent pas.

Mode d'emploi d'Expo : https://docs.expo.dev/push-notifications/fcm-credentials/

---

⚠️ Ce build porte le même identifiant que l'app des stores (`tn.klasso.app`) :
l'installer **remplace** l'app publiée sur le téléphone, et il faut s'y
reconnecter avec un compte de la préprod.

---

## 4. Assets & métadonnées (à compléter avant soumission)

- **Icônes et écran de lancement** : le livre ouvert du site, blanc sur corail,
  dessiné par `node scripts/generate-placeholder-icons.mjs` dans `assets/`
  (stores) et `public/` (version web, sur l'écran d'accueil). Pour un autre dessin, remplace
  les fichiers aux mêmes chemins et aux mêmes tailles : `app-pictures.test.ts`
  les vérifie, par exemple `icon.png` en 1024×1024 **opaque** (l'App Store
  refuse la transparence).
- **Captures d'écran** (obligatoires) :
  - iOS : 6,7″ (1290×2796) + 5,5″ — depuis le simulateur ou un device.
  - Android : téléphone (≥ 2 captures) + une *feature graphic* 1024×500.
- **Politique de confidentialité** : URL publique **obligatoire** sur les deux
  stores : `https://klasso.tn/fr/legal/privacy`.
- **Textes** : nom (Klasso), sous-titre, description, mots-clés, catégorie
  (Éducation), classification d'âge.

### Données à déclarer (App Privacy chez Apple, Data safety chez Google)

| Catégorie du formulaire   | Dans Klasso                                                   | Liée à la personne |
| ------------------------- | ------------------------------------------------------------- | ------------------ |
| Coordonnées               | Nom, adresse e-mail, téléphone du compte                      | Oui                |
| Santé                     | Allergies, visites à l'infirmerie, vaccins d'un enfant        | Oui                |
| Informations financières  | Factures et paiements de l'école, jamais un numéro de carte   | Oui                |
| Contenu de l'utilisateur  | Messages, photos, documents joints                            | Oui                |
| Identifiants              | Identifiant du compte, adresse de notification de l'appareil  | Oui                |
| Diagnostics               | Page qui a cassé, système et version (`/api/crash-reports`)   | Non                |

Tout sert au fonctionnement de l'application : ni publicité, ni suivi d'une application à l'autre. Les
échanges sont chiffrés (HTTPS), et chacun supprime son compte depuis son profil.

---

## 5. Soumission

### iOS (App Store Connect)
1. Crée l'app dans **App Store Connect** avec le bundle `tn.klasso.app`.
2. Renseigne fiche + **App Privacy** (déclaration des données collectées) + captures.
3. Complète `eas.json` › `submit.production.ios` : `appleId`, `ascAppId`, `appleTeamId`.
4. `eas submit --profile production --platform ios` (ou laisse EAS uploader après build).
5. Soumets pour **review** depuis App Store Connect.

### Android (Play Console)
1. Crée l'app dans **Play Console** (package `tn.klasso.app`).
2. Remplis **Data safety**, contenu, captures, *feature graphic*.
3. Crée un **service account** Google + télécharge la clé JSON →
   `apps/mobile/google-service-account.json` (déjà *gitignored* via `*.jks`… ⚠️
   ajoute-le explicitement à `.gitignore`, NE PAS committer la clé).
4. `eas submit --profile production --platform android` (track **internal** d'abord).
5. Promeus *internal → closed/open testing → production* après validation.

---

## 6. Mises à jour ultérieures

- Toute correction passe par un nouveau build, une nouvelle soumission et une
  nouvelle review : les mises à jour à distance (`eas update`) ne sont **pas**
  installées dans l'app.
- Pour les avoir (corrections JS/UI sans review) : installer `expo-updates` et
  donner un canal à chaque profil, **avant** la première publication. Une app
  déjà installée ne peut pas les recevoir après coup.

---

## ✅ Checklist avant 1ʳᵉ soumission

- [ ] App testée sur device réel (Expo Go + build preview) — login, rôles, langues.
- [ ] Notifications Android : Firebase déclaré, une notification reçue sur un vrai téléphone.
- [ ] Formulaires avec le clavier ouvert, et fenêtres sur iPhone : vérifiés sur de vrais appareils.
- [ ] Suppression du compte montrée au contrôle des stores : *Profil → Sécurité → Supprimer mon compte*.
- [ ] `api.klasso.tn` opérationnel + CORS app OK.
- [ ] `EAS_PROJECT_ID` configuré.
- [ ] Icône et écran de lancement vus sur un vrai téléphone (build preview).
- [ ] Politique de confidentialité en ligne.
- [ ] Captures d'écran iOS + Android + feature graphic Android.
- [ ] `eas.json` submit rempli (Apple IDs / service account Google).
- [ ] Build `production` réussi sur les 2 plateformes.
- [ ] Fiches store complètes (App Privacy / Data safety).
