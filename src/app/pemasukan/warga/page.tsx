'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Pencil, Plus, RefreshCw, UserRoundX, X } from 'lucide-react';
import { getWargaStatus, nonaktifkanWarga, simpanWargaStatus, type WargaStatusRow } from '../../../lib/rt-api';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const emptyForm = () => ({ nik: '', nama: '', tanggalMulai: today(), tanggalSelesai: '', keterangan: 'AKTIF', statusWarga: 'Warga Tetap', iuranAktif: true, santunanAktif: true, dansosAktif: false });
type FormData = ReturnType<typeof emptyForm>;

export default function WargaStatusPage() {
  const [rows, setRows] = useState<WargaStatusRow[]>([]);
  const [asOfDate, setAsOfDate] = useState(today());
  const [form, setForm] = useState<FormData>(emptyForm());
  const [editing, setEditing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('AKTIF');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [deactivateTarget, setDeactivateTarget] = useState<WargaStatusRow | null>(null);
  const [deactivateMonth, setDeactivateMonth] = useState(today().slice(0, 7));
  const [deactivating, setDeactivating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await getWargaStatus(); setRows(result.rows || []); }
    catch (e) { setError(e instanceof Error ? e.message : 'Gagal memuat data warga.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setAsOfDate(today());
      void getWargaStatus().then(result => setRows(result.rows || [])).catch(() => {});
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  function startEdit(row: WargaStatusRow) {
    setForm({ nik: row.nik, nama: row.nama, tanggalMulai: row.tanggalMulai, tanggalSelesai: row.tanggalSelesai, keterangan: row.keterangan, statusWarga: row.statusWarga || 'Warga Tetap', iuranAktif: row.iuranAktif, santunanAktif: row.santunanAktif, dansosAktif: row.dansosAktif });
    setEditing(true); setError(''); setSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function reset() { setForm(emptyForm()); setEditing(false); }
  async function save() {
    if (!/^\d{16}$/.test(form.nik.trim())) return setError('NIK harus terdiri dari 16 angka.');
    if (!form.nama.trim() || !form.tanggalMulai) return setError('Nama dan tanggal mulai wajib diisi.');
    setSaving(true); setError(''); setSuccess('');
    try {
      const result = await simpanWargaStatus({ ...form, nik: form.nik.trim(), nama: form.nama.trim(), keterangan: form.keterangan.trim(), statusWarga: form.statusWarga.trim() });
      setSuccess(result.message || 'Data warga berhasil disimpan.'); reset(); await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal menyimpan data warga.'); }
    finally { setSaving(false); }
  }
  async function deactivate(row: WargaStatusRow) {
    setDeactivateTarget(row);
    setDeactivateMonth(today().slice(0, 7));
    setError(''); setSuccess('');
  }
  async function confirmDeactivate() {
    if (!deactivateTarget || !deactivateMonth) return;
    const [year, month] = deactivateMonth.split('-').map(Number);
    const tanggalSelesai = `${year}-${String(month).padStart(2, '0')}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`;
    setDeactivating(true);
    setError(''); setSuccess('');
    try {
      const result = await nonaktifkanWarga(deactivateTarget.nik, tanggalSelesai);
      setSuccess(result.message || `Warga dinonaktifkan per ${tanggalSelesai}.`);
      setDeactivateTarget(null);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal menonaktifkan warga.'); }
    finally { setDeactivating(false); }
  }

  const currentRows = rows.map(row => ({ ...row, aktif: Boolean(row.tanggalMulai && row.tanggalMulai <= asOfDate && (!row.tanggalSelesai || row.tanggalSelesai >= asOfDate)) }));
  const shown = currentRows.filter(row => (filter === 'SEMUA' || (filter === 'AKTIF' ? row.aktif : !row.aktif)) && `${row.nik} ${row.nama}`.toLowerCase().includes(search.toLowerCase()));
  const set = (key: keyof FormData, value: string | boolean) => setForm(current => ({ ...current, [key]: value }));
  return <main className="wargaPage">
    <header className="wargaHero"><div><span className="eyebrow">ADMIN RT 05 · MASTER DATA</span><h1>List Warga</h1><p>Kelola status warga berdasarkan NIK. NIK menjadi kunci data, tanpa ID tambahan.</p></div><button className="secondary" onClick={() => void load()}><RefreshCw size={16}/>Refresh</button></header>
    {error && <div className="alert error">{error}</div>}{success && <div className="alert success">{success}</div>}
    <section className="card">
      <div className="sectionTitle"><Plus size={19}/><div><h2>{editing ? 'Edit Data Warga' : 'Tambah Warga'}</h2><p>{editing ? `Mengubah data dengan NIK ${form.nik}` : 'Data disimpan ke APP_WARGA_STATUS.'}</p></div></div>
      <div className="grid">
        <label>NIK<input inputMode="numeric" maxLength={16} value={form.nik} disabled={editing} onChange={e => set('nik', e.target.value.replace(/\D/g, ''))} placeholder="16 digit NIK"/></label>
        <label>Nama<input value={form.nama} onChange={e => set('nama', e.target.value)} placeholder="Nama lengkap"/></label>
        <label>Tanggal Mulai<input type="date" value={form.tanggalMulai} onChange={e => set('tanggalMulai', e.target.value)}/></label>
        <label>Tanggal Selesai <small>(kosong = masih aktif)</small><input type="date" value={form.tanggalSelesai} onChange={e => set('tanggalSelesai', e.target.value)}/></label>
        <label>Status Warga<select value={form.statusWarga} onChange={e => set('statusWarga', e.target.value)}><option>Warga Tetap</option><option>Ngontrak</option></select></label>
        <label>Keterangan<input value={form.keterangan} onChange={e => set('keterangan', e.target.value)} placeholder="Catatan status warga"/></label>
        <div className="flags"><strong>Kewajiban aktif</strong>{([['iuranAktif','Iuran Bulanan'],['santunanAktif','Santunan'],['dansosAktif','Dansos']] as const).map(([key,label])=><label key={key}><input type="checkbox" checked={form[key]} onChange={e => set(key,e.target.checked)}/>{label}</label>)}</div>
      </div>
      <div className="actions"><button className="primary" onClick={() => void save()} disabled={saving}><Check size={16}/>{saving ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Tambah Warga'}</button>{editing && <button className="secondary" onClick={reset}><X size={16}/>Batal Edit</button>}</div>
    </section>
    <section className="card">
      <div className="listHead"><div><h2>List Warga</h2><p>{currentRows.length} warga · {currentRows.filter(r => r.aktif).length} aktif</p></div><div className="filters"><input aria-label="Cari warga" placeholder="Cari nama atau NIK" value={search} onChange={e => setSearch(e.target.value)}/><select value={filter} onChange={e => setFilter(e.target.value)}><option value="AKTIF">Warga aktif</option><option value="NONAKTIF">Warga nonaktif</option><option value="SEMUA">Semua status</option></select></div></div>
      {loading ? <p className="empty">Memuat data warga…</p> : shown.length === 0 ? <p className="empty">Tidak ada warga yang cocok.</p> : <div className="tableWrap"><table><thead><tr><th>NIK</th><th>Nama</th><th>Mulai</th><th>Selesai</th><th>Status Warga</th><th>Iuran</th><th>Santunan</th><th>Dansos</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{shown.map(row => <tr key={row.nik}><td>{row.nik}</td><td><strong>{row.nama}</strong>{row.keterangan && <small>{row.keterangan}</small>}</td><td>{row.tanggalMulai || '—'}</td><td>{row.tanggalSelesai || '—'}</td><td>{row.statusWarga || '—'}</td><td>{row.iuranAktif ? 'Aktif' : 'Tidak aktif'}</td><td>{row.santunanAktif ? 'Aktif' : 'Tidak aktif'}</td><td>{row.dansosAktif ? 'Aktif' : 'Tidak aktif'}</td><td><span className={row.aktif ? 'badge active' : 'badge inactive'}>{row.aktif ? 'Aktif' : 'Nonaktif'}</span></td><td><div className="rowActions"><button className="secondary small" onClick={() => startEdit(row)}><Pencil size={14}/>Edit</button>{row.aktif && <button className="danger small" onClick={() => void deactivate(row)}><UserRoundX size={14}/>Nonaktifkan</button>}</div></td></tr>)}</tbody></table></div>}
    </section>
    {deactivateTarget && <div className="modalBackdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget && !deactivating) setDeactivateTarget(null); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="deactivateTitle">
        <h2 id="deactivateTitle">Atur Bulan Nonaktif</h2>
        <p>Pilih bulan terakhir warga ini berstatus aktif. Tanggal selesai akan diatur ke hari terakhir bulan tersebut.</p>
        <strong>{deactivateTarget.nama} · {deactivateTarget.nik}</strong>
        <label>Bulan Nonaktif<input type="month" min={deactivateTarget.tanggalMulai.slice(0, 7)} max={today().slice(0, 7)} value={deactivateMonth} onChange={e => setDeactivateMonth(e.target.value)}/></label>
        <div className="modalActions"><button className="secondary" disabled={deactivating} onClick={() => setDeactivateTarget(null)}>Batal</button><button className="danger" disabled={deactivating || !deactivateMonth} onClick={() => void confirmDeactivate()}><UserRoundX size={15}/>{deactivating ? 'Menyimpan…' : 'Simpan Nonaktif'}</button></div>
      </section>
    </div>}
    <style jsx>{`
      .wargaPage{width:100%;max-width:none;margin:0;padding:0 0 24px;color:#0f172a}.wargaPage header,.listHead{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}.wargaPage .wargaHero{align-items:center;margin-bottom:18px;padding:20px 24px;border:1px solid #174678;border-radius:14px;background:linear-gradient(115deg,#103c67,#174f80);color:#fff;box-shadow:0 8px 22px rgba(15,55,95,.12)}.eyebrow{font-size:11px;font-weight:800;letter-spacing:.08em;color:#b9d8f5}.wargaPage h1{font-size:28px;margin:5px 0;color:#fff}.wargaPage .wargaHero p{color:#d9e7f3;margin:5px 0 0;font-size:13px}.sectionTitle p,.listHead p{color:#64748b;margin:5px 0 0;font-size:13px}.wargaHero .secondary{border-color:#ffffffa8;background:#fff;color:#174678}.card{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:21px;margin-bottom:17px}.sectionTitle{display:flex;align-items:center;gap:11px;margin-bottom:18px;color:#2563eb}.sectionTitle h2,.listHead h2{color:#0f172a;margin:0;font-size:18px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.grid>label{display:grid;gap:6px;font-size:13px;font-weight:650;color:#334155}.grid input:not([type=checkbox]),.grid select,.filters input,.filters select{height:40px;padding:0 10px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;font:inherit}.grid label small{font-weight:400;color:#64748b}.flags{display:flex;gap:18px;align-items:center;flex-wrap:wrap;padding:12px;border:1px solid #e2e8f0;border-radius:9px}.flags strong{font-size:13px}.flags label{display:flex;gap:6px;align-items:center;font-size:13px}.actions,.filters,.rowActions{display:flex;align-items:center;gap:8px}.actions{justify-content:flex-end;margin-top:17px}.primary,.secondary,.danger{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:38px;padding:0 12px;border:1px solid #dbe2ea;border-radius:8px;background:#fff;color:#334155;font-weight:650;cursor:pointer;white-space:nowrap}.primary{background:#2563eb;border-color:#2563eb;color:#fff}.danger{color:#b91c1c;border-color:#fecaca;background:#fff}.small{min-height:32px;padding:0 9px;font-size:12px}.primary:disabled,.danger:disabled,.secondary:disabled{opacity:.6;cursor:wait}.listHead{align-items:center;margin-bottom:14px}.filters input{min-width:200px}.tableWrap{overflow:auto}table{width:100%;border-collapse:collapse;font-size:12px}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #e8edf3;white-space:nowrap}th{background:#f8fafc;color:#475569;font-weight:700}td small{display:block;max-width:190px;overflow:hidden;text-overflow:ellipsis;color:#64748b;margin-top:3px}.badge{display:inline-block;padding:4px 8px;border-radius:99px;font-size:11px;font-weight:750}.badge.active{background:#dcfce7;color:#166534}.badge.inactive{background:#f1f5f9;color:#64748b}.empty{padding:16px;color:#64748b}.alert{width:100%;padding:11px 13px;border-radius:8px;margin-bottom:12px}.alert.error{background:#fef2f2;color:#b91c1c}.alert.success{background:#f0fdf4;color:#166534}.modalBackdrop{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:18px;background:#0f172a80}.modal{width:min(100%,450px);padding:23px;border:1px solid #e2e8f0;border-radius:15px;background:#fff;box-shadow:0 20px 60px #0f172a30}.modal h2{margin:0 0 8px;font-size:20px}.modal p{margin:0 0 15px;color:#64748b;font-size:13px;line-height:1.5}.modal>strong{display:block;margin-bottom:17px;font-size:13px}.modal>label{display:grid;gap:7px;font-size:13px;font-weight:700}.modal>label input{height:42px;padding:0 11px;border:1px solid #cbd5e1;border-radius:8px;font:inherit}.modalActions{display:flex;justify-content:flex-end;gap:8px;margin-top:21px}@media(max-width:760px){.wargaPage{padding:0 0 24px}.grid{grid-template-columns:1fr}.listHead{align-items:stretch;flex-direction:column}.filters{align-items:stretch;flex-direction:column}.filters input{min-width:0}.wargaPage h1{font-size:24px}.wargaPage .wargaHero{align-items:flex-start;padding:18px;flex-direction:column}}
    `}</style>
  </main>;
}
