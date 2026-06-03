const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with the account:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", ethers.formatEther(balance));

  console.log("Deploying TaskManager...");
  const TaskManager = await ethers.getContractFactory("TaskManager");
  const taskManager = await TaskManager.deploy();

  console.log("Waiting for deployment transaction to be mined...");
  await taskManager.waitForDeployment();
  const address = await taskManager.getAddress();

  console.log("TaskManager deployed to:", address);
  
  const txHash = taskManager.deploymentTransaction().hash;
  console.log("Transaction Hash:", txHash);

  // Load the compiled artifact for ABI
  const artifactPath = path.join(__dirname, "../artifacts/contracts/TaskManager.sol/TaskManager.json");
  if (fs.existsSync(artifactPath)) {
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    
    const deployInfo = {
      address: address,
      abi: artifact.abi,
      transactionHash: txHash
    };

    // Save to contract/deployments/TaskManager.json
    const deployInfoDir = path.join(__dirname, "../deployments");
    if (!fs.existsSync(deployInfoDir)) {
      fs.mkdirSync(deployInfoDir);
    }
    fs.writeFileSync(
      path.join(deployInfoDir, "TaskManager.json"),
      JSON.stringify(deployInfo, null, 2)
    );
    console.log("Saved deployment info to contract/deployments/TaskManager.json");

    // Also copy to frontend directory for easy integration later
    const frontendDeployDir = path.join(__dirname, "../../frontend/config");
    if (!fs.existsSync(frontendDeployDir)) {
      fs.mkdirSync(frontendDeployDir, { recursive: true });
    }
    fs.writeFileSync(
      path.join(frontendDeployDir, "TaskManager.json"),
      JSON.stringify(deployInfo, null, 2)
    );
    console.log("Saved deployment info to frontend/config/TaskManager.json");
  } else {
    console.warn("Artifact file not found, failed to save ABI");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
