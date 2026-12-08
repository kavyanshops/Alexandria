const historical = {
  11: ['1865 edition title page', 'AlicesAdventuresInWonderlandTitlePage.jpg'],
  55: ['1900 first-edition cover', 'The Wonderful Wizard of Oz first edition cover.jpg'],
  84: ['1818 first-edition title page', 'Frankenstein 1818 edition title page.jpg'],
  120: ['1883 first-edition title page', 'Treasure Island (title page, 1883).webp'],
  174: ['1891 first book edition cover', 'Houghton HEW 12.10.15 - The Picture of Dorian Gray, 1891 (cover).jpg'],
  345: ['1897 first-edition cloth cover', 'Dracula-First-Edition-1897.jpg'],
  1228: ['1859 first-edition title page', 'Title page of On the origin of species LCCN92516964.jpg'],
  1342: ['1813 first-edition title page', 'PrideAndPrejudiceTitlePage.jpg'],
  19942: ['1759 frontispiece', 'Candide1759.jpg'],
}

const titlePages = new Set(['20', '2000'])
const digitalCovers = new Set(['98', '768', '1065', '1497', '1727', '2388', '2554', '5827', '10741', '28054'])

export function editionCover(book) {
  const archive = historical[book.id]
  const label = titlePages.has(book.id) ? 'Historical title page' :
    digitalCovers.has(book.id) ? 'Project Gutenberg digital cover' : 'Project Gutenberg edition artwork'
  return {
    image: `covers/${book.id}.webp`,
    label: archive?.[0] ?? label,
    source: archive ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(archive[1].replaceAll(' ', '_'))}` :
      `https://www.gutenberg.org/cache/epub/${book.id}/pg${book.id}.cover.medium.jpg`,
  }
}
