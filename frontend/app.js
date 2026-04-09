import { createClient, createAccount } from 'genlayer-js';
import { localnet } from 'genlayer-js/chains';

/* ─────────────────────────────────────────────────────
   CONFIG
───────────────────────────────────────────────────── */
const DEFAULT_CONTRACT = '0x87565AAA66cd7dB5bD8538436e78e55BABecBae1';
const stored = localStorage.getItem('gl_contract');
if (!stored || stored === '0x0000000000000000000000000000000000000000') {
    localStorage.setItem('gl_contract', DEFAULT_CONTRACT);
}

const CONFIG = {
  contractAddress: localStorage.getItem('gl_contract') || DEFAULT_CONTRACT,
};

/* ─────────────────────────────────────────────────────
   STATE
───────────────────────────────────────────────────── */
let userAddress = null;
let allActivity = [];
let myActivity  = [];
let currentTab  = 'all';
let currentAccount = null;
let pollingInterval = null;
let isPolling = false;
let simulatorOnline = true;

/* ─────────────────────────────────────────────────────
   GenLayer CLIENT
───────────────────────────────────────────────────── */
const client = createClient({ chain: localnet });

/* ─────────────────────────────────────────────────────
   TIMEOUT WRAPPER — prevents hanging RPC calls from
   freezing the UI when the simulator is offline
───────────────────────────────────────────────────── */
function withTimeout(promise, ms = 5000) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('RPC timeout')), ms)
    ),
  ]);
}

/* ─────────────────────────────────────────────────────
   DOM HELPERS
───────────────────────────────────────────────────── */
const $  = (id) => document.getElementById(id);
const $$ = (sel) => document.querySelectorAll(sel);

/* ─────────────────────────────────────────────────────
   INIT
───────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initNavScroll();
  initParticles();
  initContractPanel();
  initListNftForm();
  initWalletButtons();
  initTabs();
  initRefreshButton();

  // Auto-load if contract already set
  if (!isZeroAddress(CONFIG.contractAddress)) {
    updateContractUI();
    loadMarketplaceData();
    startPolling();
  }

  // Live-preview updates
  $('inputNftId').addEventListener('input', updatePreview);
  $('inputNftDesc').addEventListener('input', updatePreview);
  $('inputPrice').addEventListener('input', updatePricePreview);
});

/* ─────────────────────────────────────────────────────
   NAVBAR SCROLL
───────────────────────────────────────────────────── */
function initNavScroll() {
  const nav = document.querySelector('.navbar');
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });

  $('btnExplore').addEventListener('click', () => {
    $('listings').scrollIntoView({ behavior: 'smooth' });
  });
}

/* ─────────────────────────────────────────────────────
   PARTICLE CANVAS
───────────────────────────────────────────────────── */
function initParticles() {
  const canvas = $('particleCanvas');
  const ctx    = canvas.getContext('2d');
  let W, H, particles;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function createParticles() {
    particles = Array.from({ length: 55 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() * 1.5 + 0.4,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      a: Math.random() * 0.5 + 0.1,
    }));
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    particles.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(99,102,241,${p.a})`;
      ctx.fill();
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = W; if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
    });

    // Draw lines between close particles
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < 120) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(99,102,241,${0.08 * (1 - dist/120)})`;
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(draw);
  }

  resize();
  createParticles();
  draw();
  window.addEventListener('resize', () => { resize(); createParticles(); }, { passive: true });
}

/* ─────────────────────────────────────────────────────
   CONTRACT PANEL
───────────────────────────────────────────────────── */
function initContractPanel() {
  $('copyMarketplace').addEventListener('click', () => {
    const addr = prompt('Enter your GenLayer Intelligent Contract address:', CONFIG.contractAddress);
    if (addr && addr.trim() !== '') {
      CONFIG.contractAddress = addr.trim();
      localStorage.setItem('gl_contract', CONFIG.contractAddress);
      updateContractUI();
      loadMarketplaceData();
      startPolling();
      showToast('Contract address saved!', 'success');
    }
  });
  updateContractUI();
}

function updateContractUI() {
  const addr = CONFIG.contractAddress;
  const isSet = !isZeroAddress(addr);
  $('marketplaceAddr').textContent = isSet ? addr : 'Not set — click ✎ to configure';

  const bar = $('contractStatusBar');
  if (isSet) {
    bar.innerHTML = '<span class="status-dot-green"></span> Contract configured — polling every 6s';
  } else {
    bar.innerHTML = '<span class="status-dot-red"></span> Contract not configured — enter address above to connect';
  }
}

