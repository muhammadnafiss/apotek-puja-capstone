-- Jalankan di Supabase: SQL Editor -> New query -> paste -> Run
-- CATATAN: sesuaikan kolom dengan data dictionary yang disepakati tim (24-25 Nov).

create table if not exists obat (
  id            bigint generated always as identity primary key,
  kode_obat     text generated always as ('OBT-' || lpad(id::text, 3, '0')) stored,
  nama          text not null,
  kategori      text,
  satuan        text default 'pcs',
  stok_awal     integer not null default 0 check (stok_awal >= 0),
  stok_minimum  integer not null default 10 check (stok_minimum >= 0),
  tanggal_ed    date,
  is_active     boolean not null default true,
  deleted_at    timestamptz,
  created_at    timestamptz default now()
);

create index if not exists idx_obat_is_active on obat (is_active);
create unique index if not exists idx_obat_nama_unique on obat (lower(trim(nama))) where is_active = true;

create table if not exists transaksi_stok (
  id                bigint generated always as identity primary key,
  obat_id           bigint not null references obat(id) on delete cascade,
  jenis             text not null check (jenis in ('masuk', 'keluar', 'arsip', 'pulihkan')),
  jumlah            integer not null check (
    (jenis in ('masuk', 'keluar') and jumlah > 0)
    or (jenis in ('arsip', 'pulihkan') and jumlah = 0)
  ),
  tanggal_transaksi date not null default current_date check (tanggal_transaksi <= current_date),
  tanggal_expired   date,
  catatan           text,
  user_id           uuid,
  created_at        timestamptz default now()
);

create index if not exists idx_transaksi_obat on transaksi_stok(obat_id);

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

create or replace function catat_transaksi(
  p_obat_id bigint,
  p_jenis text,
  p_jumlah integer,
  p_catatan text,
  p_user_id uuid,
  p_tanggal_transaksi date default current_date,
  p_tanggal_expired date default null
) returns integer
language plpgsql as $$
declare
  v_stok integer;
begin
  perform 1 from obat where id = p_obat_id for update;
  if not found then
    raise exception 'Obat tidak ditemukan';
  end if;

  if p_tanggal_transaksi > current_date then
    raise exception 'Tanggal transaksi tidak boleh melebihi hari ini';
  end if;

  if p_jenis = 'masuk' and p_tanggal_expired is not null and p_tanggal_expired < p_tanggal_transaksi then
    raise exception 'Tanggal kedaluwarsa tidak boleh lebih awal dari tanggal transaksi';
  end if;

  select stok_saat_ini into v_stok from stok_obat where id = p_obat_id;

  if p_jenis = 'keluar' and p_jumlah > v_stok then
    raise exception 'Stok tidak cukup (tersisa %)', v_stok;
  end if;

  insert into transaksi_stok (obat_id, jenis, jumlah, tanggal_transaksi, tanggal_expired, catatan, user_id)
  values (p_obat_id, p_jenis, p_jumlah, p_tanggal_transaksi, p_tanggal_expired, p_catatan, p_user_id);

  if p_jenis = 'masuk' and p_tanggal_expired is not null then
    update obat set tanggal_ed = p_tanggal_expired where id = p_obat_id;
  end if;

  return case when p_jenis = 'masuk' then v_stok + p_jumlah else v_stok - p_jumlah end;
end;
$$;


-- Hak akses untuk backend (secret key = role service_role)
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Pengaman: data stok hanya boleh diakses lewat backend, bukan langsung
-- memakai publishable key dari browser
revoke all on obat, transaksi_stok, stok_obat from anon, authenticated;
alter table obat enable row level security;
alter table transaksi_stok enable row level security;