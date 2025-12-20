// --- NEXUS PRIME: OFFLINE SYSTEM V6.0 (HYBRID FOLDER SYSTEM) ---

const AudioContext = window.AudioContext || window.webkitAudioContext;
let ctx;

const sfx = {
    init: () => {
        if (!ctx) {
            try { ctx = new AudioContext(); } catch (e) { console.error(e); }
        }
        if (ctx && ctx.state === 'suspended') { ctx.resume(); }
    },
    beep: (f) => {
        sfx.init();
        if(!ctx) return;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = f;
        g.gain.value = 0.05;
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + 0.1);
    },
    click: () => sfx.beep(1200),
    back: () => sfx.beep(400),
    success: () => { sfx.beep(600); setTimeout(() => sfx.beep(900), 100); },
    lock: () => sfx.beep(200)
};

document.addEventListener('click', () => sfx.init(), { once: true });

let courses = [];
const defaultCourses = [
    { 
        id: 101, 
        title: "VALORANT: RADIANT PROTOCOL", 
        image: "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=2070", 
        description: "Tactical FPS fundamentals.", 
        subCourses: [ 
            { 
                id: 's101_1', 
                title: "MODULE 1: MECHANICS", 
                image: "https://images.unsplash.com/photo-1552820728-8b83bb6b773f?q=80&w=2070",
                modules: [], 
                subCourses: [ 
                    { 
                        id: 'sub_101_demo', 
                        title: "Aim & Crosshair", 
                        image: "",
                        modules: [{id: 'v_demo_1', title: "Crosshair Placement", url: "https://www.youtube.com/watch?v=HiL6hbwj_qM", duration: "10:00"}] 
                    } 
                ] 
            } 
        ],
        modules: [] // Hybrid support at root
    }
];

// --- 1. STATE MANAGEMENT ---
let activeCourse = null;
let activeParent = null; // Bisa Course atau Sector (Container)
let historyStack = []; // Stack untuk navigasi breadcrumb/back yang akurat
const ADMIN_PIN = "1337"; 
let isAdminMode = false;
let editingCourseId = null;

function init() {
    const stored = localStorage.getItem('nexusUltCoursesV6');
    courses = stored ? JSON.parse(stored) : JSON.parse(JSON.stringify(defaultCourses));
    renderHome();
}
function saveData() { localStorage.setItem('nexusUltCoursesV6', JSON.stringify(courses)); }

// --- 2. BACKUP SYSTEM ---
window.exportData = () => {
    sfx.click();
    const backup = { courses: courses, storage: {} };
    for (let i = 0; i < localStorage.length; i++){
        const k = localStorage.key(i);
        if(k.startsWith('done_') || k.startsWith('notes_')) backup.storage[k] = localStorage.getItem(k);
    }
    const link = document.createElement('a');
    link.setAttribute('href', 'data:application/json;charset=utf-8,'+ encodeURIComponent(JSON.stringify(backup)));
    link.setAttribute('download', 'nexus_backup_'+ new Date().toISOString().slice(0,10) +'.json');
    link.click();
    alert("BACKUP SECURED.");
};

window.importData = (input) => {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if (!data.courses) throw new Error("Invalid Format");
            for (const [key, val] of Object.entries(data.storage || {})) localStorage.setItem(key, val);
            courses = data.courses;
            saveData(); sfx.success(); renderHome(); alert("RESTORE SUCCESSFUL.");
        } catch (err) { console.error(err); alert("FAIL: Corrupt File."); }
    };
    reader.readAsText(file);
    input.value = '';
};

// --- 3. RENDERING & NAVIGATION (HYBRID SYSTEM) ---

