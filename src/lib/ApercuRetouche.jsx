import { useState } from 'react';
import { appelApi } from './api';

// Aperçu AVANT / APRÈS de la retouche automatique des photos.
// Ne modifie rien : aucune photo n'est enregistrée ni remplacée.
export default function ApercuRetouche({ onFermer }) {
  const [reference, setReference] = useState('');
  const [resultat, setResultat] = useState(null);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);

  async function charger(ref) {
    setEnCours(true);
    setErreur('');
    try {
      const chemin = ref ? `/articles/apercu-retouche?reference=${encodeURIComponent(ref)}` : '/articles/apercu-retouche';
      setResultat(await appelApi('GET', chemin));
    } catch (err) {
      setErreur(err.message || "Impossible de préparer l'aperçu.");
    } finally {
      setEnCours(false);
    }
  }

  const cadre = { flex: '1 1 320px', minWidth: 260, textAlign: 'center' };
  const image = { width: '100%', maxWidth: 480, aspectRatio: '1 / 1', objectFit: 'contain', background: '#fff', border: '1px solid #ddd', borderRadius: 8 };
  const bouton = { padding: '8px 14px', borderRadius: 8, border: '1px solid #3b5bdb', background: '#fff', color: '#3b5bdb', cursor: 'pointer', fontWeight: 600 };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', zIndex: 1000, overflow: 'auto', padding: 16 }}>
      <div style={{ background: '#fff', borderRadius: 12, maxWidth: 1060, margin: '0 auto', padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0 }}>Aperçu de la retouche des photos</h2>
          <button onClick={onFermer} style={bouton}>Fermer</button>
        </div>
        <p style={{ color: '#555' }}>
          Compare la photo actuelle et la photo retouchée (cadrage carré, fond propre, lumière, netteté).
          <strong> Rien n'est enregistré :</strong> c'est un simple aperçu.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <button onClick={() => charger('')} disabled={enCours} style={{ ...bouton, background: '#3b5bdb', color: '#fff' }}>
            {enCours ? 'Préparation…' : '🎲 Une photo au hasard'}
          </button>
          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="ou une référence (ex. ANDT13)"
            style={{ padding: 8, borderRadius: 8, border: '1px solid #bbb' }}
          />
          <button onClick={() => reference.trim() && charger(reference.trim())} disabled={enCours || !reference.trim()} style={bouton}>
            Voir cet article
          </button>
        </div>
        {erreur && <p style={{ color: '#c92a2a' }}>{erreur}</p>}
        {resultat && (
          <>
            <p style={{ fontWeight: 600 }}>{resultat.designation} <span style={{ color: '#777', fontWeight: 400 }}>({resultat.reference})</span></p>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <div style={cadre}><div style={{ marginBottom: 6, fontWeight: 600 }}>Avant</div><img src={resultat.avant} alt="Avant" style={image} /></div>
              <div style={cadre}><div style={{ marginBottom: 6, fontWeight: 600 }}>Après</div><img src={resultat.apres} alt="Après" style={image} /></div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
