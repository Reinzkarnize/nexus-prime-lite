// --- NEXUS PRIME: OFFLINE SYSTEM V4.1 (FIXED RESTORE) ---

const AudioContext = window.AudioContext || window.webkitAudioContext;
let ctx;
const sfx = {
    beep: (f) => { if(!ctx){try{ctx=new AudioContext();}catch(e){return;}} if(ctx.state==='suspended')ctx.resume(); const o=ctx.createOscillator();const g=ctx.createGain();o.frequency.value=f;g.gain.value=0.1;o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+0.1); },
    click: () => sfx.beep(1200),
    back: () => sfx.beep(400),
    success: () => { sfx.beep(600); setTimeout(()=>sfx.beep(900), 100); },
    lock: () => sfx.beep(200)
};

let courses = [];
const defaultCourses = [
    { id: 101, title: "VALORANT: RADIANT PROTOCOL", image: "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=2070", description: "Pro-level strategies.", subCourses: [ { id: 's101_1', title: "SECTOR 1: MECHANICS", modules: [], subCourses: [ { id: 'sub_101_demo', title: "Aim Training", modules: [{id: 'v_demo_1', title: "Crosshair Placement", url: "https://www.youtube.com/watch?v=HiL6hbwj_qM", duration: "10:00"}] } ] } ] }
];

// --- 1. BACKUP & RESTORE SYSTEM (FIXED) ---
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
    alert("BACKUP SECURED. Save this file.");
};

window.importData = (input) => {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            
            // Validasi Data
            if (!data.courses) throw new Error("Invalid Format");
            
            // 1. Restore Checkbox & Notes
            for (const [key, val] of Object.entries(data.storage || {})) {
                localStorage.setItem(key, val);
            }
            
            // 2. Restore Course Structure
            courses = data.courses;
            saveData();
            
            // 3. UI Update (TANPA RELOAD PAGE untuk mencegah error)
            sfx.success();
            renderHome(); 
            
            // Reset View ke Home
            document.getElementById('home-view').classList.remove('hidden');
            document.getElementById('sub-course-view').classList.add('hidden');
            document.getElementById('classroom-view').classList.add('hidden');

            alert("SYSTEM RESTORED SUCCESSFULLY.");
            
        } catch (err) {
            console.error(err);
            sfx.back();
            alert("FAIL: Corrupt File or Invalid JSON.");
        }
    };
    reader.readAsText(file);
    input.value = ''; // Reset input agar bisa upload file yang sama
};

// --- 2. CORE APP LOGIC ---
let activeCourse = null;
let activeMainSector = null;
let activeSubCourse = null;
let modalMode = 'direct';
let editingCourseId = null;
const ADMIN_PIN = "1337"; 
let isAdminMode = false;

function init() {
    const stored = localStorage.getItem('nexusUltCoursesV3');
    courses = stored ? JSON.parse(stored) : JSON.parse(JSON.stringify(defaultCourses));
    renderHome();
}
function saveData() { localStorage.setItem('nexusUltCoursesV3', JSON.stringify(courses)); }

