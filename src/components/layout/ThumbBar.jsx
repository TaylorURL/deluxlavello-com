import ConsultationLink from '@components/ui/ConsultationLink.jsx';
import { PHONE } from '@constants/practices/PracticeConstants.js';
import useConsultationHref from '@hooks/consultations/useConsultationHref.js';

// On a phone, booking and calling are hidden in the menu after the hero, so
// this bar keeps them at the bottom edge. The stylesheet shows it only there.
export default function ThumbBar() {
  const consultation = useConsultationHref();
  return (
    <div className="thumb-bar">
      <ConsultationLink className="btn btn--gold" href={consultation} />
      <a className="btn btn--ghost" href={PHONE.href}>
        Call
      </a>
    </div>
  );
}
