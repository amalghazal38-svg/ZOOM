const DEFAULT_SILHOUETTE_SVG = `<svg xmlns="http://w3.org" viewBox="0 0 200 200"><rect width="200" height="200" fill="#cbd5e1"/><circle cx="100" cy="76" r="36" fill="#ffffff"/><path d="M35 185c0-38 29-62 65-62s65 24 65 62" fill="#ffffff"/></svg>`;
const DEFAULT_SILHOUETTE_DATA_URL = 'data:image/svg+xml;base64,' + btoa(DEFAULT_SILHOUETTE_SVG);

let savedAccounts = JSON.parse(localStorage.getItem('zwp_accounts_db') || '[]');
let currentUser = JSON.parse(localStorage.getItem('zwp_active_user') || 'null');
let pendingProvider = 'Google';
let pendingEmail = '';
let pendingPhotoDataUrl = '';
let isPersonalLinkMode = false;
let currentRoomId = '';
let isHost = false;
let api = null;

function hideSplashScreen() {
    const splash = document.getElementById('splash-screen');
    if (!splash || splash.style.display === 'none') return;
    splash.style.opacity = '0';
    setTimeout(() => {
        splash.style.display = 'none';
        if (currentUser && currentUser.name) {
            enterMainApp();
        }
    }, 300);
}

setTimeout(hideSplashScreen, 1000);

function showPage(id) {
    ['welcome-screen', 'signin-screen', 'signup-screen', 'join-screen', 'app-shell', 'meeting-screen'].forEach(p => {
        document.getElementById(p).style.display = 'none';
    });
    document.getElementById(id).style.display = 'flex';
    if (id === 'join-screen' && currentUser) {
        document.getElementById('join-display-name').value = currentUser.name;
    }
}

function toggleReadyBtn(inputId, btnId) {
    const val = document.getElementById(inputId).value.trim();
    const btn = document.getElementById(btnId);
    if (val.length > 0) btn.classList.add('ready');
    else btn.classList.remove('ready');
}

function submitDirectEmail() {
    const emailVal = document.getElementById('signin-input').value.trim();
    if (!emailVal) return;
    const existing = savedAccounts.find(acc => acc.email.toLowerCase() === emailVal.toLowerCase());
    if (existing) {
        loginWithAccount(existing);
    } else {
        pendingProvider = 'Email';
        pendingEmail = emailVal;
        openOnboardingModal('');
    }
}

function proceedFromSignUpAge() {
    const year = parseInt(document.getElementById('birth-year-input').value.trim());
    if (!year || year < 1920 || year > 2026) return;
    const calculatedAge = new Date().getFullYear() - year;
    pendingProvider = 'Sign up';
    pendingEmail = 'user_' + Date.now() + '@account.com';
    openOnboardingModal(calculatedAge);
}

function openSocialAccountPicker(provider) {
    pendingProvider = provider;
    document.getElementById('picker-provider-title').innerText = 'Continue with ' + provider;
    const listDiv = document.getElementById('saved-accounts-list');
    listDiv.innerHTML = '';

    if (savedAccounts.length > 0) {
        savedAccounts.forEach((acc, index) => {
            const item = document.createElement('div');
            item.className = 'saved-acc-item';
            const avatarSrc = acc.avatar || DEFAULT_SILHOUETTE_DATA_URL;
            item.innerHTML = `
                <div class="avatar-circle"><img src="${avatarSrc}"></div>
                <div style="flex:1;">
                    <div style="font-weight:700; font-size:14px; color:#111827;">${acc.name}</div>
                    <div style="font-size:12px; color:#64748b;">${acc.email} (${acc.provider})</div>
                </div>
            `;
            item.onclick = () => {
                closeSocialPicker();
                loginWithAccount(savedAccounts[index]);
            };
            listDiv.appendChild(item);
        });
    }

    document.getElementById('new-social-email').value = '';
    document.getElementById('social-picker-modal').style.display = 'flex';
}

function closeSocialPicker() {
    document.getElementById('social-picker-modal').style.display = 'none';
}

