# Les quatre langues de Klasso

Klasso se lit en **français**, **anglais**, **espagnol** et **arabe** (de droite à gauche), sur le
site comme dans l'application mobile. Un écran est terminé quand il se lit entièrement dans les
quatre langues : aucun texte ne s'écrit dans un composant.

## Où sont les textes

| | Site (`apps/web`) | Application (`apps/mobile`) |
|---|---|---|
| Fichiers | `messages/<langue>/<domaine>.json` | `lib/i18n/locales/<langue>/<domaine>.json` |
| Bibliothèque | next-intl 4 (syntaxe ICU) | i18next 23 |
| Clés vérifiées par TypeScript | `types/messages.d.ts` | `types/translations.d.ts` |

Un **domaine** est une partie du produit : `homework`, `journal`, `canteen`… Trois domaines servent
partout : `common` (boutons, listes, attente), `fields` (formulaires, élèves à choisir) et `errors`
(ce qui échoue). Avant d'écrire un texte, regarder s'il n'y est pas déjà.

Les phrases des refus de l'API sont communes au site et à l'application :
`packages/shared/src/refusals/<langue>.json`, une phrase par `code`. Un nouveau code y a sa phrase dans
les quatre langues ; un test de l'API le vérifie. Un refus qui nomme quelqu'un, une classe ou un jour
s'écrit dans `packages/shared/src/named-refusals-texts.ts`, et l'API envoie ce qu'il nomme à côté du
code. Un refus qui parle d'élèves, de classes ou d'enseignants a sa seconde phrase, pour un jardin
d'enfants, sous le même code dans `refusals/nursery/<langue>.json`.

L'API écrit elle-même ce que le site et l'application se contentent de montrer, dans la langue de la
personne qui lit :

- `apps/api/src/imports/texts` : les colonnes, les modèles et les remarques d'un fichier à importer ;
- `apps/api/src/notifications/delivery/texts` : les avis envoyés aux familles et à l'équipe ;
- `apps/api/src/common/email/templates` : les e-mails des comptes.

Chaque action écrite dans le journal d'activité (`AuditTrailService.record`) a son nom dans
`activityJournal.actions` et, si elle concerne une école, sa place dans `SCHOOL_ACTIONS`
(`apps/web/components/audit/action-names.ts`) : un test de l'API le vérifie.

`messages/<langue>/index.ts` rassemble les domaines d'une langue ; il change quand un domaine est
ajouté. Une page publique ne reçoit que ses textes (`<PageTexts domains={['landing']}>`) ; les pages
des personnes connectées reçoivent toute leur langue en une fois (`<AppTexts>`).

## Écrire un écran du site

```tsx
const t = useTranslations('homework');
const { day, money } = useFormats();

<h1>{t('title')}</h1>
<p>{t('dueOn', { day: day(homework.dueDate) })}</p>
```

- **Une phrase entière par texte.** Jamais de morceaux collés (`Aucun ${nom} trouvé`) : l'ordre des
  mots, le genre et l'accord changent d'une langue à l'autre.
- **Ce qui se compte** est un texte par langue, pas un `s` ajouté. En arabe il y a six formes :

  ```json
  "count": "{count, plural, one {{count} devoir} other {{count} devoirs}}"
  "count": "{count, plural, zero {لا توجد واجبات} one {واجب واحد} two {واجبان} few {{count} واجبات} many {{count} واجبًا} other {{count} واجب}}"
  ```

- **Un nom après « de ».** « Le compte d'Amine », « le compte de Nour » : le texte français écrit
  `{ofName}`, les autres langues `{name}`, et l'écran donne les deux avec `whose(name)` de
  `@ecole-saas/shared`. Un test refuse « de {name} ».

  ```tsx
  t('closeQuestion', whose(name)) // fr « Désactiver le compte {ofName} ? », es « ¿Desactivar la cuenta de {name}? »
  ```

- **École ou jardin d'enfants.** Un texte qui parle d'élèves, de classes ou d'enseignants contient
  ses deux phrases et se lit avec `useSchoolTexts` à la place de `useTranslations` :

  ```json
  "newClass": "{schoolType, select, kindergarten {Nouveau groupe} other {Nouvelle classe}}"
  ```

