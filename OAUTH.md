# Email Hunter 0.7.5 – konfiguration och behörigheter

**0.7.5 har testats med simuleringar.** Projektets befintliga publika Gmail-klient-ID är bevarat. Kontrollera tillåtna ursprung för din installation. Bankanalysen fungerar utan dem. Exempeldata och tester loggar inte in någonstans. Aktivera bara leverantörer som du har registrerat och fått tillstånd för.

## Förbered en separat testinstallation

1. Använd en egen betrodd HTTPS-origin där ingen annan kan publicera skript. Undvik en delad origin med andra appar. För utveckling kan du använda localhost med en fast port. Filförhandsvisning fungerar inte för OAuth. Behåll index.html, mail-queue.js, email.js, mail-worker.js, oauth.html och oauth.js i samma katalog.
2. Ange bara publika klient-ID:n i respektive tomt content-fält på meta-elementen gmail-id och ms-id i en **distributionskopia** av index.html. Lämna övriga tomma. Lägg aldrig in klienthemligheter, token, testanvändare, bankfiler eller riktiga meddelanden i projektet. Ett publikt klient-ID är synligt för besökare. Ändringar av dessa meta-fält påverkar inte skripthasharna. Uppdatera alla versionsmarkörer och kör `python tools/seal.py` efter sista ändringen vid nya distributioner så att rätt konfiguration finns offline.
3. Använd popupfönster i samma webbläsarprofil. Appen öppnar en separat flik utan opener. En slumpmässig 256-bitars kanal via BroadcastChannel används under högst fem minuter. Webbläsare som isolerar flikar, PWA och Safari från varandra kan blockera återgången. Prova först i en vanlig Safari-flik.
4. Informera användare om läsomfattning, lokal behandling, återkallelse, datarensning och vad som händer vid avbrott. Publicera en korrekt integritetspolicy innan extern användning. Begär inte mer åtkomst för att kringgå ett nekande.

## Gmail

