# Auto-Cek

Dashboard pemantauan endpoint/API otomatis.

## Stack
- React + Vite
- Tailwind CSS v4
- Supabase (database, Edge Functions, scheduler, Realtime)
- Web Push notifications

## Development
```bash
npm install
npm run dev
```

Salin `.env.example` menjadi `.env.local` dan isi konfigurasi Supabase.

## Status
Fondasi frontend sedang disiapkan. Monitoring berjalan di backend, bukan bergantung pada tab browser yang terbuka. Target awal: 1–5 monitor dengan interval minimum 60 detik.

## Security
Jangan pernah menaruh Supabase service-role/secret key di frontend. Credentials target API harus diproses dan disimpan secara aman di backend.
