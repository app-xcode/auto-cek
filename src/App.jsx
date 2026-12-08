import { useMemo, useState } from 'react'
import {
  Activity, AlertCircle, ArrowDownRight, ArrowUpRight, Bell, BellRing,
  Check, ChevronDown, CircleHelp, Clock3, Code2, Database, ExternalLink,
  Eye, Filter, Globe2, LayoutDashboard, ListChecks, MoreHorizontal,
  Pause, Play, Plus, Radio, Search, Settings2, ShieldCheck, SlidersHorizontal,
  Sparkles, Trash2, X, Zap
} from 'lucide-react'

const initialMonitors = [
  { id: 1, name: 'Public API — Products', method: 'GET', url: 'https://api.example.com/v1/products', status: 'waiting', interval: 60, last: 'Belum pernah dicek', changes: 0 },
  { id: 2, name: 'Order Status', method: 'POST', url: 'https://api.example.com/v1/orders/status', status: 'paused', interval: 60, last: 'Belum pernah dicek', changes: 0 },
]

const initialEvents = [
  { id: 1, title: 'Belum ada perubahan data', detail: 'Perubahan dari target API akan muncul di sini.', time: 'Menunggu monitor pertama', type: 'info' },
]

function cn(...values) { return values.filter(Boolean).join(' ') }

