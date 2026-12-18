{
  const ext = globalThis.browser ?? chrome;
  const POLL_MS = 5000;
  let lastSent = null;
  let timer = null;

  function profileNumber(name) {
    if (!name || !/^\/others\/?$/i.test(window.location?.pathname || '')) return null;
    const clean = value => value.normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g,'').replace(/\s+/g,' ').trim();
    const text = clean(document.body?.innerText || '');
    const label = /Nickname\s*:?\s*(.*?)\s*Membership\s*(?:No\.?|Number)\s*:?\s*(\d{4,32})(?!\d)/i.exec(text);
    return label && clean(label[1]) === clean(name) ? label[2] : null;
  }

  ext.runtime.onMessage?.addListener((message, sender, respond) => {
    if (sender.id !== ext.runtime.id || message?.type !== 'recapProfile' ||
        sender.url !== ext.runtime.getURL('src/community/share.html') ||
        !/^\/others\/?$/i.test(window.location.pathname)) return;
    respond({ membership: profileNumber(message.player) });
  });

  const readSession = () => {
    try {
      const token = localStorage.getItem('userToken') || null;
      const userName = localStorage.getItem('userName') || null;
      const membership = token && userName ? profileNumber(userName) : null;
      return { token, userName, membership };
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

  // Others loads its account cards asynchronously, including on in-app navigation.
  if (typeof MutationObserver !== 'undefined' && document.body) {
    const observer = new MutationObserver(() => {
      if (!ext.runtime?.id) return observer.disconnect();
      if (/^\/others\/?$/.test(window.location.pathname)) report();
    });
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
  }
  report();
  timer = setInterval(report, POLL_MS);
  window.addEventListener('storage', report);
}
