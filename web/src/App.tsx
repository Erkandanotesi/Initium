import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Flame, History, X } from 'lucide-react';
import type {
  AuctionSnapshot,
  CreateAuctionInput,
  EphemeralIdentity,
  SyndicateRecord,
} from './types/initium';
import {
  loadOrCreateEphemeralIdentity,
  rotateEphemeralIdentity,
  signEphemeralAction,
} from './lib/ephemeralWallet';
import {
  MAX_PARTICIPANT_BUDGET_MON,
  addMyTagForAuction,
  computeParticipantBudget,
  loadMyTagsForAuction,
} from './lib/budget';
import {
  SHARED_MOCK_STORAGE_KEY,
  buildMockDemoWarSteps,
  clearSharedMockSnapshot,
  createMockAuction,
  finalizeMockAuctionNow,
  formatMon,
  getInitialMockSnapshot,
  getRecordedReplaySnapshot,
  loadSharedMockSnapshot,
  parseMon,
  saveSharedMockSnapshot,
  toggleMockAllowSyndicate,
} from './lib/mockEngine';
import {
  checkHealth,
  claimWinApi,
  createAuctionApi,
  createSyndicateApi,
  fetchMonBalance,
  getAuctionApi,
  getExpectedHostKey,
  isForcedMockUrl,
  joinSyndicateApi,
  listAuctionIdsApi,
  placeBidApi,
  placeSyndicateBidApi,
  revealSyndicateApi,
  startDemoWarApi,
  withdrawSyndicateApi,
} from './lib/api';
import { TopSpeedPrivacyBar } from './components/TopSpeedPrivacyBar';
import { HeroDuelSection } from './components/HeroDuelSection';
import { SyndicateBoard } from './components/SyndicateBoard';
import { BidFeedAndExplorerProof } from './components/BidFeedAndExplorerProof';
import {
  SettlementAndRevealModal,
  type SettlementModalMode,
} from './components/SettlementAndRevealModal';
import { EngineeringAndLimits } from './components/EngineeringAndLimits';
import { HostPanel } from './components/HostPanel';
import { AuctionsList } from './components/AuctionsList';

type AppTab = 'auction' | 'auctions';

interface ToastMessage {
  kind: 'success' | 'error';
  text: string;
}

const HOST_SESSION_KEY = 'initium_host_unlocked_v1';

function isHostPathname(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, '');
  return clean === '/host' || clean === '/admin';
}

