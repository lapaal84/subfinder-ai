# Gmail och Smart Memory · villkorsgranskning 2026-12-13

**Beslut för PR #11**. Gmail används i en aktiv session. Beständig lagring, export och återställning av Gmail-uppgifter är spärrade. Enbart lokalt bankunderlag och egna bankval kan gå till krypterad lagring. Behåll utkastet för granskning. Detta är en teknisk bedömning av offentliga villkor, inget beslut från Google eller juridiskt utlåtande.

## Verifierade regler och avgränsningar

1. [Workspace-villkor](https://developers.google.com/workspace/terms) hänvisar till [Google APIs Terms of Service](https://developers.google.com/terms) och [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy). §5 e i API-villkoren förbjuder bland annat databasbyggande, permanenta kopior av returnerat innehåll och längre cache än cachehuvudet tillåter, med förbehåll för vad rättighetsinnehavaren uttryckligen tillåter eller tillämplig lag medger. §8 b kräver att API-användningen upphör och att tillåtet cachat eller lagrat innehåll raderas vid villkorens upphörande eller när API-åtkomsten upphör. Ett konto kan innehålla andras meddelanden. Kontoinnehavarens samtycke styrker inte ensamt rättigheter till allt innehåll.
2. [Workspace User Data and Developer Policy](https://developers.google.com/workspace/workspace-api-user-data-developer-policy) upprepar begränsningen för permanenta kopior. Gmail får användas för specificerade användningsfall, däribland rapportering och övervakning som hjälper användaren med e-post. Manuell eller enstaka export av e-post anges som otillåtet användningsfall. Automatisk e-postbackup är ett separat beskrivet användningsfall. **Bedömning**. Abonnemangsöversikten kan ligga nära användarorienterad rapportering. Detta visar inte att Google har godkänt SubFinder eller att appen är en godkänd backuptjänst.
3. [Gmail-scope](https://developers.google.com/workspace/gmail/api/auth/scopes) klassificerar gmail.readonly som Restricted. Det ger läsning av meddelanden och inställningar. Vi behöver innehåll för att skilja avtal från reklam och fakturor. Metadata räcker inte för det befintliga urvalet. Ingen ändring av klient-ID, scope eller kvoter. Limited Use gäller också aggregerade, anonymiserade och härledda data. Begränsa användning till synlig funktion, dela bara inom angivna undantag och förhindra obehörig mänsklig läsning. Ingen extern AI, annonstjänst eller utvecklaråtkomst till inkorgen.
4. [Synkguiden](https://developers.google.com/workspace/gmail/api/guides/sync) rekommenderar nödvändig cache och sparad historyId. [history.list](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.history/list) beskriver ogiltiga markörer. Historik är typiskt tillgänglig minst en vecka, ibland betydligt kortare. HTTP 404 kräver ny full synk för relevant urval. **Tolkning**. Tillgängligheten är ingen tillåten lagringstid och guiden ger inget tydligt generellt undantag från användardatareglerna.
5. [OAuth-policy](https://developers.google.com/identity/protocols/oauth2/policies) och [verifiering av begränsade behörigheter](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification) beskriver undantag för privat bruk. En ensam användare med egna konton kan omfattas av undantag från verifiering. Policyn nämner också färre än 100 personligen kända användare. Ett offentligt tillgängligt projekt blir inte automatiskt privat genom få aktuella användare. Kontrollera faktisk publik, testanvändare och OAuth-status. Inget belagt undantag från lagringsreglerna. Workspace anger CASA-krav och möjlig periodisk säkerhetsbedömning. Serveröverföring av Restricted-data har särskilda krav. Vi har varken beställt granskning eller antagit att lokal drift ger dispens.

## Lagringsbeslut per källa

| Uppgift | Vad underlaget visar | Val i 0.7.5 |
|---|---|---|
| Gmail-svar, text, MIME, bilagor | Permanenta kopior och cache begränsas | Bearbetning i minnet. Ingen sparning av råmejl, inga bilagor hämtas separat. |
| Kontoadress, meddelande-ID, negativa träffar | Identifierande metadata från API. Inget generellt antal tillåtna dagar funnet | Bara aktiv session, även vid manuell klassificering av e-postkort |
| historyId, sidposition, återstående ID:n | Synk stöds tekniskt. Beständig giltighet eller tillåten TTL ej klarlagd | Endast session. Ny inventering efter stängning |
| Tjänst, kostnad, avtal, matchning och manuella ändringar av Gmail-kort | Härledda data omfattas av Limited Use. Oklart vilka enskilda slutsatser som räknas som kopior | Inget sådant i databasen eller kopian |
| Eget tjänstenamn och klassificering på en bankserie | Användarens egna inmatningar och bankfilen har separat källa | Separat aktivt bankval. Bara namn och typ från manuell post. Koppling till Gmail-konto utelämnas. Ingen automatisk överföring från e-postkort |
| Härledd återkommande bankserie | Lokal fil, ej Gmail API | Normaliserad beteckning, täckning, datum och belopp. Krypterat tills radering eller lagringsförlust |

**Ingen godtycklig tidsgräns införs.** Det saknas belägg för exempelvis 7, 30 eller 90 dagar. Vi tillåter därför noll beständig lagring av Gmail-data. Det är en försiktighetsåtgärd i projektet. Vi tillskriver inte Google en allmän regel om noll dagar. Analysobjekt finns i RAM under användningen. Frånkoppling avlägsnar kontot, Rensa e-post och pagehide rensar sessionen och avslutar arbetarna. Ingen garanti om fysisk överskrivning eller om när ett operativsystem avslutar en fryst flik.

## Faktiska svarshuvuden och kvarstående prov

Den 13 december 2026 gjordes GET utan Authorization, cookies eller privata identifierare mot https://gmail.googleapis.com/gmail/v1/users/me/ med följande relativa sökvägar. Enbart status och utvalda rubriker kontrollerades.

| Sökväg | HTTP | Cache-Control | Expires |
|---|---:|---|---|
| profile | 401 | saknades | saknades |
| labels | 401 | saknades | saknades |
| messages?maxResults=1 | 401 | saknades | saknades |
| messages/1?format=full | 401 | saknades | saknades |
| history?startHistoryId=1 | 401 | saknades | saknades |

Detta säger inget om 200-svar. Appens fetch med cache no-store är ett klientval. Service worker hanterar enbart statiska filer. Ingen slutsats om tillåten lagring dras av frånvaro av rubriker. Se [RFC 9111 §5.2](https://www.rfc-editor.org/rfc/rfc9111#section-5.2). no-store förbjuder lagring i HTTP-cache, no-cache kräver validering före återbruk, private begränsar delade cacher och max-age anger färskhet. Ingen av dessa utgör ensam ett tillstånd för en beständig analysdatabas.

Vid ett godkänt test i befintlig inloggning, öppna Diagnostik och läs Gmail Cache-Control efter sökning och efter ny sökning i samma session. Arbetaren rapporterar valda standarddirektiv vid ändring, grupperade efter metod. Visningen är lokal och sammanfattad över konton. Inga extra anrop, råhuvuden, ID:n eller URL:er loggas. Vid behov kontrollera även fullständiga svarsdirektiv i lokala utvecklarverktyg utan att dela token, nätverksfiler, skärmbilder eller meddelandedata. Ett positivt cachevärde räcker inte för att ändra beslutet.

## Export och gamla format

§5 d om dataportabilitet kräver att användare kan exportera motsvarande data medan API-data används eller lagras. Det är inte ett generellt tillstånd för manuell e-postexport. En krypterad analysfil är inte självklart samma sak som en export av mejl. Frågan om en användarstyrd kopia med härledda kunduppgifter, ID:n och synkmetadata är tillåten är olöst. Även hur §5 d ska uppfyllas för sessionens analyser behöver verifieras. Användarens egna Gmail-original kan hämtas via Google. Vi hävdar inte att detta ensamt uppfyller §5 d.

Produktionsformat SF-BANK-1 binds kryptografiskt till delarna. SF-GCM-1 och SF-LAB-1 avvisas innan återläsning. Ett redigerat formatnamn bryter autentiseringen. Underliggande lagringskod kontrollerar även innehållet vid skrivning och upplåsning. IndexedDB-version 2 gör äldre version 1-skrivare inkompatibla när övergången skett. Gamla krypterade objekt från utkastet kan ligga kvar blockerade. Radera med Radera hela analysminnet, stäng gamla flikar och ta bort gamla filer och eventuella molnkopior separat. Ingen automatisk förstöring av tidigare utkast eller användarens externa filer. Äldre appkopior som inte uppdaterats kan inte fjärrspärras.

## Information, samtycke och återkallelse

Startsidan länkar till integritetspolicy och användarvillkor i appen. Samtyckestext visas före Gmail-knappen och i inloggningsfliken. Användaren väljer själv att fortsätta, godkänner hos Google och startar sökningen. Före publik användning ska ansvarig kontrollera verifierad domän, tydlig operatör och kontaktväg, publik policyadress i OAuth-konfigurationen, verifieringskrav och faktisk samtyckesskärm. Dessa installationsuppgifter är inte verifierade.

[Hantera anslutningar](https://myaccount.google.com/connections) och [Googles instruktion](https://support.google.com/accounts/answer/13533235). Koppla från är lokal rensning. Användaren återkallar åtkomst hos Google separat. Google anger även att utvecklaren ska återkalla token när åtkomst inte längre behövs och därefter radera dem. Ingen automatisk återkallelse eller avisering om extern återkallelse är implementerad. Granska detta innan publik drift. Inga nya nätmål införs. HTTP 401 kan betyda utgången eller återkallad åtkomst. Åtkomsttoken släpps och ny autentisering krävs. Sessionens delresultat behålls för återanslutning. Vid uttryckligt nekat anrop (403 behörighetsfel) rensas kontot. Kvotfel hanteras separat. Vid verklig återkallelse, rensa samtliga öppna sessioner direkt. Verifiera eventuell skyldighet att skilja återkallelse från utgången token innan publicering.

## Alternativ med Google Takeout

[Google Takeout](https://takeout.google.com/) och [officiell nedladdningsguide](https://support.google.com/accounts/answer/3024190) ger användaren möjlighet att själv välja e-post. Google beskriver bland annat X-Gmail-Labels. Föreslagen framtida funktion är ett lokalt filval av ett redan nedladdat arkiv, strömmande MBOX-tolkning i separat arbetare efter formatkontroll, storleksgränser, ingen aktiv HTML och inga externa bilder eller bilagor. Separat ursprung och nyckelrymd per import. Återanvänd aldrig API-ID:n eller API-resultat i det beständiga filminnet. Hantera dubletter och borttagningar via uttryckligt ersättningsval. Filen är en ögonblicksbild och innebär ingen kontinuerlig synk. Säkerhets- och rättighetsgranskning krävs även för användarfiler. Importen är utredd, inte implementerad.

## Tillägg 0.7.6

Återkallelse från appen är nu implementerad, se [Email Hunter](EMAIL-HUNTER.md). Avsnittet ovan om att automatisk återkallelse saknas gäller 0.7.5. Beslutet om noll permanent Gmail-lagring står fast.
