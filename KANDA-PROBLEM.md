# Kända problem

| Prioritet och läge | Observation och orsak | Åtgärd, kvarstående risk och test |
|---|---|---|
| P1 · öppet 0.7 | Klarna visades med obestyrkt månadspris och tolv gånger detta i besparing. Många källor i Kampanjer. Reklam, kredit eller avbetalning är hypoteser. Original ej granskat. Koden kan kombinera första belopp med period från annan träff | 0.7.1 ska kräva sammanhängande abonnemangsbevis. Kontrollera på iPad efter godkännande |
| P1 · tidigare | Kvotstopp vid samtidig Gmail-läsning. Exakt leverantörsgräns ej fastställd | 0.6.2 gemensam kö och återupptagning. tests/test_queue.cjs. Externa gränser kvarstår |
| P1 · tidigare 0.6.2 | Inaktiv Gmail-knapp. Saknad kö och fel skriptintegritet reproducerade i simulering, fysisk orsak okänd | 0.6.3 startdiagnostik och atomiskt paket. tests/test_upgrade.py |
| P2 · tidigare | Sammanblandning av flera avtal och saknat antal källkonton i utvecklingskod | 0.7 grupper och återställd visning. tests/test_analysis.cjs och tests/test_mail.py. Otydliga ID:n ger fortsatt osäkerhet |
| P2 · öppet | HTML-varianter, språk och externa länkmål kan ändras | Begränsade fält, förvalda mål, lokala utkast. tests/test_security.cjs. Kontrollera mottagare manuellt |

## Uppföljning 0.7.1

- P1, åtgärdad kodväg i granskningsgrenen. Föregående bedömning kunde använda pris från ett mejl och period från ett annat. Den kombinationen är borttagen. Även fristående kampanjpris i ett blandat mejl kräver betalningssignal. Fall 11–22 och 40 i [precisionstesterna](tests/test_precision.cjs). Det rapporterade fysiska problemet är öppet tills det verifierats på enheten.
- P2, kvarstår. Flera avtal utan identifierare kan sammanfalla. Samma tjänst med olika stavning kan förekomma flera gånger. Delade referenser och samma belopp ger ingen säker identitet. Fall 23, 24 och 33–35. Full samordning planeras till 0.8.
- P2, kvarstår. Försiktig filtrering kan missa riktiga avtal, särskilt vid blandad kreditinformation, villkorsspråk eller säkerhetstext. Granska filtrerade träffar. Okända språk och valutaväxling stöds inte generellt. [Webbläsartestet](tests/test_mail.py) skyddar återställning och redigering.
- P2, kvarstår. Enhetsurklipp, fysisk Safari, hemskärmsappens OAuth-återgång och externa sidors aktuella funktion behöver kontrolleras per utgåva.

## 0.7.2 · samordning

- P1, observerat på fysisk iPad i 0.7.1. Banken fann en återkommande betalning men mejlkortet saknade kostnad. Verifierad begränsning var att mejlanalysen saknade bankens periodmodell. 0.7.2 skickar lokalt hela serier. Ett anonymiserat kontrollfall godkänt på iPad 2026-12-13. [Serietester](tests/test_series.cjs) och [båda importordningarna](tests/test_mail.py) skyddar beteendet.
- P1, öppet. Identiska belopp och tjänstenamn kan inte bevisa kontoinnehav. Otydliga alternativ hålls separat. Försiktig avstämning kan underskatta kostnaden när separata avtal ser likadana ut.
- P2, rättat under 0.7.2. Saknat tidigare kvitto kunde ge undantag. Skyddas av [analystestet](tests/test_analysis.cjs) med två brevlådor.
- P2, öppet. Epochs startsida gav HTTP 403 vid automatiserad kontroll. Ingen verifierad direktlänk till uppsägning. Verifiera manuellt före eventuell utökning.

## 0.7.3 · Payment Hunter

- P1, kvarstående. Gemensam betalare och likadana belopp kan dölja flera avtal. Märkta avtalsnummer, krav på entydighet och manuell uppdelning minskar risken. Kombinerade köp behöver kvittogranskning. Se [Hunter-tester](tests/test_hunter.cjs).
- P2, öppet. Djupsökning med förmedlarfilter kan missa separata välkomstmejl. Breda sökord utan förmedlare kan ge hög kvotåtgång. Prova vanlig grundlig sökning vid behov. [Kötest](tests/test_queue.cjs).
- P2, öppet. Segpay och Epoch gav HTTP 403 vid kontroll. Inloggade funktioner har inte verifierats. [Portalkontroll](GRANSKNING-0.7.3.md).
- P2, korrigerat på grenen. Manuell klassificering var svår att välja via etikett. Explicita etiketter provade i [båda webbläsarmotorerna](tests/test_mail.py).

## 0.7.4 · prestanda

