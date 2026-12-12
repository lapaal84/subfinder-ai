# SubFinder AI 0.6.3 – Gmail och säker uppgradering

Granskningen utgår från main 125bd42. Förslaget kräver godkännande före publicering.

## Vad som gick att återskapa

I Chromium och WebKit med simulerad iPad-bredd fungerade en ren start av 0.6.2 fram till öppnandet av inloggningsfliken. När mail-queue.js saknades kastade email.js ett ReferenceError vid anropet till createMailQueue innan klickfunktionen registrerades. Med email.js från 0.6.1 avvisade webbläsaren i stället skriptet vid integritetskontrollen. I båda fallen saknade + Gmail klickfunktion och användaren fick ingen förklaring.

Den tidigare service workern hämtade filer var för sig från nätet med återgång till cachen vid nätfel. Det gick därför att kombinera olika utgåvor. Vid kontrollen matchade publicerad HTML, skript för e-post, kö, analys, OAuth och service worker motsvarande filer på main. Den exakta orsaken på den rapporterade enheten är fortfarande okänd.

## Ändringar och säkerhet

- Appen startar e-postdelen efter att kö och modul har laddats i ordning. Vid fel visas filnamn eller saknat webbläsarstöd och råd om nästa steg. Bankanalysen fungerar oberoende av e-postdelen.
- Sidhuvudet visar versionen. Diagnostik visar startstatus, versioner, säker kontext, stöd för nödvändiga funktioner, förekomst av klient-ID och status för inloggning och analys. Inga konton, koder eller token visas där.
- Inloggningsfliken öppnas direkt vid tryck med noopener och noreferrer. Ett null-svar från window.open kan förekomma även vid lyckad öppning. Efter sju sekunder utan svar visas råd om popupfönster. Kanalen stängs efter högst fem minuter. Fel från Googles skript visas i appen.
- Både OAuth-flik och analysworker måste svara med rätt version före överföring av konfiguration respektive åtkomstuppgifter. Gmail-klientens meta-element jämfördes med main och är identiskt. Läsbehörigheter, Microsofts PKCE, minneslagring och gemensam kvothantering är bevarade.
- Versionsmärkta skript, uppdaterade CSP- och SRI-hashar samt SHA-256 för samtliga åtta offlinefiler. Hela paketet verifieras innan det skrivs och aktiveras. Gamla appcachar rensas efter installation. OAuth-sidor, anrop till leverantörer, bankdata och mejl ingår inte i offlinepaketet. Ingen automatisk omladdning av en öppen analys.
- Vid nästa utgåva måste alla versionsmarkörer ändras tillsammans. Kör `python tools/seal.py` sist, även efter ändring av klientkonfiguration. Publicera filerna tillsammans utan omskrivning av innehållet.

## Genomförda tester

| Test | Resultat |
| --- | --- |
| node tests/test_queue.cjs | 7 av 7 godkända. Bland annat 12 500 mejl, kvoter, 403/429, avbrott, återupptagning och dubbletter. |
| node tests/test_security.cjs | 5 av 5 godkända. Bland annat externa adresser, bilagor och vilseledande avsändare. |
| python tests/test_app.py | Godkänt i Chromium 156 och WebKit 26.5 vid 320, 390 och 820 px. Bankimport, analys, layout, integritet och okonfigurerad OAuth. Cache och offlinestart i Chromium. |
| python tests/test_mail.py | Godkänt i båda motorerna med simulerade leverantörer, pektryck, två Gmail-konton, Microsoft, sökning, återanslutning och rensning. |
| python tests/test_upgrade.py | Godkänt i Chromium från 0.6.1 (79a3ea1) och 0.6.2 (125bd42). Felaktig email.js avvisades, föregående cache behölls, därefter lyckades installation och omstart offline. |
| Samma test, 390 och 820 px | Båda motorerna visade fel vid saknad kö, ändrad email.js, saknad BroadcastChannel och uteblivet svar från popup. Bankdemonstrationen fungerade i alla 16 fallen. |

Webbläsartesterna kräver Python, Playwright med Chromium och WebKit samt för uppgraderingstestet Git-historiken ovan. Inga riktiga bankuppgifter eller e-postkonton användes.

## Kvar att verifiera

WebKit på Linux simulerar inte alla beteenden i iOS, särskilt isolering mellan hemskärmsappen och Safari. Riktig Google-inloggning och uppgradering på fysisk iPhone och iPad återstår. En redan öppen äldre flik kör sin tidigare kod tills den öppnas igen. Första installation och inloggning kräver nätverk.

1. Efter godkänd publicering, avsluta pågående sökningar och öppna appen med internet i Safari. Kontrollera 0.6.3 i sidhuvudet samt för kö, e-post och offlinecache under Diagnostik. Öppna på nytt om den äldre versionen fortfarande visas.
2. Tryck på + Gmail och Fortsätt till Google. Kontrollera återgången, anslut två konton och prova sökning, avbrott och återupptagning.
3. Upprepa på iPhone, iPad och från hemskärmen. Vid utebliven återgång, prova en vanlig Safari-flik. Rapportera endast tekniska statusrader, aldrig adresser, OAuth-URL:er eller token.
