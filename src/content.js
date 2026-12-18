{
  const ext = globalThis.browser ?? chrome;
  const POLL_MS = 5000;
  let lastSent = null;
  let timer = null;

  const readSession = () => {
    try {
      return {
        token: localStorage.getItem('userToken') || null,
        userName: localStorage.getItem('userName') || null,
        membership: localStorage.getItem('membershipNumber') || localStorage.getItem('membership_number') || null
      };
    } catch {
      return { token: null, userName: null };
    }
  };

  const stop = () => {
    clearInterval(timer);
    window.removeEventListener('storage', report);
  };

  function report() {
    if (!ext.runtime?.id) {
      stop();
      return;
    }
    const session = readSession();
    if (lastSent && session.token === lastSent.token && session.userName === lastSent.userName && session.membership === lastSent.membership) return;
    lastSent = session;
    try {
      ext.runtime
        .sendMessage({ type: 'tcgplusSession', token: session.token, userName: session.userName, ...(session.token && session.membership ? { membership: session.membership } : {}) })
        .catch(() => {
          lastSent = null;
        });
    } catch {
      stop();
    }
  }

  report();
  timer = setInterval(report, POLL_MS);
  window.addEventListener('storage', report);
}
