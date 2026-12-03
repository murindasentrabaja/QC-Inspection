/* =====================================================================================================
   REPORT v3 — satu sistem desain ("QC Document System") untuk seluruh report ERP QC:
     1) Report Inspeksi (per unit)            -> rpt() / rpt0()
     2) Report LKP / NCR (per dokumen)        -> ncrRpt() / ncrHTML()
     3) Laporan LKP bulanan                   -> lkpRep() / lkpLoad() / lkpHtml()   (menu Laporan LKP > Bulanan)
     4) Rekap tren LKP tahunan                -> rekapHTML()                         (menu Laporan LKP > Rekap tahunan)

   v3.1: (a) header semua report kini TERANG (kop surat putih, garis aksen di kiri mengikuti warna keparahan / keputusan);
         (b) Rekap tahunan menyertakan foto temuan pertama tiap LKP (kolom Foto di tabel lampiran).
   v3.2: (a) kop surat baru untuk SEMUA report: latar putih, garis aksen tipis di atas + rona lembut warna keparahan / keputusan,
             blok info dokumen (No. dokumen, periode / tanggal) di kanan atas, judul dengan aksen warna. Tidak ada lagi header gelap;
         (b) Rekap tahunan: halaman "Lampiran foto temuan" (galeri 9 foto per halaman A4, nomor urut sama dengan tabel rincian),
             tabel rincian kembali ringkas (kolom jumlah foto) dan tidak lagi terpotong di sisi kanan;
         (c) index.html memuat report.js?v=3.2 agar browser / GitHub Pages tidak memakai file lama dari cache.

   PEMASANGAN: file ini berdiri sendiri (dibungkus IIFE), tidak membuat nama global baru selain fungsi yang di-ekspor di akhir file.
   Cukup muat file ini lewat tag script (src="report.js") SETELAH script utama di index.html, tepat sebelum penutup body.
   Fungsi lama di index.html (rpt, rpt0, lkpRep, lkpLoad, lkpHtml) otomatis tertimpa; blok lama itu boleh dihapus kapan saja.

   ATURAN PERAN (dipakai di semua report):
     - PELAPOR      = akun yang login saat NCR/LKP dibuat (kolom "Dilaporkan_Oleh"), yaitu QC Inspector. TIDAK PERNAH diambil dari kolom PIC.
     - PIC PRODUKSI = kolom "PIC" (diimpor dari LKP) = penindak lanjut di produksi.
     - APPROVAL     = akun QC Engineer. Per dokumen: catatan sheet Approval (level Engineer). Bila belum menyetujui, tetap tampil akun
                      QC Engineer dari sheet Login dengan status "menunggu" (tanpa QR palsu). Laporan periodik: QR muncul hanya bila
                      QC Engineer itu sendiri yang membuka / mencetak.
   Bergantung pada helper index.html: esc, $, api, busy, idle, toast, tp, S, U, T, cur, LOGO, API, BLS, BLN, fd, now, nowJ,
   chip, dt, dtk, hd, rid, asig, fnv, nz, sigBy, bcSVG, qrURL, fsrc.
   ===================================================================================================== */
