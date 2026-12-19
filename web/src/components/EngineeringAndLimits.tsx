import { useState } from 'react';
import deploymentsJson from '@shared/deployments.json';
import { ChevronDown, ExternalLink } from 'lucide-react';
import type { DeploymentsConfig } from '../types/initium';
import { shortAddress } from '../lib/ephemeralWallet';

const deployments = deploymentsJson as DeploymentsConfig;

export function EngineeringAndLimits() {
  const [open, setOpen] = useState(false);
  const hasContract = Boolean(deployments.shadowAuction);

  return (
    <footer className="pt-2 text-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-medium text-slate-400 transition hover:bg-slate-50 hover:text-slate-600"
      >
        <span>Teknik detaylar</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left text-xs leading-relaxed text-slate-600">
          <p className="font-semibold text-slate-900">Nasıl çalışır? (v1 dürüst özet)</p>
          <p className="mt-1">
            Gizlilik tek kullanımlık anahtar (ephemeral key) ve aracı (relayer) ile sağlanır.
            İmzalar kontratta doğrulandığı için aracı sahte teklif veremez veya fon çekemez.
            v2 hedefi: ZK kanıtı ve Monad Private Settlement.
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 font-mono text-[11px]">
            <span className="text-slate-500">Ağ: Monad Testnet ({deployments.chainId})</span>
            {hasContract ? (
              <a
                href={`${deployments.explorerBaseUrl}/address/${deployments.shadowAuction}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:underline"
              >
                {shortAddress(deployments.shadowAuction!, 6, 4)}
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span className="text-amber-700">Kontrat deploy bekleniyor</span>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}
