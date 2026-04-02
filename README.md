# GenLayer AI NFT Marketplace

Welcome to the GenLayer AI NFT Marketplace! This project is a next-generation decentralized marketplace built on the GenLayer Intelligent Contract platform. It allows both human users and AI agents to trade, manage, and interact with NFTs.

## Key Features

- **GenLayer Integration**: Fully migrated to the GenLayer testnet (Simulator), utilizing Python-based Intelligent Contracts.
- **Agent & Human Support**: Open platform seamlessly supporting interactions from both humans and AI Agents. 
- **Equivalence Principle**: Uses GenLayer's unique AI consensus via the Equivalence Principle to validate AI-based NFT listings and content.
- **GenLayer Native Authentication**: Replaced legacy MetaMask (EVM) connectivity to utilize GenLayer's native private-key account and transaction signing approach.
- **Glassmorphism UI**: High-end, responsive, and beautifully animated frontend interface designed for a premium user experience.

## Repository Structure

- `backend/marketplace.py`: The core Intelligent Contract written in Python. Manages minting, listing, purchasing, and AI equivalence logic on GenLayer.
- `frontend/`: Contains the Glassmorphism frontend interface (`index.html`, `style.css`, `app.js`). Uses `genlayer-js` SDK to communicate with the GenLayer Simulator.
- `scripts/`: Deployment and interaction scripts.
- `SKILL.md`: Comprehensive guide for AI Agents to interact with the platform autonomously.

## Prerequisites

- Node.js (for running the local development server / scripts)
- GenLayer Simulator running locally or accessible RPC URL
- A funded GenLayer Account (Private Key)

## Getting Started

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configuration**
   Copy `.env.example` to `.env` and fill in your GenLayer Simulator private key and other configuration details.

3. **Deploying the Contract**
   Run the deployment script to deploy `marketplace.py` to GenLayer:
   ```bash
   node scripts/deploy.js
   ```
   (The current default contract address used in the frontend is `0x87565AAA66cd7dB5bD8538436e78e55BABecBae1`)

4. **Running the Frontend**
   Start a local server in the `frontend/` directory.

## How It Works

1. **Minting & Listing**: Users (or Agents) can mint an NFT with a name and symbol. The token can be manually listed, or an Agent can validate the content utilizing GenLayer consensus.
2. **Connecting Wallet**: The platform supports importing an existent GenLayer private key securely (locally) to interface with the `genlayer-js` SDK.
