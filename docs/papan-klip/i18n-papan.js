/* Kamus tambahan Papan Klip Hara.
   Dipisahkan dari logika layar agar penerjemahan dapat diperiksa mandiri.
   Format: satu pasangan per baris, dipisahkan tab. */

const EN_TSV = `Browser ini tidak mengizinkan membaca clipboard. Tempel teks secara manual.	This browser does not allow reading the clipboard. Paste the text manually.
Dari Papan Klip	From Clipboard
Tugas dari Papan Klip	Task from Clipboard
Tugas dibuat dari klip	Task created from clip
Catatan dibuat dari klip	Note created from clip
Teks disalin — siap dibagikan	Text copied — ready to share
Berbagi tidak tersedia	Sharing is unavailable
Sering dipakai	Frequently used
Sensitif	Sensitive
Konten terenkripsi	Encrypted content
(tanpa isi)	(empty)
Buka koleksi untuk melihat isi	Unlock the collection to view this content
{n}× disalin	Copied {n}×
Pilih item	Select item
Aksi teks	Text actions
Tidak ada klip yang cocok	No matching clips
Belum ada klip	No clips yet
Coba kata kunci atau filter lain.	Try another keyword or filter.
Tekan “Ambil dari clipboard” atau tulis teks pertama Anda.	Tap “Get from clipboard” or write your first text.
Ambil dari clipboard	Get from clipboard
Aksi pilihan	Selection actions
Gabungkan	Merge
Ke antrean	Add to queue
Koleksi	Collection
Semua tipe	All types
Semua koleksi	All collections
Pencarian dan filter	Search and filters
Cari klip, judul, atau tag…	Search clips, titles, or tags…
Cari klip	Search clips
Pencarian kemiripan offline	Offline similarity search
Filter tipe	Filter by type
Filter koleksi	Filter by collection
Filter tanggal	Filter by date
Semua waktu	All time
24 jam	24 hours
7 hari	7 days
30 hari	30 days
Paling sering	Most used
{n} klip	{n} clips
Tulis manual	Write manually
Cari templat…	Search templates…
Cari templat	Search templates
{n} templat	{n} templates
Templat baru	New template
{n}× dipakai	Used {n}×
Belum ada templat	No templates yet
Buat templat dengan variabel seperti {{nama}}, {{tanggal}}, atau {{clipboard}}.	Create a template with variables such as {{nama}}, {{tanggal}}, or {{clipboard}}.
Buat templat	Create template
{n} item	{n} items
Terbuka	Unlocked
Biometrik	Biometric
Proteksi PIN	PIN protection
Aktifkan biometrik	Enable biometric
Koleksi saya	My collections
Koleksi baru	New collection
Belum ada koleksi. Kelompokkan klip lintas tipe sesuai kebutuhan Anda.	No collections yet. Group clips across types to fit your workflow.
Koleksi otomatis	Automatic collections
Belum ada cukup data	Not enough data yet
Teks serupa	Similar text
Dikelompokkan offline	Grouped offline
Grup {n}	Group {n}
klip	clip
Antrean tempel	Paste queue
Salin berurutan tanpa kembali ke daftar. Item terkunci dilewati.	Copy items in order without returning to the list. Locked items are skipped.
Tempel berikutnya	Paste next
Hapus dari antrean	Remove from queue
Antrean kosong	Queue is empty
Pilih beberapa klip lalu pilih “Ke antrean”.	Select clips, then choose “Add to queue”.
Perekaman & privasi	Capture & privacy
Jeda perekaman	Pause capture
Berhenti menerima klip baru dari clipboard dan berbagi sampai diaktifkan lagi.	Stop accepting new clips from the clipboard and sharing until re-enabled.
Simpan teks yang dibagikan ke Hara	Save text shared to Hara
Teks dari Android Share Sheet ikut masuk Papan Klip.	Text from the Android Share Sheet is added to Clipboard.
Tawarkan simpan saat menyalin di Hara	Offer to save when copying in Hara
`;
const EN_TSV_2 = `Munculkan tindakan simpan setelah Anda menyalin teks dari catatan atau modul Hara.	Show a save action after you copy text from a note or another Hara module.
Deteksi konten sensitif	Detect sensitive content
Tandai kemungkinan kata sandi, OTP, token, kunci privat, dan nomor kartu.	Flag possible passwords, OTPs, tokens, private keys, and card numbers.
Samarkan konten sensitif	Mask sensitive content
Pratinjau ditutup sampai Anda mengetuk ikon mata.	Previews stay hidden until you tap the eye icon.
Batas jumlah klip	Clip limit
Kedaluwarsa otomatis	Automatic expiry
Klip yang disematkan tidak dihapus otomatis.	Pinned clips are not deleted automatically.
Tidak pernah	Never
90 hari	90 days
1 tahun	1 year
Kecualikan tipe	Exclude types
Tipe terpilih tidak disimpan dari clipboard atau berbagi.	Selected types are not saved from the clipboard or sharing.
Enkripsi & cadangan	Encryption & backup
Enkripsi seluruh penyimpanan	Encrypt all storage
Meminta frasa sandi setiap kali Papan Klip dibuka. Tanpa frasa, data tidak dapat dipulihkan.	Requires the passphrase each time Clipboard opens. Without it, data cannot be recovered.
Kunci sekarang	Lock now
Ganti frasa	Change passphrase
Ekspor semua klip dan templat. Koleksi terproteksi harus dibuka dahulu.	Export all clips and templates. Protected collections must be unlocked first.
Perilaku & pemeliharaan	Behavior & maintenance
Judul otomatis	Automatic titles
Buat judul ringkas dari isi klip baru.	Create a concise title from new clip content.
Ringkasan otomatis	Automatic summaries
Simpan ringkasan lokal untuk pratinjau dan pencarian.	Save a local summary for previews and search.
Kunci koleksi otomatis	Auto-lock collections
Hapus semua data Papan Klip	Delete all Clipboard data
Tidak dapat diurungkan. Cadangkan dahulu bila perlu.	This cannot be undone. Back up first if needed.
Hapus semua	Delete all
Papan Klip tidak memantau clipboard di latar belakang. Gunakan “Ambil dari clipboard”, bagikan teks ke Hara, atau tile Papan Klip di Android.	Clipboard does not monitor the clipboard in the background. Use “Get from clipboard”, share text to Hara, or use the Clipboard tile on Android.
Papan Klip terkunci	Clipboard is locked
Seluruh penyimpanan dienkripsi dengan frasa sandi Anda.	All storage is encrypted with your passphrase.
Buka Papan Klip	Unlock Clipboard
Memuat Papan Klip…	Loading Clipboard…
Papan Klip	Clipboard
{n} klip · {t} templat · tersimpan lokal	{n} clips · {t} templates · stored locally
Perekaman dijeda. Ambil manual tetap dapat digunakan.	Capture is paused. Manual capture remains available.
Bagian Papan Klip	Clipboard sections
Klip	Clips
Setelan	Settings
Ubah klip	Edit clip
Tulis klip	Write clip
Tag (pisahkan dengan koma)	Tags (comma separated)
mis. kerja, alamat	e.g. work, address
Terdeteksi: {tipe}	Detected: {tipe}
{n} karakter	{n} characters
Detail klip	Clip details
Klip tidak ditemukan.	Clip not found.
Klip terproteksi	Protected clip
Buka koleksi terproteksi untuk melihat dan menyalin konten ini.	Unlock the protected collection to view and copy this content.
Tanpa spasi	Without spaces
Kalimat	Sentences
{n} mnt	{n} min
Disalin	Copied
{n}×	{n}×
Kedaluwarsa	Expires
Riwayat versi ({n})	Version history ({n})
Bukan templat	Not a template
Jadikan templat	Make template
Jadi catatan	Turn into note
Jadi tugas	Turn into task
Jadi bookmark	Turn into bookmark
Kirim ke asisten	Send to assistant
Aksi teks & rantai	Text actions & chain
Susun beberapa tindakan. Pratinjau dan statistik diperbarui sebelum Anda menyimpan.	Chain several actions. Preview and statistics update before you save.
Hapus langkah	Remove step
Belum ada tindakan. Pilih dari daftar di bawah.	No actions yet. Pick one from the list below.
Abaikan huruf besar/kecil	Ignore case
Pangkas tepi saat dedup	Trim edges when deduplicating
Simpan duplikat	Keep duplicate
Pertama	First
Terakhir	Last
Arah natural	Natural sort direction
Langkah berhenti: {galat}	Chain stopped: {galat}
{k} karakter · {w} kata · {b} baris	{k} characters · {w} words · {b} lines
Urungkan langkah	Undo step
Salin hasil	Copy result
Simpan sebagai klip baru	Save as new clip
Ganti asli	Replace original
Gabungkan {n} klip	Merge {n} clips
Urutan mengikuti pilihan Anda. Hasil menjadi klip baru; klip asli tetap ada.	Order follows your selection. The result becomes a new clip; originals are kept.
Pemisah	Separator
Baris baru	New line
Koma	Comma
Pemisah kustom	Custom separator
Simpan sebagai klip	Save as clip
Pakai templat	Use template
Templat tidak ditemukan.	Template not found.
Isi variabel sebelum menyalin. {{tanggal}} dan {{waktu}} terisi otomatis.	Fill variables before copying. {{tanggal}} and {{waktu}} are filled automatically.
Baca dari clipboard	Read from clipboard
Nama penerima	Recipient name
Templat ini tidak memiliki variabel.	This template has no variables.
Buka koleksi terproteksi	Unlock protected collection
Proteksi koleksi dengan PIN	Protect collection with PIN
PIN 4–12 karakter. Isi dan judul item akan dienkripsi; lupa PIN berarti tidak dapat memulihkan isi.	PIN must be 4–12 characters. Item content and titles are encrypted; forgetting the PIN means the content cannot be recovered.
Masukkan PIN untuk membuka koleksi ini.	Enter the PIN to unlock this collection.
Gunakan biometrik	Use biometric
Proteksi	Protect
Ubah nama koleksi	Rename collection
mis. Alamat & tautan kerja	e.g. Addresses & work links
Langsung proteksi dengan PIN	Protect with a PIN now
Tambah ke koleksi	Add to collection
terkunci	locked
Belum ada koleksi.	No collections yet.
Ekspor Papan Klip	Export Clipboard
Cadangan memuat semua klip, templat, koleksi, dan setelan. Koleksi terproteksi harus dibuka dahulu.	The backup includes all clips, templates, collections, and settings. Protected collections must be unlocked first.
Enkripsi dengan frasa sandi	Encrypt with a passphrase
Impor Papan Klip	Import Clipboard
Berkas cadangan	Backup file
Frasa sandi (jika terenkripsi)	Passphrase (if encrypted)
Gabungkan tanpa duplikat	Merge without duplicates
Ganti semua data	Replace all data
Aktifkan enkripsi lokal	Enable local encryption
Ganti frasa sandi	Change passphrase
Matikan enkripsi lokal	Disable local encryption
Frasa minimal 8 karakter. Hara tidak dapat memulihkan data jika frasa hilang.	Passphrase must be at least 8 characters. Hara cannot recover data if the passphrase is lost.
Masukkan frasa yang berlaku untuk memverifikasi perubahan.	Enter the current passphrase to verify this change.
Frasa saat ini	Current passphrase
Frasa baru	New passphrase
Ulangi frasa baru	Repeat new passphrase
Matikan enkripsi	Disable encryption
Konten terkunci	Content is locked
Disalin ke clipboard	Copied to clipboard
Gagal menyalin ke clipboard	Failed to copy to clipboard
Browser tidak dapat membaca clipboard. Tempel teks pada kolom isi.	The browser cannot read the clipboard. Paste text into the content field.
Clipboard kosong	Clipboard is empty
Perekaman sedang dijeda	Capture is paused
Klip sensitif terdeteksi — pratinjau disamarkan	Sensitive clip detected — preview masked
Sudah ada — jumlah pemakaian diperbarui	Already saved — usage count updated
Klip disimpan	Clip saved
Tidak dapat membaca clipboard. Tempel teks secara manual.	Cannot read the clipboard. Paste the text manually.
Buka kunci koleksi terlebih dahulu	Unlock the collection first
Gagal membuka Papan Klip	Failed to open Clipboard
Klip tidak disimpan.	Clip was not saved.
Klip sensitif terdeteksi	Sensitive clip detected
Klip diperbarui	Clip updated
PIN minimal 4 karakter.	PIN must be at least 4 characters.
PIN tidak sama.	PINs do not match.
Koleksi terproteksi	Collection protected
Koleksi dibuka	Collection unlocked
Koleksi diperbarui	Collection updated
Hasil templat disimpan	Template result saved
Pilih berkas cadangan.	Choose a backup file.
Impor selesai: {n} item	Import complete: {n} items
Frasa tidak sama.	Passphrases do not match.
Enkripsi lokal aktif	Local encryption enabled
Frasa diganti	Passphrase changed
Enkripsi lokal dimatikan	Local encryption disabled
Klip diduplikasi	Clip duplicated
Hapus klip	Delete clip
Hapus “{judul}”? Tindakan ini tidak dapat diurungkan.	Delete “{judul}”? This cannot be undone.
Hapus klip terpilih	Delete selected clips
Hapus {n} klip? Tindakan ini tidak dapat diurungkan.	Delete {n} clips? This cannot be undone.
Hasil gabungan disalin	Merged result copied
Gabungan disimpan	Merged clip saved
Dihapus dari templat	Removed from templates
Ditambahkan ke templat	Added to templates
Hasil templat disalin	Template result copied
hasil	result
Hasil disimpan sebagai klip baru	Result saved as a new clip
Klip asli diperbarui — versi lama disimpan	Original clip updated — previous version saved
Koleksi sudah terbuka	Collection is already unlocked
Koleksi dikunci	Collection locked
Biometrik diaktifkan	Biometric enabled
Hapus koleksi	Delete collection
Hapus koleksi “{nama}”? Klip di dalamnya tidak dihapus.	Delete collection “{nama}”? Clips inside are not deleted.
Berikutnya: {judul}	Next: {judul}
Hapus semua data	Delete all data
Semua klip, templat, koleksi, dan antrean akan dihapus permanen.	All clips, templates, collections, and the queue will be permanently deleted.
Versi dipulihkan	Version restored
Simpan salinan ke Papan Klip?	Save this copy to Clipboard?
Hapus spasi berlebih	Remove extra spaces
Pangkas spasi tepi baris	Trim line edges
Hapus baris kosong	Remove blank lines
HURUF BESAR	UPPERCASE
huruf kecil	lowercase
Huruf Judul	Title Case
Huruf kalimat	Sentence case
bALIK hURUF	tOGGLE cASE
Hapus baris duplikat	Remove duplicate lines
Urutkan baris A–Z	Sort lines A–Z
Urutkan baris Z–A	Sort lines Z–A
Urutkan natural	Natural sort
Balik teks	Reverse text
Balik urutan kata	Reverse word order
Balik urutan baris	Reverse line order
Format JSON	Format JSON
Ringkas JSON	Minify JSON
Hapus parameter pelacak URL	Remove URL tracking parameters
Ekstrak URL	Extract URLs
Ekstrak email	Extract emails
Struktur	Structure
URL	URL
Email	Email
JSON	JSON
Kunci privat	Private key
Kata sandi / kredensial	Password / credential
Token akses	Access token
Nomor kartu	Card number
Kode OTP	OTP code
Item terlindungi	Protected item
Sembunyikan	Hide
Tampilkan	Show
Ubah	Edit
Salin	Copy
Hapus	Delete
Buka kunci	Unlock
Kunci	Lock
Naik	Move up
Turun	Move down
Tutup	Close
Detail	Details
Pakai	Use
Lihat	View
Ubah nama	Rename
Batal	Cancel
Simpan	Save
Terapkan	Apply
Reset	Reset
Pratinjau	Preview
Sebelum	Before
Sesudah	After
Baris	Lines
Spasi	Whitespace
Huruf	Case
Balik	Reverse
Telepon	Phone
Warna	Color
Tanggal	Date
Kode	Code
Markdown	Markdown
Teks	Text
`;
const JA_TSV = `Browser ini tidak mengizinkan membaca clipboard. Tempel teks secara manual.	このブラウザではクリップボードを読み取れません。テキストを手動で貼り付けてください。
Dari Papan Klip	クリップボードから
Tugas dari Papan Klip	クリップボードのタスク
Tugas dibuat dari klip	クリップからタスクを作成しました
Catatan dibuat dari klip	クリップからノートを作成しました
Teks disalin — siap dibagikan	テキストをコピーしました — 共有できます
Berbagi tidak tersedia	共有は利用できません
Sering dipakai	よく使う
Sensitif	機密
Konten terenkripsi	暗号化されたコンテンツ
(tanpa isi)	（空）
Buka koleksi untuk melihat isi	コレクションのロックを解除して内容を表示
{n}× disalin	{n}回コピー
Pilih item	アイテムを選択
Aksi teks	テキスト操作
Tidak ada klip yang cocok	一致するクリップがありません
Belum ada klip	クリップはまだありません
Coba kata kunci atau filter lain.	別のキーワードまたはフィルターを試してください。
Tekan “Ambil dari clipboard” atau tulis teks pertama Anda.	「クリップボードから取得」をタップするか、最初のテキストを入力してください。
Ambil dari clipboard	クリップボードから取得
Aksi pilihan	選択操作
Gabungkan	結合
Ke antrean	キューに追加
Koleksi	コレクション
Semua tipe	すべての種類
Semua koleksi	すべてのコレクション
Pencarian dan filter	検索とフィルター
Cari klip, judul, atau tag…	クリップ・タイトル・タグを検索…
Cari klip	クリップを検索
Pencarian kemiripan offline	オフライン類似検索
Filter tipe	種類で絞り込み
Filter koleksi	コレクションで絞り込み
Filter tanggal	日付で絞り込み
Semua waktu	全期間
24 jam	24時間
7 hari	7日間
30 hari	30日間
Paling sering	使用頻度順
{n} klip	{n}件のクリップ
Tulis manual	手動で入力
Cari templat…	テンプレートを検索…
Cari templat	テンプレートを検索
{n} templat	{n}件のテンプレート
Templat baru	新しいテンプレート
{n}× dipakai	{n}回使用
Belum ada templat	テンプレートはまだありません
Buat templat dengan variabel seperti {{nama}}, {{tanggal}}, atau {{clipboard}}.	{{nama}}、{{tanggal}}、{{clipboard}}などの変数を使ってテンプレートを作成できます。
Buat templat	テンプレートを作成
{n} item	{n}件
Terbuka	ロック解除済み
Biometrik	生体認証
Proteksi PIN	PIN保護
Aktifkan biometrik	生体認証を有効化
Koleksi saya	マイコレクション
Koleksi baru	新しいコレクション
Belum ada koleksi. Kelompokkan klip lintas tipe sesuai kebutuhan Anda.	コレクションはまだありません。種類をまたいでクリップを整理できます。
Koleksi otomatis	自動コレクション
Belum ada cukup data	データがまだ不足しています
Teks serupa	類似テキスト
Dikelompokkan offline	オフラインでグループ化
Grup {n}	グループ{n}
klip	クリップ
Antrean tempel	ペーストキュー
Salin berurutan tanpa kembali ke daftar. Item terkunci dilewati.	一覧に戻らず順番にコピーします。ロックされたアイテムはスキップします。
Tempel berikutnya	次を貼り付け
Hapus dari antrean	キューから削除
Antrean kosong	キューは空です
Pilih beberapa klip lalu pilih “Ke antrean”.	クリップを選び、「キューに追加」をタップしてください。
Perekaman & privasi	記録とプライバシー
Jeda perekaman	記録を一時停止
Berhenti menerima klip baru dari clipboard dan berbagi sampai diaktifkan lagi.	再開するまでクリップボードと共有からの新規クリップを停止します。
Simpan teks yang dibagikan ke Hara	Haraに共有したテキストを保存
Teks dari Android Share Sheet ikut masuk Papan Klip.	Android共有シートのテキストをクリップボードに保存します。
Tawarkan simpan saat menyalin di Hara	Hara内でコピー時に保存を提案
Munculkan tindakan simpan setelah Anda menyalin teks dari catatan atau modul Hara.	ノートや他のHaraモジュールでコピーした後、保存操作を表示します。
Deteksi konten sensitif	機密コンテンツを検出
Tandai kemungkinan kata sandi, OTP, token, kunci privat, dan nomor kartu.	パスワード、OTP、トークン、秘密鍵、カード番号の可能性を検出します。
Samarkan konten sensitif	機密コンテンツをマスク
Pratinjau ditutup sampai Anda mengetuk ikon mata.	目のアイコンをタップするまでプレビューを隠します。
Batas jumlah klip	クリップ数の上限
Kedaluwarsa otomatis	自動期限切れ
Klip yang disematkan tidak dihapus otomatis.	ピン留めしたクリップは自動削除されません。
Tidak pernah	なし
90 hari	90日間
1 tahun	1年
Kecualikan tipe	種類を除外
Tipe terpilih tidak disimpan dari clipboard atau berbagi.	選択した種類はクリップボードや共有から保存されません。
Enkripsi & cadangan	暗号化とバックアップ
Enkripsi seluruh penyimpanan	全ストレージを暗号化
Meminta frasa sandi setiap kali Papan Klip dibuka. Tanpa frasa, data tidak dapat dipulihkan.	クリップボードを開くたびにパスフレーズを要求します。パスフレーzがないとデータを復元できません。
Kunci sekarang	今すぐロック
Ganti frasa	パスフレーズを変更
Ekspor semua klip dan templat. Koleksi terproteksi harus dibuka dahulu.	すべてのクリップとテンプレートを書き出します。保護されたコレクションは先にロック解除が必要です。
Perilaku & pemeliharaan	動作とメンテナンス
Judul otomatis	自動タイトル
Buat judul ringkas dari isi klip baru.	新しいクリップの内容から簡潔なタイトルを作成します。
Ringkasan otomatis	自動要約
Simpan ringkasan lokal untuk pratinjau dan pencarian.	プレビューと検索用にローカル要約を保存します。
Kunci koleksi otomatis	コレクションの自動ロック
Hapus semua data Papan Klip	クリップボードの全データを削除
Tidak dapat diurungkan. Cadangkan dahulu bila perlu.	元に戻せません。必要なら先にバックアップしてください。
Hapus semua	すべて削除
Papan Klip tidak memantau clipboard di latar belakang. Gunakan “Ambil dari clipboard”, bagikan teks ke Hara, atau tile Papan Klip di Android.	クリップボードはバックグラウンドで監視しません。「クリップボードから取得」、Haraへの共有、Androidのタイルをご利用ください。
Papan Klip terkunci	クリップボードはロックされています
Seluruh penyimpanan dienkripsi dengan frasa sandi Anda.	全ストレージがパスフレーズで暗号化されています。
Buka Papan Klip	クリップボードのロックを解除
Memuat Papan Klip…	クリップボードを読み込み中…
Papan Klip	クリップボード
{n} klip · {t} templat · tersimpan lokal	{n}件のクリップ · {t}件のテンプレート · ローカル保存
Perekaman dijeda. Ambil manual tetap dapat digunakan.	記録は一時停止中です。手動取得は利用できます。
Bagian Papan Klip	クリップボードのセクション
Klip	クリップ
Setelan	設定
Ubah klip	クリップを編集
Tulis klip	クリップを入力
Tag (pisahkan dengan koma)	タグ（カンマ区切り）
mis. kerja, alamat	例: 仕事, 住所
Terdeteksi: {tipe}	検出: {tipe}
{n} karakter	{n}文字
Detail klip	クリップの詳細
Klip tidak ditemukan.	クリップが見つかりません。
Klip terproteksi	保護されたクリップ
Buka koleksi terproteksi untuk melihat dan menyalin konten ini.	保護されたコレクションのロックを解除して表示・コピーします。
Tanpa spasi	空白を除く
Kalimat	文
{n} mnt	{n}分
Disalin	コピー済み
{n}×	{n}回
Kedaluwarsa	有効期限
Riwayat versi ({n})	バージョン履歴（{n}）
Bukan templat	テンプレートではない
Jadikan templat	テンプレートにする
Jadi catatan	ノートにする
Jadi tugas	タスクにする
Jadi bookmark	ブックマークにする
Kirim ke asisten	アシスタントに送信
Aksi teks & rantai	テキスト操作とチェーン
Susun beberapa tindakan. Pratinjau dan statistik diperbarui sebelum Anda menyimpan.	複数の操作を連結できます。保存前にプレビューと統計が更新されます。
Hapus langkah	ステップを削除
Belum ada tindakan. Pilih dari daftar di bawah.	操作はまだありません。下の一覧から選んでください。
Abaikan huruf besar/kecil	大文字と小文字を区別しない
Pangkas tepi saat dedup	重複削除時に端をトリム
Simpan duplikat	残す重複
Pertama	最初
Terakhir	最後
Arah natural	自然順の方向
Langkah berhenti: {galat}	チェーン停止: {galat}
{k} karakter · {w} kata · {b} baris	{k}文字 · {w}語 · {b}行
Urungkan langkah	ステップを元に戻す
Salin hasil	結果をコピー
Simpan sebagai klip baru	新しいクリップとして保存
Ganti asli	元を置き換え
Gabungkan {n} klip	{n}件のクリップを結合
Urutan mengikuti pilihan Anda. Hasil menjadi klip baru; klip asli tetap ada.	選択順に結合します。結果は新しいクリップになり、元のクリップは残ります。
Pemisah	区切り
Baris baru	改行
Koma	カンマ
Pemisah kustom	カスタム区切り
Simpan sebagai klip	クリップとして保存
Pakai templat	テンプレートを使用
Templat tidak ditemukan.	テンプレートが見つかりません。
Isi variabel sebelum menyalin. {{tanggal}} dan {{waktu}} terisi otomatis.	コピー前に変数を入力してください。{{tanggal}}と{{waktu}}は自動入力されます。
Baca dari clipboard	クリップボードから読み取り
Nama penerima	宛名
Templat ini tidak memiliki variabel.	このテンプレートには変数がありません。
Buka koleksi terproteksi	保護コレクションのロック解除
Proteksi koleksi dengan PIN	PINでコレクションを保護
PIN 4–12 karakter. Isi dan judul item akan dienkripsi; lupa PIN berarti tidak dapat memulihkan isi.	PINは4〜12文字です。内容とタイトルは暗号化され、PINを忘れると復元できません。
Masukkan PIN untuk membuka koleksi ini.	このコレクションを開くPINを入力してください。
Gunakan biometrik	生体認証を使用
Proteksi	保護
Ubah nama koleksi	コレクション名を変更
mis. Alamat & tautan kerja	例: 住所と仕事のリンク
Langsung proteksi dengan PIN	今すぐPINで保護
Tambah ke koleksi	コレクションに追加
terkunci	ロック中
Belum ada koleksi.	コレクションはまだありません。
Ekspor Papan Klip	クリップボードを書き出し
Cadangan memuat semua klip, templat, koleksi, dan setelan. Koleksi terproteksi harus dibuka dahulu.	バックアップには全クリップ・テンプレート・コレクション・設定が含まれます。保護コレクションは先に解除が必要です。
Enkripsi dengan frasa sandi	パスフレーズで暗号化
Impor Papan Klip	クリップボードを読み込み
Berkas cadangan	バックアップファイル
Frasa sandi (jika terenkripsi)	パスフレーズ（暗号化時）
Gabungkan tanpa duplikat	重複なしで結合
Ganti semua data	全データを置き換え
Aktifkan enkripsi lokal	ローカル暗号化を有効化
Ganti frasa sandi	パスフレーズを変更
Matikan enkripsi lokal	ローカル暗号化を無効化
Frasa minimal 8 karakter. Hara tidak dapat memulihkan data jika frasa hilang.	パスフレーズは8文字以上です。紛失するとHaraはデータを復元できません。
Masukkan frasa yang berlaku untuk memverifikasi perubahan.	変更を確認するため現在のパスフレーズを入力してください。
Frasa saat ini	現在のパスフレーズ
Frasa baru	新しいパスフレーズ
Ulangi frasa baru	新しいパスフレーズを再入力
Matikan enkripsi	暗号化を無効化
Konten terkunci	コンテンツはロックされています
Disalin ke clipboard	クリップボードにコピーしました
Gagal menyalin ke clipboard	クリップボードへのコピーに失敗しました
Browser tidak dapat membaca clipboard. Tempel teks pada kolom isi.	ブラウザがクリップボードを読めません。内容欄に貼り付けてください。
Clipboard kosong	クリップボードは空です
Perekaman sedang dijeda	記録は一時停止中です
Klip sensitif terdeteksi — pratinjau disamarkan	機密クリップを検出 — プレビューをマスクしました
Sudah ada — jumlah pemakaian diperbarui	保存済み — 使用回数を更新しました
Klip disimpan	クリップを保存しました
Tidak dapat membaca clipboard. Tempel teks secara manual.	クリップボードを読めません。手動で貼り付けてください。
Buka kunci koleksi terlebih dahulu	先にコレクションのロックを解除してください
Gagal membuka Papan Klip	クリップボードを開けませんでした
Klip tidak disimpan.	クリップは保存されませんでした。
Klip sensitif terdeteksi	機密クリップを検出しました
Klip diperbarui	クリップを更新しました
PIN minimal 4 karakter.	PINは4文字以上です。
PIN tidak sama.	PINが一致しません。
Koleksi terproteksi	コレクションを保護しました
Koleksi dibuka	コレクションのロックを解除しました
Koleksi diperbarui	コレクションを更新しました
Hasil templat disimpan	テンプレート結果を保存しました
Pilih berkas cadangan.	バックアップファイルを選択してください。
Impor selesai: {n} item	読み込み完了: {n}件
Frasa tidak sama.	パスフレーズが一致しません。
Enkripsi lokal aktif	ローカル暗号化が有効です
Frasa diganti	パスフレーズを変更しました
Enkripsi lokal dimatikan	ローカル暗号化を無効にしました
Klip diduplikasi	クリップを複製しました
Hapus klip	クリップを削除
Hapus “{judul}”? Tindakan ini tidak dapat diurungkan.	「{judul}」を削除しますか？元に戻せません。
Hapus klip terpilih	選択したクリップを削除
Hapus {n} klip? Tindakan ini tidak dapat diurungkan.	{n}件のクリップを削除しますか？元に戻せません。
Hasil gabungan disalin	結合結果をコピーしました
Gabungan disimpan	結合結果を保存しました
Dihapus dari templat	テンプレートから削除しました
Ditambahkan ke templat	テンプレートに追加しました
Hasil templat disalin	テンプレート結果をコピーしました
hasil	結果
Hasil disimpan sebagai klip baru	結果を新しいクリップとして保存しました
Klip asli diperbarui — versi lama disimpan	元のクリップを更新 — 以前のバージョンを保存しました
Koleksi sudah terbuka	コレクションはすでに解除されています
Koleksi dikunci	コレクションをロックしました
Biometrik diaktifkan	生体認証を有効にしました
Hapus koleksi	コレクションを削除
Hapus koleksi “{nama}”? Klip di dalamnya tidak dihapus.	コレクション「{nama}」を削除しますか？中のクリップは削除されません。
Berikutnya: {judul}	次: {judul}
Hapus semua data	全データを削除
Semua klip, templat, koleksi, dan antrean akan dihapus permanen.	すべてのクリップ・テンプレート・コレクション・キューが完全に削除されます。
Versi dipulihkan	バージョンを復元しました
Simpan salinan ke Papan Klip?	このコピーをクリップボードに保存しますか？
Hapus spasi berlebih	余分な空白を削除
Pangkas spasi tepi baris	行頭・行末の空白を削除
Hapus baris kosong	空行を削除
HURUF BESAR	大文字
huruf kecil	小文字
Huruf Judul	単語の先頭を大文字
Huruf kalimat	文頭を大文字
bALIK hURUF	大文字小文字を反転
Hapus baris duplikat	重複行を削除
Urutkan baris A–Z	行を昇順に並べ替え
Urutkan baris Z–A	行を降順に並べ替え
Urutkan natural	自然順に並べ替え
Balik teks	テキストを反転
Balik urutan kata	単語順を反転
Balik urutan baris	行順を反転
Format JSON	JSONを整形
Ringkas JSON	JSONを圧縮
Hapus parameter pelacak URL	URLの追跡パラメーターを削除
Ekstrak URL	URLを抽出
Ekstrak email	メールを抽出
Struktur	構造
URL	URL
Email	メール
JSON	JSON
Kunci privat	秘密鍵
Kata sandi / kredensial	パスワード / 認証情報
Token akses	アクセストークン
Nomor kartu	カード番号
Kode OTP	OTPコード
Item terlindungi	保護されたアイテム
`;
const JA_TSV_2 = ``;
const EN_TSV_3 = `Teks dari berbagi disimpan ke Papan Klip	Text shared to Hara was saved to Clipboard
Papan Klip tidak dapat dimuat	Clipboard could not be loaded`;
const JA_TSV_3 = `Teks dari berbagi disimpan ke Papan Klip	共有したテキストをクリップボードに保存しました
Papan Klip tidak dapat dimuat	クリップボードを読み込めませんでした`;
const EN_TSV_4 = `Konten sensitif	Sensitive content
Ringkasan	Summary
Klip berikutnya disamarkan. Tampilkan dan salin?	The next clip is masked. Reveal and copy it?
Tampilkan & salin	Reveal & copy
Ambil & sunting	Get & edit
Tempel dari clipboard	Paste from clipboard
Tulis email	Write email
Tampilkan isi	Show content
Centang koleksi untuk menambahkan semua item terpilih.	Check collections to add all selected items.
Gagal membaca clipboard	Failed to read the clipboard
Tampilkan isi terlebih dahulu	Show the content first
Tautan tidak valid	Invalid link
Perubahan dikembalikan	Change reverted
Koleksi terproteksi mewajibkan cadangan terenkripsi.	Protected collections require an encrypted backup.
Tipe klip ini dikecualikan di setelan.	This clip type is excluded in settings.
Buka semua item terproteksi sebelum menggabungkan.	Unlock all protected items before merging.
Hanya klip URL http(s) yang dapat dijadikan bookmark.	Only http(s) URL clips can be turned into bookmarks.`;
const JA_TSV_4 = `Konten sensitif	機密コンテンツ
Ringkasan	要約
Klip berikutnya disamarkan. Tampilkan dan salin?	次のクリップはマスクされています。表示してコピーしますか？
Tampilkan & salin	表示してコピー
Ambil & sunting	取得して編集
Tempel dari clipboard	クリップボードから貼り付け
Tulis email	メールを作成
Tampilkan isi	内容を表示
Centang koleksi untuk menambahkan semua item terpilih.	コレクションにチェックして選択中の全アイテムを追加します。
Gagal membaca clipboard	クリップボードを読み込めませんでした
Tampilkan isi terlebih dahulu	先に内容を表示してください
Tautan tidak valid	リンクが無効です
Perubahan dikembalikan	変更を元に戻しました
Koleksi terproteksi mewajibkan cadangan terenkripsi.	保護されたコレクションは暗号化バックアップが必須です。
Tipe klip ini dikecualikan di setelan.	このクリップの種類は設定で除外されています。
Buka semua item terproteksi sebelum menggabungkan.	結合する前に保護された項目をすべてロック解除してください。
Hanya klip URL http(s) yang dapat dijadikan bookmark.	http(s) URLクリップのみブックマークにできます。`;
function parse(tsv) {
  const out = {};
  for (const line of tsv.trim().split('\n')) {
    const i = line.indexOf('\t');
    if (i < 0) continue;
    out[line.slice(0, i)] = line.slice(i + 1);
  }
  return out;
}
export const PAPAN_EN = parse([EN_TSV, EN_TSV_2, EN_TSV_3, EN_TSV_4].join('\n'));
export const PAPAN_JA = parse([JA_TSV, JA_TSV_2, JA_TSV_3, JA_TSV_4].join('\n'));
