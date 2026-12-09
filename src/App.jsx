import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, Bell, BellRing, Check, Clock3, Globe2, LayoutDashboard, ListChecks, LogOut, Pause, Play, Plus, Radio, Search, ShieldCheck, Trash2, X, Zap, Settings2, Eye, Code2, Pencil } from 'lucide-react'
import { supabase } from './lib/supabase'

const cn = (...v) => v.filter(Boolean).join(' ')
const time = v => v ? new Date(v).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) : 'Belum pernah'
const getPathValue = (source, path = 'data') => path.split('.').reduce((value, key) => value == null ? undefined : value[key], source)
const getArrayCount = (source, path = 'data') => {
  const value = getPathValue(source, path)
  if (Array.isArray(value)) return value.length
  if (typeof value === 'number' && Number.isFinite(value)) return value
  return null
}
const parseJsonObject = (raw, label) => {
  if (!raw.trim()) return {}
  const value = JSON.parse(raw)
  if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error(label + ' harus berupa JSON object.')
  return value
}

function App() {
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authMessage, setAuthMessage] = useState('')
  const [monitors, setMonitors] = useState([])
  const [events, setEvents] = useState([])
  const [history, setHistory] = useState([])
  const [showAllHistory, setShowAllHistory] = useState(false)
  const [clearingHistory, setClearingHistory] = useState(false)
  const [selectedSnapshot, setSelectedSnapshot] = useState(null)
  const [search, setSearch] = useState('')
  const [activeNav, setActiveNav] = useState('Overview')
  const [showModal, setShowModal] = useState(false)
  const [editMonitorId, setEditMonitorId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  const [permission, setPermission] = useState('Notification' in window ? Notification.permission : 'unsupported')
  const knownEvents = useRef(new Set())
  const eventsInitialized = useRef(false)
  const [form, setForm] = useState({ name: '', url: '', method: 'GET', interval: '60', watchMode: 'changes', countPath: 'data', filterWaiting: false, paths: '', headers: '{}', query: '{}', body: '' })

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data } = supabase.auth.onAuthStateChange((_event, next) => { setSession(next); setReady(true) })
    return () => data.subscription.unsubscribe()
  }, [])

  const refresh = async (notify = false) => {
    const [{ data: ms, error: me }, { data: es, error: ee }, { data: hs, error: he }] = await Promise.all([
      supabase.from('ac_monitors').select('*').order('created_at', { ascending: false }),
      supabase.from('ac_events').select('*, ac_monitors(name, watch_mode, count_path, count_filter)').order('created_at', { ascending: false }).limit(100),
      supabase.from('ac_snapshots').select('*, ac_monitors(name, watch_mode, count_path, count_filter)').order('checked_at', { ascending: false }).limit(10)
    ])
    if (me) setToast(me.message)
    else setMonitors(ms || [])
    if (ee) setToast(ee.message)
    else {
      const incoming = es || []
      if (!eventsInitialized.current) {
        knownEvents.current = new Set(incoming.map(ev => ev.id))
        eventsInitialized.current = true
      } else {
        if (notify && permission === 'granted') incoming.forEach(ev => {
          if (!knownEvents.current.has(ev.id) && ev.event_type !== 'initial') {
            const isCount = ev.changes?.some(change => String(change.path || '').endsWith('.length'))
            new Notification('Auto-Cek: ' + (ev.ac_monitors?.name || 'Monitor'), {
              body: isCount ? ev.summary : ev.summary,
              tag: 'ac-' + ev.id
            })
          }
        })
        if (notify) incoming.forEach(ev => knownEvents.current.add(ev.id))
      }
      setEvents(incoming)
    }
    if (he) setToast(he.message)
    else setHistory(hs || [])
  }

  useEffect(() => {
    if (!session) { setMonitors([]); setEvents([]); setHistory([]); knownEvents.current.clear(); eventsInitialized.current = false; return }
    let active = true
    const load = async (notify = false) => { if (active) await refresh(notify) }
    load(false)
    const timer = setInterval(() => load(true), 15000)
    return () => { active = false; clearInterval(timer) }
  }, [session, permission])

  const filtered = useMemo(() => monitors.filter(m => (m.name + m.target_url).toLowerCase().includes(search.toLowerCase())), [monitors, search])
  const activeCount = monitors.filter(m => m.is_active).length
  const changeCount = events.filter(e => ['changed', 'added', 'removed'].includes(e.event_type)).length

  async function authenticate(e) {
    e.preventDefault(); setAuthBusy(true); setAuthMessage('')
    const result = authMode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password })
    setAuthBusy(false)
    if (result.error) setAuthMessage(result.error.message)
    else if (authMode === 'signup' && !result.data.session) setAuthMessage('Pendaftaran berhasil. Periksa email untuk verifikasi akun.')
  }

  async function openEditMonitor(m) {
    setBusy(true)
    try {
      const { data, error } = await supabase.functions.invoke('auto-cek-config', { body: { action: 'get', monitor_id: m.id } })
      if (error) throw error
      const secret = data?.config || {}
      setEditMonitorId(m.id)
      setForm({ name: m.name || '', url: m.target_url || '', method: m.method || 'GET', interval: String(m.interval_seconds || 60), watchMode: m.watch_mode || 'changes', countPath: m.count_path || 'data', filterWaiting: m.count_filter?.type === 'work_progress_waiting', paths: (m.selected_paths || []).join(', '), headers: JSON.stringify(secret.headers || {}, null, 2), query: JSON.stringify(secret.query_params || {}, null, 2), body: secret.request_body == null ? '' : JSON.stringify(secret.request_body, null, 2) })
      setShowModal(true)
    } catch (err) { setToast(err.message || 'Gagal memuat konfigurasi monitor.') }
    finally { setBusy(false) }
  }

  async function saveMonitor(e) {
    e.preventDefault(); setBusy(true)
    try {
      const url = new URL(form.url)
      if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Gunakan URL HTTP atau HTTPS.')
      const headers = parseJsonObject(form.headers, 'Headers')
      const query = parseJsonObject(form.query, 'Query parameters')
      const body = form.method === 'POST' && form.body.trim() ? JSON.parse(form.body) : null
      const paths = form.paths.split(',').map(v => v.trim()).filter(Boolean)
      const values = { name: form.name.trim(), target_url: form.url.trim(), method: form.method, interval_seconds: Math.max(60, Number(form.interval) || 60), watch_mode: form.watchMode, count_path: form.watchMode === 'count' ? (form.countPath.trim() || 'data') : null, count_filter: form.watchMode === 'count' && form.filterWaiting ? { type: 'work_progress_waiting' } : {}, selected_paths: paths, next_check_at: new Date().toISOString() }
      if (editMonitorId) {
        const { error: configError } = await supabase.functions.invoke('auto-cek-config', { body: { monitor_id: editMonitorId, headers, query_params: query, request_body: body } })
        if (configError) throw new Error(configError.message || 'Konfigurasi request gagal disimpan.')
        const { error } = await supabase.from('ac_monitors').update(values).eq('id', editMonitorId)
        if (error) throw error
      } else {
        if (monitors.length >= 5) throw new Error('Maksimal 5 target monitor per akun.')
        const { data: monitor, error } = await supabase.from('ac_monitors').insert({ ...values, user_id: session.user.id, is_active: true }).select().single()
        if (error) throw error
        const { error: configError } = await supabase.functions.invoke('auto-cek-config', { body: { monitor_id: monitor.id, headers, query_params: query, request_body: body } })
        if (configError) { await supabase.from('ac_monitors').delete().eq('id', monitor.id); throw new Error(configError.message || 'Konfigurasi request gagal disimpan.') }
      }
      setShowModal(false); setEditMonitorId(null)
      setForm({ name: '', url: '', method: 'GET', interval: '60', watchMode: 'changes', countPath: 'data', filterWaiting: false, paths: '', headers: '{}', query: '{}', body: '' })
      setToast(editMonitorId ? 'Monitor berhasil diperbarui.' : 'Monitor berhasil disimpan.')
      await refresh()
    } catch (err) { setToast(err.message || 'Gagal menyimpan monitor.') }
    finally { setBusy(false) }
  }

  async function toggleMonitor(m) {
    const { error } = await supabase.from('ac_monitors').update({ is_active: !m.is_active, next_check_at: new Date().toISOString() }).eq('id', m.id)
    if (error) setToast(error.message); else refresh()
  }

  async function deleteMonitor(m) {
    if (!confirm('Hapus monitor "' + m.name + '" beserta riwayatnya?')) return
    const { error } = await supabase.from('ac_monitors').delete().eq('id', m.id)
    if (error) setToast(error.message); else { setToast('Monitor dihapus.'); refresh() }
  }

  async function enableNotifications() {
    if (!('Notification' in window)) { setToast('Browser ini tidak mendukung notifikasi.'); return }
    const result = await Notification.requestPermission()
    setPermission(result)
    if (result === 'granted') {
      new Notification('Auto-Cek siap', { body: 'Notifikasi perubahan jumlah data sudah diaktifkan.' })
      setToast('Notifikasi aktif. Tes notifikasi sudah dikirim.')
    } else setToast('Izin notifikasi tidak diberikan.')
  }

  async function openEventRequest(ev) {
    let snapshot = ev.snapshot_id ? history.find(item => item.id === ev.snapshot_id) : null
    if (!snapshot) {
      const { data, error } = await supabase.from('ac_snapshots')
        .select('*, ac_monitors(name, watch_mode, count_path, count_filter)')
        .eq('monitor_id', ev.monitor_id)
        .order('checked_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) { setToast(error.message); return }
      snapshot = data
    }
    if (snapshot) setSelectedSnapshot(snapshot)
    else setToast('Response request untuk aktivitas ini belum tersedia.')
  }

  async function clearRequestHistory() {
    if (!confirm('Hapus riwayat request dan reset baseline jumlah data ke 0? Aktivitas lama tetap ditampilkan.')) return
    setClearingHistory(true)
    try {
      const monitorIds = monitors.map(m => m.id)
      if (monitorIds.length) {
        const { error } = await supabase.from('ac_snapshots').delete().in('monitor_id', monitorIds)
        if (error) throw error

        // Reset count monitors to a zero baseline; the next positive response must notify.
        for (const monitor of monitors) {
          const baseline = monitor.watch_mode === 'count'
            ? { [monitor.count_path || 'data']: 0 }
            : null
          const { error: resetError } = await supabase.from('ac_monitors')
            .update({ last_snapshot: baseline, last_status: 'waiting' })
            .eq('id', monitor.id)
          if (resetError) throw resetError
        }
      }
      setMonitors(current => current.map(m => ({
        ...m,
        last_snapshot: m.watch_mode === 'count' ? { [m.count_path || 'data']: 0 } : null,
        last_status: 'waiting'
      })))
      setHistory([])
      setShowAllHistory(false)
      setSelectedSnapshot(null)
      setToast('Riwayat dibersihkan. Baseline jumlah data direset ke 0.')
      await refresh()
    } catch (err) {
      setToast(err.message || 'Gagal menghapus riwayat request.')
    } finally {
      setClearingHistory(false)
    }
  }

  async function logout() { await supabase.auth.signOut() }

  if (!ready) return <div className="grid min-h-screen place-items-center bg-[#090e1b] text-sm text-slate-400">Memuat Auto-Cek…</div>
  if (!session) return <AuthScreen {...{ authMode, setAuthMode, email, setEmail, password, setPassword, authBusy, authMessage, authenticate }} />

  const nav = [{ label: 'Overview', icon: LayoutDashboard }, { label: 'Monitors', icon: Radio, count: monitors.length }, { label: 'Activity log', icon: ListChecks }, { label: 'Request history', icon: Code2, count: history.length }]
  return <div className="min-h-screen bg-[#090e1b] text-slate-100">
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-[250px] flex-col border-r border-white/[0.07] bg-[#0c1222] lg:flex">
      <Brand />
      <div className="px-4 pt-7"><div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-600">Workspace</div><nav className="space-y-1">{nav.map(({ label, icon: Icon, count }) => <button key={label} onClick={() => setActiveNav(label)} className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px]', activeNav === label ? 'bg-teal-400/10 font-semibold text-teal-200' : 'text-slate-400 hover:bg-white/[0.04]')}><Icon size={17}/><span className="flex-1">{label}</span>{count !== undefined && <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px]">{count}</span>}</button>)}</nav></div>
      <div className="mt-8 px-4"><button onClick={() => setActiveNav('Settings')} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] text-slate-400 hover:bg-white/[0.04]"><Settings2 size={17}/>Settings</button></div>
      <div className="mt-auto border-t border-white/[0.07] p-4"><div className="rounded-xl border border-teal-300/10 bg-teal-300/[0.05] p-3"><div className="mb-2 flex items-center gap-2 text-xs font-semibold text-teal-200"><ShieldCheck size={15}/> Monitoring aman</div><p className="text-[11px] leading-relaxed text-slate-500">Credential disimpan di tabel privat dan hanya diproses backend.</p></div><div className="mt-4 flex items-center gap-2"><div className="grid h-8 w-8 place-items-center rounded-full bg-slate-700 text-xs font-bold">AC</div><div className="min-w-0 flex-1"><div className="truncate text-xs font-medium">{session.user.email}</div><div className="text-[10px] text-slate-500">Signed in</div></div><button title="Keluar" onClick={logout} className="text-slate-500 hover:text-white"><LogOut size={16}/></button></div></div>
    </aside>
    <main className="min-h-screen lg:pl-[250px]">
      <header className="sticky top-0 z-10 flex h-[76px] items-center justify-between border-b border-white/[0.07] bg-[#090e1b]/90 px-5 backdrop-blur-xl sm:px-8"><div><div className="text-[11px] text-slate-500">Workspace / <span className="text-slate-300">{activeNav}</span></div><h1 className="mt-1 text-lg font-semibold">{activeNav === 'Overview' ? 'Monitoring overview' : activeNav}</h1></div><div className="flex items-center gap-2"><span className="hidden items-center gap-2 rounded-full border border-teal-300/15 px-3 py-1.5 text-[11px] text-teal-200 sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-teal-300"/> Backend connected</span><button onClick={enableNotifications} title="Aktifkan notifikasi" className="relative grid h-9 w-9 place-items-center rounded-lg border border-white/[0.08] text-slate-400 hover:bg-white/[0.05]"><Bell size={17}/>{permission === 'granted' && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-teal-300"/>}</button></div></header>
      <div className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 sm:py-9">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="mb-2 flex items-center gap-2 text-xs font-medium text-teal-300"><Zap size={14}/> YOUR API WATCHTOWER</div><h2 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Pantau perubahan. <span className="text-slate-500">Tanpa refresh manual.</span></h2><p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-400">Auto-Cek memeriksa endpoint secara berkala dan mencatat perubahan respons.</p></div><button onClick={() => { setEditMonitorId(null); setForm({ name: '', url: '', method: 'GET', interval: '60', watchMode: 'changes', countPath: 'data', paths: '', headers: '{}', query: '{}', body: '' }); setShowModal(true) }} disabled={monitors.length >= 5} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-teal-300 px-4 text-xs font-bold text-slate-950 hover:bg-teal-200 disabled:opacity-40"><Plus size={16}/> Tambah monitor</button></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Stat icon={Radio} label="Total monitors" value={monitors.length} hint="Maksimal 5 target"/><Stat icon={Activity} label="Active monitors" value={activeCount} hint="Dijadwalkan otomatis" accent/><Stat icon={Zap} label="Changes detected" value={changeCount} hint="Dari riwayat terbaru"/><Stat icon={Clock3} label="Check interval" value="60s+" hint="Interval minimum"/></div>
        <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,.85fr)]">
          <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0d1425]"><div className="flex flex-col gap-3 border-b border-white/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-sm font-semibold">Your monitors</h3><p className="mt-1 text-[11px] text-slate-500">Endpoint yang sedang dipantau</p></div><div className="relative sm:w-52"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari monitor..." className="h-9 w-full rounded-lg border border-white/10 bg-[#090e1b] pl-9 pr-3 text-xs outline-none placeholder:text-slate-600 focus:border-teal-300/50"/></div></div>
            <div className="hidden grid-cols-[minmax(0,1.5fr)_75px_100px_130px_80px] gap-3 bg-white/[0.025] px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-600 md:grid"><span>Monitor</span><span>Method</span><span>Status</span><span>Last checked</span><span className="text-right">Action</span></div>
            <div className="divide-y divide-white/[0.06]">{filtered.map(m => <div key={m.id} className="grid gap-3 px-5 py-4 hover:bg-white/[0.02] md:grid-cols-[minmax(0,1.5fr)_75px_100px_130px_110px] md:items-center"><div className="min-w-0"><div className="flex items-center gap-2 text-xs font-semibold"><Globe2 size={14} className="shrink-0 text-slate-500"/><span className="truncate">{m.name}</span></div><div className="mt-1 truncate pl-5 font-mono text-[10px] text-slate-500">{m.target_url}</div>{m.watch_mode === 'count' && <div className="mt-2 pl-5"><span className="rounded bg-teal-400/10 px-2 py-1 text-[10px] font-semibold text-teal-200">{m.count_filter?.type === 'work_progress_waiting' ? 'Worker Waiting' : 'Total data'}: {getArrayCount(m.last_snapshot, m.count_path || 'data') ?? 'Menunggu data'}</span></div>}</div><div><span className={cn('rounded px-2 py-1 font-mono text-[10px] font-bold', m.method === 'GET' ? 'bg-sky-400/10 text-sky-300' : 'bg-violet-400/10 text-violet-300')}>{m.method}</span></div><div><Status status={m.last_status} active={m.is_active}/></div><div className="text-[10px] text-slate-500">{time(m.last_checked_at)}</div><div className="flex items-center justify-end gap-1"><button title="Edit monitor" onClick={() => openEditMonitor(m)} className="grid h-8 w-8 place-items-center rounded-md text-sky-300 hover:bg-sky-400/10"><Pencil size={14}/></button><button title={m.is_active ? 'Jeda' : 'Aktifkan'} onClick={() => toggleMonitor(m)} className="grid h-8 w-8 place-items-center rounded-md text-slate-400 hover:bg-white/[0.06]">{m.is_active ? <Pause size={14}/> : <Play size={14}/>}</button><button title="Hapus" onClick={() => deleteMonitor(m)} className="grid h-8 w-8 place-items-center rounded-md text-slate-500 hover:bg-rose-400/10 hover:text-rose-300"><Trash2 size={14}/></button></div></div>)}
              {!filtered.length && <div className="p-10 text-center text-xs text-slate-500">{monitors.length ? 'Tidak ada monitor yang cocok.' : 'Belum ada target. Tambahkan endpoint pertama untuk memulai.'}</div>}</div><div className="flex items-center justify-between border-t border-white/[0.07] px-5 py-3 text-[10px] text-slate-500"><span>{filtered.length} dari {monitors.length} monitor</span><span>Scheduler server setiap menit</span></div>
          </section>
          <div className="space-y-5"><section className="rounded-xl border border-white/[0.08] bg-[#0d1425] p-5"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Monitoring engine</h3><span className="rounded-full bg-teal-400/10 px-2.5 py-1 text-[9px] font-semibold text-teal-300">ACTIVE</span></div><div className="mt-5 flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-teal-400/10 text-teal-300"><Check size={19}/></div><div><div className="text-xs font-medium">Backend terhubung</div><div className="mt-1 text-[10px] text-slate-500">Scheduler server aktif setiap menit</div></div></div><div className="mt-5 space-y-3 border-t border-white/[0.07] pt-4"><EngineRow label="Scheduler" value="Every minute"/><EngineRow label="Edge Function" value="Deployed"/><EngineRow label="Database" value="Connected"/><EngineRow label="Target limit" value="5 per account"/></div></section>
            <section className="rounded-xl border border-teal-300/15 bg-gradient-to-br from-teal-300/[0.09] to-transparent p-5"><div className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg bg-teal-300/10 text-teal-200"><BellRing size={16}/></div><h3 className="text-sm font-semibold">Notifikasi browser</h3><p className="mt-2 text-[11px] leading-relaxed text-slate-400">Notifikasi muncul saat halaman Auto-Cek terbuka dan izin browser sudah diberikan.</p><button onClick={enableNotifications} className="mt-4 text-[11px] font-semibold text-teal-200">{permission === 'granted' ? 'Notifikasi diizinkan' : 'Aktifkan notifikasi'} →</button></section></div>
        </div>
        <section className="mt-5 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0d1425]"><div className="border-b border-white/[0.07] px-5 py-4"><h3 className="text-sm font-semibold">Recent activity</h3><p className="mt-1 text-[11px] text-slate-500">Kondisi data terakhir dari setiap monitor yang aktif</p></div>{monitors.filter(m => m.is_active).length ? monitors.filter(m => m.is_active).map(m => { const total = m.watch_mode === 'count' ? getArrayCount(m.last_snapshot, m.count_path || 'data') : null; const response = m.last_snapshot; const preview = response == null ? 'Belum ada response' : JSON.stringify(response); return <div key={m.id} className="flex items-start gap-3 border-b border-white/[0.04] px-5 py-4 last:border-0"><div className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', m.last_status === 'error' ? 'bg-rose-400/10 text-rose-300' : 'bg-teal-400/10 text-teal-300')}><Activity size={16}/></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold">{m.name}</span><Status status={m.last_status} active={m.is_active}/></div>{m.watch_mode === 'count' ? <div className="mt-2 text-[11px] text-slate-400">{m.count_filter?.type === 'work_progress_waiting' ? 'Worker masih Waiting: ' : 'Total data terakhir: '}<span className="font-semibold text-teal-200">{total ?? 'Menunggu response'}</span></div> : <div className="mt-2 break-all rounded-lg bg-black/20 p-2 font-mono text-[10px] text-slate-400">{preview.length > 220 ? preview.slice(0, 220) + '…' : preview}</div>}<div className="mt-2 text-[10px] text-slate-500">Pemeriksaan terakhir: {time(m.last_checked_at)}</div></div></div>}) : <div className="p-8 text-center text-xs text-slate-500">Belum ada monitor aktif.</div>}</section>
        <section className="mt-5 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0d1425]"><div className="border-b border-white/[0.07] px-5 py-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-sm font-semibold">Riwayat request</h3><p className="mt-1 text-[11px] text-slate-500">Menampilkan 3 terbaru, maksimal 10 request</p></div><div className="flex items-center gap-3"><span className="text-[10px] text-slate-500">{history.length} request</span>{history.length > 0 && <button disabled={clearingHistory} onClick={clearRequestHistory} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-400/20 px-3 text-[10px] font-semibold text-rose-300 hover:bg-rose-400/10 disabled:opacity-50"><Trash2 size={12}/>{clearingHistory ? 'Menghapus…' : 'Clear riwayat'}</button>}</div></div></div>{history.length ? <><div className="divide-y divide-white/[0.05]">{history.slice(0, showAllHistory ? 10 : 3).map(item => <div key={item.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold">{item.ac_monitors?.name || 'Monitor'}</span><span className="rounded bg-white/[0.06] px-2 py-0.5 font-mono text-[9px] text-slate-400">{item.request_method || 'HTTP'}</span><span className={cn('rounded px-2 py-0.5 font-mono text-[9px]', item.error_message || (item.http_status && item.http_status >= 400) ? 'bg-rose-400/10 text-rose-300' : 'bg-teal-400/10 text-teal-300')}>{item.http_status || 'ERROR'}</span><span className="text-[10px] text-slate-500">{item.duration_ms ?? '—'} ms</span>{item.ac_monitors?.watch_mode === 'count' && <span className="rounded bg-teal-400/10 px-2 py-0.5 text-[9px] font-semibold text-teal-200">{item.ac_monitors?.count_filter?.type === 'work_progress_waiting' ? 'Waiting: ' : 'Total: '}{getArrayCount(item.response_data, item.ac_monitors?.count_path || 'data') ?? '—'}</span>}</div><div className="mt-1 truncate font-mono text-[10px] text-slate-500">{item.request_url || ''}</div><div className="mt-1 text-[10px] text-slate-600">{time(item.checked_at)}{item.error_message ? ' · ' + item.error_message : ''}</div></div><button onClick={() => setSelectedSnapshot(item)} className="inline-flex h-8 shrink-0 items-center justify-center gap-2 rounded-lg border border-white/10 px-3 text-[10px] font-semibold text-teal-200 hover:bg-teal-300/10"><Eye size={13}/> Lihat response</button></div>)}</div>{history.length > 3 && <div className="flex justify-center border-t border-white/[0.07] p-3"><button onClick={() => setShowAllHistory(v => !v)} className="rounded-lg px-4 py-2 text-[10px] font-semibold text-teal-200 hover:bg-teal-300/10">{showAllHistory ? 'Tampilkan lebih sedikit' : 'Lihat lainnya (' + Math.min(history.length, 10) + ')'}</button></div>}</> : <div className="p-8 text-center text-xs text-slate-500">Belum ada riwayat request. Hasil pemeriksaan otomatis akan muncul di sini.</div>}</section>
        <footer className="flex flex-col gap-2 py-7 text-[10px] text-slate-600 sm:flex-row sm:justify-between"><span>Auto-Cek · API Monitoring Workspace</span><span className="flex items-center gap-2"><ShieldCheck size={12}/> Credentials stay server-side</span></footer>
      </div>
    </main>

    {showModal && <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"><div className="my-auto w-full max-w-2xl rounded-2xl border border-white/10 bg-[#10182a] p-5 shadow-2xl sm:p-6"><div className="mb-5 flex items-start justify-between"><div><h3 className="text-sm font-semibold">{editMonitorId ? "Edit monitor" : "Tambah monitor baru"}</h3><p className="mt-1 text-xs text-slate-500">Atur endpoint, autentikasi, dan field yang dipantau.</p></div><button onClick={() => { setShowModal(false); setEditMonitorId(null) }} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white/5"><X size={17}/></button></div>
      <form onSubmit={saveMonitor} className="space-y-4"><Field label="Nama monitor"><input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Contoh: Status pesanan" className="field"/></Field><Field label="Target URL"><input required type="url" value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://api.example.com/v1/data" className="field"/></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="HTTP method"><select value={form.method} onChange={e => setForm({ ...form, method: e.target.value })} className="field"><option>GET</option><option>POST</option></select></Field><Field label="Interval"><select value={form.interval} onChange={e => setForm({ ...form, interval: e.target.value })} className="field"><option value="60">60 detik</option><option value="120">120 detik</option><option value="300">5 menit</option><option value="600">10 menit</option></select></Field></div>
        <Field label="Headers / Cookie / Authorization (JSON)"><textarea rows="3" value={form.headers} onChange={e => setForm({ ...form, headers: e.target.value })} className="field font-mono text-xs" placeholder={'{"Authorization":"Bearer token"}'}/></Field>
        <Field label="Query parameters (JSON)"><textarea rows="2" value={form.query} onChange={e => setForm({ ...form, query: e.target.value })} className="field font-mono text-xs" placeholder={'{"page":1}'}/></Field>
        {form.method === 'POST' && <Field label="Request body (JSON)"><textarea rows="3" value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} className="field font-mono text-xs" placeholder={'{"status":"active"}'}/></Field>}
        <Field label="Mode pemantauan"><select value={form.watchMode} onChange={e => setForm({ ...form, watchMode: e.target.value })} className="field"><option value="changes">Pantau perubahan isi data</option><option value="count">Pantau jumlah data (array length)</option></select></Field>
        {form.watchMode === 'count' ? <><Field label="Path array yang dihitung"><input required value={form.countPath} onChange={e => setForm({ ...form, countPath: e.target.value })} className="field font-mono" placeholder="data"/></Field><label className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/10 bg-black/10 p-3"><input type="checkbox" checked={form.filterWaiting} onChange={e => setForm({ ...form, filterWaiting: e.target.checked })} className="mt-0.5 accent-teal-300"/><span><span className="block text-[11px] font-semibold text-slate-200">Filter worker yang masih Waiting</span><span className="mt-1 block text-[10px] leading-relaxed text-slate-500">Hitung workOrder yang progres aktifnya masih Waiting. Satu project bisa memiliki beberapa workOrder.</span></span></label><p className="rounded-lg border border-teal-300/10 bg-teal-300/[0.05] p-3 text-[10px] leading-relaxed text-slate-400">{form.filterWaiting ? 'Jumlah yang dipantau adalah total workOrder yang status progres aktifnya Waiting, bukan jumlah project.' : 'Auto-Cek menghitung jumlah elemen array pada path yang ditentukan.'} Perubahan jumlah akan memicu notifikasi.</p></> : <Field label="Field JSON yang dipantau (opsional, pisahkan koma)"><input value={form.paths} onChange={e => setForm({ ...form, paths: e.target.value })} className="field" placeholder="data.status, data.items, meta.total"/></Field>}
        <div className="rounded-lg border border-teal-300/10 bg-teal-300/[0.05] p-3 text-[10px] leading-relaxed text-slate-400"><ShieldCheck size={13} className="mr-1 inline text-teal-300"/> Credential disimpan di tabel privat. Maksimal 5 target per akun.</div>
        <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => { setShowModal(false); setEditMonitorId(null) }} className="rounded-lg border border-white/10 px-4 py-2.5 text-xs text-slate-300">Batal</button><button disabled={busy} className="rounded-lg bg-teal-300 px-4 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-50">{busy ? 'Menyimpan…' : editMonitorId ? 'Simpan perubahan' : 'Simpan monitor'}</button></div>
      </form></div></div>}
    {selectedSnapshot && <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"><div className="my-auto max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-[#10182a] shadow-2xl"><div className="flex items-start justify-between border-b border-white/[0.08] p-5"><div className="min-w-0"><h3 className="text-sm font-semibold">Detail response</h3><p className="mt-1 truncate text-[10px] text-slate-500">{selectedSnapshot.request_method} · {selectedSnapshot.request_url}</p><div className="mt-2 flex flex-wrap gap-2 text-[10px] text-slate-400"><span>HTTP: {selectedSnapshot.http_status || 'Tidak tersedia'}</span><span>· {selectedSnapshot.duration_ms ?? '—'} ms</span>{selectedSnapshot.ac_monitors?.watch_mode === 'count' && <span>· Total data: {getArrayCount(selectedSnapshot.response_data, selectedSnapshot.ac_monitors?.count_path || 'data') ?? '—'}</span>}<span>· {time(selectedSnapshot.checked_at)}</span></div></div><button onClick={() => setSelectedSnapshot(null)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-white/5"><X size={17}/></button></div><div className="max-h-[70vh] overflow-auto p-5"><div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Response body (JSON)</div>{selectedSnapshot.error_message && <div className="mb-3 rounded-lg border border-rose-400/20 bg-rose-400/10 p-3 text-xs text-rose-200">{selectedSnapshot.error_message}</div>}<pre className="overflow-x-auto rounded-xl border border-white/[0.07] bg-[#080d18] p-4 text-[11px] leading-relaxed text-teal-100">{JSON.stringify(selectedSnapshot.response_body ?? selectedSnapshot.response_data ?? null, null, 2)}</pre></div><div className="flex justify-end border-t border-white/[0.08] p-4"><button onClick={() => setSelectedSnapshot(null)} className="rounded-lg border border-white/10 px-4 py-2 text-xs text-slate-300">Tutup</button></div></div></div>}
    {toast && <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2 rounded-xl border border-teal-300/20 bg-[#142336] px-4 py-3 text-xs text-teal-100 shadow-2xl"><Check size={15}/>{toast}<button onClick={() => setToast('')}><X size={13}/></button></div>}
  </div>
}

function AuthScreen({ authMode, setAuthMode, email, setEmail, password, setPassword, authBusy, authMessage, authenticate }) {
  return <div className="grid min-h-screen place-items-center bg-[#090e1b] px-4 text-slate-100"><div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d1425] p-7 shadow-2xl"><Brand compact/><h1 className="mt-8 text-xl font-semibold">{authMode === 'login' ? 'Masuk ke Auto-Cek' : 'Buat akun Auto-Cek'}</h1><p className="mt-2 text-xs leading-relaxed text-slate-400">Kelola target API dan pantau perubahan secara otomatis.</p><form onSubmit={authenticate} className="mt-6 space-y-4"><Field label="Email"><input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="field" placeholder="nama@email.com"/></Field><Field label="Password"><input required minLength="6" type="password" value={password} onChange={e => setPassword(e.target.value)} className="field" placeholder="Minimal 6 karakter"/></Field>{authMessage && <p className="rounded-lg border border-amber-400/20 bg-amber-400/10 p-3 text-xs text-amber-200">{authMessage}</p>}<button disabled={authBusy} className="w-full rounded-lg bg-teal-300 py-3 text-xs font-bold text-slate-950 disabled:opacity-50">{authBusy ? 'Memproses…' : authMode === 'login' ? 'Masuk' : 'Daftar'}</button></form><p className="mt-5 text-center text-xs text-slate-500">{authMode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'} <button onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')} className="font-semibold text-teal-300">{authMode === 'login' ? 'Daftar sekarang' : 'Masuk'}</button></p></div></div>
}
function Brand({ compact = false }) { return <div className={cn('flex items-center gap-3', compact ? '' : 'h-[76px] border-b border-white/[0.07] px-6')}><div className="grid h-9 w-9 place-items-center rounded-xl bg-teal-400 text-slate-950"><Activity size={20} strokeWidth={2.7}/></div><div><div className="text-[16px] font-bold tracking-tight">auto<span className="text-teal-300">-cek</span></div><div className="text-[10px] tracking-[.18em] text-slate-500">API MONITORING</div></div></div> }
function Stat({ icon: Icon, label, value, hint, accent }) { return <div className="rounded-xl border border-white/[0.08] bg-[#0d1425] p-4"><div className="flex items-center justify-between"><span className="text-[11px] text-slate-500">{label}</span><Icon size={16} className={accent ? 'text-teal-300' : 'text-slate-500'}/></div><div className="mt-3 text-2xl font-semibold tracking-tight">{value}</div><div className="mt-1 text-[10px] text-slate-600">{hint}</div></div> }
function Field({ label, children }) { return <label className="block text-[11px] font-medium text-slate-300">{label}<div className="mt-2">{children}</div></label> }
function EngineRow({ label, value }) { return <div className="flex items-center justify-between text-[10px]"><span className="text-slate-500">{label}</span><span className="text-slate-400">{value}</span></div> }
function Status({ status, active }) { const label = !active ? 'Paused' : status === 'ok' ? 'Healthy' : status === 'changed' ? 'Changed' : status === 'error' ? 'Error' : 'Waiting'; const color = !active ? 'text-slate-500' : status === 'error' ? 'text-rose-300' : status === 'changed' ? 'text-amber-300' : status === 'ok' ? 'text-teal-300' : 'text-sky-300'; return <span className={cn('inline-flex items-center gap-1.5 text-[10px]', color)}><span className={cn('h-1.5 w-1.5 rounded-full', status === 'error' ? 'bg-rose-300' : status === 'changed' ? 'bg-amber-300' : status === 'ok' ? 'bg-teal-300' : 'bg-slate-500')}/>{label}</span> }

export default App
