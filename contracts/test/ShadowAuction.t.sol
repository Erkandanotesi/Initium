// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {ShadowAuction} from "../src/ShadowAuction.sol";

contract ShadowAuctionTest is Test {
    ShadowAuction internal auction;

    address internal seller = makeAddr("seller");
    address internal relayer = makeAddr("relayer");
    address internal cleanAlice = makeAddr("cleanAlice");
    address internal cleanBob = makeAddr("cleanBob");
    address internal cleanCarol = makeAddr("cleanCarol");

    uint256 internal eph1Pk = 0xA11CE;
    uint256 internal eph2Pk = 0xB0B;
    uint256 internal eph3Pk = 0xCA201;
    uint256 internal eph4Pk = 0xDA7E;
    uint256 internal attackerPk = 0xBAD;

    address internal eph1;
    address internal eph2;
    address internal eph3;
    address internal eph4;
    address internal attacker;

    bytes32 internal itemHash = keccak256("genesis-art-01");

    function setUp() public {
        vm.chainId(10143);
        auction = new ShadowAuction();

        eph1 = vm.addr(eph1Pk);
        eph2 = vm.addr(eph2Pk);
        eph3 = vm.addr(eph3Pk);
        eph4 = vm.addr(eph4Pk);
        attacker = vm.addr(attackerPk);

        vm.deal(relayer, 100 ether);
        vm.deal(address(this), 100 ether);
    }

    // -------------------------------------------------------------------------
    // EIP-712 Signing Helpers
    // -------------------------------------------------------------------------
    function _signDigest(uint256 pk, bytes32 structHash) internal view returns (bytes memory) {
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", auction.domainSeparator(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function _signBid(uint256 pk, uint256 auctionId, uint256 amount, bytes32 tag, uint256 nonce)
        internal
        view
        returns (bytes memory)
    {
        return _signDigest(pk, keccak256(abi.encode(auction.PLACE_BID_TYPEHASH(), auctionId, amount, tag, nonce)));
    }

    function _signClaim(uint256 pk, uint256 auctionId, address eph, address recipient, uint256 nonce)
        internal
        view
        returns (bytes memory)
    {
        return _signDigest(
            pk, keccak256(abi.encode(auction.CLAIM_WIN_TYPEHASH(), auctionId, eph, recipient, nonce))
        );
    }

    function _signWithdraw(
        uint256 pk,
        uint256 auctionId,
        address eph,
        address recipient,
        uint256 amount,
        uint256 nonce
    ) internal view returns (bytes memory) {
        return _signDigest(
            pk, keccak256(abi.encode(auction.WITHDRAW_ANON_TYPEHASH(), auctionId, eph, recipient, amount, nonce))
        );
    }

    function _signCreateSyn(
        uint256 pk,
        uint256 auctionId,
        address eph,
        uint128 creatorAmt,
        uint128 neededAmt,
        uint256 nonce
    ) internal view returns (bytes memory) {
        return _signDigest(
            pk,
            keccak256(
                abi.encode(auction.CREATE_SYNDICATE_TYPEHASH(), auctionId, eph, creatorAmt, neededAmt, nonce)
            )
        );
    }

    function _signJoinSyn(uint256 pk, uint256 synId, address eph, uint256 nonce)
        internal
        view
        returns (bytes memory)
    {
        return _signDigest(pk, keccak256(abi.encode(auction.JOIN_SYNDICATE_TYPEHASH(), synId, eph, nonce)));
    }

    function _signTopUpSyn(uint256 pk, uint256 synId, address eph, uint128 addAmt, uint256 nonce)
        internal
        view
        returns (bytes memory)
    {
        return _signDigest(
            pk, keccak256(abi.encode(auction.TOP_UP_SYNDICATE_TYPEHASH(), synId, eph, addAmt, nonce))
        );
    }

    function _signSynBid(uint256 pk, uint256 synId, uint256 bidAmt, address eph, uint256 nonce)
        internal
        view
        returns (bytes memory)
    {
        return _signDigest(
            pk, keccak256(abi.encode(auction.PLACE_SYNDICATE_BID_TYPEHASH(), synId, bidAmt, eph, nonce))
        );
    }

    function _signRevealSyn(
        uint256 pk,
        uint256 synId,
        address eph,
        address revealAddr,
        string memory note,
        uint256 nonce
    ) internal view returns (bytes memory) {
        return _signDigest(
            pk,
            keccak256(
                abi.encode(
                    auction.REVEAL_SYNDICATE_TYPEHASH(), synId, eph, revealAddr, keccak256(bytes(note)), nonce
                )
            )
        );
    }

    function _signWithdrawSyn(uint256 pk, uint256 synId, address eph, address recipient, uint256 nonce)
        internal
        view
        returns (bytes memory)
    {
        return _signDigest(
            pk, keccak256(abi.encode(auction.WITHDRAW_SYNDICATE_TYPEHASH(), synId, eph, recipient, nonce))
        );
    }

    function _createDefaultAuction(bool allowSyn) internal returns (uint256 id) {
        vm.prank(seller);
        id = auction.createAuction(itemHash, 0.1 ether, 0.05 ether, 60, 10, allowSyn);
    }

    function _fund(uint256 auctionId, address eph, uint256 amount) internal returns (bytes32 tag) {
        tag = auction.computeBidderTag(auctionId, eph);
        auction.depositForTag{value: amount}(tag);
    }

    function _assertConservation(uint256 auctionId, uint256[] memory synIds, bytes32[] memory tags) internal view {
        uint256 sumAnon = 0;
        for (uint256 i = 0; i < tags.length; i++) {
            sumAnon += auction.anonymousBalances(tags[i]);
        }

        ShadowAuction.Auction memory a = auction.getAuction(auctionId);
        uint256 unclaimedHighest = 0;
        if (!a.claimed && a.highestBid > 0 && auction.syndicateIdByTag(a.highestBidderTag) == 0) {
            unclaimedHighest = a.highestBid;
        }

        uint256 sumSynPools = 0;
        for (uint256 i = 0; i < synIds.length; i++) {
            ShadowAuction.Syndicate memory s = auction.getSyndicate(synIds[i]);
            sumSynPools += s.totalPool;
        }

        assertEq(sumAnon + unclaimedHighest + sumSynPools, address(auction).balance, "value conservation broken");
    }

    // -------------------------------------------------------------------------
    // 1. Value conservation fuzz invariant
    // -------------------------------------------------------------------------
    function testFuzz_ValueConservation(uint96 extra1, uint96 extra2, uint96 extra3) public {
        uint256 d1 = bound(extra1, 0.25 ether, 2 ether);
        uint256 d2 = bound(extra2, 0.25 ether, 2 ether);
        uint256 d3 = bound(extra3, 0.25 ether, 2 ether);

        uint256 id = _createDefaultAuction(true);
        bytes32 t1 = _fund(id, eph1, d1);
        bytes32 t2 = _fund(id, eph2, d2);
        bytes32 t3 = _fund(id, eph3, d3);
        bytes32 t4 = _fund(id, eph4, 0.3 ether);

        bytes32[] memory tags = new bytes32[](4);
        tags[0] = t1;
        tags[1] = t2;
        tags[2] = t3;
        tags[3] = t4;
        uint256[] memory synIds = new uint256[](1);

        // Single bid by eph1
        vm.prank(relayer);
        auction.placeBid(id, 0.1 ether, t1, eph1, 0, _signBid(eph1Pk, id, 0.1 ether, t1, 0));
        _assertConservation(id, new uint256[](0), tags);

        // Outbid by eph2
        vm.prank(relayer);
        auction.placeBid(id, 0.15 ether, t2, eph2, 0, _signBid(eph2Pk, id, 0.15 ether, t2, 0));
        _assertConservation(id, new uint256[](0), tags);

        // Syndicate create + join + topUp + bid
        vm.prank(relayer);
        uint256 synId = auction.createSyndicateListing(
            id, eph3, 0.2 ether, 0.2 ether, 0, _signCreateSyn(eph3Pk, id, eph3, 0.2 ether, 0.2 ether, 0)
        );
        synIds[0] = synId;
        _assertConservation(id, synIds, tags);

        vm.prank(relayer);
        auction.joinSyndicate(synId, eph4, 0, _signJoinSyn(eph4Pk, synId, eph4, 0));
        _assertConservation(id, synIds, tags);

        vm.prank(relayer);
        auction.topUpSyndicate(synId, eph4, 0.05 ether, 1, _signTopUpSyn(eph4Pk, synId, eph4, 0.05 ether, 1));
        _assertConservation(id, synIds, tags);

        vm.prank(relayer);
        auction.placeSyndicateBid(synId, 0.35 ether, eph3, 1, _signSynBid(eph3Pk, synId, 0.35 ether, eph3, 1));
        _assertConservation(id, synIds, tags);

        // End auction -> both reveal & settle surplus
        vm.warp(block.timestamp + 61);
        vm.prank(relayer);
        auction.revealAndClaimSyndicateWin(
            synId, eph3, cleanAlice, "tg:@alice", 2, _signRevealSyn(eph3Pk, synId, eph3, cleanAlice, "tg:@alice", 2)
        );
        _assertConservation(id, synIds, tags);

        vm.prank(relayer);
        auction.revealAndClaimSyndicateWin(
            synId, eph4, cleanBob, "tg:@bob", 2, _signRevealSyn(eph4Pk, synId, eph4, cleanBob, "tg:@bob", 2)
        );
        _assertConservation(id, synIds, tags);
    }

    // -------------------------------------------------------------------------
    // 2. Invalid ephemeral signature rejected
    // -------------------------------------------------------------------------
    function test_RevertOnInvalidEphemeralSignature() public {
        uint256 id = _createDefaultAuction(true);
        bytes32 t1 = _fund(id, eph1, 1 ether);
        bytes memory badSig = _signBid(attackerPk, id, 0.1 ether, t1, 0);

        vm.prank(relayer);
        vm.expectRevert(ShadowAuction.InvalidSignature.selector);
        auction.placeBid(id, 0.1 ether, t1, eph1, 0, badSig);
    }

    // -------------------------------------------------------------------------
    // 3. Replay / old nonce rejected
    // -------------------------------------------------------------------------
    function test_RevertOnReplayOldNonce() public {
        uint256 id = _createDefaultAuction(true);
        bytes32 t1 = _fund(id, eph1, 1 ether);
        bytes memory sig0 = _signBid(eph1Pk, id, 0.1 ether, t1, 0);

        vm.prank(relayer);
        auction.placeBid(id, 0.1 ether, t1, eph1, 0, sig0);

        vm.prank(relayer);
        vm.expectRevert(ShadowAuction.BadNonce.selector);
        auction.placeBid(id, 0.1 ether, t1, eph1, 0, sig0);
    }

    // -------------------------------------------------------------------------
    // 4. Below minIncrement rejected
    // -------------------------------------------------------------------------
    function test_RevertBelowMinIncrement() public {
        uint256 id = _createDefaultAuction(true);
        bytes32 t1 = _fund(id, eph1, 1 ether);
        bytes32 t2 = _fund(id, eph2, 1 ether);

        vm.prank(relayer);
        auction.placeBid(id, 0.1 ether, t1, eph1, 0, _signBid(eph1Pk, id, 0.1 ether, t1, 0));

        bytes memory lowSig = _signBid(eph2Pk, id, 0.14 ether, t2, 0);
        vm.prank(relayer);
        vm.expectRevert(ShadowAuction.BidTooLow.selector);
        auction.placeBid(id, 0.14 ether, t2, eph2, 0, lowSig);
    }

    // -------------------------------------------------------------------------
    // 5. Single atomic outbid refund
    // -------------------------------------------------------------------------
    function test_SingleAtomicOutbidRefund() public {
        uint256 id = _createDefaultAuction(true);
        bytes32 t1 = _fund(id, eph1, 0.5 ether);
        bytes32 t2 = _fund(id, eph2, 0.5 ether);

        vm.prank(relayer);
        auction.placeBid(id, 0.2 ether, t1, eph1, 0, _signBid(eph1Pk, id, 0.2 ether, t1, 0));
        assertEq(auction.anonymousBalances(t1), 0.3 ether);

        vm.prank(relayer);
        auction.placeBid(id, 0.25 ether, t2, eph2, 0, _signBid(eph2Pk, id, 0.25 ether, t2, 0));
        assertEq(auction.anonymousBalances(t1), 0.5 ether);
        assertEq(auction.anonymousBalances(t2), 0.25 ether);
    }

    // -------------------------------------------------------------------------
    // 6. Anti-sniping extends endTime
    // -------------------------------------------------------------------------
    function test_AntiSnipingExtendsEndTime() public {
        uint256 id = _createDefaultAuction(true);
        bytes32 t1 = _fund(id, eph1, 1 ether);
        uint64 initialEnd = auction.getAuction(id).endTime;

        vm.warp(initialEnd - 5);
        vm.prank(relayer);
        auction.placeBid(id, 0.15 ether, t1, eph1, 0, _signBid(eph1Pk, id, 0.15 ether, t1, 0));

        assertEq(auction.getAuction(id).endTime, initialEnd + 10);
    }

    // -------------------------------------------------------------------------
    // 7. Single winner claimWin (early/unauthorized rejected + seller payout)
    // -------------------------------------------------------------------------
    function test_SingleWinnerClaimWinAndRejectEarlyOrUnauthorized() public {
        uint256 id = _createDefaultAuction(false);
        bytes32 t1 = _fund(id, eph1, 0.5 ether);
        _fund(id, eph2, 0.5 ether);

        vm.prank(relayer);
        auction.placeBid(id, 0.3 ether, t1, eph1, 0, _signBid(eph1Pk, id, 0.3 ether, t1, 0));

        // Early claim rejected
        bytes memory earlySig = _signClaim(eph1Pk, id, eph1, cleanAlice, 1);
        vm.prank(relayer);
        vm.expectRevert(ShadowAuction.AuctionNotEnded.selector);
        auction.claimWin(id, eph1, cleanAlice, 1, earlySig);

        vm.warp(block.timestamp + 61);

        // Unauthorized claim rejected
        bytes memory unauthSig = _signClaim(eph2Pk, id, eph2, cleanBob, 0);
        vm.prank(relayer);
        vm.expectRevert(ShadowAuction.NotWinner.selector);
        auction.claimWin(id, eph2, cleanBob, 0, unauthSig);

        uint256 sellerBefore = seller.balance;
        vm.prank(relayer);
        auction.claimWin(id, eph1, cleanAlice, 1, _signClaim(eph1Pk, id, eph1, cleanAlice, 1));

        assertEq(seller.balance - sellerBefore, 0.3 ether);
        assertTrue(auction.getAuction(id).claimed);
    }

    // -------------------------------------------------------------------------
    // 8. Single loser withdrawAnonymous to clean address
    // -------------------------------------------------------------------------
    function test_SingleLoserWithdrawAnonymousToCleanAddress() public {
        uint256 id = _createDefaultAuction(false);
        bytes32 t1 = _fund(id, eph1, 0.4 ether);
        bytes32 t2 = _fund(id, eph2, 0.4 ether);

        vm.prank(relayer);
        auction.placeBid(id, 0.15 ether, t1, eph1, 0, _signBid(eph1Pk, id, 0.15 ether, t1, 0));
        vm.prank(relayer);
        auction.placeBid(id, 0.2 ether, t2, eph2, 0, _signBid(eph2Pk, id, 0.2 ether, t2, 0));

        uint256 aliceBefore = cleanAlice.balance;
        vm.prank(relayer);
        auction.withdrawAnonymous(id, eph1, cleanAlice, 0.4 ether, 1, _signWithdraw(eph1Pk, id, eph1, cleanAlice, 0.4 ether, 1));

        assertEq(cleanAlice.balance - aliceBefore, 0.4 ether);
        assertEq(auction.anonymousBalances(t1), 0);
    }

    // -------------------------------------------------------------------------
    // 9. Syndicate flow & allowSyndicate=false rejection
    // -------------------------------------------------------------------------
    function test_SyndicateFlowAndAllowSyndicateFalseRejection() public {
        uint256 disabledId = _createDefaultAuction(false);
        _fund(disabledId, eph1, 0.5 ether);

        bytes memory disabledSig = _signCreateSyn(eph1Pk, disabledId, eph1, 0.2 ether, 0.2 ether, 0);
        vm.prank(relayer);
        vm.expectRevert(ShadowAuction.SyndicateNotAllowed.selector);
        auction.createSyndicateListing(disabledId, eph1, 0.2 ether, 0.2 ether, 0, disabledSig);

        uint256 id = _createDefaultAuction(true);
        _fund(id, eph1, 0.25 ether);
        _fund(id, eph2, 0.25 ether);
        bytes32 t3 = _fund(id, eph3, 1 ether);

        vm.prank(relayer);
        uint256 synId = auction.createSyndicateListing(
            id, eph1, 0.2 ether, 0.25 ether, 0, _signCreateSyn(eph1Pk, id, eph1, 0.2 ether, 0.25 ether, 0)
        );

        vm.prank(relayer);
        auction.joinSyndicate(synId, eph2, 0, _signJoinSyn(eph2Pk, synId, eph2, 0));

        ShadowAuction.Syndicate memory s = auction.getSyndicate(synId);
        assertTrue(s.active);
        assertEq(s.totalPool, 0.45 ether);

        // Place joint bid
        vm.prank(relayer);
        auction.placeSyndicateBid(synId, 0.4 ether, eph1, 1, _signSynBid(eph1Pk, synId, 0.4 ether, eph1, 1));
        assertEq(auction.activeBidBySyndicate(synId), 0.4 ether);
        assertEq(auction.getAuction(id).highestBidderTag, s.syndicateTag);

        // Single bidder outbids syndicate -> syndicate pool remains intact and unlocked
        vm.prank(relayer);
        auction.placeBid(id, 0.5 ether, t3, eph3, 0, _signBid(eph3Pk, id, 0.5 ether, t3, 0));

        assertEq(auction.activeBidBySyndicate(synId), 0);
        assertEq(auction.getSyndicate(synId).totalPool, 0.45 ether);
    }

    // -------------------------------------------------------------------------
    // 10. Winning syndicate mutual reveal vs losing syndicate anonymous withdraw
    // -------------------------------------------------------------------------
    function test_SyndicateWinMutualRevealVsLoseAnonymousWithdraw() public {
        // --- Winning Syndicate ---
        uint256 winId = _createDefaultAuction(true);
        _fund(winId, eph1, 0.25 ether);
        _fund(winId, eph2, 0.25 ether);

        vm.prank(relayer);
        uint256 winSynId = auction.createSyndicateListing(
            winId, eph1, 0.25 ether, 0.25 ether, 0, _signCreateSyn(eph1Pk, winId, eph1, 0.25 ether, 0.25 ether, 0)
        );
        vm.prank(relayer);
        auction.joinSyndicate(winSynId, eph2, 0, _signJoinSyn(eph2Pk, winSynId, eph2, 0));
        vm.prank(relayer);
        auction.placeSyndicateBid(winSynId, 0.4 ether, eph1, 1, _signSynBid(eph1Pk, winSynId, 0.4 ether, eph1, 1));

        vm.warp(block.timestamp + 61);

        uint256 sellerBefore = seller.balance;
        uint256 aliceBefore = cleanAlice.balance;
        uint256 bobBefore = cleanBob.balance;

        vm.prank(relayer);
        auction.revealAndClaimSyndicateWin(
            winSynId, eph1, cleanAlice, "email:alice@example", 2,
            _signRevealSyn(eph1Pk, winSynId, eph1, cleanAlice, "email:alice@example", 2)
        );
        vm.prank(relayer);
        auction.revealAndClaimSyndicateWin(
            winSynId, eph2, cleanBob, "email:bob@example", 1,
            _signRevealSyn(eph2Pk, winSynId, eph2, cleanBob, "email:bob@example", 1)
        );

        assertEq(seller.balance - sellerBefore, 0.4 ether);
        assertEq(cleanAlice.balance - aliceBefore, 0.05 ether);
        assertEq(cleanBob.balance - bobBefore, 0.05 ether);

        ShadowAuction.Syndicate memory ws = auction.getSyndicate(winSynId);
        assertTrue(ws.creatorRevealed && ws.partnerRevealed);
        assertEq(ws.creatorRevealAddr, cleanAlice);
        assertEq(ws.partnerRevealAddr, cleanBob);
        assertEq(ws.creatorContactNote, "email:alice@example");
        assertEq(ws.partnerContactNote, "email:bob@example");

        // --- Losing Syndicate ---
        uint256 loseId = _createDefaultAuction(true);
        _fund(loseId, eph3, 0.2 ether);
        _fund(loseId, eph4, 0.25 ether);
        bytes32 winnerTag = _fund(loseId, eph1, 1 ether);

        vm.prank(relayer);
        uint256 loseSynId = auction.createSyndicateListing(
            loseId, eph3, 0.2 ether, 0.25 ether, 0, _signCreateSyn(eph3Pk, loseId, eph3, 0.2 ether, 0.25 ether, 0)
        );
        vm.prank(relayer);
        auction.joinSyndicate(loseSynId, eph4, 0, _signJoinSyn(eph4Pk, loseSynId, eph4, 0));
        vm.prank(relayer);
        auction.placeSyndicateBid(loseSynId, 0.4 ether, eph3, 1, _signSynBid(eph3Pk, loseSynId, 0.4 ether, eph3, 1));
        vm.prank(relayer);
        auction.placeBid(loseId, 0.6 ether, winnerTag, eph1, 0, _signBid(eph1Pk, loseId, 0.6 ether, winnerTag, 0));

        vm.warp(block.timestamp + 61);

        uint256 carolBefore = cleanCarol.balance;
        uint256 bobBefore2 = cleanBob.balance;

        vm.prank(relayer);
        auction.withdrawSyndicateShare(
            loseSynId, eph3, cleanCarol, 2, _signWithdrawSyn(eph3Pk, loseSynId, eph3, cleanCarol, 2)
        );
        vm.prank(relayer);
        auction.withdrawSyndicateShare(
            loseSynId, eph4, cleanBob, 1, _signWithdrawSyn(eph4Pk, loseSynId, eph4, cleanBob, 1)
        );

        assertEq(cleanCarol.balance - carolBefore, 0.2 ether);
        assertEq(cleanBob.balance - bobBefore2, 0.25 ether);

        ShadowAuction.Syndicate memory ls = auction.getSyndicate(loseSynId);
        assertEq(ls.creatorRevealAddr, address(0));
        assertEq(ls.partnerRevealAddr, address(0));
        assertEq(ls.totalPool, 0);
    }
}
