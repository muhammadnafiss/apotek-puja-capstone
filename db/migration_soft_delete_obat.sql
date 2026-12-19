-- Jalankan di Supabase: SQL Editor -> New query -> paste -> Run
-- Menambahkan dukungan Soft Delete (Arsip) sebelum Hard Delete pada tabel obat

alter table obat
  add column if not exists is_active boolean not null default true,
  add column if not exists deleted_at timestamptz;

create index if not exists idx_obat_is_active on obat (is_active);

-- Ganti unique index nama obat agar hanya berlaku untuk obat yang masih aktif
drop index if exists idx_obat_nama_unique;
create unique index if not exists idx_obat_nama_unique
  on obat (lower(trim(nama)))
  where is_active = true;

-- Perbarui view stok_obat agar hanya menampilkan obat aktif (is_active = true)
create or replace view stok_obat as
with agg as (
  select o.*,
    o.stok_awal
      + coalesce(sum(case when t.jenis = 'masuk'  then t.jumlah end), 0)
      - coalesce(sum(case when t.jenis = 'keluar' then t.jumlah end), 0) as stok_saat_ini
  from obat o
  left join transaksi_stok t on t.obat_id = o.id
  where o.is_active = true
  group by o.id
)
select id, nama, kategori, satuan, stok_awal, stok_minimum, tanggal_ed, stok_saat_ini,
  case
    when stok_saat_ini <= 0 then 'habis'
    when stok_saat_ini <= stok_minimum then 'menipis'
    else 'aman'
  end as status,
  kode_obat
from agg;

-- Izinkan pencatatan otomatis aktivitas arsip & pulihkan di transaksi_stok
alter table transaksi_stok drop constraint if exists transaksi_stok_jenis_check;
alter table transaksi_stok
  add constraint transaksi_stok_jenis_check
  check (jenis in ('masuk', 'keluar', 'arsip', 'pulihkan'));

alter table transaksi_stok drop constraint if exists transaksi_stok_jumlah_check;
alter table transaksi_stok
  add constraint transaksi_stok_jumlah_check
  check (
    (jenis in ('masuk', 'keluar') and jumlah > 0)
    or (jenis in ('arsip', 'pulihkan') and jumlah = 0)
  );
