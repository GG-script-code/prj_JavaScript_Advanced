const UNKNOWN_DATE_LABEL = 'Data sconosciuta';

function getDayLabel(date) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((todayStart - targetStart) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) return 'Oggi';
  if (diffDays === 1) return 'Ieri';

  return new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

// Groups consecutive stories of the same day, so the order of the list never changes
export function groupStoriesByDate(stories) {
  if (!Array.isArray(stories)) return [];

  const groups = [];

  for (const story of stories) {
    const label = story.time ? getDayLabel(new Date(story.time * 1000)) : UNKNOWN_DATE_LABEL;
    const lastGroup = groups.at(-1);

    if (lastGroup?.label === label) {
      lastGroup.stories.push(story);
    } else {
      groups.push({ label, stories: [story] });
    }
  }

  return groups;
}
