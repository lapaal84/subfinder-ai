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