/* ─────────────────────────────────────────────────────
   WALLET CONNECTION
───────────────────────────────────────────────────── */
function initWalletButtons() {
  $('btnConnect').addEventListener('click', handleConnectToggle);
  $('btnConnectHero').addEventListener('click', () => {
    if (!userAddress) {
      $('walletModal').classList.remove('hidden');
    }
  });
  $('walletModalClose').addEventListener('click', () => $('walletModal').classList.add('hidden'));
  $('btnConnectPk').addEventListener('click', () => connectSpecificWallet($('inputPrivateKey').value));
}

async function handleConnectToggle() {
  if (userAddress) { disconnectWallet(); } else { 
    $('walletModal').classList.remove('hidden'); 
  }
}

async function connectSpecificWallet(pk) {
  if (!pk || pk.trim() === '') {
    showToast('Please enter a private key', 'error');
    return;
  }
  if (!pk.startsWith('0x')) pk = '0x' + pk;
  
  $('walletModal').classList.add('hidden');
  try {
    $('btnConnect').disabled = true;
    $('connectLabel').textContent = 'Connecting…';

    currentAccount = createAccount(pk);
    userAddress = currentAccount.address;

    onWalletConnected();
  } catch (err) {
    console.error('Wallet connect error:', err);
    showToast('Invalid private key format.', 'error');
    $('connectLabel').textContent = 'Connect Wallet';
  } finally {
    $('btnConnect').disabled = false;
  }
}

async function onWalletConnected() {
  // Update nav button
  $('connectLabel').textContent = truncAddr(userAddress);

  // Show connected wallet panel
  $('walletDisconnected').classList.add('hidden');
  $('walletConnected').classList.remove('hidden');
  $('walletAddress').textContent = userAddress;
  $('walletNetwork').textContent = 'GenLayer Localnet';
  $('agentStatusBadge').textContent = '✓ Simulator Open';
  $('agentStatusBadge').className = 'agent-badge registered';

  // Fetch balance (with timeout to avoid freezing if simulator is offline)
  try {
     const balHex = await withTimeout(
       client.request({ method: 'eth_getBalance', params: [userAddress, 'latest'] }),
       4000
     );
     const balEth = (parseInt(balHex, 16) / 1e18).toFixed(4);
     $('walletBalance').textContent = `${balEth} GEN`;
     simulatorOnline = true;
  } catch {
     $('walletBalance').textContent = '— (simulator offline)';
     simulatorOnline = false;
  }

  // Enable listing button
  updateListNftButton();

  // Load user NFTs from contract
  loadUserNfts();

  // Load activity
  loadMyActivity();

  showToast(`Account connected: ${truncAddr(userAddress)}`, 'success');
}

function disconnectWallet() {
  userAddress = null;
  currentAccount = null;
  $('connectLabel').textContent = 'Connect Wallet';
  $('walletDisconnected').classList.remove('hidden');
  $('walletConnected').classList.add('hidden');
  myActivity = [];
  renderMyActivity();
  updateListNftButton();
  showToast('Wallet disconnected.', 'info');
}

function chainIdName(hex) {
  const map = {
    '0x1': 'Ethereum', '0x5': 'Goerli', '0xaa36a7': 'Sepolia',
    '0x14a34': 'Base Sepolia', '0x2105': 'Base',
    '0x7a69': 'GenLayer Local',
  };
  return map[hex] || `Chain ${parseInt(hex, 16)}`;
}

/* ─────────────────────────────────────────────────────
   USER NFTs
───────────────────────────────────────────────────── */
async function loadUserNfts() {
  const listEl = $('myNftList');
  listEl.innerHTML = '<span class="nft-placeholder">Loading…</span>';

  if (isZeroAddress(CONFIG.contractAddress)) {
    listEl.innerHTML = '<span class="nft-placeholder">Set contract address first.</span>';
    return;
  }

  try {
    const nfts = await withTimeout(
      client.readContract({
        address: CONFIG.contractAddress,
        functionName: 'get_user_balance',
        args: [userAddress],
      }),
      5000
    );

    if (!nfts || nfts.length === 0) {
      listEl.innerHTML = '<span class="nft-placeholder">No NFTs found. Mint one below.</span>';
      // Auto-mint starter
      mintStarterNft();
      return;
    }

    listEl.innerHTML = '';
    nfts.forEach(nft => {
      const chip = document.createElement('button');
      chip.className = 'nft-chip';
      chip.innerHTML = `<span class="nft-chip-icon">🖼️</span> NFT #${nft.id}`;
      chip.title = nft.description || '';
      chip.addEventListener('click', () => prefillListingForm(nft));
      listEl.appendChild(chip);
    });
  } catch (e) {
    listEl.innerHTML = '<span class="nft-placeholder">Contract not reachable.</span>';
    console.warn('nft load error', e);
  }
}

