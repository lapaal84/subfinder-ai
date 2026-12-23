# Beslutslogg

Alternativ anges där de framgår av kraven. Historiska diskussioner utöver underlagen är okända.

| Beslut | Skäl och konsekvens | Omprövning |
|---|---|---|
| Gratis lokal analys i stället för extern AI | Integritet och kontroll över drift. Regler kräver underhåll | Vid nya lokala metoder som kan testas utan datadelning |
| Läsbehörighet, minne och separata konton | Begränsad exponering. Omladdning rensar arbetet | Beständig lagring endast efter separat godkännande |
| Delad anropskö och verifierat statiskt paket | Kvotincident och startproblem. Uppdatera versionsmarkörer och hashvärden tillsammans | Vid ändrade API-regler eller ny distributionsmodell |
| Förvalda länkar och manuella utkast | Motverkar nätfiske och oavsiktliga avslut. Vissa tjänster saknar direktlänk | När en officiell väg har verifierats |
| Precision före antal i 0.7.1 | Falska kostnader vilseleder. Osäkra träffar ska gå att granska | Efter anonymiserad verifiering på enhet |
| Separata bank- och mejlbelopp | Undvik dubbelräkning. Ingen kombinerad totalsumma | Vid avstämning i 0.8 |
| 0.7.1 · Pris och period ska höra ihop i samma meddelande | Att hämta period från annan träff kunde ge fel årsbelopp. Okänd kostnad visas hellre. Separera valutor och undvik växling utan kursunderlag | Vid spårbar avstämning i 0.8 |
| 0.7.1 · Granskningsbar filtrering i stället för att utesluta Kampanjer | Riktiga kvitton kan ha etiketten. Manuell återställning ger möjlighet till kontroll utan automatiskt utkast | Vid återkommande fel i anonymiserade enhetsprov |
| 0.7.1 · Länkat minne i Git | Minska behovet av full konversationshistorik. Uppdatera i samma PR | När överlämningen blir lång eller en kontroll inte längre är aktuell |
| 0.7.2 · Ny gemensam vy, separat bankjämförelse bevarad | Enskilda bankrader saknade betalningsperiod. En entydigt kopplad serie får ge period och pris även vid registrering utan belopp. Den visar tjänst, inte kontoägare | Efter fysisk kontroll av missade serier och konkurrerande avtal |
| 0.7.2 · Räkna endast en kostnad vid möjligt överlapp | Otydliga kopplingar kan annars ge dubbel årskostnad. Summan kan bli för låg om två skilda avtal inte går att skilja åt | När användaren kan bekräfta eller avvisa en specifik koppling |
| 0.7.2 · Tidigare betalningsbesked kräver samma brevlåda och avtals-ID | Behåll hela kostnaden från ett enda kvitto. Undvik att skapa en avgift från lösa delar | Vid bättre verifiering av avtalsidentitet |

## 0.7.3 · avgränsad identifiering

- Fasta Gmail-termer och förvalda förmedlarnamn begränsar hämtning. Privat banktext, belopp, datum och referenser jämförs lokalt. Alternativet med bankfält direkt i sökfrågan skulle röja uppgifter. Ompröva ordlistan efter anonymiserade prov av missade registreringar.
- Använd samma kö och kontospecifika meddelande-ID:n. Strukturerade resultat kan återbrukas i arbetsminnet. En ny arbetare kan behöva göra om anrop. Ompröva minneskostnaden vid stora fysiska brevlådor.
- Behåll separat jämförelse och använd utdragets slut för tidsbedömning. En automatisk slutsats om uppsägning vid utebliven betalning är osäker. Utvärdera intervallgränser när representativa syntetiska fall finns.
- Uppdelning och manuella kontoval gäller i minnet. Avstå från automatisk sammanslagning och från externa betalnings-API:er. Ompröva integration endast vid separat godkännande och säkerhetsgranskning. [Portalunderlag](GRANSKNING-0.7.3.md).

## 0.7.4 · mätstyrd optimering

- Högst två parallella Gmail-anrop per konto efter stabil start. Fyra och åtta gav försumbar ytterligare vinst. Behåll avstånd per konto och gemensam kö. Ompröva efter fysisk latensmätning eller ändrade Google-kvoter.
- Individuella anrop. Batch ger samma kvotkostnad och mer komplicerad avbrottshantering. Förhandskontroll av samtliga rubriker kostar extra vid fullständig analys. Ompröva bara vid belagd vinst och separat CORS-, fel- och minnesprov.
- Fullständiga sammanfattningar inom kontoarbetarens livstid, återställda vid samma verifierade profil. Lista om ID:n och kontrollera ändringar med history.list. Bevarar alla lägen utan nya behörigheter. Vid hög minnesbelastning utvärdera begränsad cache före beständig lagring.
- Manuell OAuth genom användartryck. Visa tidigare resultat tills ny körning är komplett. Ingen permanent token eller tyst omstart. Ompröva först vid annan godkänd integritetsmodell. Se [underlaget](PRESTANDA-0.7.4.md).

## 0.7.5 · Smart Memory