function startNewUserOnboarding() {
    const emailInput = document.getElementById('new-social-email').value.trim();
    if (!emailInput) {
        alert('من فضلك أدخل البريد الإلكتروني أولاً');
        return;
    }
    closeSocialPicker();
    const existing = savedAccounts.find(acc => acc.email.toLowerCase() === emailInput.toLowerCase());
    if (existing) {
        loginWithAccount(existing);
    } else {
        pendingEmail = emailInput;
        openOnboardingModal('');
    }
}

function openOnboardingModal(prefilledAge) {
    pendingPhotoDataUrl = '';
    document.getElementById('onboarding-avatar-preview').innerHTML = DEFAULT_SILHOUETTE_SVG;
    document.getElementById('onboarding-name').value = '';
    document.getElementById('onboarding-age').value = prefilledAge || '';
    document.getElementById('onboarding-modal').style.display = 'flex';
}

function handleOnboardingPhoto(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        pendingPhotoDataUrl = e.target.result;
        document.getElementById('onboarding-avatar-preview').innerHTML = `<img src="${pendingPhotoDataUrl}">`;
    };
    reader.readAsDataURL(file);
}

function finishOnboarding() {
    const nameVal = document.getElementById('onboarding-name').value.trim();
    const ageVal = document.getElementById('onboarding-age').value.trim();
    if (!nameVal) { alert('من فضلك أدخل الاسم الكامل'); return; }
    if (!ageVal) { alert('من فضلك أدخل العمر'); return; }

    const newAccount = {
        id: 'acc_' + Date.now(),
        name: nameVal,
        age: ageVal,
        email: pendingEmail || (nameVal + '@account.com'),
        provider: pendingProvider,
        avatar: pendingPhotoDataUrl
    };

    savedAccounts.push(newAccount);
    localStorage.setItem('zwp_accounts_db', JSON.stringify(savedAccounts));
    document.getElementById('onboarding-modal').style.display = 'none';
    loginWithAccount(newAccount);
}

function loginWithAccount(accountObj) {
    currentUser = accountObj;
    localStorage.setItem('zwp_active_user', JSON.stringify(currentUser));
    enterMainApp();
}

function enterMainApp() {
    showPage('app-shell');
    updateUserAvatarsUI();
}

function updateUserAvatarsUI() {
    if (!currentUser) return;
    const avatarHtml = currentUser.avatar ? `<img src="${currentUser.avatar}">` : DEFAULT_SILHOUETTE_SVG;
    document.getElementById('header-avatar').innerHTML = avatarHtml;
    document.getElementById('profile-preview').innerHTML = avatarHtml;
    document.getElementById('edit-profile-name').value = currentUser.name;
    document.getElementById('edit-profile-age').value = currentUser.age || '';
}

function openProfileModal() {
    updateUserAvatarsUI();
    document.getElementById('profile-modal').style.display = 'flex';
}

function handleAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        currentUser.avatar = e.target.result;
        updateUserAvatarsUI();
    };
    reader.readAsDataURL(file);
}

function resetToDefaultSilhouette() {
    currentUser.avatar = '';
    updateUserAvatarsUI();
}

function saveProfileChanges() {
    const newName = document.getElementById('edit-profile-name').value.trim();
    const newAge = document.getElementById('edit-profile-age').value.trim();
    if (newName) currentUser.name = newName;
    if (newAge) currentUser.age = newAge;

    const idx = savedAccounts.findIndex(a => a.id === currentUser.id);
    if (idx !== -1) {
        savedAccounts[idx] = currentUser;
        localStorage.setItem('zwp_accounts_db', JSON.stringify(savedAccounts));
    }
    localStorage.setItem('zwp_active_user', JSON.stringify(currentUser));
    updateUserAvatarsUI();
    document.getElementById('profile-modal').style.display = 'none';
}

function logoutAccount() {
    localStorage.removeItem('zwp_active_user');
    currentUser = null;
    document.getElementById('profile-modal').style.display = 'none';
    showPage('welcome-screen');
}