async function mintStarterNft() {
  if (isZeroAddress(CONFIG.contractAddress)) return;
  try {
    const txHash = await client.writeContract({
      address: CONFIG.contractAddress,
      functionName: 'mint_mock_nft',
      args: ['Starter NFT', 'START', 'A beautiful piece of generative AI art. Safe, appropriate and unique.', userAddress],
      account: currentAccount,
    });
    await client.waitForTransactionReceipt({ hash: txHash, status: 'FINALIZED', retries: 40, interval: 2000 });
    showToast('🎁 Starter NFT minted to your wallet!', 'success');
    addActivityItem('🎁', 'NFT Minted', `Starter NFT minted to ${truncAddr(userAddress)}`, true);
    loadUserNfts();
  } catch (e) {
    console.warn('mint error', e);
  }
}

function prefillListingForm(nft) {
  $('inputNftId').value   = nft.id;
  $('inputNftDesc').value = nft.description || '';
  $('inputPrice').value   = '50000000000000000';
  updatePreview();
  updatePricePreview();
  $('list-nft').scrollIntoView({ behavior: 'smooth' });
  showToast(`NFT #${nft.id} loaded into listing form`, 'info');
}

/* ─────────────────────────────────────────────────────
   LIST NFT FORM
───────────────────────────────────────────────────── */
function initListNftForm() {
  $('btnListNft').addEventListener('click', handleListNft);
  $('modalClose').addEventListener('click', closeModal);
  $('modalCancel').addEventListener('click', closeModal);
  $('modalConfirm').addEventListener('click', confirmListing);
}

function updateListNftButton() {
  const btn = $('btnListNft');
  const lbl = $('listNftLabel');
  if (!userAddress) {
    btn.disabled = true;
    lbl.textContent = '🔒 Connect Wallet to List';
  } else if (isZeroAddress(CONFIG.contractAddress)) {
    btn.disabled = true;
    lbl.textContent = '⚙️ Set Contract Address First';
  } else {
    btn.disabled = false;
    lbl.textContent = '🚀 List NFT with AI Validation';
  }
}

function updatePreview() {
  const id   = $('inputNftId').value   || '—';
  const desc = $('inputNftDesc').value || 'Your NFT description will appear here';
  $('previewId').textContent   = `NFT #${id}`;
  $('previewDesc').textContent = desc;
}

function updatePricePreview() {
  const wei = parseFloat($('inputPrice').value) || 0;
  const gen = (wei / 1e18).toFixed(4);
  $('previewPrice').textContent = `${gen} GEN`;
  $('priceHint').textContent    = `Enter price in wei — ${gen} GEN`;
}

function handleListNft() {
  const nftId = parseInt($('inputNftId').value);
  const desc  = $('inputNftDesc').value.trim();
  const price = $('inputPrice').value.trim();

  if (!nftId || nftId < 1) { showToast('Enter a valid NFT ID', 'error'); return; }
  if (!desc)  { showToast('NFT description is required', 'error'); return; }
  if (!price || isNaN(price) || parseFloat(price) <= 0) { showToast('Enter a valid price in wei', 'error'); return; }

  // Show confirmation modal
  $('modalBody').innerHTML = `
    <div class="modal-row"><span class="modal-row-label">NFT ID</span><span class="modal-row-value">#${nftId}</span></div>
    <div class="modal-row"><span class="modal-row-label">Description</span><span class="modal-row-value">${escapeHtml(desc.slice(0,80))}${desc.length>80?'…':''}</span></div>
    <div class="modal-row"><span class="modal-row-label">Price</span><span class="modal-row-value">${(parseFloat(price)/1e18).toFixed(4)} GEN</span></div>
    <div class="modal-row"><span class="modal-row-label">Seller</span><span class="modal-row-value mono">${truncAddr(userAddress)}</span></div>
    <div class="modal-row" style="border:none;padding-top:16px;font-size:0.8rem;color:var(--text3)">🧠 AI validators will review the description. This may take 10–30 seconds.</div>
  `;
  $('modalOverlay').classList.remove('hidden');
}