window.renderHome = () => {
    historyStack = [];
    activeCourse = null; activeParent = null;
    
    document.getElementById('home-view').classList.remove('hidden');
    document.getElementById('sub-course-view').classList.add('hidden');
    document.getElementById('classroom-view').classList.add('hidden');

    const c = document.getElementById('course-list-container'); c.innerHTML = '';
    courses.forEach(course => {
        const hasContent = (course.subCourses?.length > 0) || (course.modules?.length > 0);
        const badge = (course.subCourses?.length > 0) ? 'OP-FOLDER' : 'UNIT';
        
        const div = document.createElement('div'); div.className = 'course-card';
        div.innerHTML = `
            <div class="delete-btn-pos">
                <button class="btn-delete-sector" onclick="window.deleteCourse(${course.id}, event)"><i class="ri-delete-bin-5-line"></i></button>
                <button class="btn-delete-sector" style="color:var(--secondary); border-color:var(--secondary); background:rgba(0,247,255,0.1);" onclick="window.editCourse(${course.id}, event)"><i class="ri-pencil-line"></i></button>
            </div>
            <div class="course-img-wrapper"><img src="${course.image}" class="course-img" onerror="this.src='https://via.placeholder.com/300'"><div class="badge">${badge}</div></div>
            <div class="course-info">
                <div class="course-title">${course.title}</div>
                <div class="course-desc">${course.description || ''}</div>
                <button class="btn" onclick="window.clickMainCourse(${course.id})">ACCESS</button>
            </div>
        `;
        c.appendChild(div);
    });
};

window.clickMainCourse = (id) => {
    sfx.click();
    activeCourse = courses.find(c => c.id === id);
    activeParent = activeCourse;
    
    // Cek apakah course punya konten campuran (Folder + Video)
    const hasFolders = activeCourse.subCourses && activeCourse.subCourses.length > 0;
    const hasVideos = activeCourse.modules && activeCourse.modules.length > 0;
    
    if (hasFolders || hasVideos) {
        historyStack.push({ view: 'home', data: null }); // Push home ke stack
        renderHybridView(activeCourse);
    } else {
        // Kosong
        historyStack.push({ view: 'home', data: null });
        renderHybridView(activeCourse);
    }
};

// Fungsi Universal untuk menampilkan Folder & Video dalam satu Grid
function renderHybridView(parentContainer) {
    document.getElementById('home-view').classList.add('hidden');
    document.getElementById('classroom-view').classList.add('hidden');
    document.getElementById('sub-course-view').classList.remove('hidden');
    
    document.getElementById('parent-course-title').innerText = parentContainer.title;
    
    const c = document.getElementById('sub-course-container'); c.innerHTML = '';
    
    // 1. RENDER FOLDERS (SUB-COURSES) FIRST
    if (parentContainer.subCourses) {
        parentContainer.subCourses.forEach(sub => {
            const img = sub.image && sub.image.trim() !== '' ? sub.image : (activeCourse.image || 'https://via.placeholder.com/300');
            const div = document.createElement('div'); div.className = 'course-card';
            div.innerHTML = `
                <div class="course-img-wrapper"><img src="${img}" class="course-img" onerror="this.src='https://via.placeholder.com/300'"><div class="badge">SECTOR</div></div>
                <div class="course-info">
                    <div class="course-title">${sub.title}</div>
                    <button class="btn" onclick="window.clickFolder('${sub.id}')">OPEN SECTOR</button>
                </div>
            `;
            c.appendChild(div);
        });
    }

    // 2. RENDER VIDEOS (MODULES) NEXT
    if (parentContainer.modules) {
        parentContainer.modules.forEach(mod => {
            // Gunakan gambar parent jika video tidak punya thumbnail khusus (future proof)
            const img = activeCourse.image || 'https://via.placeholder.com/300'; 
            const div = document.createElement('div'); div.className = 'course-card';
            div.innerHTML = `
                <div class="course-img-wrapper">
                    <img src="${img}" class="course-img" style="filter:grayscale(100%);">
                    <div class="badge badge-vid">VIDEO</div>
                    <div style="position:absolute; bottom:10px; right:10px; background:#000; padding:2px 6px; font-size:0.7rem; border-radius:4px;">${mod.duration}</div>
                </div>
                <div class="course-info">
                    <div class="course-title">${mod.title}</div>
                    <button class="btn btn-outline" style="margin-top:auto;" onclick="window.clickVideo('${mod.id}')"><i class="ri-play-fill"></i> PLAY</button>
                </div>
            `;
            c.appendChild(div);
        });
    }
}

