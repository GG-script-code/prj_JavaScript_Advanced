export function getPartialLoadMessage(failedCount) {
  if (failedCount === 0) return '';

  const subject =
    failedCount === 1
      ? '1 notizia non è stata caricata'
      : `${failedCount} notizie non sono state caricate`;

  return `${subject} per un errore di connessione. Premi "Aggiorna news" per riprovare.`;
}