async function confirmListing() {
  closeModal();
  const nftId = parseInt($('inputNftId').value);
  const desc  = $('inputNftDesc').value.trim();
  const price = BigInt($('inputPrice').value.trim());

  const statusEl = $('listNftStatus');
  statusEl.className = 'list-nft-status loading';
  statusEl.textContent = '⏳ Submitting to AI validators… This may take 30–60 seconds.';
  statusEl.classList.remove('hidden');

  const btn = $('btnListNft');
  btn.disabled = true;
  $('listNftLabel').textContent = 'AI Validating…';

  try {
    const txHash = await client.writeContract({
      address: CONFIG.contractAddress,
      functionName: 'list_asset',
      args: [userAddress, nftId, price, desc],
      account: currentAccount,
    });

    statusEl.textContent = `📡 Transaction sent (${txHash.slice(0,10)}…). Waiting for finality…`;

    await client.waitForTransactionReceipt({ hash: txHash, status: 'FINALIZED', retries: 60, interval: 2500 });

    statusEl.className = 'list-nft-status success';
    statusEl.textContent = `✅ NFT #${nftId} successfully listed! AI validation passed.`;

    addActivityItem('📋', 'NFT Listed', `NFT #${nftId} listed for ${(Number(price)/1e18).toFixed(4)} GEN by ${truncAddr(userAddress)}`, true);
    showToast('NFT listed successfully! 🎉', 'success');
    loadMarketplaceData();
    loadUserNfts();

    // Reset form
    $('inputNftId').value = '';
    $('inputNftDesc').value = '';
    $('inputPrice').value = '';
    updatePreview();
    updatePricePreview();

  } catch (err) {
    console.error('list error:', err);
    const msg = err?.message || 'Listing failed.';
    statusEl.className = 'list-nft-status error';
    statusEl.textContent = `❌ ${msg.slice(0,120)}`;
    showToast('Listing failed — see status below.', 'error');
  } finally {
    btn.disabled = false;
    updateListNftButton();
  }
}

function closeModal() {
  $('modalOverlay').classList.add('hidden');
}

/* ─────────────────────────────────────────────────────
   POLLING CONTROL — prevents overlapping requests and
   duplicate intervals from freezing the browser
───────────────────────────────────────────────────── */
function startPolling() {
  if (pollingInterval) return; // prevent duplicate intervals
  pollingInterval = setInterval(loadMarketplaceData, 8000);
}

function stopPolling() {
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }
}

/* ─────────────────────────────────────────────────────
   MARKETPLACE DATA
───────────────────────────────────────────────────── */
async function loadMarketplaceData() {
  if (isZeroAddress(CONFIG.contractAddress)) return;
  if (isPolling) return; // skip if previous poll still running
  isPolling = true;

  try {
    const nextIdRaw = await withTimeout(
      client.readContract({
        address: CONFIG.contractAddress,
        functionName: 'next_listing_id',
        args: [],
      }),
      5000
    );
    const total = Math.max(0, Number(nextIdRaw) - 1);

    $('statListings').textContent = total;
    $('marketplaceListingCount').textContent = total;
    $('statTxCount').textContent = allActivity.length;
    simulatorOnline = true;

    await renderListings(total);
  } catch (e) {
    simulatorOnline = false;
    console.warn('marketplace load error (simulator may be offline):', e.message || e);
  } finally {
    isPolling = false;
  }
}

