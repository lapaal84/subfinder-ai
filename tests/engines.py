"""Motorval för webbläsartester. ENGINES=chromium eller ENGINES=webkit begränsar körningen."""
import os
names=os.getenv('ENGINES','chromium,webkit').split(',')
assert set(names)<={'chromium','webkit'},names
def selected(pw):
 return [getattr(pw,n) for n in names]
def skipped(what):
 # Uteblivna prov ska synas i loggen och får aldrig räknas som godkända.
 for n in ['chromium','webkit']:
  if n not in names:print('INTE KÖRT ·',n,'·',what,flush=True)
def not_run(engine,what):print('INTE KÖRT ·',engine,'·',what,flush=True)