window.clickFolder = (folderId) => {
    sfx.click();
    // Cari folder ini ada di dalam activeParent saat ini
    const folder = activeParent.subCourses.find(s => s.id === folderId);
    if(folder) {
        historyStack.push({ view: 'hybrid', data: activeParent }); // Simpan parent sekarang untuk tombol back
        activeParent = folder;
        renderHybridView(activeParent);
    }
};

window.clickVideo = (videoId) => {
    sfx.click();
    const video = activeParent.modules.find(m => m.id === videoId);
    if(video) {
        historyStack.push({ view: 'hybrid', data: activeParent });
        openClassroom([video], activeParent.modules, activeParent.title); // Kirim single video tapi playlistnya satu context
    }
};

window.openClassroom = (targetVideoArr, contextPlaylist, title) => {
    document.getElementById('sub-course-view').classList.add('hidden');
    document.getElementById('classroom-view').classList.remove('hidden');
    document.getElementById('active-context-title').innerHTML = `<span>${title}</span>`;
    
    renderPlaylist(contextPlaylist); // Render semua video dalam folder yang sama
    window.playVideo(targetVideoArr[0].id);
    if(window.innerWidth < 1024) window.scrollTo({top:0, behavior:'smooth'});
};

window.goBack = () => {
    sfx.back();
    const lastState = historyStack.pop();
    
    if (!lastState || lastState.view === 'home') {
        renderHome();
    } else if (lastState.view === 'hybrid') {
        activeParent = lastState.data;
        renderHybridView(activeParent);
    }
};

window.goBackFromClassroom = () => {
    document.getElementById('youtube-player').innerHTML = ''; // Stop Video
    window.goBack(); // Gunakan logika stack yang sama
};

// --- PLAYER LOGIC ---
function renderPlaylist(modules) {
    const p = document.getElementById('playlist-container'); p.innerHTML = '';
    modules.forEach((m, i) => {
        const key = `done_${m.id}`;
        const done = localStorage.getItem(key) === 'true' ? 'checked' : '';
        const div = document.createElement('div'); div.className = 'video-item'; div.id = `vid-${m.id}`;
        div.innerHTML = `
            <div class="idx-number">${i+1}</div>
            <label class="check-container" onclick="event.stopPropagation()">
                <input type="checkbox" class="check-input" ${done} onchange="window.toggleDone('${key}')"><span class="checkmark"></span>
            </label>
            <div style="flex:1" onclick="window.playVideo('${m.id}')">
                <div class="v-item-title">${m.title}</div><div class="v-item-meta">${m.duration || '00:00'}</div>
            </div>
        `;
        p.appendChild(div);
    });
}

window.playVideo = (id) => {
    // Cari module di activeParent modules
    const mod = activeParent.modules.find(m => m.id === id);
    if(!mod) return;

    document.querySelectorAll('.video-item').forEach(e => e.classList.remove('active'));
    document.getElementById(`vid-${id}`)?.classList.add('active');
    document.getElementById('active-video-title').innerText = mod.title;
    
    let embed = mod.url;
    if(mod.url.includes('youtu')) {
        const match = mod.url.match(/(?:v=|youtu\.be\/|\/embed\/)([^&?]+)/);
        const vidId = match ? match[1] : '';
        embed = `<iframe src="https://www.youtube.com/embed/${vidId}?autoplay=1&theme=dark&rel=0" frameborder="0" allowfullscreen allow="autoplay"></iframe>`;
    }
    document.getElementById('youtube-player').innerHTML = embed;

    const noteKey = `notes_${mod.id}`;
    document.getElementById('user-notes').value = localStorage.getItem(noteKey) || '';
    document.getElementById('user-notes').dataset.key = noteKey;
};

window.toggleDone = (key) => { localStorage.setItem(key, !(localStorage.getItem(key)==='true')); saveData(); };
document.getElementById('user-notes').addEventListener('input', (e) => localStorage.setItem(e.target.dataset.key, e.target.value));

