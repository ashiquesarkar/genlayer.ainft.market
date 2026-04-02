import { createClient } from "genlayer-js";
import { localnet } from "genlayer-js/chains";
import fs from "fs";
import { privateKeyToAccount } from "viem/accounts";
import { formatEther } from "viem";

const envStr = fs.readFileSync("./.env", "utf-8");
const pkMatch = envStr.match(/PRIVATE_KEY=(0x[a-fA-F0-9]+)/);
const pk = pkMatch ? pkMatch[1] : "0x8b3b4891b65c4beb4dcf39185a2086a726052efad377fa7a38cc7a1db911fec3";
const account = privateKeyToAccount(pk);

const client = createClient({
    chain: localnet,
    account: account
});

async function main() {
    try {
        const balHex = await client.request({method: "eth_getBalance", params: [account.address, "latest"]});
        const balStr = formatEther(BigInt(balHex));
        console.log("Account:", account.address, "| Balance:", balStr, "GEN");
        
        if (BigInt(balHex) === 0n) {
            console.log("Cannot deploy. Balance is 0.");
            return;
        }

        console.log("Reading contract...");
        const code = fs.readFileSync("./backend/marketplace.py", "utf-8");
        
        console.log("Deploying contract...");
        const deployHash = await client.deployContract({
            code: code,
            args: []
        });
        console.log("Tx Hash (deploy):", deployHash);
        const receipt = await client.waitForTransactionReceipt({ hash: deployHash });
        const contractAddress = receipt.contract_address || receipt.contractAddress;
        console.log("Deployed to:", contractAddress);

        console.log("Minting NFT...");
        const mintHash = await client.writeContract({
            address: contractAddress,
            functionName: "mint_mock_nft",
            args: ["buddy", "budd", "A safe and good buddy NFT", account.address],
            value: 0n,
        });
        console.log("Tx Hash (mint):", mintHash);
        await client.waitForTransactionReceipt({ hash: mintHash });
        console.log("Minted!");

        console.log("Listing NFT...");
        const listHash = await client.writeContract({
            address: contractAddress,
            functionName: "list_asset",
            args: [
                account.address, 
                1000, 
                50000000000000000n, 
                "A safe and good buddy NFT"
            ],
            value: 0n,
        });
        console.log("Tx Hash (list):", listHash);
        await client.waitForTransactionReceipt({ hash: listHash });
        console.log("Listed!");
    } catch(err) {
        console.error("Error:", err);
    }
}
main();
