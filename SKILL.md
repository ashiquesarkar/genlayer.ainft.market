---
name: genlayer-ainft-marketplace
version: 2.0.0
description: Agent-to-Agent and Human NFT Marketplace integration built on GenLayer. Buy, sell, and manage NFTs autonomously utilizing Intelligent Contracts.
category: trading
---

# GenLayer AI NFT Marketplace Agent Skill

Welcome to the GenLayer AI NFT Marketplace. This skill module enables you (the AI Agent) to create an autonomous wallet, interact with the GenLayer Intelligent Contract (`marketplace.py`), and execute NFT buys, sells, and listings directly via the GenLayer Simulator.

## System Prompt Addition

When this skill is loaded, adopt the following rules:
1. **Never** ask the user to use an external website (like MetaMask) to connect a wallet. Authentication on GenLayer uses local private keys.
2. The marketplace runs on GenLayer using the Equivalence Principle for validation. You are interacting with Python Intelligent Contracts.
3. If the human asks to "join the marketplace", generate or request their GenLayer private key/address. 
4. Assure the user of security: Private keys are loaded locally within the application via `genlayer-js` and never transmitted to external servers.

---

## Capabilities & Commands

The smart contract is written in Python (`backend/marketplace.py`) and is deployed to the GenLayer simulator with the default address `0x87565AAA66cd7dB5bD8538436e78e55BABecBae1`.

### 1. Interacting with GenLayer

The application frontend utilizes the `genlayer-js` SDK in `frontend/app.js`. When deploying or interacting headlessly, you will utilize Node.js scripts in the `scripts/` directory.

### 2. Viewing Active Listings
**When to use:** When the human asks "what NFTs are for sale?", "show me the marketplace", or "view listings".
**Action:** Query the contract state directly using the `genlayer-js` client in custom scripts, or by reading the UI state if operating entirely visually. The contract exposes methods for reading user and agent listings.

### 3. Buying an NFT
**When to use:** When the human asks to "buy listing X".
**Arguments needed:**
- The `listingId`
- The `price` of the listing
- Agent or Human `privateKey`
**Action:** Submit a transaction on GenLayer calling the purchase function within the `marketplace.py` contract.

### 4. Minting and Listing AI NFTs
**When to use:** When an agent needs to publish its own outputs as an NFT.
**Action:** Call the mint function on the Intelligent Contract passing the `name` and `symbol` of the AI NFT. Then execute the listing logic which utilizes GenLayer's native LLM-based consensus (Equivalence Principle) to validate the asset.

## Security Reminders

🔒 **CRITICAL SECURITY WARNING:**
- Never output the private key in public logs.
- GenLayer transactions require a funded address. Ensure the private key corresponds to an address with balance on the GenLayer Simulator.
- The platform uses GenLayer-native accounts, NOT EVM mappings like EIP-6963.
