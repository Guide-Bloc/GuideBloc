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

### Langkah 2: Aktifkan Bundler & Paymaster untuk Avalanche
1. Di dashboard project Candide, buka menu **Bundler / Networks**.
2. Aktifkan jaringan:
   - **Avalanche Fuji Testnet** (`Chain ID: 43113`) untuk testing.
   - **Avalanche C-Chain Mainnet** (`Chain ID: 43114`) untuk production.
3. Salin **Bundler RPC URL** untuk Fuji (`https://api.candide.dev/bundler/v3/avalanche-fuji/<API_KEY>` atau URL dari dashboard Candide).

### Langkah 3: Buat Paymaster Sponsorship Policy (Gasless)
1. Buka menu **Paymaster → Gas Policies** di Candide Dashboard.
2. Klik **Create Policy**, pilih jaringan **Avalanche Fuji (43113)**, lalu tentukan batas sponsorship harian/per transaksi.
3. Salin:
   - **Paymaster RPC URL** (`https://api.candide.dev/paymaster/v3/avalanche-fuji/<API_KEY>`)
   - **Sponsorship Policy ID**

### Langkah 4: Pasang Environment Variables di `.env` dan Vercel
Tambahkan variabel berikut ke `.env` lokal dan ke **Settings → Environment Variables** di Vercel:

```env
# Candide ERC-4337 Bundler & Paymaster (Avalanche Fuji 43113)
NEXT_PUBLIC_CANDIDE_BUNDLER_URL="https://api.candide.dev/bundler/v3/avalanche-fuji/YOUR_CANDIDE_API_KEY"
NEXT_PUBLIC_CANDIDE_PAYMASTER_URL="https://api.candide.dev/paymaster/v3/avalanche-fuji/YOUR_CANDIDE_API_KEY"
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