- **Dates, heures, montants, listes** : `useFormats()` (`day`, `longDay`, `dayOf`, `time`, `moment`,
  `ago`, `money`, `number`, `list`). Jamais `'fr-FR'`, `toLocaleDateString`, `toFixed` ni ` DT`.
- **Formulaires** : `useSchemaResolver(schema)` à la place de `zodResolver(schema)`. Les règles
  courantes (obligatoire, trop court, adresse e-mail…) ont déjà leur phrase dans `fields.errors` ; une
  règle propre à un formulaire la nomme avec `say('endBeforeStart')`. Un schéma ne contient aucune
  phrase.
- **Refus de l'API** : `useErrorMessage()`. Dans l'application, `error.message` est déjà la phrase dans
  la langue du lecteur.
- **Fonction hors d'un composant** : elle reçoit `t` (`TextsOf<'homework'>`), elle ne le cherche pas.
- Une page qui affiche des textes est un composant client (`'use client'`) dans `(app)`.
- Dans une phrase ICU, l'apostrophe droite se double juste avant `{`, `}` ou `<` : `l''{name}`.
- En français, l'espace devant « : ; ? ! » et dans les guillemets s'écrit comme une espace ordinaire. Le site et
  l'application la rendent insécable au chargement (`holdFrenchSpaces`), pour qu'aucun signe ne commence une ligne.

Dans l'application mobile, les règles sont les mêmes avec `useTranslation()` ; un texte qui compte
s'écrit `count` et `count_plural` (`count_0` à `count_5` en arabe), et `formatDay`, `formatAmount`,
`listOf` jouent le rôle de `useFormats`. Les mots d'un jardin d'enfants y sont dans un fichier à part,
`nursery.json`, sous la même clé que le texte de l'école : `students.title` se lit « Enfants » dès que
la session est celle d'un jardin d'enfants, sans rien changer à l'écran. Un test réclame cette seconde
phrase pour tout texte qui parle d'élèves, de classes ou d'enseignants.

## De droite à gauche

- Marges et positions **logiques** : `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`,
  `border-s` ; jamais `ml-`, `mr-`, `left-`, `text-left`.
- Une flèche « retour » ou « suite » est une icône avec `rtl:rotate-180`, jamais le caractère `←`.
- Les liens du site viennent de `@/i18n/routing` : ceux de `next/link` perdent la langue.
- Ce qui reste écrit de gauche à droite dans une phrase arabe (adresse e-mail, numéro de téléphone,
  code) porte `dir="ltr"`.
- Un numéro ou une référence passé comme variable à une phrase va par `asWritten` de
  `@ecole-saas/shared` : sans lui, « الفاتورة 2026-000123 » s'affiche `000123-2026`. Pas dans le nom
  d'un fichier, ni dans ce qui est envoyé à l'API.
- Une date ou une année écrite pour montrer comment la taper se retourne aussi : `2026-10-15` se lit
  `15-10-2026`. Elle s'écrit `\u20682026-10-15\u2069` (vérifié par les tests des textes).
- Un texte tapé par quelqu'un (note, motif, message) s'affiche avec `WrittenText`
  (`components/ui/written-text`) : il garde ses retours à la ligne, et chaque paragraphe suit le sens
  de sa langue.

## Le ton

- Des phrases simples, avec une majuscule au début seulement. Pas de mots en capitales, pas de
  « A · B · C », pas de flèche au bout d'un bouton.
- Un bouton dit ce qu'il fait et garde son nom : « Archiver » mène à « Élève archivé. ».
- Une erreur dit ce qui s'est passé et quoi faire. Une liste vide dit comment commencer.
- Anglais britannique ; espagnol au tutoiement ; arabe standard, au masculin singulier de politesse
  (`اختر`, `اكتب`) dans les phrases, et au nom d'action (`إضافة`, `حذف`) sur les boutons.

## Vocabulaire

Le même mot partout, sur le site comme dans l'application.

