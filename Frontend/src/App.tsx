import { useEffect, useRef, useState, FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

const PARAMS = ['Answer quality', 'Examples', 'English', 'Confidence and clarity', 'Professionalism']
const LANGS = ['English','Hindi','Bengali','Gujarati','Telugu','Tamil','Kannada','Marathi']

async function api(path: string, body?: unknown, method = body ? 'POST' : 'GET') {
  const r = await fetch('/api' + path, { method, body: body ? JSON.stringify(body) : undefined,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sessionStorage.token || '') } })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(typeof d.detail === 'string' ? d.detail : Array.isArray(d.detail) ? 'Check your input: ' + d.detail.map((x: any) => x.loc.at(-1)).join(', ') : 'Server unavailable. Is the backend running?')
  return d
}

function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  return <div><div className="flex justify-between text-sm"><span>{label}</span><b>{value}/{max}</b></div>
    <progress className="w-full accent-blue-700" value={value} max={max} aria-label={label} /></div>
}
const List = ({ title, items }: { title: string; items?: string[] }) =>
  <div><h3 className="font-bold capitalize">{title}</h3><ul className="list-disc pl-5">{items?.map((x, i) => <li key={i}>{x}</li>)}</ul></div>

function Retry({ question }: { question: string }) {
  const [answer, setAnswer] = useState(''), [out, setOut] = useState('')
  return <><label className="block">Practise it again in your own words<textarea rows={3} maxLength={2000} value={answer} onChange={e => setAnswer(e.target.value)} /></label>
    <button disabled={answer.trim().length < 2} onClick={() => api('/retry', { question, answer }).then(d => setOut(d.feedback), e => setOut(e.message))}>Check my answer</button><p aria-live="polite">{out}</p></>
}

const Ring = ({ value }: { value: number }) => <div role="img" aria-label={`Score ${value} out of 25`} className="ring" style={{ background: `conic-gradient(#38bdf8 ${value * 4}%, #ffffff26 0)` }}><span><b className="text-3xl">{value}</b>/25</span></div>

