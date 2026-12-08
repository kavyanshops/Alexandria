export function profileActivity(activity, books) {
  return books.flatMap((book) => {
    const dates = activity[book.id]
    if (!dates) return []
    return [
      { book, action: 'Opened', date: dates.openedAt },
      { book, action: 'Finished', date: dates.finishedAt },
    ].filter(({ date }) => typeof date === 'string' && !Number.isNaN(Date.parse(date)))
  }).sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
}