function switchMainTab(tab) {
    ['home', 'chat', 'more'].forEach(t => {
        document.getElementById('tab-' + t).style.display = 'none';
        document.getElementById('nav-' + t).classList.remove('active');
    });
    document.getElementById('tab-' + tab).style.display = 'block';
    document.getElementById('nav-' + tab).classList.add('active');
    document.getElementById('header-page-name').innerText = tab.charAt(0).toUpperCase() + tab.slice(1);
    document.getElementById('chat-fab').style.display = (tab === 'chat') ? 'flex' : 'none';
}

function switchJoinMode() {
    isPersonalLinkMode = !isPersonalLinkMode;
    const input = document.getElementById('join-room-input');
    const linkBtn = document.getElementById('toggle-link-mode');
    if (isPersonalLinkMode) {
        input.placeholder = 'Personal Link Name';
        linkBtn.innerText = 'Join with Meeting ID';
    } else {
        input.placeholder = 'Meeting ID';
        linkBtn.innerText = 'Join with a personal link name';
    }
}

function executeJoinFromPage() {
    const room = document.getElementById('join-room-input').value.trim();
    if (!room) return;
    const userName = document.getElementById('join-display-name').value.trim() || 'مشارك';
    if (!currentUser) currentUser = { name: userName, avatar: '' };
    isHost = false;
    launchMeetingRoom(room, userName);
}

function startInstantMeeting(autoShare = false, autoWhiteboard = false) {
    isHost = true;
    const randomId = 'Meet-' + Math.floor(100000 + Math.random() * 900000);
    launchMeetingRoom(randomId, currentUser.name, autoShare, autoWhiteboard);
}

function scheduleNewEvent() {
    const title = prompt('اكتب عنوان الاجتماع لجدولته اليوم:');
    if (title) {
        document.getElementById('today-events').innerHTML = `<div style="background:#eef2ff; color:#0B5CFF; padding:10px; border-radius:10px; font-weight:bold; margin-top:6px;">📅 ${title}</div>`;
        switchMainTab('home');
    }
}

function openQuickNote() {
    const note = prompt('اكتب ملاحظتك السريعة هنا:');
    if (note) alert('تم حفظ الملاحظة في My Notes.');
}

function getMeetingAvatarUrl() {
    if (currentUser && currentUser.avatar) return currentUser.avatar;
    return DEFAULT_SILHOUETTE_DATA_URL;
}

function launchMeetingRoom(roomId, userName, autoShare = false, autoWhiteboard = false) {
    currentRoomId = roomId;
    showPage('meeting-screen');
    document.getElementById('top-room-title').innerText = userName + "'s Meeting";
    document.getElementById('info-room-id').innerText = roomId;
    document.getElementById('info-host-name').innerText = isHost ? userName + ' (You)' : 'Host';

    if (typeof JitsiMeetExternalAPI === 'undefined') {
        alert('تأكد من اتصالك بالإنترنت لتشغيل غرفة الاجتماع.');
        return;
    }

    api = new JitsiMeetExternalAPI('meet.jit.si', {
        roomName: roomId,
        width: '100%',
        height: '100%',
        parentNode: document.querySelector('#jitsi-container'),
        lang: 'ar',
        userInfo: { displayName: userName },
        configOverwrite: { startWithAudioMuted: false, startWithVideoMuted: false, prejoinPageEnabled: false, disableDeepLinking: true },
        interfaceConfigOverwrite: { TOOLBAR_BUTTONS: [], SHOW_JITSI_WATERMARK: false }
    });

    api.executeCommand('avatarUrl', getMeetingAvatarUrl());
    api.executeCommand('setTileView', true);
    resizeCanvas();

    if (autoShare) setTimeout(() => triggerScreenShare(), 1500);
    if (autoWhiteboard) setTimeout(() => openAnnotate(true), 1000);

    api.addEventListener('participantJoined', refreshParticipantsUI);
    api.addEventListener('participantLeft', refreshParticipantsUI);
    api.addEventListener('screenSharingStatusChanged', (e) => {
        document.getElementById('workspace').classList.toggle('sharing-active', e.on);
    });

    api.addEventListener('endpointTextMessageReceived', (event) => {
        const msg = JSON.parse(event.data.eventData.text);
        if (msg.type === 'stroke') { strokes.push(msg.stroke); redrawStrokes(); }
        else if (msg.type === 'clearAll') { strokes = []; redrawStrokes(); }
        else if (msg.type === 'makeHost' && msg.targetName === userName) {
            isHost = true;
            alert('تم منحك صلاحية المضيف (Host) الآن!');
        } else if (msg.type === 'askUnmute' && msg.targetName === userName) {
            if (confirm('المضيف يطلب منك فتح المايكروفون، هل توافق؟')) api.executeCommand('toggleAudio');
        } else if (msg.type === 'askVideo' && msg.targetName === userName) {
            if (confirm('المضيف يطلب منك تشغيل الكاميرا، هل توافق؟')) api.executeCommand('toggleVideo');
        }
    });
}

