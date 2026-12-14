"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, LayoutDashboard, Wallet, HandCoins, ReceiptText, Tags, Search, Pencil, Plus, LogOut, Trash2, Coins } from "lucide-react";
import { deleteMasterPemasukan, getMaster, getMasterKodeRef, getWargaAktifPenerima, tambahMasterKodeRef, tambahMasterPemasukan, updateMasterPemasukanDetail, updateMasterPemasukanNominal, type MasterPemasukanRow, type WargaAktifPenerima } from "../../../lib/rt-api";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
const money = (n:number) => new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(n||0);
const TYPES = [
  { value:"IURAN", label:"Iuran" },
  { value:"DANSOS", label:"Dana Sosial (bulanan)" },
  { value:"JIMPITAN", label:"Jimpitan" },
  { value:"SANTUNAN", label:"Santunan" },
  { value:"ACARA", label:"Acara" },
];

export default function MasterPemasukanPage() {
  const router = useRouter();
  const [rows,setRows] = useState<MasterPemasukanRow[]>([]);
  const [tipe,setTipe] = useState("");
  const [editingId,setEditingId] = useState("");
  const [namaItem,setNamaItem] = useState("");
  const [nikPenerima,setNikPenerima] = useState("");
  const [namaPenerima,setNamaPenerima] = useState("");
  const [wargaAktif,setWargaAktif] = useState<WargaAktifPenerima[]>([]);
  const [loadingPenerima,setLoadingPenerima] = useState(false);
  const [kodeRef,setKodeRef] = useState("");
  const [kodeRefs,setKodeRefs] = useState<string[]>([]);
  const [loadingKodeRef,setLoadingKodeRef] = useState(false);
  const [kodeRefOpen,setKodeRefOpen] = useState(false);
  const kodeRefBox = useRef<HTMLDivElement>(null);
  const [tanggal,setTanggal] = useState(today());
  const [nominal,setNominal] = useState("0");
  const [keterangan,setKeterangan] = useState("");
  const [filter,setFilter] = useState("ALL");
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [loggingOut,setLoggingOut] = useState(false);
  const [error,setError] = useState("");
  const [success,setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result:any = await getMaster();
      setRows((result.rows || []) as MasterPemasukanRow[]);
    } catch(e) { setError(e instanceof Error ? e.message : "Gagal memuat APP_MASTER."); }
    finally { setLoading(false); }
  },[]);
  useEffect(()=>{ void load(); },[load]);

  useEffect(() => {
    if (tipe !== "SANTUNAN") {
      setNikPenerima("");
      setNamaPenerima("");
      return;
    }
    let cancelled = false;
    setLoadingPenerima(true);
    getWargaAktifPenerima()
      .then(result => { if (!cancelled) {
        const list = result.rows || [];
        const selected = nikPenerima ? { nik: nikPenerima, nama: namaPenerima } : null;
        setWargaAktif(selected && !list.some(item => item.nik === selected.nik) ? [...list, selected] : list);
      } })
      .catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : "Gagal memuat warga aktif."); })
      .finally(() => { if (!cancelled) setLoadingPenerima(false); });
    return () => { cancelled = true; };
  }, [tipe]);

  useEffect(() => {
    let cancelled = false;
    setKodeRefs([]); setKodeRefOpen(false);
    if (!tipe) { setLoadingKodeRef(false); return () => { cancelled = true; }; }
    setLoadingKodeRef(true);
    getMasterKodeRef(tipe)
      .then(result => { if (!cancelled) setKodeRefs(result.rows || []); })
      .catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : "Gagal memuat Kode / Ref."); })
      .finally(() => { if (!cancelled) setLoadingKodeRef(false); });
    return () => { cancelled = true; };
  }, [tipe]);

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (kodeRefBox.current && !kodeRefBox.current.contains(event.target as Node)) setKodeRefOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  async function saveKodeRef() {
    const value = kodeRef.trim();
    if (!value) return setError("Isi Kode / Ref yang ingin ditambahkan.");
    if (kodeRefs.some(item => item.toLocaleLowerCase("id") === value.toLocaleLowerCase("id"))) { setKodeRefOpen(false); return; }
    setSaving(true); setError(""); setSuccess("");
    try {
      await tambahMasterKodeRef(tipe, value);
      setKodeRefs(current => [...current, value].sort((a,b)=>a.localeCompare(b,"id")));
      setKodeRef(value); setKodeRefOpen(false);
      setSuccess(`Kode / Ref “${value}” ditambahkan untuk tipe ${tipe}.`);
    } catch(e) { setError(e instanceof Error ? e.message : "Gagal menambahkan Kode / Ref."); }
    finally { setSaving(false); }
  }

  function clearForm() {
    setEditingId(""); setTipe(""); setNamaItem(""); setNikPenerima(""); setNamaPenerima("");
    setKodeRef(""); setKodeRefOpen(false); setTanggal(today()); setNominal("0"); setKeterangan("");
  }

  function startEdit(row: MasterPemasukanRow) {
    setEditingId(row.id); setTipe(row.tipe); setNamaItem(row.namaItem); setNikPenerima(row.nikPenerima || "");
    setNamaPenerima(row.namaPenerima || ""); setKodeRef(row.kodeRef || ""); setTanggal(row.tanggal || today());
    setNominal(String(row.nominal)); setKeterangan(row.keterangan || ""); setKodeRefOpen(false);
    if (row.tipe === "SANTUNAN") {
      setWargaAktif(current => {
        const list = current.filter(item => item.nik !== row.nikPenerima);
        return row.nikPenerima ? [...list, { nik: row.nikPenerima, nama: row.namaPenerima || row.nikPenerima }] : list;
      });
      getWargaAktifPenerima().then(result => {
        const list = result.rows || [];
        setWargaAktif(row.nikPenerima && !list.some(item => item.nik === row.nikPenerima)
          ? [...list, { nik: row.nikPenerima, nama: row.namaPenerima || row.nikPenerima }] : list);
      }).catch(() => {});
    }
    setError(""); setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function add() {
    if (!tipe) return setError("Pilih tipe master terlebih dahulu.");
    if (!namaItem.trim()) return setError("Nama item wajib diisi.");
    if (!editingId && !tanggal) return setError("Tanggal berlaku wajib diisi.");
    const amount = Number(nominal);
    if (!editingId && (!Number.isFinite(amount) || amount < 0)) return setError("Nominal harus angka nol atau lebih.");
    if (tipe === "SANTUNAN" && !nikPenerima) return setError("Pilih penerima santunan dari daftar warga aktif.");
    setSaving(true); setError(""); setSuccess("");
    try {
      if (kodeRef.trim() && !kodeRefs.some(item => item.toLocaleLowerCase("id") === kodeRef.trim().toLocaleLowerCase("id"))) {
        await tambahMasterKodeRef(tipe, kodeRef.trim());
        setKodeRefs(current => [...current, kodeRef.trim()].sort((a,b)=>a.localeCompare(b,"id")));
      }
      if (editingId) {
        const id = editingId;
        await updateMasterPemasukanDetail({ id, namaItem: namaItem.trim(), nikPenerima: nikPenerima.trim(), namaPenerima: namaPenerima.trim(), kodeRef: kodeRef.trim() });
        setSuccess(`Master ${id} berhasil diperbarui.`);
        clearForm(); await load(); return;
      }
      const result = await tambahMasterPemasukan({
        tipe, namaItem: namaItem.trim(), nikPenerima: nikPenerima.trim(),
        namaPenerima: namaPenerima.trim(), kodeRef: kodeRef.trim(), tanggal,
        nominal: amount, keterangan: keterangan.trim()
      });
      setSuccess(`Master ${result.row?.id || ""} berhasil ditambahkan.`);
      clearForm();
      await load();
    } catch(e) { setError(e instanceof Error ? e.message : "Gagal menambahkan master."); }
    finally { setSaving(false); }
  }

  async function editNominal(row: MasterPemasukanRow) {
    const value = window.prompt("Nominal master (Rp)", String(row.nominal));
    if (value === null) return;
    const amount = Number(value.replace(/\./g, "").replace(/,/g, ".").trim());
    if (!Number.isFinite(amount) || amount < 0) return setError("Nominal harus angka nol atau lebih.");
    if (amount === row.nominal) return;
    setSaving(true); setError(""); setSuccess("");
    try { await updateMasterPemasukanNominal(row.id, amount); setSuccess(`Nominal master ${row.id} berhasil diperbarui.`); await load(); }
    catch(e) { setError(e instanceof Error ? e.message : "Gagal mengubah nominal master."); }
    finally { setSaving(false); }
  }

  async function removeMaster(row: MasterPemasukanRow) {
    if (!row.canDelete) return setError("Master sudah digunakan di detail pemasukan dan tidak bisa dihapus.");
    if (!window.confirm(`Hapus master ${row.id} — ${row.namaItem}?`)) return;
    setSaving(true); setError(""); setSuccess("");
    try { await deleteMasterPemasukan(row.id); setSuccess(`Master ${row.id} berhasil dihapus.`); await load(); }
    catch(e) { setError(e instanceof Error ? e.message : "Gagal menghapus master."); }
    finally { setSaving(false); }
  }

  async function logout() {
    setLoggingOut(true);
    try {
      const response=await fetch("/api/pemasukan-auth/logout",{method:"POST",cache:"no-store"});
      if(!response.ok) throw new Error("Logout gagal.");
      router.replace("/kas"); router.refresh();
    } catch(e) { setError(e instanceof Error ? e.message : "Logout gagal."); setLoggingOut(false); }
  }

  const shown=rows.filter(r=>filter==="ALL" || r.tipe===filter);
  const filteredKodeRefs=kodeRefs.filter(item=>item.toLocaleLowerCase("id").includes(kodeRef.trim().toLocaleLowerCase("id")));
  const itemPlaceholder: Record<string,string> = {
    IURAN: "Contoh: Iuran Bulanan",
    DANSOS: "Contoh: Dana Sosial Bulanan",
    JIMPITAN: "Contoh: Jimpitan Rutin",
    SANTUNAN: "Nama warga yang disantuni / sakit",
    ACARA: "Contoh: Isra Mi'raj / 17 Agustus"
  };
  return <main className="mpPage">
{error&&<div className="mpAlert error">{error}</div>}
    {success&&<div className="mpAlert success">{success}</div>}
    <section className="mpCard">
      <div className="mpTitle"><Plus size={20}/><div><h2>{editingId?`Edit Master ${editingId}`:"Tambah Master Baru"}</h2><p>{editingId?"Nama item, penerima santunan, dan Kode / Ref dapat diubah. Nominal dan tanggal tetap." : "Pilih tipe terlebih dahulu, lalu isi data master."}</p></div></div>
      <div className="mpGrid">
        <label>Tipe<select value={tipe} disabled={Boolean(editingId)} onChange={e=>{const next=e.target.value;setTipe(next);setNamaItem("");setNikPenerima("");setNamaPenerima("");setKodeRef("");}}><option value="">Pilih tipe master...</option>{TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
        {!tipe ? <p className="typePrompt">Pilih tipe master terlebih dahulu untuk membuka form lainnya.</p> : <>
        <label>Nama Item<input value={namaItem} onChange={e=>setNamaItem(e.target.value)} placeholder={itemPlaceholder[tipe]||"Masukkan nama item"}/></label>
        {tipe==="SANTUNAN"&&<label>Penerima Santunan
          <select value={nikPenerima} disabled={loadingPenerima || wargaAktif.length===0} onChange={e=>{
            const selected = wargaAktif.find(w=>w.nik===e.target.value);
            setNikPenerima(selected?.nik || ""); setNamaPenerima(selected?.nama || "");
          }}>
            <option value="">{loadingPenerima?"Memuat warga aktif...":wargaAktif.length?"Pilih warga penerima santunan":"Tidak ada warga aktif"}</option>
            {wargaAktif.map(w=><option key={w.nik} value={w.nik}>{w.nama} — {w.nik}</option>)}
          </select>
          <small>Penerima dipilih dari daftar warga aktif.</small>
        </label>}
        <label>Tanggal Berlaku<input type="date" value={tanggal} disabled={Boolean(editingId)} onChange={e=>setTanggal(e.target.value)}/></label>
        <label>Nominal (Rp)<input type="number" min="0" value={nominal} disabled={Boolean(editingId)} onChange={e=>setNominal(e.target.value)}/></label>
        <label>Kode / Ref
          <div className="refDropdown" ref={kodeRefBox}>
            <input role="combobox" aria-expanded={kodeRefOpen} aria-controls={`kodeRefOptions-${tipe}`} aria-autocomplete="list" value={kodeRef} onFocus={()=>setKodeRefOpen(true)} onChange={e=>{setKodeRef(e.target.value);setKodeRefOpen(true);}} placeholder={loadingKodeRef?"Memuat kode...":"Pilih atau cari kode/ref"}/>
            {kodeRefOpen&&<div className="refMenu" id={`kodeRefOptions-${tipe}`} role="listbox">
              {loadingKodeRef?<div className="refEmpty">Memuat kode / ref...</div>:filteredKodeRefs.map(item=><button type="button" className="refOption" key={item} role="option" aria-selected={kodeRef===item} onMouseDown={e=>e.preventDefault()} onClick={()=>{setKodeRef(item);setKodeRefOpen(false);}}>{item}</button>)}
              {!loadingKodeRef&&!filteredKodeRefs.length&&<div className="refEmpty">Belum ada kode yang cocok.</div>}
              {kodeRef.trim()&&!kodeRefs.some(item=>item.toLocaleLowerCase("id")===kodeRef.trim().toLocaleLowerCase("id"))&&<button type="button" className="refAddOption" onMouseDown={e=>e.preventDefault()} onClick={()=>void saveKodeRef()} disabled={saving}><Plus size={15}/> Tambah “{kodeRef.trim()}” untuk {tipe}</button>}
            </div>}
          </div>
          <small>Pilihan Kode / Ref tersimpan terpisah untuk setiap tipe.</small>
        </label>
        <label className="wide">Keterangan<input value={keterangan} disabled={Boolean(editingId)} onChange={e=>setKeterangan(e.target.value)} placeholder="Catatan tambahan"/></label>
        </>}
      </div>
      <div className="mpActions"><button onClick={add} disabled={saving||!tipe}><Plus size={16}/>{saving?"Menyimpan...":editingId?"Simpan Perubahan":"Simpan Master"}</button>{editingId&&<button className="cancelEdit" onClick={clearForm} disabled={saving}>Batal</button>}</div>
    </section>
    <section className="mpCard">
      <div className="mpListHead"><div><h2>Data APP_MASTER</h2><p>{rows.length} data · {rows.filter(r=>r.status).length} aktif</p></div><div className="mpFilter"><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="ALL">Semua tipe</option>{TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select><button onClick={()=>void load()}>Refresh</button></div></div>
      {loading?<p>Memuat APP_MASTER...</p>:shown.length===0?<p>Belum ada data master.</p>:<div className="mpTableWrap"><table><thead><tr><th>ID</th><th>Tipe</th><th>Nama Item</th><th>Kode / Ref</th><th>Tanggal</th><th>Nominal</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{shown.map(row=><tr key={row.id}><td><strong className="mpId">{row.id}</strong></td><td>{row.tipe}</td><td><strong>{row.namaItem}</strong>{row.nikPenerima&&<small>Penerima: {row.namaPenerima||row.nikPenerima}</small>}{row.keterangan&&<small>{row.keterangan}</small>}</td><td>{row.kodeRef||"—"}</td><td>{row.tanggal||"—"}</td><td>{money(row.nominal)}</td><td><span className={row.status?"mpStatus active":"mpStatus inactive"}>{row.status?"Aktif":"Nonaktif"}</span></td><td><div className="masterRowActions"><button className="mpIconButton" aria-label="Edit data master" title="Edit nama, penerima, atau Kode / Ref" onClick={()=>startEdit(row)} disabled={saving}><Pencil size={16}/></button><button className="mpIconButton" aria-label="Edit nominal" title={row.canEditNominal?"Edit nominal":"Nominal terkunci karena sudah dipakai transaksi"} onClick={()=>void editNominal(row)} disabled={saving||!row.canEditNominal}><Coins size={16}/></button><button className="mpIconButton delete" aria-label="Hapus master" title={row.canDelete?"Hapus master":"Tidak bisa dihapus karena sudah dipakai transaksi"} onClick={()=>void removeMaster(row)} disabled={saving||!row.canDelete}><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div>}
    </section>
    <style jsx>{`
      .mpPage{min-height:100vh;background:#f6f8fc;color:#0f172a;padding:28px 30px 50px}.mpHeader,.mpTabs,.mpCard,.mpAlert{max-width:1200px;margin-left:auto;margin-right:auto}.mpHeader{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:16px}h1{font-size:27px;margin:0}.mpHeader p,.mpTitle p,.mpListHead p{color:#64748b;margin:6px 0 0}.mpLogout,.mpFilter button{display:flex;align-items:center;gap:8px;padding:10px 14px;border:1px solid #dbe2ea;background:#fff;border-radius:9px;cursor:pointer}.mpTabs{display:flex;gap:9px;align-items:center;padding:10px;background:#eef2f7;border:1px solid #e1e7f0;border-radius:15px;margin-bottom:20px;overflow-x:auto}.mpTabs :global(.tabItem){display:inline-flex;align-items:center;gap:8px;flex:0 0 auto;min-height:42px;padding:0 14px;border:1px solid #d8e0eb;border-radius:10px;background:#fff;color:#475569!important;text-decoration:none!important;font-size:13px;font-weight:650;white-space:nowrap}.mpTabs :global(.tabItem.active){background:#2563eb;border-color:#2563eb;color:#fff!important;box-shadow:0 3px 8px #2563eb33}.mpCard{background:#fff;border:1px solid #e5eaf0;border-radius:14px;padding:22px;margin-bottom:18px}.mpTitle{display:flex;align-items:center;gap:12px;margin-bottom:18px}.mpTitle h2,.mpListHead h2{font-size:19px;margin:0}.mpGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.mpGrid label{display:grid;gap:7px;font-size:13px;font-weight:650;color:#334155}.mpGrid input,.mpGrid select,.mpFilter select{height:42px;padding:0 11px;border:1px solid #cbd5e1;border-radius:8px;background:white;font:inherit}.mpGrid label small{font-weight:400;color:#64748b}.refControl{display:flex;gap:8px;align-items:center}.refControl input{min-width:0;flex:1}.addRef{height:42px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 10px;border:1px solid #bfdbfe;border-radius:8px;background:#eff6ff;color:#1d4ed8;font-size:12px;font-weight:700;white-space:nowrap;cursor:pointer}.addRef:disabled{opacity:.5;cursor:wait}.mpGrid .wide{grid-column:1/-1}.mpActions{display:flex;justify-content:flex-end;margin-top:16px}.mpActions button{display:flex;align-items:center;gap:8px;height:42px;padding:0 18px;border:0;border-radius:9px;background:#2563eb;color:#fff;font-weight:700;cursor:pointer}.mpListHead{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px}.mpFilter{display:flex;gap:8px}.mpTableWrap{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:11px 9px;border-bottom:1px solid #e8edf3;white-space:nowrap}th{background:#f8fafc;color:#475569}td small{display:block;color:#94a3b8;margin-top:3px;white-space:normal}.mpId{color:#2563eb}.mpStatus{display:inline-block;padding:4px 9px;border-radius:99px;font-size:12px;font-weight:700}.mpStatus.active{background:#dcfce7;color:#166534}.mpStatus.inactive{background:#f1f5f9;color:#64748b}.mpToggle{display:inline-flex;align-items:center;gap:6px;border:1px solid #dbe2ea;border-radius:8px;background:#fff;padding:7px 10px;cursor:pointer}.masterRowActions{display:flex;gap:6px}.mpIconButton{width:34px;height:34px;display:grid;place-items:center;border:1px solid #dbe2ea;border-radius:8px;background:white;color:#334155;cursor:pointer}.mpIconButton.delete{color:#b91c1c}.mpIconButton:disabled{opacity:.35;cursor:not-allowed}@media(max-width:700px){.mpPage{padding:18px 14px 36px}.mpGrid{grid-template-columns:1fr}.mpGrid .wide{grid-column:auto}.mpListHead{align-items:flex-start;flex-direction:column}.refControl{align-items:stretch;flex-direction:column}.addRef{width:100%}.mpHeader h1{font-size:23px}}
      .mpAlert{padding:12px 14px;border-radius:9px;margin-bottom:14px}.mpAlert.error{background:#fef2f2;color:#b91c1c;border:1px solid #fecaca}.mpAlert.success{background:#f0fdf4;color:#166534;border:1px solid #bbf7d0}
    `}</style>
    <style jsx>{`
      .typePrompt{grid-column:1/-1;margin:0;padding:14px 15px;border:1px dashed #cbd5e1;border-radius:9px;background:#f8fafc;color:#64748b;font-size:13px}
      .mpActions .cancelEdit{border:1px solid #dbe2ea;background:#fff;color:#334155}
      .mpGrid input:disabled,.mpGrid select:disabled{background:#f1f5f9;color:#64748b;cursor:not-allowed}
      .refDropdown{position:relative;width:100%}
      .refDropdown input{width:100%;min-width:0}
      .refMenu{position:absolute;top:calc(100% + 6px);left:0;right:0;z-index:40;max-height:260px;overflow-y:auto;padding:5px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;box-shadow:0 14px 32px rgba(15,23,42,.18)}
      .refOption,.refAddOption{display:flex;width:100%;min-height:38px;align-items:center;text-align:left;padding:8px 10px;border:0;border-radius:7px;background:#fff;color:#1e293b;font:inherit;cursor:pointer}
      .refOption:hover,.refOption[aria-selected="true"]{background:#eff6ff;color:#1d4ed8}
      .refAddOption{gap:7px;margin-top:4px;border-top:1px solid #e2e8f0;border-radius:0 0 7px 7px;color:#1d4ed8;font-size:12px;font-weight:700}
      .refAddOption:hover{background:#eff6ff}.refAddOption:disabled{opacity:.5;cursor:wait}
      .refEmpty{padding:11px 10px;color:#64748b;font-size:12px}
    `}</style>
  </main>;
}