async function renderListings(total) {
  const grid  = $('listingsGrid');
  const empty = $('listingsEmpty');

  if (total === 0) {
    grid.innerHTML = '';
    grid.appendChild(empty);
    empty.classList.remove('hidden');
    $('listingsCountLabel').textContent = 'No active listings yet.';
    return;
  }

  const fetches = [];
  for (let i = 1; i <= total; i++) fetches.push(fetchListing(i));
  const results = await Promise.allSettled(fetches);

  const active = results
    .map((r, idx) => r.status === 'fulfilled' && r.value && r.value.active ? { ...r.value, id: idx + 1 } : null)
    .filter(Boolean);

  $('listingsCountLabel').textContent = active.length
    ? `${active.length} active listing${active.length !== 1 ? 's' : ''}`
    : 'No active listings at the moment.';

  if (active.length === 0) {
    grid.innerHTML = '';
    grid.appendChild(empty);
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  grid.innerHTML = '';
  active.forEach((listing, i) => {
    const card = buildCard(listing);
    card.style.animationDelay = `${i * 60}ms`;
    grid.appendChild(card);
  });
}

async function fetchListing(id) {
  try {
    return await withTimeout(
      client.readContract({
        address: CONFIG.contractAddress,
        functionName: 'get_listing',
        args: [id],
      }),
      5000
    );
  } catch { return null; }
}

function buildCard(listing) {
  const card = document.createElement('div');
  card.className = 'listing-card';
  card.setAttribute('role', 'listitem');

  const ethVal = (Number(listing.priceWei) / 1e18).toFixed(4);
  const seller = truncAddr(listing.seller);
  const isOwn  = userAddress && userAddress.toLowerCase() === listing.seller.toLowerCase();

  card.innerHTML = `
    <div class="listing-card-img">🖼️</div>
    <div class="listing-card-body">
      <div class="listing-id">Listing #${listing.id}</div>
      <div class="listing-name">NFT #${listing.nft_id}</div>
      <div class="listing-seller">by ${seller}${isOwn ? ' <span style="color:var(--primary)">(you)</span>' : ''}</div>
      <div class="listing-footer">
        <span class="listing-price">${ethVal} GEN</span>
        ${isOwn
          ? `<button class="btn-buy" style="background:linear-gradient(135deg,#ef4444,#f59e0b)" id="cancel-${listing.id}" data-id="${listing.id}">Cancel</button>`
          : `<button class="btn-buy" id="buy-${listing.id}" data-id="${listing.id}" data-price="${listing.priceWei}">Buy Now</button>`
        }
      </div>
    </div>
  `;

  const btn = card.querySelector('button');
  if (isOwn) {
    btn.addEventListener('click', () => handleCancel(listing.id));
  } else {
    btn.addEventListener('click', () => handleBuy(listing.id, BigInt(listing.priceWei), ethVal));
  }

  return card;
}

/* ─────────────────────────────────────────────────────
   BUY
───────────────────────────────────────────────────── */
async function handleBuy(id, price, priceDisplay) {
  if (!userAddress) { showToast('Connect your wallet first.', 'error'); return; }

  const btn = $(`buy-${id}`);
  if (btn) { btn.disabled = true; btn.textContent = 'Buying…'; }

  try {
    const txHash = await client.writeContract({
      address: CONFIG.contractAddress,
      functionName: 'buy_asset',
      args: [id, userAddress, price],
      account: currentAccount,
    });

    showToast(`Transaction sent! Waiting for finality…`, 'info');
    await client.waitForTransactionReceipt({ hash: txHash, status: 'FINALIZED', retries: 60, interval: 3000 });

    showToast(`✅ NFT purchased for ${priceDisplay} GEN!`, 'success');
    addActivityItem('🔀', 'NFT Purchased', `Listing #${id} bought for ${priceDisplay} GEN by ${truncAddr(userAddress)}`, true);
    loadMarketplaceData();
    loadUserNfts();

  } catch (err) {
    console.error(err);
    showToast(err?.message?.slice(0, 90) || 'Buy failed.', 'error');
    if (btn) { btn.disabled = false; btn.textContent = 'Buy Now'; }
  }
}

/* ─────────────────────────────────────────────────────
   CANCEL LISTING
───────────────────────────────────────────────────── */
async function handleCancel(id) {
  if (!userAddress) { showToast('Connect wallet first.', 'error'); return; }
  if (!confirm(`Cancel listing #${id}? Your NFT will be returned to your balance.`)) return;

  const btn = $(`cancel-${id}`);
  if (btn) { btn.disabled = true; btn.textContent = 'Cancelling…'; }

  try {
    const txHash = await client.writeContract({
      address: CONFIG.contractAddress,
      functionName: 'cancel_listing',
      args: [id, userAddress],
      account: currentAccount,
    });
    await client.waitForTransactionReceipt({ hash: txHash, status: 'FINALIZED', retries: 60, interval: 2500 });
    showToast(`Listing #${id} cancelled — NFT returned.`, 'success');
    addActivityItem('❌', 'Listing Cancelled', `Listing #${id} cancelled by ${truncAddr(userAddress)}`, true);
    loadMarketplaceData();
    loadUserNfts();
  } catch (err) {
    showToast(err?.message?.slice(0, 90) || 'Cancel failed.', 'error');
    if (btn) { btn.disabled = false; btn.textContent = 'Cancel'; }
  }
}

/* ─────────────────────────────────────────────────────
   ACTIVITY FEEDS
───────────────────────────────────────────────────── */
function addActivityItem(icon, title, meta, isMine = false) {
  const now = new Date().toLocaleTimeString();
  const item = { icon, title, meta, time: now, mine: isMine };

  // Global feed
  allActivity.unshift(item);
  $('statTxCount').textContent = allActivity.length;
  renderGlobalActivity();

  // My feed
  if (isMine) {
    myActivity.unshift(item);
    renderMyActivity();
  }
}

function renderGlobalActivity() {
  const feed  = $('activityFeed');
  const empty = $('activityEmpty');

  if (allActivity.length === 0) {
    feed.innerHTML = '';
    feed.appendChild(empty);
    return;
  }
  empty.classList.add('hidden');
  feed.innerHTML = '';
  allActivity.slice(0, 50).forEach(it => feed.appendChild(buildActivityItem(it)));
}

function renderMyActivity() {
  const feed  = $('myActivityFeed');
  const empty = $('myActivityEmpty');

  let items = myActivity;
  if (currentTab !== 'all') {
    const map = { listed: 'Listed', bought: 'Purchased', cancelled: 'Cancelled' };
    const kw  = map[currentTab] || '';
    items = items.filter(i => i.title.includes(kw));
  }

  if (items.length === 0) {
    feed.innerHTML = '';
    feed.appendChild(empty);
    empty.classList.remove('hidden');
    if (!userAddress) {
      empty.querySelector('p').textContent = 'Connect your wallet to see your personal activity.';
    } else {
      empty.querySelector('p').textContent = 'No activity yet — list or buy an NFT to get started.';
    }
    return;
  }
  empty.classList.add('hidden');
  feed.innerHTML = '';
  items.slice(0, 50).forEach(it => feed.appendChild(buildActivityItem(it)));
}

function buildActivityItem(item) {
  const el = document.createElement('div');
  el.className = 'activity-item';
  el.innerHTML = `
    <span class="activity-icon" aria-hidden="true">${item.icon}</span>
    <div class="activity-body">
      <div class="activity-title">${escapeHtml(item.title)}</div>
      <div class="activity-meta">${escapeHtml(item.meta)}</div>
    </div>
    <span class="activity-time">${item.time}</span>
  `;
  return el;
}

function loadMyActivity() {
  renderMyActivity();
}

/* ─────────────────────────────────────────────────────
   TABS
───────────────────────────────────────────────────── */
function initTabs() {
  $$('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.tab-btn').forEach(b => b.classList.remove('tab-active'));
      btn.classList.add('tab-active');
      currentTab = btn.dataset.tab;
      renderMyActivity();
    });
  });
}