window.renderHome = () => {
    const c = document.getElementById('course-list-container'); c.innerHTML = '';
    document.getElementById('home-view').classList.remove('hidden');
    document.getElementById('sub-course-view').classList.add('hidden');
    document.getElementById('classroom-view').classList.add('hidden');

    courses.forEach(course => {
        const isFolder = course.subCourses && course.subCourses.length > 0;
        const div = document.createElement('div'); div.className = 'course-card';
        div.innerHTML = `
            <div class="delete-btn-pos">
                <button class="btn-delete-sector" onclick="window.deleteCourse(${course.id}, event)"><i class="ri-delete-bin-5-line"></i></button>
                <button class="btn-delete-sector" style="color:var(--secondary); border-color:var(--secondary);" onclick="window.editCourse(${course.id}, event)"><i class="ri-pencil-line"></i></button>
            </div>
            <div class="course-img-wrapper"><img src="${course.image}" class="course-img" onerror="this.src='https://via.placeholder.com/300'"><div class="badge">${isFolder?'OP':'UNIT'}</div></div>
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
    sfx.click(); activeCourse = courses.find(c => c.id === id);
    if(activeCourse.subCourses && activeCourse.subCourses.length > 0) renderSubView(activeCourse);
    else { activeSubCourse = null; window.openClassroom(activeCourse.modules, activeCourse.title); }
};

function renderSubView(parent) {
    document.getElementById('home-view').classList.add('hidden');
    document.getElementById('sub-course-view').classList.remove('hidden');
    document.getElementById('parent-course-title').innerText = parent.title;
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
        activeMainSector = sub; renderDeepSectorView(sub);
    } else {
        activeSubCourse = sub; window.openClassroom(sub.modules, activeCourse.title + " // " + sub.title);
    }
};

function renderDeepSectorView(parent) {
    const c = document.getElementById('sub-course-container'); c.innerHTML = '';
    document.querySelector('#sub-course-view .btn-outline').setAttribute('onclick', 'window.backToMainSectors()');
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
    const sub = activeMainSector.subCourses.find(s => s.id === id);
    activeSubCourse = sub; window.openClassroom(sub.modules, activeMainSector.title + " // " + sub.title);
};

window.openClassroom = (modules, title) => {
    sfx.click();
    document.getElementById('sub-course-view').classList.add('hidden');
    document.getElementById('home-view').classList.add('hidden');
    document.getElementById('classroom-view').classList.remove('hidden');
    document.getElementById('active-context-title').innerText = title;
    if(window.innerWidth < 1024) window.scrollTo({top:0, behavior:'smooth'});
    renderPlaylist(modules);
    if(modules.length > 0) window.playVideo(modules[0].id);
};

function renderPlaylist(modules) {
    const p = document.getElementById('playlist-container'); p.innerHTML = '';
    modules.forEach((m, i) => {
        const key = `done_${activeCourse.id}_${m.id}`;
        const done = localStorage.getItem(key) === 'true' ? 'checked' : '';
        const div = document.createElement('div'); div.className = 'video-item'; div.id = `vid-${m.id}`;
        div.innerHTML = `
            <div class="idx-number">${i+1}</div>
            <label class="check-container" onclick="event.stopPropagation()">
                <input type="checkbox" class="check-input" ${done} onchange="window.toggleDone('${key}')"><span class="checkmark"></span>
            </label>
            <div style="flex:1" onclick="window.playVideo('${m.id}')">
                <div class="v-item-title">${m.title}</div><div class="v-item-meta">${m.duration}</div>
            </div>
        `;
        p.appendChild(div);
    });
}

window.playVideo = (id) => {
    const mods = activeSubCourse ? activeSubCourse.modules : activeCourse.modules;
    const mod = mods.find(m => m.id === id);
    document.querySelectorAll('.video-item').forEach(e => e.classList.remove('active'));
    document.getElementById(`vid-${id}`)?.classList.add('active');
    document.getElementById('active-video-title').innerText = mod.title;
    
    let embed = mod.url;
    if(mod.url.includes('youtu')) {
        const vidId = mod.url.match(/(?:v=|youtu\.be\/|\/embed\/)([^&?]+)/)[1];
        embed = `<iframe src="https://www.youtube.com/embed/${vidId}?autoplay=1&theme=dark&rel=0" frameborder="0" allowfullscreen allow="autoplay"></iframe>`;
    }
    document.getElementById('youtube-player').innerHTML = embed;

    const noteKey = `notes_v_${mod.id}`;
    document.getElementById('user-notes').value = localStorage.getItem(noteKey) || '';
    document.getElementById('user-notes').dataset.key = noteKey;
};

window.toggleDone = (key) => { localStorage.setItem(key, !(localStorage.getItem(key)==='true')); saveData(); };
document.getElementById('user-notes').addEventListener('input', (e) => localStorage.setItem(e.target.dataset.key, e.target.value));

window.goBackToHome = () => { sfx.back(); renderHome(); };
window.backToMainSectors = () => { sfx.back(); renderSubView(activeCourse); };
window.goBackFromClassroom = () => { sfx.back(); document.getElementById('youtube-player').innerHTML = ''; if(activeMainSector) renderDeepSectorView(activeMainSector); else if(activeSubCourse) renderSubView(activeCourse); else renderHome(); };

// --- 3. ADMIN & SECURITY LOGIC ---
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

// --- 4. FORM LOGIC ---
window.openModal = () => { if(!isAdminMode)return; document.getElementById('modal-overlay').classList.add('open'); window.setMode('direct'); document.getElementById('video-inputs-container').innerHTML=''; window.addVideoRow('video-inputs-container'); };
window.closeModal = () => document.getElementById('modal-overlay').classList.remove('open');
window.setMode = (m) => { modalMode=m; if(m==='direct'){document.getElementById('form-direct-area').classList.remove('hidden');document.getElementById('form-sector-area').classList.add('hidden');}else{document.getElementById('form-direct-area').classList.add('hidden');document.getElementById('form-sector-area').classList.remove('hidden');} };

window.addVideoRow = (id) => { const d=document.createElement('div');d.className='v-row';d.innerHTML=`<input class="v-title" placeholder="Title"><input class="v-url" placeholder="URL"><input class="v-dur" placeholder="Time"><button class="btn-icon-only" style="width:30px;height:30px;" onclick="this.parentElement.remove()"><i class="ri-close-line"></i></button>`;document.getElementById(id).appendChild(d); };
window.addSectorBlock = () => { const id='s'+Date.now(); const d=document.createElement('div');d.className='sector-block';d.innerHTML=`<div class="sector-header-row"><input class="sector-input sector-title-val" placeholder="SECTOR NAME"><button class="btn-delete-sector" onclick="this.closest('.sector-block').remove()"><i class="ri-delete-bin-2-line"></i></button></div><div class="sub-sector-list" id="list_${id}"></div><button class="btn-add-sub" onclick="window.addSubBlock('list_${id}')">+ Sub</button>`;document.getElementById('sector-inputs-container').appendChild(d); window.addSubBlock('list_'+id); };
window.addSubBlock = (pid) => { const id='sub'+Date.now(); const d=document.createElement('div');d.className='sub-sector-block';d.innerHTML=`<div class="sub-sector-header"><input class="sector-input sub-sector-title-val" placeholder="UNIT NAME"><button class="btn-icon-only" style="width:30px;height:30px;" onclick="this.closest('.sub-sector-block').remove()"><i class="ri-close-line"></i></button></div><div id="vlist_${id}"></div><button class="btn-add-vid-small" onclick="window.addVideoRow('vlist_${id}')">+ Video</button>`;document.getElementById(pid).appendChild(d); window.addVideoRow('vlist_'+id); };

window.saveNewCourse = () => {
    const title = document.getElementById('new-title').value; if(!title)return;
    const newC = { id: editingCourseId || Date.now(), title: title, image: document.getElementById('new-image').value, description: document.getElementById('new-desc').value, subCourses: [], modules: [] };
    if(modalMode === 'direct') {
        document.querySelectorAll('#video-inputs-container .v-row').forEach((r,i) => {
            newC.modules.push({id:`v_${newC.id}_${i}`, title:r.querySelector('.v-title').value, url:r.querySelector('.v-url').value, duration:r.querySelector('.v-dur').value});
        });
    } else {
        document.querySelectorAll('.sector-block').forEach((sec, si) => {
            const secObj = { id:`s_${newC.id}_${si}`, title:sec.querySelector('.sector-title-val').value, subCourses: [] };
            sec.querySelectorAll('.sub-sector-block').forEach((sub, subi) => {
                const subObj = { id:`sub_${newC.id}_${si}_${subi}`, title:sub.querySelector('.sub-sector-title-val').value, modules: [] };
                sub.querySelectorAll('.v-row').forEach((r, vi) => {
                    subObj.modules.push({id:`v_${newC.id}_${si}_${subi}_${vi}`, title:r.querySelector('.v-title').value, url:r.querySelector('.v-url').value, duration:r.querySelector('.v-dur').value});
                });
                secObj.subCourses.push(subObj);
            });
            newC.subCourses.push(secObj);
        });
    }
    if(editingCourseId) { const idx = courses.findIndex(c=>c.id===editingCourseId); if(idx!==-1) courses[idx]=newC; } else courses.push(newC);
    editingCourseId=null; saveData(); renderHome(); closeModal();
};

window.editCourse = (id, e) => {
    e.stopPropagation(); if(!isAdminMode)return; editingCourseId=id;
    window.openModal(); alert("Edit Mode: Overwrite course details to save.");
};
window.deleteCourse = (id,e) => { e.stopPropagation(); if(confirm("Delete?")) { courses=courses.filter(c=>c.id!==id); saveData(); renderHome(); } };

init();