function togglePiP() { document.getElementById('meeting-screen').classList.toggle('pip-mode'); }
function toggleAudio() { if (api) api.executeCommand('toggleAudio'); }
function toggleVideo() { if (api) api.executeCommand('toggleVideo'); }
function toggleChat() { if (api) api.executeCommand('toggleChat'); }
function raiseHand() { if (api) api.executeCommand('toggleRaiseHand'); closeAllDrawers(); }
function sendReaction(emoji) { alert('تم إرسال التفاعل: ' + emoji); closeAllDrawers(); }

function openDrawer(drawerId) {
    closeAllDrawers();
    document.getElementById(drawerId).style.display = 'block';
}
function closeAllDrawers() {
    document.querySelectorAll('.bottom-drawer').forEach(d => d.style.display = 'none');
}

function openParticipantsDrawer() {
    refreshParticipantsUI();
    openDrawer('participants-drawer');
}

function refreshParticipantsUI() {
    if (!api) return;
    const list = document.getElementById('drawer-part-list');
    list.innerHTML = '';
    const participants = api.getParticipantsInfo();
    const count = participants.length || 1;
    document.getElementById('drawer-part-count').innerText = count;
    document.getElementById('btn-mute-all').style.display = isHost ? 'block' : 'none';

    if (participants.length === 0) {
        renderParticipantItem(currentUser.name, true);
    } else {
        participants.forEach((p, idx) => {
            const name = p.displayName || 'مشارك';
            const isMe = (idx === 0 && name === currentUser.name);
            renderParticipantItem(name, isMe);
        });
    }
}

function renderParticipantItem(name, isMe) {
    const list = document.getElementById('drawer-part-list');
    const row = document.createElement('div');
    row.className = 'part-row';
    const roleLabel = isMe ? (isHost ? ' (Host, me)' : ' (me)') : '';
    const avatarContent = (isMe && currentUser.avatar) ? `<img src="${currentUser.avatar}">` : DEFAULT_SILHOUETTE_SVG;
    
    let hostButtons = '';
    if (isHost && !isMe) {
        hostButtons = `
            <div class="part-controls">
                <button class="ctrl-mini-btn" onclick="hostControlMic('${name}')">🎙️</button>
                <button class="ctrl-mini-btn" onclick="hostControlCam('${name}')">📷</button>
                <button class="ctrl-mini-btn host-give" onclick="transferHostTo('${name}')">Make Host</button>
            </div>
        `;
    }

    row.innerHTML = `
        <div class="part-info">
            <div class="avatar-circle">${avatarContent}</div>
            <span style="font-size:14px; font-weight:600;">${name}${roleLabel}</span>
        </div>
        ${hostButtons}
    `;
    list.appendChild(row);
}

function hostControlMic(targetName) {
    if (!api || !isHost) return;
    api.executeCommand('muteEveryone');
    api.executeCommand('sendEndpointTextMessage', '', JSON.stringify({ type: 'askUnmute', targetName: targetName }));
    alert('تم كتم الصوت وإرسال طلب التحكم بالمايك إلى ' + targetName);
}

