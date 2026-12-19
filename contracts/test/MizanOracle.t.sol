// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {MizanOracle} from "../src/MizanOracle.sol";

contract RevertingReceiver {
    bool public rejectTransfers = true;

    function setReject(bool value) external {
        rejectTransfers = value;
    }

    function commitTo(MizanOracle oracle, uint256 roundId, bytes32 commitment) external payable {
        oracle.commit{value: msg.value}(roundId, commitment);
    }

    function revealTo(MizanOracle oracle, uint256 roundId, uint8 choice, bytes32 salt) external {
        oracle.reveal(roundId, choice, salt);
    }

    function claimFrom(MizanOracle oracle, uint256 roundId) external {
        oracle.claim(roundId);
    }

    receive() external payable {
        if (rejectTransfers) revert("BLOCKED");
    }
}

contract MizanOracleTest is Test {
    MizanOracle internal oracle;
    uint96 internal constant STAKE = 0.01 ether;
    bytes32 internal constant Q_HASH = keccak256("Did courier deliver undamaged and on time?");

    function setUp() public {
        oracle = new MizanOracle();
    }

    function _openDefaultRound() internal returns (uint256 roundId) {
        roundId = oracle.openRound(Q_HASH, 8, 8, STAKE);
    }

    function _saltFor(uint256 roundId, address juror) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked("salt", roundId, juror));
    }

    function _commitAs(uint256 roundId, address juror, uint8 choice) internal returns (bytes32 salt) {
        salt = _saltFor(roundId, juror);
        bytes32 commitment = oracle.computeCommitment(roundId, juror, choice, salt);
        vm.deal(juror, STAKE);
        vm.prank(juror);
        oracle.commit{value: STAKE}(roundId, commitment);
    }

    /// @notice 1. Value conservation invariant across arbitrary (honest, liar, noReveal) counts.
    function testFuzz_ValueConservationInvariant(uint8 honestRaw, uint8 liarRaw, uint8 noRevealRaw) public {
        uint256 honestCount = bound(honestRaw, 0, 25);
        uint256 liarCount = bound(liarRaw, 0, 25);
        uint256 noRevealCount = bound(noRevealRaw, 0, 25);
        uint256 total = honestCount + liarCount + noRevealCount;
        vm.assume(total > 0);

        uint256 roundId = oracle.openRound(Q_HASH, 8, 8, STAKE);
        address[] memory jurors = new address[](total);
        uint256 idx;

        for (uint256 i = 0; i < honestCount; ++i) {
            address j = address(uint160(0x10000 + idx));
            jurors[idx++] = j;
            _commitAs(roundId, j, 0);
        }
        for (uint256 i = 0; i < liarCount; ++i) {
            address j = address(uint160(0x10000 + idx));
            jurors[idx++] = j;
            _commitAs(roundId, j, 1);
        }
        for (uint256 i = 0; i < noRevealCount; ++i) {
            address j = address(uint160(0x10000 + idx));
            jurors[idx++] = j;
            _commitAs(roundId, j, 0);
        }

        vm.roll(block.number + 9);
        for (uint256 i = 0; i < honestCount; ++i) {
            address j = jurors[i];
            vm.prank(j);
            oracle.reveal(roundId, 0, _saltFor(roundId, j));
        }
        for (uint256 i = 0; i < liarCount; ++i) {
            address j = jurors[honestCount + i];
            vm.prank(j);
            oracle.reveal(roundId, 1, _saltFor(roundId, j));
        }

        vm.roll(block.number + 8);
        oracle.settle(roundId, jurors);

        uint256 totalPayouts;
        for (uint256 i = 0; i < total; ++i) {
            address j = jurors[i];
            uint256 pending = oracle.pendingWithdrawals(roundId, j);
            if (pending > 0) {
                vm.prank(j);
                oracle.claim(roundId);
            }
            totalPayouts += j.balance;
        }

        uint256 dust = oracle.roundDust(roundId);
        uint256 totalCommittedStake = total * uint256(STAKE);
        assertEq(totalPayouts + dust, totalCommittedStake, "value conservation violated");
        assertEq(address(oracle).balance, dust, "contract balance must equal dust");
    }

    /// @notice 2. Double commit by the same juror in the same round reverts.
    function test_RevertOnDoubleCommit() public {
        uint256 roundId = _openDefaultRound();
        address juror = address(0xA1);
        bytes32 c = oracle.computeCommitment(roundId, juror, 0, _saltFor(roundId, juror));

        vm.deal(juror, STAKE * 2);
        vm.startPrank(juror);
        oracle.commit{value: STAKE}(roundId, c);
        vm.expectRevert(MizanOracle.AlreadyCommitted.selector);
        oracle.commit{value: STAKE}(roundId, c);
        vm.stopPrank();
    }

    /// @notice 3. Late commit after commitEndBlock reverts.
    function test_RevertOnLateCommit() public {
        uint256 roundId = _openDefaultRound();
        address juror = address(0xA2);
        bytes32 c = oracle.computeCommitment(roundId, juror, 0, _saltFor(roundId, juror));

        vm.roll(block.number + 9);
        vm.deal(juror, STAKE);
        vm.prank(juror);
        vm.expectRevert(MizanOracle.CommitPhaseClosed.selector);
        oracle.commit{value: STAKE}(roundId, c);
    }

    /// @notice 4. Wrong salt or wrong choice during reveal reverts.
    function test_RevertOnWrongSaltOrWrongChoice() public {
        uint256 roundId = _openDefaultRound();
        address juror = address(0xA3);
        bytes32 realSalt = _commitAs(roundId, juror, 0);

        vm.roll(block.number + 9);
        vm.startPrank(juror);

        vm.expectRevert(MizanOracle.InvalidReveal.selector);
        oracle.reveal(roundId, 0, keccak256("wrong-salt"));

        vm.expectRevert(MizanOracle.InvalidReveal.selector);
        oracle.reveal(roundId, 1, realSalt);

        oracle.reveal(roundId, 0, realSalt);
        vm.stopPrank();
    }

    /// @notice 5. Non-revealer is slashed 100% and their stake goes to winners.
    function test_NonRevealerSlashed100Percent() public {
        uint256 roundId = _openDefaultRound();
        address honest = address(0xB1);
        address griefer = address(0xB2);

        bytes32 s1 = _commitAs(roundId, honest, 0);
        _commitAs(roundId, griefer, 1);

        vm.roll(block.number + 9);
        vm.prank(honest);
        oracle.reveal(roundId, 0, s1);

        address[] memory jurors = new address[](2);
        jurors[0] = honest;
        jurors[1] = griefer;

        vm.roll(block.number + 8);
        vm.expectEmit(true, true, false, true);
        emit MizanOracle.JurorSlashed(roundId, griefer, STAKE, "NO_REVEAL");
        oracle.settle(roundId, jurors);

        assertEq(honest.balance, STAKE * 2);
        assertEq(griefer.balance, 0);
        assertEq(oracle.roundDust(roundId), 0);
    }

    /// @notice 6. Tie refunds revealers in full (and splits any non-revealer slash evenly).
    function test_TieRefundsRevealersFully() public {
        // Clean 1v1 tie
        uint256 roundId = _openDefaultRound();
        address a = address(0xC1);
        address b = address(0xC2);
        bytes32 sa = _commitAs(roundId, a, 0);
        bytes32 sb = _commitAs(roundId, b, 1);

        vm.roll(block.number + 9);
        vm.prank(a);
        oracle.reveal(roundId, 0, sa);
        vm.prank(b);
        oracle.reveal(roundId, 1, sb);

        address[] memory jurors = new address[](2);
        jurors[0] = a;
        jurors[1] = b;

        vm.roll(block.number + 8);
        oracle.settle(roundId, jurors);

        (, , uint8 winningChoice, bool settled, , , uint32 votesA, uint32 votesB, , , ,) = oracle.rounds(roundId);
        assertTrue(settled);
        assertEq(winningChoice, oracle.OUTCOME_TIE());
        assertEq(votesA, 1);
        assertEq(votesB, 1);
        assertEq(a.balance, STAKE);
        assertEq(b.balance, STAKE);

        // Tie with 1 non-revealer: revealers get stake + half of slashed non-revealer
        uint256 roundId2 = oracle.openRound(Q_HASH, 8, 8, STAKE);
        address c = address(0xC3);
        address d = address(0xC4);
        address nr = address(0xC5);
        bytes32 sc = _commitAs(roundId2, c, 0);
        bytes32 sd = _commitAs(roundId2, d, 1);
        _commitAs(roundId2, nr, 0);

        vm.roll(block.number + 9);
        vm.prank(c);
        oracle.reveal(roundId2, 0, sc);
        vm.prank(d);
        oracle.reveal(roundId2, 1, sd);

        address[] memory jurors2 = new address[](3);
        jurors2[0] = c;
        jurors2[1] = d;
        jurors2[2] = nr;

        vm.roll(block.number + 8);
        oracle.settle(roundId2, jurors2);

        assertEq(c.balance, STAKE + STAKE / 2);
        assertEq(d.balance, STAKE + STAKE / 2);
        assertEq(nr.balance, 0);
    }

    /// @notice 7. Reverting receiver contract cannot DoS settle(); EOA paid and contract pulls via claim().
    function test_MaliciousReceiverDoSImmuneAndPullClaim() public {
        uint256 roundId = _openDefaultRound();
        RevertingReceiver bad = new RevertingReceiver();
        address good = address(0xD1);
        address troll = address(0xD2);

        bytes32 badSalt = _saltFor(roundId, address(bad));
        bytes32 badCommit = oracle.computeCommitment(roundId, address(bad), 0, badSalt);
        bad.commitTo{value: STAKE}(oracle, roundId, badCommit);

        bytes32 goodSalt = _commitAs(roundId, good, 0);
        bytes32 trollSalt = _commitAs(roundId, troll, 1);

        vm.roll(block.number + 9);
        bad.revealTo(oracle, roundId, 0, badSalt);
        vm.prank(good);
        oracle.reveal(roundId, 0, goodSalt);
        vm.prank(troll);
        oracle.reveal(roundId, 1, trollSalt);

        address[] memory jurors = new address[](3);
        jurors[0] = address(bad);
        jurors[1] = good;
        jurors[2] = troll;

        vm.roll(block.number + 8);
        oracle.settle(roundId, jurors);

        uint256 expected = STAKE + STAKE / 2;
        assertEq(good.balance, expected, "honest EOA must still be paid");
        assertEq(troll.balance, 0, "troll must be slashed");
        assertEq(oracle.pendingWithdrawals(roundId, address(bad)), expected, "failed push queued for pull");
        assertEq(address(bad).balance, 0);

        // Once receiver stops reverting, it can safely pull via claim().
        bad.setReject(false);
        bad.claimFrom(oracle, roundId);
        assertEq(address(bad).balance, expected);
        assertEq(oracle.pendingWithdrawals(roundId, address(bad)), 0);
    }

    function _deriveSalt(uint256 pk, uint256 roundId, address juror) internal view returns (bytes32) {
        bytes32 digest = oracle.revealSaltDigest(roundId, juror);
        (uint8 v, bytes32 rSig, bytes32 sSig) = vm.sign(pk, digest);
        return keccak256(abi.encodePacked(rSig, sSig, v));
    }

    /// @notice 8. Deterministic EIP-712 salt produces identical commit/reveal and differs per round.
    function test_DeterministicEip712SaltConsistency() public {
        uint256 pk = 0xBEEF;
        address juror = vm.addr(pk);

        uint256 r1 = oracle.openRound(Q_HASH, 8, 8, STAKE);
        uint256 r2 = oracle.openRound(Q_HASH, 8, 8, STAKE);

        bytes32 salt1a = _deriveSalt(pk, r1, juror);
        // Simulate browser refresh / wiped localStorage: re-derive from chain & wallet signature.
        bytes32 salt1b = _deriveSalt(pk, r1, juror);
        assertEq(salt1a, salt1b, "same (roundId, juror) must reproduce exact salt");

        // Different roundId must produce a distinct salt.
        bytes32 salt2 = _deriveSalt(pk, r2, juror);
        assertTrue(salt1a != salt2, "different roundId must yield different salt");

        bytes32 commitment = oracle.computeCommitment(r1, juror, 0, salt1a);
        vm.deal(juror, STAKE);
        vm.prank(juror);
        oracle.commit{value: STAKE}(r1, commitment);

        vm.roll(block.number + 9);
        vm.prank(juror);
        oracle.reveal(r1, 0, salt1b);

        (, , , , bool revealed, ,) = oracle.commits(r1, juror);
        assertTrue(revealed);
    }

    /// @notice 9. Standard 10-bot demo round: 7 honest vs 3 trolls at 0.01 MON each.
    function test_StandardDemoRound_7Honest3Trolls() public {
        uint256 roundId = _openDefaultRound();
        address[] memory jurors = new address[](10);

        for (uint256 i = 0; i < 10; ++i) {
            jurors[i] = address(uint160(0x2000 + i));
            uint8 choice = i < 7 ? 0 : 1;
            _commitAs(roundId, jurors[i], choice);
        }

        vm.roll(block.number + 9);
        for (uint256 i = 0; i < 10; ++i) {
            uint8 choice = i < 7 ? 0 : 1;
            vm.prank(jurors[i]);
            oracle.reveal(roundId, choice, _saltFor(roundId, jurors[i]));
        }

        vm.roll(block.number + 8);
        oracle.settle(roundId, jurors);

        uint256 expectedPerWinner = STAKE + (uint256(STAKE) * 3) / 7;
        uint256 expectedDust = (uint256(STAKE) * 3) % 7;
        assertEq(expectedDust, 5, "0.03 ether mod 7 must be 5 wei");
        assertEq(oracle.roundDust(roundId), expectedDust);

        for (uint256 i = 0; i < 7; ++i) {
            assertEq(jurors[i].balance, expectedPerWinner);
        }
        for (uint256 i = 7; i < 10; ++i) {
            assertEq(jurors[i].balance, 0);
        }
    }
}