function App() {
  const [monitors, setMonitors] = useState(initialMonitors)
  const [activeNav, setActiveNav] = useState('Overview')
  const [showModal, setShowModal] = useState(false)
  const [search, setSearch] = useState('')
  const [form, setForm] = useState({ name: '', url: '', method: 'GET', interval: '60' })
  const [events] = useState(initialEvents)
  const [toast, setToast] = useState('')

  const filtered = useMemo(() => monitors.filter(m => (m.name + m.url).toLowerCase().includes(search.toLowerCase())), [monitors, search])
  const running = monitors.filter(m => m.status === 'waiting').length

  function addMonitor(e) {
    e.preventDefault()
    if (!form.name.trim() || !form.url.trim()) return
    try { new URL(form.url) } catch { setToast('URL tidak valid. Gunakan URL lengkap dengan https://'); return }
    setMonitors(prev => [...prev, { id: Date.now(), name: form.name, url: form.url, method: form.method, interval: Math.max(60, Number(form.interval) || 60), status: 'waiting', last: 'Menunggu pemeriksaan pertama', changes: 0 }])
    setForm({ name: '', url: '', method: 'GET', interval: '60' })
    setShowModal(false)
    setToast('Monitor ditambahkan ke tampilan demo.')
    setTimeout(() => setToast(''), 3200)
  }

  function toggleMonitor(id) {
    setMonitors(prev => prev.map(m => m.id === id ? { ...m, status: m.status === 'paused' ? 'waiting' : 'paused' } : m))
  }

  const navItems = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Monitors', icon: Radio, count: monitors.length },
    { label: 'Activity log', icon: ListChecks },
    { label: 'Notifications', icon: Bell },
  ]

  return (
    <div className="min-h-screen bg-[#090e1b] text-slate-100">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[250px] flex-col border-r border-white/[0.07] bg-[#0c1222] lg:flex">
        <div className="flex h-[76px] items-center gap-3 border-b border-white/[0.07] px-6">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-teal-400 text-slate-950"><Activity size={20} strokeWidth={2.7}/></div>
          <div><div className="text-[16px] font-bold tracking-tight">auto<span className="text-teal-300">-cek</span></div><div className="text-[10px] tracking-[.18em] text-slate-500">API MONITORING</div></div>
        </div>
        <div className="px-4 pt-7">
          <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-600">Workspace</div>
          <nav className="space-y-1">
            {navItems.map(({ label, icon: Icon, count }) => <button key={label} onClick={() => setActiveNav(label)} className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] transition', activeNav === label ? 'bg-teal-400/10 font-semibold text-teal-200' : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100')}><Icon size={17}/><span className="flex-1">{label}</span>{count !== undefined && <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-400">{count}</span>}</button>)}
          </nav>
        </div>
        <div className="mt-8 px-4">
          <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-600">Preferences</div>
          <button onClick={() => setActiveNav('Settings')} className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px]', activeNav === 'Settings' ? 'bg-teal-400/10 text-teal-200' : 'text-slate-400 hover:bg-white/[0.04]')}><Settings2 size={17}/>Settings</button>
        </div>
        <div className="mt-auto border-t border-white/[0.07] p-4">
          <div className="rounded-xl border border-teal-300/10 bg-teal-300/[0.05] p-3">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-teal-200"><ShieldCheck size={15}/> Monitoring aman</div>
            <p className="text-[11px] leading-relaxed text-slate-500">Credential target akan diproses di backend dan tidak ditampilkan ke publik.</p>
          </div>
          <div className="mt-4 flex items-center gap-3 px-1"><div className="grid h-8 w-8 place-items-center rounded-full bg-slate-700 text-xs font-bold">AC</div><div className="min-w-0 flex-1"><div className="text-xs font-medium">Workspace</div><div className="text-[10px] text-slate-500">Local preview</div></div><MoreHorizontal size={17} className="text-slate-500"/></div>
        </div>
      </aside>

      <main className="min-h-screen lg:pl-[250px]">
        <header className="sticky top-0 z-10 flex h-[76px] items-center justify-between border-b border-white/[0.07] bg-[#090e1b]/90 px-5 backdrop-blur-xl sm:px-8">
          <div><div className="text-[11px] text-slate-500">Workspace / <span className="text-slate-300">{activeNav}</span></div><h1 className="mt-1 text-lg font-semibold tracking-tight">{activeNav === 'Overview' ? 'Monitoring overview' : activeNav}</h1></div>
          <div className="flex items-center gap-2 sm:gap-3"><div className="hidden items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-slate-400 sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-amber-400"/> Backend belum terhubung</div><button aria-label="Help" className="grid h-9 w-9 place-items-center rounded-lg border border-white/[0.08] text-slate-400 hover:bg-white/[0.05]"><CircleHelp size={17}/></button><button aria-label="Notifications" className="relative grid h-9 w-9 place-items-center rounded-lg border border-white/[0.08] text-slate-400 hover:bg-white/[0.05]"><Bell size={17}/><span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-teal-300"/></button></div>
        </header>

        <div className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 sm:py-9">
          <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><div className="mb-2 flex items-center gap-2 text-xs font-medium text-teal-300"><Sparkles size={14}/> YOUR API WATCHTOWER</div><h2 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Pantau perubahan. <span className="text-slate-500">Tanpa refresh manual.</span></h2><p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-400">Biarkan Auto-Cek memeriksa endpoint secara berkala dan memberi tahu saat data berubah.</p></div>
            <button onClick={() => setShowModal(true)} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-teal-300 px-4 text-xs font-bold text-slate-950 shadow-lg shadow-teal-950/20 transition hover:bg-teal-200"><Plus size={16}/> Tambah monitor</button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat icon={Radio} label="Total monitors" value={monitors.length} hint="Target terdaftar" />
            <Stat icon={Activity} label="Active monitors" value={running} hint="Siap dijadwalkan" accent />
            <Stat icon={Zap} label="Changes detected" value="—" hint="Menunggu data pertama" />
            <Stat icon={Clock3} label="Check interval" value="60s" hint="Interval minimum" />
          </div>

          <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,.85fr)]">
            <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0d1425]">
              <div className="flex flex-col gap-3 border-b border-white/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-sm font-semibold">Your monitors</h3><p className="mt-1 text-[11px] text-slate-500">Daftar endpoint yang akan dipantau</p></div><div className="flex gap-2"><div className="relative flex-1 sm:w-48"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari monitor..." className="h-9 w-full rounded-lg border border-white/10 bg-[#090e1b] pl-9 pr-3 text-xs outline-none placeholder:text-slate-600 focus:border-teal-300/50"/></div><button className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-slate-400"><Filter size={15}/></button></div></div>
              <div className="hidden grid-cols-[minmax(0,1.5fr)_75px_100px_110px_80px] gap-3 bg-white/[0.025] px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-600 md:grid"><span>Monitor</span><span>Method</span><span>Status</span><span>Last checked</span><span className="text-right">Action</span></div>
              <div className="divide-y divide-white/[0.06]">
                {filtered.map(m => <div key={m.id} className="grid gap-3 px-5 py-4 transition hover:bg-white/[0.02] md:grid-cols-[minmax(0,1.5fr)_75px_100px_110px_80px] md:items-center">
                  <div className="min-w-0"><div className="flex items-center gap-2 text-xs font-semibold"><Globe2 size={14} className="shrink-0 text-slate-500"/><span className="truncate">{m.name}</span></div><div className="mt-1 truncate pl-5 font-mono text-[10px] text-slate-500">{m.url}</div></div>
                  <div><span className={cn('rounded px-2 py-1 font-mono text-[10px] font-bold', m.method === 'GET' ? 'bg-sky-400/10 text-sky-300' : 'bg-violet-400/10 text-violet-300')}>{m.method}</span></div>
                  <div><span className={cn('inline-flex items-center gap-1.5 text-[10px]', m.status === 'paused' ? 'text-slate-500' : 'text-teal-300')}><span className={cn('h-1.5 w-1.5 rounded-full', m.status === 'paused' ? 'bg-slate-600' : 'bg-teal-300')}/>{m.status === 'paused' ? 'Paused' : 'Scheduled'}</span></div>
                  <div className="text-[10px] text-slate-500">{m.last}</div>
                  <div className="flex items-center justify-end gap-1"><button title={m.status === 'paused' ? 'Aktifkan' : 'Jeda'} onClick={() => toggleMonitor(m.id)} className="grid h-8 w-8 place-items-center rounded-md text-slate-400 hover:bg-white/[0.06] hover:text-white">{m.status === 'paused' ? <Play size={14}/> : <Pause size={14}/>}</button><button title="Hapus" onClick={() => setMonitors(prev => prev.filter(x => x.id !== m.id))} className="grid h-8 w-8 place-items-center rounded-md text-slate-500 hover:bg-rose-400/10 hover:text-rose-300"><Trash2 size={14}/></button></div>
                </div>)}
                {filtered.length === 0 && <div className="p-10 text-center text-xs text-slate-500">Tidak ada monitor yang cocok.</div>}
              </div>
              <div className="flex items-center justify-between border-t border-white/[0.07] px-5 py-3 text-[10px] text-slate-500"><span>Menampilkan {filtered.length} dari {monitors.length} monitor</span><span>Interval minimum 60 detik</span></div>
            </section>

            <div className="space-y-5">
              <section className="rounded-xl border border-white/[0.08] bg-[#0d1425] p-5">
                <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Monitoring engine</h3><span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-[9px] font-semibold text-amber-300">NOT CONNECTED</span></div>
                <div className="mt-5 flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-400/10 text-amber-300"><AlertCircle size={19}/></div><div><div className="text-xs font-medium">Backend setup diperlukan</div><div className="mt-1 text-[10px] text-slate-500">Belum ada request otomatis berjalan</div></div></div>
                <div className="mt-5 space-y-3 border-t border-white/[0.07] pt-4"><EngineRow label="Scheduler" value="Not configured"/><EngineRow label="Edge Function" value="Not deployed"/><EngineRow label="Database" value="Not connected"/><EngineRow label="Web Push" value="Not configured"/></div>
              </section>
              <section className="rounded-xl border border-teal-300/15 bg-gradient-to-br from-teal-300/[0.09] to-transparent p-5"><div className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg bg-teal-300/10 text-teal-200"><BellRing size={16}/></div><h3 className="text-sm font-semibold">Jangan lewatkan perubahan</h3><p className="mt-2 text-[11px] leading-relaxed text-slate-400">Aktifkan notifikasi browser agar kamu mendapat pemberitahuan saat monitor menemukan data baru atau nilai berubah.</p><button onClick={() => setToast('Notifikasi browser akan diaktifkan setelah integrasi Web Push selesai.')} className="mt-4 inline-flex items-center gap-2 text-[11px] font-semibold text-teal-200 hover:text-teal-100">Pelajari notifikasi <ExternalLink size={12}/></button></section>
            </div>
          </div>

          <section className="mt-5 rounded-xl border border-white/[0.08] bg-[#0d1425]">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4"><div><h3 className="text-sm font-semibold">Recent activity</h3><p className="mt-1 text-[11px] text-slate-500">Aktivitas dan perubahan terbaru</p></div><button className="text-[10px] font-medium text-teal-300">Lihat semua</button></div>
            {events.map(event => <div key={event.id} className="flex items-center gap-3 px-5 py-5"><div className="grid h-9 w-9 place-items-center rounded-lg bg-slate-400/10 text-slate-400"><Activity size={16}/></div><div className="min-w-0 flex-1"><div className="text-xs font-medium">{event.title}</div><div className="mt-1 text-[10px] text-slate-500">{event.detail}</div></div><div className="hidden text-[10px] text-slate-600 sm:block">{event.time}</div></div>)}
          </section>
          <footer className="flex flex-col gap-2 py-7 text-[10px] text-slate-600 sm:flex-row sm:items-center sm:justify-between"><span>Auto-Cek · API Monitoring Workspace</span><span className="flex items-center gap-2"><ShieldCheck size={12}/> Credentials stay server-side · Preview mode</span></footer>
        </div>
      </main>

      {showModal && <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"><div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#10182a] p-5 shadow-2xl sm:p-6"><div className="mb-5 flex items-start justify-between"><div><div className="text-sm font-semibold">Tambah monitor baru</div><p className="mt-1 text-xs text-slate-500">Mulai dengan konfigurasi dasar endpoint.</p></div><button onClick={() => setShowModal(false)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white/5"><X size={17}/></button></div><form onSubmit={addMonitor} className="space-y-4"><Field label="Nama monitor"><input required value={form.name} onChange={e => setForm({...form, name:e.target.value})} placeholder="Contoh: Cek status pesanan" className="field"/></Field><Field label="Target URL"><input required type="url" value={form.url} onChange={e => setForm({...form, url:e.target.value})} placeholder="https://api.example.com/v1/data" className="field"/></Field><div className="grid grid-cols-2 gap-3"><Field label="HTTP method"><select value={form.method} onChange={e => setForm({...form, method:e.target.value})} className="field"><option>GET</option><option>POST</option></select></Field><Field label="Interval (detik)"><input type="number" min="60" step="1" value={form.interval} onChange={e => setForm({...form, interval:e.target.value})} className="field"/></Field></div><div className="rounded-lg border border-teal-300/10 bg-teal-300/[0.05] p-3 text-[10px] leading-relaxed text-slate-400"><ShieldCheck size={13} className="mr-1 inline text-teal-300"/> Ini masih preview lokal. Headers, cookies, body, pemilihan field JSON, dan penyimpanan backend akan ditambahkan pada tahap berikutnya.</div><div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-white/10 px-4 py-2.5 text-xs text-slate-300">Batal</button><button className="rounded-lg bg-teal-300 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-teal-200">Tambah monitor</button></div></form></div></div>}
      {toast && <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2 rounded-xl border border-teal-300/20 bg-[#142336] px-4 py-3 text-xs text-teal-100 shadow-2xl"><Check size={15}/>{toast}<button onClick={() => setToast('')}><X size={13}/></button></div>}
    </div>
  )
}

function Stat({ icon: Icon, label, value, hint, accent }) {
  return <div className="rounded-xl border border-white/[0.08] bg-[#0d1425] p-4"><div className="flex items-center justify-between"><span className="text-[11px] text-slate-500">{label}</span><Icon size={16} className={accent ? 'text-teal-300' : 'text-slate-500'}/></div><div className="mt-3 text-2xl font-semibold tracking-tight">{value}</div><div className="mt-1 text-[10px] text-slate-600">{hint}</div></div>
}
function EngineRow({ label, value }) { return <div className="flex items-center justify-between text-[10px]"><span className="text-slate-500">{label}</span><span className="text-slate-400">{value}</span></div> }
function Field({ label, children }) { return <label className="block text-[11px] font-medium text-slate-300">{label}<div className="mt-2">{children}</div></label> }

export default App