| Français | Anglais | Espagnol | Arabe |
|---|---|---|---|
| élève | student | alumno | تلميذ (تلاميذ) |
| classe | class | clase | قسم (أقسام) |
| enseignant | teacher | profesor | معلّم (معلّمون) |
| parent | parent | familiar, familia | وليّ (أولياء) |
| direction | school management | dirección | الإدارة |
| équipe | staff | equipo | الفريق |
| établissement | school | centro | مؤسسة |
| code de l'établissement | school code | código del centro | رمز المؤسسة |
| *enfant* (jardin) | child (children) | niño | طفل (أطفال) |
| *groupe* (jardin) | group | grupo | مجموعة (مجموعات) |
| *animateur* (jardin) | educator | educador | منشّط (منشّطون) |
| *tranche d'âge* (jardin) | age group | franja de edad | الفئة العمرية |
| note | mark | nota | عدد (أعداد) |
| évaluation | assessment | evaluación | تقييم (تقييمات) |
| bulletin | report card | boletín | بطاقة أعداد |
| période, trimestre | term | periodo, trimestre | فترة، ثلاثي |
| matière | subject | asignatura | مادة (مواد) |
| coefficient | coefficient | coeficiente | ضارب |
| barème | maximum mark | nota máxima | العدد الأقصى |
| devoirs | homework | deberes, tarea | واجبات |
| emploi du temps | timetable | horario | جدول الأوقات |
| créneau | lesson | sesión | حصة (حصص) |
| appel | roll call | pasar lista | المناداة |
| absence, retard | absence, late arrival | ausencia, retraso | غياب، تأخير |
| journal, entrée | journal, entry | diario, entrada | يوميات، تدوينة |
| observation | observation | observación | ملاحظة |
| discipline | behaviour | disciplina | السلوك |
| incident | incident | incidente | حادثة |
| cantine | canteen | comedor | المطعم المدرسي |
| menu, régime | menu, diet | menú, dieta | قائمة، نظام غذائي |
| dossier de santé | health record | ficha de salud | ملف صحي |
| ligne, arrêt (bus) | line, stop | línea, parada | خط، محطة |
| annonce | announcement | aviso | إعلان |
| rendez-vous | appointment | cita | موعد |
| calendrier | calendar | calendario | رزنامة |
| frais | fee | cuota | رسم (رسوم) |
| facture | invoice | factura | فاتورة (فواتير) |
| échéance (ce qui est dû) | instalment | plazo | قسط (أقساط) |
| échéance (la date) | due date | vencimiento | تاريخ الاستحقاق |
| paiement | payment | pago | دفعة (دفوعات) |
| relance | reminder | recordatorio | تذكير |
| caisse | cash desk | caja | الصندوق |
| dépense | expense | gasto | مصروف (مصاريف) |
| fournisseur | supplier | proveedor | مورّد (مورّدون) |
| impayés | unpaid | impagos | المبالغ غير المدفوعة |
| abonnement, formule (Klasso) | subscription, plan | suscripción, plan | اشتراك، صيغة |
| fiche de paie | payslip | nómina | بطاقة خلاص |
| exercice (sécurité) | drill | simulacro | تمرين |

« Klasso » s'écrit **كلاسو** en arabe.

## Ce qui est vérifié

- `lib/i18n/__tests__/texts.test.ts` : chaque langue a les mêmes textes, les mêmes variables, ses
  propres formes du nombre, et aucune phrase restée en français.
- `lib/i18n/__tests__/fixed-texts.test.ts` : aucun fichier ne contient de texte écrit en dur, sauf
  ceux de `still-in-french.json`, la liste des écrans qui restent à traduire. Elle ne peut que
  raccourcir.
- Les tests d'un composant le montrent dans les vrais textes français ; un texte absent fait échouer
  le test. `renderInLocale(<Écran />, 'ar')` puis `latinWords(container)` prouvent qu'un écran se
  lit entièrement en arabe.

Les mêmes tests existent pour l'application mobile.

## Ajouter une langue

Son code dans `apps/web/i18n.ts` et `apps/mobile/lib/i18n`, une copie du dossier `fr` traduite, ses
formats dans `packages/shared/src/calendar.ts` (`intlLocaleOf`) et `money.ts`. Les tests ci-dessus
disent ce qui manque.
