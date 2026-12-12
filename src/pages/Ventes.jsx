import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { appelApi, getUtilisateur } from '../lib/api';
import AvoirsListe from './AvoirsListe';
import { diffuserEtatPanier, diffuserVenteValidee, ecouterCanal } from '../lib/broadcast';
import Vignette from '../lib/Vignette';
import { normaliserTelephone } from '../lib/telephone';

const ONGLETS = [
  { id: 'nouvelle', label: 'Nouvelle vente' },
  { id: 'attente', label: 'En attente' },
  { id: 'credit', label: 'Ventes à crédit' },
  { id: 'historique', label: 'Historique' },
  { id: 'retours', label: 'Retours-Échanges' },
  { id: 'cartes', label: 'Cartes cadeaux' },
  { id: 'listes', label: 'Listes cadeaux' },
  { id: 'avoirs', label: 'Avoirs' },
];

const MODES_PAIEMENT = [
  'Espèces', 'Moov Money', 'MTN Money', 'Orange Money',
  'Wave', 'Carte bancaire', 'Bon d\'achat', 'Avoir',
];

// ------------------------------------------------------------
// TICKET DE CAISSE
// ------------------------------------------------------------
function construireTicketHtml({ vente, panier, remise, totalNet, paiements, contributionAvoir, avoirReference, lieuNom, vendeurNom, clientNom = '', avoirReste = null, estCredit, montantRestant, tarifGros, bonusFidelite = 0, fidelite = null }) {
  const date = new Date(vente.createdAt || Date.now());
  const dateTexte = date.toLocaleDateString('fr-FR');
  const heureTexte = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const logoUrl = `${window.location.origin}/logo-archange-bebe.png`;

  const lignesHtml = panier.map((l) => `
    <tr>
      <td colspan="3" class="designation">${l.designation}</td>
    </tr>
    <tr>
      <td>${l.quantite} × ${l.prixUnitaire.toLocaleString('fr-FR')}</td>
      <td></td>
      <td class="montant">${(l.quantite * l.prixUnitaire).toLocaleString('fr-FR')} F</td>
    </tr>
  `).join('');

  const paiementsHtml = paiements.map((p) => `
    <div class="ligne-total"><span>${p.mode}</span><span>${p.montant.toLocaleString('fr-FR')} F</span></div>
    ${p.recu && p.recu > p.montant ? `<div class="ligne-total"><span>Reçu du client</span><span>${p.recu.toLocaleString('fr-FR')} F</span></div>
    <div class="ligne-total"><span>Monnaie rendue</span><span>${(p.recu - p.montant).toLocaleString('fr-FR')} F</span></div>` : ''}
  `).join('');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Ticket ${vente.numero}</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  body { font-family: Arial, Helvetica, sans-serif; font-weight: 600; width: 76mm; margin: 4mm auto; font-size: 13px; color: #000; }
  .centre { text-align: center; }
  .logo { max-width: 55mm; max-height: 25mm; margin-bottom: 4px; }
  h1 { font-size: 19px; font-weight: 800; margin: 0 0 2px 0; }
  .sous-titre { font-size: 12px; font-weight: 700; margin-bottom: 8px; }
  hr { border: none; border-top: 2px dashed #000; margin: 8px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 1px 0; vertical-align: top; }
  .designation { font-weight: 800; padding-top: 4px; }
  .montant { text-align: right; font-weight: 700; }
  .ligne-total { display: flex; justify-content: space-between; margin: 2px 0; font-weight: 700; }
  .total-final { font-weight: 800; font-size: 16px; margin-top: 6px; }
  .pied { text-align: center; margin-top: 12px; font-size: 12px; font-weight: 700; }
  .coordonnees { text-align: center; margin-top: 4px; font-size: 11px; font-weight: 600; line-height: 1.6; }
</style>
</head>
<body>
  <div class="centre">
    <img src="${logoUrl}" class="logo" alt="Archange Bébé" onerror="this.style.display='none'">
    <h1>ARCHANGE BÉBÉ</h1>
    <div class="sous-titre">${lieuNom || ''}</div>
    <div>${dateTexte} — ${heureTexte}</div>
    <div>Ticket ${vente.numero}</div>
    ${tarifGros ? '<div style="font-weight:800">TARIF DE GROS</div>' : ''}
    ${vendeurNom ? `<div>Vendeur : ${vendeurNom}</div>` : ''}
    ${clientNom ? `<div>Client : ${clientNom}</div>` : ''}
  </div>
  <hr>
  <table>${lignesHtml}</table>
  <hr>
  <div class="ligne-total"><span>Sous-total</span><span>${(totalNet + remise + bonusFidelite).toLocaleString('fr-FR')} F</span></div>
  ${bonusFidelite > 0 ? `<div class="ligne-total"><span>REMISE FIDÉLITÉ</span><span>−${bonusFidelite.toLocaleString('fr-FR')} F</span></div>` : ''}
  ${remise > 0 ? `<div class="ligne-total"><span>Remise</span><span>−${remise.toLocaleString('fr-FR')} F</span></div>` : ''}
  <div class="ligne-total total-final"><span>TOTAL</span><span>${totalNet.toLocaleString('fr-FR')} F</span></div>
  <hr>
  ${paiementsHtml}
  ${contributionAvoir > 0 ? `<div class="ligne-total"><span>Avoir ${avoirReference || ''}</span><span>−${contributionAvoir.toLocaleString('fr-FR')} F</span></div>` : ''}
  ${estCredit && montantRestant > 1 ? `<div class="ligne-total"><span>Reste dû (crédit)</span><span>${montantRestant.toLocaleString('fr-FR')} F</span></div>` : ''}
  ${avoirReste ? `<div class="ligne-total"><span>Reste de votre avoir</span><span>${Number(avoirReste.montant).toLocaleString('fr-FR')} F</span></div><div class="ligne-total"><span>Code à conserver</span><span>${avoirReste.reference}</span></div>` : ''}
  ${fidelite ? `<hr>
  <div class="ligne-total"><span>Statut fidélité</span><span>${fidelite.statut || '-'}</span></div>
  <div class="ligne-total"><span>Vos points</span><span>${Number(fidelite.pointsCourants || 0).toLocaleString('fr-FR')} pts</span></div>
  ${fidelite.changementStatut ? `<div class="ligne-total"><span>NOUVEAU STATUT</span><span>${fidelite.changementStatut.vers}</span></div>` : ''}
  ${fidelite.bonusDisponible > 0 ? `<div class="ligne-total"><span>Remise gagnée pour votre prochain achat</span><span>${Number(fidelite.bonusDisponible).toLocaleString('fr-FR')} F</span></div>` : ''}
  ${fidelite.prochainPalier ? `<div class="ligne-total"><span>Encore ${Number(fidelite.prochainPalier.restePoints).toLocaleString('fr-FR')} pts pour ${Number(fidelite.prochainPalier.bonus).toLocaleString('fr-FR')} F de remise</span><span></span></div>` : ''}` : ''}
  <hr>
  <div class="pied">Merci de votre visite !</div>
  <div class="coordonnees">
    Angré Carrefour Adama Sanogho, après le 22ème<br>
    0505380826 / 2722242008
  </div>
  <script>window.onload = () => window.print();</script>
</body>
</html>`;
}

// Reçu imprimable après un versement sur une vente à crédit — reprend le même
// habillage que le ticket de vente (logo, coordonnées), mais résume juste le
// versement et le nouveau solde, plutôt que de reprendre toutes les lignes
// d'articles de la vente d'origine.
function construireRecuReglementHtml({ vente, reglement, totalPayeApres, montantRestantApres }) {
  const date = new Date(reglement.createdAt || Date.now());
  const dateTexte = date.toLocaleDateString('fr-FR');
  const heureTexte = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const logoUrl = `${window.location.origin}/logo-archange-bebe.png`;

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Reçu de versement — ${vente.numero}</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  body { font-family: Arial, Helvetica, sans-serif; font-weight: 600; width: 76mm; margin: 4mm auto; font-size: 13px; color: #000; }
  .centre { text-align: center; }
  .logo { max-width: 55mm; max-height: 25mm; margin-bottom: 4px; }
  h1 { font-size: 19px; font-weight: 800; margin: 0 0 2px 0; }
  .sous-titre { font-size: 12px; font-weight: 700; margin-bottom: 8px; }
  hr { border: none; border-top: 2px dashed #000; margin: 8px 0; }
  .titre-recu { font-weight: 800; font-size: 15px; margin: 6px 0; text-transform: uppercase; }
  .ligne-total { display: flex; justify-content: space-between; margin: 3px 0; font-weight: 700; }
  .total-final { font-weight: 800; font-size: 16px; margin-top: 6px; border-top: 1px solid #000; padding-top: 4px; }
  .pied { text-align: center; margin-top: 12px; font-size: 12px; font-weight: 700; }
  .coordonnees { text-align: center; margin-top: 4px; font-size: 11px; font-weight: 600; line-height: 1.6; }
</style>
</head>
<body>
  <div class="centre">
    <img src="${logoUrl}" class="logo" alt="Archange Bébé" onerror="this.style.display='none'">
    <h1>ARCHANGE BÉBÉ</h1>
    <div class="sous-titre">${vente.lieu?.nom || ''}</div>
    <div>${dateTexte} — ${heureTexte}</div>
    <div class="titre-recu">Reçu de versement</div>
    <div>Vente d'origine : ${vente.numero}</div>
    ${vente.client ? `<div>Client : ${vente.client.nomComplet}</div>` : ''}
    ${vente.vendeur ? `<div>Vendeur : ${vente.vendeur.nomComplet}</div>` : ''}
  </div>
  <hr>
  <div class="ligne-total"><span>Total de la vente</span><span>${Number(vente.totalNet).toLocaleString('fr-FR')} F</span></div>
  <div class="ligne-total"><span>Versement (${reglement.mode})</span><span>${Number(reglement.montant).toLocaleString('fr-FR')} F</span></div>
  <div class="ligne-total"><span>Total déjà payé</span><span>${totalPayeApres.toLocaleString('fr-FR')} F</span></div>
  <div class="ligne-total total-final">
    <span>${montantRestantApres > 1 ? 'RESTE DÛ' : 'SOLDÉ'}</span>
    <span>${montantRestantApres > 1 ? montantRestantApres.toLocaleString('fr-FR') + ' F' : '0 F'}</span>
  </div>
  <hr>
  <div class="pied">Merci de votre visite !</div>
  <div class="coordonnees">
    Angré Carrefour Adama Sanogho, après le 22ème<br>
    0505380826 / 2722242008
  </div>
  <script>window.onload = () => window.print();</script>
</body>
</html>`;
}

function imprimerTicketDepuisHtml(html) {
  const fenetre = window.open('', '_blank', 'width=380,height=600');
  if (!fenetre) return;
  fenetre.document.write(html);
  fenetre.document.close();
}

// Retrouve le client comptoir de façon fiable : d'abord par son indicateur dédié,
// et par son nom en repli (au cas où l'indicateur n'aurait pas encore été posé côté
// serveur sur d'anciennes données) — jamais bloquant pour la caissière.
function trouverClientComptoir(clients) {
  return (
    clients.find((c) => c.estComptoir) ||
    clients.find((c) => c.nomComplet.trim().toLowerCase() === 'client comptoir')
  );
}

export default function Ventes() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const utilisateur = getUtilisateur();
  const estAdmin = utilisateur?.role === 'ADMIN';
  // Droit « Vente en gros » (case de l'écran Rôles) ; un administrateur l'a toujours. Le serveur
  // revérifie ce droit à chaque vente : ceci ne sert qu'à afficher ou non l'interrupteur.
  const peutVendreEnGros = estAdmin || (utilisateur?.permissions || []).includes('VENTE_GROS');
  const [ongletActif, setOngletActif] = useState(searchParams.get('onglet') || 'nouvelle');
  const [filtrePeriodeHistorique, setFiltrePeriodeHistorique] = useState(searchParams.get('periode') || 'toutes');
  const [filtreRemiseUniquement, setFiltreRemiseUniquement] = useState(searchParams.get('remise') === '1');

  const [panier, setPanier] = useState([]);
  const [recherche, setRecherche] = useState('');
  const champRechercheRef = useRef(null);
  const minuteurScanRef = useRef(null);
  const finPanierRef = useRef(null);
  const [filtrePanier, setFiltrePanier] = useState('');
  const [modeGros, setModeGros] = useState(false);
  const [resultats, setResultats] = useState([]);
  // Petites photos des articles côté caisse. Un interrupteur permet de les couper en un clic
  // si la caisse devait ralentir (choix mémorisé sur ce poste).
  const [afficherVignettes, setAfficherVignettes] = useState(() => localStorage.getItem('archange_vignettes') !== 'non');
  function changerAffichageVignettes(valeur) {
    setAfficherVignettes(valeur);
    localStorage.setItem('archange_vignettes', valeur ? 'oui' : 'non');
  }
  const [erreurRecherche, setErreurRecherche] = useState('');
  const [rechercheEnCours, setRechercheEnCours] = useState(false);
  const [remisePourcent, setRemisePourcent] = useState('');
  const [motifRemise, setMotifRemise] = useState('');
  const [pinDemande, setPinDemande] = useState(false);
  const [pinSaisi, setPinSaisi] = useState('');
  const [pinErreur, setPinErreur] = useState('');
  const [pinEnCours, setPinEnCours] = useState(false);

  const [lieux, setLieux] = useState([]);
  const [vendeurs, setVendeurs] = useState([]);
  const [lieuId, setLieuId] = useState('');
  const [vendeurId, setVendeurId] = useState('');
  const [typeVente, setTypeVente] = useState('Comptant');

  // --- Client de la vente en cours ---
  const [clients, setClients] = useState([]);
  const [clientId, setClientId] = useState('');
  // Règle « coordonnées obligatoires » (allumée par un administrateur) et dérogation choisie.
  const [regleCoordonnees, setRegleCoordonnees] = useState({ obligatoire: false, motifs: [] });
  const [sansCoordonnees, setSansCoordonnees] = useState(null); // { motif, detail } ou null
  const [selecteurMotifOuvert, setSelecteurMotifOuvert] = useState(false);
  const [motifChoisi, setMotifChoisi] = useState('');
  const [detailMotif, setDetailMotif] = useState('');
  // Programme de fidélité : état du client choisi (null si programme éteint ou client non identifié).
  const [etatFidelite, setEtatFidelite] = useState(null);
  const [clientSearch, setClientSearch] = useState('');
  const [creationClientOuverte, setCreationClientOuverte] = useState(false);
  const [nouveauClientNom, setNouveauClientNom] = useState('');
  const [nouveauClientTel, setNouveauClientTel] = useState('');
  const [creationClientEnCours, setCreationClientEnCours] = useState(false);
  const [erreurCreationClient, setErreurCreationClient] = useState('');

  const [paiements, setPaiements] = useState([]);
  const [modeAAjouter, setModeAAjouter] = useState(MODES_PAIEMENT[0]);
  const [montantAAjouter, setMontantAAjouter] = useState('');
  const [montantRecu, setMontantRecu] = useState('');

  // --- Avoir utilisé en paiement sur la nouvelle vente ---
  const [codeAvoir, setCodeAvoir] = useState('');
  const [avoirVerifie, setAvoirVerifie] = useState(null);
  const [avoirVerificationEnCours, setAvoirVerificationEnCours] = useState(false);
  const [erreurAvoir, setErreurAvoir] = useState('');

  const [venteEnCours, setVenteEnCours] = useState(false);
  const [erreurVente, setErreurVente] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [dernierTicketHtml, setDernierTicketHtml] = useState(null);

  const [ventesEnAttente, setVentesEnAttente] = useState([]);

  // --- Ventes à crédit ---
  const [creditVentes, setCreditVentes] = useState([]);
  const [creditChargement, setCreditChargement] = useState(false);
  const [creditErreur, setCreditErreur] = useState('');
  const [creditFiltre, setCreditFiltre] = useState('EN_COURS');
  const [venteReglementOuvert, setVenteReglementOuvert] = useState(null);
  const [modeReglement, setModeReglement] = useState(MODES_PAIEMENT[0]);
  const [montantReglement, setMontantReglement] = useState('');
  const [reglementEnCours, setReglementEnCours] = useState(false);

  // --- Retours / Échanges (avoirs) ---
  const [rechercheRetour, setRechercheRetour] = useState('');
  const [resultatsRetour, setResultatsRetour] = useState([]);
  const [rechercheRetourEnCours, setRechercheRetourEnCours] = useState(false);
  const [erreurRechercheRetour, setErreurRechercheRetour] = useState('');
  const [venteOrigine, setVenteOrigine] = useState(null);
  const [lignesRetour, setLignesRetour] = useState([]);
  const [lieuRetourId, setLieuRetourId] = useState('');
  const [retourEnCours, setRetourEnCours] = useState(false);
  const [erreurRetour, setErreurRetour] = useState('');
  const [avoirCree, setAvoirCree] = useState(null);

  // --- Historique + demandes d'annulation ---
  const [historiqueVentes, setHistoriqueVentes] = useState([]);
  const [historiqueChargement, setHistoriqueChargement] = useState(false);
  const [erreurHistorique, setErreurHistorique] = useState('');
  const [demandesAnnulation, setDemandesAnnulation] = useState([]);
  const [demandeAnnulationOuverte, setDemandeAnnulationOuverte] = useState(null);
  const [motifAnnulationSaisi, setMotifAnnulationSaisi] = useState('');
  const [actionAnnulationEnCours, setActionAnnulationEnCours] = useState(false);

  useEffect(() => {
    appelApi('GET', '/stock/lieux').then(setLieux).catch(() => {});
    appelApi('GET', '/clients').then(setClients).catch(() => {});
    rafraichirVentesEnAttente();
  }, []);

  function rafraichirVentesEnAttente() {
    appelApi('GET', '/ventes-en-attente').then(setVentesEnAttente).catch(() => {});
  }

  // Si on arrive depuis la fiche d'un client fraîchement créé (?clientId=123), on le
  // présélectionne automatiquement dès que la liste des clients est chargée, puis on
  // retire le paramètre de l'URL pour ne pas le réappliquer à une prochaine vente.
  // À défaut, on présélectionne "Client Comptoir" par défaut (au lieu de laisser le
  // champ vide) — c'est le client le plus fréquent en caisse.
  useEffect(() => {
    const idDepuisUrl = searchParams.get('clientId');
    if (idDepuisUrl && clients.some((c) => String(c.id) === idDepuisUrl)) {
      setClientId(idDepuisUrl);
      setOngletActif('nouvelle');
      setSearchParams({}, { replace: true });
      return;
    }
    if (!clientId && clients.length > 0) {
      const comptoir = trouverClientComptoir(clients);
      if (comptoir) setClientId(String(comptoir.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients]);

  // La liste des vendeurs proposés dépend de la boutique choisie : on recharge à
  // chaque changement, et on désélectionne le vendeur en cours s'il n'est plus
  // dans la nouvelle liste (cas d'un vendeur assigné à une autre boutique).
  // S'il n'y a qu'un seul vendeur pour cette boutique, on le présélectionne
  // automatiquement (pas besoin de le choisir à chaque vente).
  useEffect(() => {
    const suffixe = lieuId ? `?lieuId=${lieuId}` : '';
    appelApi('GET', `/vendeurs${suffixe}`)
      .then((liste) => {
        setVendeurs(liste);
        setVendeurId((precedent) => {
          if (precedent && liste.some((v) => String(v.id) === String(precedent))) return precedent;
          if (liste.length === 1) return String(liste[0].id);
          return '';
        });
      })
      .catch(() => {});
  }, [lieuId]);

  useEffect(() => {
    if (!estAdmin && !lieuId && lieux.length > 0) {
      // La boutique assignée au compte (Utilisateurs → Boutique assignée) prime
      // toujours ; à défaut (compte non assigné), on retombe sur la première
      // boutique disponible.
      const lieuAssigne = utilisateur?.lieuId
        ? lieux.find((l) => l.id === utilisateur.lieuId)
        : null;
      const boutique = lieuAssigne || lieux.find((l) => l.type === 'BOUTIQUE') || lieux[0];
      if (boutique) setLieuId(String(boutique.id));
    }
  }, [lieux, estAdmin, lieuId, utilisateur]);

  async function chargerCredits() {
    setCreditChargement(true);
    setCreditErreur('');
    try {
      const suffixe = creditFiltre !== 'TOUS' ? `?statut=${creditFiltre}` : '';
      const donnees = await appelApi('GET', `/credits${suffixe}`);
      setCreditVentes(donnees);
    } catch (err) {
      setCreditErreur(err.message);
    } finally {
      setCreditChargement(false);
    }
  }

  useEffect(() => {
    if (ongletActif === 'credit') {
      chargerCredits();
    }
  }, [ongletActif, creditFiltre]);

  // Fait défiler automatiquement le panier jusqu'au dernier article ajouté/modifié —
  // sans ça, une longue liste oblige à scroller à la main pour voir/ajuster la dernière
  // ligne qu'on vient de scanner.
  useEffect(() => {
    finPanierRef.current?.scrollIntoView({ block: 'nearest' });
  }, [panier]);

  function ouvrirFormulaireReglement(vente) {
    setVenteReglementOuvert(vente.id);
    setModeReglement(MODES_PAIEMENT[0]);
    setMontantReglement(String(vente.montantRestant));
  }

  function fermerFormulaireReglement() {
    setVenteReglementOuvert(null);
    setMontantReglement('');
  }

  async function validerReglement(venteId) {
    setCreditErreur('');
    const montant = Number(montantReglement);
    if (!montant || montant <= 0) {
      setCreditErreur('Indiquez un montant valide.');
      return;
    }
    setReglementEnCours(true);
    try {
      const resultat = await appelApi('POST', `/credits/${venteId}/reglements`, { montant, mode: modeReglement });
      fermerFormulaireReglement();
      await chargerCredits();
      const html = construireRecuReglementHtml(resultat);
      imprimerTicketDepuisHtml(html);
    } catch (err) {
      setCreditErreur(err.message);
    } finally {
      setReglementEnCours(false);
    }
  }

  // Le code d'un avoir est « AV- » suivi de chiffres : si la caissière ne tape que les chiffres
  // (ou « AV » sans tiret, ou avec des espaces), on complète pour elle.
  function normaliserCodeAvoir(brut) {
    const t = String(brut || '').replace(/\s+/g, '').toUpperCase();
    if (!t) return '';
    if (/^\d+$/.test(t)) return `AV-${t}`;
    const m = t.match(/^AV[-_.]?(\d+)$/);
    return m ? `AV-${m[1]}` : t;
  }

  async function verifierAvoir() {
    const code = normaliserCodeAvoir(codeAvoir);
    if (!code) return;
    setCodeAvoir(code);
    setErreurAvoir('');
    setAvoirVerificationEnCours(true);
    try {
      const avoir = await appelApi('GET', `/avoirs/${encodeURIComponent(code)}`);
      if (avoir.statut !== 'ACTIF') {
        setErreurAvoir('Cet avoir a déjà été utilisé.');
        setAvoirVerifie(null);
      } else {
        setAvoirVerifie(avoir);
      }
    } catch (err) {
      setErreurAvoir(err.message);
      setAvoirVerifie(null);
    } finally {
      setAvoirVerificationEnCours(false);
    }
  }

  function retirerAvoir() {
    setCodeAvoir('');
    setAvoirVerifie(null);
    setErreurAvoir('');
  }

  async function gererRechercheRetour(e) {
    e.preventDefault();
    const q = rechercheRetour.trim();
    if (!q) return;
    setRechercheRetourEnCours(true);
    setErreurRechercheRetour('');
    try {
      const resultats = await appelApi('GET', `/retours/ventes?q=${encodeURIComponent(q)}`);
      setResultatsRetour(resultats);
    } catch (err) {
      setErreurRechercheRetour(err.message);
    } finally {
      setRechercheRetourEnCours(false);
    }
  }

  function selectionnerVenteOrigine(vente) {
    setVenteOrigine(vente);
    setLieuRetourId(String(vente.lieuId));
    setLignesRetour(
      vente.lignes.map((l) => ({
        articleId: l.articleId,
        designation: l.article.designation,
        prixUnitaire: Number(l.prixUnitaire),
        quantiteVendue: l.quantite,
        quantiteRetour: 0,
      }))
    );
    setResultatsRetour([]);
    setRechercheRetour('');
    setAvoirCree(null);
    setErreurRetour('');
  }

  function annulerSelectionRetour() {
    setVenteOrigine(null);
    setLignesRetour([]);
    setErreurRetour('');
  }

  // --- Historique + demandes d'annulation : logique ---

  function chargerHistorique() {
    setHistoriqueChargement(true);
    setErreurHistorique('');
    appelApi('GET', '/ventes')
      .then(setHistoriqueVentes)
      .catch((err) => setErreurHistorique(err.message))
      .finally(() => setHistoriqueChargement(false));
  }

  function chargerDemandesAnnulation() {
    if (!estAdmin) return;
    appelApi('GET', '/ventes/demandes-annulation')
      .then(setDemandesAnnulation)
      .catch(() => {});
  }

  useEffect(() => {
    if (ongletActif === 'historique') {
      chargerHistorique();
      chargerDemandesAnnulation();
    }
  }, [ongletActif]);

  function ouvrirDemandeAnnulation(venteId) {
    setDemandeAnnulationOuverte(venteId);
    setMotifAnnulationSaisi('');
  }

  async function envoyerDemandeAnnulation(venteId) {
    setActionAnnulationEnCours(true);
    try {
      await appelApi('POST', `/ventes/${venteId}/demander-annulation`, { motif: motifAnnulationSaisi || undefined });
      setDemandeAnnulationOuverte(null);
      chargerHistorique();
      chargerDemandesAnnulation();
    } catch (err) {
      setErreurHistorique(err.message);
    } finally {
      setActionAnnulationEnCours(false);
    }
  }

  async function confirmerAnnulation(venteId, motif) {
    setActionAnnulationEnCours(true);
    try {
      await appelApi('POST', `/ventes/${venteId}/annuler`, { motif });
      chargerHistorique();
      chargerDemandesAnnulation();
    } catch (err) {
      setErreurHistorique(err.message);
    } finally {
      setActionAnnulationEnCours(false);
    }
  }

  async function refuserDemande(venteId) {
    setActionAnnulationEnCours(true);
    try {
      await appelApi('POST', `/ventes/${venteId}/rejeter-annulation`);
      chargerHistorique();
      chargerDemandesAnnulation();
    } catch (err) {
      setErreurHistorique(err.message);
    } finally {
      setActionAnnulationEnCours(false);
    }
  }

  function changerQuantiteRetour(articleId, quantite) {
    setLignesRetour((prec) =>
      prec.map((l) =>
        l.articleId === articleId
          ? { ...l, quantiteRetour: Math.max(0, Math.min(quantite, l.quantiteVendue)) }
          : l
      )
    );
  }

  function changerPrixRetour(articleId, prix) {
    setLignesRetour((prec) =>
      prec.map((l) => (l.articleId === articleId ? { ...l, prixUnitaire: Number(prix) || 0 } : l))
    );
  }

  const montantAvoirEstime = lignesRetour.reduce(
    (s, l) => s + l.prixUnitaire * l.quantiteRetour, 0
  );

  async function validerRetour() {
    setErreurRetour('');
    const lignesAEnvoyer = lignesRetour.filter((l) => l.quantiteRetour > 0);
    if (lignesAEnvoyer.length === 0) {
      setErreurRetour('Indiquez au moins un article et une quantité à retourner.');
      return;
    }
    if (!lieuRetourId) {
      setErreurRetour("Sélectionnez la boutique où l'article revient en stock.");
      return;
    }
    setRetourEnCours(true);
    try {
      const avoir = await appelApi('POST', '/retours', {
        venteOrigineId: venteOrigine.id,
        lieuId: Number(lieuRetourId),
        lignes: lignesAEnvoyer.map((l) => ({
          articleId: l.articleId,
          quantite: l.quantiteRetour,
          prixUnitaire: l.prixUnitaire,
        })),
      });
      setAvoirCree(avoir);
      setVenteOrigine(null);
      setLignesRetour([]);
    } catch (err) {
      setErreurRetour(err.message);
    } finally {
      setRetourEnCours(false);
    }
  }

  async function lancerRecherche(q) {
    if (!q) return;

    setRechercheEnCours(true);
    setErreurRecherche('');
    try {
      const suffixeLieu = lieuId ? `&lieuId=${lieuId}` : '';
      const reponse = await appelApi('GET', `/articles/recherche?q=${encodeURIComponent(q)}${suffixeLieu}`);
      if (reponse.mode === 'exact' && reponse.resultats.length === 1) {
        ajouterAuPanier(reponse.resultats[0]);
        setResultats([]);
        setRecherche('');
      } else {
        setResultats(reponse.resultats);
      }
    } catch (err) {
      setErreurRecherche(err.message);
    } finally {
      setRechercheEnCours(false);
      // Toujours redonner le focus au champ (scan ou recherche), pour enchaîner
      // directement sur l'article suivant sans re-cliquer dedans.
      champRechercheRef.current?.focus();
    }
  }

  async function gererRecherche(e) {
    e.preventDefault();
    lancerRecherche(recherche.trim());
  }

  // Détecte un scan de code-barres (uniquement des chiffres, assez long pour ne
  // pas déclencher sur une simple saisie manuelle en cours) et lance la recherche
  // automatiquement, sans attendre un clic sur "Chercher" ou la touche Entrée —
  // utile si le lecteur ne valide pas toujours par un retour chariot. Ne s'applique
  // volontairement pas à la recherche par nom, qui reste manuelle (plusieurs
  // résultats possibles à choisir).
  function gererChangementRecherche(valeur) {
    setRecherche(valeur);
    if (minuteurScanRef.current) clearTimeout(minuteurScanRef.current);
    if (/^\d{8,}$/.test(valeur.trim())) {
      minuteurScanRef.current = setTimeout(() => {
        lancerRecherche(valeur.trim());
      }, 120);
    }
  }

  function ajouterAuPanier(article) {
    setPanier((prec) => {
      const existant = prec.find((l) => l.articleId === article.id);
      if (existant) {
        return prec.map((l) =>
          l.articleId === article.id ? { ...l, quantite: l.quantite + 1 } : l
        );
      }
      return [
        ...prec,
        {
          articleId: article.id,
          designation: article.designation,
          reference: article.reference || '',
          prixVente: Number(article.prixVente),
          prixGros: article.prixGros != null ? Number(article.prixGros) : null,
          prixUnitaire: modeGros && article.prixGros != null ? Number(article.prixGros) : Number(article.prixVente),
          quantite: 1,
          stockDispo: article.stockLieu ?? article.stockActuel,
          photoUrl: article.photoUrl || article.photos?.[0]?.url || null,
        },
      ];
    });
  }

  // Prix d'une ligne selon le tarif : en gros, le prix de gros s'il existe, sinon le prix normal
  // (la ligne est alors signalée). Les lignes anciennes, sans prixVente, gardent leur prix.
  function prixLigneSelonTarif(ligne, gros) {
    if (gros && ligne.prixGros != null) return Number(ligne.prixGros);
    return Number(ligne.prixVente ?? ligne.prixUnitaire);
  }

  function changerModeGros(valeur) {
    setModeGros(valeur);
    setPanier((prec) => prec.map((l) => ({ ...l, prixUnitaire: prixLigneSelonTarif(l, valeur) })));
  }

  function changerQuantite(articleId, delta) {
    setPanier((prec) =>
      prec
        .map((l) =>
          l.articleId === articleId ? { ...l, quantite: Math.max(0, l.quantite + delta) } : l
        )
        .filter((l) => l.quantite > 0)
    );
  }

  function retirerDuPanier(articleId) {
    setPanier((prec) => prec.filter((l) => l.articleId !== articleId));
  }

  function ouvrirCreationClient() {
    setNouveauClientNom(clientSearch.trim());
    setNouveauClientTel('');
    setErreurCreationClient('');
    setCreationClientOuverte(true);
  }

  async function creerClientRapide() {
    if (!nouveauClientNom.trim()) {
      setErreurCreationClient('Le nom est requis.');
      return;
    }
    if (regleCoordonnees.obligatoire && !normaliserTelephone(nouveauClientTel)) {
      setErreurCreationClient('Numéro de téléphone requis : 10 chiffres (ex. 07 07 07 07 07). Les formats +225 et 00225 sont acceptés.');
      return;
    }
    setCreationClientEnCours(true);
    setErreurCreationClient('');
    try {
      const nouveau = await appelApi('POST', '/clients', {
        nomComplet: nouveauClientNom.trim(),
        telephone: nouveauClientTel.trim() || undefined,
      });
      setClients((prec) => [...prec, nouveau]);
      setClientId(String(nouveau.id));
      setClientSearch('');
      setCreationClientOuverte(false);
    } catch (err) {
      setErreurCreationClient(err.message);
    } finally {
      setCreationClientEnCours(false);
    }
  }

  function choisirResultat(article) {
    ajouterAuPanier(article);
    setResultats([]);
    setRecherche('');
    champRechercheRef.current?.focus();
  }

  function reinitialiserVente() {
    setModeGros(false);
    setSansCoordonnees(null);
    setSelecteurMotifOuvert(false);
    setMotifChoisi('');
    setDetailMotif('');
    setPanier([]);
    setFiltrePanier('');
    setRemisePourcent('');
    setMotifRemise('');
    setClientId('');
    setClientSearch('');
    setPaiements([]);
    setMontantAAjouter('');
    setMontantRecu('');
    setTypeVente('Comptant');
    retirerAvoir();
    setPinDemande(false);
    setPinSaisi('');
    setPinErreur('');
  }

  // Le client se désiste avant paiement : on vide le panier en cours sans rien
  // enregistrer (ni en base, ni en liste d'attente). Simple confirmation pour
  // éviter un clic accidentel qui ferait perdre une vente en cours de saisie.
  function annulerVenteEnCours() {
    if (panier.length === 0) return;
    const confirme = window.confirm('Annuler cette vente ? Le panier sera vidé et rien ne sera enregistré.');
    if (!confirme) return;
    reinitialiserVente();
    setErreurVente('');
    setConfirmation(null);
  }

  const totalBrut = panier.reduce((somme, l) => somme + l.prixUnitaire * l.quantite, 0);
  const pourcentageRemise = Math.min(Math.max(Number(remisePourcent) || 0, 0), 100);
  const remise = Math.round((totalBrut * pourcentageRemise) / 100);
  const bonusDisponible = etatFidelite?.actif ? etatFidelite.bonusDisponible : 0;
  const bonusApplicable = bonusDisponible > 0 && remise === 0 && typeVente !== 'Crédit' && totalBrut >= bonusDisponible;
  // Remise de fidélité automatique : appliquée dès que le client y a droit (le serveur décide).
  const bonusApplique = bonusApplicable ? bonusDisponible : 0;
  const totalNet = totalBrut - remise - bonusApplique;
  const totalPaiements = paiements.reduce((s, p) => s + p.montant, 0);
  const contributionAvoir = avoirVerifie ? Math.min(Number(avoirVerifie.montant), totalNet) : 0;
  const resteAPayer = totalNet - totalPaiements - contributionAvoir;
  const monnaieARendre = montantRecu !== '' ? Number(montantRecu) - resteAPayer : null;
  const estCredit = typeVente === 'Crédit';

  // Diffuse en temps réel le panier de la vente en cours vers l'écran client (double
  // écran caisse), à chaque ajout/retrait d'article ou changement de remise.
  useEffect(() => {
    // Seuls les prix appliqués partent vers l'écran client : jamais le prix de gros ni le prix
    // normal « de côté » des lignes.
    diffuserEtatPanier({ panier: panier.map(({ prixGros, prixVente, ...ligne }) => ligne), remise, bonusFidelite: bonusApplique });
  }, [panier, remise, bonusApplique]);

  // Le montant proposé est le reste à payer, SAUF pour une vente à crédit : là, le champ reste vide
  // (c'est l'avance versée, facultative). Proposer le total en crédit faisait encaisser tout le
  // montant quand la caissière validait sans corriger le chiffre.
  useEffect(() => {
    if (panier.length > 0 && resteAPayer > 0 && !estCredit) {
      setMontantAAjouter(String(resteAPayer));
    } else if (panier.length === 0 || estCredit) {
      setMontantAAjouter('');
    }
  }, [panier.length, resteAPayer, estCredit]);

  // Crédit dont les paiements couvrent déjà tout le total : on demande une confirmation (2e clic).
  const [creditCompletConfirme, setCreditCompletConfirme] = useState(false);
  useEffect(() => { setCreditCompletConfirme(false); }, [paiements, typeVente, panier.length]);

  function ajouterPaiement() {
    const montant = Number(montantAAjouter);
    if (!montant || montant <= 0) return;
    // Espèces : on garde le montant donné par le client pour imprimer la monnaie rendue sur le ticket.
    const recu = modeAAjouter === 'Espèces' && montantRecu !== '' ? Number(montantRecu) : null;
    setPaiements((prec) => [...prec, { mode: modeAAjouter, montant, ...(recu && recu > montant ? { recu } : {}) }]);
    setMontantAAjouter('');
    setMontantRecu('');
  }

  function retirerPaiement(index) {
    setPaiements((prec) => prec.filter((_, i) => i !== index));
  }

  async function mettreEnAttente() {
    setErreurVente('');
    if (panier.length === 0) {
      setErreurVente('Le panier est vide, rien à mettre en attente.');
      return;
    }
    if (!lieuId) {
      setErreurVente('Sélectionnez une boutique avant de mettre en attente.');
      return;
    }

    try {
      await appelApi('POST', '/ventes-en-attente', {
        lieuId: Number(lieuId),
        donnees: { panier, remisePourcent, motifRemise, lieuId, vendeurId, clientId, typeVente, tarif: modeGros ? 'GROS' : 'DETAIL' },
      });
      rafraichirVentesEnAttente();
      reinitialiserVente();
      setConfirmation(null);
    } catch (err) {
      setErreurVente(err.message);
    }
  }

  function reprendreVente(id) {
    const vente = ventesEnAttente.find((v) => v.id === id);
    if (!vente) return;

    // Une vente mise en attente en gros n'est reprise en gros que par quelqu'un qui en a le droit ;
    // sinon on la remet aux prix normaux (le serveur l'aurait de toute façon refusée).
    const reprendreEnGros = vente.tarif === 'GROS' && peutVendreEnGros;
    setModeGros(reprendreEnGros);
    setPanier(vente.panier.map((l) => ({ ...l, prixUnitaire: prixLigneSelonTarif(l, reprendreEnGros) })));
    setRemisePourcent(vente.remisePourcent ?? '');
    setMotifRemise(vente.motifRemise);
    setLieuId(vente.lieuId);
    setVendeurId(vente.vendeurId);
    setClientId(vente.clientId || '');
    setTypeVente(vente.typeVente);
    setPaiements([]);

    appelApi('DELETE', `/ventes-en-attente/${id}`).catch(() => {});
    setVentesEnAttente((prec) => prec.filter((v) => v.id !== id));
    setOngletActif('nouvelle');
  }

  function supprimerVenteEnAttente(id) {
    appelApi('DELETE', `/ventes-en-attente/${id}`).catch(() => {});
    setVentesEnAttente((prec) => prec.filter((v) => v.id !== id));
  }

  async function soumettreVente(pinAUtiliser) {
    const idClientFinal = clientId
      ? Number(clientId)
      : trouverClientComptoir(clients)?.id;

    return appelApi('POST', '/ventes', {
      lieuId: Number(lieuId),
      vendeurId: vendeurId ? Number(vendeurId) : null,
      clientId: idClientFinal,
      typeVente: estCredit ? 'CREDIT' : 'COMPTANT',
      tarif: modeGros ? 'GROS' : undefined,
      sansCoordonnees: coordonneesManquantes && sansCoordonnees ? sansCoordonnees : undefined,
      remisePourcent: pourcentageRemise > 0 ? pourcentageRemise : undefined,
      motifRemise: motifRemise || undefined,
      remisePin: pinAUtiliser || undefined,
      avoirCode: avoirVerifie ? avoirVerifie.reference : undefined,
      lignes: panier.map((l) => ({
        articleId: l.articleId,
        quantite: l.quantite,
        prixUnitaire: l.prixUnitaire,
      })),
      paiements: paiements.map((p) => ({ mode: p.mode, montant: p.montant })),
    });
  }

  function finaliserApresVente(vente) {
    const lieuNom = lieux.find((l) => String(l.id) === String(lieuId))?.nom;
    const vendeurNom = vendeurs.find((v) => String(v.id) === String(vendeurId))?.nomComplet;
    const ticketHtml = construireTicketHtml({
      vente,
      panier,
      remise,
      totalNet: Number(vente.totalNet ?? totalNet),
      paiements,
      contributionAvoir,
      avoirReference: avoirVerifie?.reference,
      lieuNom,
      vendeurNom,
      clientNom: clientIdentifie ? clientActuel.nomComplet : '',
      avoirReste: vente.avoirReste || null,
      estCredit,
      montantRestant: resteAPayer,
      tarifGros: vente.tarif === 'GROS',
      bonusFidelite: Number(vente.bonusFidelite || 0),
      fidelite: vente.fidelite || null,
    });
    setDernierTicketHtml(ticketHtml);
    imprimerTicketDepuisHtml(ticketHtml);

    setConfirmation({ ...vente, montantRestantAffiche: estCredit ? resteAPayer : 0 });
    diffuserVenteValidee(vente);
    reinitialiserVente();
  }

  // ---- Coordonnées du client ----
  const clientActuel = clients.find((c) => String(c.id) === String(clientId));
  const clientIdentifie = !!clientActuel && !clientActuel.estComptoir && normaliserTelephone(clientActuel.telephone) !== null;
  const coordonneesManquantes = regleCoordonnees.obligatoire && !clientIdentifie;

  useEffect(() => {
    appelApi('GET', '/clients/regle-coordonnees').then(setRegleCoordonnees).catch(() => {});
  }, []);

  useEffect(() => {
    // Dès qu'un client identifié est choisi, la dérogation n'a plus lieu d'être.
    if (clientIdentifie) { setSansCoordonnees(null); setSelecteurMotifOuvert(false); }
  }, [clientIdentifie]);

  useEffect(() => {
    // État de fidélité du client choisi (statut, cumul, bonus) quand le programme est actif.
    if (!clientIdentifie || !clientId) { setEtatFidelite(null); return; }
    appelApi('GET', `/programme-fidelite/client/${clientId}`)
      .then(setEtatFidelite)
      .catch(() => setEtatFidelite(null));
  }, [clientId, clientIdentifie]);

  function confirmerSansCoordonnees() {
    setSansCoordonnees({ motif: motifChoisi, detail: detailMotif.trim() || undefined });
    setSelecteurMotifOuvert(false);
  }

  async function validerVente() {
    setErreurVente('');

    if (panier.length === 0) {
      setErreurVente('Le panier est vide.');
      return;
    }
    if (!lieuId) {
      setErreurVente('Sélectionnez une boutique.');
      return;
    }
    if (!vendeurId) {
      setErreurVente('Sélectionnez un vendeur.');
      return;
    }
    if (coordonneesManquantes && !sansCoordonnees) {
      setErreurVente('Coordonnées du client requises : choisissez ou créez le client (nom et téléphone), ou cliquez sur « Vendre sans coordonnées ».');
      return;
    }
    // Crédit : un montant tapé dans la case « Avance versée » mais pas ajouté serait perdu.
    if (estCredit && Number(montantAAjouter) > 0) {
      setErreurVente(
        `Vous avez tapé ${Number(montantAAjouter).toLocaleString('fr-FR')} F dans « Avance versée » sans cliquer sur « Ajouter ». `
        + 'Cliquez sur « Ajouter » pour enregistrer cette avance (ou videz la case si le client ne verse rien), puis validez.',
      );
      return;
    }
    if (!estCredit && paiements.length === 0 && contributionAvoir === 0) {
      setErreurVente('Ajoutez au moins un mode de paiement.');
      return;
    }
    if (resteAPayer < -1) {
      setErreurVente(`Le total des paiements dépasse le montant de ${Math.abs(resteAPayer).toLocaleString('fr-FR')} F.`);
      return;
    }
    if (estCredit && resteAPayer <= 1 && !creditCompletConfirme) {
      setCreditCompletConfirme(true);
      setErreurVente(
        `Attention : c'est une vente à crédit, mais les paiements ajoutés (${(totalPaiements + contributionAvoir).toLocaleString('fr-FR')} F) couvrent déjà tout le total. `
        + "Aucun reste dû ne sera enregistré. Si le client ne verse qu'une avance, retirez le paiement (✕) et ajoutez seulement le montant de l'avance. "
        + 'Pour valider quand même, cliquez à nouveau sur Valider.',
      );
      return;
    }
    if (!estCredit && resteAPayer > 1) {
      setErreurVente(`Il reste ${resteAPayer.toLocaleString('fr-FR')} F à couvrir.`);
      return;
    }

    // Si aucun client n'est choisi, la vente est associée à "Client Comptoir" — le
    // serveur s'en charge lui-même (le retrouve ou le crée si besoin), donc rien à
    // vérifier ici : la vente ne doit jamais être bloquée pour cette raison.

    setVenteEnCours(true);
    let venteCreee;
    try {
      venteCreee = await soumettreVente();
    } catch (err) {
      setVenteEnCours(false);
      if (err.pinAdminRequis) {
        setPinDemande(true);
        setPinSaisi('');
        setPinErreur('');
      } else {
        setErreurVente(err.message);
      }
      return;
    }
    setVenteEnCours(false);

    // À partir d'ici, la vente est déjà enregistrée côté serveur (stock décompté).
    // Un souci d'impression du ticket ou de l'écran client ne doit plus jamais faire
    // croire à un échec de la vente, ni laisser le panier revalidable — sans quoi on
    // risquerait de vendre les mêmes articles une seconde fois.
    try {
      finaliserApresVente(venteCreee);
    } catch {
      reinitialiserVente();
      setConfirmation({ ...venteCreee, montantRestantAffiche: estCredit ? resteAPayer : 0 });
      setErreurVente("La vente est bien enregistrée, mais le ticket ou l'écran client n'a pas pu s'afficher correctement.");
    }
  }

  async function confirmerPin() {
    if (!pinSaisi.trim()) {
      setPinErreur('Saisis le PIN administrateur.');
      return;
    }
    setPinEnCours(true);
    setPinErreur('');
    let venteCreee;
    try {
      venteCreee = await soumettreVente(pinSaisi.trim());
    } catch (err) {
      setPinErreur(err.message);
      setPinEnCours(false);
      return;
    }
    setPinDemande(false);
    setPinSaisi('');
    setPinEnCours(false);

    // Même précaution qu'après une validation normale : la vente est déjà
    // enregistrée, un souci d'affichage ne doit pas donner envie de revalider.
    try {
      finaliserApresVente(venteCreee);
    } catch {
      reinitialiserVente();
      setConfirmation({ ...venteCreee, montantRestantAffiche: estCredit ? resteAPayer : 0 });
      setErreurVente("La vente est bien enregistrée, mais le ticket ou l'écran client n'a pas pu s'afficher correctement.");
    }
  }

  function annulerPin() {
    setPinDemande(false);
    setPinSaisi('');
    setPinErreur('');
  }

  const ventesHistoriqueAffichees = historiqueVentes.filter((v) => {
    const d = new Date(v.createdAt);
    const maintenant = new Date();
    if (filtrePeriodeHistorique === 'jour' && d.toDateString() !== maintenant.toDateString()) return false;
    if (filtrePeriodeHistorique === 'mois' && (d.getFullYear() !== maintenant.getFullYear() || d.getMonth() !== maintenant.getMonth())) return false;
    if (filtreRemiseUniquement && !(Number(v.remiseMontant) > 0)) return false;
    return true;
  });

  return (
    <div style={styles.page}>
      <aside style={styles.sidebar}>
        <button onClick={() => navigate('/dashboard')} style={styles.boutonRetour}>
          ← Tableau de bord
        </button>
        <button
          onClick={() => window.open('/ecran-client', 'ecranClientJesmaU', 'width=520,height=850')}
          style={styles.boutonEcranClient}
        >
          🖥️ Écran client
        </button>
        <nav style={styles.nav}>
          {ONGLETS.map((onglet) => (
            <div
              key={onglet.id}
              onClick={() => setOngletActif(onglet.id)}
              style={onglet.id === ongletActif ? styles.navItemActif : styles.navItem}
            >
              {onglet.label}
              {onglet.id === 'attente' && ventesEnAttente.length > 0 && (
                <span style={styles.badgeCompteur}> ({ventesEnAttente.length})</span>
              )}
              {onglet.id === 'credit' && creditFiltre === 'EN_COURS' && creditVentes.length > 0 && (
                <span style={styles.badgeCompteur}> ({creditVentes.length})</span>
              )}
              {onglet.id === 'historique' && estAdmin && demandesAnnulation.length > 0 && (
                <span style={styles.badgeCompteur}> ({demandesAnnulation.length})</span>
              )}
            </div>
          ))}
        </nav>
      </aside>

      <main style={styles.contenu}>
        {ongletActif === 'attente' ? (
          <>
            <h2 style={styles.titreOnglet}>Ventes en attente</h2>
            {ventesEnAttente.length === 0 && (
              <p style={styles.texteMuet}>Aucune vente en attente pour l'instant.</p>
            )}
            <div style={styles.listeAttente}>
              {ventesEnAttente.map((vente) => {
                const totalVente = vente.panier.reduce(
                  (s, l) => s + l.prixUnitaire * l.quantite, 0
                );
                return (
                  <div key={vente.id} style={styles.carteAttente}>
                    <div style={styles.enTeteCarteAttente}>
                      <span style={{ fontWeight: 700 }}>
                        {totalVente.toLocaleString('fr-FR')} F
                      </span>
                      <span style={styles.texteMuet}>
                        {new Date(vente.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div style={styles.texteMuet}>
                      {vente.panier.reduce((s, l) => s + l.quantite, 0)} article(s) — {vente.panier.map((l) => `${l.designation} ×${l.quantite}`).join(', ')}
                    </div>
                    <div style={styles.boutonsCarteAttente}>
                      <button onClick={() => reprendreVente(vente.id)} style={styles.boutonReprendre}>
                        Reprendre
                      </button>
                      <button onClick={() => supprimerVenteEnAttente(vente.id)} style={styles.boutonRetirer}>
                        Supprimer
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : ongletActif === 'credit' ? (
          <>
            <h2 style={styles.titreOnglet}>Ventes à crédit</h2>

            <div style={{ display: 'flex', gap: 8 }}>
              {[
                { id: 'EN_COURS', label: 'En cours' },
                { id: 'SOLDE', label: 'Soldées' },
                { id: 'TOUS', label: 'Toutes' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setCreditFiltre(f.id)}
                  style={f.id === creditFiltre ? styles.filtreActif : styles.filtreInactif}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {creditErreur && <div style={styles.bandeauErreur}>{creditErreur}</div>}
            {creditChargement && <p style={styles.texteMuet}>Chargement…</p>}
            {!creditChargement && creditVentes.length === 0 && (
              <p style={styles.texteMuet}>Aucune vente à crédit pour ce filtre.</p>
            )}

            <div style={styles.listeAttente}>
              {creditVentes.map((vente) => (
                <div key={vente.id} style={styles.carteAttente}>
                  <div style={styles.enTeteCarteAttente}>
                    <span style={{ fontWeight: 700 }}>
                      Vente {vente.numero} — {Number(vente.totalNet).toLocaleString('fr-FR')} F
                    </span>
                    <span style={styles.texteMuet}>
                      {new Date(vente.createdAt).toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                  <div style={styles.texteMuet}>
                    Client : {vente.client ? vente.client.nomComplet : 'Non renseigné'}
                    {vente.vendeur ? ` — Vendeur : ${vente.vendeur.nomComplet}` : ''}
                    {vente.lieu ? ` — ${vente.lieu.nom}` : ''}
                  </div>
                  <div style={styles.ligneRecap}>
                    <span>Déjà payé</span>
                    <span>{Number(vente.totalPaye).toLocaleString('fr-FR')} F</span>
                  </div>
                  <div style={{ ...styles.ligneRecap, fontWeight: 700, color: vente.montantRestant > 1 ? 'var(--error)' : '#1E6B36' }}>
                    <span>{vente.montantRestant > 1 ? 'Reste dû' : 'Soldée'}</span>
                    <span>{Number(vente.montantRestant).toLocaleString('fr-FR')} F</span>
                  </div>

                  {vente.montantRestant > 1 && (
                    venteReglementOuvert === vente.id ? (
                      <div style={styles.ajoutPaiement}>
                        <select
                          style={styles.champInput}
                          value={modeReglement}
                          onChange={(e) => setModeReglement(e.target.value)}
                        >
                          {MODES_PAIEMENT.map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min="0"
                          style={{ ...styles.champInput, minWidth: 100 }}
                          placeholder="Montant"
                          value={montantReglement}
                          onChange={(e) => setMontantReglement(e.target.value)}
                        />
                        <button
                          onClick={() => validerReglement(vente.id)}
                          disabled={reglementEnCours}
                          style={styles.boutonAjouterPaiement}
                        >
                          {reglementEnCours ? '…' : 'Valider'}
                        </button>
                        <button onClick={fermerFormulaireReglement} style={styles.boutonRetirer}>
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <div style={styles.boutonsCarteAttente}>
                        <button onClick={() => ouvrirFormulaireReglement(vente)} style={styles.boutonReprendre}>
                          Enregistrer un paiement
                        </button>
                      </div>
                    )
                  )}
                </div>
              ))}
            </div>
          </>
        ) : ongletActif === 'historique' ? (
          <>
            <h2 style={styles.titreOnglet}>{estAdmin ? 'Historique des ventes' : "Ventes d'aujourd'hui"}</h2>

            {(filtrePeriodeHistorique !== 'toutes' || filtreRemiseUniquement) && (
              <div style={{ ...styles.carteAttente, background: 'var(--cream-deep)', maxWidth: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13 }}>
                  Filtre actif : {filtrePeriodeHistorique === 'jour' ? "aujourd'hui" : filtrePeriodeHistorique === 'mois' ? 'ce mois-ci' : 'toutes dates'}
                  {filtreRemiseUniquement ? ' — avec remise uniquement' : ''}
                </span>
                <button
                  onClick={() => { setFiltrePeriodeHistorique('toutes'); setFiltreRemiseUniquement(false); setSearchParams({}); }}
                  style={styles.boutonRetirer}
                >
                  Réinitialiser
                </button>
              </div>
            )}

            {erreurHistorique && <div style={styles.bandeauErreur}>{erreurHistorique}</div>}

            {estAdmin && demandesAnnulation.length > 0 && (
              <div style={{ ...styles.carteAttente, background: '#FBE4E1', maxWidth: 700 }}>
                <div style={{ fontWeight: 700, color: 'var(--error)' }}>
                  ⚠ {demandesAnnulation.length} demande(s) d'annulation en attente
                </div>
                {demandesAnnulation.map((v) => (
                  <div key={v.id} style={{ ...styles.carteAttente, background: 'var(--white)', marginTop: 8 }}>
                    <div style={styles.enTeteCarteAttente}>
                      <span style={{ fontWeight: 700 }}>{v.numero} — {Number(v.totalNet).toLocaleString('fr-FR')} F{v.tarif === 'GROS' && <span style={styles.badgeGros}>Gros</span>}{v.sansCoordonnees && <span style={styles.badgeSansCoord}>Sans coordonnées</span>}</span>
                      <span style={styles.texteMuet}>{v.demandeurAnnulation?.nomComplet}</span>
                    </div>
                    <div style={styles.texteMuet}>
                      Motif : {v.motifDemandeAnnulation || 'Non précisé'}
                    </div>
                    <div style={styles.boutonsCarteAttente}>
                      <button
                        onClick={() => confirmerAnnulation(v.id, v.motifDemandeAnnulation)}
                        disabled={actionAnnulationEnCours}
                        style={styles.boutonValider}
                      >
                        Annuler la vente
                      </button>
                      <button
                        onClick={() => refuserDemande(v.id)}
                        disabled={actionAnnulationEnCours}
                        style={styles.boutonRetirer}
                      >
                        Refuser
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {historiqueChargement && <p style={styles.texteMuet}>Chargement…</p>}
            {!historiqueChargement && ventesHistoriqueAffichees.length === 0 && (
              <p style={styles.texteMuet}>Aucune vente pour cette période.</p>
            )}

            <div style={styles.listeAttente}>
              {ventesHistoriqueAffichees.map((v) => (
                <div key={v.id} style={styles.carteAttente}>
                  <div style={styles.enTeteCarteAttente}>
                    <span style={{ fontWeight: 700 }}>{v.numero} — {Number(v.totalNet).toLocaleString('fr-FR')} F{v.tarif === 'GROS' && <span style={styles.badgeGros}>Gros</span>}{v.sansCoordonnees && <span style={styles.badgeSansCoord}>Sans coordonnées</span>}</span>
                    <span style={styles.texteMuet}>{new Date(v.createdAt).toLocaleString('fr-FR')}</span>
                  </div>
                  <div style={styles.texteMuet}>
                    {v.lieu?.nom} — {v.vendeur ? v.vendeur.nomComplet : '—'} — {v.typeVente === 'CREDIT' ? 'Crédit' : 'Comptant'}
                  </div>
                  {v.client && !v.client.estComptoir && (
                    <div style={{ ...styles.texteMuet, fontWeight: 600 }}>
                      Client : {v.client.nomComplet}{v.client.telephone ? ` — ${v.client.telephone}` : ''}
                    </div>
                  )}
                  {v.typeVente === 'CREDIT' && v.statut !== 'ANNULEE' && (() => {
                    const paye = (v.paiements || []).reduce((t, p) => t + Number(p.montant), 0)
                      + (v.reglements || []).reduce((t, r) => t + Number(r.montant), 0);
                    const reste = Math.max(0, Number(v.totalNet) - paye);
                    return (
                      <div style={{ fontSize: 13, fontWeight: 700, color: reste > 0 ? '#b3261e' : '#2e7d32' }}>
                        Payé {paye.toLocaleString('fr-FR')} F — {reste > 0 ? `reste dû ${reste.toLocaleString('fr-FR')} F` : 'soldée'}
                      </div>
                    );
                  })()}
                  {Number(v.remiseMontant) > 0 && (
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold-deep)' }}>
                      Remise : −{Number(v.remiseMontant).toLocaleString('fr-FR')} F
                    </div>
                  )}
                  <div style={styles.texteMuet}>
                    {v.lignes.map((l) => `${l.article.designation} ×${l.quantite}`).join(', ')}
                  </div>

                  {v.statut === 'ANNULEE' ? (
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--error)' }}>Vente annulée</span>
                  ) : v.demandeAnnulationEnCours ? (
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold-deep)' }}>Demande d'annulation en attente</span>
                  ) : demandeAnnulationOuverte === v.id ? (
                    <div style={styles.ajoutPaiement}>
                      <input
                        style={styles.champInput}
                        placeholder="Motif (optionnel)…"
                        value={motifAnnulationSaisi}
                        onChange={(e) => setMotifAnnulationSaisi(e.target.value)}
                      />
                      <button
                        onClick={() => envoyerDemandeAnnulation(v.id)}
                        disabled={actionAnnulationEnCours}
                        style={styles.boutonAjouterPaiement}
                      >
                        Envoyer
                      </button>
                      <button onClick={() => setDemandeAnnulationOuverte(null)} style={styles.boutonRetirer}>
                        Annuler
                      </button>
                    </div>
                  ) : (
                    <div style={styles.boutonsCarteAttente}>
                      <button onClick={() => ouvrirDemandeAnnulation(v.id)} style={styles.boutonReprendre}>
                        Demander l'annulation
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        ) : ongletActif === 'retours' ? (
          <>
            <h2 style={styles.titreOnglet}>Retours / Échanges</h2>

            {avoirCree && (
              <div style={styles.bandeauConfirmation}>
                ✅ Avoir {avoirCree.reference} créé — {Number(avoirCree.montant).toLocaleString('fr-FR')} F.
                Le client pourra l'utiliser lors d'un prochain achat avec ce code : {avoirCree.reference}
              </div>
            )}
            {erreurRetour && <div style={styles.bandeauErreur}>{erreurRetour}</div>}

            {!venteOrigine ? (
              <>
                <form onSubmit={gererRechercheRetour} style={styles.formRecherche}>
                  <input
                    autoFocus
                    style={styles.champInput}
                    placeholder="Numéro de vente, nom ou téléphone du client…"
                    value={rechercheRetour}
                    onChange={(e) => setRechercheRetour(e.target.value)}
                  />
                  <button type="submit" style={styles.boutonRecherche} disabled={rechercheRetourEnCours}>
                    {rechercheRetourEnCours ? '…' : 'Chercher'}
                  </button>
                </form>

                {erreurRechercheRetour && <p style={{ color: 'var(--error)', fontSize: 13 }}>{erreurRechercheRetour}</p>}

                {resultatsRetour.length > 0 && (
                  <div style={styles.listeAttente}>
                    {resultatsRetour.map((vente) => (
                      <div key={vente.id} style={styles.carteAttente}>
                        <div style={styles.enTeteCarteAttente}>
                          <span style={{ fontWeight: 700 }}>
                            Vente {vente.numero} — {Number(vente.totalNet).toLocaleString('fr-FR')} F
                          </span>
                          <span style={styles.texteMuet}>
                            {new Date(vente.createdAt).toLocaleDateString('fr-FR')}
                          </span>
                        </div>
                        <div style={styles.texteMuet}>
                          Client : {vente.client ? vente.client.nomComplet : 'Non renseigné'} — {vente.lieu.nom}
                        </div>
                        <div style={styles.texteMuet}>
                          {vente.lignes.map((l) => `${l.article.designation} ×${l.quantite}`).join(', ')}
                        </div>
                        <div style={styles.boutonsCarteAttente}>
                          <button onClick={() => selectionnerVenteOrigine(vente)} style={styles.boutonReprendre}>
                            Sélectionner
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {resultatsRetour.length === 0 && !erreurRechercheRetour && (
                  <p style={styles.texteMuet}>Recherchez la vente d'origine du client pour commencer un retour.</p>
                )}
              </>
            ) : (
              <>
                <div style={styles.carteAttente}>
                  <div style={styles.enTeteCarteAttente}>
                    <span style={{ fontWeight: 700 }}>Vente {venteOrigine.numero}</span>
                    <button onClick={annulerSelectionRetour} style={styles.boutonRetirer}>✕ Changer de vente</button>
                  </div>
                  <div style={styles.texteMuet}>
                    Client : {venteOrigine.client ? venteOrigine.client.nomComplet : 'Non renseigné'}
                  </div>
                </div>

                <label style={styles.champLabel}>
                  Boutique de retour (où l'article revient en stock)
                  <select style={styles.champInput} value={lieuRetourId} onChange={(e) => setLieuRetourId(e.target.value)}>
                    <option value="">—</option>
                    {lieux.map((l) => (
                      <option key={l.id} value={l.id}>{l.nom}</option>
                    ))}
                  </select>
                </label>

                <div style={styles.colonnePanier}>
                  <h3 style={styles.titreBloc}>Articles à retourner</h3>
                  {lignesRetour.map((ligne) => (
                    <div key={ligne.articleId} style={styles.ligneAmpanier}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{ligne.designation}</div>
                        <div style={{ fontSize: 12, color: 'var(--brown-soft)', display: 'flex', alignItems: 'center', gap: 6 }}>
                          Acheté ×{ligne.quantiteVendue} — Valeur unitaire :
                          <input
                            type="number"
                            min="0"
                            value={ligne.prixUnitaire}
                            onChange={(e) => changerPrixRetour(ligne.articleId, e.target.value)}
                            style={{ ...styles.champInput, minWidth: 80, padding: '4px 6px' }}
                          />
                          F
                        </div>
                      </div>
                      <div style={styles.controlesQuantite}>
                        <button onClick={() => changerQuantiteRetour(ligne.articleId, ligne.quantiteRetour - 1)} style={styles.boutonQte}>−</button>
                        <span>{ligne.quantiteRetour}</span>
                        <button onClick={() => changerQuantiteRetour(ligne.articleId, ligne.quantiteRetour + 1)} style={styles.boutonQte}>+</button>
                      </div>
                    </div>
                  ))}

                  <div style={styles.recapTotaux}>
                    <div style={styles.totalPanier}>
                      Valeur de l'avoir : {montantAvoirEstime.toLocaleString('fr-FR')} F
                    </div>
                  </div>
                </div>

                <div style={styles.boutonsAction}>
                  <button onClick={validerRetour} disabled={retourEnCours} style={styles.boutonValider}>
                    {retourEnCours ? 'Création…' : "Créer l'avoir"}
                  </button>
                </div>
              </>
            )}
          </>
        ) : ongletActif === 'avoirs' ? (
          <AvoirsListe />
        ) : ongletActif !== 'nouvelle' ? (
          <p style={styles.texteMuet}>Cet écran arrive dans une prochaine session.</p>
        ) : (
          <>
            <div style={styles.enTeteVente}>
              <div style={styles.blocBoutiqueVendeur}>
                <label style={styles.champLabel}>
                  Boutique {!estAdmin && <span style={styles.texteVerrouille}>(fixée)</span>}
                  <select
                    style={styles.champInput}
                    value={lieuId}
                    onChange={(e) => setLieuId(e.target.value)}
                    disabled={!estAdmin}
                  >
                    <option value="">—</option>
                    {lieux.map((l) => (
                      <option key={l.id} value={l.id}>{l.nom}</option>
                    ))}
                  </select>
                </label>
                <label style={styles.champLabel}>
                  Vendeur *
                  <select style={styles.champInput} value={vendeurId} onChange={(e) => setVendeurId(e.target.value)}>
                    <option value="">—</option>
                    {vendeurs.map((v) => (
                      <option key={v.id} value={v.id}>{v.nomComplet}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div style={styles.blocModeVente}>
                <label style={styles.champLabel}>
                  Type de vente
                  <select style={styles.champInput} value={typeVente} onChange={(e) => setTypeVente(e.target.value)}>
                    <option>Comptant</option>
                    <option>Crédit</option>
                  </select>
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              <div style={{ ...styles.blocClient, position: 'relative' }}>
                <span style={{ ...styles.champLabel, marginBottom: 4 }}>Client</span>
                {clientId ? (
                  <div style={styles.lignePaiement}>
                    <span>{clients.find((c) => String(c.id) === String(clientId))?.nomComplet || '—'}</span>
                    <button onClick={() => { setClientId(''); setClientSearch(''); }} style={styles.boutonRetirer}>✕</button>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        style={{ ...styles.champInput, flex: 1 }}
                        placeholder="Rechercher un client (nom ou téléphone)…"
                        value={clientSearch}
                        onChange={(e) => setClientSearch(e.target.value)}
                      />
                      <button type="button" onClick={ouvrirCreationClient} style={styles.boutonAjouterPaiement}>
                        + Nouveau
                      </button>
                    </div>
                    {clientSearch.trim() && (
                      <div style={styles.listeResultatsClient}>
                        {clients
                          .filter((c) =>
                            c.nomComplet.toLowerCase().includes(clientSearch.toLowerCase()) ||
                            (c.telephone || '').includes(clientSearch)
                          )
                          .slice(0, 6)
                          .map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => { setClientId(String(c.id)); setClientSearch(''); }}
                              style={styles.itemResultatClient}
                            >
                              {c.nomComplet}{c.telephone ? ` — ${c.telephone}` : ''}
                            </button>
                          ))}
                        {clients.filter((c) =>
                          c.nomComplet.toLowerCase().includes(clientSearch.toLowerCase()) ||
                          (c.telephone || '').includes(clientSearch)
                        ).length === 0 && (
                          <div style={{ padding: '8px 10px', fontSize: 13, color: 'var(--brown-soft)' }}>
                            Aucun client trouvé. <button type="button" onClick={ouvrirCreationClient} style={styles.lienCreerClient}>+ Créer "{clientSearch.trim()}"</button>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
                {!regleCoordonnees.obligatoire && (
                  <p style={{ ...styles.texteMuet, marginTop: 4 }}>
                    Laissé vide, la vente est associée à "Client Comptoir".
                  </p>
                )}
                {regleCoordonnees.obligatoire && clientIdentifie && (
                  <p style={{ ...styles.texteMuet, marginTop: 4, color: '#1E6B36', fontWeight: 600 }}>
                    ✓ Client identifié (nom et téléphone).
                  </p>
                )}
                {etatFidelite?.actif && (
                  <div style={styles.carteFidelite}>
                    <div style={{ fontWeight: 700 }}>
                      Fidélité{etatFidelite.statut ? ` — ${etatFidelite.statut}` : ''}
                      <span style={{ fontWeight: 500 }}> · {Number(etatFidelite.pointsCourants).toLocaleString('fr-FR')} points</span>
                    </div>
                    {etatFidelite.prochainPalier && (
                      <div style={etatFidelite.alerteProche ? styles.alerteFidelite : { fontSize: 12.5 }}>
                        {etatFidelite.alerteProche
                          ? `Plus que ${Number(etatFidelite.prochainPalier.restePoints).toLocaleString('fr-FR')} points pour ${Number(etatFidelite.prochainPalier.bonus).toLocaleString('fr-FR')} F de remise !`
                          : `Encore ${Number(etatFidelite.prochainPalier.restePoints).toLocaleString('fr-FR')} points pour ${Number(etatFidelite.prochainPalier.bonus).toLocaleString('fr-FR')} F de remise`}
                      </div>
                    )}
                    {bonusDisponible > 0 && (
                      bonusApplicable ? (
                        <div style={{ marginTop: 4, fontWeight: 700, color: '#1E6B36' }}>
                          Remise fidélité de {Number(bonusDisponible).toLocaleString('fr-FR')} F appliquée automatiquement
                        </div>
                      ) : (
                        <div style={{ fontSize: 12.5, marginTop: 4 }}>
                          Remise fidélité de {Number(bonusDisponible).toLocaleString('fr-FR')} F gagnée : elle s'appliquera sur un achat comptant, sans autre remise, d'au moins ce montant.
                        </div>
                      )
                    )}
                  </div>
                )}
                {coordonneesManquantes && (
                  <div style={styles.coordManquantes}>
                    <strong>Coordonnées requises</strong>
                    <div style={{ fontSize: 12.5, margin: '2px 0 6px' }}>
                      Choisissez ou créez le client (nom et téléphone).
                      {clientActuel && !clientActuel.estComptoir && !clientActuel.telephone
                        ? " Le client choisi n'a pas de numéro : ajoutez-le dans sa fiche (menu Clients)."
                        : ''}
                    </div>
                    {sansCoordonnees ? (
                      <div style={{ fontSize: 12.5 }}>
                        <span style={styles.badgeSansCoord}>Vente sans coordonnées</span>{' '}
                        {regleCoordonnees.motifs.find((m) => m.code === sansCoordonnees.motif)?.libelle}
                        {sansCoordonnees.detail ? ` — ${sansCoordonnees.detail}` : ''}{' '}
                        <button type="button" onClick={() => setSansCoordonnees(null)} style={styles.boutonRetirer}>Annuler</button>
                      </div>
                    ) : selecteurMotifOuvert ? (
                      <div style={{ fontSize: 13 }}>
                        <div style={{ fontWeight: 600, marginBottom: 4 }}>Pourquoi sans coordonnées ?</div>
                        {regleCoordonnees.motifs.map((m) => (
                          <label key={m.code} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, cursor: 'pointer' }}>
                            <input type="radio" name="motifSansCoordonnees" checked={motifChoisi === m.code} onChange={() => setMotifChoisi(m.code)} />
                            {m.libelle}
                          </label>
                        ))}
                        {motifChoisi === 'AUTRE' && (
                          <input
                            style={{ ...styles.champInput, marginTop: 4, width: '100%' }}
                            placeholder="Précisez (3 caractères au moins)"
                            value={detailMotif}
                            onChange={(e) => setDetailMotif(e.target.value)}
                          />
                        )}
                        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                          <button type="button" onClick={() => setSelecteurMotifOuvert(false)} style={styles.boutonRetirer}>Retour</button>
                          <button
                            type="button"
                            onClick={confirmerSansCoordonnees}
                            disabled={!motifChoisi || (motifChoisi === 'AUTRE' && detailMotif.trim().length < 3)}
                            style={styles.boutonAjouterPaiement}
                          >
                            Confirmer
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setSelecteurMotifOuvert(true)} style={styles.boutonAjouterPaiement}>
                        Vendre sans coordonnées
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div style={{ maxWidth: 340 }}>
                <label style={styles.champLabel}>
                  Code avoir (optionnel)
                  {!avoirVerifie ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        style={styles.champInput}
                        placeholder="Ex: AV-1234567890"
                        value={codeAvoir}
                        onChange={(e) => setCodeAvoir(e.target.value)}
                      />
                      <button
                        onClick={verifierAvoir}
                        disabled={avoirVerificationEnCours || !codeAvoir.trim()}
                        style={styles.boutonAjouterPaiement}
                      >
                        {avoirVerificationEnCours ? '…' : 'Vérifier'}
                      </button>
                    </div>
                  ) : (
                    <div style={{ ...styles.lignePaiement, background: '#DFF3E3' }}>
                      <span>Avoir {avoirVerifie.reference} — {Number(avoirVerifie.montant).toLocaleString('fr-FR')} F</span>
                      <button onClick={retirerAvoir} style={styles.boutonRetirer}>✕</button>
                    </div>
                  )}
                </label>
                {erreurAvoir && <p style={{ color: 'var(--error)', fontSize: 12, marginTop: 4 }}>{erreurAvoir}</p>}
              </div>
            </div>

            {confirmation && (
              <div style={styles.bandeauConfirmation}>
                ✅ Vente {confirmation.numero} enregistrée — {Number(confirmation.totalNet).toLocaleString('fr-FR')} F
                {confirmation.montantRestantAffiche > 1 && (
                  <> — reste dû (crédit) : {confirmation.montantRestantAffiche.toLocaleString('fr-FR')} F</>
                )}
                {confirmation.avoirReste && (
                  <> — reste d'avoir : {Number(confirmation.avoirReste.montant).toLocaleString('fr-FR')} F, code {confirmation.avoirReste.reference} (à noter pour le client)</>
                )}
                {dernierTicketHtml && (
                  <button
                    onClick={() => imprimerTicketDepuisHtml(dernierTicketHtml)}
                    style={{ ...styles.boutonAjouterPaiement, marginLeft: 12 }}
                  >
                    🖨️ Réimprimer le ticket
                  </button>
                )}
              </div>
            )}
            {erreurVente && <div style={styles.bandeauErreur}>{erreurVente}</div>}

            <div style={styles.zonePrincipale}>
              <div style={styles.blocAjoutArticle}>
                <h3 style={styles.titreBloc}>Ajouter un article</h3>
                <form onSubmit={gererRecherche} style={styles.formRecherche}>
                  <input
                    ref={champRechercheRef}
                    autoFocus
                    style={styles.champInput}
                    placeholder="Scanner ou taper un nom/code…"
                    value={recherche}
                    onChange={(e) => gererChangementRecherche(e.target.value)}
                  />
                  <button type="submit" style={styles.boutonRecherche} disabled={rechercheEnCours}>
                    {rechercheEnCours ? '…' : 'Chercher'}
                  </button>
                </form>

                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--brown-soft)', margin: '2px 0 6px' }}>
                  <input
                    type="checkbox"
                    checked={afficherVignettes}
                    onChange={(e) => changerAffichageVignettes(e.target.checked)}
                  />
                  Afficher les photos des articles
                </label>

                {erreurRecherche && <p style={{ color: 'var(--error)', fontSize: 13 }}>{erreurRecherche}</p>}

                {resultats.length > 0 && (
                  <div style={styles.listeResultats}>
                    {resultats.map((article) => {
                      const stock = article.stockLieu ?? article.stockActuel;
                      return (
                        <button
                          key={article.id}
                          onClick={() => choisirResultat(article)}
                          style={styles.itemResultat}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            {afficherVignettes && <Vignette url={article.photoUrl} taille={44} />}
                            <div>
                              <div style={{ fontWeight: 600 }}>{article.designation}</div>
                              <div style={stock > 0 ? { fontSize: 12, color: 'var(--brown-soft)' } : styles.badgePasDeStock}>
                                {stock > 0 ? `Stock boutique : ${stock}` : '⚠️ Pas de stock dans cette boutique'}
                              </div>
                            </div>
                          </div>
                          <div style={{ fontWeight: 700, color: 'var(--gold-deep)', textAlign: 'right' }}>
                            {modeGros && article.prixGros != null
                              ? <>{Number(article.prixGros).toLocaleString('fr-FR')} F <span style={styles.badgeGros}>Gros</span></>
                              : <>{Number(article.prixVente).toLocaleString('fr-FR')} F</>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
                {resultats.length === 0 && !erreurRecherche && (
                  <p style={styles.texteMuet}>Aucun résultat pour l'instant.</p>
                )}
              </div>

              <div style={styles.colonnePanier}>
                <h3 style={styles.titreBloc}>Panier</h3>
                {peutVendreEnGros && (
                  <label style={{ ...styles.barreGros, ...(modeGros ? styles.barreGrosActive : {}) }}>
                    <input type="checkbox" checked={modeGros} onChange={(e) => changerModeGros(e.target.checked)} />
                    <strong>Vente en gros</strong>
                    {modeGros && <span style={{ fontSize: 12 }}>— prix de gros appliqués</span>}
                  </label>
                )}
                {modeGros && panier.some((l) => l.prixGros == null) && (
                  <div style={styles.avertissementGros}>
                    ⚠️ {panier.filter((l) => l.prixGros == null).length} article(s) sans prix de gros : le prix normal est appliqué.
                  </div>
                )}
                {panier.length === 0 && <p style={styles.texteMuet}>Aucun article ajouté.</p>}

                {panier.length > 4 && (
                  <input
                    style={{ ...styles.champInput, marginBottom: 8 }}
                    placeholder="Retrouver un article du panier par nom ou code…"
                    value={filtrePanier}
                    onChange={(e) => setFiltrePanier(e.target.value)}
                  />
                )}

                <div style={styles.listePanierScroll}>
                  {panier
                    .filter((ligne) => {
                      const f = filtrePanier.trim().toLowerCase();
                      if (!f) return true;
                      return (
                        ligne.designation.toLowerCase().includes(f) ||
                        ligne.reference.toLowerCase().includes(f)
                      );
                    })
                    .map((ligne) => {
                    const stockRestant = ligne.stockDispo != null ? ligne.stockDispo - ligne.quantite : null;
                    return (
                      <div key={ligne.articleId} style={styles.ligneAmpanier}>
                        {afficherVignettes && <Vignette url={ligne.photoUrl} taille={44} />}
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{ligne.designation}</div>
                          <div style={{ fontSize: 12, color: 'var(--brown-soft)' }}>
                            {ligne.reference ? `${ligne.reference} — ` : ''}{ligne.prixUnitaire.toLocaleString('fr-FR')} F × {ligne.quantite}
                            {modeGros && (ligne.prixGros != null
                              ? <span style={styles.badgeGros}>Prix de gros</span>
                              : <span style={styles.badgeSansGros}>Pas de prix de gros — prix normal</span>)}
                          </div>
                          {stockRestant != null && (
                            <div style={stockRestant < 0 ? styles.badgeStockAlerte : styles.badgeStock}>
                              {stockRestant < 0
                                ? `⚠️ Stock insuffisant (dispo : ${ligne.stockDispo})`
                                : `Stock restant : ${stockRestant}`}
                            </div>
                          )}
                        </div>
                        <div style={styles.controlesQuantite}>
                          <button onClick={() => changerQuantite(ligne.articleId, -1)} style={styles.boutonQte}>−</button>
                          <span>{ligne.quantite}</span>
                          <button onClick={() => changerQuantite(ligne.articleId, 1)} style={styles.boutonQte}>+</button>
                        </div>
                        <button onClick={() => retirerDuPanier(ligne.articleId)} style={styles.boutonRetirer}>✕</button>
                      </div>
                    );
                  })}
                  <div ref={finPanierRef} />
                </div>


                <div style={styles.blocRemise}>
                  <label style={styles.champLabel}>
                    Remise (%)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      style={styles.champInput}
                      value={remisePourcent}
                      onChange={(e) => setRemisePourcent(e.target.value)}
                    />
                  </label>
                  {pourcentageRemise > 0 && (
                    <div style={styles.texteMuet}>= {remise.toLocaleString('fr-FR')} F</div>
                  )}
                  {bonusApplique > 0 && (
                    <div style={{ ...styles.texteMuet, color: '#1E6B36', fontWeight: 700 }}>
                      Remise fidélité : −{bonusApplique.toLocaleString('fr-FR')} F
                    </div>
                  )}
                  {pourcentageRemise > 0 && (
                    <label style={styles.champLabel}>
                      Motif de la remise
                      <input
                        style={styles.champInput}
                        value={motifRemise}
                        onChange={(e) => setMotifRemise(e.target.value)}
                        placeholder="Optionnel…"
                      />
                    </label>
                  )}
                </div>

                <div style={styles.recapTotaux}>
                  <div style={styles.ligneRecap}>
                    <span>Sous-total</span>
                    <span>{totalBrut.toLocaleString('fr-FR')} F</span>
                  </div>
                  {remise > 0 && (
                    <div style={styles.ligneRecap}>
                      <span>Remise</span>
                      <span>−{remise.toLocaleString('fr-FR')} F</span>
                    </div>
                  )}
                  <div style={styles.totalPanier}>Total : {totalNet.toLocaleString('fr-FR')} F</div>
                </div>
              </div>

              <div style={styles.colonnePaiement}>
                <h3 style={styles.titreBloc}>Paiement</h3>

                {estCredit && (
                  <p style={{ ...styles.texteMuet, marginTop: 0 }}>
                    Vente à crédit : le paiement est optionnel. Ce qui n'est pas payé maintenant sera à régler plus tard, dans l'onglet "Ventes à crédit".
                  </p>
                )}

                {avoirVerifie && (
                  <div style={styles.ligneRecap}>
                    <span>Avoir appliqué</span>
                    <span>−{contributionAvoir.toLocaleString('fr-FR')} F</span>
                  </div>
                )}

                <div style={styles.ajoutPaiement}>
                  <select
                    style={styles.champInput}
                    value={modeAAjouter}
                    onChange={(e) => setModeAAjouter(e.target.value)}
                  >
                    {MODES_PAIEMENT.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    style={{ ...styles.champInput, minWidth: 100 }}
                    placeholder={estCredit ? 'Avance versée (F)' : 'Montant'}
                    value={montantAAjouter}
                    onChange={(e) => setMontantAAjouter(e.target.value)}
                  />
                  <button onClick={ajouterPaiement} style={styles.boutonAjouterPaiement}>
                    Ajouter
                  </button>
                </div>

                {modeAAjouter === 'Espèces' && (
                  <div style={styles.blocMonnaie}>
                    <label style={styles.champLabel}>
                      Montant reçu du client (F) — facultatif
                      <input
                        type="number"
                        min="0"
                        style={styles.champInput}
                        placeholder="Ex: 10000"
                        value={montantRecu}
                        onChange={(e) => setMontantRecu(e.target.value)}
                      />
                    </label>
                    {monnaieARendre !== null && (
                      <div style={monnaieARendre >= 0 ? styles.badgeMonnaie : styles.badgeMonnaieManquant}>
                        {monnaieARendre >= 0
                          ? `Monnaie à rendre : ${monnaieARendre.toLocaleString('fr-FR')} F`
                          : `Il manque encore ${Math.abs(monnaieARendre).toLocaleString('fr-FR')} F`}
                      </div>
                    )}
                  </div>
                )}

                {paiements.length > 0 && (
                  <div style={styles.listePaiements}>
                    {paiements.map((p, index) => (
                      <div key={index} style={styles.lignePaiement}>
                        <span>{p.mode}</span>
                        <span style={{ fontWeight: 600 }}>{p.montant.toLocaleString('fr-FR')} F</span>
                        <button onClick={() => retirerPaiement(index)} style={styles.boutonRetirer}>✕</button>
                      </div>
                    ))}
                  </div>
                )}

                {panier.length > 0 && (
                  <div style={styles.recapPaiement}>
                    <div style={styles.ligneRecap}>
                      <span>Total payé</span>
                      <span>{(totalPaiements + contributionAvoir).toLocaleString('fr-FR')} F</span>
                    </div>
                    <div
                      style={{
                        ...styles.ligneRecap,
                        fontWeight: 700,
                        color: Math.abs(resteAPayer) <= 1 ? '#1E6B36' : (estCredit ? 'var(--brown-ink)' : 'var(--error)'),
                      }}
                    >
                      <span>
                        {resteAPayer > 1
                          ? (estCredit ? 'Restera dû (crédit)' : 'Reste à payer')
                          : resteAPayer < -1 ? 'Excédent' : 'Complet'}
                      </span>
                      <span>{resteAPayer.toLocaleString('fr-FR')} F</span>
                    </div>
                  </div>
                )}

                <div style={styles.boutonsAction}>
                  <button
                    onClick={annulerVenteEnCours}
                    disabled={panier.length === 0}
                    style={styles.boutonAnnulerVente}
                  >
                    Annuler (client désiste)
                  </button>
                  <button onClick={mettreEnAttente} style={styles.boutonAttente}>
                    Mettre en attente
                  </button>
                  <button
                    onClick={validerVente}
                    disabled={venteEnCours}
                    style={styles.boutonValider}
                  >
                    {venteEnCours ? 'Validation…' : 'Valider la vente'}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {creationClientOuverte && (
          <div style={styles.overlayPin}>
            <div style={styles.modalePin}>
              <h3 style={{ marginTop: 0 }}>Nouveau client</h3>
              {erreurCreationClient && <div style={styles.bandeauErreur}>{erreurCreationClient}</div>}
              <label style={styles.champLabel}>
                Nom complet *
                <input
                  autoFocus
                  style={styles.champInput}
                  value={nouveauClientNom}
                  onChange={(e) => setNouveauClientNom(e.target.value)}
                />
              </label>
              <label style={styles.champLabel}>
                Téléphone{regleCoordonnees.obligatoire ? ' *' : ''}
                <input
                  style={styles.champInput}
                  value={nouveauClientTel}
                  onChange={(e) => setNouveauClientTel(e.target.value)}
                  placeholder="Optionnel…"
                />
              </label>
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button onClick={() => setCreationClientOuverte(false)} style={styles.boutonAnnulerVente} disabled={creationClientEnCours}>
                  Annuler
                </button>
                <button onClick={creerClientRapide} style={styles.boutonValider} disabled={creationClientEnCours}>
                  {creationClientEnCours ? 'Création…' : 'Créer et sélectionner'}
                </button>
              </div>
            </div>
          </div>
        )}

        {pinDemande && (
          <div style={styles.overlayPin}>
            <div style={styles.modalePin}>
              <h3 style={{ marginTop: 0 }}>PIN administrateur requis</h3>
              <p style={styles.texteMuet}>
                Cette remise ({pourcentageRemise}% = {remise.toLocaleString('fr-FR')} F) dépasse le plafond autorisé
                pour ce compte. Un administrateur doit saisir son PIN pour la débloquer.
              </p>
              {pinErreur && <div style={styles.bandeauErreur}>{pinErreur}</div>}
              <input
                type="password"
                autoFocus
                style={styles.champInput}
                value={pinSaisi}
                onChange={(e) => setPinSaisi(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && confirmerPin()}
                placeholder="PIN administrateur"
              />
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button onClick={annulerPin} style={styles.boutonAnnulerVente} disabled={pinEnCours}>
                  Annuler
                </button>
                <button onClick={confirmerPin} style={styles.boutonValider} disabled={pinEnCours}>
                  {pinEnCours ? 'Vérification…' : 'Débloquer la remise'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

const styles = {
  page: { display: 'flex', minHeight: '100vh', fontFamily: 'var(--font-body)', color: 'var(--brown-ink)' },
  sidebar: { width: 220, background: 'var(--brown-deep)', color: 'var(--cream)', padding: 20, display: 'flex', flexDirection: 'column', gap: 16, flexShrink: 0 },
  boutonRetour: { padding: '8px 10px', borderRadius: 8, border: '1px solid var(--gold-mid)', background: 'transparent', color: 'var(--cream)', cursor: 'pointer', fontSize: 13 },
  boutonEcranClient: { padding: '8px 10px', borderRadius: 8, border: '1px solid var(--gold-mid)', background: 'var(--gold-deep)', color: 'var(--white)', cursor: 'pointer', fontSize: 13, fontWeight: 600 },
  nav: { display: 'flex', flexDirection: 'column', gap: 4 },
  navItem: { padding: '10px 12px', borderRadius: 8, fontSize: 14, cursor: 'pointer', opacity: 0.8 },
  navItemActif: { padding: '10px 12px', borderRadius: 8, fontSize: 14, cursor: 'pointer', background: 'var(--gold-deep)', color: 'var(--white)', fontWeight: 600 },
  badgeCompteur: { fontWeight: 700 },
  contenu: { flex: 1, padding: 24, display: 'flex', flexDirection: 'column', gap: 16, overflow: 'auto' },
  titreOnglet: { fontFamily: 'var(--font-display)', margin: 0, fontSize: 22 },
  enTeteVente: { display: 'flex', gap: 24, flexWrap: 'wrap' },
  blocBoutiqueVendeur: { display: 'flex', gap: 12 },
  blocModeVente: { display: 'flex', gap: 12 },
  blocClient: { maxWidth: 340 },
  listeResultatsClient: { position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--white)', border: '1px solid var(--cream-deep)', borderRadius: 8, marginTop: 4, zIndex: 20, maxHeight: 220, overflowY: 'auto', boxShadow: '0 4px 12px rgba(74,44,23,0.15)' },
  itemResultatClient: { display: 'block', width: '100%', textAlign: 'left', padding: '8px 10px', border: 'none', borderBottom: '1px solid var(--cream-deep)', background: 'transparent', cursor: 'pointer', fontSize: 13 },
  champLabel: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 },
  texteVerrouille: { fontWeight: 400, fontSize: 11, color: 'var(--brown-soft)' },
  champInput: { padding: '8px 10px', borderRadius: 8, border: '1px solid var(--cream-deep)', fontSize: 14, minWidth: 160 },
  bandeauConfirmation: { padding: '10px 14px', borderRadius: 8, background: '#DFF3E3', color: '#1E6B36', fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', flexWrap: 'wrap' },
  bandeauErreur: { padding: '10px 14px', borderRadius: 8, background: '#FBE4E1', color: 'var(--error)', fontSize: 14, fontWeight: 600 },
  overlayPin: {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', zIndex: 1000,
  },
  modalePin: {
    background: 'var(--white)', borderRadius: 14, padding: 24, width: 360,
    display: 'flex', flexDirection: 'column', gap: 10,
  },
  zonePrincipale: { display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 16, flex: 1 },
  blocAjoutArticle: { background: 'var(--white)', borderRadius: 12, padding: 16 },
  colonnePanier: { background: 'var(--white)', borderRadius: 12, padding: 16 },
  listePanierScroll: { maxHeight: 320, overflowY: 'auto', display: 'flex', flexDirection: 'column' },
  colonnePaiement: { background: 'var(--white)', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column' },
  titreBloc: { margin: '0 0 8px 0', fontSize: 15 },
  texteMuet: { fontSize: 13, color: 'var(--brown-soft)' },
  formRecherche: { display: 'flex', gap: 8, marginBottom: 12 },
  boutonRecherche: { padding: '8px 14px', borderRadius: 8, border: 'none', background: 'var(--gold-deep)', color: 'var(--white)', cursor: 'pointer', fontWeight: 600 },
  listeResultats: { display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 400, overflowY: 'auto' },
  itemResultat: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--cream-deep)', background: 'transparent', cursor: 'pointer', textAlign: 'left' },
  barreGros: { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', margin: '0 0 8px', borderRadius: 8, border: '1px solid var(--cream-deep)', background: 'var(--white)', cursor: 'pointer', fontSize: 13 },
  barreGrosActive: { background: '#FFF4D6', border: '1px solid var(--gold-deep)' },
  avertissementGros: { background: '#FBE4E1', color: 'var(--error)', borderRadius: 8, padding: '6px 10px', fontSize: 12.5, fontWeight: 600, marginBottom: 8 },
  carteFidelite: { background: '#E8F3EC', border: '1px solid #9DC4AB', borderRadius: 8, padding: '8px 10px', marginTop: 6, fontSize: 13 },
  alerteFidelite: { fontSize: 13, fontWeight: 700, color: '#8A4B00' },
  coordManquantes: { background: '#FFF4D6', border: '1px solid var(--gold-deep)', borderRadius: 8, padding: '8px 10px', marginTop: 6, fontSize: 13 },
  badgeSansCoord: { marginLeft: 6, fontSize: 11, fontWeight: 700, color: '#8A4B00', background: '#FFE1BD', padding: '2px 7px', borderRadius: 20 },
  badgeGros: { marginLeft: 6, fontSize: 11, fontWeight: 700, color: '#7A5B00', background: '#FFE9A8', padding: '2px 7px', borderRadius: 20 },
  badgeSansGros: { marginLeft: 6, fontSize: 11, fontWeight: 700, color: 'var(--error)', background: '#FBE4E1', padding: '2px 7px', borderRadius: 20 },
  ligneAmpanier: { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--cream-deep)' },
  controlesQuantite: { display: 'flex', alignItems: 'center', gap: 6 },
  boutonQte: { width: 24, height: 24, borderRadius: 6, border: '1px solid var(--gold-mid)', background: 'transparent', cursor: 'pointer' },
  boutonRetirer: { border: 'none', background: 'transparent', color: 'var(--error)', cursor: 'pointer', fontSize: 14 },
  blocRemise: { display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14, paddingTop: 14, borderTop: '1px dashed var(--cream-deep)' },
  recapTotaux: { marginTop: 12, paddingTop: 12, borderTop: '2px solid var(--gold-mid)' },
  ligneRecap: { display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--brown-soft)', marginBottom: 4 },
  totalPanier: { marginTop: 4, fontWeight: 700, fontSize: 16, textAlign: 'right' },
  ajoutPaiement: { display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' },
  boutonAjouterPaiement: { padding: '8px 12px', borderRadius: 8, border: 'none', background: 'var(--gold-mid)', color: 'var(--white)', cursor: 'pointer', fontWeight: 600, fontSize: 13 },
  blocMonnaie: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4, marginBottom: 10 },
  badgeMonnaie: {
    fontSize: 15, fontWeight: 800, color: '#3A7D44', background: '#E4F3E6',
    padding: '8px 12px', borderRadius: 8,
  },
  badgeMonnaieManquant: {
    fontSize: 13, fontWeight: 700, color: 'var(--brown-soft)', background: 'var(--cream-deep)',
    padding: '8px 12px', borderRadius: 8,
  },
  listePaiements: { display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 },
  lignePaiement: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6, background: 'var(--cream)', fontSize: 13 },
  recapPaiement: { marginTop: 4, paddingTop: 10, borderTop: '2px solid var(--gold-mid)' },
  boutonsAction: { marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 12 },
  boutonAttente: { padding: '10px 14px', borderRadius: 8, border: '1px solid var(--gold-mid)', background: 'transparent', cursor: 'pointer' },
  boutonAnnulerVente: { padding: '10px 14px', borderRadius: 8, border: '1px solid var(--error)', background: 'transparent', color: 'var(--error)', cursor: 'pointer', fontWeight: 600 },
  lienCreerClient: { border: 'none', background: 'transparent', color: 'var(--gold-deep)', cursor: 'pointer', fontWeight: 700, textDecoration: 'underline', padding: 0, fontSize: 13 },
  boutonValider: { padding: '10px 14px', borderRadius: 8, border: 'none', background: 'var(--gold-deep)', color: 'var(--white)', cursor: 'pointer', fontWeight: 600 },
  listeAttente: { display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 600 },
  carteAttente: { background: 'var(--white)', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 6 },
  enTeteCarteAttente: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  boutonsCarteAttente: { display: 'flex', gap: 8, marginTop: 6 },
  boutonReprendre: { padding: '6px 12px', borderRadius: 8, border: 'none', background: 'var(--gold-deep)', color: 'var(--white)', cursor: 'pointer', fontWeight: 600, fontSize: 13 },
  filtreActif: { padding: '6px 14px', borderRadius: 20, border: 'none', background: 'var(--gold-deep)', color: 'var(--white)', cursor: 'pointer', fontWeight: 600, fontSize: 13 },
  filtreInactif: { padding: '6px 14px', borderRadius: 20, border: '1px solid var(--cream-deep)', background: 'transparent', cursor: 'pointer', fontSize: 13 },
  badgeStock: { fontSize: 11, marginTop: 2, fontWeight: 600, color: 'var(--brown-soft)' },
  badgeStockAlerte: {
    fontSize: 12, marginTop: 4, fontWeight: 800, color: 'var(--error)',
    background: '#FBE4E1', padding: '3px 8px', borderRadius: 6, display: 'inline-block',
  },
  badgePasDeStock: {
    fontSize: 12, marginTop: 2, fontWeight: 800, color: 'var(--error)',
  },
};
