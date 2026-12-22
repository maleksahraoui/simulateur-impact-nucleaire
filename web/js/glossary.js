// Glossaire éducatif (US-17). Au moins 15 termes définis en langage clair.
// Renforce le cadre pédagogique : l'outil donne des ordres de grandeur, pas
// des prédictions. Module autonome : il construit son contenu et branche son
// bouton/fermeture lui-même.

const GLOSSARY = [
  ['Point d\'impact', 'Lieu choisi sur la carte où l\'explosion est simulée (latitude/longitude).'],
  ['Engin', 'Arme nucléaire choisie dans le catalogue ; détermine la puissance utilisée.'],
  ['Puissance (kilotonne, kt)', 'Énergie libérée, exprimée en milliers de tonnes d\'équivalent TNT.'],
  ['Équivalent TNT', 'Référence d\'énergie : 1 kt = l\'énergie de 1 000 tonnes de TNT.'],
  ['Altitude de détonation', 'Hauteur de l\'explosion : aérienne (en l\'air) ou au sol (surface).'],
  ['Détonation aérienne', 'Explosion en altitude : maximise la portée de l\'onde de choc.'],
  ['Détonation au sol', 'Explosion au niveau du sol : cratère et retombées plus marqués.'],
  ['Boule de feu', 'Sphère incandescente initiale ; vaporise tout dans son rayon.'],
  ['Surpression', 'Onde de choc qui écrase structures et corps (mesurée en pression).'],
  ['Effet thermique', 'Rayonnement de chaleur causant brûlures et incendies à distance.'],
  ['Rayonnement ionisant', 'Radiations émises par l\'explosion, dangereuses pour les tissus vivants.'],
  ['Zone d\'effet', 'Cercle coloré délimitant la portée d\'un effet (feu, souffle, thermique, radiation).'],
  ['Létalité', 'Proportion estimée de personnes tuées dans une zone donnée (0 à 1).'],
  ['Frappes multiples', 'Plusieurs points d\'impact dans une même simulation (jusqu\'à 10).'],
  ['Chevauchement', 'Recouvrement de zones de deux impacts proches ; les victimes communes ne sont comptées qu\'une fois.'],
  ['Sans double comptage', 'Une personne dans plusieurs zones n\'est comptée qu\'une seule fois.'],
  ['Glasstone & Dolan', 'Ouvrage de référence dont proviennent les formules d\'effets utilisées.'],
  ['Ordre de grandeur', 'Estimation approximative (à un facteur près), jamais une valeur exacte.'],
];

function openGlossary() {
  const body = document.getElementById('glossary-body');
  body.innerHTML =
    '<dl class="glossary">' +
    GLOSSARY.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('') +
    '</dl>';
  const modal = document.getElementById('glossary-modal');
  modal.style.display = 'flex';
  modal.classList.remove('open'); void modal.offsetWidth; modal.classList.add('open');
}

window.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('glossary-btn');
  if (btn) btn.addEventListener('click', openGlossary);
  const close = document.getElementById('glossary-close');
  if (close) close.addEventListener('click', () => {
    document.getElementById('glossary-modal').style.display = 'none';
  });
});