- Separat godkännande i uppdraget för frivilligt krypterat analysminne. Sessionsläge är standard. Separat val för härledda bankserier minskar exponeringen. Klarlägg Google-villkor före publicering och vid ändrad lagring.
- Web Crypto och IndexedDB, revisionskontroll och krypterat manifest. Alternativet att skriva ett enda stort objekt vid varje uppdatering ger onödigt arbete. Ompröva delstorlek och minnesåtgång efter fysisk mätning.
- Ny inventering av ID:n efter omstart återanvänder analyser och undviker beständiga sidtoken. Tom historik efter 404 kräver ny hämtning. Vid ändrade regler krävs uttrycklig kompatibilitetsbedömning. Se [format och gränser](SMART-MEMORY.md).

## 0.7.5 · beslut efter integritetsgranskning 2026-12-13

Detta ersätter tidigare beslut om beständig Gmail-analys. Endast bankserier med separat aktivt val och manuella namn och klassificeringar för dessa får lagras i SF-BANK-1. Avtalsuppgifter, manuella val på mejlkort och Gmail-ID:n får inte gå till bankminnet. En generell tidsgräns kunde inte beläggas. Ingen sjudagarsregel antas. Inga äldre Gmail-kopior importeras. Ompröva efter skriftligt klarlagda villkor, förnyad säkerhetsgranskning och godkännande. Alternativ med [Takeout och källor](GOOGLE-POLICY-0.7.5.md).

## 0.7.6

- Tvåstegsläge som eget val. Grundlig är oförändrad, eftersom Balanserad i sällsynta fall kan missa avtal. Ompröva standardvalet efter fysisk jämförelse.
- Bara meningen med ett känsligt ord tas bort, inte hela mejlet, om det inte innehåller en faktisk kod. Den gamla regeln kastade riktiga kvitton.
- Återkallelse sker i arbetaren så att åtkomsten aldrig lämnar den. Bekräftelse med 401 underkändes av Codex, se nedan.
- Tidigt nekad åtkomst rensas efter tio minuter. Google skiljer inte återkallad från utgången åtkomst i svaret.
- Nätspärr för arbetaren via service worker, eftersom GitHub Pages inte kan sätta huvuden.
- Nya förmedlare visas utan länk tills en officiell adress har verifierats.
- Batchanrop införs fortfarande inte. De sparar ingen kvot.

## 0.7.6 · efter Codex-granskningen

- Osäkra kundnummer kasseras helt i stället för att maskeras delvis. Några legitima nummer försvinner hellre än att ett känsligt når ett utkast.
- Integritetsfiltret finns i tre egna kopior med en källa. Duplicering är priset för att ett modulfel inte ska ta bort skyddet. Ett test kräver att kopiorna är lika.
- Bara ett läsbart framgångssvar från Google bekräftar återkallelse. Detta ersätter beslutet om 401 ovan.
- Olika brevlådor kopplas bara av en stark gemensam referens. Osäkra kopior visas separat och räknas en gång tills användaren bekräftar.
- Sessionsval och bankminnesval är skilda knappar och skilda listor.
- Bara en flik i taget läser Gmail. Enklare och säkrare än att dela en räknare mellan flikar.

## 0.7.6 · omgång 3

- Känslig text i ett utkast stoppas och visas maskerad i stället för att maskeras tyst. Användaren ser vad som tas bort. Ersätter tidigare beteende.
- Avtalsidentitet är typ och värde. Vid motstridiga uppgifter hålls alla kort isär i stället för att ordningen avgör.
- Styrkta avtal räknas före osäkra. Osäkra belopp redovisas separat och ingår aldrig i summan.
- Kreditreklam behöver inte kännas igen. I stället krävs belägg för att krediten är den som debiteras.
- Mejltext som Gmail lagrar separat hämtas inte. Den märks som ej läst.
- Flikar delar faktisk förbrukning i stället för en fast minut. Konto skickas aldrig mellan flikar.

## 0.7.6 · omgång 4

- Undantag i integritetsfiltret prövas mot hela värdet, aldrig mot början. Vid tvekan stoppas kopieringen, eftersom användaren ser vad som maskeras.
- Bara den sida som styrker högst belopp räknas när avtal och bankserier kan gälla samma betalningar. En för låg summa är bättre än dubbelräkning, och användaren kan bekräfta egna avtal.
- En användares Bekräfta väger lika tungt som ett avtalsnummer i kostnadssumman.
- Enhetsprov görs på separat adress med en oförändrad app och en märkt mejlsimulering.

## 0.7.6 · omgång 5

- Bekräfta, Samma som och Separat är tre skilda val. Bara Separat, eller underlag som tydligt visar två betalningar, får lägga till en kostnad vid sidan av ett avtal. Ersätter regeln att en bekräftad serie med annat pris alltid räknas.
- Samma avtalsnummer, konto och prishistorik väger tyngre än en prisskillnad.
- Senaste bankpris gäller. Ett kvitto går före bara när det är nyare än utdraget.
- Kopplingen mellan bankserie och mejl gäller bara sessionen, eftersom den bygger på Gmail-data.
