# Cozyverse

*Your little escape from the world.* Aplikasi relaksasi 3D orang pertama di browser: pilih tempat, duduk, lihat sekeliling, dan putar YouTube di layar yang ada di dalam dunianya. Dirancang untuk HP, dan naik kelas di desktop.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:5173
```

Mencoba dari HP di Wi-Fi yang sama: `npm run dev -- --host`, lalu buka alamat "Network" yang muncul di HP. Untuk rilis: `npm run build`, lalu unggah folder `dist/` ke hosting statis (HTTPS).

| Perintah | Fungsi |
| --- | --- |
| `npm run build` / `npm run preview` | Build produksi / melihat hasilnya |
| `npm run typecheck` | Cek TypeScript |
| `npm test` | Tes unit (parser tautan, konfigurasi, atmosfer, aset HP) |
| `npm run test:e2e` | Tes di Chrome terhadap hasil build (jalankan `npm run build` dulu). Bisa per grup: `player desktop places-a places-b mobile` |

Butuh Node 22.18+ dan browser dengan WebGL 2.

## Kontrol

Geser untuk melihat, scroll atau cubit untuk zoom, ketuk dua kali di area kosong untuk kembali ke tengah, ketuk benda untuk memakainya. `H` Zen Mode, `F` layar penuh, `Esc` keluar dari layar. Pintasan tidak aktif saat mengetik tautan.

## Kualitas dan HP

Kualitas dipilih otomatis saat pertama dibuka (HP selalu mulai dari Low) dan bisa diubah di Settings.

| | Low / Medium (HP) | High / Ultra (desktop) |
| --- | --- | --- |
| Model | `public/models/lite`, disederhanakan | `public/models` |
| Tekstur | setengah resolusi, tanpa peta roughness | 1024 px, PBR lengkap |
| Material | tanpa lapisan clearcoat/sheen | lengkap |
| Batas laju | sekitar 60 fps saat bergerak, 30 fps saat diam | mengikuti layar |

Terukur di emulasi HP 390x844 preset Low: 26 sampai 185 ribu segitiga dan 50 sampai 97 draw call per frame. Preset Medium, diukur di lima lokasi selain Ocean Retreat: 68 sampai 354 ribu segitiga dan 78 sampai 224 draw call. Angka ini dari emulasi di PC, belum dari HP fisik. Unduhan sekitar 0,6 MB untuk halaman depan dan 2,0 sampai 2,4 MB untuk lokasi pertama.

Mesh diam yang bermaterial sama digabung otomatis (`src/engine/merge.ts`). Resolusi turun sendiri bila perangkat tidak sanggup.

## Struktur

```
src/
  config/      daftar lokasi, cuaca, waktu, suara, video rekomendasi
  store/       state aplikasi (zustand, tersimpan di localStorage)
  engine/      Engine, kamera, post-processing, aset, kit bangunan, prop
    env/       satu file per lokasi (dimuat lazy)
    fx/        langit, hujan di kaca, api, kota, hutan, laut, tanah basah
  youtube/     IFrame Player API, parser tautan
  audio/       mixer 10 kanal, suara sintetis, lo-fi
  ui/          landing, loading, bar kontrol, panel
public/        model, tekstur, pratinjau (versi HP di subfolder lite)
assets-src/    skrip pembuat aset (Blender dan Python)
tests/         unit, e2e, alat ukur
```

### Menambah lokasi

1. Buat kelas di `src/engine/env/` yang mewarisi `Environment`: `build()` membangun ruang, `addScreen()` memasang layar YouTube, `hot()` membuat benda bisa diklik, `controls` mengisi panel, `tick()` menganimasikan.
2. Daftarkan di `env/registry.ts` dan `config/locations.ts`, lalu tambah `public/previews/<id>.webp`.
3. Tandai benda yang bergerak dengan `this.dyn(obj)`. Tanpa itu benda ikut digabung dan diam.

## YouTube

- Memakai YouTube IFrame Player API resmi. Iframe ditempatkan di belakang kanvas transparan (CSS3DRenderer di Chrome, Edge, dan Firefox desktop; transform 2D di perangkat sentuh dan Safari, karena di sana video dalam transform 3D bisa tampil hitam), sehingga benda di depan layar tetap menutupinya. Iframe dibuat sekali dan tidak pernah dipindah, jadi video tidak mengulang saat kamera bergerak atau lokasi berganti.
- Bila pemilik video melarang embed, jaringan memblokir YouTube, atau browser menahan autoplay, aplikasi menampilkan pesan yang jelas.
- Tes otomatis mengganti YouTube dengan tiruan. Tes itu membuktikan logika integrasi, bukan pemutaran YouTube yang sebenarnya.
- Daftar rekomendasi ada di `src/config/videos.ts`. Pemilik video bisa mencabut izin embed kapan saja.
- iPhone tidak mendukung layar penuh untuk halaman web biasa. Gunakan tombol layar penuh di pemutar YouTube.

## Aset dan lisensi

Semua model, tekstur, dan suara dibuat khusus untuk proyek ini lewat skrip, tidak ada aset pihak ketiga. Font Outfit dan Instrument Serif berlisensi SIL OFL, ikon Lucide berlisensi ISC.

Membuat ulang aset (opsional; perlu Python dengan numpy dan Pillow, serta Blender 5):

```bash
python assets-src/make_textures.py && python assets-src/make_foliage.py
bash assets-src/build.sh
python assets-src/make_lite.py      # versi HP, selalu paling akhir
```

## Dependensi utama

React, Three.js, Zustand, Framer Motion, Lucide, Tailwind CSS, Vite, TypeScript. Playwright dan gltfpack hanya dipakai saat pengembangan.
