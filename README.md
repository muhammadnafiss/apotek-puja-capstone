# Sistem Stok Obat - Apotek Puja (A26-CS168)

React + Vite (frontend) · Node.js + Express (backend) · PostgreSQL (database) · FastAPI (prediksi, repo tim AI)

## Menjalankan di lokal
Prasyarat: Node.js ≥ 20, PostgreSQL.

1. **Database**: buat database kosong
   ```bash
   psql -U postgres -c "create database apotek_puja"
   ```
2. **Backend**
   ```bash
   cd backend
   cp .env.example .env      # isi DATABASE_URL (password postgres) dan JWT_SECRET
   npm install
   npm run db:migrate        # membuat tabel
   npm run db:seed           # membuat akun pegawai (lihat SEED_EMAIL/SEED_PASSWORD di .env)
   npm run dev               # cek http://localhost:4000/api/health
   ```
   Impor kartu stok (opsional, file jangan di-commit):
   `npm run db:seed -- ../data-asli/Data_Obat_Apotek.xlsx`
3. **Frontend**
   ```bash
   cd frontend
   npm install
   npm run dev               # http://localhost:5173
   ```
4. **API prediksi (opsional)**: jalankan repo `puja-prediction-api` di port 8000. Jika mati, aplikasi tetap jalan.

Dokumentasi endpoint: [docs/API_CONTRACT.md](docs/API_CONTRACT.md)

## Deploy (gratis)
Database: Neon (isi `DATABASE_URL`, `DATABASE_SSL=true`) · Backend: Render · Frontend: Vercel (`VITE_API_URL` = URL backend).

## Aturan penting
- Jangan commit `.env`, foto kartu stok, atau data asli apotek (repo harus privat).
- `JWT_SECRET` dan `DATABASE_URL` hanya boleh ada di backend.
- Satu cabang per fitur, gabung lewat pull request yang dibaca satu orang lain.
