// --- NEXUS PRIME: OFFLINE SYSTEM V5.0 (STABLE) ---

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
        g.gain.value = 0.05; // Volume lebih kecil agar tidak kaget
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

// Pastikan AudioContext jalan saat interaksi pertama user
document.addEventListener('click', () => sfx.init(), { once: true });

let courses = [];
const defaultCourses = [
    { 
        id: 101, 
        title: "VALORANT: RADIANT PROTOCOL", 
        image: "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=2070", 
        description: "Tactical FPS fundamentals and advanced strategies.", 
        subCourses: [ 
            { 
                id: 's101_1', 
                title: "MODULE 1: MECHANICS", 
                modules: [], 
                subCourses: [ 
                    { 
                        id: 'sub_101_demo', 
                        title: "Aim & Crosshair", 
                        modules: [{id: 'v_demo_1', title: "Crosshair Placement Guide", url: "https://www.youtube.com/watch?v=HiL6hbwj_qM", duration: "10:00"}] 
                    } 
                ] 
            } 
        ] 
    }
];

// --- 1. STATE MANAGEMENT ---
// Variabel ini melacak posisi user untuk fungsi "Return" yang akurat
let currentLevel = 'home'; // 'home', 'sector', 'deep-sector', 'classroom'
let activeCourse = null;
let activeMainSector = null; // Untuk Folder Level 2
let activeSubCourse = null; // Untuk Folder Level 3 (Isi Video)

// --- 2. BACKUP & RESTORE SYSTEM ---
window.exportData = () => {
    sfx.click();
    const backup = { courses: courses, storage: {} };
    for (let i = 0; i < localStorage.length; i++){
        const k = localStorage.key(i);
        if(k.startsWith('done_') || k.startsWith('notes_')) backup.storage[k] = localStorage.getItem(k);
    }
    const dataStr = JSON.stringify(backup);
    const link = document.createElement('a');
    link.setAttribute('href', 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr));
    link.setAttribute('download', 'nexus_backup_'+ new Date().toISOString().slice(0,10) +'.json');
    link.click();
    alert("BACKUP SECURED. Save this file safe.");
};

window.importData = (input) => {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if (!data.courses) throw new Error("Invalid Format");
            
            // Restore Storage
            for (const [key, val] of Object.entries(data.storage || {})) {
                localStorage.setItem(key, val);
            }
            
            courses = data.courses;
            saveData();
            sfx.success();
            renderHome(); 
            alert("SYSTEM RESTORED SUCCESSFULLY.");
        } catch (err) {
            console.error(err);
            sfx.back();
            alert("FAIL: Corrupt File.");
        }
    };
    reader.readAsText(file);
    input.value = '';
};

// --- 3. CORE APP LOGIC ---
let editingCourseId = null;
let modalMode = 'direct';
const ADMIN_PIN = "1337"; 
let isAdminMode = false;

function init() {
    const stored = localStorage.getItem('nexusUltCoursesV5');
    courses = stored ? JSON.parse(stored) : JSON.parse(JSON.stringify(defaultCourses));
    renderHome();
}
function saveData() { localStorage.setItem('nexusUltCoursesV5', JSON.stringify(courses)); }

// --- NAVIGATION & RENDERING ---

window.renderHome = () => {
    currentLevel = 'home';
    activeCourse = null; activeMainSector = null; activeSubCourse = null;
    
    document.getElementById('home-view').classList.remove('hidden');
    document.getElementById('sub-course-view').classList.add('hidden');
    document.getElementById('classroom-view').classList.add('hidden');

    const c = document.getElementById('course-list-container'); c.innerHTML = '';
    courses.forEach(course => {
        const isFolder = course.subCourses && course.subCourses.length > 0;
        const div = document.createElement('div'); div.className = 'course-card';
        div.innerHTML = `
            <div class="delete-btn-pos">
                <button class="btn-delete-sector" onclick="window.deleteCourse(${course.id}, event)"><i class="ri-delete-bin-5-line"></i></button>
                <button class="btn-delete-sector" style="color:var(--secondary); border-color:var(--secondary); background:rgba(0,247,255,0.1);" onclick="window.editCourse(${course.id}, event)"><i class="ri-pencil-line"></i></button>
            </div>
            <div class="course-img-wrapper"><img src="${course.image}" class="course-img" onerror="this.src='https://via.placeholder.com/300'"><div class="badge">${isFolder?'OP-FOLDER':'UNIT'}</div></div>
            <div class="course-info">
                <div class="course-title">${course.title}</div>
                <div class="course-desc">${course.description}</div>
                <button class="btn full-width" onclick="window.clickMainCourse(${course.id})">ACCESS</button>
            </div>
        `;
        c.appendChild(div);
    });
};

