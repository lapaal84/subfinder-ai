# Archive Hunter · plan för 0.7.7

Lokal import av Google Takeout utan Gmail API. **Inget är implementerat i 0.7.6.** 0.7.6 har däremot gjort tolkningen linjär och samlat filtret i en återanvändbar modul.

## Flöde

1. Användaren väljer .mbox eller .zip. Filen läses med `File.stream()`, aldrig i sin helhet till minnet.
2. En ny arbetare, `archive-worker.js`, med CSP `connect-src 'none'`. Den ska inte kunna nå nätet alls.
3. ZIP packas upp strömmande. Zip64 krävs för filer över 4 GB.
4. MBOX delas vid rader som börjar med `From `. Varje meddelande får ett tak på 1 MB text, resten hoppas över.
5. Egen MIME-tolk för base64, quoted-printable och RFC 2047-rubriker. Bilagor hoppas över.
6. Samma `reviewMessage` som för Gmail. Bryt ut analysen till en delad fil med samma metod som shield.js.

## Avgränsningar

- Eget ursprung per import. Gmail-ID:n och API-resultat får aldrig blandas med arkivdata.
- Dubbletter mellan konton och arkiv hittas via `Message-ID` i minnet, därefter via befintlig `linkCopies`.
- Ingen permanent lagring förrän rättigheter och säkerhet har granskats separat.

## Storlekar att pröva

| Mejl | Antagen arkivstorlek | Fråga |
|---:|---:|---|
| 10 000 | 1 GB | Fungerar strömmad läsning i Safari från Filer? |
| 50 000 | 5 GB | Klarar iPad körningen utan att fliken laddas om? |
| 100 000 | 10 GB | Behövs uppdelning i flera pass? |

Klassificeringen av 50 000 små syntetiska mejl tog cirka 5 sekunder i Node. Läsning, uppackning och MIME-tolkning är omätta och väntas dominera. Storlekarna ovan är antaganden.

## Steg

1. Strömmande MBOX-läsare med syntetiska filer och tak.
2. MIME-tolk med fuzztest.
3. Strömmad ZIP och Zip64.
4. Gränssnitt, förlopp, avbrott.
5. Samordning med bankserier och dubbelräkningsskydd.
6. Fysiskt prov på iPad med syntetiskt arkiv.