function App() {
  const [me, setMe] = useState<any>(), [tab, setTab] = useState('Home'), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const [signup, setSignup] = useState(false), [history, setHistory] = useState<any[]>([])
  const [job, setJob] = useState('Customer Care Executive'), [level, setLevel] = useState('Normal'), [guide, setGuide] = useState<any>()
  const [live, setLive] = useState(false)
  const [iid, setIid] = useState(0), [chat, setChat] = useState<{ me: boolean; text: string }[]>([]), [text, setText] = useState('')
  const [done, setDone] = useState(false), [report, setReport] = useState<any>(), [paused, setPaused] = useState(false)
  const [speaking, setSpeaking] = useState(false), [listening, setListening] = useState(false)
  const rec = useRef<any>(null)

  async function run(f: () => Promise<void>) {
    setBusy(true); setError('')
    try { await f() } catch (e: any) { setError(e.message) } finally { setBusy(false) }
  }
  const load = async () => { setMe(await api('/me')); setHistory(await api('/progress')) }
  useEffect(() => { if (sessionStorage.token) run(load) }, [])
  function hush() { speechSynthesis?.cancel(); rec.current?.abort(); setSpeaking(false); setListening(false) }
  function say(t: string) {
    setChat(c => [...c, { me: false, text: t }])
    if (!window.speechSynthesis) return
    const u = new SpeechSynthesisUtterance(t); u.lang = 'en-IN'
    u.onend = u.onerror = () => setSpeaking(false)
    speechSynthesis.cancel(); setSpeaking(true); speechSynthesis.speak(u)
  }
  function mic() {
    if (listening) return rec.current?.stop()
    const R = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!R) return setError('Voice input is not supported in this browser. Please type your answer.')
    const r = rec.current = new R(); r.lang = 'en-IN'; r.continuous = true
    r.onresult = (e: any) => { let s = ''; for (let i = e.resultIndex; i < e.results.length; i++) s += e.results[i][0].transcript; setText(t => (t + ' ' + s).trim()) }
    r.onerror = () => setError('Microphone unavailable. Allow access or type your answer.')
    r.onend = () => setListening(false)
    r.start(); setListening(true)
  }
  const start = (topic = '') => run(async () => {
    hush(); const d = await api('/interviews', { job, level, topic })
    setIid(d.id); setLive(d.live); setChat([]); setReport(undefined); setDone(false); setPaused(false); setText(''); setTab('Interview'); say(d.question)
  })
  const send = () => run(async () => {
    hush(); const d = await api(`/interviews/${iid}/answer`, { answer: text })
    setChat(c => [...c, { me: true, text }]); setText('')
    setLive(d.live); d.question ? say(d.question) : setDone(true)
  })
  const finish = () => run(async () => { hush(); setReport(await api(`/interviews/${iid}/finish`, {})); setHistory(await api('/progress')) })
  function auth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const body = Object.fromEntries(new FormData(e.currentTarget))
    run(async () => { sessionStorage.token = (await api(signup ? '/register' : '/login', body)).token; await load() })
  }
  const status = <div aria-live="polite">{busy && <p className="animate-pulse text-blue-700">Loading…</p>}{error && <p role="alert" className="rounded bg-red-100 p-3 text-red-800">{error}</p>}</div>

  if (!me) return <main className="mx-auto max-w-md p-6 space-y-4">
    <header className="hero flex-col text-center"><div className="orb orb-on" aria-hidden>🧑‍💼</div><h1 className="text-3xl font-extrabold">AI Interview Coach</h1><p className="text-blue-200">Your personal interview practice partner.</p></header>
    <form className="card" onSubmit={auth}>
      {signup && <label className="block">Name<input name="name" required minLength={2} /></label>}
      <label className="block">Email<input name="email" type="email" required /></label>
      <label className="block">Password (8 or more characters)<input name="password" type="password" required minLength={8} /></label>
      <button disabled={busy}>{signup ? 'Create account' : 'Log in'}</button>
    </form>
    <button onClick={() => setSignup(!signup)}>{signup ? 'I have an account' : 'Register'}</button>{status}</main>

  const u = me.user, last = history.at(-1)
  const avg = PARAMS.map((_, i) => history.reduce((s, h) => s + h.report.scores[i], 0) / (history.length || 1))
  const weakest = PARAMS[avg.indexOf(Math.min(...avg))]
  const setUser = (k: string, v: string) => setMe({ ...me, user: { ...u, [k]: v } })
  const pickers = <div className="space-y-3">
    <label className="block font-semibold">Type any job title<input value={job} maxLength={60} placeholder="For example, Lab Technician" onChange={e => { setJob(e.target.value); setGuide(undefined) }} /></label>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{me.jobs.map((j: any) => <button key={j.name} aria-pressed={job === j.name} className={'tile ' + (job === j.name ? 'tile-on' : '')} onClick={() => { setJob(j.name); setGuide(undefined) }}><span className="text-2xl block" aria-hidden>{j.icon}</span>{j.name}</button>)}</div>
    <label className="block font-semibold">Level<select value={level} onChange={e => setLevel(e.target.value)}>{['Easy','Normal','Hard'].map(x => <option key={x}>{x}</option>)}</select></label></div>

  return <><nav className="sticky top-0 z-10 flex flex-wrap gap-1 bg-slate-950/90 backdrop-blur p-3">
    {['Home','Jobs','Interview','Practice','Progress','Profile'].map(t => <button key={t} aria-current={tab === t ? 'page' : undefined} className={tab === t ? 'bg-white !text-blue-950' : 'bg-transparent'} onClick={() => { hush(); setTab(t); setError('') }}>{t}</button>)}
    <button className="bg-transparent ml-auto" onClick={() => { hush(); sessionStorage.clear(); location.reload() }}>Log out</button></nav>
  <main className="mx-auto max-w-4xl p-4 space-y-5">
    <p className="text-sm text-slate-600">Never share Aadhaar, PAN, passwords, OTPs or bank details. Verify salary and company information. Practise here, not during a real interview.</p>
    {me.demo && <p className="rounded bg-blue-100 p-2">Demo mode: built-in questions and estimated scores.</p>}{status}
    {tab === 'Home' && <><header className="hero"><div><h1 className="text-3xl sm:text-4xl font-extrabold">Hello, {u.name}</h1>
      <p className="text-blue-100 mt-2">{history.length ? `${history.length} sessions done. Keep going.` : 'Pick a job and take your first mock interview.'}</p></div>{last && <Ring value={last.total} />}</header><section className="card">
      {pickers}<button disabled={busy} onClick={() => start()}>Start mock interview</button></section></>}
    {tab === 'Jobs' && <section className="card">{pickers}<button disabled={busy} onClick={() => run(async () => setGuide(await api('/jobs/' + encodeURIComponent(job))))}>Explain this job</button>
      {guide && ['responsibilities','skills','questions','knowledge','tips'].map(k => <List key={k} title={k} items={guide[k]} />)}{guide?.notice}</section>}
    {tab === 'Practice' && <section className="card">{pickers}{me.topics.map((t: string) => <button className="block w-full text-left" disabled={busy} key={t} onClick={() => start(t)}>{t}</button>)}</section>}
    {tab === 'Interview' && (!iid ? <section className="card">{pickers}<button disabled={busy} onClick={() => start()}>Start mock interview</button></section> : <>
      {!report && <section className="card">
        <div className="hero justify-center flex-col text-center"><div className={'orb ' + (speaking || listening || busy ? 'orb-on' : '')} aria-hidden>{listening ? '🎙️' : '🧑‍💼'}</div><p role="status" className="font-bold text-lg">{paused ? 'Paused' : busy ? 'Interviewer is thinking' : done ? 'Interview complete' : speaking ? 'Interviewer is speaking' : listening ? 'Listening to you' : 'Your turn'}</p><p className="text-sm text-blue-200">{job} interview, {level} level. {live ? 'Question written by Gemini' : 'Built-in question'}</p></div>
        {chat.map((m, i) => <p key={i} className={`max-w-[85%] rounded-xl p-3 ${m.me ? 'ml-auto bg-blue-700 text-white' : 'bg-slate-100'}`}><b>{m.me ? 'You' : 'Interviewer'}: </b>{m.text}</p>)}
        {!done && <><label className="block">Your answer (type or speak)<textarea rows={4} maxLength={2000} value={text} disabled={paused} onChange={e => setText(e.target.value)} /></label>
          <div className="flex flex-wrap gap-2"><button disabled={paused || speaking || busy} onClick={mic}>{listening ? 'Stop microphone' : 'Use microphone'}</button>
            <button disabled={paused || busy || text.trim().length < 2} onClick={send}>Send answer</button>
            {speaking && <button onClick={hush}>Skip voice</button>}
            <button onClick={() => { hush(); setPaused(!paused) }}>{paused ? 'Resume' : 'Pause'}</button></div></>}
        <button disabled={busy || !chat.some(m => m.me)} onClick={finish}>End and get report</button></section>}
      {report && <section className="card"><div className="hero"><h2 className="text-3xl font-extrabold">Your interview report</h2><Ring value={report.total} /></div><p>{report.notice}</p>
        {PARAMS.map((p, i) => <Bar key={p} label={p} value={report.scores[i]} max={5} />)}
        {['strengths','weaknesses','suggestions','practice'].map(k => <List key={k} title={k === 'practice' ? 'Questions to practise' : k} items={report[k]} />)}
        {report.weak.map((w: any, i: number) => <div key={i} className="border-l-4 border-blue-700 pl-3 space-y-2"><b>{w.question}</b><p>Your answer: {w.answer}</p><p>Main problem: {w.problem}</p>
          <List title="Rule of 3" items={w.points} /><p>Better answer: {w.better}</p>
          <Retry question={w.question} /></div>)}
        <button onClick={() => start()}>New interview</button></section>}</>)}
    {tab === 'Progress' && <section className="card">{!history.length ? <p>No scores yet. Finish one interview to see progress.</p> : <>
      <p><b>{history.length}</b> sessions. Change since first: <b>{last.total - history[0].total}</b> points.</p>
      <p>Weakest area: <b>{weakest}</b>. Next: practise "{me.topics[weakest === 'Examples' ? 2 : 0]}" and focus on {weakest.toLowerCase()}.</p>
      {history.map(h => <Bar key={h.id} label={`${h.created.slice(0, 10)}, ${h.topic || h.job} (${h.level})`} value={h.total} max={25} />)}</>}</section>}
    {tab === 'Profile' && <section className="card">
      {['name','education','skills'].map(k => <label key={k} className="block capitalize">{k}<input value={u[k]} onChange={e => setUser(k, e.target.value)} /></label>)}
      <label className="block">Experience<select value={u.experience} onChange={e => setUser('experience', e.target.value)}>{['Fresher','0-1 years','1-2 years'].map(x => <option key={x}>{x}</option>)}</select></label>
      <label className="block">Explanation language<select value={u.language} onChange={e => setUser('language', e.target.value)}>{LANGS.map(x => <option key={x}>{x}</option>)}</select></label>
      <button disabled={busy} onClick={() => run(async () => { await api('/me', u, 'PUT'); await load(); setTab('Home') })}>Save profile</button></section>}
  </main></>
}
createRoot(document.getElementById('root')!).render(<App />)
