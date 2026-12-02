<div align="center">

  <img src="https://www.guidebloc.com/assets/assemble.png" alt="GuideBloc. Logo" width="220" />

  # GuideBloc.
  ### Decentralized P2P travel gig marketplace with Passkey Smart Accounts & Web3 Escrow

  [![Status](https://img.shields.io/badge/Status-Active%20%2F%20Live-brightgreen?style=for-the-badge&logo=statuspage)](https://guidebloc.com)
  [![Network](https://img.shields.io/badge/Active%20Chain-Ethereum%20Sepolia%20Testnet-627EEA?style=for-the-badge&logo=ethereum)](https://sepolia.etherscan.io)
  [![Next.js](https://img.shields.io/badge/Next.js-v15.5.28-black?style=for-the-badge&logo=nextdotjs)](https://nextjs.org)
  [![Database](https://img.shields.io/badge/Database-Neon%20Cloud%20PostgreSQL-00E599?style=for-the-badge&logo=postgresql)](https://neon.tech)
  [![License](https://img.shields.io/badge/License-Proprietary%20All%20Rights%20Reserved-blue?style=for-the-badge)](#-license)

  <p align="center">
    <img src="https://cryptologos.cc/logos/avalanche-avax-logo.png" width="26" height="26" alt="Avalanche" />
    &nbsp;&nbsp;&nbsp;&nbsp;
    <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Circle_USDC_Logo.svg/1280px-Circle_USDC_Logo.svg.png" width="26" height="26" alt="USDC" />
  </p>

</div>

---

## 📖 Overview

**GuideBloc.** is a state-of-the-art Web3 decentralized travel marketplace (DApp) connecting global travelers (*Tourists*) with verified local insiders (*Tour Guides*). Powered by pure Web3 smart escrow contracts on **Avalanche**, GuideBloc. eliminates middleman lockups, ensures zero-trust payment safety, guarantees 100% net earnings for tour guides, and delivers an immersive, gamified travel experience worldwide.

---

## ⚡ Core Platform Features

### 🛡️ 1. Pure Web3 Escrow V2 (Serverless & Bot-Proof)
- **Zero-Trust Settlement**: Traveler payments in **Native USDC/USDT** are securely locked in immutable smart escrow contracts on **Avalanche**.
- **100% Guide Net Guarantee**: A transparent buyer-pays model ensures guides receive exactly 100% of their designated take-home payout upon completion, while tourist checkout seamlessly covers the 10% protocol fee.
- **On-Chain Atomic Distribution**: Upon tour verification, escrow funds are transferred simultaneously and atomically on-chain (90% to the guide's registered wallet + 10% to the protocol treasury).
- **Zero Server Custody**: Completely decentralized settlement without server private key custody.

### 📸 2. Mandatory Proof of Tour Photo Verification
- **Dual Verification Requirement**: Prior to releasing escrow funds, tourists and guides are required to provide verified photographic documentation of the completed experience directly inside the verification modal.
- **Auditable Records**: Cryptographic hashes and proof media links are recorded permanently for audit trail integrity.

### 📡 3. Real-Time GPS Meetup Radar & Haversine Engine
- **Live Proximity Tracking**: Real-time GPS coordinate calculation using the Haversine formula to detect when Tourist & Guide are within 50 meters of the meeting point.
- **Dynamic Booking QR Verification**: Cryptographically signed single-use booking QR codes verify arrival in real-time.

### 🎮 4. Gamification & Leaderboard (XP & Leveling System)
- **Dynamic XP System**: Guides earn +10 XP per USD on every completed tour.
- **Dynamic Leveling**: Automatic level-ups for every 1,000 XP, boosting search visibility algorithms.
- **Global Leaderboard & System Mailbox**: Live interactive rankings, achievement tiers, and notification inbox.

### 📈 5. Fractional Pricing ($0.01 Minimum) & Algorithmic Boost
- **Micro-Experiences**: Supports flexible fractional pricing starting at just $0.01 USDC.
- **Listing Promotion**: Guides can boost their tour listing to top search results for 7 days with on-chain boost activation.

### 🎨 6. Dynamic Dual-Theme System (Light & Dark Mode)
- Built with a dynamic state observer (`MutationObserver`) supporting instant theme toggling between clean Soft Pastel Blue (`#e8effe`) in Light Mode and luxury Dark Slate Navy (`#1e293b`) in Dark Mode.

---

## 📜 Deployed Smart Contracts

| Network | Network Type | Contract Address | Explorer Link | Chain ID |
| :--- | :--- | :--- | :--- | :--- |
| ⟠ **Ethereum Sepolia** | **Testnet (Active)** | `0x9533f81A325263E8A9725080E6Dd9D94452038bd` | [Sepolia Etherscan](https://sepolia.etherscan.io/address/0x9533f81A325263E8A9725080E6Dd9D94452038bd) | `11155111` |
| 🔺 **Avalanche C-Chain** | **Mainnet (Maintenance)** | `0x2D4eC9380218C252F9468078b35F90B559331d19` | [SnowTrace Mainnet](https://snowtrace.io/address/0x2D4eC9380218C252F9468078b35F90B559331d19) | `43114` |

### 🪙 Active Testnet Token & Treasury Addresses (Ethereum Sepolia)
- **Sepolia MockUSDC**: [`0x2D4eC9380218C252F9468078b35F90B559331d19`](https://sepolia.etherscan.io/address/0x2D4eC9380218C252F9468078b35F90B559331d19)
- **Sepolia MockUSDT**: [`0xAD76726fb9de507811c2Aa6721a6D23CBffc9F67`](https://sepolia.etherscan.io/address/0xAD76726fb9de507811c2Aa6721a6D23CBffc9F67)
- **Platform Treasury Address**: `0x079D9c349741C27565ee04e31E4174F640F512aE`

---

## 🛠️ Technology Stack

- **Frontend & App Framework**: Next.js 15 (v15.5.28 App Router), React 18, TypeScript
- **Styling & Animation**: Tailwind CSS, Framer Motion, Lucide React Icons
- **Database & ORM**: PostgreSQL (Neon Cloud DB), Prisma ORM
- **Smart Contracts & Web3**: Solidity 0.8.20, OpenZeppelin, Hardhat, Ethers.js v6
- **Authentication**: NextAuth.js with Cloudflare Turnstile & credentials sanitization

---

## 🚀 Getting Started

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Guide-Bloc/GuideBloc.git
cd GuideBloc
npm install
```

### 2. Environment Configuration (`.env`)
Copy `.env.example` to `.env` and fill in your database and Web3 configurations:
```env
DATABASE_URL="postgresql://neondb_owner:password@ep-sweet-bar.neon.tech/neondb?sslmode=require"
NEXTAUTH_SECRET="your-nextauth-secret"
NEXTAUTH_URL="http://localhost:3000"
NEXT_PUBLIC_ESCROW_ADDRESS="0x94AC43858B9f4595f12bB56A5BB8dB3f3EB0521D"
```

### 3. Database Migration & Seeding
```bash
npx prisma db push
```

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Scheduled Meet Location Expiry
Production deployments using Vercel run `/api/cron/meet-expiry` every five minutes via `vercel.json`. Set a strong `CRON_SECRET` environment variable in Vercel so the scheduled endpoint can authenticate. For other hosting providers, configure an equivalent five-minute scheduler that sends `Authorization: Bearer <CRON_SECRET>` to this endpoint.

---

## 🚀 Latest Updates: Candide Smart Account (Passkey + Recovery) & Ethereum Sepolia

GuideBloc kini menggunakan **Safe Smart Account (ERC-4337)** via **Candide (`abstractionkit`)** dan **WebAuthn Passkey** di **Ethereum Sepolia Testnet (`11155111`)** — pengguna tidak perlu lagi menginstall **MetaMask** atau ekstensi dompet apa pun:
- **Passkey 1-Klik & Gasless**: Tanda tangan transaksi escrow cukup dengan Fingerprint / FaceID / Windows Hello / PIN perangkat (`approve` + `deposit` digabung dalam 1 `UserOperation` dengan gas disponsori Paymaster).
- **Auto-Provision Smart Account**: Semua akun lama & akun baru otomatis memiliki alamat Safe Smart Account.
- **Recovery Guardian**: Mendukung Backup Recovery Email & Guardian Wallet Address untuk pemulihan akun jika perangkat hilang/berganti.
- **Email/Password Register & UX Improvements**: Perbaikan alur register email/password + Turnstile, validasi form gig real-time, ikon kategori SVG, serta pembaruan Privacy Policy & Terms of Service.

---

## 🗺️ Project Milestones

- **Milestone 1 — Core Marketplace & Web3 Escrow V2**: Implementasi marketplace Tourist–Guide, booking calendar, dan smart contract escrow non-custodial.
- **Milestone 2 — Trust, Verification & Gamification**: Dual Proof-of-Tour photo verification, GPS Meetup Radar (Haversine 50m), QR check-in, sistem XP/Level, dan Leaderboard.
- **Milestone 3 — Passkey Smart Account (ERC-4337) & Ethereum Sepolia Migration** *(Current)*:
  - Migrasi penuh dari MetaMask ke **Candide Safe Smart Account + WebAuthn Passkey** (1-click gasless `UserOperation`).
  - Penambahan fitur **Recovery Email & Guardian Wallet**.
  - Deployment **GuideBloc V3 Escrow**, **MockUSDC**, dan **MockUSDT** ke **Ethereum Sepolia (`11155111`)** lengkap dengan Faucet Sepolia & pembaruan **Privacy Policy / Terms of Service**.
- **Milestone 4 — Mainnet Launch (Mid-December 2026)** *(Upcoming)*: Peluncuran ke Mainnet dengan USDC/USDT asli dan Paymaster production.
- **Milestone 5 — Fiat On-Ramp Integration** *(Upcoming)*: Integrasi On-Ramp agar turis bisa top-up saldo Smart Account langsung menggunakan metode pembayaran fiat.
- **Milestone 6 — Go Public & Global Rollout** *(Upcoming)*: Peluncuran penuh ke publik secara global dan ekspansi AI Travel Concierge.

---

## 🔒 License

### Proprietary Commercial License (All Rights Reserved)
This repository and its source code are strictly proprietary. Unauthorized copying, distribution, modification, or commercial exploitation of this repository without explicit written consent from the copyright holder is strictly prohibited. Refer to the [LICENSE](LICENSE) file for complete details.

---

<div align="center">
  <sub>Built with ❤️ by the GuideBloc. Team</sub>
</div>
