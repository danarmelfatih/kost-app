# Entity Relationship Diagram (ERD)

Database: PostgreSQL. Skema dibuat oleh migrasi di
`backend/src/db/migrations/001`–`008`.

```mermaid
erDiagram
    users ||--o{ properties : "memiliki (owner_id)"
    users ||--o{ tenants : "akun penghuni (user_id)"
    users ||--o{ payments : "dikonfirmasi oleh (confirmed_by)"
    properties ||--o{ rooms : "punya (property_id)"
    rooms ||--o{ tenants : "ditempati (room_id)"
    rooms ||--o{ invoices : "terkait kamar (room_id)"
    tenants ||--o{ invoices : "ditagih (tenant_id)"
    invoices ||--o{ payments : "dibayar (invoice_id)"
    invoices ||--o{ reminder_logs : "diingatkan (invoice_id)"

    users {
        bigint id PK
        varchar name
        varchar email "unik, case-insensitive"
        varchar phone
        text password_hash "bcrypt"
        varchar role "owner | tenant"
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    properties {
        bigint id PK
        bigint owner_id FK
        varchar name
        text address
        varchar bank_name
        varchar bank_account
        varchar account_holder
        timestamptz created_at
        timestamptz updated_at
    }

    rooms {
        bigint id PK
        bigint property_id FK
        varchar room_number "unik per property"
        varchar room_type
        numeric price
        text facilities
        varchar status "kosong | terisi"
        timestamptz created_at
        timestamptz updated_at
    }

    tenants {
        bigint id PK
        bigint user_id FK
        bigint room_id FK
        date check_in_date
        smallint due_day "1-28"
        varchar status "aktif | keluar"
        date check_out_date
        timestamptz created_at
        timestamptz updated_at
    }

    invoices {
        bigint id PK
        bigint tenant_id FK
        bigint room_id FK
        smallint period_month "1-12"
        smallint period_year ">= 2024"
        numeric amount "dikunci saat dibuat"
        date due_date
        varchar status "belum_bayar | menunggu_konfirmasi | lunas | terlambat"
        timestamptz created_at
        timestamptz updated_at
    }

    payments {
        bigint id PK
        bigint invoice_id FK
        varchar method "transfer | tunai"
        numeric amount
        text proof_file_path "wajib untuk transfer"
        text note
        varchar status "menunggu | dikonfirmasi | ditolak"
        text rejection_reason
        bigint confirmed_by FK
        timestamptz confirmed_at
        timestamptz created_at
    }

    reminder_logs {
        bigint id PK
        bigint invoice_id FK
        varchar channel "email | whatsapp"
        varchar status "terkirim | gagal"
        text error_message
        timestamptz sent_at
    }
```

## Aturan & indeks penting

| Aturan | Implementasi |
| --- | --- |
| Email unik tanpa beda huruf besar/kecil | `UNIQUE INDEX users_email_unique ON users (lower(email))` |
| Satu kamar satu penghuni aktif | `UNIQUE INDEX tenants_one_active_per_room ... WHERE status='aktif'` |
| Satu akun satu penghuni aktif | `UNIQUE INDEX tenants_one_active_per_user ... WHERE status='aktif'` |
| Nomor kamar unik per kos | `UNIQUE (property_id, room_number)` |
| Satu tagihan per penghuni per bulan | `UNIQUE (tenant_id, period_month, period_year)` |
| Maks satu bukti `menunggu` per tagihan | `UNIQUE INDEX ... WHERE status='menunggu'` |
| Maks satu pembayaran `dikonfirmasi` per tagihan | `UNIQUE INDEX ... WHERE status='dikonfirmasi'` |
| Transfer wajib bukti | `CHECK (method <> 'transfer' OR proof_file_path IS NOT NULL)` |
| Penolakan wajib alasan | `CHECK (status <> 'ditolak' OR rejection_reason IS NOT NULL)` |
| Tanggal keluar ≥ tanggal masuk | `CHECK (check_out_date IS NULL OR check_out_date >= check_in_date)` |
| `due_day` valid di semua bulan | `CHECK (due_day BETWEEN 1 AND 28)` |
| `updated_at` otomatis | trigger `set_updated_at()` pada setiap tabel |

## Catatan desain

- **`invoices.room_id`** disimpan (denormalisasi) agar riwayat tagihan tetap
  menunjuk kamar yang benar walau penghuni sudah keluar/pindah.
- **`amount` tagihan dikunci** saat dibuat; perubahan harga kamar tidak
  mengubah tagihan lama.
- **`properties`** dipisah walau MVP satu kos per pemilik, untuk mendukung
  multi-kos tanpa perombakan skema.
- **`reminder_logs`** tidak punya kolom unik per hari; anti-duplikat dihitung
  di `reminder.service.js` (cek log harian WIB sebelum kirim).
- Status kamar (`kosong`/`terisi`) diubah oleh alur penghuni (masuk/checkout),
  bukan diketik manual.

> Untuk mengekspor gambar: tempel blok Mermaid di atas ke
> <https://mermaid.live> lalu simpan sebagai `docs/erd.png`.
