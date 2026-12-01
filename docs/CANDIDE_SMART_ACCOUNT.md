# Panduan Pemasangan & Penggunaan Candide Smart Account (Passkey + Recovery)

GuideBloc menggunakan **ERC-4337 Account Abstraction** melalui **Candide Labs (`abstractionkit`)** dan **Safe Smart Account** sehingga seluruh pengguna (Tourist & Tour Guide) dapat bertransaksi **100% tanpa MetaMask atau ekstensi browser**.

---

## 1. Fitur Utama
- **Passkey Biometric Signer (WebAuthn P-256)**: Tanda tangan transaksi langsung menggunakan Fingerprint, FaceID, Windows Hello, atau PIN perangkat.
- **1-Klik Batch Transaction**: `ERC20.approve()` + `GuideBlocEscrow.deposit()` digabung dalam 1 `UserOperation` sehingga cukup 1x konfirmasi.
- **Gasless Paymaster**: Biaya gas AVAX disponsori otomatis oleh Candide Paymaster.
- **Smart Account Recovery**: Menggunakan **Safe Social Recovery Module V2** dengan Backup Recovery Email & Guardian Wallet Address agar akun bisa dipulihkan jika perangkat hilang atau berganti.

---

## 2. Tutorial Pemasangan Candide (`candide.dev`)

### Langkah 1: Buat Akun di Candide Dashboard
1. Buka **[https://dashboard.candide.dev](https://dashboard.candide.dev)** dan daftar / login.
2. Buat project baru (misal: `GuideBloc`).

### Langkah 2: Aktifkan Bundler & Paymaster (Sepolia Testnet & Avalanche Mainnet)
1. Di dashboard project Candide, buka menu **API Keys → Create API Key**.
2. Pilih jaringan:
   - **Ethereum Sepolia Testnet** (`Chain ID: 11155111`) untuk testing.
   - **Avalanche C-Chain Mainnet** (`Chain ID: 43114`) untuk production.
3. Candide menyediakan **Unified Endpoint** (Bundler + Paymaster dalam 1 URL):
   - Sepolia: `https://api.candide.dev/api/v3/11155111/<API_KEY>`
   - Avalanche Mainnet: `https://api.candide.dev/api/v3/43114/<API_KEY>`

### Langkah 3: Buat Paymaster Sponsorship Policy (Gasless)
1. Di modal API Key, klik **"Set up gas sponsorship"** (atau menu **Gas Policies**).
2. Buat policy untuk **Sepolia (`11155111`)**, aktifkan sponsorship, lalu salin **Sponsorship Policy ID** (jika ada).

### Langkah 4: Pasang Environment Variables di `.env` dan Vercel
Tambahkan variabel berikut ke `.env` lokal dan ke **Settings → Environment Variables** di Vercel:

```env
# Candide ERC-4337 Unified Endpoint (Ethereum Sepolia 11155111)
NEXT_PUBLIC_CANDIDE_BUNDLER_URL="https://api.candide.dev/api/v3/11155111/YOUR_CANDIDE_API_KEY"
NEXT_PUBLIC_CANDIDE_PAYMASTER_URL="https://api.candide.dev/api/v3/11155111/YOUR_CANDIDE_API_KEY"
NEXT_PUBLIC_CANDIDE_SPONSORSHIP_POLICY_ID="YOUR_SPONSORSHIP_POLICY_ID"
```

> [!TIP]
> Setelah menambahkan variabel di Vercel, lakukan **Redeploy** agar nilai `NEXT_PUBLIC_*` terbaca di build frontend.

---

## 3. Cara Penggunaan oleh User (Tanpa MetaMask)
1. **Daftar / Login**: Setiap akun baru maupun akun lama otomatis mendapatkan alamat **Safe Smart Account** (`0x...`).
2. **Aktivasi Passkey**: Buka tab **Wallet**, klik **Activate Passkey Now**, lalu verifikasi dengan Fingerprint / FaceID / PIN perangkat.
3. **Atur Recovery**: Di kartu **Recovery & Guardian**, isi **Backup Recovery Email** dan/atau **Guardian Wallet Address**, lalu klik **Save Recovery Settings**.
4. **Pembayaran 1-Klik**: Saat memesan tur, klik **Pay with Passkey** di modal checkout — transaksi langsung terenkripsi & masuk Escrow dalam 1x konfirmasi.
5. **Recovery Akun (Ganti HP/Laptop)**: Di halaman **Wallet**, klik **Lost your device? Recover Smart Account**, masukkan Recovery Email / Guardian Address, lalu buat Passkey baru.
