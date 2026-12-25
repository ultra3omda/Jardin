# EducaKids Export & Audit

Scrapling tool to export data + audit `admin.educakids.tn` for migration to Klasso.
Runs in WSL Ubuntu (Windows Smart App Control blocks lxml).

## Setup (once)
```bash
wsl bash -lc "cd /mnt/c/Users/ultra/Desktop/Projets/ecole-saas/tools/educakids-export && pip install -r requirements.txt"
cp .env.example .env   # then fill EDUCAKIDS_IDENTIFIANT / EDUCAKIDS_PASSWORD
```

## Run
```bash
# Phase 1 — discovery + audit (read-only)
wsl bash -lc "cd /mnt/c/Users/ultra/Desktop/Projets/ecole-saas/tools/educakids-export && python run.py --phase discover"

# Phase 2 — extraction (after reviewing output/audit/site-map.json)
wsl bash -lc "cd /mnt/c/Users/ultra/Desktop/Projets/ecole-saas/tools/educakids-export && python run.py --phase extract"
```

## Export for Klasso

What `docs/educakids/import.md` imports. This is what the workflow « Import EducaKids → Klasso » runs.

```bash
python run.py --phase socle   # pupils, teachers, cash and cheque spreadsheets
python genre_rescrape.py      # then the sex of each pupil, whose column is found by its content
```

- **All or nothing**: a class or a spreadsheet that fails to load stops the run, and names its id. Nothing
  half-done is left for the import to take.
- `output/data/manifest.json` is written last: the day of the extraction, the pupils of each group, the
  rows of each file. The import stops at an export that has none, or that does not match it.
- What is printed is counts and ids, never a name: the logs of the workflow are public. `output/` holds
  real children: it is ignored by Git, delete it after use.

## Tests

They need neither the site nor `xlrd`, and their pages are invented: never paste a real one.

```bash
wsl bash -lc "cd /mnt/c/Users/ultra/Desktop/Projets/ecole-saas/tools/educakids-export && pytest -v"
```
