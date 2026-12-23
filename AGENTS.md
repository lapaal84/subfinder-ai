# SubFinder AI · permanenta arbetsinstruktioner

Hjälp människor hitta glömda abonnemang, förstå verklig kostnad och själva avsluta rätt avtal. Prioritera träffsäkerhet, säkerhet, begriplig svenska och gratis lokal drift. Hellre okänd kostnad än en felaktig besparing.

## Arbetsfördelning sedan 0.7.6

Claude programmerar, testar och rättar. Codex granskar kod, säkerhet och tester oberoende. ChatGPT leder projekt, krav och planering. GitHub är gemensam källkod och projektminne. Användaren provar på enhet och ger slutgiltigt godkännande. AI Fusion används inte. Målet är 0 kr i extra kostnader.

## Innan utveckling

1. Läs AGENTS.md.
2. Läs [OVERLAMNING.md](OVERLAMNING.md).
3. Kontrollera aktuell version, Git-status, utvecklingsgren, main och PR.
4. Läs relevanta avsnitt i [PROJEKTMEMORY.md](PROJEKTMEMORY.md).
5. Kontrollera [kända problem](KANDA-PROBLEM.md).
6. Kontrollera [tidigare beslut](BESLUT.md).
7. Kontrollera berörda regressionstester i tests/ och [testloggen](TESTRESULTAT.md).
8. Öppna annan dokumentation endast vid behov. Läs berörda dokument före kodändringar.

## Under utveckling

Arbeta på separat gren från kontrollerad main. Dokumentera beslut, upptäckta problem, ändringar och resultat vid varje etapp. Testa efter varje etapp och rätta regressioner innan nästa. Gör små återupptagbara commits med uppdaterat projektminne. Vid avbrott ange exakt läge, teststatus och nästa steg i överlämningen.

## Arkitektur och skydd som ska bevaras

- Statisk PWA. index.html sköter bankimport och lokal analys. Skydda Handelsbanken, XLSX, CSV, ZIP, svenska datum och belopp samt manuell granskning. Ingen extern AI, betaltjänst, spårning eller nätåtkomst för bankdata.
- email.js hanterar konton och resultat. mail-worker.js läser och analyserar per konto. Behåll Gmail-klient-ID, officiell OAuth med enbart läsning, flera samtidiga konton, mail-queue.js, adaptiv kvothantering, alla mappar, avbrott, återupptagning och diagnostik. Skjut upp övriga leverantörer.
- Behandla mejl som opålitliga. Inga automatiska länkar, bilagor, bilder, uppsägningar eller utskick. Bara förvalda officiella mål genom användartryck. Visa källa, osäkerhet och avtalsgränser. Ingen beräkning på reklam, lån eller engångsköp.
- Endast flyktig åtkomst. Kunddata är flyktiga som standard. Läs [Google-granskningen](GOOGLE-POLICY-0.7.5.md). Gmail och alla härledda e-postuppgifter är sessionsbundna. Behåll spärr i lagringskod och gränssnitt även vid import av kopia. Ingen återaktivering före verifierade villkor, ny granskning och godkännande. Krypterat bankminne kräver separat val. Inga kontokopplingar i bankminnet. Inga råmejl, kontoutdrag eller token i lagring eller säkerhetskopia. Samla aldrig in lösenord, engångskoder eller återställningsuppgifter. GitHub är offentligt. Inga privata mejl, adresser, kontonamn, kund-, person- eller ordernummer, kontoutdrag, transaktioner, känsliga abonnemang, skärmbilder, token eller klienthemligheter i filer, rapporter, tester eller historik. Använd syntetiska exempel och anonymiserade aggregat.
- Bevara touch, läsbarhet, popupflöde och offlinefunktion på iPhone/iPad. Testa Node-sviter, Python/Playwright i Chromium och WebKit samt cachebyte. Skilj alltid simulering från fysisk Safari. Behåll CSP, SRI och atomisk offlineinstallation. Synka versionsmarkörer i HTML, JS, diagnostik och sw.js. Kör även POLICY_TEST=1 python tests/test_mail.py på produktionskoden. SMART_TEST=1 är ett separat syntetiskt experiment med spärren avstängd endast i en temporär testkopia. Ändra integritetsfiltret bara i shield.js. Kör python tools/seal.py efter sista appändringen och kontrollera hasharnas reproducerbarhet.

## Efter utveckling

Uppdatera [projektminne](PROJEKTMEMORY.md), [historik](CHANGELOG.md), [plan](ROADMAP.md), [testlogg](TESTRESULTAT.md), [problem](KANDA-PROBLEM.md), [beslut](BESLUT.md) vid behov och [överlämning](OVERLAMNING.md). Skriv GRANSKNING-version.md. Kontrollera interna länkar, sekretess och överensstämmelse med kod och faktiska tester. Länka i stället för att duplicera. Arkivera äldre detaljer i versionsrapporter. Leverera minne, kod och tester i samma PR. Ändra aldrig main eller publicerad app före uttryckligt godkännande.
