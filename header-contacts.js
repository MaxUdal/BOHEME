{
  const locations = document.getElementById('headerLocations');
  const compact = window.matchMedia('(max-width: 1080px)');
  const syncContactLayout = () => { locations.open = !compact.matches; };
  syncContactLayout();
  compact.addEventListener('change', syncContactLayout);
}
