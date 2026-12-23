# Hotmodell 0.7.6

## Vad appen kan komma åt

| Uppgift | Var den behandlas | Lagring | Lämnar enheten |
|---|---|---|---|
| Google-åtkomst (token) | Inloggningsflik, huvudflik under överlämningen, sedan bara arbetaren | Aldrig på disk | Google |
| Mejl, ämnesrader, avsändare | En arbetare per konto | Aldrig på disk | Nej |
| Analysresultat och kundnummer | Arbetare och huvudflik | Bara i sessionen | Bara om användaren kopierar |
| Kontoutdrag | Huvudflik | Aldrig på disk | Nej |
| Härledda bankserier | Huvudflik | Krypterat, frivilligt | Bara via egen exportfil |
| Lösenfras | Huvudflik, kortvarigt | Aldrig | Nej |

## Tillåtna nätmål

| Mål | Syfte | Spärr |
|---|---|---|
| Egen webbplats (GitHub Pages) | Appfiler | CSP, hashkontroll |
| accounts.google.com/gsi | Inloggning, bara i inloggningsfliken | CSP |
| gmail.googleapis.com/gmail/v1/users/me/ | Läsning | Adresskontroll i koden och CSP |
| oauth2.googleapis.com/revoke | Återkallelse (nytt i 0.7.6) | Fast adress och CSP |
| graph.microsoft.com, login.microsoftonline.com | Microsoft, inte konfigurerat | Adresskontroll och CSP |

Sidan själv har `connect-src 'none'`. Arbetarens CSP läggs på av service workern. **Vid allra första besöket, innan den är aktiv, gäller bara adresskontrollen i koden.**

## Hot och skydd

| Hot | Skydd | Kvarstående risk |
|---|---|---|
| Fientlig HTML, skript, spårningsbilder i mejl | Ingen DOM-tolkning, bara text, `textContent`, CSP | Låg |
| Mejl som låser analysen (ReDoS) | Linjär tolkning, storlekstak, fuzztest | Låg. 0.7.5 kunde låsas 16 s av 200 000 blanksteg |
| Dolda instruktioner i mejl | Mejltext tolkas aldrig som kommandon, ingen AI | Låg |
| Nätfiske och förfalskad avsändare | Osäker källa ger inga fält eller länkar, bara förvalda länkar | Medel. Bedömningen är heuristisk |
| ZIP-bomb, falska storlekar, sökvägar | Tak för fil, uppackad storlek, antal, kvot, namn och XML-element | Låg |
| Kalkylbladsformler | Formelceller ignoreras, ingen CSV-export finns | Låg |
| Stulen enhet med sparat minne | AES-256-GCM, PBKDF2 med 600 000 varv | Svag fras kan gissas offline |
| Skadlig kod på samma domän | CSP och SRI i appen | **Hög konsekvens.** Se nedan |
| Skadligt webbläsartillägg eller komprometterad enhet | Inget | Kan inte lösas av appen |
| Komprometterat GitHub-konto | Hashar skyddar mot blandade filer, inte mot en ny skadlig version | Använd tvåfaktorsinloggning |
| Stulen token | Bara i minnet, läsbehörighet, en timme, återkallelse | Medel |

## Öppna strukturella risker

1. Adressen lapaal84.github.io delas av alla projekt på samma GitHub-konto. Ett annat projekt där kan i princip nå samma IndexedDB och cache. En egen domän för enbart SubFinder tar bort risken.
2. GitHub Pages kan inte sätta egna huvuden. Skydd mot inbäddning (`frame-ancestors`) saknas därför.
3. Googles inloggningsskript kan inte låsas med SRI, eftersom Google ändrar det löpande. Det laddas bara i den separata inloggningsfliken.
4. JavaScript kan inte garantera att minne skrivs över.
