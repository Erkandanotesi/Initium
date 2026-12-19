// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title MizanOracle
/// @notice 6-second Schelling point micro-arbitration oracle on Monad Testnet (chainId 10143).
/// @dev Uses MIP-8 contiguous slot packing for `Round` and OCC-isolated per-juror commit slots.
contract MizanOracle {
    uint8 public constant CHOICE_A = 0;
    uint8 public constant CHOICE_B = 1;
    uint8 public constant OUTCOME_TIE = 2;
    uint256 public constant MAX_PUSH_PAYOUTS = 64;
    uint256 public constant PUSH_GAS_LIMIT = 30_000;

    bytes32 public constant EIP712_DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 public constant REVEAL_SALT_TYPEHASH = keccak256("RevealSalt(uint256 roundId,address juror)");
    bytes32 private constant NAME_HASH = keccak256("MizanOracle");
    bytes32 private constant VERSION_HASH = keccak256("1");

    /// @dev MIP-8 contiguous 4-slot packing for lower 4KB disk-page read cost.
    struct Round {
        // Slot 0 (30 bytes)
        address requester;
        uint64 commitEndBlock;
        uint8 winningChoice;
        bool settled;
        // Slot 1 (32 bytes)
        uint64 revealEndBlock;
        uint96 stakeAmount;
        uint32 votesA;
        uint32 votesB;
        uint32 winnerCount;
        // Slot 2 (32 bytes)
        uint128 totalStaked;
        uint128 rewardPerWinner;
        // Slot 3 (32 bytes)
        bytes32 questionHash;
    }

    /// @dev OCC-isolated per-(roundId, juror) slot. `commit()` writes ONLY here.
    struct CommitInfo {
        // Slot 0 (32 bytes)
        bytes32 commitment;
        // Slot 1 (17 bytes)
        uint96 staked;
        uint8 revealedChoice;
        bool committed;
        bool revealed;
        bool claimed;
        bool accounted;
    }

    uint256 public nextRoundId;
    uint128 public protocolDust;

    mapping(uint256 => Round) public rounds;
    mapping(uint256 => mapping(address => CommitInfo)) public commits;
    mapping(uint256 => uint128) public roundDust;
    mapping(uint256 => mapping(address => uint128)) public pendingWithdrawals;

    event RoundOpened(
        uint256 indexed roundId,
        address indexed requester,
        bytes32 questionHash,
        uint64 commitEndBlock,
        uint64 revealEndBlock,
        uint96 stakeAmount
    );
    event VoteCommitted(uint256 indexed roundId, address indexed juror, bytes32 commitment);
    event VoteRevealed(uint256 indexed roundId, address indexed juror, uint8 choice);
    event RoundSettled(
        uint256 indexed roundId,
        uint8 winningChoice,
        uint32 votesA,
        uint32 votesB,
        uint128 totalSlashed,
        uint128 rewardPerWinner
    );
    event JurorSlashed(uint256 indexed roundId, address indexed juror, uint96 amount, string reason);
    event RewardPaid(uint256 indexed roundId, address indexed juror, uint128 amount);

    error RoundNotFound();
    error InvalidRoundParams();
    error CommitPhaseClosed();
    error RevealPhaseClosed();
    error SettlePhaseNotReached();
    error InvalidStakeAmount();
    error EmptyCommitment();
    error AlreadyCommitted();
    error NotCommitted();
    error AlreadyRevealed();
    error InvalidChoice();
    error InvalidReveal();
    error AlreadySettled();
    error DuplicateOrInvalidJuror();
    error MissingRevealedJuror();
    error RoundNotSettled();
    error NothingToClaim();
    error TransferFailed();

    /// @notice Opens a new binary Schelling arbitration round.
    function openRound(bytes32 questionHash, uint64 commitBlocks, uint64 revealBlocks, uint96 stakeAmount)
        external
        returns (uint256 roundId)
    {
        if (commitBlocks == 0 || revealBlocks == 0 || stakeAmount == 0) revert InvalidRoundParams();

        roundId = nextRoundId++;
        uint64 commitEndBlock = uint64(block.number) + commitBlocks;
        uint64 revealEndBlock = commitEndBlock + revealBlocks;

        rounds[roundId] = Round({
            requester: msg.sender,
            commitEndBlock: commitEndBlock,
            winningChoice: 0,
            settled: false,
            revealEndBlock: revealEndBlock,
            stakeAmount: stakeAmount,
            votesA: 0,
            votesB: 0,
            winnerCount: 0,
            totalStaked: 0,
            rewardPerWinner: 0,
            questionHash: questionHash
        });

        emit RoundOpened(roundId, msg.sender, questionHash, commitEndBlock, revealEndBlock, stakeAmount);
    }

    /// @notice Commits a sealed vote without mutating any shared counter or array (OCC-safe).
    function commit(uint256 roundId, bytes32 commitment) external payable {
        if (roundId >= nextRoundId) revert RoundNotFound();
        Round storage r = rounds[roundId];
        if (block.number > r.commitEndBlock) revert CommitPhaseClosed();
        if (msg.value != r.stakeAmount) revert InvalidStakeAmount();
        if (commitment == bytes32(0)) revert EmptyCommitment();

        CommitInfo storage c = commits[roundId][msg.sender];
        if (c.committed) revert AlreadyCommitted();

        c.commitment = commitment;
        c.staked = uint96(msg.value);
        c.committed = true;

        emit VoteCommitted(roundId, msg.sender, commitment);
    }

    /// @notice Reveals a previously committed vote using the original salt.
    function reveal(uint256 roundId, uint8 choice, bytes32 salt) external {
        if (roundId >= nextRoundId) revert RoundNotFound();
        Round storage r = rounds[roundId];
        if (block.number <= r.commitEndBlock || block.number > r.revealEndBlock) revert RevealPhaseClosed();
        if (choice > CHOICE_B) revert InvalidChoice();

        CommitInfo storage c = commits[roundId][msg.sender];
        if (!c.committed) revert NotCommitted();
        if (c.revealed) revert AlreadyRevealed();

        if (computeCommitment(roundId, msg.sender, choice, salt) != c.commitment) revert InvalidReveal();

        c.revealed = true;
        c.revealedChoice = choice;

        if (choice == CHOICE_A) {
            r.votesA += 1;
        } else {
            r.votesB += 1;
        }

        emit VoteRevealed(roundId, msg.sender, choice);
    }

    /// @notice Settles a finished round with bounded push payouts and pull fallback.
    function settle(uint256 roundId, address[] calldata jurors) external {
        if (roundId >= nextRoundId) revert RoundNotFound();
        Round storage r = rounds[roundId];
        if (block.number <= r.revealEndBlock) revert SettlePhaseNotReached();
        if (r.settled) revert AlreadySettled();

        uint128 totalStaked = _validateJurors(roundId, jurors, uint256(r.votesA) + uint256(r.votesB));

        (uint8 winningChoice, uint32 winnerCount, uint128 totalSlashed, uint128 rewardPerWinner) =
            _computeOutcome(r.votesA, r.votesB, r.stakeAmount, totalStaked);

        uint128 dust = totalStaked - uint128(winnerCount) * rewardPerWinner;
        r.settled = true;
        r.winningChoice = winningChoice;
        r.winnerCount = winnerCount;
        r.totalStaked = totalStaked;
        r.rewardPerWinner = rewardPerWinner;
        roundDust[roundId] = dust;
        protocolDust += dust;

        emit RoundSettled(roundId, winningChoice, r.votesA, r.votesB, totalSlashed, rewardPerWinner);

        _distribute(roundId, jurors, winningChoice, rewardPerWinner);
    }

    function _validateJurors(uint256 roundId, address[] calldata jurors, uint256 expectedRevealed)
        internal
        returns (uint128 totalStaked)
    {
        uint256 revealedSeen;
        uint256 len = jurors.length;
        for (uint256 i = 0; i < len; ++i) {
            CommitInfo storage c = commits[roundId][jurors[i]];
            if (!c.committed || c.accounted) revert DuplicateOrInvalidJuror();
            c.accounted = true;
            totalStaked += uint128(c.staked);
            if (c.revealed) {
                unchecked {
                    ++revealedSeen;
                }
            }
        }
        if (revealedSeen != expectedRevealed) revert MissingRevealedJuror();
    }

    function _computeOutcome(uint32 votesA, uint32 votesB, uint96 stakeAmount, uint128 totalStaked)
        internal
        pure
        returns (uint8 winningChoice, uint32 winnerCount, uint128 totalSlashed, uint128 rewardPerWinner)
    {
        if (votesA == 0 && votesB == 0) {
            return (OUTCOME_TIE, 0, totalStaked, 0);
        }
        if (votesA == votesB) {
            winningChoice = OUTCOME_TIE;
            winnerCount = votesA + votesB;
        } else {
            winningChoice = votesA > votesB ? CHOICE_A : CHOICE_B;
            winnerCount = winningChoice == CHOICE_A ? votesA : votesB;
        }
        totalSlashed = totalStaked - uint128(winnerCount) * uint128(stakeAmount);
        rewardPerWinner = uint128(stakeAmount) + (totalSlashed / winnerCount);
    }

    function _distribute(uint256 roundId, address[] calldata jurors, uint8 winningChoice, uint128 rewardPerWinner)
        internal
    {
        uint256 len = jurors.length;
        uint256 pushed;
        for (uint256 i = 0; i < len; ++i) {
            address juror = jurors[i];
            CommitInfo storage c = commits[roundId][juror];
            if (!c.revealed) {
                emit JurorSlashed(roundId, juror, c.staked, "NO_REVEAL");
            } else if (winningChoice == OUTCOME_TIE || c.revealedChoice == winningChoice) {
                if (pushed < MAX_PUSH_PAYOUTS) {
                    c.claimed = true;
                    unchecked {
                        ++pushed;
                    }
                    (bool ok,) = payable(juror).call{value: rewardPerWinner, gas: PUSH_GAS_LIMIT}("");
                    if (ok) {
                        emit RewardPaid(roundId, juror, rewardPerWinner);
                    } else {
                        c.claimed = false;
                        pendingWithdrawals[roundId][juror] = rewardPerWinner;
                    }
                } else {
                    pendingWithdrawals[roundId][juror] = rewardPerWinner;
                }
            } else {
                emit JurorSlashed(roundId, juror, c.staked, "MINORITY");
            }
        }
    }

    /// @notice Pull fallback for jurors whose push payout failed or exceeded MAX_PUSH_PAYOUTS.
    function claim(uint256 roundId) external {
        if (roundId >= nextRoundId) revert RoundNotFound();
        if (!rounds[roundId].settled) revert RoundNotSettled();

        uint128 amount = pendingWithdrawals[roundId][msg.sender];
        if (amount == 0) revert NothingToClaim();

        pendingWithdrawals[roundId][msg.sender] = 0;
        commits[roundId][msg.sender].claimed = true;

        (bool ok,) = payable(msg.sender).call{value: amount}("");
        if (!ok) revert TransferFailed();

        emit RewardPaid(roundId, msg.sender, amount);
    }

    /// @notice Returns the EIP-712 domain separator used for deterministic reveal salt derivation.
    function domainSeparator() public view returns (bytes32) {
        return keccak256(abi.encode(EIP712_DOMAIN_TYPEHASH, NAME_HASH, VERSION_HASH, block.chainid, address(this)));
    }

    /// @notice Returns the EIP-712 digest signed by a juror to deterministically recover their salt.
    function revealSaltDigest(uint256 roundId, address juror) public view returns (bytes32) {
        bytes32 structHash = keccak256(abi.encode(REVEAL_SALT_TYPEHASH, roundId, juror));
        return keccak256(abi.encodePacked("\x19\x01", domainSeparator(), structHash));
    }

    /// @notice Computes the sealed commitment hash binding round, juror, choice, and salt.
    function computeCommitment(uint256 roundId, address juror, uint8 choice, bytes32 salt)
        public
        pure
        returns (bytes32)
    {
        return keccak256(abi.encodePacked(roundId, juror, choice, salt));
    }
}
