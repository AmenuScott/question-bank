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

async function loadInitial() {
  await setCandidateImage();
  const levels = await fetchLevels();
  const levelSelect = document.getElementById('yearSelect');
  fillSelect(levelSelect, levels);
  levelSelect.addEventListener('change', () => {
    // reload files when level changes
    loadFiles(document.getElementById('searchInput')?.value || '');
  });
  document.getElementById('searchBtn').addEventListener('click', () => {
    const q = document.getElementById('searchInput').value || '';
    loadFiles(q);
  });
  await loadFiles('');
  initMenu();
}

async function loadFiles(q = '') {
  const level = document.getElementById('yearSelect').value;
  const params = new URLSearchParams({ level });
  if (q) params.set('q', q);
  const res = await fetch(`/api/files?${params.toString()}`);
  const files = await res.json();
  const list = document.getElementById('fileList');
  // render as card grid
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
    card.appendChild(title);
    card.appendChild(meta);
    card.appendChild(actions);
    grid.appendChild(card);
  });
  list.appendChild(grid);
}

// debounce helper
function debounce(fn, wait){
  let t;
  return (...args)=>{ clearTimeout(t); t = setTimeout(()=>fn.apply(this,args), wait); };
}

// support Enter and live search
const studentSearch = ()=>{ const q = document.getElementById('searchInput')?.value || ''; loadFiles(q); };
const debouncedStudentSearch = debounce(studentSearch, 300);
document.addEventListener('DOMContentLoaded', ()=>{
  const si = document.getElementById('searchInput');
  if (!si) return;
  si.addEventListener('keyup', (e)=>{ if (e.key === 'Enter') studentSearch(); else debouncedStudentSearch(); });
});

// Try to set candidate image from common image filenames if present
async function setCandidateImage(){
  const img = document.querySelector('.candidate-photo');
  if (!img) return;
  try{
    const res = await fetch('/api/images');
    if (!res.ok) return;
    const list = await res.json();
    if (!list || !list.length) return;
    // prefer files containing 'candidate' or 'profile' or 'portrait'
    const prefer = list.find(n => /candidate|profile|portrait/i.test(n));
    const pick = prefer || list.find(n => /avatar|photo/i.test(n)) || list[0];
    img.src = `/images/${encodeURIComponent(pick)}`;
  }catch(err){
    // fallback: do nothing
  }
}

async function handleUpload(e) {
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
      loadFiles();
    } else {
      status.textContent = data.error || 'Upload failed.';
    }
  } catch (err) {
    status.textContent = 'Upload error.';
  }
}

window.addEventListener('DOMContentLoaded', loadInitial);

function initMenu(){
  const btn = document.getElementById('menuBtn');
  const menu = document.getElementById('menu');
  if (!btn || !menu) return;
  btn.addEventListener('click', (e)=>{
    e.stopPropagation();
    const shown = menu.style.display === 'block';
    menu.style.display = shown ? 'none' : 'block';
  });
  document.addEventListener('click', ()=>{ menu.style.display = 'none'; });
  menu.addEventListener('click',(e)=>{ e.stopPropagation(); });
}