function hostControlCam(targetName) {
    if (!api || !isHost) return;
    api.executeCommand('muteEveryone', 'video');
    api.executeCommand('sendEndpointTextMessage', '', JSON.stringify({ type: 'askVideo', targetName: targetName }));
    alert('تم إرسال أمر التحكم بالكاميرا إلى ' + targetName);
}

function transferHostTo(targetName) {
    if (!api || !isHost) return;
    if (confirm('هل تريد منح صلاحية المضيف (Host) إلى ' + targetName + '؟')) {
        api.executeCommand('sendEndpointTextMessage', '', JSON.stringify({ type: 'makeHost', targetName: targetName }));
        alert('تم منح صلاحية المضيف إلى ' + targetName);
    }
}

function muteAllParticipants() {
    if (api && isHost) {
        api.executeCommand('muteEveryone');
        alert('تم كتم المايك للجميع.');
    }
}

function copyRoomLink() {
    navigator.clipboard.writeText(currentRoomId);
    alert('تم نسخ معرّف الاجتماع: ' + currentRoomId);
}

function triggerScreenShare() {
    closeAllDrawers();
    if (!api) return;
    try { api.executeCommand('toggleShareScreen'); }
    catch (e) { alert('استخدم أيقونة مشاركة الشاشة من المتصفح.'); }
}

function shareDocumentFile() { document.getElementById('share-file-picker').click(); }

function previewSharedFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    closeAllDrawers();
    openAnnotate(true);
    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            ctx.drawImage(img, 20, 20, canvas.width - 40, canvas.height - 40);
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function shareWebsiteUrl() {
    const url = prompt('أدخل رابط الموقع لمشاركته في الدردشة:');
    if (url && api) {
        api.executeCommand('sendChatMessage', '🔗 رابط مشترك: ' + url);
        closeAllDrawers();
    }
}

// ==========================================
// القلم والسبورة البيضاء الكاملة وتحريك الشريط
// ==========================================
const canvas = document.getElementById('wb-canvas'), ctx = canvas.getContext('2d');
const laserDot = document.getElementById('laser-dot');
let painting = false, penTool = 'pen', penColor = '#e53935', penWidth = 4, isWhiteboard = false;
let strokes = [], currentStroke = [];

function resizeCanvas() {
    const ws = document.getElementById('workspace');
    canvas.width = ws ? ws.clientWidth : window.innerWidth;
    canvas.height = ws ? ws.clientHeight : (window.innerHeight - 105);
    redrawStrokes();
}
window.addEventListener('resize', resizeCanvas);

function openAnnotate(whiteBg) {
    closeAllDrawers();
    isWhiteboard = whiteBg;
    const layer = document.getElementById('annotate-layer');
    layer.style.display = 'block';
    layer.style.pointerEvents = 'auto';
    layer.style.zIndex = whiteBg ? '18' : '15';
    layer.classList.toggle('whiteboard-bg', whiteBg);
    document.getElementById('btn-wb-bg').classList.toggle('active', whiteBg);
    document.getElementById('side-pen-toolbar').style.display = 'flex';
    const floatBtn = document.getElementById('floating-pen-btn');
    if (floatBtn) floatBtn.style.display = 'none';
    resizeCanvas();
}

function closeAnnotate() {
    const layer = document.getElementById('annotate-layer');
    layer.style.pointerEvents = 'none';
    if (isWhiteboard) {
        layer.style.display = 'none';
        isWhiteboard = false;
    }
    document.getElementById('side-pen-toolbar').style.display = 'none';
    document.getElementById('pen-style-popover').style.display = 'none';
    const floatBtn = document.getElementById('floating-pen-btn');
    if (floatBtn) floatBtn.style.display = 'flex';
    laserDot.style.display = 'none';
}

function toggleWhiteboardMode() {
    isWhiteboard = !isWhiteboard;
    const layer = document.getElementById('annotate-layer');
    layer.style.zIndex = isWhiteboard ? '18' : '15';
    layer.classList.toggle('whiteboard-bg', isWhiteboard);
    document.getElementById('btn-wb-bg').classList.toggle('active', isWhiteboard);
}

