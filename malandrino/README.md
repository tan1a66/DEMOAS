# Malandrino Napoletano · demo sito (Alessia Studio)

Demo del sito per Malandrino Napoletano (Mérida, Yucatán). Testi del sito in spagnolo.
Stack: Vite + GSAP/ScrollTrigger, HTML/CSS/JS senza framework. Pagina `noindex`: è una demo.

## Avvio

```bash
npm install
npm run dev        # sviluppo (http://localhost:5173, anche dal telefono in rete locale)
npm run build      # build di produzione in dist/
npm run preview    # prova della build
```

`npm run dev` e `npm run build` convertono prima le immagini di `assets/` in WebP
(`public/img/`, larghezze fisse) con `scripts/optimize-assets.mjs`.

Aggiungi `?nointro` all'indirizzo per saltare l'intro mentre lavori.

## File HTML unico (da mandare o aprire offline)

```bash
npm run build:single
```

Crea `dist/malandrino-demo.html` (circa 3,5 MB): un solo file con immagini, stili, animazioni e font
incorporati. Si apre con un doppio clic e funziona anche senza internet. Per il cliente al telefono
resta più comodo il link Vercel.

## Pubblicazione su Vercel

Il sito sta nella cartella `malandrino/` del repository: su Vercel imposta
**Root Directory = `malandrino`**. Il resto (`vercel.json`: Vite, `npm run build`, `dist`, cache
delle immagini) è già configurato.

## Asset (`assets/`)

Per sostituire un file basta copiarne uno nuovo **con lo stesso nome** e rifare la build.

| File | Stato |
|---|---|
| `prod-01.png` … `prod-08.png` | **Foto vere** ritagliate dalle pagine del menù (sfondo trasparente). Sono le pizze che fluttuano nella hero e nella sezione Ordena. |
| `menu-[id].jpg` | **Foto vere** dal menù per 11 piatti. Segnaposto tipografico ("Foto en camino") per `menu-la-familia.jpg` e `menu-pizza-burger.jpg`. |
| `personaje-[id].jpg` (o `.png`) | **Foto storiche di pubblico dominio** per tutti i 13 piatti (vedi "Crediti fotografici" sotto). Per cambiarne una basta un file nuovo con lo stesso nome. Va bene qualsiasi foto, anche a colori: alla build diventa **rosso e bianco** (bordeaux e crema) o **bianco e nero**, a seconda di `PERSONAJE_TONO` in `src/config.js` (`'rojo'` o `'bn'`). Viene ritagliata in 4:5, quindi conviene un ritratto verticale col viso al centro. |
| `historia-01.jpg`, `historia-02.jpg` | Foto vere (mostrate in bianco e nero). `historia-03.jpg` è un segnaposto per il ritratto del pizzaiolo. |
| `logo.png` | **Segnaposto**: sigillo tipografico. Da sostituire con il logo vero (personaggio che lancia la pizza, sfondo trasparente). |
| `sello-cera.png` | Sigillo di ceralacca (ornamento, generato da `scripts/make-ornaments.mjs`). |

Gli `id` dei piatti sono in `src/data/menu.js` (es. `al-capone`, `el-rey-de-napoli`, `dona-denise`).

Nessun cibo è disegnato: `scripts/make-placeholders.mjs` crea solo i segnaposto che mancano
(logo, schede "Foto en camino", personaggi, foto Historia) e non sovrascrive mai i file esistenti
senza `--force`.

### Quando arriva il logo definitivo

1. Copia il logo in `assets/logo.png` (quadrato, sfondo trasparente).
2. In `src/hero/intro.js` imposta `LOGO_ENTRY = 'run'` (entra correndo invece di rotolare) e
   `TOSS_FROM` sul punto della mano/pizza del personaggio (frazione del riquadro, es. `{ x: 0.66, y: 0.2 }`).

## Crediti fotografici (ritratti dei personaggi)

Scelte solo se la scheda ufficiale le dichiara di **pubblico dominio** o senza restrizioni note.
Ritagliate in 4:5 e convertite in scala di grigi; il rosso e bianco si applica alla build.

Da Wikimedia Commons:

| Piatto | Foto | Autore / fonte | Licenza su Commons |
|---|---|---|---|
| Al Capone | Al Capone, 1930 ([file](https://commons.wikimedia.org/wiki/File:Al_Capone_in_1930.jpg)) | Chicago Bureau (FBI), Wide World Photos | PD-USGov-FBI |
| La Familia | Famiglia italiana a Ellis Island, 1905 ([file](https://commons.wikimedia.org/wiki/File:Italian_immigrants_at_Ellis_Island_-_DPLA_-_b9d217b61124f5e819bfccb0b7e60c2e.jpg)) | Lewis W. Hine (1874-1940), via DPLA / University of Colorado Boulder | Pubblico dominio negli USA, "No Copyright - United States" |
| El Rey de Nápoli | Francesco II delle Due Sicilie, c. 1865 ([file](https://commons.wikimedia.org/wiki/File:FrancescoII.jpg)) | Fotografo sconosciuto | Pubblico dominio negli USA |
| Bonny e Clide | Bonnie Parker e Clyde Barrow, 1933 ([file](https://commons.wikimedia.org/wiki/File:Bonnie_Parker_and_Clyde_Barrow.jpg)) | Attribuita a Buck Barrow, Library of Congress (cph.3c34474) | Pubblico dominio (autore morto nel 1933), Public Domain Mark 1.0 |
| La Patrona | Donna italiana a Ellis Island, 1905-1914 ([file](https://commons.wikimedia.org/wiki/File:Italian_woman_-_DPLA_-_0da7db2ba74a9e197ac20101169d4374.jpg)) | Augustus F. Sherman (1865-1925), via DPLA / NYPL | Pubblico dominio negli USA, "No Copyright - United States" |

Dalla Library of Congress, collezione FSA/OWI (foto del governo degli Stati Uniti, 1935-1944).
Ogni scheda dice: "No known restrictions" ([note sui diritti](https://www.loc.gov/rr/print/res/071_fsab.html)).
Sono persone comuni, non attori: i piatti con nomi da film hanno solo un ritratto d'epoca che ne richiama l'atmosfera.

| Piatto | Foto | Fotografo | Scheda LoC |
|---|---|---|---|
| Don Malandrino | Due uomini alla porta del tribunale, Summersville (West Virginia), 1942 | John Collier Jr. | [2017823937](https://www.loc.gov/item/2017823937/) |
| Don Vito | Il signor La Rosa, coltivatore italiano di ortaggi, Methuen (Massachusetts), 1941 | Jack Delano | [2017793164](https://www.loc.gov/item/2017793164/) |
| Il Padrino | Nicola Vitone, americano di origine italiana, Southington (Connecticut), 1942 | Fenno Jacobs | [2017865299](https://www.loc.gov/item/2017865299/) |
| Corleone | Un contadino siciliano, 1943 | Nick Parrino | [2017863778](https://www.loc.gov/item/2017863778/) |
| Al Pacino | La signora Tucker prepara hot dog e caffè a una festa da ballo, Clayville (Rhode Island), 1940 | Jack Delano | [2017793097](https://www.loc.gov/item/2017793097/) |
| Pizza Burger | Hamburger in un chiosco del National Rice Festival, Crowley (Louisiana), 1938 | Russell Lee | [2017737755](https://www.loc.gov/item/2017737755/) |
| Doña Denise | La signora La Rosa, Methuen (Massachusetts), 1941 | Jack Delano | [2017793140](https://www.loc.gov/item/2017793140/) |
| El Secreto | Signore che spettegolano in una drogheria, Washington, 1943 | Esther Bubley | [2017848067](https://www.loc.gov/item/2017848067/) |

Da sapere prima di pubblicare il sito definitivo:

- Tre foto (La Familia, El Rey de Nápoli, La Patrona) sono dichiarate di pubblico dominio **negli
  Stati Uniti**; Commons non garantisce lo stesso altrove (il sito è per il Messico).
- Su Bonnie e Clyde, Hulton Archive / Getty Images rivendica il copyright della stessa immagine,
  anche se la pagina la considera libera.
- Tutte le foto ritraggono persone reali (alcune con nome e cognome nella didascalia originale):
  "pubblico dominio" riguarda il diritto d'autore, non il diritto d'immagine. Per un uso
  pubblicitario conviene una verifica legale.
- Nessuna foto viene dai film né ritrae attori: per Al Pacino, Don Vito, Il Padrino e Corleone ci
  sono solo ritratti d'epoca di persone comuni.

## Dove si cambia cosa

- Testi, prezzi e ingredienti: `src/data/menu.js`
- Telefono, WhatsApp, Instagram, indirizzo e orari: `src/config.js`
- Colori e font: variabili all'inizio di `src/styles.css` (identità visiva del brief)
- Pizze della hero (posizioni, livelli di profondità): `SLOTS_MOBILE` / `SLOTS_WIDE` in `src/hero/pizzas.js`
- Filigrana guilloché: `src/hero/guilloche.js`

## Note

- Il link "Cómo llegar" è una ricerca su Google Maps dell'indirizzo: da verificare col cliente.
- Ritratti dei personaggi: foto di scena dei film e foto di attori sono protette (diritti dello
  studio e diritto d'immagine dell'attore; in Messico l'uso commerciale dell'immagine di una persona
  richiede il suo consenso). Per il sito pubblicato meglio foto con licenza, di pubblico dominio
  (es. foto storiche) o scatti propri con lo staff "in personaggio".
- Su desktop il pulsante WhatsApp fisso è sostituito da "Ordena" nella barra in alto.
- Con `prefers-reduced-motion` non c'è intro e le pizze restano ferme.
- Ombre delle pizze: sono immagini già sfocate, create in automatico (`prod-0X-sh-326.webp`).
  Niente `filter: blur()` sugli elementi che si muovono: su Safari per iPhone il filtro viene
  tagliato al bordo e si vede un rettangolo.
- I PNG dei ritagli sono stati fatti con `rembg` dalle foto del menù; per foto nuove servono PNG
  già scontornati (o lo stesso procedimento).
- Per rigenerare logo segnaposto e ornamenti in modo fedele servono i font Pinyon Script e
  Montserrat installati nel sistema.