function getInitialSnapshot(): AuctionSnapshot {
  if (isForcedMockUrl()) {
    const stored = loadSharedMockSnapshot();
    const hasRealHash = stored?.bids?.some((b) => !/^0x0+[0-9a-f]{0,4}$/i.test(b.txHash));
    if (stored && hasRealHash) {
      return stored;
    }
    return getRecordedReplaySnapshot();
  }
  const stored = loadSharedMockSnapshot();
  if (stored) {
    return stored;
  }
  return getInitialMockSnapshot();
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );
  const [hostUnlocked, setHostUnlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const urlKey = new URLSearchParams(window.location.search).get('key');
      if (urlKey && urlKey === getExpectedHostKey()) {
        window.sessionStorage.setItem(HOST_SESSION_KEY, '1');
        return true;
      }
      return window.sessionStorage.getItem(HOST_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [snapshot, setSnapshot] = useState<AuctionSnapshot>(getInitialSnapshot);
  const [identity, setIdentity] = useState<EphemeralIdentity>(() =>
    loadOrCreateEphemeralIdentity(1),
  );
  const [myOnChainTags, setMyOnChainTags] = useState<string[]>(() => loadMyTagsForAuction(1));
  const [hideIdentity, setHideIdentity] = useState(true);
  const [publicAlias, setPublicAlias] = useState('');
  const [walletBalanceMon, setWalletBalanceMon] = useState<string | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('auction');
  const [auctionIds, setAuctionIds] = useState<number[]>([]);
  const [cachedAuctions, setCachedAuctions] = useState<Record<number, AuctionSnapshot>>({});
  const [viewingHistoryId, setViewingHistoryId] = useState<number | null>(null);
  const [loadingAuctionId, setLoadingAuctionId] = useState<number | null>(null);
  const [liveBackendReady, setLiveBackendReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingAuctionId, setPendingAuctionId] = useState<number | null>(null);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const [warRunning, setWarRunning] = useState(false);
  const [warStepLabel, setWarStepLabel] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<SettlementModalMode>('reveal');
  const [modalSyndicateId, setModalSyndicateId] = useState<number | null>(null);

  const warTimersRef = useRef<number[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  const isHostView = isHostPathname(pathname);

  const navigate = useCallback((nextPath: string) => {
    const url = new URL(window.location.href);
    url.pathname = nextPath;
    // Strip ?key=... from URL when navigating back to public bidder view
    if (!isHostPathname(nextPath)) {
      url.searchParams.delete('key');
    }
    window.history.pushState({}, '', `${url.pathname}${url.search}`);
    setPathname(url.pathname);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Listen to browser back/forward
  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Sync mock state across tabs (/host <-> /) via localStorage
  useEffect(() => {
    if (!liveBackendReady && snapshot.mode !== 'live') {
      saveSharedMockSnapshot(snapshot);
    }
  }, [snapshot, liveBackendReady]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SHARED_MOCK_STORAGE_KEY && !liveBackendReady) {
        const fresh = loadSharedMockSnapshot();
        if (fresh) {
          setSnapshot(fresh);
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [liveBackendReady]);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  const clearWarTimers = useCallback(() => {
    warTimersRef.current.forEach((id) => window.clearTimeout(id));
    warTimersRef.current = [];
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (isForcedMockUrl()) {
        setLiveBackendReady(false);
        return;
      }
      const health = await checkHealth();
      if (!active) return;
      if (health) {
        setLiveBackendReady(true);
        try {
          const ids = await listAuctionIdsApi();
          if (active && ids.length > 0) {
            setAuctionIds([...ids].sort((a, b) => b - a));
          }
          const targetId = ids.length > 0 ? Math.max(...ids) : 3;
          const liveAuction = await getAuctionApi(targetId, true);
          if (active) setSnapshot(liveAuction);
        } catch {
          setSnapshot((prev) => ({ ...prev, mode: 'live' }));
        }
      } else {
        setLiveBackendReady(false);
      }
    })();
    return () => {
      active = false;
      clearWarTimers();
    };
  }, [clearWarTimers]);

  const syncLatestAuction = useCallback(
    async (force = false) => {
      if (!liveBackendReady || (!force && (document.hidden || busy || warRunning))) return;
      if (force) setRefreshing(true);
      try {
        const ids = await listAuctionIdsApi();
        if (ids.length > 0) {
          setAuctionIds([...ids].sort((a, b) => b - a));
        }
        const latestId = ids.length > 0 ? Math.max(...ids) : snapshot.auctionId;

        // If user intentionally opened a past auction, don't override their view automatically
        if (!force && viewingHistoryId !== null && viewingHistoryId !== latestId) {
          return;
        }

        const hasNewer = latestId > snapshot.auctionId && viewingHistoryId === null;

        if (hasNewer) {
          setPendingAuctionId(latestId);
        }

        // Skip heavy RPC read on ended auctions unless forcing or a newer auction exists
        if (!force && !hasNewer && snapshot.status !== 'LIVE') {
          setSyncWarning(null);
          return;
        }

        const targetId =
          viewingHistoryId !== null && !force
            ? viewingHistoryId
            : hasNewer
              ? latestId
              : pendingAuctionId ?? snapshot.auctionId;
        const fresh = await getAuctionApi(targetId, true);
        setSnapshot(fresh);
        setPendingAuctionId(null);
        setSyncWarning(null);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (pendingAuctionId !== null || msg.toLowerCase().includes('yoğun')) {
          setSyncWarning(
            pendingAuctionId
              ? `Yeni açık artırma (#${pendingAuctionId}) yükleniyor, ağ şu an yoğun...`
              : 'Açık artırma durumu yenilenemedi, ağ şu an yoğun.',
          );
        }
      } finally {
        if (force) setRefreshing(false);
      }
    },
    [
      liveBackendReady,
      busy,
      warRunning,
      snapshot.auctionId,
      snapshot.status,
      pendingAuctionId,
      viewingHistoryId,
    ],
  );

  useEffect(() => {
    if (!liveBackendReady || snapshot.mode !== 'live') return undefined;

    const intervalMs = snapshot.status === 'LIVE' || pendingAuctionId !== null ? 2500 : 2500;
    const id = window.setInterval(() => {
      void syncLatestAuction(false);
    }, intervalMs);

    const onVisibility = () => {
      if (!document.hidden) {
        void syncLatestAuction(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [liveBackendReady, snapshot.mode, snapshot.status, pendingAuctionId, syncLatestAuction]);

  useEffect(() => {
    if (snapshot.status !== 'LIVE') return undefined;
    const timer = window.setInterval(() => {
      setSnapshot((prev) => {
        if (prev.status !== 'LIVE') return prev;
        const nowSec = Math.floor(Date.now() / 1000);
        const rem = Math.max(0, prev.endTimeUnix - nowSec);
        if (rem === 0) {
          return prev.mode === 'live'
            ? { ...prev, remainingSec: 0, status: 'ENDED' }
            : finalizeMockAuctionNow(prev);
        }
        if (rem === prev.remainingSec) return prev;
        return { ...prev, remainingSec: rem };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [snapshot.status]);

  const handleRefreshBalance = useCallback(async () => {
    const addr = snapshot.relayerAddress;
    if (!addr) return;
    setBalanceLoading(true);
    try {
      const bal = await fetchMonBalance(addr);
      if (bal !== null) setWalletBalanceMon(bal);
    } finally {
      setBalanceLoading(false);
    }
  }, [snapshot.relayerAddress]);

  useEffect(() => {
    if (isHostView && hostUnlocked) {
      void handleRefreshBalance();
    }
  }, [isHostView, hostUnlocked, handleRefreshBalance]);

  const handleRotateIdentity = () => {
    const next = rotateEphemeralIdentity(snapshot.auctionId);
    setIdentity(next);
    showToast('success', `Yeni gizli etiket: ${next.displayTag.replace(/GİZLİ MÜHÜR/g, 'Gizli Katılımcı')}`);
  };

  const handleUnlockHost = (enteredKey: string): boolean => {
    if (enteredKey === getExpectedHostKey()) {
      setHostUnlocked(true);
      try {
        window.sessionStorage.setItem(HOST_SESSION_KEY, '1');
      } catch {
        // Ignore storage errors.
      }
      showToast('success', 'Yönetici paneli açıldı.');
      return true;
    }
    return false;
  };

  const handleLockHost = () => {
    setHostUnlocked(false);
    try {
      window.sessionStorage.removeItem(HOST_SESSION_KEY);
    } catch {
      // Ignore storage errors.
    }
    showToast('success', 'Oturum kilitlendi.');
  };

  const handleResetDemo = () => {
    clearWarTimers();
    setWarRunning(false);
    setWarStepLabel(null);
    setModalOpen(false);
    clearSharedMockSnapshot();
    const fresh = isForcedMockUrl() ? getRecordedReplaySnapshot() : getInitialMockSnapshot();
    setSnapshot(fresh);
    saveSharedMockSnapshot(fresh);
    showToast('success', 'Demo sıfırlandı.');
  };

  const handleToggleAllowSyndicate = (nextAllow: boolean) => {
    if (liveBackendReady && snapshot.mode === 'live' && snapshot.bidCount > 0) {
      showToast('error', 'Müzayede başladıktan sonra değiştirilemez.');
      return;
    }
    setSnapshot((prev) => toggleMockAllowSyndicate(prev, nextAllow));
    showToast('success', nextAllow ? 'Ortaklık izni açıldı.' : 'Ortaklık izni kapatıldı.');
  };

  const handleEndAuctionNow = () => {
    clearWarTimers();
    setWarRunning(false);
    setWarStepLabel(null);
    setSnapshot((prev) => finalizeMockAuctionNow(prev));
    showToast('success', 'Açık artırma bitirildi.');
  };

  const handleCreateNewAuction = async (input: CreateAuctionInput) => {
    clearWarTimers();
    setWarRunning(false);
    setWarStepLabel(null);
    setBusy(true);
    try {
      const next = await createAuctionApi(
        input,
        liveBackendReady && snapshot.mode === 'live',
        snapshot.auctionId,
        getExpectedHostKey(),
      );
      setSnapshot(next);
      showToast('success', `"${next.title}" başlatıldı!`);
      void handleRefreshBalance();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Müzayede başlatılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartDemoWar = async () => {
    if (warRunning || busy) return;
    if (liveBackendReady && snapshot.mode === 'live') {
      setWarRunning(true);
      setWarStepLabel('Canlı yarış sürüyor...');
      try {
        const res = await startDemoWarApi(snapshot.auctionId, getExpectedHostKey());
        setSnapshot(res.auction);
        setWarStepLabel('Yarış tamamlandı.');
        showToast('success', 'Canlı yarış tamamlandı.');
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Yarış başlatılamadı.');
        setWarStepLabel(null);
      } finally {
        setWarRunning(false);
      }
      return;
    }

    clearWarTimers();
    setWarRunning(true);
    const cleanBase = createMockAuction(
      {
        title: snapshot.title,
        startPriceMon: '0.10',
        minIncrementMon: '0.05',
        durationSec: 45,
        antiSnipeWindowSec: 10,
        allowSyndicate: true,
      },
      Math.max(0, snapshot.auctionId - 1),
    );
    setSnapshot(cleanBase);
    setWarStepLabel('Katılımcılar teklif veriyor...');

    const friendlyLabels = [
      'Gizli Katılımcı #3B12 teklif verdi: 0.15 MON',
      'Gizli Katılımcı #7E90 yükseltti: 0.25 MON',
      'Gizli Katılımcı #5D44 öne geçti: 0.30 MON',
      'Bir katılımcı ortak arıyor: 0.25 + 0.25 MON',
      'İki yabancı eşleşti: Ortak Grup #9C21',
      'Son saniye teklifi: 0.40 MON (+10 sn uzadı)',
      'Ortak Grup #9C21 önde: 0.45 MON',
    ];

    const steps = buildMockDemoWarSteps(identity);
    let elapsed = 0;
    steps.forEach((step, idx) => {
      elapsed += step.delayMs;
      const tId = window.setTimeout(() => {
        setWarStepLabel(friendlyLabels[idx] ?? step.label);
        setSnapshot((prev) => {
          try {
            return step.apply(prev);
          } catch {
            return prev;
          }
        });
        if (idx === steps.length - 1) {
          setWarRunning(false);
          showToast('success', 'Ortak Grup #9C21 · 0.45 MON ile önde.');
        }
      }, elapsed);
      warTimersRef.current.push(tId);
    });
  };

  // Keep session's on-chain tags aligned with the active auction
  useEffect(() => {
    setMyOnChainTags(loadMyTagsForAuction(snapshot.auctionId));
    setCachedAuctions((prev) => ({ ...prev, [snapshot.auctionId]: snapshot }));
  }, [snapshot]);

  const budgetState = computeParticipantBudget(snapshot, identity.bidderTag, myOnChainTags);

  const handlePlaceBid = async (amountMon: string) => {
    if (parseMon(amountMon) > budgetState.availableForSingleBidMon + 1e-9) {
      showToast(
        'error',
        `Tekil bütçe sınırın ${formatMon(MAX_PARTICIPANT_BUDGET_MON)} MON. Daha fazlası için ortak teklif kur.`,
      );
      return;
    }
    setBusy(true);
    try {
      const { signed, nextIdentity } = signEphemeralAction(identity, 'PLACE_BID', {
        auctionId: snapshot.auctionId,
        amountMon,
      });
      const bidPayload =
        !hideIdentity && publicAlias.trim()
          ? { ...signed, displayTag: publicAlias.trim() }
          : signed;
      setIdentity(nextIdentity);
      const res = await placeBidApi(
        snapshot.auctionId,
        amountMon,
        bidPayload,
        liveBackendReady && snapshot.mode === 'live',
        snapshot,
      );
      setMyOnChainTags(addMyTagForAuction(res.auction.auctionId, res.bid.bidderTag));
      setSnapshot(res.auction);
      showToast('success', `Teklifiniz alındı: ${res.bid.amountMon} MON`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Teklif gönderilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateListing = async (creatorAmountMon: string, neededAmountMon: string) => {
    if (parseMon(creatorAmountMon) > budgetState.remainingMon + 1e-9) {
      showToast(
        'error',
        `Kalan bütçen (${formatMon(budgetState.remainingMon)} MON) yetersiz.`,
      );
      return;
    }
    if (parseMon(neededAmountMon) > MAX_PARTICIPANT_BUDGET_MON + 1e-9) {
      showToast(
        'error',
        `Aranan ortak payı en fazla ${formatMon(MAX_PARTICIPANT_BUDGET_MON)} MON olabilir.`,
      );
      return;
    }
    setBusy(true);
    try {
      const { signed, nextIdentity } = signEphemeralAction(
        identity,
        'CREATE_SYNDICATE_LISTING',
        { auctionId: snapshot.auctionId, creatorAmountMon, neededAmountMon },
      );
      setIdentity(nextIdentity);
      const res = await createSyndicateApi(
        snapshot.auctionId,
        creatorAmountMon,
        neededAmountMon,
        signed,
        liveBackendReady && snapshot.mode === 'live',
        snapshot,
      );
      setMyOnChainTags(addMyTagForAuction(res.auction.auctionId, res.syndicate.creatorTag));
      setSnapshot(res.auction);
      showToast('success', 'Ortaklık ilanınız yayınlandı.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'İlan açılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinListing = async (syndicateId: number) => {
    const targetListing = snapshot.syndicates.find((s) => s.syndicateId === syndicateId);
    if (targetListing && parseMon(targetListing.neededAmountMon) > budgetState.remainingMon + 1e-9) {
      showToast(
        'error',
        `Kalan bütçen (${formatMon(budgetState.remainingMon)} MON) bu ilan için yetersiz.`,
      );
      return;
    }
    setBusy(true);
    try {
      const { signed, nextIdentity } = signEphemeralAction(identity, 'JOIN_SYNDICATE', {
        auctionId: snapshot.auctionId,
        syndicateId,
      });
      setIdentity(nextIdentity);
      const res = await joinSyndicateApi(
        snapshot.auctionId,
        syndicateId,
        signed,
        liveBackendReady && snapshot.mode === 'live',
        snapshot,
      );
      setMyOnChainTags(addMyTagForAuction(res.auction.auctionId, res.syndicate.partnerTag));
      setSnapshot(res.auction);
      showToast('success', 'Ortaklık kuruldu.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Ortaklık kurulamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handlePlaceSyndicateBid = async (
    syndicateId: number,
    bidAmountMon: string,
    topUpMon: string,
  ) => {
    if (parseMon(topUpMon) > budgetState.remainingMon + 1e-9) {
      showToast(
        'error',
        `Havuza eklenecek tutar kalan bütçeni (${formatMon(budgetState.remainingMon)} MON) aşamaz.`,
      );
      return;
    }
    setBusy(true);
    try {
      const { signed, nextIdentity } = signEphemeralAction(
        identity,
        'PLACE_SYNDICATE_BID',
        { auctionId: snapshot.auctionId, syndicateId, bidAmountMon, topUpMon },
      );
      setIdentity(nextIdentity);
      const res = await placeSyndicateBidApi(
        snapshot.auctionId,
        syndicateId,
        bidAmountMon,
        topUpMon,
        signed,
        liveBackendReady && snapshot.mode === 'live',
        snapshot,
      );
      setSnapshot(res.auction);
      showToast('success', `Ortak teklif verildi: ${res.bid.amountMon} MON`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Teklif verilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevealSyndicate = async (
    syndicateId: number,
    revealAddr: string,
    contactNote: string,
  ) => {
    setBusy(true);
    try {
      const { signed, nextIdentity } = signEphemeralAction(identity, 'REVEAL_SYNDICATE', {
        auctionId: snapshot.auctionId,
        syndicateId,
        revealAddr,
        contactNote,
      });
      setIdentity(nextIdentity);
      const targetSyn = snapshot.syndicates.find((s) => s.syndicateId === syndicateId);
      const role: 'creator' | 'partner' =
        targetSyn?.creatorReveal && !targetSyn?.partnerReveal ? 'partner' : 'creator';
      const res = await revealSyndicateApi(
        snapshot.auctionId,
        syndicateId,
        revealAddr,
        contactNote,
        signed,
        liveBackendReady && snapshot.mode === 'live',
        snapshot,
        role,
      );
      setSnapshot(res.auction);
      showToast('success', 'Bilgiler paylaşıldı.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Paylaşılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimSingle = async (recipient: string) => {
    setBusy(true);
    try {
      const { signed, nextIdentity } = signEphemeralAction(identity, 'CLAIM_WIN', {
        auctionId: snapshot.auctionId,
        recipient,
      });
      setIdentity(nextIdentity);
      const res = await claimWinApi(
        snapshot.auctionId,
        recipient,
        signed,
        liveBackendReady && snapshot.mode === 'live',
        snapshot,
      );
      setSnapshot(res.auction);
      showToast('success', 'Teslimat tamamlandı.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Teslim alınamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawSyndicate = async (syndicateId: number, recipient: string) => {
    setBusy(true);
    try {
      const { signed, nextIdentity } = signEphemeralAction(
        identity,
        'WITHDRAW_SYNDICATE_SHARE',
        { auctionId: snapshot.auctionId, syndicateId, recipient },
      );
      setIdentity(nextIdentity);
      const res = await withdrawSyndicateApi(
        snapshot.auctionId,
        syndicateId,
        recipient,
        signed,
        liveBackendReady && snapshot.mode === 'live',
        snapshot,
      );
      setSnapshot(res.auction);
      setModalOpen(false);
      showToast('success', `${res.withdrawnMon} MON iade edildi.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'İade başarısız.');
    } finally {
      setBusy(false);
    }
  };

  const latestAuctionId =
    auctionIds.length > 0 ? Math.max(...auctionIds, snapshot.auctionId) : snapshot.auctionId;

  const switchTab = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAuction = async (id: number) => {
    setSyncWarning(null);
    if (id === latestAuctionId) {
      setViewingHistoryId(null);
    } else {
      setViewingHistoryId(id);
    }

    if (cachedAuctions[id] && (id !== latestAuctionId || !liveBackendReady)) {
      setSnapshot(cachedAuctions[id]!);
      switchTab('auction');
      return;
    }

    if (!liveBackendReady) {
      switchTab('auction');
      return;
    }

    setLoadingAuctionId(id);
    try {
      const fresh = await getAuctionApi(id, true);
      setSnapshot(fresh);
      switchTab('auction');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : `Müzayede #${id} yüklenemedi.`);
    } finally {
      setLoadingAuctionId(null);
    }
  };

  const activeModalSyndicate: SyndicateRecord | null =
    modalSyndicateId !== null
      ? snapshot.syndicates.find((s) => s.syndicateId === modalSyndicateId) ?? null
      : null;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <TopSpeedPrivacyBar
        mode={snapshot.mode}
        isHostView={isHostView}
        onSwitchView={navigate}
        onRefresh={() => void syncLatestAuction(true)}
        refreshing={refreshing}
      />

      {/* Clean Toast */}
      {toast && (
        <div
          className={`fixed left-4 right-4 z-50 mx-auto max-w-sm ${
            isHostView ? 'bottom-6' : 'bottom-20 lg:bottom-6'
          }`}
        >
          <div
            className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-lg ${
              toast.kind === 'success'
                ? 'border-emerald-200 bg-white text-slate-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            {toast.kind === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span className="flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-slate-700"
              aria-label="Kapat"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {isHostView ? (
        <main className="mx-auto max-w-lg px-4 pb-12 pt-5 sm:pt-7">
          <HostPanel
            snapshot={snapshot}
            unlocked={hostUnlocked}
            walletBalanceMon={walletBalanceMon}
            walletAddress={snapshot.relayerAddress}
            balanceLoading={balanceLoading}
            onRefreshBalance={() => void handleRefreshBalance()}
            onUnlock={handleUnlockHost}
            onLock={handleLockHost}
            onCreateAuction={handleCreateNewAuction}
            onToggleAllowSyndicate={handleToggleAllowSyndicate}
            onStartDemoWar={handleStartDemoWar}
            warRunning={warRunning}
            warStepLabel={warStepLabel}
            onEndAuctionNow={handleEndAuctionNow}
            onResetDemo={handleResetDemo}
            onOpenBidderView={() => navigate('/')}
            busy={busy}
          />
        </main>
      ) : (
        <>
          {/* Public Bidder App — Active Auction Inline Flow + Müzayedeler History Tab */}
          <main className="mx-auto max-w-lg space-y-5 px-4 pb-24 pt-4 sm:pt-6 lg:pb-12">
            {/* Desktop 2-tab pill switcher */}
            <div className="hidden grid-cols-2 rounded-2xl bg-slate-100 p-1 lg:grid">
              <button
                type="button"
                onClick={() => switchTab('auction')}
                className={`min-h-[42px] rounded-xl text-xs font-semibold transition ${
                  activeTab === 'auction'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                Müzayede
              </button>
              <button
                type="button"
                onClick={() => switchTab('auctions')}
                className={`min-h-[42px] rounded-xl text-xs font-semibold transition ${
                  activeTab === 'auctions'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                Müzayedeler ({Math.max(1, auctionIds.length)})
              </button>
            </div>

            {activeTab === 'auction' && (
              <>
                {viewingHistoryId !== null && viewingHistoryId !== latestAuctionId && (
                  <button
                    type="button"
                    onClick={() => void handleSelectAuction(latestAuctionId)}
                    className="flex w-full items-center justify-center rounded-2xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                  >
                    Güncel müzayedeye dön (#{latestAuctionId}) →
                  </button>
                )}

                {syncWarning && (
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
                    <span>{syncWarning}</span>
                    <button
                      type="button"
                      onClick={() => void syncLatestAuction(true)}
                      disabled={refreshing}
                      className="shrink-0 rounded-lg bg-amber-900 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-amber-800 disabled:opacity-50"
                    >
                      Tekrar dene
                    </button>
                  </div>
                )}

                <HeroDuelSection
                  snapshot={snapshot}
                  identity={identity}
                  remainingBudgetMon={budgetState.remainingMon}
                  availableForSingleBidMon={budgetState.availableForSingleBidMon}
                  hideIdentity={hideIdentity}
                  onToggleHideIdentity={setHideIdentity}
                  publicAlias={publicAlias}
                  onChangePublicAlias={setPublicAlias}
                  onRotateIdentity={handleRotateIdentity}
                  onPlaceBid={handlePlaceBid}
                  onOpenSettlement={(syn) => {
                    if (syn) {
                      setModalSyndicateId(syn.syndicateId);
                      setModalMode('reveal');
                    } else {
                      setModalSyndicateId(null);
                      setModalMode('claim-single');
                    }
                    setModalOpen(true);
                  }}
                  busy={busy}
                />

                {snapshot.status === 'LIVE' && snapshot.allowSyndicate && (
                  <SyndicateBoard
                    snapshot={snapshot}
                    identity={identity}
                    remainingBudgetMon={budgetState.remainingMon}
                    myOnChainTags={myOnChainTags}
                    onCreateListing={handleCreateListing}
                    onJoinListing={handleJoinListing}
                    onPlaceSyndicateBid={handlePlaceSyndicateBid}
                    onOpenRevealModal={(syn) => {
                      setModalSyndicateId(syn.syndicateId);
                      setModalMode('reveal');
                      setModalOpen(true);
                    }}
                    onOpenWithdrawModal={(syn) => {
                      setModalSyndicateId(syn.syndicateId);
                      setModalMode('withdraw');
                      setModalOpen(true);
                    }}
                    busy={busy}
                  />
                )}

                {(snapshot.status === 'LIVE' || snapshot.bids.length > 0) && (
                  <BidFeedAndExplorerProof snapshot={snapshot} />
                )}
              </>
            )}

            {activeTab === 'auctions' && (
              <AuctionsList
                currentSnapshot={snapshot}
                auctionIds={auctionIds}
                latestAuctionId={latestAuctionId}
                cachedById={cachedAuctions}
                loadingId={loadingAuctionId}
                onSelectAuction={handleSelectAuction}
              />
            )}

            <EngineeringAndLimits />
          </main>

          {/* Fixed Mobile Bottom Navigation (2 Clean Tabs: Müzayede | Müzayedeler) */}
          <nav
            className="pb-safe fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
            aria-label="Ana menü"
          >
            <div className="mx-auto grid max-w-lg grid-cols-2 px-6 pt-1">
              <button
                type="button"
                onClick={() => switchTab('auction')}
                className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition ${
                  activeTab === 'auction' ? 'text-slate-950' : 'text-slate-400'
                }`}
              >
                <Flame className="h-5 w-5" />
                <span>Müzayede</span>
                {snapshot.status === 'LIVE' && (
                  <span className="absolute right-14 top-2 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                )}
              </button>

              <button
                type="button"
                onClick={() => switchTab('auctions')}
                className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition ${
                  activeTab === 'auctions' ? 'text-slate-950' : 'text-slate-400'
                }`}
              >
                <History className="h-5 w-5" />
                <span>Müzayedeler</span>
                {auctionIds.length > 0 && (
                  <span className="absolute right-10 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-slate-900 px-1 font-mono text-[9px] font-bold text-white">
                    {auctionIds.length}
                  </span>
                )}
              </button>
            </div>
          </nav>

          <SettlementAndRevealModal
            open={modalOpen}
            mode={modalMode}
            snapshot={snapshot}
            syndicate={activeModalSyndicate}
            onClose={() => setModalOpen(false)}
            onRevealSyndicate={handleRevealSyndicate}
            onClaimSingle={handleClaimSingle}
            onWithdrawSyndicate={handleWithdrawSyndicate}
            busy={busy}
          />
        </>
      )}
    </div>
  );
}
