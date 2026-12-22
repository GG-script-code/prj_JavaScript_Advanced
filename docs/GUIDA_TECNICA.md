# Guida tecnica

Questa guida riassume come funziona l'applicazione e perché è fatta così. Serve a spiegare il progetto a chi lo valuta. Per installazione e funzionalità c'è il [README](../README.md).

## In breve

L'app scarica da Hacker News l'elenco degli ID delle ultime notizie, poi chiede i dettagli di 10 notizie alla volta e le mostra con titolo, link e data. È scritta in JavaScript senza framework, con Axios per le richieste, Vite per la build e Vitest per i test.

## Architettura

| Parte                         | Compito                                                                  |
| ----------------------------- | ------------------------------------------------------------------------ |
| `main.js`                     | Tiene lo stato, coordina i caricamenti e collega gli eventi              |
| `api/HackerNewsRepository.js` | Parla con l'API, controlla i dati ricevuti e gestisce la cache           |
| `ui/`                         | Aggiorna la pagina: lista, pulsanti, ricerca, tema                       |
| `utils/`                      | Funzioni piccole e indipendenti: filtro, ordinamento, date, testo sicuro |
| `config.js`, `storage.js`     | Configurazione condivisa e accesso protetto a `localStorage`             |

Lo stato è un unico oggetto in `main.js`: ID disponibili, pagina corrente, notizie caricate, numero di notizie mancanti, filtri e caricamento in corso.

## Flussi principali

**Avvio**

1. `loadFirstPage` blocca i pulsanti e chiede gli ID a `newstories.json`.
2. `loadNextPage` prende i primi 10 ID e chiede i dettagli di ogni notizia, in parallelo.
3. Le notizie vengono mostrate nell'ordine dell'elenco di Hacker News, divise per giorno. Se l'utente cerca o ordina per titolo, la lista viene filtrata o riordinata.
4. I pulsanti tornano attivi.

**Carica altre news**: ripete i passi 2-4 con i 10 ID successivi. Il pulsante sparisce quando gli ID sono finiti.

**Aggiorna news**: azzera lo stato e ricomincia dall'avvio.

**Errori**

| Caso                             | Cosa succede                                                      |
| -------------------------------- | ----------------------------------------------------------------- |
| L'elenco degli ID non arriva     | Messaggio di errore; si riprova con "Aggiorna news"               |
| Tutte le 10 richieste falliscono | Messaggio di errore; si riprova la stessa pagina                  |
| Ne falliscono solo alcune        | Si mostrano le notizie arrivate e un avviso con quante ne mancano |
| Il server non risponde           | Dopo 10 secondi la richiesta è trattata come fallita              |
| Notizia eliminata o vuota        | Viene saltata                                                     |
| Titolo o data non validi         | "Senza titolo" o "Data sconosciuta"                               |

## Scelte da saper spiegare

**Perché il Repository Pattern?** Il resto dell'app chiede "le notizie" senza sapere da dove arrivano. Se l'API cambia, si modifica un solo file. Nei test si passa al costruttore un client finto (Dependency Injection), quindi non serve la rete.

**Quali sono i suoi limiti?** Aggiunge un livello in più tra la pagina e l'API: per una sola richiesta sarebbe eccessivo. Qui conviene perché la classe gestisce due endpoint, la cache, i dati mancanti e gli errori parziali. Inoltre contiene sia le richieste sia la cache: se crescessero molto, andrebbero separate.

**Perché un Singleton con i moduli ES?** Un modulo viene eseguito una volta sola: chi importa `config` riceve sempre lo stesso oggetto. `Object.freeze` impedisce di modificarlo per errore. Il limite è che tutti i file dipendono dallo stesso oggetto: per questo contiene solo impostazioni fisse e non lo stato dell'app.

**Perché `Promise.allSettled` e non `Promise.all`?** Con `Promise.all` basta una richiesta fallita per perdere tutte e 10 le notizie. `Promise.allSettled` aspetta tutte le risposte e permette di tenere quelle riuscite.

**Come si mantiene l'ordine originale?** Le richieste partono insieme e possono finire in ordine diverso, ma `Promise.allSettled` restituisce i risultati nell'ordine in cui sono state fatte. Ogni nuovo gruppo di 10 viene aggiunto in fondo alla lista.

**Perché un solo caricamento alla volta?** Due richieste contemporanee potrebbero duplicare le notizie, oppure una risposta vecchia potrebbe sostituire quella nuova.

**Perché `escapeHtml`?** I titoli arrivano dall'esterno e vengono inseriti con HTML. Senza questa funzione un titolo potrebbe contenere codice eseguibile (XSS). Per lo stesso motivo sono accettati solo link `http` e `https`.

**Perché la cache dura 10 minuti?** Evita di riscaricare le stesse notizie se si ricarica la pagina, senza mostrarle troppo vecchie. L'elenco degli ID non è in cache, quindi le novità si vedono sempre.

**Perché nessun framework?** L'app ha una sola pagina e uno stato piccolo: JavaScript basta e mostra meglio i concetti del corso.

## Test

I test si concentrano sulle parti critiche: dati, errori e caricamenti.

- Le funzioni in `utils/` sono provate direttamente, con dati validi e non validi.
- Il repository riceve un client finto che simula risposte, errori e dati mancanti.
- `main.js` è provato simulando i clic: caricamento, aggiornamento, errori, nuovi tentativi e clic ripetuti.
- Le date usano un orologio fisso, quindi il risultato non dipende da quando si eseguono i test.

I test girano in Node.js con elementi della pagina simulati. Tema e pulsante "Torna su" sono stati controllati a mano nel browser.

## Limiti noti

- Ricerca e ordinamento valgono solo per le notizie già caricate.
- Serve la connessione: l'app non funziona offline.
- L'app non è stata provata con uno screen reader reale.
- I link si aprono in una nuova scheda senza annunciarlo.

## Comandi

```bash
npm install          # Installa le dipendenze
npm run dev          # Avvia l'app in sviluppo
npm run test:run     # Esegue i test
npm run build        # Crea la versione finale in dist/
npm run preview      # Mostra la versione finale
```
