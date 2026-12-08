# rohlicek

[English](README.md) · **Čeština**

**Tvůj nákup z Rohlíku, jen rychleji.**

rohlicek se učí, co a jak často kupuješ, navrhne seznam na tento týden a přidá ho do košíku na [Rohlik.cz](https://www.rohlik.cz). Ve dvoučlenné domácnosti, kde vznikl, se týdenní nákup zkrátil **zhruba z hodiny na 20 minut**.

Ty seznam zkontroluješ a zaplatíš na Rohlíku. **Aplikace nikdy nic sama neobjedná.**

> 🧡 **Neoficiální fanouškovský projekt.** Vznikl u zákazníků Rohlíku. Není od Rohlíku ani od Googlu a ani jedna z firem ho neschválila a nepodporuje. Zdarma a s otevřeným kódem.

**[Je to pro tebe?](#je-to-pro-tebe)** · **[Instalace](#instalace)** · **[Nákup hlasem](#nákup-hlasem)** · **[Co je nového ve verzi 1.2](CHANGELOG.md)** (anglicky) · **[Jak aktualizovat](#jak-aktualizovat)**

<p align="center">
  <img src="docs/screenshots/cs-list.png" width="31%" alt="Navržený seznam v telefonu: položka vyžádaná hlasem a náhrada za nedostupnou" />
  &nbsp;
  <img src="docs/screenshots/cs-basket.png" width="31%" alt="Obvyklý nákup s levnější alternativou a tlačítkem pro košík" />
  &nbsp;
  <img src="docs/screenshots/cs-due.png" width="31%" alt="Položky, na které už možná je čas, s tím, jak často a kdy naposledy se kupovaly" />
</p>

<p align="center"><sub>Vymyšlené produkty a ceny, žádná skutečná historie objednávek.</sub></p>

## Co ti to dá

- 🛒 **Předvyplněný seznam.** Tvoje značky a obvyklá množství podle objednávek za poslední 3 měsíce. Místo hledání každé položky jen zkontroluješ, co je navržené.
- 🎙️ **Nákup hlasem.** Došlo ovesné mléko? Řekni to telefonu nebo reproduktoru. Až si sedneš k nákupu, čeká na tebe, spárované se skutečnými produkty.
- 💡 **Pomoc tam, kde nakupování otravuje.** Náhrady za vyprodané položky, levnější alternativy, když dávají smysl, a pár zlevněných pamlsků na vyzkoušení.

Aplikace je v češtině i angličtině, na počítači i v telefonu.

## Je to pro tebe?

**Ano, pokud** nakupuješ celkem pravidelně: opakují se ti stejné základní věci, za vyprodané vezmeš něco jiného a občas si chceš udělat radost.

**Spíš ne, pokud** kupuješ každý týden něco jiného. Produkt se navrhne, až když ho máš za 3 měsíce aspoň ve 3 nákupech, takže při proměnlivém košíku nebo na novém účtu bude seznam krátký.

**Co potřebuješ**

- Účet na Rohlik.cz s nějakou historií objednávek.
- Vlastní počítač, na kterém aplikaci spustíš. Vznikla a je vyzkoušená na Windows 11; na macOS a Linuxu by měla fungovat, ale zatím to nikdo nezkusil.
- [Node.js](https://nodejs.org) 24 nebo novější a [Git](https://git-scm.com), obojí zdarma.
- Nebát se vložit pár příkazů do terminálu, nebo [AI asistenta pro programování, který to udělá s tebou](#instalace-s-claude-code-nebo-codexem).

Napadá tě, komu dalšímu by mohla pomoct? [Založ issue](https://github.com/libor-priklopil/rohlicek/issues), nápady jsou vítané.

## Instalace

Projdi pět kroků níže, nebo [to nech na Claude Code či Codexu](#instalace-s-claude-code-nebo-codexem).

**1. Stáhni aplikaci.**

```bash
git clone https://github.com/libor-priklopil/rohlicek.git
cd rohlicek/server
```

**2. Nainstaluj, co potřebuje.**

```bash
npm install
```

**3. Vytvoř soubor s nastavením.** Můžeš ho nechat, jak je.

```bash
cp .env.example .env
```

**4. Spusť ji.**

```bash
npm start
```

**5. Otevři <http://127.0.0.1:4173>.** Poprvé se otevře okno prohlížeče, kde se přihlásíš k Rohlíku a aplikaci povolíš přístup. První připojení může trvat až minutu.

Aplikaci zastavíš klávesami Ctrl+C v terminálu. Sama se nespouští: kdykoli budeš chtít nakoupit, spusť ve složce `server` příkaz `npm start`.

### Instalace s Claude Code nebo Codexem

Pokud používáš [Claude Code](https://code.claude.com/docs/en/quickstart) nebo [OpenAI Codex](https://developers.openai.com/codex/cli/), může kroky udělat za tebe. Jde o samostatné produkty s vlastním účtem a cenou. Otevři ho ve složce, kde chceš aplikaci mít, a vlož:

```text
Pomoz mi nainstalovat rohlicek (https://github.com/libor-priklopil/rohlicek) na tento počítač.
Nejdřív si přečti jeho README. Zkontroluj, že je nainstalovaný Git a Node.js 24 nebo novější,
a před instalací čehokoli se mě zeptej. Pak projdi kroky instalace, spusť aplikaci a řekni mi,
jakou adresu mám otevřít. Přihlášení k Rohlíku udělám osobně. Nikdy po mně nechtěj hesla ani tokeny
a po vytvoření soubor server/.env neotevírej ani nevypisuj. Aplikace musí zůstat jen v mojí
domácí síti. Pokud budu chtít nákup hlasem, proveď mě nastavením, ale get_master_token.py
spustím osobně ve vlastním terminálu.
```

Každý příkaz si před schválením zkontroluj. Aplikace spuštěná asistentem se může zastavit, když relaci zavřeš: příště ji spusť příkazem `npm start` ve složce `server`.

### Použití v telefonu

Aplikace musí běžet na počítači a telefon být na stejné Wi-Fi. Do prohlížeče v telefonu napiš druhou adresu, kterou terminál vypsal (například `http://192.168.1.25:4173`). Použij `http://`, ne `https://`. Když se stránka nenačte, povol Node.js ve Windows firewallu pro privátní sítě.

## Nákup hlasem

> **„Hey Google, add oat milk to my shopping list."**

Řekni to, kdykoli si všimneš, že něco dochází. Až rohlicek příště otevřeš, položka čeká v části **Došlo**, spárovaná až se třemi produkty z Rohlíku; to, co kupuješ často, má přednost. Po přidání do košíku ji rohlicek ze seznamu v Googlu smaže.

- **Vyzkoušeno** s reproduktorem Google Home a telefonem s Androidem. Další zařízení, která zapisují do stejného seznamu, by měla fungovat také.
- **Jazyk.** Jakým jazykem můžeš mluvit, záleží na tvém asistentovi a zařízení; ne každé rozumí česky. Párování s produkty funguje nejlépe s českými názvy, anglické obvykle také.
- **Není to povinné.** Bez hlasu stačí napsat, co došlo, do políčka v části **Došlo**.

### Nastavení nákupu hlasem

Dá to víc práce než instalace: potřebuješ Python a druhý účet Google.

1. **Na telefonu s Androidem používej na seznamy Google Keep.** Když se asistent zeptá, kterou aplikaci použít (například Google Keep, nebo Samsung Notes), vyber **Google Keep**.
2. **Vytvoř si vedlejší účet Google „na vyhození".** V Keepu na hlavním účtu otevři poznámku **Shopping list** a přidej vedlejší účet jako spolupracovníka. Pokud se tvoje poznámka jmenuje jinak, po kroku 5 uprav `KEEP_LIST_TITLE` v `server/.env`.
3. **Nainstaluj Python 3.12** a otevři nový terminál:
   ```bash
   winget install --source winget Python.Python.3.12
   ```
4. **Nainstaluj knihovny pro hlas** ve složce `server`:
   ```bash
   python -m pip install -r keep/requirements.txt
   ```
5. **Propoj vedlejší účet.** Postupuj podle návodu na začátku souboru [get_master_token.py](server/keep/get_master_token.py) (anglicky) a spusť:
   ```bash
   python keep/get_master_token.py
   ```
6. **Restartuj aplikaci a vyzkoušej to.** Přidej něco hlasem, otevři stránku a stiskni **Obnovit**.

> **Proč druhý účet?** Google nenabízí aplikacím oficiální přístup k osobnímu Keepu, takže rohlicek používá neoficiální knihovnu [gkeepapi](https://github.com/kiwiz/gkeepapi). Ta potřebuje token, který funguje jako heslo k celému účtu. **Nikdy nepoužívej svůj hlavní účet** a s vedlejším sdílej jen nákupní seznam. Google může toto propojení kdykoli rozbít; zbytek aplikace bude fungovat dál.

## Jak vzniká tvůj seznam

Vychází z doručených objednávek za poslední 3 měsíce a z dnešní dostupnosti a cen. Na produkt je **čas**, když ho máš aspoň ve 3 nákupech a podle tvého obvyklého rytmu vychází na teď nebo na příští objednávku.

| Část | Co v ní je | Předem vybráno? |
|---|---|---|
| **Došlo** | Co řekneš nebo napíšeš | Ano |
| **Dnes nedostupné** | Pravidelné položky, které Rohlík dnes nedoveze, až se dvěma náhradami | Ne |
| **Obvyklý nákup** | Produkty, na které je čas a které máš aspoň v polovině nákupů | Ano |
| **Možná už je čas** | Nejvýš 10 dalších produktů, na které je čas | Ne |
| **Dopřej si** | Věci se slevou aspoň 15 %, které v poslední době nekupuješ | Ne |

Počítej s tím, že seznam upravíš. Při zpětném přehrání objednávek jedné domácnosti se zhruba dvě třetiny předem vybraných produktů opravdu koupily.

[Celá pravidla a chování aplikace →](docs/how-it-works.md) (anglicky)

## Bezpečnost a soukromí

Aplikace pracuje s tvým účtem na Rohlíku, tak si nejdřív přečti tohle.

- **Umí měnit košík, ne objednávat.** Používá tvoje přihlášení k Rohlíku, aby přidávala a odebírala produkty. Objednávku vytvořit ani zaplatit neumí.
- **Zůstává doma.** Běží na tvém počítači a přijímá připojení jen z něj a z domácí sítě.
- **Nemá vlastní heslo.** Kdokoli v téže síti ji může používat. **Nevystavuj ji do internetu** (žádné přesměrování portů, tunely ani veřejný hosting) a nespouštěj ji v síti, které nevěříš.
- **Žádné sledování.** Není tu analytika ani žádný náš server. Aplikace komunikuje s Rohlíkem a Google Fonts, a jen když si je nastavíš, s Google Keep a Pexels (úvodní fotka).
- **Zpětná vazba je na tobě.** Odkaz **Zpětná vazba** nahoře na stránce otevře formulář Google. Aplikace do odkazu přidá jen číslo své verze, nic o tvých objednávkách ani košíku, a nic se neodešle, dokud formulář neodešleš.
- **Tajné údaje zůstávají u tebe.** Přihlášení k Rohlíku se ukládá mimo složku projektu. Nastavení v `server/.env` se na GitHub nenahrává; nevkládej ho do issue.

Podrobnosti a jak nahlásit zranitelnost: [SECURITY.md](SECURITY.md) (anglicky).

## Jak aktualizovat

Otevři terminál ve složce `rohlicek` a spusť postupně:

```bash
git pull
cd server
npm install
```

Pokud používáš nákup hlasem, spusť ještě (stále ve složce `server`):

```bash
python -m pip install -r keep/requirements.txt
```

Pak aplikaci zastav (Ctrl+C) a znovu spusť příkazem `npm start`. Nastavení i požadavky zůstanou zachované.

## Řešení potíží

<details>
<summary><b>Časté problémy a jejich řešení</b></summary>

| Co vidíš | Co udělat |
|---|---|
| `EADDRINUSE` při spuštění | Aplikace už běží, obvykle v jiném terminálu. Zavři ho, nebo nastav jiný `PORT` v `server/.env`. |
| `.env: not found` | Chybí 3. krok instalace. Spusť `cp .env.example .env` ve složce `server`. |
| `node: bad option: --use-system-ca` | Máš starý Node.js. Nainstaluj verzi 24 nebo novější. |
| Chyby certifikátu nebo „unable to verify" | Obvykle antivirus, který kontroluje webový provoz. Spouštěj aplikaci příkazem `npm start`, ne přímo přes `node`. |
| Přihlášení k Rohlíku se neobjeví | Chvíli počkej, pak aplikaci zastav, znovu spusť a stiskni **Obnovit**. |
| Telefon hlásí neplatnou odpověď | Adresa začíná `https://`. Použij `http://`. |
| Položky z hlasu nepřicházejí | Zkontroluj, že se objevují v Google Keep na poznámce sdílené s vedlejším účtem. Má-li jiný název, nastav `KEEP_LIST_TITLE` v `server/.env`. |
| Aplikace nenašla Python | Nastav `KEEP_PYTHON` v `server/.env` na celou cestu k `python.exe`. |
| Hlas fungoval měsíce a přestal | Google nejspíš něco změnil. Zbytek aplikace funguje dál. |

Všechna nastavení jsou popsaná v [How it works](docs/how-it-works.md#settings) (anglicky).

</details>

## Zapojení

Něco ti chybí nebo tě otravuje? Nejrychlejší je odkaz **Zpětná vazba** v aplikaci, účet na GitHubu nepotřebuješ. Vítané jsou i issues a pull requesty. Testy a uspořádání projektu popisuje [CONTRIBUTING.md](CONTRIBUTING.md) (anglicky).

## Licence

[MIT](LICENSE). Projekt nijak nesouvisí se společnostmi Rohlik ani Google. Název „Rohlik" a logo patří jejich vlastníkům; stránka načítá logo přímo ze serverů Rohlíku a v tomto repozitáři od Rohlíku nic není. Jméno je od slova *rohlíček*.