window.clickMainCourse = (id) => {
    sfx.click();
    activeCourse = courses.find(c => c.id === id);
    if(activeCourse.subCourses && activeCourse.subCourses.length > 0) {
        renderSubView(activeCourse);
    } else {
        activeSubCourse = null; // Direct module list
        window.openClassroom(activeCourse.modules, activeCourse.title);
    }
};

function renderSubView(parent) {
    currentLevel = 'sector';
    document.getElementById('home-view').classList.add('hidden');
    document.getElementById('sub-course-view').classList.remove('hidden');
    document.getElementById('classroom-view').classList.add('hidden');
    
    document.getElementById('parent-course-title').innerText = parent.title;
    document.getElementById('btn-back-nav').setAttribute('onclick', 'window.goBackToHome()'); // Back to Home

    const c = document.getElementById('sub-course-container'); c.innerHTML = '';
    parent.subCourses.forEach(sub => {
        const div = document.createElement('div'); div.className = 'course-card';
        div.innerHTML = `
            <div class="course-img-wrapper"><img src="${sub.image||parent.image}" class="course-img" onerror="this.src='https://via.placeholder.com/300'"></div>
            <div class="course-info"><div class="course-title">${sub.title}</div>
            <button class="btn full-width" onclick="window.clickSub('${sub.id}')">INITIATE</button></div>
        `;
        c.appendChild(div);
    });
}

window.clickSub = (id) => {
    sfx.click();
    const sub = activeCourse.subCourses.find(s => s.id === id);
    
    if(sub.subCourses && sub.subCourses.length > 0) {
        // Ini adalah folder Level 2 (Sector) yang punya anak lagi
        activeMainSector = sub;
        renderDeepSectorView(sub);
    } else {
        // Ini adalah folder Level 2 yang langsung punya video
        activeSubCourse = sub;
        activeMainSector = null; // Pastikan null agar tombol return benar
        window.openClassroom(sub.modules, activeCourse.title + " // " + sub.title);
    }
};

function renderDeepSectorView(parent) {
    currentLevel = 'deep-sector';
    const c = document.getElementById('sub-course-container'); c.innerHTML = '';
    
    // Update tombol back agar kembali ke Level 1 (renderSubView)
    document.getElementById('btn-back-nav').setAttribute('onclick', 'window.backToMainSectors()');
    document.getElementById('parent-course-title').innerText = parent.title;

    parent.subCourses.forEach(sub => {
        const div = document.createElement('div'); div.className = 'course-card';
        div.innerHTML = `
            <div class="course-img-wrapper"><img src="${sub.image||activeCourse.image}" class="course-img" onerror="this.src='https://via.placeholder.com/300'"></div>
            <div class="course-info"><div class="course-title">${sub.title}</div>
            <button class="btn full-width" onclick="window.clickDeep('${sub.id}')">PLAY</button></div>
        `;
        c.appendChild(div);
    });
}

window.clickDeep = (id) => {
    // Masuk ke Video dari Deep Sector
    const sub = activeMainSector.subCourses.find(s => s.id === id);
    activeSubCourse = sub; 
    window.openClassroom(sub.modules, activeMainSector.title + " // " + sub.title);
};

window.openClassroom = (modules, title) => {
    sfx.click();
    currentLevel = 'classroom';
    document.getElementById('sub-course-view').classList.add('hidden');
    document.getElementById('home-view').classList.add('hidden');
    document.getElementById('classroom-view').classList.remove('hidden');
    
    document.getElementById('active-context-title').innerHTML = `<span>${title}</span>`;
    
    renderPlaylist(modules);
    if(modules.length > 0) window.playVideo(modules[0].id);
    else document.getElementById('youtube-player').innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#555;">NO DATA</div>';
    
    if(window.innerWidth < 1024) window.scrollTo({top:0, behavior:'smooth'});
};

// --- LOGIKA TOMBOL RETURN (FIXED) ---
window.goBackFromClassroom = () => {
    sfx.back();
    document.getElementById('youtube-player').innerHTML = ''; // Stop Video
    document.getElementById('classroom-view').classList.add('hidden');

    // Cek Hierarchy
    if (activeMainSector) {
        // User berasal dari Deep Sector (Level 3), kembali ke Level 2
        document.getElementById('sub-course-view').classList.remove('hidden');
        renderDeepSectorView(activeMainSector);
    } else if (activeCourse && activeCourse.subCourses && activeCourse.subCourses.length > 0) {
        // User berasal dari Sub Course (Level 2), kembali ke Level 1
        document.getElementById('sub-course-view').classList.remove('hidden');
        renderSubView(activeCourse);
    } else {
        // User berasal dari Direct Course (Level 1), kembali ke Home
        renderHome();
    }
};

