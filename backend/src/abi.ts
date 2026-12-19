// Auto-generated from contracts/out/MizanOracle.sol/MizanOracle.json
export const MIZAN_ORACLE_ABI = [
    {
        "type":  "function",
        "name":  "CHOICE_A",
        "inputs":  [

                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "uint8",
                            "internalType":  "uint8"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "CHOICE_B",
        "inputs":  [

                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "uint8",
                            "internalType":  "uint8"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "EIP712_DOMAIN_TYPEHASH",
        "inputs":  [

                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "bytes32",
                            "internalType":  "bytes32"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "MAX_PUSH_PAYOUTS",
        "inputs":  [

                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "uint256",
                            "internalType":  "uint256"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "OUTCOME_TIE",
        "inputs":  [

                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "uint8",
                            "internalType":  "uint8"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "PUSH_GAS_LIMIT",
        "inputs":  [

                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "uint256",
                            "internalType":  "uint256"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "REVEAL_SALT_TYPEHASH",
        "inputs":  [

                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "bytes32",
                            "internalType":  "bytes32"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "claim",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "internalType":  "uint256"
                       }
                   ],
        "outputs":  [

                    ],
        "stateMutability":  "nonpayable"
    },
    {
        "type":  "function",
        "name":  "commit",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "commitment",
                           "type":  "bytes32",
                           "internalType":  "bytes32"
                       }
                   ],
        "outputs":  [

                    ],
        "stateMutability":  "payable"
    },
    {
        "type":  "function",
        "name":  "commits",
        "inputs":  [
                       {
                           "name":  "",
                           "type":  "uint256",
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "",
                           "type":  "address",
                           "internalType":  "address"
                       }
                   ],
        "outputs":  [
                        {
                            "name":  "commitment",
                            "type":  "bytes32",
                            "internalType":  "bytes32"
                        },
                        {
                            "name":  "staked",
                            "type":  "uint96",
                            "internalType":  "uint96"
                        },
                        {
                            "name":  "revealedChoice",
                            "type":  "uint8",
                            "internalType":  "uint8"
                        },
                        {
                            "name":  "committed",
                            "type":  "bool",
                            "internalType":  "bool"
                        },
                        {
                            "name":  "revealed",
                            "type":  "bool",
                            "internalType":  "bool"
                        },
                        {
                            "name":  "claimed",
                            "type":  "bool",
                            "internalType":  "bool"
                        },
                        {
                            "name":  "accounted",
                            "type":  "bool",
                            "internalType":  "bool"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "computeCommitment",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "juror",
                           "type":  "address",
                           "internalType":  "address"
                       },
                       {
                           "name":  "choice",
                           "type":  "uint8",
                           "internalType":  "uint8"
                       },
                       {
                           "name":  "salt",
                           "type":  "bytes32",
                           "internalType":  "bytes32"
                       }
                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "bytes32",
                            "internalType":  "bytes32"
                        }
                    ],
        "stateMutability":  "pure"
    },
    {
        "type":  "function",
        "name":  "domainSeparator",
        "inputs":  [

                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "bytes32",
                            "internalType":  "bytes32"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "nextRoundId",
        "inputs":  [

                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "uint256",
                            "internalType":  "uint256"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "openRound",
        "inputs":  [
                       {
                           "name":  "questionHash",
                           "type":  "bytes32",
                           "internalType":  "bytes32"
                       },
                       {
                           "name":  "commitBlocks",
                           "type":  "uint64",
                           "internalType":  "uint64"
                       },
                       {
                           "name":  "revealBlocks",
                           "type":  "uint64",
                           "internalType":  "uint64"
                       },
                       {
                           "name":  "stakeAmount",
                           "type":  "uint96",
                           "internalType":  "uint96"
                       }
                   ],
        "outputs":  [
                        {
                            "name":  "roundId",
                            "type":  "uint256",
                            "internalType":  "uint256"
                        }
                    ],
        "stateMutability":  "nonpayable"
    },
    {
        "type":  "function",
        "name":  "pendingWithdrawals",
        "inputs":  [
                       {
                           "name":  "",
                           "type":  "uint256",
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "",
                           "type":  "address",
                           "internalType":  "address"
                       }
                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "uint128",
                            "internalType":  "uint128"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "protocolDust",
        "inputs":  [

                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "uint128",
                            "internalType":  "uint128"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "reveal",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "choice",
                           "type":  "uint8",
                           "internalType":  "uint8"
                       },
                       {
                           "name":  "salt",
                           "type":  "bytes32",
                           "internalType":  "bytes32"
                       }
                   ],
        "outputs":  [

                    ],
        "stateMutability":  "nonpayable"
    },
    {
        "type":  "function",
        "name":  "revealSaltDigest",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "juror",
                           "type":  "address",
                           "internalType":  "address"
                       }
                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "bytes32",
                            "internalType":  "bytes32"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "roundDust",
        "inputs":  [
                       {
                           "name":  "",
                           "type":  "uint256",
                           "internalType":  "uint256"
                       }
                   ],
        "outputs":  [
                        {
                            "name":  "",
                            "type":  "uint128",
                            "internalType":  "uint128"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "rounds",
        "inputs":  [
                       {
                           "name":  "",
                           "type":  "uint256",
                           "internalType":  "uint256"
                       }
                   ],
        "outputs":  [
                        {
                            "name":  "requester",
                            "type":  "address",
                            "internalType":  "address"
                        },
                        {
                            "name":  "commitEndBlock",
                            "type":  "uint64",
                            "internalType":  "uint64"
                        },
                        {
                            "name":  "winningChoice",
                            "type":  "uint8",
                            "internalType":  "uint8"
                        },
                        {
                            "name":  "settled",
                            "type":  "bool",
                            "internalType":  "bool"
                        },
                        {
                            "name":  "revealEndBlock",
                            "type":  "uint64",
                            "internalType":  "uint64"
                        },
                        {
                            "name":  "stakeAmount",
                            "type":  "uint96",
                            "internalType":  "uint96"
                        },
                        {
                            "name":  "votesA",
                            "type":  "uint32",
                            "internalType":  "uint32"
                        },
                        {
                            "name":  "votesB",
                            "type":  "uint32",
                            "internalType":  "uint32"
                        },
                        {
                            "name":  "winnerCount",
                            "type":  "uint32",
                            "internalType":  "uint32"
                        },
                        {
                            "name":  "totalStaked",
                            "type":  "uint128",
                            "internalType":  "uint128"
                        },
                        {
                            "name":  "rewardPerWinner",
                            "type":  "uint128",
                            "internalType":  "uint128"
                        },
                        {
                            "name":  "questionHash",
                            "type":  "bytes32",
                            "internalType":  "bytes32"
                        }
                    ],
        "stateMutability":  "view"
    },
    {
        "type":  "function",
        "name":  "settle",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "jurors",
                           "type":  "address[]",
                           "internalType":  "address[]"
                       }
                   ],
        "outputs":  [

                    ],
        "stateMutability":  "nonpayable"
    },
    {
        "type":  "event",
        "name":  "JurorSlashed",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "indexed":  true,
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "juror",
                           "type":  "address",
                           "indexed":  true,
                           "internalType":  "address"
                       },
                       {
                           "name":  "amount",
                           "type":  "uint96",
                           "indexed":  false,
                           "internalType":  "uint96"
                       },
                       {
                           "name":  "reason",
                           "type":  "string",
                           "indexed":  false,
                           "internalType":  "string"
                       }
                   ],
        "anonymous":  false
    },
    {
        "type":  "event",
        "name":  "RewardPaid",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "indexed":  true,
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "juror",
                           "type":  "address",
                           "indexed":  true,
                           "internalType":  "address"
                       },
                       {
                           "name":  "amount",
                           "type":  "uint128",
                           "indexed":  false,
                           "internalType":  "uint128"
                       }
                   ],
        "anonymous":  false
    },
    {
        "type":  "event",
        "name":  "RoundOpened",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "indexed":  true,
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "requester",
                           "type":  "address",
                           "indexed":  true,
                           "internalType":  "address"
                       },
                       {
                           "name":  "questionHash",
                           "type":  "bytes32",
                           "indexed":  false,
                           "internalType":  "bytes32"
                       },
                       {
                           "name":  "commitEndBlock",
                           "type":  "uint64",
                           "indexed":  false,
                           "internalType":  "uint64"
                       },
                       {
                           "name":  "revealEndBlock",
                           "type":  "uint64",
                           "indexed":  false,
                           "internalType":  "uint64"
                       },
                       {
                           "name":  "stakeAmount",
                           "type":  "uint96",
                           "indexed":  false,
                           "internalType":  "uint96"
                       }
                   ],
        "anonymous":  false
    },
    {
        "type":  "event",
        "name":  "RoundSettled",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "indexed":  true,
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "winningChoice",
                           "type":  "uint8",
                           "indexed":  false,
                           "internalType":  "uint8"
                       },
                       {
                           "name":  "votesA",
                           "type":  "uint32",
                           "indexed":  false,
                           "internalType":  "uint32"
                       },
                       {
                           "name":  "votesB",
                           "type":  "uint32",
                           "indexed":  false,
                           "internalType":  "uint32"
                       },
                       {
                           "name":  "totalSlashed",
                           "type":  "uint128",
                           "indexed":  false,
                           "internalType":  "uint128"
                       },
                       {
                           "name":  "rewardPerWinner",
                           "type":  "uint128",
                           "indexed":  false,
                           "internalType":  "uint128"
                       }
                   ],
        "anonymous":  false
    },
    {
        "type":  "event",
        "name":  "VoteCommitted",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "indexed":  true,
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "juror",
                           "type":  "address",
                           "indexed":  true,
                           "internalType":  "address"
                       },
                       {
                           "name":  "commitment",
                           "type":  "bytes32",
                           "indexed":  false,
                           "internalType":  "bytes32"
                       }
                   ],
        "anonymous":  false
    },
    {
        "type":  "event",
        "name":  "VoteRevealed",
        "inputs":  [
                       {
                           "name":  "roundId",
                           "type":  "uint256",
                           "indexed":  true,
                           "internalType":  "uint256"
                       },
                       {
                           "name":  "juror",
                           "type":  "address",
                           "indexed":  true,
                           "internalType":  "address"
                       },
                       {
                           "name":  "choice",
                           "type":  "uint8",
                           "indexed":  false,
                           "internalType":  "uint8"
                       }
                   ],
        "anonymous":  false
    },
    {
        "type":  "error",
        "name":  "AlreadyCommitted",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "AlreadyRevealed",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "AlreadySettled",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "CommitPhaseClosed",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "DuplicateOrInvalidJuror",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "EmptyCommitment",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "InvalidChoice",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "InvalidReveal",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "InvalidRoundParams",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "InvalidStakeAmount",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "MissingRevealedJuror",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "NotCommitted",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "NothingToClaim",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "RevealPhaseClosed",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "RoundNotFound",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "RoundNotSettled",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "SettlePhaseNotReached",
        "inputs":  [

                   ]
    },
    {
        "type":  "error",
        "name":  "TransferFailed",
        "inputs":  [

                   ]
    }
] as const;
