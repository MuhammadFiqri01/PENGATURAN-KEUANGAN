// ===== Variabel & Array =====
const NAMA_DB = "keuanganPribadiDB";
const NAMA_TABEL = "transaksi";
const HARI_MS = 24 * 60 * 60 * 1000;
const KATEGORI = {
  Pemasukan: ["Gaji", "Bonus", "Usaha", "Hadiah", "Lainnya"],
  Pengeluaran: ["Makanan", "Transportasi", "Belanja", "Tagihan", "Hiburan", "Pendidikan", "Kesehatan", "Lainnya"]
};
let db = null;          // koneksi IndexedDB
let dataTransaksi = []; // array utama berisi objek transaksi

// ===== Fungsi bantu =====
function isoHari(offset) {
  return new Date(Date.now() + offset * HARI_MS).toISOString().slice(0, 10);
}
function formatTgl(s) {
  return new Date(s + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}
function rupiah(n) { return "Rp" + n.toLocaleString("id-ID"); }
function aman(t) {
  const d = document.createElement("div");
  d.textContent = t;
  return d.innerHTML;
}

// ===== Database (IndexedDB) =====
function bukaDB() {
  return new Promise(function (ok, gagal) {
    const req = indexedDB.open(NAMA_DB, 1);
    req.onupgradeneeded = function (e) {
      e.target.result.createObjectStore(NAMA_TABEL, { keyPath: "id", autoIncrement: true });
    };
    req.onsuccess = function (e) { db = e.target.result; ok(); };
    req.onerror = function () { gagal(req.error); };
  });
}
function dbJalankan(mode, aksi) {
  return new Promise(function (ok, gagal) {
    const tx = db.transaction(NAMA_TABEL, mode);
    const req = aksi(tx.objectStore(NAMA_TABEL));
    req.onsuccess = function () { ok(req.result); };
    req.onerror = function () { gagal(req.error); };
  });
}
const dbSemua = () => dbJalankan("readonly", s => s.getAll());
const dbSimpan = (obj) => dbJalankan("readwrite", s => s.put(obj));
const dbHapus = (id) => dbJalankan("readwrite", s => s.delete(id));
const dbKosongkan = () => dbJalankan("readwrite", s => s.clear());

function dataContoh() {
  return [
    { jenis: "Pemasukan", kategori: "Gaji", ket: "Gaji bulanan", jumlah: 3500000, tgl: isoHari(-20) },
    { jenis: "Pemasukan", kategori: "Bonus", ket: "Bonus proyek", jumlah: 500000, tgl: isoHari(-8) },
    { jenis: "Pengeluaran", kategori: "Tagihan", ket: "Bayar listrik dan internet", jumlah: 450000, tgl: isoHari(-15) },
    { jenis: "Pengeluaran", kategori: "Makanan", ket: "Belanja bulanan", jumlah: 600000, tgl: isoHari(-12) },
    { jenis: "Pengeluaran", kategori: "Transportasi", ket: "Isi bensin", jumlah: 200000, tgl: isoHari(-6) },
    { jenis: "Pengeluaran", kategori: "Hiburan", ket: "Nonton bioskop", jumlah: 100000, tgl: isoHari(-3) },
    { jenis: "Pengeluaran", kategori: "Makanan", ket: "Makan siang", jumlah: 35000, tgl: isoHari(-1) }
  ];
}

// ===== Fitur 1: Tambah, hapus, reset (tersimpan ke database) =====
async function tambah(jenis, kategori, ket, jumlah, tgl) {
  const t = { jenis, kategori, ket, jumlah, tgl };
  if (db) t.id = await dbSimpan(t); else t.id = Date.now();
  dataTransaksi.push(t);
  tampil();
}
async function hapus(id) {
  if (db) await dbHapus(id);
  dataTransaksi = dataTransaksi.filter(t => t.id !== id);
  tampil();
}
async function resetData() {
  if (!confirm("Hapus semua data dan kembalikan ke data contoh?")) return;
  if (db) await dbKosongkan();
  dataTransaksi = [];
  const contoh = dataContoh();
  for (let i = 0; i < contoh.length; i++) {
    if (db) contoh[i].id = await dbSimpan(contoh[i]); else contoh[i].id = i + 1;
    dataTransaksi.push(contoh[i]);
  }
  tampil();
}

// ===== Fitur 2: Hitung ringkasan & kesehatan keuangan (for + if-else) =====
function ringkasan() {
  let masuk = 0, keluar = 0;
  const perKategori = {};
  for (let i = 0; i < dataTransaksi.length; i++) {
    const t = dataTransaksi[i];
    if (t.jenis === "Pemasukan") {
      masuk += t.jumlah;
    } else {
      keluar += t.jumlah;
      perKategori[t.kategori] = (perKategori[t.kategori] || 0) + t.jumlah;
    }
  }
  return { masuk, keluar, saldo: masuk - keluar, perKategori };
}

function tampilStatistik() {
  const r = ringkasan();
  const kartu = [
    ["Total Pemasukan", rupiah(r.masuk), "📈", "c1"],
    ["Total Pengeluaran", rupiah(r.keluar), "📉", "c2"],
    ["Saldo Saat Ini", rupiah(r.saldo), "🏦", "c3"],
    ["Jumlah Transaksi", dataTransaksi.length, "🧾", "c4"]
  ];
  let html = "";
  for (let i = 0; i < kartu.length; i++) {
    html += `<div class="stat ${kartu[i][3]}" style="animation-delay:${i * 70}ms"><i>${kartu[i][2]}</i><div><b>${kartu[i][1]}</b><span>${kartu[i][0]}</span></div></div>`;
  }
  document.getElementById("statistik").innerHTML = html;

  // Percabangan if-else: menilai kondisi keuangan
  const b = document.getElementById("kesehatan");
  const persen = r.masuk > 0 ? Math.round(r.keluar / r.masuk * 100) : 0;
  if (r.saldo < 0) {
    b.className = "banner defisit";
    b.textContent = "🚨 Defisit! Pengeluaranmu melebihi pemasukan sebesar " + rupiah(-r.saldo) + ".";
  } else if (persen >= 80) {
    b.className = "banner waspada";
    b.textContent = "⚠️ Hati-hati, " + persen + "% pemasukanmu sudah terpakai.";
  } else {
    b.className = "banner sehat";
    b.textContent = "✅ Keuangan sehat. Baru " + persen + "% pemasukan yang terpakai.";
  }
}

// ===== Rekap per kategori =====
function tampilRekapKategori() {
  const r = ringkasan();
  const nama = Object.keys(r.perKategori).sort((a, b) => r.perKategori[b] - r.perKategori[a]);
  const wadah = document.getElementById("rekapKategori");
  if (nama.length === 0) {
    wadah.innerHTML = '<div class="empty">Belum ada pengeluaran.</div>';
    return;
  }
  let html = "";
  for (let i = 0; i < nama.length; i++) {
    const nilai = r.perKategori[nama[i]];
    const persen = Math.round(nilai / r.keluar * 100);
    html += `<div class="kat"><div class="atas"><span>${aman(nama[i])}</span><span>${rupiah(nilai)} (${persen}%)</span></div>
      <div class="bar"><div style="width:${persen}%"></div></div></div>`;
  }
  wadah.innerHTML = html;
}

// ===== Tabel riwayat + cari/filter =====
function tampil() {
  const kata = document.getElementById("cari").value.trim().toLowerCase();
  const saring = document.getElementById("filter").value;
  const urut = dataTransaksi.slice().sort((a, b) => b.tgl.localeCompare(a.tgl));
  let baris = "", no = 0;
  for (let i = 0; i < urut.length; i++) {
    const t = urut[i];
    if (!(t.ket + " " + t.kategori).toLowerCase().includes(kata)) continue;
    if (saring !== "Semua" && t.jenis !== saring) continue;
    no++;
    const tanda = t.jenis === "Pemasukan" ? `<span class="plus">+ ${rupiah(t.jumlah)}</span>` : `<span class="minus">- ${rupiah(t.jumlah)}</span>`;
    baris += `<tr><td>${no}</td><td>${formatTgl(t.tgl)}</td><td>${aman(t.ket)}</td><td>${aman(t.kategori)}</td>
      <td><span class="badge ${t.jenis}">${t.jenis}</span></td><td>${tanda}</td>
      <td><button class="small ghost" onclick="hapus(${t.id})">Hapus</button></td></tr>`;
  }
  if (no === 0) baris = '<tr><td colspan="7" class="empty">Tidak ada data yang cocok.</td></tr>';
  document.getElementById("isi").innerHTML = baris;
  tampilStatistik();
  tampilRekapKategori();
}

// ===== Dropdown kategori mengikuti jenis =====
function isiKategori() {
  const daftar = KATEGORI[document.getElementById("jenis").value];
  let html = "";
  for (let i = 0; i < daftar.length; i++) html += `<option>${daftar[i]}</option>`;
  document.getElementById("kategori").innerHTML = html;
}

// ===== Event =====
document.getElementById("jenis").addEventListener("change", isiKategori);
document.getElementById("form").addEventListener("submit", async function (e) {
  e.preventDefault();
  const jenis = document.getElementById("jenis").value;
  const kategori = document.getElementById("kategori").value;
  const ket = document.getElementById("ket").value.trim();
  const jumlah = parseInt(document.getElementById("jumlah").value, 10);
  const tgl = document.getElementById("tgl").value;
  const pesan = document.getElementById("pesan");
  if (!ket || !tgl || isNaN(jumlah) || jumlah <= 0) {
    pesan.style.color = "var(--bad)";
    pesan.textContent = "Mohon lengkapi data dan isi jumlah lebih dari 0.";
  } else {
    await tambah(jenis, kategori, ket, jumlah, tgl);
    pesan.style.color = "var(--ok)";
    pesan.textContent = jenis + " " + rupiah(jumlah) + " berhasil disimpan.";
    this.reset();
    isiKategori();
    document.getElementById("tgl").value = isoHari(0);
  }
});
document.getElementById("cari").addEventListener("input", tampil);
document.getElementById("filter").addEventListener("change", tampil);
document.getElementById("reset").addEventListener("click", resetData);

// ===== Mulai aplikasi: buka database lalu muat data =====
async function mulai() {
  document.getElementById("tgl").value = isoHari(0);
  isiKategori();
  const info = document.getElementById("infoDb");
  try {
    await bukaDB();
    dataTransaksi = await dbSemua();
    if (dataTransaksi.length === 0) {
      const contoh = dataContoh();
      for (let i = 0; i < contoh.length; i++) {
        contoh[i].id = await dbSimpan(contoh[i]);
        dataTransaksi.push(contoh[i]);
      }
    }
    info.textContent = "💾 Tersimpan di database browser (IndexedDB)";
  } catch (err) {
    db = null;
    dataTransaksi = dataContoh().map((t, i) => ({ ...t, id: i + 1 }));
    info.textContent = "⚠️ Database tidak tersedia, data hanya sementara";
  }
  tampil();
}
mulai();