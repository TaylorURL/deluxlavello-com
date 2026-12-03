import { useEffect, useRef, useState } from 'react';
import ImageRetryService from '@app/services/images/ImageRetryService.js';

// Fades a photo in over the placeholder. The served markup carries no hidden
// state, so a page whose script never runs still shows every image.
export default function ArrivingImage(props) {
  const image = useRef(null);
  const [state, setState] = useState('');

  useEffect(() => {
    const node = image.current;
    if (!node) return undefined;
    if (node.complete && node.naturalWidth > 0) {
      setState('is-decoded');
      return undefined;
    }
    setState('is-arriving');

    const reveal = () => setState('is-decoded');
    const onError = () => {
      if (!ImageRetryService(node)) reveal();
    };

    node.addEventListener('load', reveal, { once: true });
    node.addEventListener('error', onError);
    return () => {
      node.removeEventListener('load', reveal);
      node.removeEventListener('error', onError);
    };
  }, []);

  return <img {...props} ref={image} className={state || undefined} />;
}
