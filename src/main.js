// Loaded separately so a missing WebGL 2 shows a message instead of a blank page.
import('./app.js').catch((error) => {
  console.error(error);
  document.getElementById('start').textContent = 'Unable to start';
  document.getElementById('blurb').textContent =
    'This game needs WebGL 2. Try a current browser with graphics acceleration turned on.';
});
