-- Skema PostgreSQL Apotek Puja (mengikuti Data Dictionary tim, A26-CS168)
-- Jalankan: npm run db:migrate (di folder backend)  -- aman dijalankan berulang kali

create table if not exists users (
  id             bigint generated always as identity primary key,
  email          text not null unique,
  password_hash  text not null,
  nama           text not null default 'Pegawai',
  created_at     timestamptz not null default now()
);

create sequence if not exists obat_kode_seq;

create table if not exists obat (
  id               bigint generated always as identity primary key,
  id_obat          text not null unique
                     default ('OBT-' || lpad(nextval('obat_kode_seq')::text, 3, '0')),
  nama_obat        text not null,
  kategori         text not null
                     check (kategori in ('Tablet/Kapsul','Sirup/Cair','Salep/Krim','Obat Tetes','Alkes/Lainnya')),
  -- Satuan baku. 'Ampul' dan 'Vial' DIUSULKAN karena ada di kartu stok asli (perlu disepakati tim).
  satuan           text not null
                     check (satuan in ('Strip','Tablet','Botol','Box','Ampul','Vial')),
  stok_awal        integer not null default 0 check (stok_awal >= 0),
  stok_minimum     integer not null default 10 check (stok_minimum >= 0),
  tanggal_expired  date,
  created_at       timestamptz not null default now()
);

-- Nama obat tidak boleh duplikat (tidak peduli huruf besar/kecil)
create unique index if not exists uq_obat_nama on obat (lower(btrim(nama_obat)));

create table if not exists transaksi_stok (
  id                 bigint generated always as identity primary key,
  obat_id            bigint not null references obat(id) on delete cascade,
  jenis_transaksi    text not null check (jenis_transaksi in ('masuk','keluar')),
  jumlah             integer not null check (jumlah > 0),
  tanggal_transaksi  date not null,
  tanggal_expired    date,
  catatan            text,
  user_id            bigint references users(id) on delete set null,
  created_at         timestamptz not null default now()
);

create index if not exists idx_transaksi_obat on transaksi_stok (obat_id, tanggal_transaksi);

-- Stok tersedia & status dihitung otomatis dari stok_awal + transaksi
create or replace view stok_obat as
with agg as (
  select o.id, o.id_obat, o.nama_obat, o.kategori, o.satuan, o.stok_awal, o.stok_minimum,
    coalesce(
      (select t.tanggal_expired from transaksi_stok t
        where t.obat_id = o.id and t.jenis_transaksi = 'masuk' and t.tanggal_expired is not null
        order by t.tanggal_transaksi desc, t.id desc limit 1),
      o.tanggal_expired
    ) as tanggal_expired,
    o.stok_awal
      + coalesce((select sum(jumlah) from transaksi_stok t where t.obat_id = o.id and t.jenis_transaksi = 'masuk'), 0)
      - coalesce((select sum(jumlah) from transaksi_stok t where t.obat_id = o.id and t.jenis_transaksi = 'keluar'), 0)
      as stok_tersedia
  from obat o
)
select id, id_obat, nama_obat, kategori, satuan, stok_awal, stok_minimum, tanggal_expired,
  stok_tersedia::integer as stok_tersedia,
  case
    when stok_tersedia <= 0 then 'habis'
    when stok_tersedia <= stok_minimum then 'menipis'
    else 'aman'
  end as status_stok
from agg;

-- Catat transaksi secara atomik (kunci baris obat -> aman dari transaksi bersamaan)
create or replace function catat_transaksi(
  p_obat_id bigint, p_jenis text, p_jumlah integer, p_tanggal date,
  p_expired date, p_catatan text, p_user_id bigint
) returns integer
language plpgsql as $$
declare
  v_stok integer;
begin
  perform 1 from obat where id = p_obat_id for update;
  if not found then
    raise exception 'Obat tidak ditemukan';
  end if;
  if p_jenis not in ('masuk','keluar') then
    raise exception 'Jenis transaksi harus masuk atau keluar';
  end if;
  if p_jumlah is null or p_jumlah <= 0 then
    raise exception 'Jumlah harus lebih dari 0';
  end if;
  if p_tanggal is null or p_tanggal > current_date then
    raise exception 'Tanggal transaksi tidak boleh melebihi hari ini';
  end if;
  if p_jenis = 'masuk' and p_expired is null then
    raise exception 'Tanggal expired wajib diisi untuk transaksi masuk';
  end if;
  if p_expired is not null and p_expired < p_tanggal then
    raise exception 'Tanggal expired tidak boleh sebelum tanggal transaksi';
  end if;

  select stok_tersedia into v_stok from stok_obat where id = p_obat_id;

  if p_jenis = 'keluar' and p_jumlah > v_stok then
    raise exception 'Stok tidak cukup (tersisa %)', v_stok;
  end if;

  insert into transaksi_stok (obat_id, jenis_transaksi, jumlah, tanggal_transaksi, tanggal_expired, catatan, user_id)
  values (p_obat_id, p_jenis, p_jumlah, p_tanggal, p_expired, p_catatan, p_user_id);

  return case when p_jenis = 'masuk' then v_stok + p_jumlah else v_stok - p_jumlah end;
end;
$$;
