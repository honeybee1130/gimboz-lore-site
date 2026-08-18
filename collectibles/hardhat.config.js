require("@nomicfoundation/hardhat-toolbox");

// The sandboxed environment can't reach binaries.soliditylang.org, so use the
// solc-js (wasm) build shipped in the npm `solc` package instead of Hardhat's
// native-compiler download. Harmless to keep outside the sandbox.
const {
  TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD,
} = require("hardhat/builtin-tasks/task-names");
const path = require("path");

subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD, async (args, hre, runSuper) => {
  if (args.solcVersion === "0.8.28") {
    const compilerPath = path.join(path.dirname(require.resolve("solc")), "soljson.js");
    return {
      compilerPath,
      isSolcJs: true,
      version: "0.8.28",
      longVersion: "0.8.28+commit.7893614a",
    };
  }
  return runSuper(args);
});

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.28",
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun" },
  },
  networks: {
    // ApeChain testnet (Curtis). APE is the native gas token on both networks,
    // so all payable values in the contract are APE. Double-check RPC URLs and
    // chain ids against docs.apechain.com before deploying.
    curtis: {
      url: process.env.CURTIS_RPC || "https://curtis.rpc.caldera.xyz/http",
      chainId: 33111,
      accounts: process.env.DEPLOYER_KEY ? [process.env.DEPLOYER_KEY] : [],
    },
    apechain: {
      url: process.env.APECHAIN_RPC || "https://apechain.calderachain.xyz/http",
      chainId: 33139,
      accounts: process.env.DEPLOYER_KEY ? [process.env.DEPLOYER_KEY] : [],
    },
  },
};
