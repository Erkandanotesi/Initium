// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title Initium ShadowAuction
/// @notice Transparent live pricing, anonymous ephemeral-key bidders, and anonymous co-bidding syndicates on Monad.
/// @dev Honest v1 boundary: privacy relies on ephemeral keypairs + fixed-denomination pool + relayer submission.
///      All signature checks are isolated in `_verifyAuth` to prepare for v2 PQ (e.g. SLH-DSA) migration.
contract ShadowAuction {
    // -------------------------------------------------------------------------
    // Errors
    // -------------------------------------------------------------------------
    error ZeroAddress();
    error ZeroAmount();
    error InvalidAuction();
    error InvalidSyndicate();
    error AuctionEnded();
    error AuctionNotEnded();
    error AlreadyClaimed();
    error BidTooLow();
    error InsufficientAnonymousBalance();
    error BadBidderTag();
    error BadNonce();
    error InvalidSignature();
    error NotWinner();
    error SyndicateNotAllowed();
    error SyndicateNotOpen();
    error SyndicateNotActive();
    error SyndicateAlreadyJoined();
    error CannotJoinOwnSyndicate();
    error NotSyndicateMember();
    error AlreadyRevealed();
    error AlreadyWithdrawn();
    error CannotWithdrawLeadingOrWon();
    error ExceedsSyndicatePool();
    error TransferFailed();
    error Reentrancy();
    error InvalidParams();

    // -------------------------------------------------------------------------
    // Structs (MIP-8 adjacent storage layout)
    // -------------------------------------------------------------------------
    struct Auction {
        address seller;             // slot 0 (20B)
        uint64 startTime;           // slot 0 (8B)
        uint32 antiSnipeWindow;     // slot 0 (4B) -> 32B
        uint64 endTime;             // slot 1 (8B)
        bool claimed;               // slot 1 (1B)
        bool allowSyndicate;        // slot 1 (1B) -> same slot 1
        uint128 startPrice;         // slot 2 (16B)
        uint128 minIncrement;       // slot 2 (16B) -> 32B
        uint256 highestBid;         // slot 3
        bytes32 highestBidderTag;   // slot 4 (single bidderTag OR syndicateTag)
        bytes32 itemHash;           // slot 5
    }

    struct Syndicate {
        uint256 auctionId;
        bytes32 creatorTag;
        bytes32 partnerTag;
        bytes32 syndicateTag;
        uint128 creatorAmount;
        uint128 neededAmount;
        uint128 partnerAmount;
        uint128 totalPool;
        bool active;
        bool creatorRevealed;
        bool partnerRevealed;
        bool creatorWithdrawn;
        bool partnerWithdrawn;
        address creatorRevealAddr;
        address partnerRevealAddr;
        string creatorContactNote;
        string partnerContactNote;
    }

    // -------------------------------------------------------------------------
    // EIP-712 Constants
    // -------------------------------------------------------------------------
    bytes32 private constant _EIP712_DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant _NAME_HASH = keccak256("InitiumShadowAuction");
    bytes32 private constant _VERSION_HASH = keccak256("1");

    bytes32 public constant PLACE_BID_TYPEHASH = keccak256(
        "PlaceBid(uint256 auctionId,uint256 bidAmount,bytes32 bidderTag,uint256 nonce)"
    );
    bytes32 public constant CLAIM_WIN_TYPEHASH = keccak256(
        "ClaimWin(uint256 auctionId,address ephemeralAddr,address recipient,uint256 nonce)"
    );
    bytes32 public constant WITHDRAW_ANON_TYPEHASH = keccak256(
        "WithdrawAnonymous(uint256 auctionId,address ephemeralAddr,address recipient,uint256 amount,uint256 nonce)"
    );
    bytes32 public constant CREATE_SYNDICATE_TYPEHASH = keccak256(
        "CreateSyndicateListing(uint256 auctionId,address creatorEph,uint128 creatorAmount,uint128 neededAmount,uint256 nonce)"
    );
    bytes32 public constant JOIN_SYNDICATE_TYPEHASH = keccak256(
        "JoinSyndicate(uint256 syndicateId,address partnerEph,uint256 nonce)"
    );
    bytes32 public constant TOP_UP_SYNDICATE_TYPEHASH = keccak256(
        "TopUpSyndicate(uint256 syndicateId,address signerEph,uint128 addAmount,uint256 nonce)"
    );
    bytes32 public constant PLACE_SYNDICATE_BID_TYPEHASH = keccak256(
        "PlaceSyndicateBid(uint256 syndicateId,uint256 bidAmount,address signerEph,uint256 nonce)"
    );
    bytes32 public constant REVEAL_SYNDICATE_TYPEHASH = keccak256(
        "RevealAndClaimSyndicateWin(uint256 syndicateId,address signerEph,address revealAddr,string contactNote,uint256 nonce)"
    );
    bytes32 public constant WITHDRAW_SYNDICATE_TYPEHASH = keccak256(
        "WithdrawSyndicateShare(uint256 syndicateId,address signerEph,address recipient,uint256 nonce)"
    );

    uint256 private constant _HALF_SECP256K1_N =
        0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0;

    // -------------------------------------------------------------------------
    // OCC-Isolated State
    // -------------------------------------------------------------------------
    uint256 public nextAuctionId = 1;
    uint256 public nextSyndicateId = 1;
    uint256 private _locked = 1;

    mapping(uint256 => Auction) public auctions;
    mapping(uint256 => Syndicate) public syndicates;
    mapping(bytes32 => uint256) public anonymousBalances;
    mapping(bytes32 => uint256) public tagNonces;
    mapping(bytes32 => uint256) public syndicateIdByTag;
    mapping(uint256 => uint256) public activeBidBySyndicate;
    mapping(uint256 => uint128) public creatorWinSurplus;
    mapping(uint256 => uint128) public partnerWinSurplus;

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------
    event AuctionCreated(
        uint256 indexed auctionId,
        address indexed seller,
        uint128 startPrice,
        uint128 minIncrement,
        uint64 endTime,
        bool allowSyndicate,
        bytes32 itemHash
    );
    /// @dev Intentionally omits msg.sender to avoid leaking funding wallets in event logs.
    event PoolDeposited(bytes32 indexed bidderTag, uint256 amount);
    event BidPlaced(
        uint256 indexed auctionId,
        uint256 bidAmount,
        bytes32 indexed bidderTag,
        bool isSyndicate,
        uint64 newEndTime,
        bool extended
    );
    event AuctionClaimed(
        uint256 indexed auctionId,
        bytes32 indexed winnerTag,
        address indexed recipient,
        uint256 amount
    );
    event AnonymousWithdrawn(
        uint256 indexed auctionId,
        bytes32 indexed bidderTag,
        address indexed recipient,
        uint256 amount
    );
    event SyndicateListed(
        uint256 indexed auctionId,
        uint256 indexed syndicateId,
        bytes32 indexed creatorTag,
        uint128 creatorAmount,
        uint128 neededAmount
    );
    event SyndicateJoined(
        uint256 indexed auctionId,
        uint256 indexed syndicateId,
        bytes32 indexed syndicateTag,
        bytes32 partnerTag,
        uint128 totalPool
    );
    event SyndicateToppedUp(
        uint256 indexed syndicateId,
        bytes32 indexed memberTag,
        uint128 addAmount,
        uint128 newTotalPool
    );
    event SyndicateRevealed(
        uint256 indexed auctionId,
        uint256 indexed syndicateId,
        bytes32 indexed memberTag,
        address revealAddr,
        string contactNote,
        uint16 shareBps
    );
    event SyndicateWithdrawn(
        uint256 indexed syndicateId,
        bytes32 indexed memberTag,
        address indexed recipient,
        uint128 amount
    );

    // -------------------------------------------------------------------------
    // Modifiers
    // -------------------------------------------------------------------------
    modifier nonReentrant() {
        if (_locked != 1) revert Reentrancy();
        _locked = 2;
        _;
        _locked = 1;
    }

    // -------------------------------------------------------------------------
    // Views & Helpers
    // -------------------------------------------------------------------------
    function domainSeparator() public view returns (bytes32) {
        return keccak256(
            abi.encode(_EIP712_DOMAIN_TYPEHASH, _NAME_HASH, _VERSION_HASH, block.chainid, address(this))
        );
    }

    function computeBidderTag(uint256 auctionId, address ephemeralAddr) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(auctionId, ephemeralAddr));
    }

    function computeSyndicateTag(
        uint256 auctionId,
        uint256 syndicateId,
        bytes32 creatorTag,
        bytes32 partnerTag
    ) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(auctionId, syndicateId, creatorTag, partnerTag));
    }

    function getAuction(uint256 auctionId) external view returns (Auction memory) {
        return auctions[auctionId];
    }

    function getSyndicate(uint256 syndicateId) external view returns (Syndicate memory) {
        return syndicates[syndicateId];
    }

    /// @dev Isolated auth verifier so v2 can swap ECDSA for PQ schemes (e.g. SLH-DSA) in one place.
    function _verifyAuth(bytes32 digest, address expectedSigner, bytes calldata sig) internal pure returns (bool) {
        if (expectedSigner == address(0) || sig.length != 65) return false;
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        if (uint256(s) > _HALF_SECP256K1_N) return false;
        if (v < 27) v += 27;
        if (v != 27 && v != 28) return false;
        return ecrecover(digest, v, r, s) == expectedSigner;
    }

    function _toTypedDigest(bytes32 structHash) internal view returns (bytes32) {
        return keccak256(abi.encodePacked("\x19\x01", domainSeparator(), structHash));
    }

    function _sendMON(address to, uint256 amount) internal {
        (bool ok, ) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    function _checkMinBid(Auction storage a, uint256 bidAmount) internal view {
        if (a.highestBid == 0) {
            if (bidAmount < a.startPrice) revert BidTooLow();
        } else {
            if (bidAmount < a.highestBid + a.minIncrement) revert BidTooLow();
        }
    }

    function _releasePreviousLeader(bytes32 prevTag, uint256 prevBid) internal {
        if (prevBid == 0) return;
        uint256 prevSynId = syndicateIdByTag[prevTag];
        if (prevSynId != 0) {
            activeBidBySyndicate[prevSynId] = 0;
        } else {
            anonymousBalances[prevTag] += prevBid;
        }
    }

    function _applyAntiSnipe(Auction storage a) internal returns (bool extended) {
        if (a.antiSnipeWindow > 0 && a.endTime - block.timestamp <= a.antiSnipeWindow) {
            a.endTime += a.antiSnipeWindow;
            return true;
        }
        return false;
    }

    // -------------------------------------------------------------------------
    // Single-Bidder Auction Functions
    // -------------------------------------------------------------------------
    function createAuction(
        bytes32 itemHash,
        uint128 startPrice,
        uint128 minIncrement,
        uint64 durationSec,
        uint32 antiSnipeWindow,
        bool allowSyndicate
    ) external returns (uint256 auctionId) {
        if (startPrice == 0 || minIncrement == 0 || durationSec == 0) revert InvalidParams();

        auctionId = nextAuctionId++;
        uint64 startTime = uint64(block.timestamp);
        uint64 endTime = startTime + durationSec;

        auctions[auctionId] = Auction({
            seller: msg.sender,
            startTime: startTime,
            antiSnipeWindow: antiSnipeWindow,
            endTime: endTime,
            claimed: false,
            allowSyndicate: allowSyndicate,
            startPrice: startPrice,
            minIncrement: minIncrement,
            highestBid: 0,
            highestBidderTag: bytes32(0),
            itemHash: itemHash
        });

        emit AuctionCreated(auctionId, msg.sender, startPrice, minIncrement, endTime, allowSyndicate, itemHash);
    }

    function depositForTag(bytes32 bidderTag) external payable {
        if (bidderTag == bytes32(0)) revert BadBidderTag();
        if (msg.value == 0) revert ZeroAmount();
        anonymousBalances[bidderTag] += msg.value;
        emit PoolDeposited(bidderTag, msg.value);
    }

    function placeBid(
        uint256 auctionId,
        uint256 bidAmount,
        bytes32 bidderTag,
        address ephemeralAddr,
        uint256 nonce,
        bytes calldata sig
    ) external {
        Auction storage a = auctions[auctionId];
        if (a.seller == address(0)) revert InvalidAuction();
        if (block.timestamp >= a.endTime) revert AuctionEnded();
        if (computeBidderTag(auctionId, ephemeralAddr) != bidderTag) revert BadBidderTag();
        if (nonce != tagNonces[bidderTag]) revert BadNonce();

        bytes32 digest = _toTypedDigest(
            keccak256(abi.encode(PLACE_BID_TYPEHASH, auctionId, bidAmount, bidderTag, nonce))
        );
        if (!_verifyAuth(digest, ephemeralAddr, sig)) revert InvalidSignature();

        _checkMinBid(a, bidAmount);
        tagNonces[bidderTag] = nonce + 1;

        _releasePreviousLeader(a.highestBidderTag, a.highestBid);

        if (anonymousBalances[bidderTag] < bidAmount) revert InsufficientAnonymousBalance();
        anonymousBalances[bidderTag] -= bidAmount;

        a.highestBid = bidAmount;
        a.highestBidderTag = bidderTag;

        bool extended = _applyAntiSnipe(a);
        emit BidPlaced(auctionId, bidAmount, bidderTag, false, a.endTime, extended);
    }

    function claimWin(
        uint256 auctionId,
        address ephemeralAddr,
        address recipient,
        uint256 nonce,
        bytes calldata sig
    ) external nonReentrant {
        Auction storage a = auctions[auctionId];
        if (a.seller == address(0)) revert InvalidAuction();
        if (block.timestamp < a.endTime) revert AuctionNotEnded();
        if (a.claimed) revert AlreadyClaimed();
        if (a.highestBid == 0) revert NotWinner();
        if (recipient == address(0)) revert ZeroAddress();
        if (syndicateIdByTag[a.highestBidderTag] != 0) revert NotWinner();

        bytes32 bidderTag = computeBidderTag(auctionId, ephemeralAddr);
        if (bidderTag != a.highestBidderTag) revert NotWinner();
        if (nonce != tagNonces[bidderTag]) revert BadNonce();

        bytes32 digest = _toTypedDigest(
            keccak256(abi.encode(CLAIM_WIN_TYPEHASH, auctionId, ephemeralAddr, recipient, nonce))
        );
        if (!_verifyAuth(digest, ephemeralAddr, sig)) revert InvalidSignature();

        tagNonces[bidderTag] = nonce + 1;
        a.claimed = true;

        uint256 payout = a.highestBid;
        emit AuctionClaimed(auctionId, bidderTag, recipient, payout);
        _sendMON(a.seller, payout);
    }

    function withdrawAnonymous(
        uint256 auctionId,
        address ephemeralAddr,
        address recipient,
        uint256 amount,
        uint256 nonce,
        bytes calldata sig
    ) external nonReentrant {
        if (recipient == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();

        bytes32 bidderTag = computeBidderTag(auctionId, ephemeralAddr);
        if (nonce != tagNonces[bidderTag]) revert BadNonce();

        bytes32 digest = _toTypedDigest(
            keccak256(abi.encode(WITHDRAW_ANON_TYPEHASH, auctionId, ephemeralAddr, recipient, amount, nonce))
        );
        if (!_verifyAuth(digest, ephemeralAddr, sig)) revert InvalidSignature();
        if (anonymousBalances[bidderTag] < amount) revert InsufficientAnonymousBalance();

        tagNonces[bidderTag] = nonce + 1;
        anonymousBalances[bidderTag] -= amount;

        emit AnonymousWithdrawn(auctionId, bidderTag, recipient, amount);
        _sendMON(recipient, amount);
    }

    // -------------------------------------------------------------------------
    // Anonymous Co-Bidding Syndicate Functions
    // -------------------------------------------------------------------------
    function createSyndicateListing(
        uint256 auctionId,
        address creatorEph,
        uint128 creatorAmount,
        uint128 neededAmount,
        uint256 nonce,
        bytes calldata sig
    ) external returns (uint256 syndicateId) {
        Auction storage a = auctions[auctionId];
        if (a.seller == address(0)) revert InvalidAuction();
        if (!a.allowSyndicate) revert SyndicateNotAllowed();
        if (block.timestamp >= a.endTime) revert AuctionEnded();
        if (creatorAmount == 0 || neededAmount == 0) revert ZeroAmount();

        bytes32 creatorTag = computeBidderTag(auctionId, creatorEph);
        if (nonce != tagNonces[creatorTag]) revert BadNonce();

        bytes32 digest = _toTypedDigest(
            keccak256(
                abi.encode(CREATE_SYNDICATE_TYPEHASH, auctionId, creatorEph, creatorAmount, neededAmount, nonce)
            )
        );
        if (!_verifyAuth(digest, creatorEph, sig)) revert InvalidSignature();
        if (anonymousBalances[creatorTag] < creatorAmount) revert InsufficientAnonymousBalance();

        tagNonces[creatorTag] = nonce + 1;
        anonymousBalances[creatorTag] -= creatorAmount;

        syndicateId = nextSyndicateId++;
        syndicates[syndicateId] = Syndicate({
            auctionId: auctionId,
            creatorTag: creatorTag,
            partnerTag: bytes32(0),
            syndicateTag: bytes32(0),
            creatorAmount: creatorAmount,
            neededAmount: neededAmount,
            partnerAmount: 0,
            totalPool: creatorAmount,
            active: false,
            creatorRevealed: false,
            partnerRevealed: false,
            creatorWithdrawn: false,
            partnerWithdrawn: false,
            creatorRevealAddr: address(0),
            partnerRevealAddr: address(0),
            creatorContactNote: "",
            partnerContactNote: ""
        });

        emit SyndicateListed(auctionId, syndicateId, creatorTag, creatorAmount, neededAmount);
    }

    function joinSyndicate(
        uint256 syndicateId,
        address partnerEph,
        uint256 nonce,
        bytes calldata sig
    ) external {
        Syndicate storage s = syndicates[syndicateId];
        if (s.auctionId == 0) revert InvalidSyndicate();
        if (s.partnerTag != bytes32(0)) revert SyndicateAlreadyJoined();
        if (s.creatorWithdrawn) revert SyndicateNotOpen();

        Auction storage a = auctions[s.auctionId];
        if (block.timestamp >= a.endTime) revert AuctionEnded();

        bytes32 partnerTag = computeBidderTag(s.auctionId, partnerEph);
        if (partnerTag == s.creatorTag) revert CannotJoinOwnSyndicate();
        if (nonce != tagNonces[partnerTag]) revert BadNonce();

        bytes32 digest = _toTypedDigest(
            keccak256(abi.encode(JOIN_SYNDICATE_TYPEHASH, syndicateId, partnerEph, nonce))
        );
        if (!_verifyAuth(digest, partnerEph, sig)) revert InvalidSignature();
        if (anonymousBalances[partnerTag] < s.neededAmount) revert InsufficientAnonymousBalance();

        tagNonces[partnerTag] = nonce + 1;
        anonymousBalances[partnerTag] -= s.neededAmount;

        s.partnerTag = partnerTag;
        s.partnerAmount = s.neededAmount;
        s.totalPool = s.creatorAmount + s.neededAmount;
        s.syndicateTag = computeSyndicateTag(s.auctionId, syndicateId, s.creatorTag, partnerTag);
        s.active = true;
        syndicateIdByTag[s.syndicateTag] = syndicateId;

        emit SyndicateJoined(s.auctionId, syndicateId, s.syndicateTag, partnerTag, s.totalPool);
    }

    function topUpSyndicate(
        uint256 syndicateId,
        address signerEph,
        uint128 addAmount,
        uint256 nonce,
        bytes calldata sig
    ) external {
        Syndicate storage s = syndicates[syndicateId];
        if (s.auctionId == 0) revert InvalidSyndicate();
        if (!s.active || s.creatorWithdrawn || s.partnerWithdrawn) revert SyndicateNotActive();
        if (block.timestamp >= auctions[s.auctionId].endTime) revert AuctionEnded();
        if (addAmount == 0) revert ZeroAmount();

        bytes32 signerTag = computeBidderTag(s.auctionId, signerEph);
        bool isCreator = signerTag == s.creatorTag;
        if (!isCreator && signerTag != s.partnerTag) revert NotSyndicateMember();
        if (nonce != tagNonces[signerTag]) revert BadNonce();

        bytes32 digest = _toTypedDigest(
            keccak256(abi.encode(TOP_UP_SYNDICATE_TYPEHASH, syndicateId, signerEph, addAmount, nonce))
        );
        if (!_verifyAuth(digest, signerEph, sig)) revert InvalidSignature();
        if (anonymousBalances[signerTag] < addAmount) revert InsufficientAnonymousBalance();

        tagNonces[signerTag] = nonce + 1;
        anonymousBalances[signerTag] -= addAmount;

        if (isCreator) {
            s.creatorAmount += addAmount;
        } else {
            s.partnerAmount += addAmount;
        }
        s.totalPool += addAmount;

        emit SyndicateToppedUp(syndicateId, signerTag, addAmount, s.totalPool);
    }

    function placeSyndicateBid(
        uint256 syndicateId,
        uint256 bidAmount,
        address signerEph,
        uint256 nonce,
        bytes calldata sig
    ) external {
        Syndicate storage s = syndicates[syndicateId];
        if (s.auctionId == 0) revert InvalidSyndicate();
        if (!s.active || s.creatorWithdrawn || s.partnerWithdrawn) revert SyndicateNotActive();

        Auction storage a = auctions[s.auctionId];
        if (block.timestamp >= a.endTime) revert AuctionEnded();

        bytes32 signerTag = computeBidderTag(s.auctionId, signerEph);
        if (signerTag != s.creatorTag && signerTag != s.partnerTag) revert NotSyndicateMember();
        if (nonce != tagNonces[signerTag]) revert BadNonce();

        bytes32 digest = _toTypedDigest(
            keccak256(abi.encode(PLACE_SYNDICATE_BID_TYPEHASH, syndicateId, bidAmount, signerEph, nonce))
        );
        if (!_verifyAuth(digest, signerEph, sig)) revert InvalidSignature();
        if (bidAmount > s.totalPool) revert ExceedsSyndicatePool();

        _checkMinBid(a, bidAmount);
        tagNonces[signerTag] = nonce + 1;

        if (a.highestBidderTag != s.syndicateTag) {
            _releasePreviousLeader(a.highestBidderTag, a.highestBid);
        }

        activeBidBySyndicate[syndicateId] = bidAmount;
        a.highestBid = bidAmount;
        a.highestBidderTag = s.syndicateTag;

        bool extended = _applyAntiSnipe(a);
        emit BidPlaced(s.auctionId, bidAmount, s.syndicateTag, true, a.endTime, extended);
    }

    function _settleWinningSyndicateIfNeeded(
        uint256 syndicateId,
        Syndicate storage s,
        Auction storage a,
        address firstRevealAddr,
        uint256 origTotal
    ) internal returns (uint256 sellerPayout) {
        if (a.claimed) return 0;
        a.claimed = true;
        sellerPayout = a.highestBid;
        activeBidBySyndicate[syndicateId] = 0;

        uint256 surplus = uint256(s.totalPool) - sellerPayout;
        uint128 cSurp = uint128((surplus * uint256(s.creatorAmount)) / origTotal);
        uint128 pSurp = uint128(surplus - uint256(cSurp));
        creatorWinSurplus[syndicateId] = cSurp;
        partnerWinSurplus[syndicateId] = pSurp;
        s.totalPool = uint128(surplus);

        emit AuctionClaimed(s.auctionId, s.syndicateTag, firstRevealAddr, sellerPayout);
    }

    function _recordSyndicateReveal(
        uint256 syndicateId,
        Syndicate storage s,
        bool isCreator,
        address revealAddr,
        string calldata contactNote,
        uint256 origTotal
    ) internal returns (uint128 refund, uint16 shareBps) {
        if (isCreator) {
            s.creatorRevealed = true;
            s.creatorRevealAddr = revealAddr;
            s.creatorContactNote = contactNote;
            refund = creatorWinSurplus[syndicateId];
            creatorWinSurplus[syndicateId] = 0;
            s.totalPool -= refund;
            s.creatorWithdrawn = true;
            shareBps = uint16((uint256(s.creatorAmount) * 10000) / origTotal);
        } else {
            s.partnerRevealed = true;
            s.partnerRevealAddr = revealAddr;
            s.partnerContactNote = contactNote;
            refund = partnerWinSurplus[syndicateId];
            partnerWinSurplus[syndicateId] = 0;
            s.totalPool -= refund;
            s.partnerWithdrawn = true;
            shareBps = uint16((uint256(s.partnerAmount) * 10000) / origTotal);
        }
    }

    function revealAndClaimSyndicateWin(
        uint256 syndicateId,
        address signerEph,
        address revealAddr,
        string calldata contactNote,
        uint256 nonce,
        bytes calldata sig
    ) external nonReentrant {
        Syndicate storage s = syndicates[syndicateId];
        if (s.auctionId == 0 || s.syndicateTag == bytes32(0)) revert InvalidSyndicate();
        if (revealAddr == address(0)) revert ZeroAddress();

        Auction storage a = auctions[s.auctionId];
        if (block.timestamp < a.endTime) revert AuctionNotEnded();
        if (a.highestBidderTag != s.syndicateTag) revert NotWinner();

        bytes32 signerTag = computeBidderTag(s.auctionId, signerEph);
        bool isCreator = signerTag == s.creatorTag;
        if (!isCreator && signerTag != s.partnerTag) revert NotSyndicateMember();
        if (isCreator ? s.creatorRevealed : s.partnerRevealed) revert AlreadyRevealed();
        if (nonce != tagNonces[signerTag]) revert BadNonce();

        if (
            !_verifyAuth(
                _toTypedDigest(
                    keccak256(
                        abi.encode(
                            REVEAL_SYNDICATE_TYPEHASH,
                            syndicateId,
                            signerEph,
                            revealAddr,
                            keccak256(bytes(contactNote)),
                            nonce
                        )
                    )
                ),
                signerEph,
                sig
            )
        ) revert InvalidSignature();

        tagNonces[signerTag] = nonce + 1;
        uint256 origTotal = uint256(s.creatorAmount) + uint256(s.partnerAmount);

        uint256 sellerPayout = _settleWinningSyndicateIfNeeded(syndicateId, s, a, revealAddr, origTotal);
        (uint128 refund, uint16 shareBps) =
            _recordSyndicateReveal(syndicateId, s, isCreator, revealAddr, contactNote, origTotal);

        emit SyndicateRevealed(s.auctionId, syndicateId, signerTag, revealAddr, contactNote, shareBps);

        if (sellerPayout > 0) {
            _sendMON(a.seller, sellerPayout);
        }
        if (refund > 0) {
            _sendMON(revealAddr, refund);
        }
    }

    function withdrawSyndicateShare(
        uint256 syndicateId,
        address signerEph,
        address recipient,
        uint256 nonce,
        bytes calldata sig
    ) external nonReentrant {
        Syndicate storage s = syndicates[syndicateId];
        if (s.auctionId == 0) revert InvalidSyndicate();
        if (recipient == address(0)) revert ZeroAddress();

        Auction storage a = auctions[s.auctionId];
        if (s.partnerTag != bytes32(0) && a.highestBidderTag == s.syndicateTag) {
            revert CannotWithdrawLeadingOrWon();
        }

        bytes32 signerTag = computeBidderTag(s.auctionId, signerEph);
        bool isCreator = signerTag == s.creatorTag;
        if (!isCreator && (s.partnerTag == bytes32(0) || signerTag != s.partnerTag)) {
            revert NotSyndicateMember();
        }
        if (isCreator ? s.creatorWithdrawn : s.partnerWithdrawn) revert AlreadyWithdrawn();
        if (nonce != tagNonces[signerTag]) revert BadNonce();

        bytes32 digest = _toTypedDigest(
            keccak256(abi.encode(WITHDRAW_SYNDICATE_TYPEHASH, syndicateId, signerEph, recipient, nonce))
        );
        if (!_verifyAuth(digest, signerEph, sig)) revert InvalidSignature();

        tagNonces[signerTag] = nonce + 1;
        s.active = false;

        uint128 payout;
        if (isCreator) {
            s.creatorWithdrawn = true;
            payout = s.creatorAmount;
        } else {
            s.partnerWithdrawn = true;
            payout = s.partnerAmount;
        }
        s.totalPool -= payout;

        emit SyndicateWithdrawn(syndicateId, signerTag, recipient, payout);
        _sendMON(recipient, payout);
    }
}
