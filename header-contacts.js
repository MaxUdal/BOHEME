{
  const locations = document.getElementById('headerLocations');
  const compact = window.matchMedia('(max-width: 1080px)');
  const syncContactLayout = () => { if (locations) locations.open = !compact.matches; };
  syncContactLayout();
  compact.addEventListener('change', syncContactLayout);
  const navigation = document.querySelector('nav[aria-label="Разделы сайта"]');
  if (navigation && !navigation.querySelector('#openPdfCatalogs, a[href$="pdf-catalogs.html"]')) {
    const catalogs = document.createElement('a');
    catalogs.href = 'pdf-catalogs.html';
    catalogs.textContent = 'Каталоги PDF';
    navigation.append(catalogs);
  }
}