- P1, observerat fysiskt i 0.7.3. Vid utgången behörighet kunde användaren av misstag starta om med fel läge. Rättat flöde på grenen med profilkontroll, direkt fortsättning och dialog. [Simulerat i två motorer](tests/test_mail.py). Verifiera fysisk popup och PWA.
- P1, öppet. Lång sökning kan kräva flera återanslutningar. 6 000 nya fullsvar ryms inte på 15 minuter med ett eller två konton under standardkvoten. Exakt kvot för aktuellt projekt och orsaker till verklig total tid ej verifierade. [Mätningar](PRESTANDA-0.7.4.md).
- P1, öppet. Tillfälliga minnestoppar i Node ökade vid 50 000 mejl. På iOS kan bakgrundspaus, minnestryck eller omladdning förstöra sessionsdata. Ingen beständig återställning.
- P2, öppet. En ny fråga listar om urvalet. Ändringar som inträffar under pågående sökning kan kräva ny körning. Historik 404 ger kall omläsning. [Återbruk och felvägar](tests/test_queue.cjs).

## 0.7.5 · Smart Memory

- P0 före publicering. Beständig Gmail-lagring spärrad inklusive kopior. Verifiera återkallelse, samtyckeskonfiguration och Google-regler för härledda ID:n, lokal lagringstid och export samt offentlig integritetsinformation. Ingen bekräftad dispens. Se [säkerhetsgränser](SMART-MEMORY.md).
- P1. iOS kan pausa arbete och radera lagring. Verifiera i Safari, privat läge och hemskärmsläge. Testa låg lagring, lås, stängning och återställning med Filer. Simulerad kvotbrist och avbrott i tests/smart_browser.py.
- P1. Stora positiva datamängder kan ge höga minnestoppar vid inläsning och export. Ingen delvis import. Behåll kopior under 128 MiB. Förlorad fras kan inte återställas.
- P2. Återbruk av ID:n fungerar inom sessionen. En ny flik kräver ny sökning. 404 medför ny genomgång. Bankmatchning med förenklade serier kan skilja sig från originalutdraget.
- P1. 401 skiljer inte säkert utgången åtkomst från återkallelse. Automatisk återkallelse och direkt avisering saknas. Läs [Google-granskningen](GOOGLE-POLICY-0.7.5.md).

## 0.7.6

- P1, rättat. Kvitton med lösenordslänk, långt nummer eller BankID i texten kastades. tests/test_shield.cjs.
- P1, rättat. Manipulerade mejl kunde låsa analysen. tests/test_shield.cjs.
- P1, rättat. Två abonnemang hos samma leverantör gav ingen träff. tests/test_bank.cjs.
- P1, öppet. Verklig återkallelse och förlängning hos Google är bara simulerade. Om webbläsaren inte får läsa Googles svar visas alltid okänd status.
- P1, öppet. Domänen lapaal84.github.io delas med andra projekt på kontot. [Hotmodell](HOTMODELL.md).
- P2, öppet. Balanserad kan missa avtal utan sökbara ord. Använd Grundlig vid tvekan.
- P2, öppet. Nätspärren för arbetaren gäller först när offlinepaketet är aktivt.

- P0, korrigerat men ej verifierat av Codex. H1–H3 enligt [korrigeringen](KORRIGERING-0.7.6.md).
- P2, öppet. Två verkliga avtal utan avtalsnummer och med samma pris i olika Gmail-konton räknas som ett tills användaren bekräftar. Beloppet visas som osäkert.
- P2, öppet. Cirka 1 procent av tiosiffriga kundnummer kan kasseras för att de liknar personnummer.
- P2, öppet. Gmail-kvoten samordnas inte mellan enheter eller med en flik som redan har stängts.

- P1, B och F verifierade av Codex. A, C och D korrigerade i [omgång 4](KORRIGERING-4-0.7.6.md) och verifierade. E4, dubbelräkning vid prisändring, korrigerad i [omgång 5](KORRIGERING-5-0.7.6.md), ej verifierad.
- P2, öppet. Hemligheter utan förklarande ord kan inte kännas igen i egna utkast.
- P2, öppet. Långa mejltexter som Gmail lagrar separat läses inte, men antalet visas.
- P2, öppet. Dela, Översätt, skärmbilder och liknande systemfunktioner kan läsa text i utkast utan att appen kan stoppa det.
- P2, öppet. Har avtal och överlappande bankserier olika priser kan årssumman bli för låg tills användaren bekräftar posterna.
- P2, öppet. Att Gmails storleksuppgift alltid avser avkodade byte är inte prövat mot verklig Gmail. En avvikelse skulle ge onödiga varningar.
- P2, öppet. Två avtal med samma pris där bara det ena har höjts: utan uppgift om vilket bankserien gäller används det gamla priset för båda. Koppla serien till rätt kort.
