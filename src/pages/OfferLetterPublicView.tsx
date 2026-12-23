import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { OfferLetterService } from '../services/api/offerLetter';

export default function OfferLetterPublicView() {
  const { offerId } = useParams<{ offerId: string }>();
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!offerId) { setError(true); return; }
    OfferLetterService.markViewedById(offerId)
      .then(({ prefillUrl }) => {
        window.location.replace(`${prefillUrl}&mode=standard`);
      })
      .catch(() => setError(true));
  }, [offerId]);

  if (error) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', fontFamily: 'sans-serif', color: '#555' }}>
        <h2 style={{ marginBottom: 8 }}>Link expired or invalid</h2>
        <p>Please contact your school for a new offer letter link.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', fontFamily: 'sans-serif', color: '#555' }}>
      <p>Opening your offer letter…</p>
    </div>
  );
}
