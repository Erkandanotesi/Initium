// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {MizanOracle} from "../src/MizanOracle.sol";

contract DeployMizan is Script {
    function run() external returns (MizanOracle oracle) {
        uint256 deployerPrivateKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        vm.startBroadcast(deployerPrivateKey);
        oracle = new MizanOracle();
        vm.stopBroadcast();
        console2.log("MizanOracle deployed at:", address(oracle));
    }
}
