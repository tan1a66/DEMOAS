// Tutti i testi, i numeri, l'offerta e i contatti della presentazione.
// Per la versione spagnola: duplicare questo file come es.js e tradurre solo i testi.
//
// Come è fatto
// - `capitoli`: in ordine. Ogni capitolo ha delle `schermate`; ogni schermata ha un `id`
//   (non tradurlo: la regia 3D in src/regia.js usa questi id) e un `tipo` che decide l'impaginazione.
// - Dentro una schermata le informazioni appaiono una alla volta, a ogni clic, nell'ordine scritto qui.
// - *testo* = evidenziato con il colore d'accento (numeri chiave).
// - `daVerificare: true` = cifra da confermare: con H compare un bordo tratteggiato (lo vedi solo tu).
// - Immagini: nome del file in public/img senza estensione. Le tue foto vanno in public/foto
//   e si scrivono con il percorso, per esempio 'foto/merida-1.jpg'.
// - Lo stato dei lotti non è qui: è in data/lotti.json.

export const CONTATTI = {
  nome: 'Alessia',
  WHATSAPP: '+39 346 175 8562',
  WHATSAPP_LINK: 'https://wa.me/393461758562',
  // Se li compili, compaiono nella chiusura e il QR porta alla prenotazione invece che a WhatsApp.
  EMAIL_ALESSIA: '',
  LINK_PRENOTAZIONE: '',
};

export const ETICHETTE = {
  render: 'Render illustrativo',
  caricamento: 'Caricamento',
  disponibile: 'disponibile',
  disponibili: 'disponibili',
  riservato: 'riservato',
  riservati: 'riservati',
  venduto: 'venduto',
  venduti: 'venduti',
  lotto: 'Lotto',
  metriQuadri: 'm²',
  prezzo: 'Prezzo',
  stato: 'Stato',
  esplora: 'Esplorazione libera · → o Esc per tornare',
  daVerificare: 'Da verificare',
};

