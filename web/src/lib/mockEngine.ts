import type { AppMode, DisputePreset, JurorState, RoundState } from '../types/mizan';
import { MOCK_BUNDLE } from './api';

/**
 * Builds the initial IDLE snapshot from shared/mock-round.json without mutating shared/.
 */
export function buildIdleRound(preset: DisputePreset, mode: AppMode): RoundState {
  const base = MOCK_BUNDLE.round;
  return {
    ...base,
    mode,
    question: preset.question,
    optionA: preset.optionA,
    optionB: preset.optionB,
    phase: 'IDLE',
    blocksLeft: 16,
    votesA: 0,
    votesB: 0,
    winningChoice: null,
    totalStakedMon: '0.0000',
    totalSlashedMon: '0.0000',
    rewardPerWinnerMon: '0.000000',
    settleTxHash: null,
    elapsedMs: 0,
    jurors: base.jurors.map((j) => ({
      ...j,
      commitTx: null,
      revealTx: null,
      slashedMon: '0',
      payoutMon: '0',
      status: 'IDLE',
    })),
  };
}

/**
 * Computes a deterministic frame of the 6.12s COMMIT -> REVEAL -> SETTLED simulation
 * driven strictly by shared/mock-round.json data.
 *
 * Timeline (total ~6120ms):
 * - 0ms .. 2700ms:    COMMIT phase (8 blocks -> 0, jurors commit in rapid parallel waves)
 * - 2700ms .. 5400ms: REVEAL phase (8 blocks -> 0, jurors reveal choices & tally builds)
 * - >= 5400ms:        SETTLED phase (3 trolls slashed -0.0100 MON, 7 honest win +0.014285 MON)
 */
export function computeMockRoundFrame(
  elapsedMs: number,
  preset: DisputePreset,
  mode: AppMode,
): RoundState {
  const base = MOCK_BUNDLE.round;
  const totalDuration = base.elapsedMs || 6120;
  const commitDuration = Math.round(totalDuration * 0.44); // ~2.7s
  const revealDuration = Math.round(totalDuration * 0.44); // ~2.7s
  const settleAt = commitDuration + revealDuration; // ~5.4s

  const honestChoice = preset.honestChoice;
  const trollChoice: 0 | 1 = honestChoice === 0 ? 1 : 0;

  if (elapsedMs < commitDuration) {
    const progress = Math.min(1, elapsedMs / commitDuration);
    const blocksLeft = Math.max(1, Math.ceil((1 - progress) * 8));
    // Parallel OCC feel: all 10 jurors seal within the first ~75% of commit phase
    const committedCount = Math.min(base.jurors.length, Math.floor(progress * 14) + 1);

    const jurors: JurorState[] = base.jurors.map((j, idx) => {
      const committed = idx < committedCount;
      return {
        ...j,
        choice: j.role === 'honest' ? honestChoice : trollChoice,
        commitTx: committed ? j.commitTx : null,
        revealTx: null,
        slashedMon: '0',
        payoutMon: '0',
        status: committed ? 'COMMITTED' : 'IDLE',
      };
    });

    const staked = (committedCount * 0.01).toFixed(4);
    return {
      ...base,
      mode,
      question: preset.question,
      optionA: preset.optionA,
      optionB: preset.optionB,
      phase: 'COMMIT',
      blocksLeft,
      votesA: 0,
      votesB: 0,
      winningChoice: null,
      totalStakedMon: staked,
      totalSlashedMon: '0.0000',
      rewardPerWinnerMon: '0.000000',
      settleTxHash: null,
      elapsedMs: Math.round(elapsedMs),
      jurors,
    };
  }

  if (elapsedMs < settleAt) {
    const revealElapsed = elapsedMs - commitDuration;
    const progress = Math.min(1, revealElapsed / revealDuration);
    const blocksLeft = Math.max(1, Math.ceil((1 - progress) * 8));
    const revealedCount = Math.min(base.jurors.length, Math.floor(progress * 13) + 1);

    let votesA = 0;
    let votesB = 0;
    const jurors: JurorState[] = base.jurors.map((j, idx) => {
      const revealed = idx < revealedCount;
      const choice: 0 | 1 = j.role === 'honest' ? honestChoice : trollChoice;
      if (revealed) {
        if (choice === 0) votesA += 1;
        else votesB += 1;
      }
      return {
        ...j,
        choice,
        commitTx: j.commitTx,
        revealTx: revealed ? j.revealTx : null,
        slashedMon: '0',
        payoutMon: '0',
        status: revealed ? 'REVEALED' : 'COMMITTED',
      };
    });

    return {
      ...base,
      mode,
      question: preset.question,
      optionA: preset.optionA,
      optionB: preset.optionB,
      phase: 'REVEAL',
      blocksLeft,
      votesA,
      votesB,
      winningChoice: null,
      totalStakedMon: base.totalStakedMon,
      totalSlashedMon: '0.0000',
      rewardPerWinnerMon: '0.000000',
      settleTxHash: null,
      elapsedMs: Math.round(elapsedMs),
      jurors,
    };
  }

  // SETTLED
  const jurors: JurorState[] = base.jurors.map((j) => ({
    ...j,
    choice: j.role === 'honest' ? honestChoice : trollChoice,
    status: j.role === 'honest' ? 'WON' : 'SLASHED',
  }));

  const votesA = honestChoice === 0 ? base.votesA : base.votesB;
  const votesB = honestChoice === 0 ? base.votesB : base.votesA;

  return {
    ...base,
    mode,
    question: preset.question,
    optionA: preset.optionA,
    optionB: preset.optionB,
    phase: 'SETTLED',
    blocksLeft: 0,
    votesA,
    votesB,
    winningChoice: honestChoice,
    elapsedMs: base.elapsedMs,
    jurors,
  };
}
