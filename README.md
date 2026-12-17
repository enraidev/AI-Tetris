# AI TETRIS 3D — Infinity Bot for OBS & TikTok Live

Game **HTML5 Tetris 3D** bergaya *Tetris Effect* dengan efek **Three.js + UnrealBloom + Partikel 3D**, **Bot AI Infinity 24/7**, audio synth prosedural, dan layout vertikal **9:16** siap pakai untuk **OBS Studio / TikTok LIVE Studio**.

Tanpa perlu `npm install` atau build step — cukup taruh di XAMPP (`htdocs`) atau jalankan dengan Live Server!

---

## Fitur Utama
- **Grafik 3D Sinematik (Three.js + UnrealBloomPass):** Balok 3D bevel bercahaya, arena kaca neon, kamera 3D yang bergerak dinamis, *camera shake*, *shockwave*, laser sweep, dan ledakan partikel 3D saat *line clear*.
- **5 Tema Otomatis (Anti-Bosen):** *Cyber Neon*, *Synthwave*, *Emerald Core*, *Aurora Ice*, dan *Solar Flare* — berganti otomatis setiap naik level / ronde baru.
- **Bot AI Infinity 24/7:** Menggunakan algoritma *El-Tetris / Dellacherie heuristic* + evaluasi *Hold piece*, bermain halus langkah demi langkah, dan **auto-reboot** otomatis jika ronde selesai.
- **Mode OBS Clean (`?obs=1`):** Tampilan 9:16 bersih tanpa tombol bawah, langsung siap untuk **Browser Source** di OBS / TikTok LIVE Studio.
- **Fullscreen & Android Ready:** Tombol Fullscreen (`F`) langsung di layar dan mendukung kontrol sentuh/swipe di Android saat mode Main Manual (`PLAY`).
- **Siap Integrasi TikTok Live / TikFinity:** Tersedia API global `window.AITetris.addGarbage(1)` dan `window.AITetris.nextTheme()`.

---

## Cara Install & Jalankan (Super Mudah)

### Opsi 1: Pakai XAMPP
1. Download / clone repo ini ke folder:
   ```
   C:\xampp\htdocs\enrai-tetris
   ```
2. Jalankan **Apache** di XAMPP Control Panel.
3. Buka di browser:
   ```
   http://localhost/enrai-tetris/
   ```

### Opsi 2: Pakai VS Code Live Server / Static Server
1. Buka folder `enrai-tetris` di VS Code.
2. Klik kanan `index.html` → **Open with Live Server** (atau jalankan `npx serve .`).

---

## Cara Pasang di OBS Studio / TikTok LIVE Studio
1. Tambahkan Source baru → **Browser Source**.
2. Masukkan URL dengan parameter OBS Clean Mode:
   ```
   http://localhost/enrai-tetris/?obs=1&speed=normal
   ```
3. Atur resolusi:
   - **Width:** `1080`
   - **Height:** `1920`
   - **FPS:** `60`
4. Centang **Control audio via OBS** jika ingin mengatur volume SFX langsung di mixer OBS.

### Parameter URL yang Didukung
| Parameter | Pilihan | Keterangan |
| --- | --- | --- |
| `?obs=1` | `1` / `0` | Sembunyikan tombol kontrol bawah untuk tampilan live bersih |
| `?speed=normal` | `slow`, `normal`, `fast`, `turbo` | Kecepatan bermain Bot AI |
| `?theme=0` | `0` – `4` | Pilih tema awal (0: Cyber Neon, 1: Synthwave, 2: Emerald, 3: Aurora, 4: Solar) |
| `?mode=bot` | `bot`, `play` | Mulai sebagai AI Bot otomatis atau Main Manual |
| `?mute=1` | `1` / `0` | Mulai tanpa suara |

---

## Shortcut Keyboard
- `P` — Pause / Resume game
- `F` — Toggle Fullscreen
- `H` / `ESC` — Toggle / Keluar dari OBS Clean Mode (bisa juga klik `EXIT OBS` di pojok kanan bawah atau double-click layar)
- `B` — Toggle **AI Bot ∞** / **Manual Play**
- `S` — Ganti kecepatan Bot (`SLOW` / `NORMAL` / `FAST` / `TURBO`)
- `T` — Ganti tema 3D
- `M` — Mute / Unmute audio SFX
- `G` — Simulasi Gift Attack (`+1 Garbage Line`)
- **Kontrol Manual (saat Bot OFF):** Panah Kiri/Kanan/Bawah, Panah Atas / `X` (Putar), `Space` (Hard Drop), `C` / `Shift` (Hold)
