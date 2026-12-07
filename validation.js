function validerNom(nom) {
  return true;
}

// Permet d'utiliser la fonction dans Node.js pour les tests.
if (typeof module !== "undefined" && module.exports) {
  module.exports = { validerNom };
}
