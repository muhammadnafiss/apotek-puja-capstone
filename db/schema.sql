-- Jalankan di Supabase: SQL Editor -> New query -> paste -> Run
-- CATATAN: sesuaikan kolom dengan data dictionary yang disepakati tim (24-25 Nov).

create table if not exists obat (
  id            bigint generated always as identity primary key,
  nama          text not null,
  kategori      text,
  satuan        text default 'pcs',
  stok_awal     integer not null default 0 check (stok_awal >= 0),
  stok_minimum  integer not null default 10 check (stok_minimum >= 0),
  tanggal_ed    date,
  created_at    timestamptz default now()
);

create table if not exists transaksi_stok (
  id          bigint generated always as identity primary key,
  obat_id     bigint not null references obat(id) on delete cascade,
  jenis       text not null check (jenis in ('masuk', 'keluar')),
  jumlah      integer not null check (jumlah > 0),
  catatan     text,
  user_id     uuid,
  created_at  timestamptz default now()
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
  group by o.id
)
select id, nama, kategori, satuan, stok_awal, stok_minimum, tanggal_ed, stok_saat_ini,
  case
    when stok_saat_ini <= 0 then 'habis'
    when stok_saat_ini <= stok_minimum then 'menipis'
    else 'aman'
  end as status
from agg;

create or replace function catat_transaksi(
  p_obat_id bigint, p_jenis text, p_jumlah integer, p_catatan text, p_user_id uuid
) returns integer
language plpgsql as $$
declare
  v_stok integer;
begin
  perform 1 from obat where id = p_obat_id for update;
  if not found then
    raise exception 'Obat tidak ditemukan';
  end if;

  select stok_saat_ini into v_stok from stok_obat where id = p_obat_id;

  if p_jenis = 'keluar' and p_jumlah > v_stok then
    raise exception 'Stok tidak cukup (tersisa %)', v_stok;
  end if;

  insert into transaksi_stok (obat_id, jenis, jumlah, catatan, user_id)
  values (p_obat_id, p_jenis, p_jumlah, p_catatan, p_user_id);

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