// --- 4. ADMIN & EDITING LOGIC (UPDATED FOR MIXED CONTENT & IMAGES) ---
window.requestOverride = () => {
    sfx.click();
    if (isAdminMode) {
        isAdminMode = false; document.body.classList.remove('admin-mode');
        document.getElementById('admin-btn').innerHTML = '<i class="ri-shield-keyhole-line"></i> OVERRIDE PROTOCOL';
        document.getElementById('mode-indicator').innerText = "LOCKED"; sfx.lock();
    } else {
        document.getElementById('pin-input').value = ''; document.getElementById('pin-modal').classList.add('open');
    }
};

window.submitPin = () => {
    if (document.getElementById('pin-input').value === ADMIN_PIN) {
        isAdminMode = true; document.body.classList.add('admin-mode'); 
        document.getElementById('admin-btn').innerHTML = '<i class="ri-lock-unlock-line"></i> LOCK SYSTEM';
        document.getElementById('mode-indicator').innerText = "OVERRIDE ACTIVE";
        window.closePinModal(); sfx.success();
    } else {
        document.querySelector('.pin-content').style.animation = 'shake 0.3s';
        setTimeout(() => document.querySelector('.pin-content').style.animation = '', 300);
        document.getElementById('pin-input').value = ''; sfx.back();
    }
};
window.closePinModal = () => document.getElementById('pin-modal').classList.remove('open');
window.addPin = (n) => { const i = document.getElementById('pin-input'); if(i.value.length<4){i.value+=n; if(i.value.length===4)setTimeout(window.submitPin,200);} sfx.click(); };
window.clearPin = () => { sfx.back(); document.getElementById('pin-input').value = ''; };

window.openModal = () => { 
    if(!isAdminMode) { alert("ACCESS DENIED."); return; }
    document.getElementById('modal-overlay').classList.add('open'); 
    
    // New Entry Reset
    if(!editingCourseId) {
        document.getElementById('modal-heading-text').innerText = "INITIALIZE NEW OPERATION";
        document.getElementById('new-title').value = '';
        document.getElementById('new-image').value = '';
        document.getElementById('new-desc').value = '';
        document.getElementById('sector-inputs-container').innerHTML=''; 
        // Default: Add one empty video row to start
        window.addVideoRow('sector-inputs-container'); 
    }
};

window.closeModal = () => { document.getElementById('modal-overlay').classList.remove('open'); editingCourseId = null; };

// ADD VIDEO ROW (Universal)
window.addVideoRow = (containerId, data = {}) => { 
    const d = document.createElement('div'); d.className='v-row';
    d.innerHTML = `
        <button class="btn-icon-only" style="width:30px;height:30px;background:#330000;border-color:#500;" onclick="this.parentElement.remove()"><i class="ri-delete-bin-line"></i></button>
        <div style="flex:1; display:flex; gap:5px; flex-direction:column;">
            <input class="v-title" placeholder="Video Title" value="${data.title||''}">
            <div style="display:flex; gap:5px;">
                <input class="v-url" style="flex:3" placeholder="YouTube URL" value="${data.url||''}">
                <input class="v-dur" style="flex:1" placeholder="MM:SS" value="${data.duration||''}">
            </div>
        </div>
    `;
    document.getElementById(containerId).appendChild(d); 
};

// ADD SECTOR BLOCK (Folder)
window.addSectorBlock = (pid, data = {}) => { 
    const unique = Date.now() + Math.random().toString(16).slice(2);
    const id = 's_' + unique; 
    
    const d = document.createElement('div'); d.className='sector-block';
    d.innerHTML = `
        <div class="sector-header-row">
            <div style="display:flex; gap:10px; width:100%;">
                <input class="sector-input sector-title-val" placeholder="FOLDER NAME (e.g. Week 1)" value="${data.title||''}" style="flex:1; font-size:1rem; font-weight:bold; color:var(--secondary);">
                <button class="btn-delete-sector" onclick="this.closest('.sector-block').remove()"><i class="ri-delete-bin-2-line"></i></button>
            </div>
            <input class="sector-img-val" placeholder="Folder Image URL (Optional)" value="${data.image||''}" style="width:100%; font-size:0.8rem; color:#888;">
        </div>
        
        <div class="sub-sector-list" id="list_${id}"></div>
        
        <div class="hybrid-btn-group">
            <button class="btn-add-sub" onclick="window.addSectorBlock('list_${id}')">+ Sub-Folder</button>
            <button class="btn-add-vid-small" onclick="window.addVideoRow('list_${id}')">+ Video</button>
        </div>
    `;
    document.getElementById(pid).appendChild(d); 
    
    // Recursive populate
    if(data.subCourses) data.subCourses.forEach(sub => window.addSectorBlock('list_'+id, sub));
    if(data.modules) data.modules.forEach(mod => window.addVideoRow('list_'+id, mod));
};