/* ─────────────────────────────────────────────────────
   REFRESH
───────────────────────────────────────────────────── */
function initRefreshButton() {
  const btn = $('btnRefresh');
  btn.addEventListener('click', async () => {
    btn.classList.add('spinning');
    await loadMarketplaceData();
    setTimeout(() => btn.classList.remove('spinning'), 600);
    showToast('Listings refreshed.', 'info');
  });
}

/* ─────────────────────────────────────────────────────
   TOAST
───────────────────────────────────────────────────── */
function showToast(message, type = 'info') {
  const container = $('toastContainer');
  const icons  = { success: '✓', error: '✗', info: 'ℹ' };
  const colors = { success: '#22c55e', error: '#ef4444', info: '#6366f1' };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span style="color:${colors[type]};font-weight:800;font-size:1rem;flex-shrink:0">${icons[type]}</span>
    <span>${escapeHtml(message)}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toast-out 0.3s var(--ease) forwards';
    toast.addEventListener('animationend', () => toast.remove());
  }, 4500);
}

/* ─────────────────────────────────────────────────────
   UTILITIES
───────────────────────────────────────────────────── */
const ZERO = '0x0000000000000000000000000000000000000000';
function isZeroAddress(a) { return !a || a === ZERO; }
function truncAddr(a)     { if (!a || a.length < 10) return a || ''; return a.slice(0,6)+'…'+a.slice(-4); }
function escapeHtml(s)    { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