function makeElementDraggable(el, handle, onClickAction) {
    let isDragging = false, moved = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;

    function onStart(e) {
        const pt = e.touches ? e.touches[0] : e;
        isDragging = true;
        moved = false;
        startX = pt.clientX;
        startY = pt.clientY;
        const rect = el.getBoundingClientRect();
        const parentRect = el.parentElement.getBoundingClientRect();
        origLeft = rect.left - parentRect.left;
        origTop = rect.top - parentRect.top;
        el.style.transform = 'none';
        el.style.left = origLeft + 'px';
        el.style.top = origTop + 'px';
    }

    function onMove(e) {
        if (!isDragging) return;
        const pt = e.touches ? e.touches[0] : e;
        const dx = pt.clientX - startX;
        const dy = pt.clientY - startY;
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
        if (moved) {
            e.preventDefault();
            el.style.left = (origLeft + dx) + 'px';
            el.style.top = (origTop + dy) + 'px';
        }
    }

    function onEnd() {
        if (!isDragging) return;
        isDragging = false;
        if (!moved && onClickAction) onClickAction();
    }

    handle.addEventListener('mousedown', onStart);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);
    handle.addEventListener('touchstart', onStart, { passive: false });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
}

window.addEventListener('DOMContentLoaded', () => {
    const floatBtn = document.getElementById('floating-pen-btn');
    const penBar = document.getElementById('side-pen-toolbar');
    const dragHandle = document.getElementById('pen-drag-handle');
    if (floatBtn) makeElementDraggable(floatBtn, floatBtn, () => openAnnotate(false));
    if (penBar && dragHandle) makeElementDraggable(penBar, dragHandle, null);
});

function selectPenTool(tool) {
    penTool = tool;
    ['tool-pen', 'tool-high', 'tool-spot', 'tool-eraser'].forEach(id => document.getElementById(id).classList.remove('active'));
    if (tool === 'pen') document.getElementById('tool-pen').classList.add('active');
    if (tool === 'highlighter') document.getElementById('tool-high').classList.add('active');
    if (tool === 'spotlight') document.getElementById('tool-spot').classList.add('active');
    if (tool === 'eraser') document.getElementById('tool-eraser').classList.add('active');
    laserDot.style.display = (tool === 'spotlight') ? 'block' : 'none';
}

function toggleStylePopover() {
    const pop = document.getElementById('pen-style-popover');
    pop.style.display = (pop.style.display === 'block') ? 'none' : 'block';
}

function setLineWidth(w, btn) {
    penWidth = w;
    document.querySelectorAll('.w-opt').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

function setPenColor(color) {
    penColor = color;
    document.getElementById('active-color-dot').style.background = color;
    document.getElementById('pen-style-popover').style.display = 'none';
    if (penTool === 'eraser' || penTool === 'spotlight') selectPenTool('pen');
}

function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
}

function startDraw(e) {
    const pos = getPos(e);
    if (penTool === 'spotlight') {
        laserDot.style.display = 'block';
        laserDot.style.left = pos.x + 'px';
        laserDot.style.top = pos.y + 'px';
        return;
    }
    painting = true;
    currentStroke = { owner: 'me', tool: penTool, color: penColor, width: penWidth, points: [pos] };
}

function draw(e) {
    const pos = getPos(e);
    if (penTool === 'spotlight') {
        laserDot.style.left = pos.x + 'px';
        laserDot.style.top = pos.y + 'px';
        return;
    }
    if (!painting) return;
    e.preventDefault();
    currentStroke.points.push(pos);
    drawSegment(currentStroke);
}

function endDraw() {
    if (!painting) return;
    painting = false;
    strokes.push(currentStroke);
    if (api) {
        api.executeCommand('sendEndpointTextMessage', '', JSON.stringify({ type: 'stroke', stroke: { ...currentStroke, owner: 'other' } }));
    }
}

function drawSegment(stroke) {
    if (stroke.points.length < 2) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (stroke.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = 26;
        ctx.globalAlpha = 1;
    } else if (stroke.tool === 'highlighter') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.width * 3;
        ctx.globalAlpha = 0.35;
    } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    const pts = stroke.points;
    ctx.moveTo(pts[pts.length - 2].x, pts[pts.length - 2].y);
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
    ctx.globalAlpha = 1;
}