(function () {
  'use strict';
  const RP_COL = 'Dilaporkan_Oleh',
    // Palet kategorikal tervalidasi (urutan tetap, aman buta warna): jenis LKP mengikuti urutan daftar Kategori_Defect
    CAT = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'], CATN = '#9aa3b5',
    // warna isi: teks putih di atas isi, kecuali kuning (teks gelap)
    CATT = c => c === '#f2a600' ? '#0b0b0b' : '#fff',
    // keparahan = palet status (tidak pernah dipakai sebagai warna jenis)
    SVC = { crit: '#dc3c3d', maj: '#f18a59', min: '#2f6fd6', na: '#8a94a8' },
    SVN = { crit: 'Critical', maj: 'Major', min: 'Minor', na: 'Belum dinilai' },
    rFont = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">',
    RCSS = `@page{size:A4;margin:9mm 10mm}*{box-sizing:border-box;margin:0}
:root{--ink:#0a1128;--ink2:#1f2a4d;--mut:#5a6685;--mut2:#8792ad;--line:#dde3f0;--line2:#edf0f7;--soft:#f6f8fc;--br:#2f5bff;--g:#0b8a5f;--r:#c81e4b;--a:#c76a00;--sev:#2f5bff;--mono:'IBM Plex Mono',ui-monospace,'SFMono-Regular',Consolas,monospace}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{background:#dfe5f2;font:10.5px/1.45 'IBM Plex Sans','Inter','Segoe UI',Arial,sans-serif;color:var(--ink);font-variant-numeric:tabular-nums;padding:14px 0;-webkit-font-smoothing:antialiased}
.mono,code{font-family:var(--mono)}
.pg{position:relative;width:100%;max-width:210mm;min-height:297mm;margin:0 auto 14px;background:#fff;padding:9mm 11mm 8mm;display:flex;flex-direction:column;box-shadow:0 12px 44px rgba(10,17,40,.2)}
.s-crit{--sev:#dc3c3d}.s-maj{--sev:#e8590c}.s-min{--sev:#2f6fd6}.s-ok{--sev:#0b8a5f}.s-wait{--sev:#c76a00}.s-na{--sev:#2f5bff}
svg.i{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;vertical-align:-.14em;flex:none}
/* ---- hero v3.2 (terang): kop surat putih, garis aksen tipis di atas, rona lembut + pola titik halus warna keparahan / keputusan ---- */
.hero{position:relative;overflow:hidden;border-radius:16px;padding:13px 19px 14px;color:var(--ink);background:radial-gradient(80% 135% at 100% 0,color-mix(in srgb,var(--sev) 10%,transparent),transparent 62%),linear-gradient(180deg,#fff,#fbfcfe);border:1px solid var(--line);box-shadow:0 12px 28px -22px rgba(10,17,40,.4)}
.hero:before{content:'';position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,var(--sev),color-mix(in srgb,var(--sev) 50%,#fff) 62%,color-mix(in srgb,var(--sev) 12%,#fff))}
.hero:after{content:'';position:absolute;right:0;top:0;bottom:0;width:46%;background:radial-gradient(color-mix(in srgb,var(--sev) 34%,transparent) .9px,transparent 1.4px) 0 0/11px 11px;-webkit-mask-image:linear-gradient(105deg,transparent 12%,#000 88%);mask-image:linear-gradient(105deg,transparent 12%,#000 88%);opacity:.5;pointer-events:none}
.hero>*{position:relative;z-index:1}
.hr-t{display:flex;align-items:center;gap:13px;padding-bottom:10px;border-bottom:1px solid var(--line2)}
.lg{display:block;padding-right:13px;border-right:1px solid var(--line)}.lg img{height:29px;display:block}
.co{min-width:0}.co b{display:block;font-size:12.5px;font-weight:700;letter-spacing:.01em;color:var(--ink)}.co span{display:block;font:500 7.5px/1.3 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--mut);margin-top:3px}
.meta{margin-left:auto;display:flex;align-items:stretch;background:rgba(255,255,255,.85);border:1px solid var(--line);border-radius:11px;padding:5px 0}
.meta div{padding:0 13px;text-align:left}.meta div+div{border-left:1px solid var(--line)}
.meta small{display:block;font:600 6.8px/1.3 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--mut2)}.meta b{display:block;font-size:10.5px;font-weight:600;color:var(--ink);margin-top:1px;white-space:nowrap}
.pill{margin-left:auto;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:#fff;color:var(--ink2);border-radius:20px;padding:3px 12px;font-weight:600;font-size:10px;white-space:nowrap}
.hr-m{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:18px;align-items:end;margin-top:11px}
.eyebrow{display:inline-flex;align-items:center;gap:7px;font:600 7.8px/1 var(--mono);letter-spacing:.15em;text-transform:uppercase;color:color-mix(in srgb,var(--sev) 80%,var(--ink));background:color-mix(in srgb,var(--sev) 7%,#fff);border:1px solid color-mix(in srgb,var(--sev) 22%,#fff);border-radius:20px;padding:4px 10px 4px 8px}
.eyebrow:before{content:'';width:6px;height:6px;border-radius:50%;background:var(--sev);box-shadow:0 0 0 2.5px color-mix(in srgb,var(--sev) 20%,transparent)}
.hero h1{margin-top:8px;font-size:26px;line-height:1.08;font-weight:700;letter-spacing:-.022em;color:var(--ink)}.hero h1.mono{font-size:26px;letter-spacing:-.025em;font-weight:600}.hero h1 .ac{color:color-mix(in srgb,var(--sev) 88%,var(--ink));font-weight:600}
.hero .sub{margin-top:6px;color:var(--mut);font-size:10.5px}.hero .sub b{color:var(--ink);font-weight:600}
.hero .ds{margin-top:9px;font-size:12px;line-height:1.45;font-weight:500;max-width:122mm;color:var(--ink2)}
.hr-r{display:grid;gap:8px;justify-items:end}
.bcw{background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:5px 9px 3px;text-align:center}.bcw svg{height:25px;width:auto;max-width:140px;display:block;margin:0 auto}.bcw small{display:block;font:600 7px/1.6 var(--mono);letter-spacing:.06em}
.vb{min-width:108px;padding:8px 14px 9px;border-radius:12px;text-align:center;color:color-mix(in srgb,var(--sev) 82%,#0a1128);background:color-mix(in srgb,var(--sev) 8%,#fff);border:1px solid color-mix(in srgb,var(--sev) 35%,#fff)}
.vb b{display:block;font-size:17px;line-height:1.1;font-weight:700;letter-spacing:.01em}.vb small{display:block;font:600 7.5px/1.3 var(--mono);color:var(--mut);margin-top:4px;text-transform:uppercase;letter-spacing:.12em}
.ch{font-style:normal;display:inline-flex;align-items:center;gap:5px;padding:1px 9px;border-radius:20px;font-weight:600;font-size:9.5px;line-height:1.55;white-space:nowrap}
.g{background:#dff6ec;color:#0b7a53}.rd{background:#ffe3ea;color:#b3123f}.am{background:#fff0d6;color:#a35a00}.bl2{background:#e4eaff;color:#2446c4}.nn{background:#eef1f7;color:#5a6685}
.chs{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.hero .ch{box-shadow:inset 0 0 0 1px color-mix(in srgb,currentColor 20%,transparent)}.hero .ch:before{content:'';width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.75}
/* ---- siklus dokumen ---- */
.stp{display:grid;grid-template-columns:repeat(4,1fr);margin:13px 2px 0}.stp.s3{grid-template-columns:repeat(3,1fr)}
.st{position:relative;padding:24px 8px 0 0;min-width:0}
.st:before{content:'';position:absolute;left:22px;right:4px;top:9px;height:3px;border-radius:3px;background:var(--line)}.st.l:before{background:var(--sev)}.st:last-child:before{display:none}
.st i{position:absolute;left:0;top:0;width:20px;height:20px;border-radius:50%;border:2px solid var(--line);background:#fff}
.st.d i{background:var(--sev);border-color:var(--sev)}.st.d i:after{content:'';position:absolute;left:6px;top:2px;width:4px;height:8px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}
.st.c i{border-color:var(--sev);box-shadow:0 0 0 4px color-mix(in srgb,var(--sev) 20%,transparent)}
.st.x i{background:#dc3c3d;border-color:#dc3c3d}.st.x i:after{content:'×';position:absolute;inset:0;color:#fff;font-weight:700;font-size:14px;line-height:16px;text-align:center}
.st b{display:block;font-size:10.5px;font-weight:600}.st span{display:block;color:var(--mut);font-size:9.5px;overflow-wrap:anywhere}.st.c b{color:var(--sev)}
/* ---- seksi ---- */
.sec{margin-top:13px}.sec>h3{font-size:10.5px;font-weight:700;color:var(--ink);display:flex;align-items:center;gap:8px;margin-bottom:7px;break-after:avoid}
.sec>h3 .n{font:600 8px/1 var(--mono);letter-spacing:.04em;color:#fff;background:var(--sev);border-radius:5px;padding:3px 5px}
.sec>h3:after{content:'';flex:1;height:1px;background:var(--line)}
.sec>h3 .i{color:var(--mut);font-size:12px}
.sh{font-size:10.5px;font-weight:700;display:flex;align-items:center;gap:8px;margin-bottom:7px}.sh .n{font:600 8px/1 var(--mono);letter-spacing:.04em;color:#fff;background:var(--sev);border-radius:5px;padding:3px 5px}.sh:after{content:'';flex:1;height:1px;background:var(--line)}
.cols{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px}.cols2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.fg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px}.fg.g3{grid-template-columns:repeat(3,minmax(0,1fr))}
.f{padding:5px 0 5px;border-bottom:1px solid var(--line2);break-inside:avoid;min-width:0}
.f small{display:block;font:500 7.5px/1.2 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--mut2)}.f b{display:block;margin-top:2px;font-weight:600;font-size:10.5px;overflow-wrap:anywhere}
.cols>div>.fg{grid-template-columns:1fr 1fr}
.fts{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}.fts img{width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:10px;border:1px solid var(--line);display:block}
.fts.f1{grid-template-columns:1fr}.fts.f1 img{aspect-ratio:16/11}.fts.f3{grid-template-columns:1.6fr 1fr}.fts.f3 img{aspect-ratio:4/3}.fts.f3 img:first-child{grid-row:1/3;aspect-ratio:auto;height:100%}
.nof{border:1px dashed var(--line);border-radius:12px;padding:24px 10px;text-align:center;color:var(--mut);background:var(--soft)}
.card{border:1px solid var(--line);border-radius:14px;padding:11px 13px;background:#fff;min-width:0}
.card>h4{font:600 8px/1.3 var(--mono);letter-spacing:.13em;text-transform:uppercase;color:var(--mut);display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:8px}
.card>h4 em{font:500 9px/1.3 'IBM Plex Sans','Segoe UI',Arial,sans-serif;font-style:normal;letter-spacing:0;text-transform:none}
/* ---- pihak terkait ---- */
.ppg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.pp{display:flex;gap:10px;align-items:center;padding:9px 11px;border:1px solid var(--line);border-radius:13px;background:var(--soft);min-width:0}
.pp .av{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:700;font-size:11px;background:linear-gradient(135deg,#2f5bff,#1d3fc4);box-shadow:0 0 0 3px #fff,0 0 0 4px var(--line)}
.pp.pr .av{background:linear-gradient(135deg,#12a594,#0a7d70)}.pp.ap .av{background:linear-gradient(135deg,#7c4dff,#5a2fd6)}.pp.nm .av{background:#c3cbe0}
.pp small{display:block;font:600 7.5px/1.2 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--mut2)}.pp b{display:block;font-size:11.5px;line-height:1.25;margin-top:1px;overflow-wrap:anywhere}.pp em{display:block;font-style:normal;color:var(--mut);font-size:9px;margin-top:1px}
/* ---- garis waktu penyelesaian ---- */
.sla{border:1px solid var(--line);border-radius:14px;padding:11px 14px 10px;background:linear-gradient(180deg,#fff,var(--soft))}
.sla .tr{position:relative;height:8px;border-radius:5px;background:var(--line2);margin:16px 0 6px}
.sla .fl{position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:var(--c,var(--br))}
.sla .mk{position:absolute;top:-5px;width:2px;height:18px;background:var(--ink);border-radius:2px}.sla .mk span{position:absolute;bottom:20px;left:50%;transform:translateX(-50%);font:600 7.5px/1 var(--mono);letter-spacing:.06em;color:var(--ink);white-space:nowrap}
.sla .ax{display:flex;justify-content:space-between;color:var(--mut);font-size:9px}
.mx{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:9px;padding-top:9px;border-top:1px solid var(--line2)}.mx div{border-left:3px solid var(--sev);padding:1px 0 1px 9px}.mx b{display:block;font-size:14px;line-height:1.2}.mx small{color:var(--mut);font-size:9px}
.tx{border:1px solid var(--line);border-radius:12px;padding:8px 11px;min-height:46px}.tx small{display:block;font:600 7.5px/1.2 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--mut2);margin-bottom:3px}
.nt{border:1px solid var(--line);border-radius:12px;padding:8px 11px;min-height:34px;background:var(--soft)}
.mt{display:grid;grid-template-columns:repeat(3,1fr);margin-top:12px;border:1px solid var(--line);border-radius:13px;background:var(--soft)}
.mt div{padding:7px 13px}.mt div+div{border-left:1px solid var(--line)}.mt small{display:block;font:600 7.5px/1.2 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--mut2)}.mt b{font-size:11.5px;font-weight:600}
/* ---- KPI, ringkasan ---- */
.kp{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:8px;margin-top:12px}
.kp>div{position:relative;border:1px solid var(--line);border-radius:13px;padding:9px 12px 9px 15px;background:linear-gradient(180deg,#fff,var(--soft));overflow:hidden}
.kp>div:before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c,var(--br))}
.kp small{display:block;font:600 7.5px/1.3 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--mut2)}.kp b{display:block;font-size:23px;line-height:1.15;font-weight:700;margin-top:3px}.kp b u{text-decoration:none;font-size:11px;font-weight:600;color:var(--mut);margin-left:3px}.kp em{display:block;font-style:normal;color:var(--mut);font-size:9px;margin-top:1px}
.grid2{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:10px;margin-top:10px}.grid3{display:grid;grid-template-columns:1fr 1fr;gap:8px 10px;margin-top:8px}
.sv3{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.sv3 div{border-left:3px solid var(--c);padding:1px 0 1px 8px}.sv3 b{display:block;font-size:19px;line-height:1.1}.sv3 small{color:var(--mut);font-size:9px}
.rkr{display:grid;grid-template-columns:minmax(0,1.6fr) 1fr auto;gap:8px;align-items:center;padding:2px 0}.rkr span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rkr .bar{height:7px;border-radius:4px;background:var(--line2);overflow:hidden}.rkr .bar s{display:block;height:100%;border-radius:0 4px 4px 0;background:var(--br)}.rkr b{font-weight:600}.rkr small{color:var(--mut);font-weight:400}
.em0{color:var(--mut);padding:3px 0;font-size:9.5px}
.ins{margin-top:8px;border-radius:13px;padding:8px 13px;background:color-mix(in srgb,var(--br) 7%,#fff);border:1px solid color-mix(in srgb,var(--br) 22%,#fff)}
.ins h4{font:600 8px/1.3 var(--mono);letter-spacing:.13em;text-transform:uppercase;color:var(--br);margin-bottom:4px;display:flex;align-items:center;gap:6px}
.ins p{font-size:10px;line-height:1.5;color:var(--ink2)}.ins p+p{margin-top:2px}.ins b{font-weight:600;color:var(--ink)}
/* ---- grafik ---- */
.lgd{display:flex;gap:4px 14px;flex-wrap:wrap;color:var(--mut);font-size:9.5px;margin:0 0 4px}.lgd i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:5px;vertical-align:-1px}.lgd i.ln{height:2px;width:14px;border-radius:2px;vertical-align:3px}.lgd b{color:var(--ink);font-weight:600}
.chart svg{display:block;width:100%;height:auto}.chart text{font-family:'IBM Plex Sans','Inter','Segoe UI',Arial,sans-serif}
/* ---- tabel ---- */
table.lt{width:100%;border-collapse:collapse;font-size:9.5px;margin-top:2px}.lt th{text-align:left;font:600 7.5px/1.3 var(--mono);letter-spacing:.09em;text-transform:uppercase;color:var(--mut);padding:6px 6px;border-bottom:1.5px solid var(--ink)}.lt td{padding:5px 6px;border-bottom:1px solid var(--line2);vertical-align:top}.lt thead{display:table-header-group}.lt tr{break-inside:avoid}.lt td b.mono{font-weight:600;font-size:9px;white-space:nowrap}.lt td,.lt th{white-space:nowrap}.lt td:nth-child(7),.lt td:nth-child(8){white-space:normal}
table.lt.sm td,table.lt.sm th{padding:4px 6px}.lt .r{text-align:right}
.lt.wp td{vertical-align:middle}.lt td.wr{white-space:normal}
table.lt.rk td{padding:4px 5px}table.lt.rk th{padding:5px 5px}.lt .nf{display:inline-flex;align-items:center;gap:3px;color:var(--ink2);font-weight:600}.lt .nf svg{color:var(--mut)}
.emp{border:1px dashed var(--line);border-radius:14px;padding:44px 12px;text-align:center;color:var(--mut);margin-top:14px;background:var(--soft)}
/* ---- daftar LKP (laporan bulanan) ---- */
.pgh{position:relative;display:flex;align-items:center;gap:12px;padding-bottom:9px;border-bottom:1px solid var(--line)}.pgh:after{content:'';position:absolute;left:0;bottom:-1px;width:72px;height:2px;border-radius:2px;background:var(--sev)}
.pgh img{height:24px;padding-right:12px;border-right:1px solid var(--line)}.pgh b{display:block;font-size:12px;font-weight:700;letter-spacing:-.005em}.pgh small{display:block;margin-top:2px;font:600 7.5px/1.3 var(--mono);letter-spacing:.13em;text-transform:uppercase;color:var(--mut)}.pgh .pill{border-color:var(--line);background:var(--soft);color:var(--ink2)}
/* ---- galeri lampiran foto (rekap tahunan) ---- */
.gin{margin-top:9px;color:var(--mut);font-size:9.5px}.gin b{color:var(--ink);font-weight:600}
.gal{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:8px}
.gc{margin:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fff;break-inside:avoid;display:flex;flex-direction:column;min-width:0}
.gi{position:relative;aspect-ratio:4/3;background:var(--soft);border-bottom:3px solid var(--c,var(--br))}.gi img{width:100%;height:100%;object-fit:cover;display:block}
.gn{position:absolute;left:7px;top:7px;min-width:21px;height:21px;padding:0 6px;border-radius:11px;background:rgba(255,255,255,.94);color:var(--ink);font:700 9px/21px var(--mono);text-align:center;box-shadow:0 1px 4px rgba(10,17,40,.2)}
.gm{position:absolute;right:7px;bottom:7px;display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:11px;background:rgba(255,255,255,.94);color:var(--ink2);font-size:8px;font-weight:600;box-shadow:0 1px 4px rgba(10,17,40,.2)}
.gc figcaption{padding:7px 9px 8px;display:grid;gap:4px;min-width:0}
.gt{display:flex;justify-content:space-between;align-items:baseline;gap:6px}.gt b{font-size:9.5px;font-weight:600}.gt span{color:var(--mut);font-size:8.5px;white-space:nowrap}
.gch{display:flex;flex-wrap:wrap;gap:3px}.gch .ch{font-size:8px;padding:0 7px}
.gc p{font-size:9px;line-height:1.38;color:var(--ink2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:25px}
.gc small{display:block;color:var(--mut);font-size:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gnf{margin-top:10px;border:1px dashed var(--line);border-radius:11px;padding:7px 11px;color:var(--mut);font-size:9px;background:var(--soft)}.gnf b{color:var(--ink2);font-weight:600}
.its{display:grid;gap:8px;margin-top:10px}
.it{display:grid;grid-template-columns:33mm minmax(0,1fr) 43mm;gap:11px;border:1px solid var(--line);border-left:4px solid var(--c,var(--br));border-radius:13px;padding:8px 10px 8px 8px;break-inside:avoid;background:#fff}
.it .ph{height:28mm;border-radius:9px;overflow:hidden;background:var(--soft);display:grid;place-items:center;color:var(--mut);font-size:9px;border:1px solid var(--line2)}.it .ph img{width:100%;height:100%;object-fit:cover;display:block}
.it .tp{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.it .tp b{font:600 10.5px var(--mono)}.it .tp>span{color:var(--mut);font-size:9.5px}
.it p{margin-top:5px;font-size:10px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.it .mm{margin-top:5px;color:var(--mut);font-size:9px}.it .mm b{color:var(--ink);font-weight:600}
.it .pe{border-left:1px solid var(--line2);padding-left:10px;display:grid;gap:5px;align-content:start}.it .pe small{display:block;font:600 7px/1.2 var(--mono);letter-spacing:.09em;text-transform:uppercase;color:var(--mut2)}.it .pe b{display:block;font-size:10.5px;line-height:1.25;font-weight:600;overflow-wrap:anywhere}.it .pe b.nm{color:var(--mut);font-weight:500}
.it .no{display:inline-grid;place-items:center;min-width:18px;height:18px;border-radius:9px;background:var(--ink);color:#fff;font-size:9px;font-weight:700;padding:0 5px}
/* ---- tanda tangan, footer ---- */
.sgs{display:grid;grid-template-columns:repeat(var(--n,2),minmax(0,1fr));gap:10px;margin-top:auto;padding-top:16px}
.sg{border:1px solid var(--line);border-radius:14px;padding:9px 10px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px 11px;align-items:center;break-inside:avoid;background:#fff}
.sgs{padding-top:12px!important}
.sg h5{grid-column:1/-1;font:600 7.5px/1.3 var(--mono);letter-spacing:.13em;text-transform:uppercase;color:var(--mut)}
.sg .qr{width:78px;height:78px;border:1px solid var(--line);border-radius:10px;padding:3px;display:grid;place-items:center}.sg .qr img{width:100%;height:100%;display:block}
.sg .qr.em{border-style:dashed;color:var(--mut);font-size:8.5px;text-align:center;line-height:1.25;padding:5px;background:var(--soft)}
.sg .nm{display:block;font-weight:700;font-size:11.5px;line-height:1.25}.sg small{display:block;color:var(--mut);font-size:9px}.sg .ok{display:flex;align-items:center;gap:4px;color:var(--g);font-weight:600;font-size:9px;margin-top:2px}
.sg code{display:inline-block;margin-top:3px;font-weight:600;font-size:8px;line-height:1.3;background:var(--soft);border:1px solid var(--line2);border-radius:5px;padding:1px 6px;overflow-wrap:anywhere}
.mc{display:block;width:100%;height:7px;margin-top:12px}
.ft{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:6px;padding-top:6px;border-top:1px solid var(--line);color:var(--mut);font-size:8.5px}
.ft .pn{font:600 8.5px var(--mono);color:var(--ink2);white-space:nowrap}
@media(max-width:640px){body{padding:0}.pg{padding:5mm 5mm 8mm;margin-bottom:8px}.hr-m,.cols,.cols2,.grid2,.grid3{grid-template-columns:1fr}.hr-r{justify-items:start}.kp{grid-template-columns:repeat(2,1fr)}.ppg{grid-template-columns:1fr}.sgs{grid-template-columns:1fr}.stp,.stp.s3{grid-template-columns:repeat(2,1fr);row-gap:12px}.bcw{display:none}.hr-t{flex-wrap:wrap}.co{flex:1 1 0}.meta{margin-left:0;width:100%}.fg,.fg.g3{grid-template-columns:1fr 1fr}.mt{grid-template-columns:1fr}.mt div+div{border-left:0;border-top:1px solid var(--line)}.it{grid-template-columns:1fr}.it .pe{border-left:0;padding-left:0}.lt{display:block;overflow-x:auto}}
@media print{body{background:#fff;padding:0}.hero{box-shadow:none}.pg{max-width:none;min-height:276mm;margin:0;padding:0;box-shadow:none;break-after:page}.pg:last-child{break-after:auto}}`;

  /* ---------------- ikon (stroke) ---------------- */
  const IC = {
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
    cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5L15.5 10"/>',
    chart: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
    pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>'
  },
    ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;

  /* ---------------- helper kecil ---------------- */
  const rFl = v => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(v || '')); return m ? (+m[3]) + ' ' + BLS[+m[2] - 1] + ' ' + m[1] : String(v || '') },
    rD = v => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(v || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null },
    rDays = (a, b) => a == null || b == null ? null : Math.round((b - a) / 864e5),
    rN1 = n => String(Math.round(n * 10) / 10).replace('.', ','),
    rIni = s => String(s || '').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase() || '–',
    rClosed = s => /^(closed|close|selesai)/i.test(String(s || '')),
    rSev = s => /crit/i.test(s) ? 'crit' : /major/i.test(s) ? 'maj' : /minor/i.test(s) ? 'min' : 'na',
    rCat = x => x.cat || 'Tanpa kategori',
    rPct = (v, t) => t ? Math.round(v / t * 100) : 0,
    rCh = (t, c) => `<i class="ch ${c || 'nn'}">${esc(t)}</i>`,
    rSvCh = (t, k) => `<i class="ch" style="background:${SVC[k]}22;color:${k === 'maj' ? '#b4410a' : k === 'na' ? '#5a6685' : SVC[k]}">${esc(t)}</i>`,
    rStC = x => rClosed(x.st) ? 'g' : /overdue/i.test(x.st) ? 'rd' : x.st ? 'am' : 'nn',
    sameN = (a, b) => { a = nz(a).join(' '); b = nz(b).join(' '); return !!a && a === b },
    // satu baris NCR -> objek bernama (nilai galat impor seperti #N/A dikosongkan)
    // by = PELAPOR (Dilaporkan_Oleh, akun login pembuat NCR). Bila isinya sama dengan PIC produksi dan bukan akun di sheet Login,
    // dianggap salah isi (PIC tertukar jadi pelapor) -> dikosongkan, TIDAK pernah diganti PIC.
    rRec = (r, H) => {
      const g = n => { const i = H.indexOf(n); if (i < 0) return ''; const v = String(r[i + 1] == null ? '' : r[i + 1]).trim(); return /^#(N\/A|ERROR|REF|VALUE|NAME|DIV)|^loading/i.test(v) ? '' : v };
      const o = { rn: r[0], id: g('No_NCR'), tgl: g('Tanggal'), pid: g('Project_ID'), proj: g('Nama Project (auto)'), prod: g('Tipe Produk (auto)'), part: g('Part Number'), sn: g('Serial Number'), src: g('Sumber Temuan'), dc: g('Defect_Code'), cat: g('Kategori Defect (auto)'), sev: g('Tingkat Keparahan (auto)'), desc: g('Deskripsi Ketidaksesuaian'), root: g('Kategori Akar Masalah'), act: g('Tindakan_Perbaikan'), disp: g('Kategori'), pic: g('PIC'), st: g('Status_NCR'), t0: g('Tgl_Mulai'), t1: g('Tgl_Selesai'), t2: g('Tgl_Selesai_Aktual'), nf: g('Jumlah_Foto'), by: g(RP_COL) };
      if (o.by && sameN(o.by, o.pic) && !sigBy(o.by)) o.by = '';
      return o;
    },
    rStat = (A, today) => {
      const cl = A.filter(x => rClosed(x.st)), ld = cl.map(x => rDays(rD(x.tgl), rD(x.t2))).filter(v => v != null && v >= 0), ot = cl.filter(x => rD(x.t1) != null && rD(x.t2) != null);
      return { tot: A.length, cl: cl.length, op: A.length - cl.length, lt: A.filter(x => !rClosed(x.st) && (/overdue/i.test(x.st) || (rD(x.t1) != null && rD(x.t1) < today))).length, avg: ld.length ? ld.reduce((a, b) => a + b, 0) / ld.length : null, onp: ot.length ? Math.round(ot.filter(x => rD(x.t2) <= rD(x.t1)).length / ot.length * 100) : null }
    },
    rCnt = (A, fn) => { const m = {}; A.forEach(x => { const k = fn(x); if (k) m[k] = (m[k] || 0) + 1 }); return Object.entries(m).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)) },
    // jenis LKP + warna: urutan dari Lists (Kategori_Defect) = urutan slot palet; jenis di luar daftar ditambahkan di belakang; "Tanpa kategori" abu-abu
    rCats = A => {
      const b = ((typeof S !== 'undefined' && S.L && S.L.Kategori_Defect) || []).slice(); A.forEach(x => { const k = rCat(x); if (!b.includes(k)) b.push(k) });
      let i = 0; return b.map(k => ({ k, c: k === 'Tanpa kategori' ? CATN : CAT[i++ % CAT.length], s: k.replace(/ Defect$/, '') }))
    },
    // akun QC Engineer (sheet Login: jabatan / role "QC Engineer") = penyetuju. Bila pengguna yang login adalah QC Engineer, dialah yang dipakai.
    rEng = () => { const m = S.sig || {}, ks = Object.keys(m).filter(k => /qc engineer|quality control engineer/i.test((m[k][2] || '') + ' ' + (m[k][1] || ''))), me = ks.find(k => nz(k).join() === nz(U.name).join()), k = me || ks[0]; return k ? { n: k, l: m[k][0], j: m[k][1] || 'QC Engineer', me: !!me } : null },
    rRk = (t, a, hint, xt) => `<div class="card"><h4>${t}${hint ? `<em>${hint}</em>` : ''}</h4>${a.length ? a.slice(0, 4).map(([k, v]) => `<div class="rkr"><span title="${esc(k)}">${esc(k)}</span><div class="bar"><s style="width:${Math.max(6, v / a[0][1] * 100)}%"></s></div><b>${v}${xt ? xt(k) : ''}</b></div>`).join('') : '<p class="em0">Belum ada data.</p>'}</div>`,
    rHdr = (ttl, sub, pill) => `<div class="pgh"><img src="${LOGO}" alt=""><div><b>${esc(ttl)}</b><small>${esc(sub)}</small></div>${pill ? `<span class="pill">${esc(pill)}</span>` : ''}</div>`,
    rSec = (n, t, ico, body) => `<div class="sec"><h3><span class="n">${n}</span>${esc(t)}${ico ? ic(ico) : ''}</h3>${body}</div>`;

  /* hero terang (kop surat): logo + perusahaan + blok info dokumen (meta) / pill · eyebrow + judul + deskripsi + chip · barcode + lencana (keparahan / keputusan) */
  const rCv = o => `<header class="hero"><div class="hr-t"><div class="lg"><img src="${LOGO}" alt=""></div><div class="co"><b>${esc(S.co)}</b><span>${esc(o.kind)}</span></div>${o.meta ? `<div class="meta">${o.meta.filter(m => m && m[1]).map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>` : o.pill ? `<span class="pill">${esc(o.pill)}</span>` : ''}</div>
<div class="hr-m"><div><span class="eyebrow">${esc(o.eye || 'Dokumen sistem')}</span><h1${o.mono ? ' class="mono"' : ''}>${esc(o.h1)}${o.h1a ? ` <span class="ac">${esc(o.h1a)}</span>` : ''}</h1>${o.sub ? `<div class="sub">${o.sub}</div>` : ''}${o.ds ? `<p class="ds">${esc(o.ds)}</p>` : ''}${o.chs ? `<div class="chs">${o.chs}</div>` : ''}</div>${o.bc || o.vb ? `<div class="hr-r">${o.bc ? `<div class="bcw">${bcSVG(o.bc)}<small>${esc(o.bc)}</small></div>` : ''}${o.vb ? `<div class="vb"><b>${esc(o.vb[0])}</b><small>${esc(o.vb[1])}</small></div>` : ''}</div>` : ''}</div></header>`,
    // siklus dokumen: d = selesai, x = ditolak, kosong = belum; langkah kosong pertama jadi "sedang berjalan"
    rStp = a => { let f = 0; a.forEach(s => { if (!s.d && !f) { s.d = 'c'; f = 1 } }); return `<div class="stp${a.length === 3 ? ' s3' : ''}">${a.map((x, i) => `<div class="st ${x.d || ''}${x.d === 'd' && a[i + 1] && a[i + 1].d === 'd' ? ' l' : ''}"><i></i><b>${esc(x.t)}</b><span>${esc(x.s || '')}</span><span>${esc(x.u || '')}</span></div>`).join('')}</div>` },
    // kartu orang dengan peran jelas (tone: '' pelapor, pr produksi, ap approval)
    rPp = (role, name, sub, tone) => `<div class="pp ${name ? tone || '' : 'nm'}"><span class="av">${esc(name ? rIni(name) : '?')}</span><div><small>${esc(role)}</small><b>${esc(name || 'Belum tercatat')}</b>${sub ? `<em>${esc(sub)}</em>` : ''}</div></div>`,
    // kartu tanda tangan: QR dari link kolom Tanda Tangan sheet Login + No. Auth
    rSg = (t, name, jab, link, au, at, msg, nt) => `<div class="sg"><h5>${esc(t)}</h5>${link ? `<div class="qr"><img alt="QR tanda tangan" src="${qrURL(link, 260)}"></div>` : `<div class="qr em">${esc(msg || 'Belum ditandatangani')}</div>`}<div><span class="nm">${esc(name || '—')}</span><small>${esc(jab || '')}</small>${link ? `<span class="ok">${ic('shield')} Ditandatangani secara digital</span>` : ''}${link && au ? `<code>${esc(au)}</code>` : ''}${at ? `<small>${esc(at)}</small>` : ''}${nt ? `<small>${esc(nt)}</small>` : ''}</div></div>`;
  // garis teks mikro anti-edit (nomor dokumen) di atas footer; id pola unik per pemanggilan
  let mcN = 0;
  const rMc = t => { const s = esc((t + '   ').repeat(3)), id = 'mcp' + (++mcN); return `<svg class="mc" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="${id}" width="380" height="7" patternUnits="userSpaceOnUse"><text x="0" y="5.6" font-family="Arial,sans-serif" font-size="5" font-weight="700" fill="#2f5bff" fill-opacity=".38" textLength="376" lengthAdjust="spacingAndGlyphs">${s}</text></pattern></defs><rect width="100%" height="7" fill="url(#${id})"/></svg>` },
    rFt = (id, vn, pg) => `${rMc(id + ' · ' + S.co)}<div class="ft"><span>Dicetak ${esc(now())} oleh ${esc(U.name)} · sistem ERP QC</span><span>Dokumen elektronik, sah tanpa tanda tangan basah. Tiap QR memiliki No. Auth sendiri.</span>${pg ? `<span class="pn">${esc(pg)}</span>` : ''}${vn && vn.length ? `<img alt="Verifikasi" style="width:42px;height:42px" src="${qrURL(API + '?fn=verify&no=' + encodeURIComponent(vn.join(',')), 300)}">` : ''}</div>`,
    rDoc = (ttl, cls, body, multi) => `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${rFont}<title>${esc(ttl)}</title><style>${RCSS}</style></head><body>${multi ? body : `<div class="pg ${cls}">${body}</div>`}</body></html>`,
    // blok pengesahan laporan periodik: Dibuat oleh = akun yang login; Disetujui oleh = akun QC Engineer
    rSumSg = docNo => {
      const eng = rEng(), mine = U.sig || ((S.sig || {})[U.name] || [])[0] || '', au = n => 'DOC-' + fnv(docNo + '|' + n + '|' + nowJ());
      const a = rSg('Dibuat oleh', U.name, U.jabatan || U.role || 'Pengguna', mine, au(U.name), now(), 'Link tanda tangan belum diisi di sheet Login');
      const b = !eng ? rSg('Disetujui oleh', '', 'Quality Control Engineer', '', '', '', 'Akun QC Engineer belum ada di sheet Login')
        : eng.me ? rSg('Disetujui oleh', eng.n, eng.j, eng.l, au(eng.n), now(), 'Link tanda tangan belum diisi di sheet Login')
          : rSg('Disetujui oleh', eng.n, eng.j, '', '', '', 'Menunggu tanda tangan QC Engineer');
      return `<div class="sgs" style="--n:2">${a}${b}</div>`
    },
    // jendela pratinjau report (iframe) + tombol cetak
    rOpen = (html, o) => {
      const ov = document.createElement('div'); ov.className = 'ov';
      ov.innerHTML = `<div class="md rpv"><iframe title="Report ${esc(o.id)}"></iframe><div class="fa"><button class="btn gh" id="rx">Tutup</button><button class="btn xl" id="rpn"><span class="e">🖨️</span> Cetak / Simpan PDF</button></div></div>`;
      document.body.append(ov); const f = ov.querySelector('iframe'); f.srcdoc = html;
      const off = () => { ov.remove(); document.removeEventListener('keydown', kd) }, kd = e => { if (e.key === 'Escape' && !document.querySelector('.fbx')) off() };
      document.addEventListener('keydown', kd); ov.onclick = e => { if (e.target === ov) off() }; ov.querySelector('#rx').onclick = off; ov.querySelector('#rpn').onclick = () => { f.contentWindow.focus(); f.contentWindow.print() }
    };

  /* ====================================== 1) REPORT INSPEKSI ====================================== */
  // bila tanda tangan Inspector belum ada di data sesi (mis. link baru diisi di sheet Login), ambil ulang dari server lalu tampilkan report
  function rpt(rn) {
    if (cur === 'ncr') return ncrRpt(rn);
    const r = T.d.rows.find(x => x[0] === rn);
    if (r && !rpt.rf) {
      const i = T.d.headers.findIndex((h, k) => k >= (cur === 'imi' ? 8 : 18) && /^inspector/i.test(hd(h).replace(/ ?\(auto\)/i, ''))), n = i < 0 ? '' : String(r[i + 1] == null ? '' : r[i + 1]).trim();
      if (n && !sigBy(n)) { rpt.rf = 1; tp(1); return api('sigs').then(m => { if (m) S.sig = m }).catch(() => { }).then(() => { tp(-1); try { rpt0(rn) } finally { rpt.rf = 0 } }) }
    }
    rpt0(rn)
  }
  function rpt0(rn) {
    try {
      const m = S.mods[cur], r = T.d.rows.find(x => x[0] === rn); if (!r) return;
      const H = T.d.headers, id = rid(r), ap = (T.d.ap || {})[id] || {}, E = ap.E, C = ap.C, okE = !!E && E[0] === 'Disetujui', okC = !!C && C[0] === 'Disetujui', sp = cur === 'imi' ? 8 : 18,
        cl = H.map((h, i) => ({ i, h: hd(h).replace(/ ?\(auto\)/i, ''), v: dt(String(r[i + 1] == null ? '' : r[i + 1]), dtk([i])[i]) })),
        inf = cl.filter(x => x.i > 0 && x.i < sp && x.v !== '' && !/sisa hari/i.test(x.h)), rs = cl.filter(x => x.i >= sp && x.v !== ''),
        vd = [...rs].reverse().find(x => /^(status|hasil akhir)$/i.test(x.h)),
        nt = rs.filter(x => /catatan/i.test(x.h) && x.v !== '-').map(x => x.v).join(' · '),
        bd = rs.filter(x => !/catatan/i.test(x.h) && x !== vd),
        ins = (rs.find(x => /^inspector/i.test(x.h)) || {}).v || '', tg = (rs.find(x => /^tanggal/i.test(x.h)) || {}).v || '',
        is = sigBy(ins), ia = 'INS-' + fnv(id + '|' + (is ? is.n : ins) + '|' + (is ? is.l : '')), eg = rEng(),
        unit = inf.filter(x => /^(customer|unit number|part number)$/i.test(x.h)).map(x => x.v).join('  /  '),
        vc = vd ? chip(vd.v) : '', sc2 = vc === 'g' ? 's-ok' : vc === 'rd' ? 's-crit' : vc === 'am' ? 's-wait' : 's-na',
        kv = x => { const c = chip(x.v); return `<div class="f"><small>${esc(x.h)}</small><b>${c ? `<i class="ch ${c}">${esc(x.v)}</i>` : esc(x.v)}</b></div>` },
        phx = (v, ok) => v && v[0] === 'Ditolak' ? 'Ditolak' : ok ? 'Link tanda tangan belum diisi di sheet Login' : 'Menunggu persetujuan',
        aps = (E && E[0] === 'Ditolak') || (C && C[0] === 'Ditolak') ? 'Ditolak' : okE && okC ? 'Disetujui' : okE ? 'Menunggu Client' : okC ? 'Menunggu Engineer' : 'Menunggu', vn = [okE && E[5], okC && C[5]].filter(Boolean),
        stp = rStp([{ t: 'Inspeksi', s: tg, u: ins, d: vd || rs.length ? 'd' : '' }, { t: 'QC Engineer', s: E ? fd(E[2]) : '', u: E ? E[1] : (eg ? eg.n : ''), d: okE ? 'd' : E && E[0] === 'Ditolak' ? 'x' : '' }, { t: 'QC Client', s: C ? fd(C[2]) : '', u: C ? C[1] : '', d: okC ? 'd' : C && C[0] === 'Ditolak' ? 'x' : '' }]),
        engSg = okE ? rSg('Quality Control Engineer', E[1], E[3] || 'QC Engineer', asig(E), E[5], fd(E[2]), phx(E, okE))
          : rSg('Quality Control Engineer', E && E[0] === 'Ditolak' ? E[1] : (eg ? eg.n : ''), E && E[3] || (eg ? eg.j : 'QC Engineer'), '', '', E && E[0] === 'Ditolak' ? fd(E[2]) : '', E && E[0] === 'Ditolak' ? 'Ditolak' : 'Menunggu persetujuan'),
        html = rDoc('Report_' + id, sc2, `${rCv({ kind: 'Laporan inspeksi · ' + m.n, eye: 'Laporan inspeksi', meta: [['No. dokumen', id], ['Tanggal inspeksi', tg || '—']], bc: id, h1: id, mono: 1, sub: esc(unit || m.n), vb: vd ? [vd.v, 'Keputusan inspeksi'] : null })}${stp}
<div class="mt"><div><small>Tanggal inspeksi</small><b>${esc(tg || '—')}</b></div><div><small>Inspector</small><b>${esc(ins || '—')}</b></div><div><small>Approval</small><b>${esc(aps)}</b></div></div>
${rSec('01', 'Informasi order dan unit', 'doc', `<div class="fg g3">${inf.map(kv).join('')}</div>`)}
${rSec('02', 'Hasil pemeriksaan', 'list', `<div class="fg">${bd.map(kv).join('') || '<div class="f"><small>Belum ada hasil inspeksi</small></div>'}</div>`)}
${rSec('03', 'Catatan', 'pen', `<div class="nt">${esc(nt) || '—'}</div>`)}
<div class="sgs" style="--n:3">${rSg('Inspector', ins, is ? is.j : 'QC Inspector', is && is.l, ia, '', 'Tanda tangan tidak ditemukan di sheet Login')}${engSg}${rSg('Quality Control Client', okC ? C[1] : '', okC ? C[3] : 'QC Client', okC ? asig(C) : '', okC ? C[5] : '', okC ? fd(C[2]) : '', phx(C, okC))}</div>
${rFt(id, vn)}`);
      rOpen(html, { id })
    } catch (e) { toast('Gagal membuat report: ' + e.message, 1) }
  }

  /* ====================================== 2) REPORT LKP / NCR (per dokumen) ====================================== */
  async function ncrRpt(rn) {
    const D = T.d, r = D.rows.find(x => x[0] === rn); if (!r) return; const x = rRec(r, D.headers);
    busy('Menyiapkan report');
    try {
      if ((x.by && !sigBy(x.by)) || !rEng()) { try { const m = await api('sigs'); if (m) S.sig = m } catch (e) { } }
      let fotos = []; if (+x.nf > 0) { try { fotos = (await api('foto', { m: 'ncr', id: x.id })).fotos || [] } catch (e) { toast('Foto temuan gagal dimuat: ' + e.message, 1) } }
      const html = ncrHTML(D, r, fotos); idle(); rOpen(html, { id: x.id })
    } catch (e) { idle(); toast('Gagal membuat report: ' + e.message, 1) }
  }
  // garis waktu penyelesaian: temuan -> target (penanda) -> selesai / hari ini
  function rSla(x, closed, today) {
    const a = rD(x.tgl), t = rD(x.t1), z = closed ? rD(x.t2) : today; if (a == null || z == null) return '';
    const end = Math.max(z, t == null ? z : t, a + 864e5), span = end - a, pos = v => Math.max(0, Math.min(100, (v - a) / span * 100)),
      late = t != null && z > t, c = closed ? (late ? '#dc3c3d' : '#0b8a5f') : (late ? '#dc3c3d' : '#2f5bff');
    return `<div class="sla"><div class="tr"><div class="fl" style="width:${Math.max(2, pos(z))}%;--c:${c}"></div>${t != null ? `<div class="mk" style="left:calc(${pos(t)}% - 1px)"><span style="${pos(t) < 8 ? 'left:0;transform:none' : pos(t) > 92 ? 'left:auto;right:0;transform:none' : ''}">TARGET</span></div>` : ''}</div><div class="ax"><span>Temuan · ${esc(rFl(x.tgl))}</span><span>${closed ? 'Selesai' : 'Hari ini'} · ${esc(rFl(new Date(z).toISOString().slice(0, 10)))}</span></div></div>`
  }
  function ncrHTML(D, r, fotos) {
    const x = rRec(r, D.headers), id = x.id, ap = (D.ap || {})[id] || {}, E = ap.E, C = ap.C, okE = !!E && E[0] === 'Disetujui', okC = !!C && C[0] === 'Disetujui', sv = rSev(x.sev),
      closed = rClosed(x.st), today = rD(nowJ()), dT = rD(x.tgl), d1 = rD(x.t1), d2 = rD(x.t2),
      lead = closed && dT != null && d2 != null ? rDays(dT, d2) : null, age = dT != null ? rDays(dT, today) : null,
      late = closed && d1 != null && d2 != null ? rDays(d1, d2) : !closed && d1 != null ? rDays(d1, today) : null,
      tm = late == null ? '—' : late > 0 ? 'Terlambat ' + late + ' hari' : closed ? 'Tepat waktu' : late === 0 ? 'Jatuh tempo hari ini' : 'Sisa ' + (-late) + ' hari',
      rb = x.by, rsg = rb ? sigBy(rb) : null, drv = !!(D.rpd || {})[x.rn], ra = 'INS-' + fnv(id + '|' + (rsg ? rsg.n : rb) + '|' + (rsg ? rsg.l : '')), eg = rEng(),
      vn = [okE && E[5], okC && C[5]].filter(Boolean),
      stp = rStp([{ t: 'Dilaporkan QC', s: rFl(x.tgl), u: rb || 'Pelapor belum tercatat', d: x.tgl ? 'd' : '' }, { t: 'Tindak lanjut produksi', s: x.t0 ? 'Mulai ' + rFl(x.t0) : '', u: x.pic, d: x.t0 || closed ? 'd' : '' }, { t: closed ? 'Selesai' : 'Penyelesaian', s: closed && x.t2 ? rFl(x.t2) : x.t1 ? 'Target ' + rFl(x.t1) : '', u: x.st, d: closed ? 'd' : '' }, { t: 'Disetujui QC Engineer', s: E ? rFl((E[2] || '').slice(0, 10)) : '', u: E ? E[1] : (eg ? eg.n : ''), d: okE ? 'd' : E && E[0] === 'Ditolak' ? 'x' : '' }]),
      kv = (a, b) => b ? `<div class="f"><small>${esc(a)}</small><b>${esc(b)}</b></div>` : '',
      ft = (fotos || []).slice(0, 3).map((b, i) => `<img alt="Foto temuan ${i + 1}" src="${fsrc(b)}">`).join(''),
      // approval = akun QC Engineer: catatan Approval bila ada, bila belum tampil akun QC Engineer dari sheet Login (menunggu)
      eng = okE ? rSg('Disetujui oleh', E[1], E[3] || 'QC Engineer', asig(E), E[5], rFl((E[2] || '').slice(0, 10)), 'Link tanda tangan belum diisi di sheet Login')
        : E && E[0] === 'Ditolak' ? rSg('Disetujui oleh', E[1], E[3] || 'QC Engineer', '', '', rFl((E[2] || '').slice(0, 10)), 'Ditolak oleh QC Engineer')
          : rSg('Disetujui oleh', eg ? eg.n : '', eg ? eg.j : 'Quality Control Engineer', '', '', '', eg ? 'Menunggu persetujuan QC Engineer' : 'Akun QC Engineer belum ada di sheet Login'),
      cli = C ? (okC ? rSg('Disetujui oleh (Client)', C[1], C[3] || 'QC Client', asig(C), C[5], rFl((C[2] || '').slice(0, 10)), 'Link tanda tangan belum diisi di sheet Login') : rSg('Disetujui oleh (Client)', C[1], C[3] || 'QC Client', '', '', rFl((C[2] || '').slice(0, 10)), 'Ditolak oleh QC Client')) : '',
      chs = (x.st ? rCh(x.st, rStC(x)) : '') + (x.cat ? rCh(x.cat) : '') + (x.dc ? rCh(x.dc) : '') + (x.disp ? rCh('Disposisi: ' + x.disp, 'bl2') : ''),
      body = `${rCv({ kind: 'Laporan Ketidaksesuaian Produk · LKP / NCR', eye: 'Non-conformance report', meta: [['No. dokumen', id], ['Tanggal temuan', rFl(x.tgl) || '—']], bc: id, h1: id, mono: 1, sub: 'Dilaporkan ' + esc(rFl(x.tgl)) + (rb ? ' oleh <b>' + esc(rb) + '</b>' : ' · pelapor belum tercatat'), ds: x.desc || 'Deskripsi ketidaksesuaian belum diisi.', chs, vb: [x.sev || 'Belum dinilai', 'Tingkat keparahan'] })}${stp}
${rSec('01', 'Pihak terkait', 'user', `<div class="ppg">${rPp('Pelapor · QC Inspector', rb, drv ? 'Dari Inspector pada inspeksi sumber temuan' : rsg ? rsg.j : 'Akun pembuat LKP')}${rPp('PIC Produksi · tindak lanjut', x.pic, 'Penindak lanjut LKP di produksi', 'pr')}${rPp('Approval · QC Engineer', okE ? E[1] : eg && !(E && E[0] === 'Ditolak') ? eg.n : E && E[0] === 'Ditolak' ? E[1] : '', okE ? 'Disetujui ' + rFl((E[2] || '').slice(0, 10)) : E && E[0] === 'Ditolak' ? 'Ditolak' : 'Menunggu persetujuan', 'ap')}</div>`)}
<div class="sec"><div class="cols"><div><h3 class="sh"><span class="n">02</span>Identitas temuan</h3><div class="fg">${kv('Project', x.proj)}${kv('Tipe produk', x.prod)}${kv('Part number', x.part)}${kv('Serial number', x.sn)}${kv('Sumber temuan', x.src)}${kv('Kode defect', x.dc)}${kv('Kategori defect', x.cat)}${kv('Tanggal temuan', rFl(x.tgl))}</div></div>
<div><h3 class="sh"><span class="n">03</span>Foto temuan</h3>${ft ? `<div class="fts f${Math.min(3, fotos.length)}">${ft}</div>` : '<div class="nof">Tidak ada foto temuan</div>'}</div></div></div>
${rSec('04', 'Tindak lanjut produksi', 'tool', `${rSla(x, closed, today)}<div class="mx" style="margin:0;border:0;padding:0;margin-top:8px"><div><b>${closed ? (lead == null ? '—' : lead + ' hari') : (age == null ? '—' : age + ' hari')}</b><small>${closed ? 'Lama penyelesaian' : 'Umur LKP (berjalan)'}</small></div><div><b>${x.t1 ? esc(rFl(x.t1)) : '—'}</b><small>Target selesai</small></div><div><b>${esc(tm)}</b><small>Ketepatan waktu</small></div></div>
<div class="cols2" style="margin-top:8px"><div class="tx"><small>Kategori akar masalah</small>${esc(x.root || '—')}</div><div class="tx"><small>Tindakan perbaikan</small>${esc(x.act || '—')}</div></div>`)}
<div class="sgs" style="--n:${C ? 3 : 2}">${rSg('Dilaporkan oleh', rb, rsg ? rsg.j : 'QC Inspector', rsg && rsg.l, ra, rFl(x.tgl), rb ? 'Link tanda tangan belum diisi di sheet Login' : 'Pelapor belum tercatat', drv ? 'Dari Inspector pada inspeksi sumber temuan' : '')}${eng}${cli}</div>
${rFt(id, vn)}`;
    return rDoc('Report_' + id, 's-' + sv, body)
  }

  /* ====================================== grafik tren (SATU grafik untuk laporan bulanan & tahunan) ====================================== */
  // kolom bertumpuk per jenis LKP (jumlah dilaporkan per bulan) + garis "masih terbuka di akhir bulan". hi = indeks bulan yang disorot (laporan bulanan)
  function trendSVG(mo, cats, year, cutoff, hi) {
    const W = 720, Ht = 218, L = 30, R = 16, T0 = 22, B = 28, pw = W - L - R, ph = Ht - T0 - B, mx = Math.max(4, ...mo.map(x => Math.max(x.tot, x.open))), step = mx <= 6 ? 1 : mx <= 12 ? 2 : mx <= 30 ? 5 : 10, top = Math.ceil(mx / step) * step, y = v => T0 + ph - v / top * ph, bw = pw / 12, bd = Math.min(24, bw * .5), gap = 2,
      rr = (x, yy, w, h, r) => { r = Math.min(r, h, w / 2); return `M${x},${yy + h}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + w - r}Q${x + w},${yy} ${x + w},${yy + r}V${yy + h}Z` };
    let s = `<svg viewBox="0 0 ${W} ${Ht}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tren LKP per bulan tahun ${year}">`, lab = '';
    for (let v = 0; v <= top; v += step) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? '#e9ecf3' : '#c2c8d6'}" stroke-width="1"/><text x="${L - 7}" y="${y(v) + 3.5}" text-anchor="end" font-size="10" fill="#5a6685">${v}</text>`;
    mo.forEach((x, i) => {
      const cx = L + i * bw + bw / 2, x0 = cx - bd / 2, fut = i > cutoff, dim = hi != null && i !== hi; let acc = 0;
      if (hi != null && i === hi) s += `<rect x="${cx - bw / 2 + 2}" y="${T0 - 8}" width="${bw - 4}" height="${ph + 8}" rx="8" fill="#2f5bff" fill-opacity=".07"/>`;
      if (!fut) {
        const idx = cats.map((c, k) => x.v[k] ? k : -1).filter(k => k >= 0), last = idx[idx.length - 1];
        s += `<g opacity="${dim ? .5 : 1}">`;
        cats.forEach((c, k) => {
          const v = x.v[k]; if (!v) return; const h0 = v / top * ph, h = Math.max(1, h0 - (k === last ? 0 : gap)), yy = y(acc + v) + (k === last ? 0 : gap);
          s += `<path d="${k === last ? rr(x0, yy, bd, h, 4) : `M${x0},${yy}h${bd}v${h}h${-bd}z`}" fill="${c.c}"><title>${BLS[i]} ${year}: ${v} ${esc(c.s)}</title></path>`;
          if (h >= 14 && bd >= 14) lab += `<text x="${cx}" y="${yy + h / 2 + 3.6}" text-anchor="middle" font-size="10" font-weight="700" fill="${CATT(c.c)}" opacity="${dim ? .7 : 1}">${v}</text>`; acc += v
        });
        s += '</g>';
        if (x.tot) s += `<text x="${cx}" y="${y(x.tot) - 7}" text-anchor="middle" font-size="11" font-weight="700" fill="#0a1128" opacity="${dim ? .6 : 1}">${x.tot}</text>`
      }
      s += `<text x="${cx}" y="${Ht - 9}" text-anchor="middle" font-size="10.5" fill="${fut ? '#aab3c7' : hi === i ? '#0a1128' : '#5a6685'}" font-weight="${fut ? 400 : 600}">${BLS[i]}</text>`
    });
    const pts = mo.map((x, i) => i <= cutoff ? [L + i * bw + bw / 2, y(x.open), x.open, i] : null).filter(Boolean);
    if (pts.length) {
      s += `<polyline points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="#0a1128" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      pts.forEach(p => { s += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#0a1128" stroke="#fff" stroke-width="2"><title>${BLS[p[3]]} ${year}: ${p[2]} masih terbuka di akhir bulan</title></circle>` });
      const q = pts[pts.length - 1]; s += `<text x="${Math.min(q[0] + 9, W - R - 2)}" y="${q[1] - 10}" text-anchor="${q[0] + 9 > W - R - 44 ? 'end' : 'start'}" font-size="10" font-weight="700" fill="#0a1128">${q[2]} terbuka</text>`
    }
    return s + lab + '</svg>'
  }
  // data bulanan satu tahun dari semua LKP
  function rMonths(all, year, cats, cutoffYearCheck) {
    const A = all.filter(x => x.tgl.slice(0, 4) === String(year)), ci = k => cats.findIndex(c => c.k === k), mo = Array.from({ length: 12 }, () => ({ v: cats.map(() => 0), tot: 0, open: 0 }));
    A.forEach(x => { const i = +x.tgl.slice(5, 7) - 1; if (i >= 0 && i < 12) { mo[i].v[ci(rCat(x))]++; mo[i].tot++ } });
    for (let i = 0; i < 12; i++) { const end = Date.UTC(year, i + 1, 0); mo[i].open = A.filter(x => rD(x.tgl) <= end && (!rClosed(x.st) || rD(x.t2 || x.t1 || x.tgl) > end)).length }
    const cy = +nowJ().slice(0, 4), cm = +nowJ().slice(5, 7) - 1;
    return { A, mo, cutoff: year < cy ? 11 : year === cy ? cm : -1 }
  }
  const rLegend = (cats, mo, A) => `<div class="lgd">${cats.filter((c, k) => mo.some(x => x.v[k])).map(c => `<span><i style="background:${c.c}"></i>${esc(c.s)} <b>${A.filter(x => rCat(x) === c.k).length}</b></span>`).join('')}<span><i class="ln" style="background:#0a1128"></i>Masih terbuka di akhir bulan</span></div>`;

  /* ====================================== 3) LAPORAN LKP BULANAN ====================================== */
  let LK = { ph: {}, m: 'm' };
  function lkpRep() {
    cur = 'lkprep'; LK = { ph: {}, m: (LK && LK.m) || 'm' };
    $('#ct').innerHTML = `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;background:#fff;padding:10px 14px;border-radius:14px;border:1px solid var(--line)"><div class="seg" id="lpmd" style="margin:0;min-width:230px"><button type="button" data-m="m">Bulanan</button><button type="button" data-m="y">Rekap tahunan</button></div><input type="month" id="lpm" value="${nowJ().slice(0, 7)}" style="padding:8px 10px;border-radius:10px;border:1.5px solid var(--line)"><select id="lpy" style="padding:8px 10px;border-radius:10px;border:1.5px solid var(--line)"></select><button class="btn gh" id="lpx" disabled>⬇ Export PDF A4</button><small id="lps" style="color:var(--mut)">Memuat…</small></div><iframe id="lpf" title="Pratinjau laporan LKP" style="width:100%;height:80vh;border:1px solid var(--line);border-radius:14px;margin-top:12px;background:#dfe5f2"></iframe>`;
    const setM = m => { LK.m = m; $('#lpmd').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); $('#lpm').hidden = m !== 'm'; $('#lpy').hidden = m !== 'y' };
    $('#lpmd').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.m !== LK.m) { setM(b.dataset.m); lkpLoad() } };
    $('#lpm').onchange = () => lkpLoad(); $('#lpy').onchange = () => lkpLoad();
    $('#lpx').onclick = () => { const w = $('#lpf').contentWindow; w.focus(); w.print() };
    setM(LK.m); lkpLoad(1)
  }
  // muat foto pertama tiap LKP yang punya foto (nf > 0) ke cache LK.ph[No_NCR], w permintaan paralel; berhenti bila pengguna sudah pindah tampilan (n berubah)
  async function loadPh(rows, n, s, w) {
    const todo = rows.filter(r => +r.nf > 0 && !(r.id in LK.ph)); let i = 0, d = 0;
    const run = async () => { while (i < todo.length && n === lkpLoad.n) { const r = todo[i++]; try { LK.ph[r.id] = ((await api('foto', { m: 'ncr', id: r.id })).fotos || [])[0] || '' } catch (e) { } s.textContent = 'Memuat foto ' + (++d) + '/' + todo.length + '…' } };
    await Promise.all(Array.from({ length: Math.min(w, todo.length) }, run))
  }
  async function lkpLoad(first) {
    const s = $('#lps'), n = lkpLoad.n = (lkpLoad.n || 0) + 1; if (!s) return;
    $('#lpx').disabled = true; s.textContent = 'Memuat data NCR…';
    try {
      const D = LK.d || (LK.d = await api('list', { m: 'ncr', all: 1 }));
      if (!rEng() && !LK.sg) { LK.sg = 1; try { const m = await api('sigs'); if (m) S.sig = m } catch (e) { } } // akun QC Engineer dibaca dari sheet Login
      const all = D.rows.map(r => rRec(r, D.headers)).filter(x => x.id && rD(x.tgl) != null), cy = +nowJ().slice(0, 4), yl = $('#lpy');
      if (!yl.options.length) {
        const ys = [...new Set(all.map(x => +x.tgl.slice(0, 4)).concat(cy))].sort((a, b) => b - a), has = y => all.some(x => +x.tgl.slice(0, 4) === y);
        yl.innerHTML = ys.map(y => `<option>${y}</option>`).join(''); yl.value = has(cy) ? cy : (ys.find(has) || cy)
      }
      if (LK.m === 'y') {
        const y = +yl.value, ry = all.filter(x => +x.tgl.slice(0, 4) === y);
        await loadPh(ry, n, s, 6); if (n !== lkpLoad.n) return; // foto ikut dimuat; hasilnya di-cache, jadi membuka rekap yang sama lagi langsung tampil
        $('#lpf').srcdoc = rekapHTML(D, y, LK.ph); s.textContent = 'Rekap tren LKP tahun ' + y + ' · ' + ry.length + ' LKP · ' + ry.filter(x => LK.ph[x.id]).length + ' foto · pratinjau di bawah'; $('#lpx').disabled = false; return
      }
      const el = $('#lpm'); let p = el.value;
      if (first && all.length && !all.some(x => x.tgl.slice(0, 7) === p)) { p = all.map(x => x.tgl.slice(0, 7)).sort().pop(); el.value = p }
      if (!el.value) { s.textContent = 'Pilih periode.'; return }
      const rows = all.filter(x => x.tgl.slice(0, 7) === p).sort((a, b) => a.tgl.localeCompare(b.tgl) || a.rn - b.rn);
      await loadPh(rows, n, s, 4); if (n !== lkpLoad.n) return; rows.forEach(r => { r.ph = LK.ph[r.id] || '' });
      $('#lpf').srcdoc = lkpHtml(p, rows, D); s.textContent = rows.length + ' NCR pada periode ini · pratinjau di bawah'; $('#lpx').disabled = false
    } catch (e) { s.textContent = e.message }
  }
  // Halaman 1 = ringkasan + SATU grafik (tren setahun, bulan terpilih disorot) + tabel rincian per jenis (angka, bukan grafik kedua) + pelapor / PIC + pengesahan
  function lkpHtml(p, rows, D) {
    const [y, m] = p.split('-'), bl = BLN[+m - 1], ttl = 'Laporan LKP Fabrikasi ' + bl + ' ' + y, doc = 'LKP-' + y + '-' + m, tot = rows.length, PER = 5, np = 1 + Math.max(1, Math.ceil(tot / PER)), today = rD(nowJ()),
      allR = ((D && D.rows) || []).map(r => rRec(r, D.headers)).filter(x => x.id && rD(x.tgl) != null),
      cats = rCats(allR.length ? allR.filter(x => x.tgl.slice(0, 4) === y) : rows), ci = k => cats.findIndex(c => c.k === k), st = rStat(rows, today), ap = (D && D.ap) || {},
      Y = rMonths(allR.length ? allR : rows, +y, cats), hi = +m - 1,
      ct = cats.map(c => rows.filter(r => rCat(r) === c.k).length), mx = Math.max(0, ...ct), ti = ct.indexOf(mx),
      sv = ['crit', 'maj', 'min'].map(c => [SVN[c], rows.filter(r => rSev(r.sev) === c).length, SVC[c]]), un = rows.filter(r => rSev(r.sev) === 'na').length,
      nb = rows.filter(r => !r.by).length,
      picX = k => { const o = rows.filter(r => r.pic === k && !rClosed(r.st)).length; return o ? ` <small>(${o} terbuka)</small>` : '' },
      page1 = `<section class="pg s-na">${rCv({ kind: 'Laporan LKP · Ketidaksesuaian Produk', eye: 'Laporan periodik · bulanan', meta: [['No. dokumen', doc], ['Periode', bl + ' ' + y]], h1: 'Laporan LKP Fabrikasi', h1a: bl + ' ' + y, sub: '<b>' + tot + ' dokumen LKP</b> · sumber data modul NCR · data per ' + esc(now()) })}
<div class="kp"><div style="--c:#2f5bff"><small>Total LKP</small><b>${tot}</b><em>temuan pada periode ini</em></div><div style="--c:#0b8a5f"><small>Selesai (Closed)</small><b>${st.cl}</b><em>${rPct(st.cl, tot)}% dari total</em></div><div style="--c:#c76a00"><small>Masih berjalan</small><b>${st.op}</b><em>${st.lt ? st.lt + ' terlambat' : 'tidak ada yang terlambat'}</em></div><div style="--c:#6a4ce2"><small>Rata-rata selesai</small><b>${st.avg == null ? '—' : rN1(st.avg)}${st.avg == null ? '' : '<u>hari</u>'}</b><em>${st.onp == null ? 'belum ada yang selesai' : st.onp + '% tepat waktu'}</em></div></div>
<div class="card" style="margin-top:10px"><h4>Tren LKP tahun ${y}<em>${bl} disorot · ${tot} LKP</em></h4>${rLegend(cats, Y.mo, Y.A)}<div class="chart">${trendSVG(Y.mo, cats, +y, Y.cutoff, hi)}</div></div>
<div class="grid2"><div class="card"><h4>Rincian per jenis LKP<em>${tot && mx ? 'Terbanyak: ' + esc(cats[ti].s) + ' · ' + mx + ' (' + rPct(mx, tot) + '%)' : ''}</em></h4><table class="lt sm"><thead><tr><th>Jenis LKP</th><th class="r">Jumlah</th><th class="r">%</th></tr></thead><tbody>${cats.map((c, i) => ct[i] || i < 5 ? `<tr><td><i style="display:inline-block;width:8px;height:8px;border-radius:3px;background:${c.c};margin-right:7px"></i>${esc(c.s)}</td><td class="r"><b>${ct[i]}</b></td><td class="r">${rPct(ct[i], tot)}%</td></tr>` : '').join('')}</tbody></table></div>
<div class="card"><h4>Tingkat keparahan<em>${un ? un + ' belum dinilai' : ''}</em></h4><div class="sv3" style="grid-template-columns:1fr">${sv.map(([k, v, c]) => `<div style="--c:${c}"><b>${v}</b><small>${k}</small></div>`).join('')}</div></div></div>
<div class="grid3">${rRk('Pelapor · akun QC', rCnt(rows, x => x.by), nb ? nb + ' belum tercatat' : 'akun yang membuat LKP')}${rRk('PIC Produksi', rCnt(rows, x => x.pic), 'penindak lanjut', picX)}</div>
${rSumSg(doc)}${rFt(doc, [], '1 / ' + np)}</section>`;
    let pg = page1;
    for (let n = 0; n < np - 1; n++) {
      const c = rows.slice(n * PER, n * PER + PER);
      pg += `<section class="pg s-na">${rHdr(ttl, 'Lampiran · rincian temuan ketidaksesuaian', bl + ' ' + y)}<div class="its">${c.length ? c.map((r, i) => {
        const k = Math.max(0, ci(rCat(r))), cc = cats[k] ? cats[k].c : CATN, E = (ap[r.id] || {}).E, okE = !!E && E[0] === 'Disetujui', sk = rSev(r.sev), im = r.ph ? fsrc(r.ph) : '', eg = rEng();
        return `<div class="it" style="--c:${cc}"><div class="ph">${im ? `<img src="${im}" alt="">` : 'Tanpa foto'}</div><div><div class="tp"><i class="no">${n * PER + i + 1}</i><b>${esc(r.id)}</b><span>${esc(rFl(r.tgl))}</span></div><div class="tp" style="margin-top:5px">${rCh(rCat(r) === 'Tanpa kategori' ? rCat(r) : cats[k].s, 'nn')}${r.sev ? rSvCh(r.sev, sk) : ''}${r.st ? rCh(r.st, rStC(r)) : ''}</div><p>${esc(r.desc || '—')}</p><div class="mm"><b>${esc([r.pid, r.sn].filter(Boolean).join(' · ') || '—')}</b> · ${esc((r.src || '').replace(/ Inspection$/, '') || '—')}${r.disp ? ' · ' + esc(r.disp) : ''}</div></div>
<div class="pe"><div><small>Dilaporkan oleh (QC)</small><b${r.by ? '' : ' class="nm"'}>${esc(r.by || 'Belum tercatat')}</b></div><div><small>PIC Produksi</small><b${r.pic ? '' : ' class="nm"'}>${esc(r.pic || '—')}</b></div><div><small>Approval QC Engineer</small><b${okE ? '' : ' class="nm"'}>${okE ? esc(E[1]) : E && E[0] === 'Ditolak' ? 'Ditolak' : eg ? esc(eg.n) + ' · menunggu' : 'Menunggu'}</b></div></div></div>`
      }).join('') : '<div class="emp">Belum ada NCR pada periode ini</div>'}</div><div style="margin-top:auto">${rFt(doc, [], (n + 2) + ' / ' + np)}</div></section>`
    }
    return rDoc(ttl, '', pg, 1)
  }

  /* ====================================== 4) REKAP TREN LKP TAHUNAN ====================================== */
  function rekapHTML(D, year, ph) {
    ph = ph || LK.ph || {}; // peta No_NCR -> foto pertama (base64); diisi lkpLoad() sebelum report dibuat
    const H = D.headers, all = D.rows.map(r => rRec(r, H)).filter(x => x.id && rD(x.tgl) != null), today = rD(nowJ()), doc = 'LKP-THN-' + year, ttl = 'Rekap tren LKP tahun ' + year,
      cats = rCats(all.filter(x => x.tgl.slice(0, 4) === String(year))), ci = k => cats.findIndex(c => c.k === k), Y = rMonths(all, year, cats), A = Y.A.sort((a, b) => a.tgl < b.tgl ? -1 : a.tgl > b.tgl ? 1 : a.id < b.id ? -1 : 1), mo = Y.mo, cutoff = Y.cutoff,
      st = rStat(A, today), tot = st.tot, pk = mo.reduce((b, x, i) => x.tot > mo[b].tot ? i : b, 0),
      sv = ['crit', 'maj', 'min'].map(c => [SVN[c], A.filter(x => rSev(x.sev) === c).length]), nb = A.filter(x => !x.by).length,
      picX = k => { const o = A.filter(x => x.pic === k && !rClosed(x.st)).length; return o ? ` <small>(${o} terbuka)</small>` : '' },
      topC = rCnt(A, x => rCat(x))[0], topP = rCnt(A, x => x.pic)[0], topS = rCnt(A, x => (x.src || '').replace(/ Inspection$/, ''))[0],
      // ringkasan otomatis: kalimat dihitung dari data, bukan teks tetap
      ins = tot ? [
        `Sepanjang ${year} tercatat <b>${tot} LKP</b>; bulan terbanyak <b>${BLN[pk]}</b> (${mo[pk].tot} LKP).`,
        topC ? `Jenis dominan: <b>${esc(topC[0].replace(/ Defect$/, ''))}</b> (${topC[1]} LKP, ${rPct(topC[1], tot)}%)${topS ? '; paling sering ditemukan pada tahap <b>' + esc(topS[0]) + '</b> (' + topS[1] + ')' : ''}.` : '',
        `${st.cl} LKP selesai (${rPct(st.cl, tot)}%)${st.avg == null ? '' : ', rata-rata penyelesaian <b>' + rN1(st.avg) + ' hari</b>'}${st.onp == null ? '' : ', ' + st.onp + '% tepat waktu'}; ${st.op ? '<b>' + st.op + '</b> masih terbuka' + (st.lt ? ' (' + st.lt + ' terlambat)' : '') : 'tidak ada yang tersisa terbuka'}.`
      ].filter(Boolean) : [],
      // tabel rincian ringkas (28 baris / halaman, kolom jumlah foto) + lampiran foto: foto temuan pertama tiap LKP, galeri 9 per halaman A4
      AP = A.filter(x => ph[x.id]), nph = AP.length, NF = A.filter(x => !ph[x.id]), PER = 28, GP = 9, nt = tot ? Math.ceil(tot / PER) : 0, ng = Math.ceil(nph / GP), np = 1 + nt + ng,
      phS = nph ? [`<b>${nph} dari ${tot} LKP</b> memiliki foto temuan; foto dilampirkan pada halaman ${nt + 2}${ng > 1 ? '–' + np : ''}.`] : tot ? ['Belum ada foto temuan yang terlampir pada LKP tahun ini.'] : [],
      row = (x, i) => { const c = rClosed(x.st), dd = c ? rDays(rD(x.tgl), rD(x.t2)) : rDays(rD(x.tgl), today), sk = rSev(x.sev), k = Math.max(0, ci(rCat(x))); return `<tr><td>${i + 1}</td><td><b class="mono">${esc(x.id)}</b></td><td>${esc(rFl(x.tgl))}</td><td>${esc(x.sn)}</td><td><i style="display:inline-block;width:7px;height:7px;border-radius:2px;background:${cats[k] ? cats[k].c : CATN};margin-right:5px"></i>${esc(cats[k] ? cats[k].s : rCat(x))}</td><td>${x.sev ? rSvCh(x.sev, sk) : '—'}</td><td class="wr">${esc(x.by || 'Belum tercatat')}</td><td class="wr">${esc(x.pic || '—')}</td><td>${rCh(x.st || '—', rStC(x))}</td><td>${dd == null ? '—' : dd + ' hr' + (c ? '' : ' *')}</td><td class="r">${+x.nf > 0 ? `<span class="nf">${ic('cam')}${+x.nf}</span>` : '—'}</td></tr>` },
      // kartu galeri: nomor = nomor urut di tabel rincian; warna garis bawah foto = warna jenis LKP
      gal = x => { const i = A.indexOf(x), k = Math.max(0, ci(rCat(x))), sk = rSev(x.sev), n = +x.nf || 1; return `<figure class="gc" style="--c:${cats[k] ? cats[k].c : CATN}"><div class="gi"><img src="${fsrc(ph[x.id])}" alt="Foto temuan ${esc(x.id)}"><span class="gn">${i + 1}</span>${n > 1 ? `<span class="gm">${ic('cam')} 1 dari ${n} foto</span>` : ''}</div><figcaption><div class="gt"><b class="mono">${esc(x.id)}</b><span>${esc(rFl(x.tgl))}</span></div><div class="gch">${rCh(cats[k] ? cats[k].s : rCat(x))}${x.sev ? rSvCh(x.sev, sk) : ''}${x.st ? rCh(x.st, rStC(x)) : ''}</div><p>${esc(x.desc || 'Deskripsi belum diisi.')}</p><small>${esc([x.sn, (x.src || '').replace(/ Inspection$/, ''), x.pic ? 'PIC ' + x.pic : ''].filter(Boolean).join(' · ') || '—')}</small></figcaption></figure>` },
      page1 = `<section class="pg s-na">${rCv({ kind: 'Rekap tren LKP · Ketidaksesuaian Produk', eye: 'Laporan periodik · tahunan', meta: [['No. dokumen', doc], ['Periode', 'Jan – Des ' + year]], h1: 'Rekap tren LKP tahun', h1a: String(year), sub: '<b>' + tot + ' dokumen LKP</b> · ' + nph + ' berfoto · sumber modul NCR · data per ' + esc(now()) })}
${tot ? `<div class="kp" style="--n:5"><div style="--c:#2f5bff"><small>Total LKP</small><b>${tot}</b><em>dilaporkan tahun ${year}</em></div><div style="--c:#0b8a5f"><small>Selesai</small><b>${st.cl}</b><em>${rPct(st.cl, tot)}% dari total</em></div><div style="--c:#c76a00"><small>Masih terbuka</small><b>${st.op}</b><em>${st.lt} terlambat</em></div><div style="--c:#6a4ce2"><small>Rata-rata selesai</small><b>${st.avg == null ? '—' : rN1(st.avg)}${st.avg == null ? '' : '<u>hari</u>'}</b><em>${st.onp == null ? '' : st.onp + '% tepat waktu'}</em></div><div style="--c:#12a594"><small>Bulan puncak</small><b>${BLS[pk]}</b><em>${mo[pk].tot} LKP</em></div></div>
<div class="card" style="margin-top:10px"><h4>Tren bulanan LKP ${year}<em>${sv.map(([k, v]) => k + ' ' + v).join(' · ')}</em></h4>${rLegend(cats, mo, A)}<div class="chart">${trendSVG(mo, cats, year, cutoff)}</div></div>
<div class="ins"><h4>${ic('spark')} Ringkasan otomatis</h4>${ins.concat(phS).map(t => `<p>${t}</p>`).join('')}</div>
<div class="grid3">${rRk('Sumber temuan', rCnt(A, x => (x.src || '').replace(/ Inspection$/, '')), 'tahap inspeksi asal LKP')}${rRk('Kategori akar masalah', rCnt(A, x => x.root.replace(/\s*\(.*\)\s*$/, '')), '')}${rRk('PIC Produksi', rCnt(A, x => x.pic), 'penindak lanjut', picX)}${rRk('Pelapor · akun QC', rCnt(A, x => x.by), nb ? nb + ' belum tercatat' : 'akun yang membuat LKP')}</div>`
        : `<div class="emp">Belum ada LKP / NCR pada tahun ${year}.</div>`}
${rSumSg(doc)}${rFt(doc, [], '1 / ' + np)}</section>`;
    let pg = page1;
    for (let n = 0; n < nt; n++) pg += `<section class="pg s-na">${rHdr(ttl, 'Lampiran · rincian LKP', 'Tahun ' + year)}<div class="sec" style="margin-top:10px"><table class="lt rk"><thead><tr><th>No</th><th>No. NCR</th><th>Tanggal</th><th>Serial</th><th>Jenis</th><th>Tingkat</th><th>Dilaporkan oleh</th><th>PIC Produksi</th><th>Status</th><th>Durasi</th><th class="r">Foto</th></tr></thead><tbody>${A.slice(n * PER, n * PER + PER).map((x, i) => row(x, n * PER + i)).join('')}</tbody></table>${n === nt - 1 ? '<p class="em0" style="margin-top:6px">* durasi berjalan (LKP belum selesai) · durasi selesai = tanggal temuan sampai tanggal selesai aktual · Foto = jumlah foto temuan' + (nph ? '; foto temuan pertama tiap LKP dilampirkan mulai halaman ' + (nt + 2) : '') + '</p>' : ''}</div><div style="margin-top:auto">${rFt(doc, [], (n + 2) + ' / ' + np)}</div></section>`;
    for (let g = 0; g < ng; g++) { const c = AP.slice(g * GP, g * GP + GP), last = g === ng - 1;
      pg += `<section class="pg s-na">${rHdr(ttl, 'Lampiran foto temuan · ' + nph + ' LKP berfoto', 'Tahun ' + year)}${g ? '' : `<p class="gin">Foto temuan pertama dari tiap LKP yang memiliki foto, urut menurut tanggal temuan. <b>Nomor pada foto</b> sama dengan nomor urut di tabel rincian; foto lengkap tersedia pada report LKP masing-masing.</p>`}<div class="gal">${c.map(gal).join('')}</div>${last && NF.length ? `<div class="gnf"><b>${NF.length} LKP tanpa foto:</b> ${NF.map(x => esc(x.id)).join(', ')}</div>` : ''}<div style="margin-top:auto">${rFt(doc, [], (nt + g + 2) + ' / ' + np)}</div></section>` }
    return rDoc(ttl, '', pg, 1)
  }

  /* ---- ekspor ke lingkup global (menimpa fungsi lama di index.html) + hook uji ---- */
  Object.assign(window, { rpt, rpt0, ncrRpt, lkpRep, lkpLoad, lkpHtml, rekapHTML, ncrHTML });
  window.__rp = { rRec, rEng, trendSVG, rMonths, rCats };
})();
