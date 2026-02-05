async function fetchLevels() {
  const res = await fetch('/api/levels');
  return res.json();
}

function fillSelect(select, items, selected) {
  select.innerHTML = '';
  items.forEach(it => {
    const opt = document.createElement('option');
    opt.value = it;
    opt.textContent = it;
    if (it === selected) opt.selected = true;
    select.appendChild(opt);
  });
}

async function initAdmin() {
  const levels = await fetchLevels();
  const levelSelect = document.getElementById('levelSelectAdmin');
  const uploadLevel = document.getElementById('uploadLevel');

  fillSelect(levelSelect, levels);
  fillSelect(uploadLevel, levels);

  levelSelect.addEventListener('change', () => {
    loadFilesAdmin(document.getElementById('searchInputAdmin')?.value || '');
  });

  document.getElementById('searchBtnAdmin').addEventListener('click', () => {
    const q = document.getElementById('searchInputAdmin').value || '';
    loadFilesAdmin(q);
  });
  document.getElementById('uploadForm').addEventListener('submit', handleUploadAdmin);
  document.getElementById('logoutBtn').addEventListener('click', logout);

  await loadFilesAdmin('');
}

async function loadFilesAdmin(q = '') {
  const level = document.getElementById('levelSelectAdmin').value;
  const params = new URLSearchParams({ level });
  if (q) params.set('q', q);
  const res = await fetch(`/api/files?${params.toString()}`);
  const files = await res.json();
  const list = document.getElementById('fileListAdmin');
  list.innerHTML = '';
  if (!files.length) {
    list.innerHTML = '<li>No files uploaded yet.</li>';
    return;
  }
  const grid = document.createElement('div');
  grid.className = 'files-grid';
  files.forEach(f => {
    const card = document.createElement('div');
    card.className = 'file-card';
    const title = document.createElement('div');
    title.className = 'file-title';
    title.textContent = f.name;
    const meta = document.createElement('div');
    meta.className = 'file-meta';
    meta.textContent = `${(f.size/1024).toFixed(1)} KB • ${new Date(f.mtime).toLocaleString()}`;
    const actions = document.createElement('div');
    actions.className = 'file-actions';
    const a = document.createElement('a');
    a.href = f.url;
    a.className = 'download-btn';
    a.setAttribute('download', '');
    a.innerHTML = '<svg class="icon-download" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3v12" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 11l4 4 4-4" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 21H3" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg> Download';
    actions.appendChild(a);
    // delete button for admins
    const del = document.createElement('button');
    del.className = 'download-btn';
    del.style.background = '#fff1f2';
    del.style.color = '#b91c1c';
    del.textContent = 'Delete';
    del.addEventListener('click', async ()=>{
      if (!confirm('Delete this file? This cannot be undone.')) return;
      try {
        const res = await fetch('/api/delete', { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ rel: f.rel }) });
        if (res.ok) {
          loadFilesAdmin(document.getElementById('searchInputAdmin')?.value || '');
        } else {
          const data = await res.json();
          alert(data.error || 'Delete failed');
        }
      } catch (err) { alert('Delete error'); }
    });
    actions.appendChild(del);
    card.appendChild(title);
    card.appendChild(meta);
    card.appendChild(actions);
    grid.appendChild(card);
  });
  list.appendChild(grid);
}

async function handleUploadAdmin(e) {
  e.preventDefault();
  const form = e.target;
  const fd = new FormData(form);
  const status = document.getElementById('uploadStatus');
  status.textContent = 'Uploading...';
  try {
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (data.success) {
      status.textContent = 'Upload successful.';
      setTimeout(() => status.textContent = '', 2500);
      // refresh without filter
      loadFilesAdmin('');
    } else {
      status.textContent = data.error || 'Upload failed.';
    }
  } catch (err) {
    status.textContent = 'Upload error.';
  }
}

async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  window.location = '/';
}

window.addEventListener('DOMContentLoaded', initAdmin);

// debounce helper & enter-key/live search for admin
function debounce(fn, wait){
  let t;
  return (...args)=>{ clearTimeout(t); t = setTimeout(()=>fn.apply(this,args), wait); };
}
const adminSearch = ()=>{ const q = document.getElementById('searchInputAdmin')?.value || ''; loadFilesAdmin(q); };
const debouncedAdminSearch = debounce(adminSearch, 300);
document.addEventListener('DOMContentLoaded', ()=>{
  const si = document.getElementById('searchInputAdmin');
  if (!si) return;
  si.addEventListener('keyup', (e)=>{ if (e.key === 'Enter') adminSearch(); else debouncedAdminSearch(); });
});