function redrawStrokes() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    strokes.forEach(stroke => {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (stroke.tool === 'eraser') { ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 26; ctx.globalAlpha = 1; }
        else if (stroke.tool === 'highlighter') { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = stroke.color; ctx.lineWidth = stroke.width * 3; ctx.globalAlpha = 0.35; }
        else { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = stroke.color; ctx.lineWidth = stroke.width; ctx.globalAlpha = 1; }
        ctx.beginPath();
        stroke.points.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
        ctx.stroke();
        ctx.globalAlpha = 1;
    });
}

function undoStroke() { strokes.pop(); redrawStrokes(); }
function clearMyDrawings() { strokes = strokes.filter(s => s.owner !== 'me'); redrawStrokes(); }
function clearOthersDrawings() { strokes = strokes.filter(s => s.owner !== 'other'); redrawStrokes(); }
function clearAllBoard() {
    strokes = []; redrawStrokes();
    if (api) api.executeCommand('sendEndpointTextMessage', '', JSON.stringify({ type: 'clearAll' }));
}

canvas.addEventListener('mousedown', startDraw);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', endDraw);
canvas.addEventListener('touchstart', startDraw, { passive: false });
canvas.addEventListener('touchmove', draw, { passive: false });
canvas.addEventListener('touchend', endDraw);

function leaveMeeting() {
    if (api) api.dispose();
    document.getElementById('meeting-screen').classList.remove('pip-mode');
    closeAnnotate();
    closeAllDrawers();
    if (currentUser && currentUser.name) enterMainApp();
    else showPage('welcome-screen');
}

// ==========================================
// مساعد الذكاء الاصطناعي المجاني (AI Companion)
// ==========================================
let aiVoiceEnabled = true;

function toggleAIVoice() {
    aiVoiceEnabled = !aiVoiceEnabled;
    const btn = document.getElementById('ai-voice-toggle');
    btn.innerText = aiVoiceEnabled ? '🔊 النطق الصوتي: مفعّل' : '🔇 النطق الصوتي: صامت';
    btn.style.background = aiVoiceEnabled ? '#0B5CFF' : '#3a3a3c';
}

function askPresetAI(promptText) {
    document.getElementById('ai-user-input').value = promptText;
    sendToAI();
}

async function sendToAI() {
    const input = document.getElementById('ai-user-input');
    const chatBox = document.getElementById('ai-chat-box');
    const question = input.value.trim();
    if (!question) return;

    chatBox.innerHTML += `<div style="background: #0B5CFF; color: white; padding: 10px 14px; border-radius: 12px; align-self: flex-end; max-width: 85%;">${question}</div>`;
    input.value = '';
    chatBox.scrollTop = chatBox.scrollHeight;

    const loadingId = 'ai-load-' + Date.now();
    chatBox.innerHTML += `<div id="${loadingId}" style="background: #2c2c2e; color: #aaa; padding: 10px 14px; border-radius: 12px; align-self: flex-start;">✨ جاري التفكير...</div>`;
    chatBox.scrollTop = chatBox.scrollHeight;

    try {
        const response = await fetch('https://pollinations.ai' + encodeURIComponent('أجب باختصار وباللغة العربية: ' + question));
        const answer = await response.text();
        document.getElementById(loadingId).remove();

        chatBox.innerHTML += `<div style="background: #2c2c2e; color: white; padding: 10px 14px; border-radius: 12px; align-self: flex-start; max-width: 85%; line-height: 1.5;">${answer}</div>`;
        chatBox.scrollTop = chatBox.scrollHeight;

        if (aiVoiceEnabled && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const speech = new SpeechSynthesisUtterance(answer);
            speech.lang = 'ar-SA';
            window.speechSynthesis.speak(speech);
        }
    } catch (err) {
        document.getElementById(loadingId).innerText = 'تعذر الاتصال بالذكاء الاصطناعي، تأكد من الإنترنت.';
    }
}
