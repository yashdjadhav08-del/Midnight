import './style.css';

interface MintProof {
  contract: string;
  tokenId: string;
  name: string;
  uri: string;
  txId: string;
  blockHeight: number | null;
  verified: boolean;
  createdAt: string;
}

const STORAGE_KEY = 'midnightt.proofs';
const INDEXER_URL = (import.meta.env.VITE_INDEXER_URL as string | undefined) ?? '/indexer/api/v3/graphql';

const form = document.querySelector<HTMLFormElement>('#proof-form')!;
const formStatus = document.querySelector<HTMLParagraphElement>('#form-status')!;
const proofsEl = document.querySelector<HTMLDivElement>('#proofs')!;
const emptyState = document.querySelector<HTMLParagraphElement>('#empty-state')!;
const installCard = document.querySelector<HTMLElement>('#install-card')!;
const installBtn = document.querySelector<HTMLButtonElement>('#install-btn')!;
const installText = document.querySelector<HTMLElement>('#install-text')!;

let deferredPrompt: Event | null = null;

const loadProofs = (): MintProof[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as MintProof[]) : [];
  } catch {
    return [];
  }
};

const saveProofs = (proofs: MintProof[]): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(proofs));
};

const verifyContract = async (address: string): Promise<{ exists: boolean; blockHeight: number | null }> => {
  const response = await fetch(INDEXER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: `query CONTRACT_STATE_QUERY($address: HexEncoded!) {
        contractAction(address: $address) {
          state
          transaction { block { height } }
        }
      }`,
      variables: { address },
    }),
  });
  if (!response.ok) {
    throw new Error(`Indexer unreachable (HTTP ${response.status}). Is the local network running?`);
  }
  const json = (await response.json()) as {
    data?: { contractAction?: { state?: string | null; transaction?: { block?: { height?: number } } } | null };
    errors?: unknown;
  };
  if (json.errors) {
    throw new Error('Indexer returned an error for that address.');
  }
  const action = json.data?.contractAction ?? null;
  return {
    exists: action !== null && action.state != null,
    blockHeight: action?.transaction?.block?.height ?? null,
  };
};

const renderProofs = (): void => {
  const proofs = loadProofs();
  proofsEl.textContent = '';
  emptyState.hidden = proofs.length > 0;

  for (const proof of proofs) {
    const el = document.createElement('article');
    el.className = 'proof';

    const head = document.createElement('div');
    head.className = 'head';
    const title = document.createElement('strong');
    title.textContent = proof.name;
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = proof.verified ? 'verified on-chain' : 'local only';
    head.append(title, badge);

    const dl = document.createElement('dl');
    const rows: Array<[string, string]> = [
      ['Token id', proof.tokenId],
      ['Contract', proof.contract],
      ['URI', proof.uri],
      ['Tx id', proof.txId || '—'],
      ['Block', proof.blockHeight != null ? String(proof.blockHeight) : '—'],
      ['Saved', new Date(proof.createdAt).toLocaleString()],
    ];
    for (const [dt, dd] of rows) {
      const dtEl = document.createElement('dt');
      dtEl.textContent = dt;
      const ddEl = document.createElement('dd');
      ddEl.textContent = dd;
      dl.append(dtEl, ddEl);
    }

    const actions = document.createElement('div');
    actions.className = 'actions';
    const shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.className = 'share';
    shareBtn.textContent = 'Share';
    shareBtn.addEventListener('click', () => void shareProof(proof));
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.textContent = 'Remove';
    removeBtn.addEventListener('click', () => {
      saveProofs(loadProofs().filter((p) => p !== proof));
      renderProofs();
    });
    actions.append(shareBtn, removeBtn);

    el.append(head, dl, actions);
    proofsEl.append(el);
  }
};

const shareProof = async (proof: MintProof): Promise<void> => {
  const text = [
    `${proof.name} — Midnightt`,
    `Token #${proof.tokenId} on ${proof.contract}`,
    `URI: ${proof.uri}`,
    proof.txId ? `Tx: ${proof.txId}` : '',
    proof.verified ? 'Verified on Midnight.' : '',
  ]
    .filter(Boolean)
    .join('\n');
  try {
    if (navigator.share) {
      await navigator.share({ title: proof.name, text });
    } else {
      await navigator.clipboard.writeText(text);
      setStatus(formStatus, 'Proof copied to clipboard.', 'ok');
    }
  } catch {
    // user dismissed the share sheet
  }
};

const setStatus = (el: HTMLElement, message: string, kind: 'ok' | 'err'): void => {
  el.textContent = message;
  el.className = `status ${kind}`;
};

const isIosStandalone = (): boolean => {
  const ua = navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) && !(window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
};

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void (async () => {
    const data = new FormData(form);
    const proof: MintProof = {
      contract: String(data.get('contract') ?? '').trim().toLowerCase(),
      tokenId: String(data.get('tokenId') ?? '').trim(),
      name: String(data.get('name') ?? '').trim(),
      uri: String(data.get('uri') ?? '').trim(),
      txId: String(data.get('txId') ?? '').trim(),
      blockHeight: null,
      verified: false,
      createdAt: new Date().toISOString(),
    };
    if (!proof.contract || proof.tokenId === '' || !proof.name || !proof.uri) {
      setStatus(formStatus, 'Contract, token id, name and URI are required.', 'err');
      return;
    }

    try {
      setStatus(formStatus, 'Verifying against the indexer…', 'ok');
      const result = await verifyContract(proof.contract);
      proof.verified = result.exists;
      proof.blockHeight = result.blockHeight;
      const proofs = loadProofs();
      proofs.unshift(proof);
      saveProofs(proofs);
      renderProofs();
      setStatus(
        formStatus,
        result.exists
          ? `Verified. Contract found on-chain at block ${result.blockHeight ?? '?'}.`
          : 'Saved locally, but the contract was not found at that address.',
        result.exists ? 'ok' : 'err',
      );
      form.reset();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      proof.verified = false;
      const proofs = loadProofs();
      proofs.unshift(proof);
      saveProofs(proofs);
      renderProofs();
      setStatus(formStatus, `${message} Proof saved locally.`, 'err');
    }
  })();
});

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event;
  installCard.classList.remove('hidden');
  installText.textContent = 'Install Midnightt as an app so your mint proofs are a tap away.';
});

installBtn.addEventListener('click', () => {
  if (!deferredPrompt) return;
  void (deferredPrompt as unknown as { prompt(): Promise<void> }).prompt();
});

if (isIosStandalone()) {
  installCard.classList.remove('hidden');
  installText.textContent = 'Tap Share, then "Add to Home Screen" to install Midnightt.';
  installBtn.hidden = true;
}

if ('serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js').catch(() => {
    // service workers unavailable (e.g. private browsing) — app still works
  });
}

renderProofs();