export default {
  lingua: 'it',
  titolo: 'SOMO · Webinar',

  capitoli: [
    // ─────────────────────────────────────────────── 0
    {
      id: 'sardegna',
      nome: 'Sardegna',
      schermate: [
        { id: 'notte', tipo: 'vuota' },
        {
          id: 'domanda', tipo: 'titolo', posizione: 'sinistra',
          titolo: 'Come analizzare un investimento immobiliare all’estero?',
        },
        {
          id: 'tre-tappe', tipo: 'tappe',
          titolo: 'Prima di investire, impara a fare le domande giuste',
          voci: [
            { numero: '01', titolo: 'Confrontare', testo: 'Come valutare le destinazioni usando gli stessi criteri?' },
            { numero: '02', titolo: 'Verificare', testo: 'Quali documenti, costi e rischi conviene controllare?' },
            { numero: '03', titolo: 'Applicare', testo: 'Come usare questi criteri per analizzare un progetto reale?' },
          ],
        },
        {
          id: 'bel-progetto', tipo: 'frase',
          titolo: 'Un bel progetto non è sempre un buon investimento',
          sotto: 'La domanda non è solo quanto potrebbe crescere, ma cosa dovrebbe succedere perché quella crescita sia possibile',
          sottoDopo: true,
        },
      ],
    },

    // ─────────────────────────────────────────────── 1
    {
      id: 'volo',
      nome: 'Il volo · Confrontare',
      schermate: [
        {
          id: 'turismo-cambia', tipo: 'elenco', sopra: '01 · Confrontare',
          titolo: 'Il turismo cambia. E cambia anche il modo di analizzarlo',
          testo: 'Non tutte le tipologie di alloggio rispondono alla stessa domanda',
          voci: ['Turismo esperienziale', 'Natura e benessere', 'Differenziazione dell’alloggio'],
        },
        {
          id: 'confronto', tipo: 'titolo', posizione: 'sinistra',
          sopra: '01 · Confrontare',
          titolo: 'Confronto tra destinazioni d’investimento e turismo',
        },
        {
          id: 'dest-yucatan', tipo: 'destinazione',
          nome: 'Yucatán', badge: 'Il miglior equilibrio per l’investitore italiano',
          criteri: [
            ['ok', 'Collegamenti e accesso', 'Voli diretti da Roma e Milano per Cancún o Città del Messico'],
            ['ok', 'Spiagge', 'Spiagge pulite, senza sargasso'],
            ['ok', 'Attrattiva turistica', 'Spiaggia + esperienze: cenote, haciendas, rovine maya, cultura e Mérida'],
            ['ok', 'Proprietà privata', 'Sì'],
            ['ok', 'Istituzioni e certezza del diritto', 'Modello noto all’investitore italiano: catasto, registro immobiliare e notai'],
            ['ok', 'Lingua', 'Spagnolo'],
            ['ok', 'Gastronomia', 'La più ricca e completa'],
            ['ok', 'Tipo di investimento turistico', 'Destinazione equilibrata: spiaggia, esperienze, cultura, città e crescita'],
          ],
        },
        {
          id: 'dest-punta-cana', tipo: 'destinazione',
          nome: 'Repubblica Dominicana / Punta Cana',
          criteri: [
            ['ok', 'Collegamenti e accesso', 'Buon collegamento, accesso relativamente diretto'],
            ['attenzione', 'Spiagge', 'Spiaggia caraibica, con sargasso'],
            ['attenzione', 'Attrattiva turistica', 'Turismo balneare, molto orientato all’all inclusive'],
            ['ok', 'Proprietà privata', 'Sì'],
            ['attenzione', 'Istituzioni e certezza del diritto', 'Struttura relativamente familiare'],
            ['ok', 'Lingua', 'Spagnolo'],
            ['attenzione', 'Gastronomia', 'Buona, ma meno distintiva'],
            ['attenzione', 'Tipo di investimento turistico', 'Spiaggia e resort: modello più chiuso, all inclusive'],
          ],
        },
        {
          id: 'dest-asia', tipo: 'destinazione',
          nome: 'Sud-est asiatico', sottotitolo: 'Filippine, Bali (Indonesia) e Thailandia',
          criteri: [
            ['attenzione', 'Collegamenti e accesso', 'Tragitti lunghi e più complessi, meno comodo dall’Italia'],
            ['ok', 'Spiagge', 'Spiagge molto belle e pulite'],
            ['ok', 'Attrattiva turistica', 'Spiaggia + esperienze, turismo internazionale consolidato'],
            ['no', 'Proprietà privata', 'No'],
            ['no', 'Istituzioni e certezza del diritto', 'Quadro meno familiare e meno chiaro per l’investitore italiano'],
            ['attenzione', 'Lingua', 'Inglese + lingue locali'],
            ['ok', 'Gastronomia', 'Molto attraente, ma più lontana culturalmente'],
            ['attenzione', 'Tipo di investimento turistico', 'Destinazione esotica ed esperienziale, ma lontana e più complessa'],
          ],
        },
        {
          id: 'dest-paraguay', tipo: 'destinazione',
          nome: 'Paraguay',
          criteri: [
            ['attenzione', 'Collegamenti e accesso', 'Meno collegamenti turistici, accesso meno diretto'],
            ['no', 'Spiagge', 'Non ha spiagge né mare'],
            ['no', 'Attrattiva turistica', 'Non è una meta forte di turismo internazionale'],
            ['ok', 'Proprietà privata', 'Sì'],
            ['attenzione', 'Istituzioni e certezza del diritto', 'Struttura simile in linea di massima'],
            ['ok', 'Lingua', 'Spagnolo / guaraní'],
            ['attenzione', 'Gastronomia', 'Limitata come attrattiva turistica internazionale'],
            ['attenzione', 'Tipo di investimento turistico', 'Più limitata per il turismo vacanziero internazionale'],
          ],
        },
        {
          id: 'nessun-vincitore', tipo: 'frase',
          titolo: 'Non si tratta di scegliere un vincitore in partenza, ma di verificare le sue condizioni come meta d’investimento',
        },
        {
          id: 'diversificare', tipo: 'tabella', sopra: '01 · Confrontare',
          titolo: 'Diversificare non significa eliminare il rischio',
          colonne: ['Cosa può offrire?', 'Cosa aggiunge?'],
          righe: [
            ['Esposizione ad altri mercati e cicli', 'Rischio di cambio e normativo'],
            ['Accesso a diverse opportunità immobiliari', 'Gestione a distanza'],
            ['Minore dipendenza da un solo Paese', 'Costi, fiscalità e liquidità diversi'],
          ],
          nota: 'Diversificare richiede di analizzare sia i vantaggi sia le nuove responsabilità',
        },
        {
          id: 'tempesta', tipo: 'tempesta', sopra: '01 · Confrontare',
          titolo: 'La tempesta perfetta',
          voci: [
            { titolo: 'Sargasso', immagini: [
              { img: 'sargasso-punta-cana-2025', didascalia: 'Punta Cana, 2025' },
              { img: 'sargasso-punta-cana-2026', didascalia: 'Punta Cana, 2026' },
              { img: 'sargasso-cancun', didascalia: 'Cancún' },
            ] },
            { titolo: 'Nuovi tipi di turismo' },
            { titolo: 'Nuovi tipi di investimento' },
          ],
        },
      ],
    },

    // ─────────────────────────────────────────────── 2
    {
      id: 'yucatan',
      nome: 'Yucatán',
      schermate: [
        { id: 'applichiamo', tipo: 'titolo', posizione: 'sinistra', titolo: 'Applichiamo questi criteri a…' },
        {
          id: 'dove', tipo: 'titolo', posizione: 'sinistra',
          sopra: 'Posizione', titolo: 'Dov’è lo Yucatán?', sotto: 'Dzilam de Bravo, costa nord',
        },
        {
          id: 'risposte', tipo: 'dati',
          titolo: 'Le risposte che ti servono',
          voci: [
            { etichetta: 'Domanda turistica', valore: '2,19 milioni', testo: 'di visitatori con pernottamento tra gennaio e ottobre 2025; luglio, record con un *+20,2%*' },
            { etichetta: 'Collegamenti', valore: 'Voli diretti', testo: 'da Roma e Milano per Cancún o Città del Messico, e collegamenti con Mérida' },
            { etichetta: 'Istituzioni', valore: 'Catasto · Registro · Notai', testo: 'Proprietà privata' },
            { etichetta: 'Contesto', valore: 'Costa del Golfo', testo: 'accanto alla riserva statale di Dzilam de Bravo, senza sargasso' },
            { etichetta: 'Sicurezza', valore: 'Mérida', testo: 'seconda città più sicura d’America, dopo Québec' },
          ],
          fonti: 'Fonti: SEFOTUR, Observatorio Turístico de Yucatán, CEOWORLD Magazine',
        },
        // Le tue foto dello Yucatán e di Mérida: mettile in public/foto e scrivile qui,
        // per esempio { img: 'foto/merida-1.jpg', didascalia: 'Mérida' }. Se la lista è vuota la schermata non compare.
        { id: 'foto-yucatan', tipo: 'galleria', titolo: 'Yucatán', immagini: [] },
      ],
    },

    // ─────────────────────────────────────────────── 3
    {
      id: 'dzilam',
      nome: 'Dzilam de Bravo',
      schermate: [
        {
          id: 'contesto', tipo: 'titolo', posizione: 'sinistra',
          titolo: 'Dzilam de Bravo: il contesto conta',
          voci: ['Costa nord dello Yucatán', 'Porto peschereccio', 'Riserva naturale vicina'],
        },
        {
          id: 'natura', tipo: 'immagini', sopra: 'Dzilam de Bravo',
          titolo: 'Natura', testo: 'Paesaggio, mangrovie ed esperienze legate al territorio',
          immagini: [{ img: 'laguna-pontile' }, { img: 'fenicotteri' }],
        },
        {
          id: 'offerta-esistente', tipo: 'immagini', sopra: 'Dzilam de Bravo',
          titolo: 'Offerta esistente', testo: 'Hotel, visite e attività: segnali da studiare insieme ai dati sulla domanda',
          immagini: [{ img: 'cartello-dzilam' }, { img: 'laguna-barche' }],
        },
        {
          id: 'chi-sceglie', tipo: 'profili',
          titolo: 'Chi sceglie di soggiornare qui?',
          voci: ['Coppie e weekend', 'Amanti della natura', 'Benessere e riposo', 'Piccoli ritiri ed esperienziale'],
          domande: ['Cosa cerca questo viaggiatore?', 'Quanto pagherebbe?', 'Con quali alternative confronta?'],
          nota: { testo: 'Oggi gli hotel di Dzilam costano tra *300 e 500 €* a notte*', fonte: '*Booking e Skyscanner, novembre 2026', daVerificare: true },
        },
        { id: 'prezzo-basso', tipo: 'frase', titolo: 'Non ogni prezzo basso è un’opportunità' },
      ],
    },

    // ─────────────────────────────────────────────── 4
    {
      id: 'verificare',
      nome: 'Verificare',
      schermate: [
        {
          id: 'cinque-verifiche', tipo: 'elenco', sopra: '02 · Verificare', numerato: true,
          titolo: 'Cinque verifiche prima di firmare',
          voci: [
            { titolo: 'Titolarità', testo: 'chi risulta come proprietario?' },
            { titolo: 'Vincoli', testo: 'ci sono ipoteche o debiti?' },
            { titolo: 'Uso del suolo', testo: 'cosa si può costruire legalmente?' },
            { titolo: 'Contratto', testo: 'cosa viene consegnato e quando?' },
            { titolo: 'Servizi e permessi', testo: 'cosa è approvato e cosa manca?' },
          ],
        },
        {
          id: 'tipi-terreno', tipo: 'fasce', sopra: '02 · Verificare',
          titolo: 'Tipi di terreno', testo: 'Nello Yucatán esistono 4 tipi di terreno',
          voci: [
            { titolo: 'Prima linea', img: 'terreno-prima-linea' },
            { titolo: 'Seconda linea', img: 'terreno-seconda-linea' },
            { titolo: 'Strada a meno di 2–5 km', img: 'terreno-strada' },
            { titolo: 'Entroterra 20+ km', img: 'terreno-entroterra' },
          ],
        },
        {
          id: 'cinque-documenti', tipo: 'documenti',
          sopra: 'Criteri legali da verificare in qualsiasi terreno dello Yucatán',
          titolo: '5 documenti da richiedere',
          voci: [
            { titolo: 'Visura elettronica e mappa catastale + certificato ipotecario', testo: 'Identificativo unico della proprietà. Deve essere proprietà privata ed essere libera da vincoli e debiti.', img: 'doc-1-visura' },
            { titolo: 'Titolo di proprietà', testo: 'Verificare la validità del titolo e assicurarsi che il venditore abbia il diritto di vendere.', img: 'doc-2-titolo' },
            { titolo: 'Contratto di compravendita', testo: 'Che attesti che il terreno è stato interamente pagato e NON ha debiti.', img: 'doc-3-contratto' },
            { titolo: 'Regolamenti urbanistici del comune', testo: 'Ottenere dal comune la fattibilità dell’uso e della destinazione del terreno.', img: 'doc-4-uso-suolo' },
            { titolo: 'Mappa catastale ufficiale', testo: 'Confermare i confini esatti e le misure del terreno.', img: 'doc-5-mappa-catastale' },
          ],
        },
        {
          id: 'compromesso', tipo: 'checklist', sopra: '02 · Verificare',
          titolo: 'Compromesso di compravendita', testo: 'Punti da controllare',
          gruppi: 2,
          voci: [
            'Dati anagrafici propri e del venditore',
            'Mappa catastale o visura elettronica dell’immobile',
            'Dimensioni del terreno e planimetria',
            'Elenco e date delle consegne',
            'Penali per inadempimento di entrambe le parti',
            'Cause di risoluzione: cosa succede se smetto di pagare? E se il promotore è inadempiente?',
            'Prezzi e piano di pagamento: date e importi',
            'Modalità di pagamento',
            'Recapiti',
            'Tempi per il trasferimento del rogito dopo il pagamento completo, o quando si può effettuare',
          ],
        },
        {
          id: 'regime', tipo: 'immagini', sopra: '02 · Verificare',
          titolo: 'Il regime di proprietà',
          testo: 'Nella penisola dello Yucatán esistono ampie superfici in regime di proprietà sociale. Prima di investire, è fondamentale verificare che il terreno sia proprietà privata, possa essere rogitato e sia libero da vincoli.',
          nota: 'Non basta che un terreno sia ben posizionato: deve poter essere acquistato in piena sicurezza giuridica.',
          immagini: [{ img: 'proprieta-sociale' }],
        },
        {
          id: 'permessi', tipo: 'permessi',
          titolo: 'I permessi di SOMO: a che punto sono?',
          voci: [
            { titolo: 'Fattibilità di fornitura dei servizi pubblici comunali', stato: 'Autorizzato', data: '11/04/2026', img: 'permesso-1' },
            { titolo: 'Fattibilità di uso del suolo', stato: 'Autorizzato', data: '11/04/2026', img: 'permesso-2' },
            { titolo: 'Parere di fattibilità dell’acqua potabile', stato: 'Autorizzato', data: '11/04/2026', img: 'permesso-3' },
            { titolo: 'Licenza di uso del suolo', stato: 'Autorizzato', data: '24/04/2026', img: 'permesso-4' },
            { titolo: 'Autorizzazione dello sviluppo immobiliare in regime condominiale', stato: 'Autorizzato', data: '06/05/2026', img: 'permesso-5' },
            { titolo: 'Licenza di urbanizzazione', stato: 'Autorizzato', data: '10/06/2026', img: 'permesso-6' },
          ],
          cta: { titolo: 'Vuoi vedere i documenti originali?', testo: 'Te li mostra il tuo consulente · Prenota la tua chiamata' },
        },
        {
          id: 'esperto', tipo: 'elenco', sopra: '02 · Verificare', numerato: true,
          titolo: 'Fatti consigliare da un esperto',
          testo: 'Stai decidendo con una consulenza reale o solo con le risposte di un’IA?',
          voci: [
            { titolo: 'Esperienza dimostrabile', testo: 'Ha lavorato a progetti simili?' },
            { titolo: 'Risultati verificabili', testo: 'Può mostrarti progetti consegnati?' },
            { titolo: 'Conoscenza del mercato', testo: 'Conosce sul posto la realtà legale e commerciale?' },
            { titolo: 'Trasparenza totale', testo: 'Ti spiega costi, rischi e condizioni?' },
            { titolo: 'Affiancamento reale', testo: 'Ti aiuta a verificare le informazioni prima di decidere?' },
          ],
          nota: 'Prenota la tua chiamata',
        },
        {
          id: 'errori', tipo: 'tabella', sopra: '02 · Verificare',
          titolo: 'Errori e scelte giuste quando si investe',
          testo: 'Cosa distingue un investimento attraente da un buon investimento',
          colonne: ['Errore', 'Scelta giusta'],
          righe: [
            ['Consulenti sbagliati', 'Consulenti con esperienza'],
            ['Mancanza di analisi', 'Decidere con i dati, non con le emozioni'],
            ['Fiducia cieca nell’IA', 'L’IA informa, l’esperto conferma'],
            ['Non controllare i documenti', 'Senza documenti non si firma'],
            ['Confondere l’esotico con il turistico', 'Cercare domanda reale, non solo paesaggio'],
            ['Credere che ciò che costa poco sia un buon investimento', 'Pagare il valore, non il prezzo'],
          ],
        },
      ],
    },

    // ─────────────────────────────────────────────── 5
    {
      id: 'chi',
      nome: 'Chi c’è dietro',
      schermate: [
        { id: 'chi-titolo', tipo: 'titolo', posizione: 'sinistra', sopra: '03 · Applicare', titolo: 'Chi c’è dietro il progetto' },
        {
          id: 'jose-maria', tipo: 'persona',
          nome: 'José María', ruolo: 'CEO', luogo: 'Indigo Cabins · Bacalar',
          img: 'jose-maria',
        },
        {
          id: 'indigo', tipo: 'immagini', sopra: 'Bacalar, Quintana Roo',
          titolo: 'Indigo Cabins',
          immagini: [{ img: 'indigo-render-1' }, { img: 'indigo-render-2' }, { img: 'indigo-render-3' }],
        },
        {
          id: 'indigo-cantiere', tipo: 'immagini', sopra: 'Bacalar, Quintana Roo',
          titolo: 'Indigo Cabins',
          immagini: [{ img: 'indigo-cantiere-1' }, { img: 'indigo-cantiere-2' }, { img: 'indigo-cantiere-3' }],
        },
        {
          id: 'ruiloba', tipo: 'elenco', sopra: 'Ruiloba · Dzilam de Bravo',
          titolo: 'Sviluppo d’investimento con uno scopo',
          voci: [
            'Equilibrio tra natura, crescita e qualità della vita',
            'Attenzione al benessere e alla comunità',
            'Creazione di opportunità e lavoro locale',
            'Progetto con una visione a lungo termine',
          ],
          immagine: 'ruiloba-masterplan',
        },
        {
          id: 'notizie', tipo: 'notizie',
          titolo: 'Notizie su Ruiloba',
          voci: ['Presenza sui media spagnoli e messicani', 'Migliaia di ore di video e contenuti online'],
          focus: { titolo: 'Focus su', voci: ['Investimento', 'Stile di vita', 'Sicurezza', 'Qualità della vita'] },
          immagini: [{ img: 'articolo-abc' }, { img: 'articolo-ecd' }],
        },
      ],
    },

    // ─────────────────────────────────────────────── 6
    {
      id: 'nasce',
      nome: 'Nasce SOMO',
      schermate: [
        {
          id: 'tendenze', tipo: 'nascita',
          titolo: 'Unendo queste tendenze nasce un’opportunità molto interessante.',
          sotto: 'Così nasce',
        },
        {
          id: 'luogo', tipo: 'immagini', titolo: 'Un luogo autentico e unico',
          testo: 'Un progetto pensato per investitori, viaggiatori e persone che amano la natura e il benessere',
          immagini: [{ img: 'luogo-autentico' }],
        },
        {
          id: 'esperienziale', tipo: 'immagini', titolo: 'Turismo esperienziale',
          testo: 'In linea con una delle tendenze in maggiore crescita: il turismo esperienziale e la qualità della vita in destinazioni emergenti.',
          immagini: [{ img: 'esperienziale' }],
        },
        {
          id: 'il-progetto', tipo: 'immagini', titolo: 'Il progetto',
          immagini: [{ img: 'somo-aereo' }], grande: true,
        },
      ],
    },

    // ─────────────────────────────────────────────── 7
    {
      id: 'pianta',
      nome: 'La pianta',
      schermate: [
        { id: 'mappa', tipo: 'titolo', posizione: 'sinistra', sopra: 'SOMO', titolo: 'Mappa e posizione' },
        {
          id: 'lotti', tipo: 'contatore',
          titolo: '200 lotti per bungalow',
          // {n} viene sostituito con il numero letto da data/lotti.json
          numero: '{disponibili}', etichetta: 'lotti disponibili',
          legenda: ['{disponibili} disponibili', '{riservati} riservati', '{venduti} venduti'],
          aggiornamento: 'Disponibilità al {data}',
        },
        { id: 'ingresso', tipo: 'luogo', titolo: 'Ingresso', immagini: [{ img: 'ingresso' }] },
        { id: 'bungalow', tipo: 'luogo', titolo: 'I bungalow', immagini: [{ img: 'bungalow-1' }, { img: 'bungalow-2' }] },
        { id: 'materiali', tipo: 'luogo', titolo: 'Materiali', testo: 'Legno, cemento, pietra naturale', immagini: [{ img: 'materiali' }, { img: 'doccia' }] },
        {
          id: 'club', tipo: 'luogo', titolo: 'Club',
          testo: 'Un luogo pensato per sentire: qui il lusso è tornare a connettersi',
          voci: ['Sala conferenze ed eventi', 'Aree relax', 'Ristoranti', 'Area comune'],
          immagini: [{ img: 'club-ristoranti' }, { img: 'club-eventi' }],
        },
        {
          id: 'beach-club', tipo: 'luogo', titolo: 'Beach Club',
          // L'asterisco non ha una nota nel PDF originale: da completare.
          testo: 'Soggiorno annuale incluso per i proprietari*',
          immagini: [{ img: 'beach-club-alto' }, { img: 'beach-club-terrazza' }],
        },
        { id: 'spiaggia', tipo: 'luogo', titolo: 'La spiaggia davanti al club', immagini: [{ img: 'spiaggia-1' }, { img: 'spiaggia-2' }] },
      ],
    },

    // ─────────────────────────────────────────────── 8
    {
      id: 'progressi',
      nome: 'Progressi e tempo',
      schermate: [
        { id: 'progressi', tipo: 'immagini', titolo: 'Progressi', immagini: [{ img: 'lavori-1' }, { img: 'lavori-2' }, { img: 'lavori-3' }] },
        {
          id: 'catasto', tipo: 'immagini', titolo: 'Progressi',
          voci: ['Lavori catastali', 'Inizio del frazionamento'],
          immagini: [{ img: 'rilievi-1' }, { img: 'lavori-4' }, { img: 'rilievi-2' }],
        },
        {
          id: 'tempo', tipo: 'linea-tempo',
          titolo: 'Cosa dovrebbe succedere perché il valore cresca?',
          inizio: 'Oggi', fine: '2032', fineEtichetta: 'Consegna prevista',
          fasi: [
            { titolo: 'Urbanizzazione e servizi', testo: 'Accessi, acqua ed elettricità in tutti i lotti' },
            { titolo: 'Club house e beach club', testo: 'I servizi che danno valore d’affitto a ogni bungalow' },
            { titolo: 'Primi bungalow in funzione', testo: 'Domanda reale dimostrata nel progetto stesso' },
            { titolo: 'Consolidamento della zona', testo: 'Più alloggi e servizi sulla costa di Dzilam de Bravo' },
          ],
          nota: 'Il tuo consulente ti aggiorna su ogni traguardo man mano che viene raggiunto',
        },
      ],
    },

    // ─────────────────────────────────────────────── 9
    {
      id: 'investimento',
      nome: 'L’investimento',
      schermate: [
        { id: 'tuo-investimento', tipo: 'frase', titolo: 'Il tuo investimento' },
        {
          id: 'perche-adesso', tipo: 'elenco', titolo: 'Perché investire adesso?',
          voci: ['Entrare fin da una fase iniziale', 'Lo Yucatán continua a crescere', 'Il turismo wellness è in auge', 'Maggiore potenziale di rivalutazione'],
          nota: 'Le migliori opportunità si individuano di solito prima che il mercato raggiunga la maturità.',
        },
        {
          id: 'cosa-ottiene', tipo: 'elenco', titolo: 'Cosa ottiene l’investitore?',
          voci: ['Patrimonio', 'Reddito turistico', 'Comunità', 'Potenziale di rivalutazione'],
          nota: 'Più che un lotto, a SOMO ti consegniamo le chiavi della tua libertà e del tuo relax',
        },
        {
          id: 'prezzo', tipo: 'prezzo',
          etichetta: 'Prezzo d’ingresso attuale', valore: '154 €', unita: 'al m²',
          riferimento: { etichetta: 'Lotto di riferimento', m2: '234,32 m²', prezzo: '36.085,28 €' },
          nota: 'Partendo da questo prezzo analizziamo tre possibili scenari di evoluzione',
        },
        {
          id: 'scenari', tipo: 'scenari', titolo: 'Tre scenari di rivalutazione',
          voci: [
            { nome: 'Prudente', prezzoM2: '250 €/m²', valore: '58.580 €', crescita: '+62,3 %' },
            { nome: 'Base', prezzoM2: '332 €/m²', valore: '77.794 €', crescita: '+115,6 %' },
            { nome: 'Favorevole', prezzoM2: '400 €/m²', valore: '93.728 €', crescita: '+159,7 %' },
          ],
          etichettaValore: 'Valore stimato del lotto', etichettaCrescita: 'Rivalutazione stimata',
          spiegazione: 'Gli scenari rappresentano possibili evoluzioni del valore del lotto in base all’avanzamento del progetto, al consolidamento della zona e all’andamento del mercato.',
          garanzia: 'Scenari indicativi a scopo informativo. Non costituiscono una garanzia di rendimento né assicurano un prezzo di vendita futuro.',
          cta: 'Prenota la tua chiamata per vedere la tua simulazione personalizzata con spese e modalità di pagamento',
        },
        {
          id: 'proiezione', tipo: 'grafico', titolo: 'Proiezione di crescita', asse: 'Prezzo al m²',
          // Valori intermedi letti dal grafico del PDF (circa).
          punti: [
            { etichetta: 'Prevendita', valore: 154 },
            { etichetta: 'Tra 6 mesi', valore: 165 },
            { etichetta: 'Tra 1 anno', valore: 193 },
            { etichetta: 'Tra 5 anni', valore: 332 },
          ],
          noteGrafico: [
            { testo: 'Prevendita a *154 €* al m²' },
            { testo: 'Prezzo attuale di mercato: *332 €* al m² (circa)', daVerificare: true },
          ],
          garanzia: 'Proiezione indicativa. Non costituisce una garanzia di rendimento né di prezzo di vendita futuro.',
        },
        {
          id: 'vantaggi', tipo: 'vantaggi', titolo: 'Vantaggi di questa fase di prevendita',
          voci: [
            { titolo: 'Progetto architettonico', testo: 'Un progetto professionale per sviluppare la tua proprietà, accelerando la costruzione e la rivalutazione.', valore: '9.500 €' },
            { titolo: 'Costituzione della società in Messico o fideicomiso', testo: 'Per definire la struttura legale più adatta al tuo investimento.', valore: '1.500 €', nota: 'Disponibile solo per i primi 3 acquisti*' },
            { titolo: 'Consulenza fiscale', testo: 'Per chiarire i dubbi e garantire chiarezza fiscale in ogni fase del tuo investimento.', valore: '500 €' },
            { titolo: 'Consulenza legale', testo: 'Per chiarire i dubbi giuridici e semplificarti il percorso d’investimento.', valore: '500 €' },
          ],
        },
        {
          id: 'vantaggi-speciali', tipo: 'speciali', titolo: 'Vantaggi speciali',
          sopra: 'Riservato ai primi 10 acquirenti',
          voci: [
            { titolo: 'Biopiscina', valore: '12.000 €', img: 'biopiscina' },
            { titolo: 'Viaggio nello Yucatán', testo: '2 persone, 5 giorni: volo diretto di andata e ritorno più soggiorno', valore: '3.000 €', img: 'chichen-itza' },
          ],
          oppure: 'oppure',
          nota: 'Questi vantaggi non sono cumulabili: l’investitore dovrà scegliere tra il viaggio e la biopiscina',
        },
        {
          id: 'offerta', tipo: 'offerta', titolo: 'Offerta', sopra: 'Prezzo attuale: 154 €/m²',
          righe: [
            ['Lotto (esempio)', '36.085,28 €'],
            ['Progetto architettonico', '9.500 €'],
            ['Costituzione di fideicomiso o società', '1.500 €'],
            ['Viaggio per 2 persone a Mérida', '3.000 €'],
            ['Consulenza legale', '500 €'],
            ['Consulenza fiscale', '500 €'],
            ['Accesso prioritario alle nuove fasi', ''],
            ['Opportunità esclusive', ''],
          ],
          totale: ['Totale', '51.085,28 €'],
          vantaggi: '15.000 € di vantaggi inclusi',
        },
      ],
    },

    // ─────────────────────────────────────────────── 10
    {
      id: 'come',
      nome: 'Come investire',
      schermate: [
        {
          id: 'passi', tipo: 'passi', titolo: 'Come investire?',
          voci: [
            { numero: 'Passo 1', titolo: 'Contatta un consulente' },
            { numero: 'Passo 2', titolo: 'Studia il dossier' },
            { numero: '', titolo: 'Vieni a conoscere il progetto' },
            { numero: 'Passo 3', titolo: 'Prenota una chiamata' },
            { numero: 'Passo 4', titolo: 'Controlla documentazione e opzioni' },
            { numero: 'Passo 5', titolo: 'Scegli il tuo lotto e prenota' },
            { numero: 'Passo 6', titolo: 'Firma il tuo contratto' },
          ],
        },
        {
          id: 'prenotazioni', tipo: 'prenotazioni',
          sopra: 'Prenotazioni aperte per questa fase di prevendita',
          titolo: 'Riservato ai primi 10 acquirenti',
          da: 'Da', prezzo: '36.085,28 €',
          consegna: 'Consegna prevista: 2032',
          scenariTitolo: 'Valore stimato del lotto in tre scenari',
          scenari: [['Prudente', '58.580 €'], ['Base', '77.794 €'], ['Favorevole', '93.728 €']],
          garanzia: 'Scenari indicativi. Non costituiscono una garanzia di rendimento né di prezzo di vendita futuro.',
          nota: 'Piano di finanziamento disponibile',
        },
        {
          id: 'finanziamento', tipo: 'finanziamento', titolo: 'Finanziamento',
          voci: [
            { valore: '30%', testo: 'di anticipo + 12 rate mensili' },
            { valore: '12', testo: 'mesi al massimo di finanziamento' },
            { valore: '5%', testo: 'di sconto sul prezzo totale del lotto con pagamento in contanti' },
          ],
          nota: 'Chiedi al tuo consulente',
        },
        {
          id: 'garanzia', tipo: 'frase', sopra: 'Garanzia',
          titolo: 'Se non viene costruito, ti restituiamo il 100% del tuo investimento più una penale aggiuntiva del 20% di quanto hai pagato.',
        },
        {
          id: 'chiusura', tipo: 'chiusura',
          titolo: 'Prenota una chiamata con Alessia',
          sotto: '20 minuti · senza impegno',
          qrEtichetta: 'Scrivimi su WhatsApp',
          qrEtichettaPrenotazione: 'Prenota dal telefono',
        },
      ],
    },
  ],
};

