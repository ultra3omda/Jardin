"""Writes pages/INDEX.md: every page of the site and every screen of the app, each under the sheet that rules it.
   Fails when a screen has no sheet.   python design-system/klasso/build-index.py   (from the repository root)"""
import io, os, re, sys

SHEETS = [  # (file, title, patterns for the site, patterns for the app); first match wins
    ('authentification', 'Entrer dans Klasso', [r'^/(login|register|forgot-password|reset-password|verify-email)$', r'^/t/'], [r'^/login$', r'^/forgot-password$', r'^/school-code$', r'^/$']),
    ('premiers-pas', 'Premiers pas', [r'^/onboarding$'], [r'^/setup$', r'^/welcome$']),
    ('site-public', 'Site public', [r'^/$', r'^/legal/', r'^/\[\.\.\.rest\]$'], []),
    ('console-klasso', 'Console de Klasso et commerciaux', [r'^/admin', r'^/commercial'], [r'^/commercial']),
    ('appel-presences', 'Appel et présences', [r'^/absences$'], [r'^/classes/attendance/', r'^/parent/attendance$']),
    ('cahier-de-liaison', 'Cahier de liaison', [r'^/(journal|activities|observations)$'], [r'^/life$', r'^/parent/(activities|observations)$', r'^/manage/(activities|observations)$']),
    ('messagerie', 'Messages, annonces, notifications', [r'^/messages', r'^/announcements$', r'^/notifications$'], [r'^/messages', r'^/notifications$', r'^/manage/announcements$']),
    ('facturation-paiements', 'Factures et paiements', [r'^/(billing|payments|frais|caisse)', r'^/(depenses|fournisseurs)$'], [r'^/parent/payments$', r'^/manage/(finance|unpaid|caisse)$']),
    ('emploi-du-temps', 'Emploi du temps, calendrier, rendez-vous', [r'^/(schedule|calendar|appointments)$'], [r'^/classes/schedule$', r'^/parent/(schedule|calendar|appointments)$', r'^/manage/appointments$']),
    ('notes-bulletins', 'Notes, devoirs, bulletins', [r'^/(notes|evaluations|bulletins)$', r'^/homework', r'/grades$', r'/bulletin$'], [r'^/pedagogy', r'^/bulletin/', r'^/parent/homework$']),
    ('vie-scolaire', 'Cantine, transport, santé, discipline, sécurité', [r'^/canteen', r'^/(transport|health|discipline|security)$'], [r'^/parent/(canteen|health|discipline|transport)$', r'^/manage/(canteen|transport|health|discipline|security)$']),
    ('ressources-humaines', 'Équipe et dossier personnel', [r'^/(hr|mon-dossier)$'], [r'^/manage/(hr|my-file)$']),
    ('parametres', 'Paramètres de l’école', [r'^/settings/', r'^/(imports|grade-periods)$'], [r'^/manage/(settings|subjects|imports)$']),
    ('profil', 'Profil et compte', [r'^/profile$'], [r'^/profile$']),
    ('accueil-parent', 'Accueil du parent et fiche de l’enfant', [r'^/children/'], []),
    ('eleves-classes', 'Élèves, classes, familles, équipe', [r'^/(students|classes|enrollments|teachers|parents)'], [r'^/students', r'^/classes$', r'^/manage/(classes|directory)$']),
    ('accueil-direction', 'Accueil de la direction et de l’équipe', [r'^/dashboard$'], [r'^/dashboard$', r'^/manage$']),
]
EXTRA = {  # sheets that rule a view of a route listed elsewhere, or no route at all
    'accueil-parent': 'Aussi : `/dashboard` quand un parent est connecté, et l’onglet « Mon enfant » du mobile (`/students`).',
    'accueil-enseignant': 'Régit `/dashboard` quand un enseignant, un éducateur ou un membre du personnel est connecté (site et mobile).',
    'navigation': 'Régit ce qui entoure toutes les pages : menu, barre du haut, onglets du bas, recherche, cloche.',
}

def routes(root, leaf):
    found = []
    for folder, _, files in os.walk(root):
        for name in files:
            if not re.fullmatch(leaf, name): continue
            path = os.path.relpath(os.path.join(folder, name), root).replace(os.sep, '/')
            path = re.sub(r'\.tsx$', '', path)
            path = re.sub(r'(^|/)(page|index)$', '', path)
            path = '/' + '/'.join(p for p in path.split('/') if p and not re.fullmatch(r'\(.*\)', p) and p != '[locale]')
            found.append(path)
    return sorted(set(found))

web = routes('apps/web/app/[locale]', r'page\.tsx')
app = [r for r in routes('apps/mobile/app', r'(?!_layout|\+).*\.tsx') ]
placed = {name: ([], []) for name, *_ in SHEETS}
lost = []
for side, (all_routes, column) in enumerate(((web, 2), (app, 3))):
    for route in all_routes:
        for sheet in SHEETS:
            if any(re.search(p, route) for p in sheet[column]):
                placed[sheet[0]][side].append(route); break
        else: lost.append(('site' if side == 0 else 'mobile', route))
if lost:
    sys.exit('Sans fiche : ' + ', '.join(f'{s} {r}' for s, r in lost))

out = ['# Les fiches par vue', '',
       f'{len(web)} pages du site et {len(app)} écrans du mobile, chacun rangé dans une fiche. Fichier écrit par `build-index.py` : ne pas le corriger à la main.', '',
       '| Fiche | Vue | Site | Mobile |', '|---|---|---|---|']
names = {s[0]: s[1] for s in SHEETS}; names.update({'accueil-enseignant': 'Accueil de l’enseignant et du personnel', 'navigation': 'Menu, barres et recherche'})
order = ['navigation', 'authentification', 'premiers-pas', 'accueil-direction', 'accueil-enseignant', 'accueil-parent', 'eleves-classes', 'appel-presences', 'cahier-de-liaison',
         'messagerie', 'notes-bulletins', 'emploi-du-temps', 'vie-scolaire', 'facturation-paiements', 'ressources-humaines', 'profil', 'parametres', 'console-klasso', 'site-public']
assert set(order) == set(names), set(order) ^ set(names)
for name in order:
    w, a = placed.get(name, ([], []))
    out.append(f'| [`{name}.md`]({name}.md) | {names[name]} | {len(w) or ""} | {len(a) or ""} |')
for name in order:
    w, a = placed.get(name, ([], []))
    out += ['', f'## {names[name]} — `{name}.md`', '']
    if name in EXTRA: out += [EXTRA[name], '']
    if w: out += ['Site : ' + ', '.join(f'`{r}`' for r in w), '']
    if a: out += ['Mobile : ' + ', '.join(f'`{r}`' for r in a), '']
    while out[-1] == '': out.pop()
missing = [n for n in order if not os.path.exists(f'design-system/klasso/pages/{n}.md')]
io.open('design-system/klasso/pages/INDEX.md', 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')
print(len(web), 'pages,', len(app), 'écrans ;', 'fiches à écrire :', ', '.join(missing) or 'aucune')
for name in order: print(f'  {name}: {len(placed.get(name, ([], []))[0])} + {len(placed.get(name, ([], []))[1])}')