window.goBackToHome = () => { sfx.back(); renderHome(); };
window.backToMainSectors = () => { sfx.back(); renderSubView(activeCourse); };

// --- PLAYER LOGIC ---
function renderPlaylist(modules) {
    const p = document.getElementById('playlist-container'); p.innerHTML = '';
    modules.forEach((m, i) => {
        // Gunakan ID unik yang konsisten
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
    // Cari module di list aktif
    let mods = [];
    if(activeSubCourse) mods = activeSubCourse.modules;
    else if(activeCourse) mods = activeCourse.modules;
    
    const mod = mods.find(m => m.id === id);
    if(!mod) return;

    document.querySelectorAll('.video-item').forEach(e => e.classList.remove('active'));
    document.getElementById(`vid-${id}`)?.classList.add('active');
    document.getElementById('active-video-title').innerText = mod.title;
    
    let embed = mod.url;
    // Basic Youtube Parser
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

// --- 4. ADMIN & FORM LOGIC ---
window.requestOverride = () => {
    sfx.click();
    if (isAdminMode) {
        isAdminMode = false;
        document.body.classList.remove('admin-mode');
        document.getElementById('admin-btn').innerHTML = '<i class="ri-shield-keyhole-line"></i> OVERRIDE PROTOCOL';
        document.getElementById('mode-indicator').innerText = "LOCKED";
        sfx.lock();
    } else {
        document.getElementById('pin-input').value = '';
        document.getElementById('pin-modal').classList.add('open');
    }
};

window.submitPin = () => {
    if (document.getElementById('pin-input').value === ADMIN_PIN) {
        isAdminMode = true;
        document.body.classList.add('admin-mode'); 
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
window.addPin = (n) => { 
    const i = document.getElementById('pin-input'); 
    if(i.value.length < 4) { i.value += n; if(i.value.length === 4) setTimeout(window.submitPin, 200); }
    sfx.click();
};
window.clearPin = () => { sfx.back(); document.getElementById('pin-input').value = ''; };

// --- NEW COURSE FORM LOGIC ---
window.openModal = () => { 
    if(!isAdminMode) { alert("ACCESS DENIED. Override Protocol Required."); return; }
    document.getElementById('modal-overlay').classList.add('open'); 
    
    // Reset Form for New Entry
    if(!editingCourseId) {
        document.getElementById('modal-heading-text').innerText = "INITIALIZE NEW OPERATION";
        document.getElementById('new-title').value = '';
        document.getElementById('new-image').value = '';
        document.getElementById('new-desc').value = '';
        window.setMode('direct'); 
        document.getElementById('video-inputs-container').innerHTML=''; 
        document.getElementById('sector-inputs-container').innerHTML=''; 
        window.addVideoRow('video-inputs-container');
    }
};

window.closeModal = () => {
    document.getElementById('modal-overlay').classList.remove('open');
    editingCourseId = null; // Clear edit state
};

window.setMode = (m) => { 
    modalMode = m; 
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    if(m==='direct'){
        document.getElementById('btn-mode-direct').classList.add('active');
        document.getElementById('form-direct-area').classList.remove('hidden');
        document.getElementById('form-sector-area').classList.add('hidden');
    }else{
        document.getElementById('btn-mode-sector').classList.add('active');
        document.getElementById('form-direct-area').classList.add('hidden');
        document.getElementById('form-sector-area').classList.remove('hidden');
    } 
};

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

window.addSectorBlock = (data = {}) => { 
    const unique = Date.now() + Math.random().toString(16).slice(2);
    const id = 's_' + unique; 
    const d = document.createElement('div'); d.className='sector-block';
    d.innerHTML = `
        <div class="sector-header-row">
            <input class="sector-input sector-title-val" placeholder="SECTOR NAME (e.g. Week 1)" value="${data.title||''}" style="flex:1; font-size:1rem;">
            <button class="btn-delete-sector" onclick="this.closest('.sector-block').remove()"><i class="ri-delete-bin-2-line"></i></button>
        </div>
        <div class="sub-sector-list" id="list_${id}"></div>
        <button class="btn-add-sub" onclick="window.addSubBlock('list_${id}')">+ Add Unit / Topic</button>
    `;
    document.getElementById('sector-inputs-container').appendChild(d); 
    
    if(data.subCourses) {
        data.subCourses.forEach(sub => window.addSubBlock('list_'+id, sub));
    } else {
        window.addSubBlock('list_'+id); 
    }
};

window.addSubBlock = (pid, data = {}) => { 
    const unique = Date.now() + Math.random().toString(16).slice(2);
    const id = 'sub_' + unique; 
    const d = document.createElement('div'); d.className='sub-sector-block';
    d.innerHTML = `
        <div class="sub-sector-header">
            <input class="sector-input sub-sector-title-val" placeholder="UNIT NAME" value="${data.title||''}" style="flex:1; background:#000;">
            <button class="btn-icon-only" style="width:28px;height:28px;" onclick="this.closest('.sub-sector-block').remove()"><i class="ri-close-line"></i></button>
        </div>
        <div id="vlist_${id}"></div>
        <button class="btn-add-vid-small" onclick="window.addVideoRow('vlist_${id}')">+ Video Resource</button>
    `;
    document.getElementById(pid).appendChild(d); 
    
    if(data.modules) {
        data.modules.forEach(m => window.addVideoRow('vlist_'+id, m));
    } else {
        window.addVideoRow('vlist_'+id);
    }
};

// --- SAVE LOGIC ---
window.saveNewCourse = () => {
    const title = document.getElementById('new-title').value; 
    if(!title) { alert("Operation Title Required"); return; }
    
    // Gunakan ID lama jika edit, atau buat baru
    const courseId = editingCourseId || Date.now();
    
    const newC = { 
        id: courseId, 
        title: title, 
        image: document.getElementById('new-image').value, 
        description: document.getElementById('new-desc').value, 
        subCourses: [], 
        modules: [] 
    };

    if(modalMode === 'direct') {
        document.querySelectorAll('#video-inputs-container .v-row').forEach((r,i) => {
            const vUrl = r.querySelector('.v-url').value;
            if(vUrl) {
                // Generate ID unik gabungan courseID + index agar progress tersimpan
                newC.modules.push({
                    id:`v_${courseId}_dir_${i}`, 
                    title:r.querySelector('.v-title').value || 'Untitled', 
                    url:vUrl, 
                    duration:r.querySelector('.v-dur').value
                });
            }
        });
    } else {
        document.querySelectorAll('.sector-block').forEach((sec, si) => {
            const secTitle = sec.querySelector('.sector-title-val').value;
            if(secTitle) {
                const secObj = { id:`s_${courseId}_${si}`, title:secTitle, subCourses: [] };
                
                sec.querySelectorAll('.sub-sector-block').forEach((sub, subi) => {
                    const subTitle = sub.querySelector('.sub-sector-title-val').value;
                    const subObj = { id:`sub_${courseId}_${si}_${subi}`, title:subTitle, modules: [] };
                    
                    sub.querySelectorAll('.v-row').forEach((r, vi) => {
                        const vUrl = r.querySelector('.v-url').value;
                        if(vUrl) {
                            subObj.modules.push({
                                id:`v_${courseId}_${si}_${subi}_${vi}`, 
                                title:r.querySelector('.v-title').value || 'Untitled', 
                                url:vUrl, 
                                duration:r.querySelector('.v-dur').value
                            });
                        }
                    });
                    secObj.subCourses.push(subObj);
                });
                newC.subCourses.push(secObj);
            }
        });
    }

    if(editingCourseId) { 
        const idx = courses.findIndex(c=>c.id===editingCourseId); 
        if(idx!==-1) courses[idx]=newC; 
    } else {
        courses.push(newC);
    }
    
    saveData(); 
    renderHome(); 
    closeModal();
    sfx.success();
};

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

    document.getElementById('video-inputs-container').innerHTML=''; 
    document.getElementById('sector-inputs-container').innerHTML=''; 

    if(c.subCourses && c.subCourses.length > 0) {
        window.setMode('sector');
        c.subCourses.forEach(sec => window.addSectorBlock(sec));
    } else {
        window.setMode('direct');
        if(c.modules.length > 0) c.modules.forEach(m => window.addVideoRow('video-inputs-container', m));
        else window.addVideoRow('video-inputs-container');
    }
};

window.deleteCourse = (id,e) => { 
    e.stopPropagation(); 
    if(confirm("CONFIRM DELETION: This operation will be wiped from memory.")) { 
        courses = courses.filter(c=>c.id!==id); 
        saveData(); renderHome(); sfx.click();
    } 
};

init();
