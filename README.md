# Sistem Stok Obat - Apotek Puja (A26-CS168)

React + Vite (frontend) · Node.js + Express (backend) · Supabase/PostgreSQL (database)

## Menjalankan di lokal
1. **Database**: buat project di Supabase, jalankan `db/schema.sql` di SQL Editor.
   Buat akun pegawai di Authentication > Users (centang auto-confirm).
2. **Backend**
   ```bash
   cd backend
   cp .env.example .env     # isi kunci Supabase
   npm install
   npm run dev              # cek http://localhost:4000/api/health
   ```
3. **Frontend**
   ```bash
   cd frontend
   npm install
   npm run dev              # http://localhost:5173
   ```

## Aturan penting
- Jangan commit `.env`, foto kartu stok, atau data asli apotek (repo harus privat).
- `SUPABASE_SERVICE_KEY` hanya boleh ada di backend.
- Satu cabang per fitur, gabung lewat pull request yang dibaca satu orang lain.