- Skapa ett Google Cloud-projekt, aktivera Gmail API och konfigurera Google Auth Platform (varumärke, målgrupp, supportkontakt, behörigheter och vid testning godkända testanvändare).
- Skapa ett OAuth-klient-ID av typen webbapplikation. Registrera exakt JavaScript-origin, t.ex. `https://app.example.org`, utan sökväg. Använd klient-ID:t i gmail-id. Google Identity Services tokenklient använder popup med callback, inte en egen server som byter in en klienthemlighet.
- Enda begärda scope är `https://www.googleapis.com/auth/gmail.readonly`. Google-skriptet hämtas på den separata OAuth-sidan först vid aktivt anslutningsval. Välj konto och granska samtycket. Inget offline-scope eller uppdateringstoken begärs.
- gmail.readonly är ett **begränsat scope (restricted)**. Extern produktion kan kräva verifiering av domän, varumärke, samtycke, integritetspolicy, motivering och video. Kontrollera att användningsfallet är tillåtet enligt Googles regler om användardata och Limited Use. Testläge, testanvändartak, Workspace-administratörens regler och policyundantag gäller beroende på projektet. Om begränsade data skickas via eller sparas på servrar kan en extern, periodiskt återkommande säkerhetsbedömning krävas. Lokal behandling är inget löfte om undantag. Låt Google avgöra kraven innan lansering.
- [Google Identity Services](https://developers.google.com/identity/oauth2/web/guides/use-token-model) · [Gmail-scope](https://developers.google.com/workspace/gmail/api/auth/scopes) · [verifiering](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification) · [kvoter](https://developers.google.com/workspace/gmail/api/reference/quota) · [återkalla åtkomst](https://myaccount.google.com/connections)

## Microsoft 365 och Outlook.com

- Registrera en app i Microsoft Entra ID. Välj organisationskonton och privata Microsoft-konton för implementationens common-endpoint. Konfigurera plattformen Single-page application (SPA), inte en konfidentiell webbklient.
- Registrera exakt HTTPS-adress till oauth.html, inklusive eventuell projektkatalog. Exempel för en testinstallation är `https://app.example.org/subfinder-ai/oauth.html`. Använd Application (client) ID i ms-id. Varken klienthemlighet eller implicit grant behövs.
- Delegerade Microsoft Graph-behörigheter är Mail.Read (läsa meddelanden och mappar) och User.Read (identifiera konto via /me). Inga application permissions, skrivbehörigheter, Mail.Send eller offline_access. Flödet använder auktoriseringskod med PKCE S256, slumpmässig state och response_mode=fragment. Callbacken tar omedelbart bort fragmentet. Engångskoden löses in av kontots worker med den tillfälliga verifieraren.
- En organisation kan kräva administratörsgodkännande, verifierad utgivare eller särskilda åtkomstvillkor. Ett konto behöver en brevlåda som stöds. En separat Exchange Online-arkivbrevlåda och återställningsbara permanent borttagna objekt ingår inte i vanlig mapptraversering.
- [SPA och PKCE](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow) · [behörigheter](https://learn.microsoft.com/en-us/graph/permissions-reference) · [begränsningar](https://learn.microsoft.com/en-us/graph/throttling) · [utgivarverifiering](https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview) · [hantera appar](https://myapps.microsoft.com/)

## Drift, nätverk och kostnad

Ingen betald AI, server för e-postanalys eller betald mellanhand ingår. Kontrollera aktuella leverantörsvillkor och kvoter innan drift. Microsoft 365-licens, domän, värdtjänst, verifieringsarbete och eventuella externa säkerhetsbedömningar kan kosta pengar. All historik kan kräva många anrop och stor datatrafik. Börja med 30 dagar.

Huvudsidan har connect-src 'none'. OAuth-sidan medger Googles GSI-resurser och användarens inloggning sker hos respektive leverantör. En separat worker är inte bunden av sidans connect-src. Den har en kodbaserad lista över tillåtna API-adresser och nekar omdirigeringar. När värden stöder egna HTTP-rubriker, sätt även följande CSP **på svaret för mail-worker.js**:

```text
Content-Security-Policy: default-src 'none'; connect-src https://gmail.googleapis.com https://graph.microsoft.com https://login.microsoftonline.com/common/oauth2/v2.0/token
```

Sätt gärna frame-ancestors 'none' via HTTP för appens HTML, Cache-Control: no-store på oauth.html och ingen loggning av autentiseringsdata. Kontrollera att inga tredjepartsskript eller analysverktyg injiceras av värden. Avsluta kontot via Koppla från. Det stoppar workern men återkallar inte ett tidigare samtycke hos leverantören. Vid utgången åtkomst krävs ny inloggning. Webbläsaren kan behålla leverantörens egna inloggningskakor.

## Utöka med iCloud eller Yahoo

Lägg till en egen adapter med identity och scan i mail-worker.js och en separat granskad behörighetsväg i OAuth-flödet. Ändra nätverkslistan och lägg till tester först efter granskning av leverantörens officiella stöd för webbläsare, OAuth, CORS och läsåtkomst. Dessa två leverantörer är inte aktiverade. Begär aldrig IMAP-lösenord eller appspecifika lösenord. En eventuell serverbrygga kräver ett nytt integritetsbeslut och ingår inte här.

## 0.7.5 · fortsatt sökning

Inom samma session, använd Återanslut och fortsätt och välj samma konto. Google-profilen kontrolleras före återställning. Vid manuell återanslutning med + Gmail finns separat Återuppta. Ingen tyst förnyelse eller beständig token. Gmail history.list använder befintlig läsbehörighet. Behåll Standard utan betald kvot. Se [kvoter och kontroll av projektinställningar](PRESTANDA-0.7.4.md).

Smart Memory sparar aldrig åtkomsttoken. Gmail-lagring och export är avstängda. Se [policybeslutet](GOOGLE-POLICY-0.7.5.md) om återkallelse, datarensning, integritetsadress, domän och kvarstående verifiering före publik användning.
