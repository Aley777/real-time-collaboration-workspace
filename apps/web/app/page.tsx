'use client';
import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { api, getToken } from '../lib/api';

type User = { id: string; name: string; email: string };
type Task = { id: string; title: string; description?: string; status: 'TODO'|'IN_PROGRESS'|'DONE'; priority: string; assignee?: User; comments?: any[] };
type Workspace = { id: string; name: string; description?: string; members: { user: User; role: string }[]; tasks: Task[]; activities: any[]; document?: { content: string } };

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const SOCKET = process.env.NEXT_PUBLIC_SOCKET_URL || API;

export default function Home() {
  const [token, setToken] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<'login'|'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [active, setActive] = useState<Workspace | null>(null);
  const [workspaceName, setWorkspaceName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskAssigneeId, setTaskAssigneeId] = useState('');
  const documentRef = useRef<HTMLTextAreaElement | null>(null);
  const [document, setDocument] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string,string>>({});
  const [notice, setNotice] = useState('');
  const [socket, setSocket] = useState<Socket | null>(null);

  async function request(path: string, options: RequestInit = {}) {
    const res = await fetch(`${API}${path}`, { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || getToken()}`, ...(options.headers || {}) } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'İşlem başarısız');
    return data;
  }
  function showError(error: any) { setNotice(error.message || 'Bir hata oluştu'); }
  async function authenticate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const body = mode === 'login' ? { email, password } : { name, email, password };
      const res = await fetch(`${API}${endpoint}`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Giriş başarısız');
      localStorage.setItem('token', data.accessToken); setToken(data.accessToken); setUser(data.user); setNotice('');
    } catch (e) { showError(e); }
  }
  async function loadWorkspaces() {
    try { setWorkspaces(await request('/workspaces')); } catch (e) { showError(e); }
  }
  async function openWorkspace(id: string) {
    try {
      const data = await request(`/workspaces/${id}`);
      setActive(data); setDocument(data.document?.content || '');
      socket?.emit('workspace:join', id);
    } catch (e) { showError(e); }
  }
  async function createWorkspace(e: React.FormEvent) {
    e.preventDefault();
    try { const data = await request('/workspaces', { method:'POST', body:JSON.stringify({ name: workspaceName }) }); setWorkspaceName(''); await loadWorkspaces(); await openWorkspace(data.id); }
    catch (e) { showError(e); }
  }
  async function invite(e: React.FormEvent) {
    e.preventDefault(); if (!active) return;
    try { await request(`/workspaces/${active.id}/members`, { method:'POST', body:JSON.stringify({ email: inviteEmail }) }); setInviteEmail(''); await openWorkspace(active.id); setNotice('Üye çalışma alanına eklendi.'); }
    catch (e) { showError(e); }
  }
  async function createTask(e: React.FormEvent) {
    e.preventDefault(); if (!active) return;
    try { await request(`/workspaces/${active.id}/tasks`, { method:'POST', body:JSON.stringify({ title: taskTitle, description: taskDescription, ...(taskAssigneeId ? { assigneeId: taskAssigneeId } : {}) }) }); setTaskTitle(''); setTaskDescription(''); await openWorkspace(active.id); }
    catch (e) { showError(e); }
  }
  async function changeStatus(task: Task, status: Task['status']) {
    try { await request(`/tasks/${task.id}`, { method:'PUT', body:JSON.stringify({ status }) }); await openWorkspace(active!.id); }
    catch (e) { showError(e); }
  }
  async function addComment(taskId: string) {
    try { await request(`/tasks/${taskId}/comments`, { method:'POST', body:JSON.stringify({ body: commentDrafts[taskId] || '' }) }); setCommentDrafts(p => ({...p,[taskId]:''})); await openWorkspace(active!.id); }
    catch (e) { showError(e); }
  }
  async function saveDocument() {
    if (!active) return;
    try {
      if (socket?.connected) {
        await new Promise((resolve, reject) => socket.timeout(5000).emit('document:update',
          { workspaceId: active.id, content: document }, (error: Error | null, response: any) => {
            if (error) reject(new Error('Gerçek zamanlı kayıt zaman aşımına uğradı.'));
            else if (!response?.saved) reject(new Error(response?.error || 'Doküman kaydedilemedi.'));
            else resolve(response);
          }));
      } else {
        await request(`/workspaces/${active.id}/document`, { method:'PUT', body:JSON.stringify({ content: document }) });
      }
      setNotice('Doküman kaydedildi ve ekip üyeleriyle eşitlendi.');
    } catch (e) { showError(e); }
  }
  function logout() { localStorage.removeItem('token'); setToken(''); setUser(null); setActive(null); setWorkspaces([]); socket?.disconnect(); }

  useEffect(() => {
    const existing = getToken();
    if (existing) setToken(existing);
  }, []);

  useEffect(() => {
    if (!token) return;
    request('/auth/me').then((currentUser: User) => setUser(currentUser)).catch(() => {
      localStorage.removeItem('token'); setToken(''); setUser(null);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  useEffect(() => {
    if (!token) return;
    const s = io(SOCKET, { auth: { token } });
    s.on('task:created', (task: Task) => { setActive(prev => prev ? {...prev, tasks:[task,...prev.tasks.filter(t=>t.id!==task.id)]} : prev); });
    s.on('task:updated', (task: Task) => { setActive(prev => prev ? {...prev, tasks:prev.tasks.map(t=>t.id===task.id?task:t)} : prev); });
    s.on('comment:created', (payload: any) => setActive(prev => prev ? {
      ...prev, tasks: prev.tasks.map(task => task.id === payload.taskId
        ? { ...task, comments: [...(task.comments || []), payload.comment] } : task),
    } : prev));
    s.on('activity:new', (activity: any) => setActive(prev => prev ? {...prev, activities:[activity,...prev.activities].slice(0,30)} : prev));
    s.on('document:updated', (payload: any) => {
      setActive(prev => prev && prev.id === payload.workspaceId ? { ...prev, document: { content: payload.content } } : prev);
      if (documentRef.current !== window.document.activeElement) {
  setDocument(payload.content);
}
    });
    s.on('notification:new', (n: any) => setNotice(`Bildirim: ${n.title} — ${n.body}`));
    setSocket(s); return () => { s.disconnect(); setSocket(null); };
  // socket is deliberately reconnected only when the auth token changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  useEffect(() => {
    if (socket && active?.id) socket.emit('workspace:join', active.id);
  }, [socket, active?.id]);

  useEffect(() => { if (token) loadWorkspaces(); }, [token]);

  if (!token || !user) return <main className="auth-shell"><section className="auth-card"><div className="brand-mark">C</div><p className="eyebrow">TEAMWORK, IN SYNC</p><h1>CollabSpace</h1><p className="muted">Ekibin, görevlerin ve fikirlerin tek bir yerde.</p><form onSubmit={authenticate} className="stack">
    {mode === 'register' && <input placeholder="Adın" value={name} onChange={e=>setName(e.target.value)} required />}
    <input type="email" placeholder="E-posta" value={email} onChange={e=>setEmail(e.target.value)} required />
    <input type="password" placeholder="Şifre (en az 8 karakter)" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} />
    <button className="primary">{mode === 'login' ? 'Giriş yap' : 'Hesap oluştur'}</button></form>
    <button className="link-button" onClick={()=>setMode(mode==='login'?'register':'login')}>{mode==='login'?'Hesabın yok mu? Kayıt ol':'Zaten hesabın var mı? Giriş yap'}</button>
    {notice && <p className="error">{notice}</p>}</section></main>;

  return <main className="app-shell">
    <aside className="sidebar"><div className="sidebar-brand"><span className="brand-mark small">C</span><b>CollabSpace</b></div><p className="eyebrow side-label">WORKSPACES</p>
      {workspaces.map(w=><button key={w.id} className={`workspace-link ${active?.id===w.id?'selected':''}`} onClick={()=>openWorkspace(w.id)}><span className="workspace-dot"/>{w.name}</button>)}
      <form onSubmit={createWorkspace} className="new-workspace"><input placeholder="Yeni workspace..." value={workspaceName} onChange={e=>setWorkspaceName(e.target.value)} required/><button aria-label="Create workspace">+</button></form>
      <div className="sidebar-bottom"><div className="avatar">{user.name.slice(0,1).toUpperCase()}</div><div className="user-meta"><b>{user.name}</b><small>{user.email}</small></div><button className="logout" onClick={logout}>Çıkış</button></div>
    </aside>
    <section className="main-area">
      {!active ? <div className="empty-state"><div className="empty-icon">✦</div><h2>Bir çalışma alanı seç</h2><p>Başlamak için soldan bir alan aç veya yenisini oluştur.</p></div> :
      <><header className="topbar"><div><p className="eyebrow">WORKSPACE</p><h1>{active.name}</h1><p className="muted">{active.members.length} ekip üyesi · {active.tasks.length} görev</p></div><div className="live-pill"><span/> LIVE SYNC</div></header>
      {notice && <div className="notice" onClick={()=>setNotice('')}>{notice} <span>×</span></div>}
      <div className="content-grid"><section className="panel tasks-panel"><div className="panel-heading"><div><p className="eyebrow">PROJECT TRACKER</p><h2>Görevler</h2></div><span className="count">{active.tasks.length}</span></div>
        <form className="task-form" onSubmit={createTask}><input placeholder="Yeni görev başlığı..." value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} required/><input placeholder="Açıklama (isteğe bağlı)" value={taskDescription} onChange={e=>setTaskDescription(e.target.value)}/><select aria-label="Görev atanacak ekip üyesi" value={taskAssigneeId} onChange={e=>setTaskAssigneeId(e.target.value)}><option value="">Atama yok</option>{active.members.map(m=><option key={m.user.id} value={m.user.id}>{m.user.name}</option>)}</select><button className="primary">Görev ekle</button></form>
        <div className="task-list">{active.tasks.map(task=><article className="task-card" key={task.id}><div className="task-top"><div><span className={`priority ${task.priority.toLowerCase()}`}>{task.priority}</span><h3>{task.title}</h3>{task.description&&<p>{task.description}</p>}</div><select value={task.status} onChange={e=>changeStatus(task,e.target.value as Task['status'])}><option value="TODO">Yapılacak</option><option value="IN_PROGRESS">Devam ediyor</option><option value="DONE">Tamamlandı</option></select></div>
          <div className="task-footer"><span>{task.assignee?.name || 'Atanmamış'}</span><span>{task.comments?.length || 0} yorum</span></div>
          <div className="comment-row"><input placeholder="Yorum yaz..." value={commentDrafts[task.id]||''} onChange={e=>setCommentDrafts(p=>({...p,[task.id]:e.target.value}))}/><button onClick={()=>addComment(task.id)}>Gönder</button></div>
          {task.comments?.slice(-2).map((c:any)=><p className="comment" key={c.id}><b>{c.author.name}:</b> {c.body}</p>)}
        </article>)}
        {!active.tasks.length&&<p className="muted centered">Henüz görev yok. İlk görevi sen oluştur.</p>}</div>
      </section>
      <aside className="right-column"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">PEOPLE</p><h2>Ekip</h2></div></div><div className="members">{active.members.map(m=><div className="member" key={m.user.id}><div className="avatar">{m.user.name.slice(0,1).toUpperCase()}</div><div><b>{m.user.name}</b><small>{m.role}</small></div></div>)}</div><form className="invite-form" onSubmit={invite}><input type="email" placeholder="Kayıtlı kullanıcının e-postası" value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)} required/><button>Üye ekle</button></form></section>
      <section className="panel doc-panel"><div className="panel-heading"><div><p className="eyebrow">SHARED NOTES</p><h2>Ortak doküman</h2></div></div><textarea ref={documentRef} value={document} onChange={e=>setDocument(e.target.value)} placeholder="Ekip notlarını buraya yaz..."/><button className="primary full" onClick={saveDocument}>Dokümanı kaydet</button><small className="muted">Kaydettiğinde diğer ekip üyelerine gerçek zamanlı güncelleme gönderilir.</small></section>
      <section className="panel"><div className="panel-heading"><div><p className="eyebrow">RECENT EVENTS</p><h2>Aktivite</h2></div></div><div className="activity-list">{active.activities.slice(0,8).map(a=><div className="activity" key={a.id}><span className="activity-dot"/><div><p>{a.detail}</p><small>{a.actor.name} · {new Date(a.createdAt).toLocaleString('tr-TR')}</small></div></div>)}{!active.activities.length&&<small className="muted">Henüz aktivite yok.</small>}</div></section></aside></div></>}
    </section>
  </main>;
}
