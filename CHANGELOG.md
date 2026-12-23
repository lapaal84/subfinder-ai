# Versionshistorik

Underlag är Git och länkade tester i respektive granskning. Historiska datum för enhetstester är okända.

| Version och underlag | Funktion, säkerhet och korrigering | Test och begränsning |
|---|---|---|
| 0.3.1 · aed77bd | Uppladdad bankapp i index.html | Ingen verifierad separat testrapport här |
| [0.4](GRANSKNING-0.4.md) · [#1](https://github.com/lapaal84/subfinder-ai/pull/1) | Graderade bankträffar, lokal PWA och CSP | CSV, XLSX, ZIP och mobilbredd. Heuristisk bedömning |
| [0.5](GRANSKNING-0.5.md) · [#2](https://github.com/lapaal84/subfinder-ai/pull/2) | Förmedlare, separata betalningar, lokal manuell granskning och sparpotential | Syntetiska bankserier och offline. Osäker handlaridentitet |
| [0.6](GRANSKNING-0.6.md) · [#3](https://github.com/lapaal84/subfinder-ai/pull/3) | Email Hunter, läsbehörighet, kontoarbetare och begränsad nätåtkomst | Simulerade konton. Kvotproblem vid verklig användning rapporterades senare |
| 0.6.1 · ee823e2 och 79a3ea1 | Publik Gmail-konfiguration och cacheversion | Ingen separat versionsrapport. Uppgraderingskälla i senare test |
| [0.6.2](GRANSKNING-0.6.2.md) · [#4](https://github.com/lapaal84/subfinder-ai/pull/4) | Gemensam kö, kvotpaus, två lägen och återupptagning | Stor syntetisk brevlåda. Tyst startfel rapporterat |
| [0.6.3](GRANSKNING-0.6.3.md) · [#5](https://github.com/lapaal84/subfinder-ai/pull/5) | Startkontroll, diagnostik och verifierat offlinepaket | Uppgradering, simulerad OAuth och fysisk iPad. Exakt tidigare enhetsfel okänt |
| [0.7](GRANSKNING-0.7.md) · [#6](https://github.com/lapaal84/subfinder-ai/pull/6) | Avtalsuppgifter, fasta länkar och redigerbara lokala utkast | 26 Node-fall och webbläsare. Falsk kostnad på iPad |
| [0.7.1](GRANSKNING-0.7.1.md) · [#7](https://github.com/lapaal84/subfinder-ai/pull/7) | Projektminne, granskningsbara filter, belopp och period ihop, valutagrupper, säkrare utkast, bankreferenser och nya hashvärden | 69 Node-fall, simulerade webbläsare och fyra uppgraderingar godkända. Fysisk iPad godkänd för sökning och bankimport. Missad seriekoppling. |
| [0.7.2](GRANSKNING-0.7.2.md) · [#8](https://github.com/lapaal84/subfinder-ai/pull/8) · c5f75cc | Betalningsserier och gemensamma kort, separata kontokategorier, förmedlarstöd och uppdaterad cache | 88 Node-tester, Chromium och WebKit godkända. Fysiskt kontrollfall på iPad godkänt |
| [0.7.3](GRANSKNING-0.7.3.md) · [#9](https://github.com/lapaal84/subfinder-ai/pull/9) | Bankkort, riktad Gmail-sökning, Apple, ursprungsvaluta, historik, manuell delning, portalhjälp och förseglat offlinepaket | 129 Node-tester och webbläsarsviter godkända. Fysisk iPad visade åtkomstavbrott och omstartsrisk. |
| [0.7.4](GRANSKNING-0.7.4.md) · [#10](https://github.com/lapaal84/subfinder-ai/pull/10) | Adaptiv parallell hämtning, inkrementell återanvändning, kortsidor, kontrollerad återanslutning, omstartsskydd och verifierad cache | 139 Node-tester, Chromium, WebKit och [syntetiska mätningar](PRESTANDA-0.7.4.md). Högre tillfälliga minnestoppar, fysiskt prov återstår. |
| [0.7.5](GRANSKNING-0.7.5.md) · [#11](https://github.com/lapaal84/subfinder-ai/pull/11) | Frivilligt krypterat bankminne, Gmail i sessionen, Cache-Control-diagnostik, integritetspolicy och spärr av äldre kopior enligt [Google-granskningen](GOOGLE-POLICY-0.7.5.md) | 149 Node-fall, Chromium och WebKit godkända. [Mätningar](PRESTANDA-0.7.5.md). Google-villkor och fysiska prov återstår. |
| [0.7.6](GRANSKNING-0.7.6.md) | Balanserad sökning, förlängning och återkallelse av åtkomst, integritetsfilter, nätspärr för arbetaren, säkerhetscenter, fler bankserier och filgränser | Codex-fynd korrigerade i [omgång 2](KORRIGERING-0.7.6.md) , [omgång 3](KORRIGERING-3-0.7.6.md), [omgång 4](KORRIGERING-4-0.7.6.md) och [omgång 5](KORRIGERING-5-0.7.6.md). Den sista väntar på verifiering. 313 Node-tester, Chromium och WebKitGTK godkända. Playwrights WebKit och fysiska prov återstår. |
