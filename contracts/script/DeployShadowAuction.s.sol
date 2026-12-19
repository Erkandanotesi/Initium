// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {ShadowAuction} from "../src/ShadowAuction.sol";

contract DeployShadowAuction is Script {
    function run() external returns (ShadowAuction deployed) {
        uint256 deployerPrivateKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        vm.startBroadcast(deployerPrivateKey);
        deployed = new ShadowAuction();
        vm.stopBroadcast();
        console2.log("ShadowAuction deployed at:", address(deployed));
    }
}
