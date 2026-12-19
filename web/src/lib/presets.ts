import rawMock from '@shared/mock-round.json';
import type { DisputePreset, MockRoundBundle } from '../types/mizan';

const mockBundle = rawMock as MockRoundBundle;

export const DISPUTE_PRESETS: DisputePreset[] = [
  {
    id: 'escrow-delivery',
    tag: 'Mikro-Escrow · MONOSFER',
    question: mockBundle.round.question,
    optionA: mockBundle.round.optionA,
    optionB: mockBundle.round.optionB,
    honestChoice: 0,
  },
  {
    id: 'prediction-market',
    tag: 'Tahmin Piyasası · FlyNads / Tribün',
    question: 'Kayseri maçında ilk gol 45. dakikadan önce atıldı mı?',
    optionA: 'EVET (İlk yarı golü)',
    optionB: 'HAYIR (0-0 devre)',
    honestChoice: 0,
  },
  {
    id: 'ai-agent-qa',
    tag: 'AI Ajanı · Monad API Hub',
    question: 'Özetleme ajanı kaynak rapordaki tüm metrikleri hatasız aktardı mı?',
    optionA: 'EVET (Doğrulandı)',
    optionB: 'HAYIR (Halüsinasyon)',
    honestChoice: 0,
  },
];
