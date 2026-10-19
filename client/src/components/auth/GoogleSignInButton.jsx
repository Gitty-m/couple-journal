import { useEffect, useRef } from 'react';

const GSI_SRC = 'https://accounts.google.com/gsi/client';
let gsiPromise;

function loadGoogleIdentity() {
  gsiPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GSI_SRC;
    script.async = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => {
      gsiPromise = undefined;
      reject(new Error('Failed to load Google Sign-In'));
    };
    document.head.appendChild(script);
  });
  return gsiPromise;
}

/** Official Google button. Renders nothing when no client id is configured. */
export default function GoogleSignInButton({ clientId, onCredential, onError }) {
  const containerRef = useRef(null);
  const callbackRef = useRef(onCredential);
  callbackRef.current = onCredential;

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;

    loadGoogleIdentity()
      .then((google) => {
        if (cancelled || !containerRef.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => callbackRef.current(response.credential),
        });
        google.accounts.id.renderButton(containerRef.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          locale: 'he',
          width: containerRef.current.offsetWidth || 320,
        });
      })
      .catch((err) => onError?.(err));

    return () => {
      cancelled = true;
    };
  }, [clientId, onError]);

  if (!clientId) return null;
  return <div ref={containerRef} className="google-slot" />;
}