// --- SAVING DATA (RECURSIVE) ---
window.saveNewCourse = () => {
    const title = document.getElementById('new-title').value; 
    if(!title) { alert("Title Required"); return; }
    
    const courseId = editingCourseId || Date.now();
    
    const newC = { 
        id: courseId, 
        title: title, 
        image: document.getElementById('new-image').value, 
        description: document.getElementById('new-desc').value, 
        subCourses: [], 
        modules: [] 
    };

    const container = document.getElementById('sector-inputs-container');
    const result = parseContainer(container, courseId);
    
    newC.subCourses = result.subCourses;
    newC.modules = result.modules;

    if(editingCourseId) { 
        const idx = courses.findIndex(c=>c.id===editingCourseId); 
        if(idx!==-1) courses[idx]=newC; 
    } else {
        courses.push(newC);
    }
    
    saveData(); renderHome(); closeModal(); sfx.success();
};

function parseContainer(containerElement, parentId) {
    const subCourses = [];
    const modules = [];
    
    // Ambil direct children dari container ini
    // 1. Sector Blocks (Folders)
    const sectors = Array.from(containerElement.children).filter(el => el.classList.contains('sector-block'));
    sectors.forEach((sec, idx) => {
        const titleVal = sec.querySelector('.sector-title-val').value;
        const imgVal = sec.querySelector('.sector-img-val').value;
        const listContainer = sec.querySelector('.sub-sector-list');
        
        if(titleVal) {
            const myId = `sub_${parentId}_${idx}_${Date.now()}`; // Unique ID
            const childrenData = parseContainer(listContainer, myId);
            
            subCourses.push({
                id: myId,
                title: titleVal,
                image: imgVal,
                subCourses: childrenData.subCourses,
                modules: childrenData.modules
            });
        }
    });

    // 2. Video Rows (Direct Videos in this level)
    const vrows = Array.from(containerElement.children).filter(el => el.classList.contains('v-row'));
    vrows.forEach((row, idx) => {
        const vUrl = row.querySelector('.v-url').value;
        if(vUrl) {
            modules.push({
                id: `v_${parentId}_${idx}_${Date.now()}`,
                title: row.querySelector('.v-title').value || 'Untitled',
                url: vUrl,
                duration: row.querySelector('.v-dur').value
            });
        }
    });

    return { subCourses, modules };
}

window.editCourse = (id, e) => {
    e.stopPropagation(); 
    if(!isAdminMode) return; 
    
    editingCourseId = id;
    const c = courses.find(x => x.id === id);
    if(!c) return;

    document.getElementById('modal-overlay').classList.add('open');
    document.getElementById('modal-heading-text').innerText = "EDIT OPERATION: " + c.title;
    
    document.getElementById('new-title').value = c.title;
    document.getElementById('new-image').value = c.image;
    document.getElementById('new-desc').value = c.description;

    const cont = document.getElementById('sector-inputs-container');
    cont.innerHTML=''; 

    // Populate existing folders
    if(c.subCourses) c.subCourses.forEach(sub => window.addSectorBlock('sector-inputs-container', sub));
    // Populate existing videos at root
    if(c.modules) c.modules.forEach(mod => window.addVideoRow('sector-inputs-container', mod));
};

window.deleteCourse = (id,e) => { 
    e.stopPropagation(); 
    if(confirm("CONFIRM DELETION: This operation will be wiped.")) { 
        courses = courses.filter(c=>c.id!==id); 
        saveData(); renderHome(); sfx.click();
    } 
};

init();
