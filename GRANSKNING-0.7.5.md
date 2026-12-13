# Granskning 0.7.5 · Smart Memory

Utvecklingsgren codex/smart-memory-0.7.5 från main 9010f77, version 0.7.4. Granskningsunderlag 2026-12-13. Publicering avvaktar uttryckligt godkännande och kontroll av Google-villkor.

## Förändring och säkerhet

Tidigare försvann analysen när fliken stängdes. Med [Smart Memory](SMART-MEMORY.md) kan användaren välja ett krypterat kontoavgränsat analysminne, lokalt återställa resultat, återansluta och stämma av urvalet. Sparningen omfattar även negativa resultat. Bankserier kräver ett eget val. Kopia, radering, inaktivitetslås och status ingår. Lösenfras och nyckel skrivs aldrig till databasen. Bara godkända analysfält lämnar sessionen för kryptering.

Kön skiljer sig från 0.7.4 bara genom versionen. Befintligt Gmail-ID, läsbehörighet, nätpolicy och OAuth-flöde bevaras. Service worker använder nio hashkontrollerade statiska filer. Dynamiska svar och IndexedDB ingår inte i offlinepaketet. Ny version i diagnostik, cache, skript och integritetsskydd. Ingen ny server, fakturering eller tredjepart. Se [kvotkontroll och testlogg](TESTRESULTAT.md).

## Resultat och reproduktion

| Kontroll | Utfall |
|---|---|
| Node 24, kör varje tests/*.cjs från projektroten | 146 godkända, därav 139 tidigare och sju nya. Krypto, fel fras, manipulerad eller saknad del, versionsfel, fälturval, negativa träffar, historik och ändrade etiketter. Även tidigare tester för 404, behörigheter, fler konton, kvotfel, klassificering, bank och uppsägning. |
| python tests/test_app.py och python tests/test_mail.py | Godkända i Chromium 156 och WebKit 26.5. Lokala syntetiska importer, 320, 390 och 820 px, simulerad OAuth, kontoseparation, återanslutning och resultatkort. |
| SMART_TEST=1 python tests/test_mail.py | Lokalt IndexedDB, riktig Web Crypto, simulerad Gmail. Godkända prov för sparning, fel fras, offlinegranskning utan inloggning, synk, separat bankval, export, import, radering, lås, två flikar, versionskonflikt, avbruten transaktion och simulerad kvotbrist. |
| python tests/test_upgrade.py | Åtta uppgraderingar 0.6.1 till och med 0.7.4 mot 0.7.5 i Chromium, inklusive offline och skadade filer. Startfel och fortsatt bankfunktion i båda motorerna vid 390 och 820 px. Godkänt. |
| python tools/seal.py och python tests/test_project.py | Försegling, version, interna dokumentlänkar och statiska paket godkända. Jämförelse med 9010f77 av OAuth, CSP, nätpolicy och identifierare. |
| SMART=1 node --expose-gc tools/bench.cjs | Fyra storlekar till 50 000, inga oväntade innehållshämtningar. Se [tabeller och metod](PRESTANDA-0.7.5.md). |

## Återstående kontroller

- Google tillåter inte godtyckliga permanenta kopior. Bekräfta att dessa strukturerade analyser, kontouppgifter, ID:n och säkerhetskopior får lagras på avsett sätt. Inget verifierat godkännande. Läs [underlag och hotbild](SMART-MEMORY.md).
- Prova med fysisk iPad och iPhone, verklig OAuth, två egna konton, Safari, privat läge och hemskärmsläge. Testa omstart av hela enheten, lagringstryck, inaktivitetslås, byte av konto, lång sökning, återställning från Filer och borttagning utan att publicera privata uppgifter.
- Sessionens senaste osparade grupp kan behöva göras om. Vid oförenligt format avvisas kopian. Det finns ingen äldre version av analysdatabasen att migrera från. Vid byte av regler krävs kompatibilitetsprov. Övriga begränsningar finns i [kända problem](KANDA-PROBLEM.md). Granskningen är intern, ingen oberoende kryptografisk revision har genomförts.