// ───────────────────────────────────────────────────────────────────────────────
// PEZZO CAMPIONE del nuovo viaggio (index.html): 12 clic, dall'arrivo a SOMO all'offerta.

// ───────────────────────────── Le tappe (pezzo campione, versione 3D): src/tappe.js, regia in src/regia-tappe.js
export const TAPPE = {
  titolo: 'SOMO · Il viaggio',
  render: 'Render illustrativo',
  credito: 'Immagini satellitari: Sentinel-2 cloudless 2016 · EOX · Copernicus',
  passi: [
    { id: 'arrivo', logo: true, sotto: 'Dzilam de Bravo · Yucatán, Messico' },
    { id: 'progetto', sopra: '01 — Il progetto', titolo: '200 lotti per cabañas.', testo: 'Tra la giungla e il mare dello Yucatán, a 1 km dal paese.' },
    { id: 'luogo', titolo: 'Un luogo autentico e unico.', testo: 'Per investitori, viaggiatori e chi ama la natura e il benessere.' },
    {
      id: 'bel-progetto', frase: 'Un bel progetto non è sempre un *buon investimento*',
      testo: 'La domanda non è solo quanto potrebbe crescere, ma cosa dovrebbe succedere perché quella crescita sia possibile', r: 1,
    },
    {
      id: 'domanda', sopra: '02 — Partiamo da casa', titolo: 'Come analizzare un investimento immobiliare all’estero?',
      tappe: [{ numero: '01', titolo: 'Confrontare' }, { numero: '02', titolo: 'Verificare' }, { numero: '03', titolo: 'Applicare' }], r: 1,
    },
    {
      id: 'yucatan', sopra: '03 — Yucatán · domanda turistica', numero: '2,19 mln',
      testo: 'visitatori con pernottamento, gennaio–ottobre 2025',
      dopo: 'Luglio: record, *+20,2%*', fonte: 'Fonti: SEFOTUR, Observatorio Turístico de Yucatán', r: 1,
    },
    {
      id: 'disponibilita', sopra: '04 — Disponibilità', numero: '{disponibili}', testo: 'lotti disponibili su 200',
      legenda: true, aggiornamento: 'Disponibilità al {data}',
    },
    { id: 'beach-club', titolo: 'Il Club de Playa.', testo: 'Sul mare del Golfo, con la spiaggia davanti.' },
    {
      id: 'prezzo', sopra: '05 — Il prezzo', numero: '154 €', unita: 'al metro quadro',
      testo: 'Lotto 111 · 234,32 m² = *36.085,28 €*', dopo: 'Riservato ai primi 10 acquirenti', r: 1,
    },
  ],
};
