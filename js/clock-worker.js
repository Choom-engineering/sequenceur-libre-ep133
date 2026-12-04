// Réveille l'ordonnanceur à intervalle régulier. Un Worker est moins freiné
// que les minuteurs de la page quand l'interface est occupée.
let timer = null;
self.onmessage = ({ data }) => {
  if (data.cmd === 'start') {
    clearInterval(timer);
    timer = setInterval(() => self.postMessage('tick'), data.interval || 25);
  } else if (data.cmd === 'stop') {
    clearInterval(timer);
    timer = null;
  }
};
