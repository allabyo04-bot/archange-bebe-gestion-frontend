import { useEffect, useMemo, useState } from 'react';
import { appelApi } from '../lib/api';

// Liste des avoirs (retours) : permet de retrouver le code d'un avoir et de vérifier
// qu'un retour a bien été enregistré, sans passer par la fermeture de caisse.

function formaterDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formaterMontant(n) {
  return `${Number(n || 0).toLocaleString('fr-FR')} F`;
}

export default function AvoirsListe() {
  const [avoirs, setAvoirs] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');
  const [recherche, setRecherche] = useState('');
  const [filtreStatut, setFiltreStatut] = useState('TOUS');
  const [ouvert, setOuvert] = useState(null);

  async function charger() {
    setChargement(true);
    setErreur('');
    try {
      setAvoirs(await appelApi('GET', '/avoirs'));
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  }

  useEffect(() => { charger(); }, []);

  const filtres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return avoirs.filter((a) => {
      if (filtreStatut === 'ACTIF' && a.statut !== 'ACTIF') return false;
      if (filtreStatut === 'UTILISE' && a.statut !== 'UTILISE') return false;
      if (!q) return true;
      const texte = [
        a.reference,
        a.venteOrigine?.numero,
        a.venteOrigine?.client?.nomComplet,
        a.venteOrigine?.client?.telephone,
        ...(a.lignes || []).map((l) => `${l.article?.designation || ''} ${l.article?.reference || ''}`),
      ].join(' ').toLowerCase();
      return texte.includes(q);
    });
  }, [avoirs, recherche, filtreStatut]);

  const totalActifs = avoirs
    .filter((a) => a.statut === 'ACTIF')
    .reduce((s, a) => s + Number(a.montant), 0);

  return (
    <div>
      <h2 style={{ margin: '0 0 12px' }}>Avoirs</h2>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <input
          style={champ}
          placeholder="Chercher : code AV-…, n° de vente, client, article"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
        <select style={champ} value={filtreStatut} onChange={(e) => setFiltreStatut(e.target.value)}>
          <option value="TOUS">Tous</option>
          <option value="ACTIF">Actifs (non utilisés)</option>
          <option value="UTILISE">Utilisés</option>
        </select>
        <button type="button" style={bouton} onClick={charger} disabled={chargement}>
          {chargement ? 'Chargement…' : 'Actualiser'}
        </button>
      </div>

      {!chargement && !erreur && (
        <p style={{ color: 'var(--brown-ink)', fontSize: 13, margin: '0 0 10px' }}>
          {avoirs.length} avoir(s) au total · montant encore à utiliser (actifs) : <strong>{formaterMontant(totalActifs)}</strong>
        </p>
      )}

      {erreur && <p style={{ color: 'var(--error)' }}>{erreur}</p>}
      {!chargement && !erreur && filtres.length === 0 && <p style={{ color: '#777' }}>Aucun avoir ne correspond.</p>}

      <div style={{ display: 'grid', gap: 8, maxWidth: 820 }}>
        {filtres.map((a) => {
          const actif = a.statut === 'ACTIF';
          const estOuvert = ouvert === a.id;
          return (
            <div key={a.id} style={carte}>
              <div
                style={{ display: 'flex', justifyContent: 'space-between', gap: 8, cursor: 'pointer', flexWrap: 'wrap' }}
                onClick={() => setOuvert(estOuvert ? null : a.id)}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>
                    {a.reference}
                    {a.estReste && <span style={{ fontWeight: 400, fontSize: 12 }}> · reste d'avoir</span>}
                  </div>
                  <div style={{ fontSize: 12, color: '#666' }}>
                    {formaterDate(a.createdAt)}
                    {a.venteOrigine?.numero ? ` · vente ${a.venteOrigine.numero}` : ''}
                    {a.venteOrigine?.client && !a.venteOrigine.client.estComptoir ? ` · ${a.venteOrigine.client.nomComplet}` : ''}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700 }}>{formaterMontant(a.montant)}</div>
                  <span style={{ ...pastille, background: actif ? '#DFF3E3' : '#EEE', color: actif ? '#1E6B34' : '#666' }}>
                    {actif ? 'Actif' : 'Utilisé'}
                  </span>
                </div>
              </div>

              {estOuvert && (
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #E6E0D6', fontSize: 13 }}>
                  {(a.lignes || []).length > 0 ? (
                    (a.lignes || []).map((l) => (
                      <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{l.quantite} × {l.article?.designation} <span style={{ color: '#888' }}>({l.article?.reference})</span></span>
                        <span>{formaterMontant(Number(l.prixUnitaire) * l.quantite)}</span>
                      </div>
                    ))
                  ) : (
                    <div style={{ color: '#777' }}>Pas d'article (reste d'un avoir partiellement utilisé).</div>
                  )}
                  <div style={{ marginTop: 6, color: '#666' }}>
                    Créé par {a.utilisateur?.nomComplet || '—'}
                    {a.venteOrigine?.client?.telephone ? ` · tél. ${a.venteOrigine.client.telephone}` : ''}
                    {!actif && a.dateUtilisation ? ` · utilisé le ${formaterDate(a.dateUtilisation)}` : ''}
                    {!actif && a.montantConsomme != null ? ` pour ${formaterMontant(a.montantConsomme)}` : ''}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const champ = { padding: '8px 10px', borderRadius: 8, border: '1px solid #CFC7B8', fontSize: 14, minWidth: 220 };
const bouton = { padding: '8px 12px', borderRadius: 8, border: '1px solid var(--gold-mid)', background: 'transparent', color: 'var(--brown-ink)', cursor: 'pointer', fontSize: 13 };
const carte = { background: '#fff', border: '1px solid #E6E0D6', borderRadius: 10, padding: '10px 12px' };
const pastille = { display: 'inline-block', padding: '2px 8px', borderRadius: 999, fontSize: 12, fontWeight: 600 };
