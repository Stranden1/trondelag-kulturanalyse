# Kulturanalyse Trøndelag (SSB KOSTRA 2020–2025)

**Live interaktiv rapport:** [stranden1.github.io/trondelag-kulturanalyse](https://stranden1.github.io/trondelag-kulturanalyse/)

Et selvstendig, etterprøvbart data- og formidlingsprosjekt som kartlegger **kommunale kulturressurser, musikk- og kulturskoler, folkebibliotek og demografisk utvikling** i alle **38 kommuner i Trøndelag**, sammenlignet med landsgjennomsnittet.

Prosjektet er bygget som en første modulær databyggekloss for den **årlige statussaken til Hovedutvalg for kultur (FT-sak 142/25)** og fylkeskommunens skriftlige oversikt etter **revidert kulturlov av 1. juli 2025 (§ 4, knyttet til planarbeidet etter plan- og bygningsloven kap. 8, og § 2 a om kunst- og kulturfaglig skjønn)**. Det kombinerer automatisert datainnhenting fra **SSBs åpne API-er (PxWebApi & KLASS)**, automatiserte datakvalitetstester, en interaktiv web-rapport (`site/`), et Power BI-utkast (`trondelag_kulturanalyse.pbix`) og et kort beslutningsnotat skrevet for Hovedutvalg for kultur.

---

## Hovedfunn i korte trekk (2025 / 2020–2026)

1. **Kulturskolen – høy deltakelse totalt, men kø og fallende barnetall:** Trøndelag ligger godt over landssnittet i kulturskoledeltakelse (**18,4 %** av barn 6–15 år mot **12,9 %** i landet, vektet fylkessnitt). Mindre kommuner har generelt høyere deltakelse ($\rho = -0{,}58$ mot folketall) og oftere null venteliste, mens større kommuner oftere har kø ($\rho = +0{,}66$ mot folketall). Samtidig ligger **fire av de sju kommunene** med ≥ 5 % kø i de to minst sentrale klassene (Oppdal, Snåsa, Røros, Nærøysund), og barnetallet faller i 23 av 38 kommuner.
2. **Er mellomkommunene i sentralitetsklasse 4 i en skvis?** De syv kommunene i klasse 4 (Steinkjer, Namsos, Levanger, Verdal, Orkland, Skaun, Inderøy – 109 712 innb. i 2025) har lavest medianbruk av alle sentralitetsklasser på både bibliotekbesøk (**3,0/innb**) og kulturskoledeltakelse (**15,8 %**), samt kraftigst medianfall i barnetall (**−5,7 %**). Lave utgifter (**2 584 kr/innb**) kan delvis skyldes stordriftsfordeler; bruken er derfor hovedsignalet.
3. **Folkebibliotek – lavere ressursinnsats enn landet, men krever definisjonssjekk:** Trøndelag bruker mindre per innbygger på folkebibliotek enn landet (**317 kr** vs. **366 kr**), foreløpig uten lavere bruk (utlån **2,9** vs. **2,6**; besøk **4,9** vs. **5,0**). Ekstremverdier i toppen (Meråker 24,9; Tydal 21,8) peker mot kombinasjonsbibliotek (skole + folkebibliotek), og datakvalitetssjekken avdekket manglende 2025-rapportering i tre kommuner.

---

## Prosjektstruktur

| Sti | Innhold |
|---|---|
| `scripts/fetch_ssb.py` | Henter rå JSON-stat2-data fra 6 SSB-tabeller + SSBs KLASS sentralitetsindeks og lagrer `data/raw/manifest.json` med SHA-256-sjekksummer |
| `scripts/build_dataset.py` | Validerer, kobler og beregner nøkkeltall, korrelasjoner og kvalitetsrapport (`data/processed/`) |
| `scripts/export_site_data.py` | Eksporterer kompakt JSON/JS-grunnlag for den interaktive rapport-nettsiden |
| `site/` | Statisk, mobilvennlig web-rapport med interaktive SVG-grafer, kommuneprofil og sorterbar tabell (klar for GitHub Pages – fungerer også lokalt uten server) |
| `rapport/beslutningsnotat_trondelag_kultur.md` | 1–2 siders beslutningsnotat på klarspråk norsk rettet mot ledere og politikere |
| `trondelag_kulturanalyse.pbix` | Første Power BI Desktop-utkast koblet til det validerte datasettet |
| `METODE.md` | Detaljert metodebeskrivelse, datakvalitetssjekk, feilkilder og videre koblingsmuligheter |
| `tests/test_pipeline.py` | Automatiserte enhetstester for kommunedekning, kryssjekk mellom befolkningstabeller og håndtering av manglende verdier |
| `.github/workflows/pages.yml` | Automatisk kjøring av enhetstester og publisering av `site/` til GitHub Pages |

---

## Reproduserbar kjøring

Prosjektet bruker kun Pythons standardbibliotek (ingen eksterne pakker kreves):

```powershell
# 1. Hent ferske rådata fra SSB API (krever internett)
python scripts/fetch_ssb.py

# 2. Bygg validert datasett, kvalitetsrapport og analyseoppsummering
python scripts/build_dataset.py

# 3. Eksporter data til nettsiden
python scripts/export_site_data.py

# 4. Kjør automatiserte datakvalitetstester
python -m unittest discover -s tests -v
```

Åpne deretter `site/index.html` direkte i nettleseren (eller publiser `site/` på GitHub Pages).

---

## Datakilder og lisens

Alle data er offentlig statistikk fra **Statistisk sentralbyrå (SSB)** (Norsk lisens for offentlige data / CC BY 4.0):
- **Tabell 13135:** Utvalgte nøkkeltall for kultur (KOSTRA, 2020–2025)
- **Tabell 14523:** Kulturskoler – tjenestetall (KOSTRA, 2020–2025)
- **Tabell 14524:** Kulturskoler – økonomitall (KOSTRA, 2020–2025)
- **Tabell 11758:** Aktivitet i folkebibliotek (KOSTRA, 2020–2025)
- **Tabell 11342:** Areal og befolkning (2020–2026)
- **Tabell 07459:** Befolkning etter alder og kjønn (2020–2026)
- **SSB KLASS (131 → 128):** Standard for sentralitet per 2025-01-01
